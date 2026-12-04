import { Component, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Edges, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { BoxGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Building2 } from "lucide-react";
import { health, type Apartment, type Building } from "./data";

export type SceneView = "iso" | "front" | "side" | "back";
export type SceneAction = { name: SceneView | "in" | "out" | "reset"; serial: number };
interface Props {
  building: Building;
  floor: number | null;
  selected: string | null;
  occupancy: boolean;
  action: SceneAction;
  onSelect: (id: string) => void;
  onFloor: (floor: number) => void;
  onReady: () => void;
}
// Building feel / layout constants
const UNIT_W = 4;
const UNIT_D = 3.2;
const FLOOR_H = 2.7;
const LOBBY_H = 3.4;
const TARGET = new Vector3(0, 14, 0);
const VIEWS: Record<SceneView, [number, number, number]> = {
  iso: [44, 30, 50],
  front: [0, 16, 64],
  side: [64, 16, 0],
  back: [0, 16, -64],
};
const floorY = (f: number) => LOBBY_H + (f - 1) * FLOOR_H;

const paletteNames = [
  "scene-bg", "ground", "road", "sidewalk", "grass", "tree", "trunk", "concrete", "slab",
  "glass", "window-light", "metal", "lamp", "unit-healthy", "unit-warning", "unit-critical",
  "unit-inactive", "unit-occupied", "unit-dim", "primary", "selection",
] as const;
type Palette = Record<(typeof paletteNames)[number], string>;
function readPalette(): Palette {
  const app = document.querySelector<HTMLElement>(".m-app");
  if (!app) {
    throw new Error("The building scene requires its .m-app container.");
  }
  const styles = getComputedStyle(app);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return Object.fromEntries(
    paletteNames.map((name) => {
      if (!ctx) return [name, "#888"];
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = styles.getPropertyValue(`--${name}`).trim() || "#888";
      ctx.fillRect(0, 0, 1, 1);
      const px = ctx.getImageData(0, 0, 1, 1).data;
      return [name, `rgb(${px[0]},${px[1]},${px[2]})`];
    }),
  ) as Palette;
}
type Part = [number, number, number, number, number, number];
function boxes(parts: Part[]): BufferGeometry {
  const gs = parts.map(([w, h, d, x, y, z]) => new BoxGeometry(w, h, d).translate(x, y, z));
  const g = mergeGeometries(gs);
  gs.forEach((x) => x.dispose());
  return g;
}
function useBoxes(parts: Part[], deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(() => boxes(parts), deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

function Unit({ a, p, dim, selected, occupancy, onSelect }: {
  a: Apartment; p: Palette; dim: boolean; selected: boolean; occupancy: boolean; onSelect: (id: string) => void;
}) {
  const sx = a.slot % 2 === 0 ? 1 : -1; // outward x side
  const sz = a.slot < 2 ? 1 : -1; // outward z side
  const h = FLOOR_H - 0.22;
  const fz = sz * (UNIT_D / 2 + 0.03);
  const fx = sx * (UNIT_W + 0.03);
  const bz = sz * (UNIT_D / 2 + 0.4);
  const by = -h / 2 + 0.05;
  const windows = useBoxes(
    [
      [1.3, 1.5, 0.06, sx * 1.0, 0.15, fz],
      [1.3, 1.5, 0.06, sx * 3.0, 0.15, fz],
      [0.06, 1.5, 1.0, fx, 0.15, 0.75],
      [0.06, 1.5, 1.0, fx, 0.15, -0.75],
    ],
    [sx, sz],
  );
  const balcony = useBoxes(
    [
      [UNIT_W * 0.85, 0.14, 0.8, sx * UNIT_W / 2, by, bz],
      [UNIT_W * 0.85, 0.55, 0.05, sx * UNIT_W / 2, by + 0.34, sz * (UNIT_D / 2 + 0.78)],
      [0.05, 0.55, 0.8, sx * 0.3, by + 0.34, bz],
      [0.05, 0.55, 0.8, sx * (UNIT_W - 0.3), by + 0.34, bz],
    ],
    [sx, sz],
  );
  const hs = health(a.status);
  const base =
    occupancy && a.status === "occupied"
      ? p["unit-occupied"]
      : p[hs === "healthy" ? "unit-healthy" : hs === "warning" ? "unit-warning" : hs === "critical" ? "unit-critical" : "unit-inactive"];
  const color = base;
  const glow = dim ? 0.2 : selected ? 0.75 : hs === "healthy" ? 0.32 : 0.5;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(a.id);
  };
  return (
    <group
      position={[0, floorY(a.floor) + FLOOR_H / 2, sz * UNIT_D / 2]}
      onClick={click}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = "auto"; }}
    >
      <mesh position={[sx * UNIT_W / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[UNIT_W - 0.06, h, UNIT_D - 0.06]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} roughness={0.55} metalness={0.1} />
        {selected && <Edges color={p["selection"]} lineWidth={3} scale={1.03} />}
      </mesh>
      <mesh geometry={windows}>
        <meshStandardMaterial color={p["glass"]} emissive={dim ? p["glass"] : p["window-light"]} emissiveIntensity={dim ? 0.05 : 0.18} roughness={0.15} metalness={0.6} />
      </mesh>
      <mesh geometry={balcony} castShadow>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 1.3} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Tower({ props, p }: { props: Props; p: Palette }) {
  const { building, floor, selected, occupancy, onSelect, onFloor } = props;
  const top = floorY(building.floors + 1);
  const slabs = useBoxes(
    Array.from({ length: building.floors + 1 }, (_, i): Part => [UNIT_W * 2 + 0.5, 0.2, UNIT_D * 2 + 0.5, 0, floorY(i + 1), 0]),
    [building.floors],
  );
  return (
    <group>
      {/* lobby */}
      <mesh position={[0, LOBBY_H / 2, 0]} castShadow receiveShadow onClick={(e) => { e.stopPropagation(); onSelect("lobby"); }}>
        <boxGeometry args={[UNIT_W * 2 - 0.2, LOBBY_H, UNIT_D * 2 - 0.2]} />
        <meshStandardMaterial color={p["concrete"]} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.3, UNIT_D + 0.0]}>
        <boxGeometry args={[2.6, 2.6, 0.12]} />
        <meshStandardMaterial color={p["glass"]} emissive={p["window-light"]} emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 2.95, UNIT_D + 0.9]} castShadow>
        <boxGeometry args={[4, 0.16, 1.8]} />
        <meshStandardMaterial color={p["unit-healthy"]} emissive={p["unit-healthy"]} emissiveIntensity={0.5} />
      </mesh>
      <mesh geometry={slabs} castShadow receiveShadow>
        <meshStandardMaterial color={p["slab"]} roughness={0.7} />
      </mesh>
      {building.apartments.map((a) => (
        <Unit key={a.id} a={a} p={p} dim={floor !== null && floor !== a.floor} selected={selected === a.id} occupancy={occupancy} onSelect={(id) => { onFloor(a.floor); onSelect(id); }} />
      ))}
      {/* core / stair shaft rising above roof */}
      <mesh position={[0, top + 1.1, -1]} castShadow>
        <boxGeometry args={[2.6, 2.2, 2.4]} />
        <meshStandardMaterial color={p["concrete"]} roughness={0.8} />
      </mesh>
      {/* roof parapet + equipment */}
      <mesh position={[0, top + 0.35, 0]} castShadow onClick={(e) => { e.stopPropagation(); onSelect("roof"); }}>
        <boxGeometry args={[UNIT_W * 2 + 0.5, 0.6, UNIT_D * 2 + 0.5]} />
        <meshStandardMaterial color={p["slab"]} roughness={0.7} />
      </mesh>
      {[[-2.6, 1.4], [2.6, 1.4], [2.8, -1.6]].map(([x, z], i) => (
        <mesh key={i} position={[x ?? 0, top + 1.1, z ?? 0]} castShadow>
          <cylinderGeometry args={[0.55, 0.55, 1.1, 16]} />
          <meshStandardMaterial color={p["metal"]} metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[-2.5, top + 3.4, -1.5]}>
        <cylinderGeometry args={[0.04, 0.04, 3.5, 6]} />
        <meshStandardMaterial color={p["metal"]} />
      </mesh>
    </group>
  );
}

function Tree({ position, s = 1, p }: { position: [number, number, number]; s?: number; p: Palette }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.8, 6]} />
        <meshStandardMaterial color={p["trunk"]} />
      </mesh>
      <mesh position={[0, 2.4, 0]} castShadow>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color={p["tree"]} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.35, 3.3, 0.1]} castShadow>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial color={p["tree"]} roughness={0.9} flatShading />
      </mesh>
    </group>
  );
}
function Car({ position, rot = 0, color, p }: { position: [number, number, number]; rot?: number; color: string; p: Palette }) {
  return (
    <group position={position} rotation-y={rot}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[1.7, 0.5, 3.6]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.85, -0.15]} castShadow>
        <boxGeometry args={[1.45, 0.45, 1.9]} />
        <meshStandardMaterial color={p["glass"]} metalness={0.6} roughness={0.2} />
      </mesh>
      {[[-0.8, 1.15], [0.8, 1.15], [-0.8, -1.15], [0.8, -1.15]].map(([x, z], i) => (
        <mesh key={i} position={[x ?? 0, 0.28, z ?? 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.28, 0.28, 0.2, 12]} />
          <meshStandardMaterial color={p["road"]} />
        </mesh>
      ))}
    </group>
  );
}
function StreetLight({ position, p }: { position: [number, number, number]; p: Palette }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.8, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 3.6, 6]} />
        <meshStandardMaterial color={p["metal"]} />
      </mesh>
      <mesh position={[0, 3.65, 0]}>
        <sphereGeometry args={[0.18, 10, 8]} />
        <meshStandardMaterial color={p["lamp"]} emissive={p["lamp"]} emissiveIntensity={2.5} />
      </mesh>
    </group>
  );
}

function Site({ p }: { p: Palette }) {
  const grassTex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const ctx = cv.getContext("2d");
    if (ctx) {
      ctx.fillStyle = p["grass"];
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2400; i++) {
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = i % 3 ? p["tree"] : p["ground"];
        ctx.fillRect((i * 37) % 128, (i * 71 + (i >> 4)) % 128, 2, 2);
      }
    }
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(4, 4);
    return t;
  }, [p]);
  useEffect(() => () => grassTex.dispose(), [grassTex]);
  const lanes = useBoxes(
    [
      ...Array.from({ length: 9 }, (_, i): Part => [0.15, 0.02, 1.2, 15, 0.02, -12 + i * 3]),
      ...Array.from({ length: 9 }, (_, i): Part => [1.2, 0.02, 0.15, -12 + i * 3, 0.02, 15]),
    ],
    [],
  );
  const trees: [number, number, number, number][] = [
    [-9, 0, 7, 1.1], [-10, 0, -2, 1.3], [-8, 0, -9, 1], [9, 0, -9, 1.2], [10, 0, 0, 0.9],
    [8.5, 0, 8.5, 1.15], [-4, 0, 10, 0.8], [5, 0, 10.5, 0.85],
  ];
  return (
    <group>
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <boxGeometry args={[38, 1, 38]} />
        <meshStandardMaterial color={p["ground"]} roughness={1} />
      </mesh>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[34, 0.06, 34]} />
        <meshStandardMaterial color={p["road"]} roughness={0.9} />
      </mesh>
      <mesh geometry={lanes}>
        <meshStandardMaterial color={p["sidewalk"]} />
      </mesh>
      <mesh position={[0, 0.0, 0]} receiveShadow>
        <boxGeometry args={[27, 0.2, 27]} />
        <meshStandardMaterial color={p["sidewalk"]} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[25, 0.12, 25]} />
        <meshStandardMaterial map={grassTex} roughness={1} />
      </mesh>
      {/* entrance path */}
      <mesh position={[0, 0.22, 8.5]} receiveShadow>
        <boxGeometry args={[2.6, 0.06, 11]} />
        <meshStandardMaterial color={p["sidewalk"]} roughness={0.85} />
      </mesh>
      {/* glow pad around the tower */}
      <mesh position={[0, 0.23, 0]}>
        <boxGeometry args={[UNIT_W * 2 + 2.4, 0.04, UNIT_D * 2 + 2.4]} />
        <meshStandardMaterial color={p["unit-healthy"]} emissive={p["unit-healthy"]} emissiveIntensity={0.6} transparent opacity={0.35} />
      </mesh>
      {trees.map(([x, y, z, s], i) => <Tree key={i} position={[x, y + 0.2, z]} s={s} p={p} />)}
      {[[-12, 12], [12, 12], [-12, -12], [12, -12], [0, 12.5]].map(([x, z], i) => (
        <StreetLight key={i} position={[x ?? 0, 0.1, z ?? 0]} p={p} />
      ))}
      <Car position={[-6, 0, 15.2]} rot={Math.PI / 2} color={p["sidewalk"]} p={p} />
      <Car position={[15.3, 0, -5]} color={p["unit-occupied"]} p={p} />
    </group>
  );
}

function World({ props, p }: { props: Props; p: Palette }) {
  const { camera, invalidate } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<{ pos: Vector3; target: Vector3 } | null>(null);
  const ready = useRef(false);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const name = props.action.name;
    const off = camera.position.clone().sub(c.target);
    if (name === "in" || name === "out") {
      const len = Math.min(95, Math.max(16, off.length() * (name === "in" ? 0.8 : 1.25)));
      goal.current = { pos: c.target.clone().add(off.setLength(len)), target: c.target.clone() };
    } else {
      const v = VIEWS[name === "reset" ? "iso" : name];
      goal.current = { pos: new Vector3(...v), target: TARGET.clone() };
    }
    invalidate();
  }, [props.action, camera, invalidate]);
  useFrame((_, delta) => {
    if (!ready.current) {
      ready.current = true;
      props.onReady();
    }
    const g = goal.current;
    const c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    camera.position.lerp(g.pos, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceTo(g.pos) < 0.05) goal.current = null;
    invalidate();
  });
  return (
    <>
      <color attach="background" args={[p["scene-bg"]]} />
      <fog attach="fog" args={[p["scene-bg"], 70, 130]} />
      <ambientLight intensity={0.35} />
      <hemisphereLight intensity={0.7} color={p["selection"]} groundColor={p["ground"]} />
      <directionalLight
        position={[18, 32, 22]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={34}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0008}
      />
      <pointLight position={[0, 3, 9]} color={p["unit-healthy"]} intensity={30} distance={18} />
      <pointLight position={[9, 6, 0]} color={p["unit-healthy"]} intensity={25} distance={16} />
      <Environment resolution={64}>
        <Lightformer position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} intensity={0.8} />
        <Lightformer position={[-20, 8, 5]} rotation-y={Math.PI / 2} scale={[20, 10, 1]} color={p["unit-healthy"]} intensity={0.6} />
      </Environment>
      <Site p={p} />
      <Tower props={props} p={p} />
      <OrbitControls
        ref={controls}
        makeDefault
        target={TARGET.toArray()}
        enableDamping
        dampingFactor={0.12}
        minDistance={16}
        maxDistance={95}
        maxPolarAngle={Math.PI / 2.08}
        onStart={() => { goal.current = null; }}
      />
    </>
  );
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Building scene failed:", error, info.componentStack);
  }
  override render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
function Fallback() {
  return (
    <div className="scene-fallback">
      <Building2 size={42} />
      <p>تعذّر تشغيل العرض ثلاثي الأبعاد</p>
      <span>يمكنك استعراض الشقق والأعطال من اللوحة الجانبية.</span>
    </div>
  );
}
export default function BuildingScene(props: Props) {
  const [palette, setPalette] = useState<Palette | null>(null);
  useEffect(() => setPalette(readPalette()), []);
  return (
    <SceneBoundary>
      {palette ? (
        <Canvas
          shadows
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: VIEWS.iso, fov: 38, near: 0.1, far: 200 }}
          fallback={<Fallback />}
          onPointerMissed={() => props.onSelect("")}
        >
          <World props={props} p={palette} />
        </Canvas>
      ) : (
        <div className="scene-fallback">جارٍ تجهيز المبنى…</div>
      )}
    </SceneBoundary>
  );
}
