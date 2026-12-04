/**
 * Nearby services and public transport for the map.
 * The data is a snapshot of OpenStreetMap saved in public/map-places/jerusalem.json
 * (refresh it with `node scripts/update-map-places.mjs`). The browser loads it from the site
 * itself, so no visitor data goes to outside servers and the layer opens instantly.
 */
export type MapMode = 'normal' | 'services' | 'transport';
export type PlaceCategory = 'bus' | 'rail' | 'education' | 'health' | 'pharmacy' | 'shopping' | 'bank' | 'post';
export type PlaceNames = { default: string; ar?: string | undefined; en?: string | undefined; he?: string | undefined };
export type Place = { id: string; lat: number; lng: number; category: PlaceCategory; names: PlaceNames };
export type Bounds = { south: number; west: number; north: number; east: number };

export const PLACES_SNAPSHOT_URL = '/map-places/jerusalem.json';
/** Below this zoom the visible area holds thousands of stops and shops, so the layers ask the user to zoom in. */
export const MIN_PLACES_ZOOM = 14;

export const PLACE_CATEGORIES: Record<PlaceCategory, { mode: Exclude<MapMode, 'normal'>; color: string; label: [string, string, string] }> = {
  bus: { mode: 'transport', color: '#2563eb', label: ['موقف باص', 'Bus stop', 'תחנת אוטובוס'] },
  rail: { mode: 'transport', color: '#7c3aed', label: ['محطة قطار / قطار خفيف', 'Train / light rail station', 'תחנת רכבת / רכבת קלה'] },
  education: { mode: 'services', color: '#d97706', label: ['تعليم', 'Education', 'חינוך'] },
  health: { mode: 'services', color: '#dc2626', label: ['صحة', 'Health', 'בריאות'] },
  pharmacy: { mode: 'services', color: '#059669', label: ['صيدلية', 'Pharmacy', 'בית מרקחת'] },
  shopping: { mode: 'services', color: '#0891b2', label: ['سوبرماركت', 'Supermarket', 'סופרמרקט'] },
  bank: { mode: 'services', color: '#4b5563', label: ['بنك', 'Bank', 'בנק'] },
  post: { mode: 'services', color: '#b45309', label: ['بريد', 'Post office', 'דואר'] },
};
const CATEGORY_CODES = Object.keys(PLACE_CATEGORIES) as PlaceCategory[];

export function categoriesFor(mode: MapMode): PlaceCategory[] {
  return CATEGORY_CODES.filter(category => PLACE_CATEGORIES[category].mode === mode);
}

/** Maps OpenStreetMap tags to a map category (used by the snapshot script). */
export function classifyPlace(tags: Record<string, string>): PlaceCategory | null {
  const amenity = tags['amenity'];
  if (tags['railway'] === 'station' || tags['railway'] === 'halt' || tags['railway'] === 'tram_stop') return 'rail';
  if (tags['highway'] === 'bus_stop' || (tags['public_transport'] === 'platform' && tags['bus'] === 'yes')) return 'bus';
  if (amenity === 'pharmacy' || tags['healthcare'] === 'pharmacy') return 'pharmacy';
  if (amenity === 'hospital' || amenity === 'clinic' || amenity === 'doctors') return 'health';
  if (amenity === 'school' || amenity === 'kindergarten' || amenity === 'university' || amenity === 'college') return 'education';
  if (tags['shop'] === 'supermarket') return 'shopping';
  if (amenity === 'bank') return 'bank';
  if (amenity === 'post_office') return 'post';
  return null;
}

type OverpassElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/** Turns an Overpass API response into places, skipping duplicates and unknown kinds (used by the snapshot script). */
export function parsePlaces(json: unknown): Place[] {
  const elements = (json as { elements?: unknown })?.elements;
  if (!Array.isArray(elements)) return [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const element of elements as OverpassElement[]) {
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    const tags = element.tags ?? {};
    const category = classifyPlace(tags);
    const id = `${element.type}/${element.id}`;
    if (lat === undefined || lng === undefined || !category || seen.has(id)) continue;
    seen.add(id);
    places.push({ id, lat, lng, category, names: { default: tags['name'] ?? '', ar: tags['name:ar'], en: tags['name:en'], he: tags['name:he'] } });
  }
  return places;
}

/** Compact row: [lat, lng, category code, name, name:ar, name:he, name:en]; translated names only when they differ. */
export type SnapshotRow = [number, number, number, ...string[]];
export type PlacesSnapshot = { generated: string; source: string; places: SnapshotRow[] };

export function encodeSnapshot(places: Place[], generated: string): PlacesSnapshot {
  return {
    generated,
    source: 'OpenStreetMap contributors (ODbL) via Overpass API',
    places: places.map(place => {
      const { default: name, ar, he, en } = place.names;
      const names = [name, ar && ar !== name ? ar : '', he && he !== name ? he : '', en && en !== name ? en : ''];
      while (names.length && !names[names.length - 1]) names.pop();
      return [+place.lat.toFixed(6), +place.lng.toFixed(6), CATEGORY_CODES.indexOf(place.category), ...names];
    }),
  };
}

export function decodeSnapshot(json: unknown): Place[] {
  const rows = (json as { places?: unknown })?.places;
  if (!Array.isArray(rows)) return [];
  const places: Place[] = [];
  rows.forEach((row, index) => {
    if (!Array.isArray(row)) return;
    const [lat, lng, code, name = '', ar, he, en] = row as SnapshotRow;
    const category = CATEGORY_CODES[code];
    if (typeof lat !== 'number' || typeof lng !== 'number' || !category) return;
    places.push({ id: `p${index}`, lat, lng, category, names: { default: name, ar: ar || undefined, he: he || undefined, en: en || undefined } });
  });
  return places;
}

const metresBetween = (a: Place, b: Place) => {
  const dy = (a.lat - b.lat) * 110_540;
  const dx = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
};
const nameSet = (place: Place) => new Set(Object.values(place.names).filter((name): name is string => !!name).map(name => name.trim().toLowerCase()));
const nameCount = (place: Place) => nameSet(place).size;

/**
 * OpenStreetMap often maps one service twice (a campus and its building, or two entries with
 * different spellings). Services of the same kind are merged when they sit within 30 m of each
 * other, or within 100 m and share a name. Transport stops are kept as they are: the pairs are
 * stops on opposite sides of the road.
 */
export function mergeDuplicatePlaces(places: Place[]): Place[] {
  const kept: Place[] = [];
  const grid = new Map<string, Place[]>();
  const cell = (lat: number, lng: number) => `${Math.floor(lat / 0.001)}:${Math.floor(lng / 0.001)}`;
  for (const place of places) {
    if (PLACE_CATEGORIES[place.category].mode !== 'services') { kept.push(place); continue; }
    const row = Math.floor(place.lat / 0.001), col = Math.floor(place.lng / 0.001);
    const names = nameSet(place);
    let twin: Place | undefined;
    for (let r = row - 1; r <= row + 1 && !twin; r++) for (let c = col - 1; c <= col + 1 && !twin; c++) {
      twin = grid.get(`${r}:${c}`)?.find(other => {
        if (other.category !== place.category) return false;
        const distance = metresBetween(place, other);
        return distance <= 30 || (distance <= 100 && [...nameSet(other)].some(name => names.has(name)));
      });
    }
    if (twin) {
      const [main, extra] = nameCount(place) > nameCount(twin) ? [place, twin] : [twin, place];
      const merged: PlaceNames = { default: main.names.default || extra.names.default, ar: main.names.ar || extra.names.ar, he: main.names.he || extra.names.he, en: main.names.en || extra.names.en };
      Object.assign(twin, { lat: main.lat, lng: main.lng, names: merged });
      continue;
    }
    kept.push(place);
    const key = cell(place.lat, place.lng);
    grid.set(key, [...(grid.get(key) ?? []), place]);
  }
  return kept;
}

export function placesIn(places: Place[], mode: MapMode, b: Bounds): Place[] {
  return places.filter(place => PLACE_CATEGORIES[place.category].mode === mode && place.lat >= b.south && place.lat <= b.north && place.lng >= b.west && place.lng <= b.east);
}

export function placeName(place: Place, lang: 'ar' | 'en' | 'he'): string {
  return place.names[lang] || place.names.default;
}

let snapshot: Promise<Place[]> | null = null;
/** Loads the snapshot once per visit; a failed load can be retried. */
export function loadPlaces(): Promise<Place[]> {
  snapshot ??= fetch(PLACES_SNAPSHOT_URL)
    .then(response => { if (!response.ok) throw new Error(`Snapshot ${response.status}`); return response.json(); })
    .then(json => mergeDuplicatePlaces(decodeSnapshot(json)))
    .catch(error => { snapshot = null; throw error; });
  return snapshot;
}

/** Simple outline icons (paths from the Lucide icon set, ISC licence) drawn inside each marker. */
export const PLACE_ICON_PATHS: Record<PlaceCategory, string> = {
  bus: '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
  rail: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/>',
  education: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  health: '<path d="M12 6v12"/><path d="M6 12h12"/>',
  pharmacy: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  shopping: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  bank: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 20 7H4z"/>',
  post: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
};

export function placeIconHtml(category: PlaceCategory): string {
  return `<span class="darna-place-dot" style="--place-color:${PLACE_CATEGORIES[category].color}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PLACE_ICON_PATHS[category]}</svg></span>`;
}
