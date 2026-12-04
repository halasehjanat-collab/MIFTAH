import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import type { HouseAsset, HouseRoom } from "./data";

const paletteNames = ["scene-bg", "ground", "grass", "tree", "trunk", "concrete", "slab", "glass", "window-light", "metal", "primary", "card"] as const;
type Palette = Record<(typeof paletteNames)[number], string>;

function readPalette(): Palette {
  const app = document.querySelector<HTMLElement>(".m-app");
  if (!app) throw new Error("The house scene requires its .m-app container.");
  const styles = getComputedStyle(app);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The house scene could not read its color palette.");
  return Object.fromEntries(paletteNames.map((name) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = styles.getPropertyValue(`--${name}`).trim() || "#888";
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return [name, `rgb(${r},${g},${b})`];
  })) as Palette;
}

interface HouseSceneProps {
  house: HouseAsset;
  floor: number | null;
  interior: boolean;
  selectedRoom: string | null;
  onSelectRoom: (room: HouseRoom) => void;
}

function RoomFurniture({ room, y, palette }: { room: HouseRoom; y: number; palette: Palette }) {
  const name = room.name;
  const material = name.includes("مطبخ") ? palette.metal : palette.slab;
  if (name.includes("نوم")) {
    return (
      <group>
        <mesh position={[room.x, y + 0.34, room.z]} castShadow>
          <boxGeometry args={[1.3, 0.28, 1.4]} />
          <meshStandardMaterial color={palette.slab} roughness={0.9} />
        </mesh>
        <mesh position={[room.x, y + 0.53, room.z - 0.48]} castShadow>
          <boxGeometry args={[1.34, 0.17, 0.16]} />
          <meshStandardMaterial color={palette.metal} roughness={0.8} />
        </mesh>
      </group>
    );
  }
  if (name.includes("مطبخ")) {
    return (
      <group>
        <mesh position={[room.x, y + 0.45, room.z - 0.55]} castShadow>
          <boxGeometry args={[1.85, 0.62, 0.42]} />
          <meshStandardMaterial color={material} roughness={0.75} />
        </mesh>
        <mesh position={[room.x - 0.3, y + 0.79, room.z - 0.55]}>
          <boxGeometry args={[1.9, 0.08, 0.48]} />
          <meshStandardMaterial color={palette.slab} roughness={0.65} />
        </mesh>
        <mesh position={[room.x + 0.28, y + 0.34, room.z + 0.4]}>
          <boxGeometry args={[0.8, 0.42, 0.55]} />
          <meshStandardMaterial color={palette.metal} roughness={0.7} />
        </mesh>
      </group>
    );
  }
  if (name.includes("حمّام")) {
    return (
      <group>
        <mesh position={[room.x, y + 0.3, room.z]} castShadow>
          <boxGeometry args={[1.25, 0.3, 0.62]} />
          <meshStandardMaterial color={palette.slab} roughness={0.55} />
        </mesh>
        <mesh position={[room.x + 0.62, y + 0.4, room.z - 0.45]}>
          <cylinderGeometry args={[0.24, 0.24, 0.35, 16]} />
          <meshStandardMaterial color={palette.metal} roughness={0.5} />
        </mesh>
      </group>
    );
  }
  if (name.includes("طعام")) {
    return (
      <group>
        <mesh position={[room.x, y + 0.48, room.z]} castShadow>
          <boxGeometry args={[1.2, 0.12, 0.85]} />
          <meshStandardMaterial color={palette.metal} roughness={0.75} />
        </mesh>
        {[-0.45, 0.45].map((x) => [-0.28, 0.28].map((z) => (
          <mesh key={`${x}-${z}`} position={[room.x + x, y + 0.29, room.z + z]} castShadow>
            <boxGeometry args={[0.18, 0.35, 0.18]} />
            <meshStandardMaterial color={palette.slab} roughness={0.8} />
          </mesh>
        )))}
      </group>
    );
  }
  return (
    <group>
      <mesh position={[room.x - 0.35, y + 0.4, room.z + 0.38]} castShadow>
        <boxGeometry args={[1.3, 0.42, 0.55]} />
        <meshStandardMaterial color={palette.metal} roughness={0.8} />
      </mesh>
      <mesh position={[room.x + 0.25, y + 0.27, room.z - 0.42]} castShadow>
        <boxGeometry args={[0.72, 0.18, 0.45]} />
        <meshStandardMaterial color={palette.slab} roughness={0.85} />
      </mesh>
    </group>
  );
}

function HouseModel({ house, floor, interior, selectedRoom, onSelectRoom, palette }: HouseSceneProps & { palette: Palette }) {
  const floorHeight = 2.35;
  const visibleFloors = Array.from({ length: house.floors }, (_, index) => index)
    .filter((index) => floor === null || floor === index);

  return (
    <group>
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[9.2, 0.25, 8.2]} />
        <meshStandardMaterial color={palette.grass} roughness={1} />
      </mesh>
      <mesh position={[0, -0.015, 2.7]} receiveShadow>
        <boxGeometry args={[2.1, 0.04, 2.3]} />
        <meshStandardMaterial color={palette.ground} roughness={1} />
      </mesh>
      {[2.1, 2.75, 3.4, 4.05].map((z) => (
        <mesh key={z} position={[0, 0.02, z]} receiveShadow>
          <boxGeometry args={[0.78, 0.06, 0.34]} />
          <meshStandardMaterial color={palette.concrete} roughness={1} />
        </mesh>
      ))}
      {visibleFloors.map((level) => {
        const baseY = level * floorHeight;
        const wallHeight = interior ? 1.05 : 2.15;
        const wallCenter = baseY + (interior ? 0.62 : 1.18);
        const rooms = house.rooms.filter((room) => room.floor === level);
        return (
          <group key={level}>
            <mesh position={[0, baseY + 0.08, 0]} receiveShadow>
              <boxGeometry args={[5.3, 0.16, 4.1]} />
              <meshStandardMaterial color={palette.slab} roughness={0.85} />
            </mesh>
            <mesh position={[0, wallCenter, -1.96]} castShadow receiveShadow>
              <boxGeometry args={[5.1, wallHeight, 0.16]} />
              <meshStandardMaterial color={palette.concrete} roughness={0.85} />
            </mesh>
            <mesh position={[-2.47, wallCenter, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, wallHeight, 4.05]} />
              <meshStandardMaterial color={palette.concrete} roughness={0.85} />
            </mesh>
            <mesh position={[2.47, wallCenter, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, wallHeight, 4.05]} />
              <meshStandardMaterial color={palette.concrete} roughness={0.85} />
            </mesh>
            {interior ? (
              <>
                <mesh position={[-0.03, baseY + 0.64, 0]} castShadow>
                  <boxGeometry args={[0.09, 1.05, 3.75]} />
                  <meshStandardMaterial color={palette.concrete} roughness={0.85} />
                </mesh>
                <mesh position={[0, baseY + 0.64, -0.05]} castShadow>
                  <boxGeometry args={[4.8, 1.05, 0.09]} />
                  <meshStandardMaterial color={palette.concrete} roughness={0.85} />
                </mesh>
                {rooms.map((room) => (
                  <mesh
                    key={room.id}
                    position={[room.x, baseY + 0.17, room.z]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectRoom(room);
                    }}
                  >
                    <planeGeometry args={[room.width - 0.12, room.depth - 0.12]} />
                    <meshStandardMaterial
                      color={selectedRoom === room.id ? palette.primary : palette.card}
                      transparent
                      opacity={selectedRoom === room.id ? 0.78 : 0.46}
                      roughness={0.9}
                    />
                  </mesh>
                ))}
                {rooms.map((room) => (
                  <RoomFurniture key={room.id} room={room} y={baseY} palette={palette} />
                ))}
              </>
            ) : (
              <>
                <mesh position={[-1.47, baseY + 1.18, 1.96]} castShadow receiveShadow>
                  <boxGeometry args={[2.16, 2.15, 0.16]} />
                  <meshStandardMaterial color={palette.concrete} roughness={0.85} />
                </mesh>
                <mesh position={[1.47, baseY + 1.18, 1.96]} castShadow receiveShadow>
                  <boxGeometry args={[2.16, 2.15, 0.16]} />
                  <meshStandardMaterial color={palette.concrete} roughness={0.85} />
                </mesh>
                <mesh position={[0, baseY + 1.76, 1.96]} castShadow receiveShadow>
                  <boxGeometry args={[0.78, 0.99, 0.16]} />
                  <meshStandardMaterial color={palette.concrete} roughness={0.85} />
                </mesh>
                {[-1.28, 1.28].map((x) => (
                  <group key={x}>
                    <mesh position={[x, baseY + 1.38, 2.055]}>
                      <boxGeometry args={[0.9, 0.78, 0.045]} />
                      <meshStandardMaterial color={palette.glass} emissive={palette["window-light"]} emissiveIntensity={0.12} />
                    </mesh>
                    {[-0.49, 0.49].map((offset) => (
                      <mesh key={offset} position={[x + offset, baseY + 1.38, 2.09]}>
                        <boxGeometry args={[0.075, 1, 0.09]} />
                        <meshStandardMaterial color={palette.metal} roughness={0.6} />
                      </mesh>
                    ))}
                    {[-0.46, 0.46].map((offset) => (
                      <mesh key={offset} position={[x, baseY + 1.38 + offset, 2.09]}>
                        <boxGeometry args={[1.05, 0.075, 0.09]} />
                        <meshStandardMaterial color={palette.metal} roughness={0.6} />
                      </mesh>
                    ))}
                    <mesh position={[x, baseY + 1.38, 2.09]}>
                      <boxGeometry args={[0.055, 0.88, 0.09]} />
                      <meshStandardMaterial color={palette.metal} roughness={0.6} />
                    </mesh>
                    <mesh position={[x, baseY + 0.9, 2.14]}>
                      <boxGeometry args={[1.18, 0.1, 0.28]} />
                      <meshStandardMaterial color={palette.slab} roughness={0.8} />
                    </mesh>
                    <mesh position={[x, baseY + 1.92, 2.16]}>
                      <boxGeometry args={[1.16, 0.1, 0.3]} />
                      <meshStandardMaterial color={palette.metal} roughness={0.7} />
                    </mesh>
                  </group>
                ))}
                {level === 0 && (
                  <>
                    <mesh position={[0, baseY + 0.65, 2.07]}>
                      <boxGeometry args={[0.78, 1.2, 0.08]} />
                      <meshStandardMaterial color={palette.metal} roughness={0.7} />
                    </mesh>
                    {[-0.43, 0.43].map((x) => (
                      <mesh key={x} position={[x, baseY + 0.65, 2.08]}>
                        <boxGeometry args={[0.08, 1.3, 0.1]} />
                        <meshStandardMaterial color={palette.slab} roughness={0.8} />
                      </mesh>
                    ))}
                    <mesh position={[0, baseY + 1.31, 2.08]}>
                      <boxGeometry args={[0.94, 0.08, 0.1]} />
                      <meshStandardMaterial color={palette.slab} roughness={0.8} />
                    </mesh>
                    <mesh position={[0.24, baseY + 0.65, 2.13]}>
                      <sphereGeometry args={[0.045, 12, 12]} />
                      <meshStandardMaterial color={palette["window-light"]} metalness={0.65} roughness={0.3} />
                    </mesh>
                    <mesh position={[0, baseY + 0.08, 2.36]}>
                      <boxGeometry args={[1.25, 0.16, 0.68]} />
                      <meshStandardMaterial color={palette.slab} roughness={0.85} />
                    </mesh>
                  </>
                )}
                {level > 0 && (
                  <group>
                    <mesh position={[0, baseY + 0.1, 2.42]} castShadow receiveShadow>
                      <boxGeometry args={[4.15, 0.16, 0.96]} />
                      <meshStandardMaterial color={palette.slab} roughness={0.8} />
                    </mesh>
                    <mesh position={[0, baseY + 0.72, 2.86]}>
                      <boxGeometry args={[4.1, 0.08, 0.08]} />
                      <meshStandardMaterial color={palette.metal} metalness={0.5} roughness={0.4} />
                    </mesh>
                    {[-1.9, -1.25, -0.6, 0, 0.6, 1.25, 1.9].map((x) => (
                      <mesh key={x} position={[x, baseY + 0.43, 2.86]}>
                        <boxGeometry args={[0.055, 0.56, 0.055]} />
                        <meshStandardMaterial color={palette.metal} metalness={0.5} roughness={0.4} />
                      </mesh>
                    ))}
                  </group>
                )}
              </>
            )}
          </group>
        );
      })}
      {!interior && floor === null && (
        <group position={[0, house.floors * floorHeight, 0]}>
          <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.4, 0.18, 4.3]} />
            <meshStandardMaterial color={palette.slab} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.38, -2.05]}>
            <boxGeometry args={[5.35, 0.46, 0.12]} />
            <meshStandardMaterial color={palette.concrete} roughness={0.85} />
          </mesh>
          <mesh position={[-2.62, 0.38, 0]}>
            <boxGeometry args={[0.12, 0.46, 4.2]} />
            <meshStandardMaterial color={palette.concrete} roughness={0.85} />
          </mesh>
          <mesh position={[2.62, 0.38, 0]}>
            <boxGeometry args={[0.12, 0.46, 4.2]} />
            <meshStandardMaterial color={palette.concrete} roughness={0.85} />
          </mesh>
          <mesh position={[1.55, 0.65, -0.72]} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.62, 18]} />
            <meshStandardMaterial color={palette.metal} roughness={0.7} />
          </mesh>
          {[-1.15, -0.12].map((x) => (
            <mesh key={x} position={[x, 0.22, -0.82]} rotation={[-0.22, 0, 0]} castShadow>
              <boxGeometry args={[0.82, 0.08, 1.05]} />
              <meshStandardMaterial color={palette.glass} metalness={0.3} roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}
      {!interior && house.garden && (
        <>
          {[-3.4, 3.35].map((x) => (
            <group key={x} position={[x, 0, 1.2]}>
              <mesh position={[0, 0.55, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.16, 1.1, 10]} />
                <meshStandardMaterial color={palette.trunk} roughness={1} />
              </mesh>
              <mesh position={[0, 1.3, 0]} castShadow>
                <sphereGeometry args={[0.62, 14, 12]} />
                <meshStandardMaterial color={palette.tree} roughness={1} />
              </mesh>
              <mesh position={[0.48, 0.3, 0.05]} castShadow>
                <sphereGeometry args={[0.34, 12, 10]} />
                <meshStandardMaterial color={palette.grass} roughness={1} />
              </mesh>
            </group>
          ))}
        </>
      )}
    </group>
  );
}

export default function HouseScene(props: HouseSceneProps) {
  const [palette, setPalette] = useState<Palette | null>(null);
  useEffect(() => setPalette(readPalette()), []);

  if (!palette) return <div className="scene-fallback">جارٍ تجهيز نموذج البيت…</div>;
  return (
    <Canvas
      shadows
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [9, 7.5, 10], fov: 40, near: 0.1, far: 100 }}
      fallback={<div className="scene-fallback">تعذّر تشغيل العرض ثلاثي الأبعاد</div>}
    >
      <color attach="background" args={[palette["scene-bg"]]} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[7, 11, 6]} intensity={2.2} castShadow />
      <HouseModel {...props} palette={palette} />
      <OrbitControls makeDefault enableDamping minDistance={6} maxDistance={22} maxPolarAngle={Math.PI / 2.05} />
    </Canvas>
  );
}
