/**
 * Price suggestion for a new listing, from similar listings on MIFTAH.
 * The numbers come only from comparable listings (no AI), so they can be traced and never invented.
 * Lovable AI may add a written explanation on top (see pricing.functions.ts).
 */
export type Comparable = {
  id: string;
  title: string;
  neighborhood: string;
  operation: 'rent' | 'buy';
  type: string;
  rooms: number;
  area: number;
  price: number;
  demo: boolean;
};
export type PriceTarget = { neighborhood: string; operation: 'rent' | 'buy'; type: string; rooms: number; area: number };
export type PriceSuggestion = {
  low: number;
  mid: number;
  high: number;
  confidence: 'low' | 'medium' | 'high';
  used: { comparable: Comparable; weight: number }[];
  sameNeighborhood: number;
  demoOnly: boolean;
};

const MAX_COMPARABLES = 8;

/** How similar a listing is to the one being priced, from 0 to 1. */
export function similarity(target: PriceTarget, other: Comparable): number {
  if (other.operation !== target.operation || other.area <= 0 || other.price <= 0) return 0;
  const isLand = (type: string) => type === 'land';
  if (isLand(target.type) !== isLand(other.type)) return 0;
  const place = other.neighborhood === target.neighborhood ? 1 : 0.35;
  const kind = other.type === target.type ? 1 : 0.6;
  const rooms = isLand(target.type) ? 1 : Math.exp(-Math.abs(other.rooms - target.rooms) / 2);
  const size = Math.exp(-Math.abs(Math.log(target.area / other.area)) / 0.35);
  return place * kind * rooms * size;
}

function weightedQuantile(values: { value: number; weight: number }[], q: number): number {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const total = sorted.reduce((sum, item) => sum + item.weight, 0);
  let running = 0;
  for (const item of sorted) {
    running += item.weight;
    if (running >= q * total) return item.value;
  }
  return sorted[sorted.length - 1]!.value;
}

const roundPrice = (value: number, operation: 'rent' | 'buy') => {
  const step = operation === 'rent' ? 50 : 5000;
  return Math.max(step, Math.round(value / step) * step);
};

export function suggestPrice(target: PriceTarget, comparables: Comparable[]): PriceSuggestion | null {
  if (!(target.area > 0)) return null;
  const used = comparables
    .map(comparable => ({ comparable, weight: similarity(target, comparable) }))
    .filter(item => item.weight >= 0.05)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_COMPARABLES);
  if (!used.length) return null;
  const perMetre = used.map(({ comparable, weight }) => ({ value: comparable.price / comparable.area, weight }));
  let low = weightedQuantile(perMetre, 0.25) * target.area;
  const mid = weightedQuantile(perMetre, 0.5) * target.area;
  let high = weightedQuantile(perMetre, 0.75) * target.area;
  // With few listings the quartiles collapse; keep an honest minimum spread of ±10%.
  low = Math.min(low, mid * 0.9);
  high = Math.max(high, mid * 1.1);
  const totalWeight = used.reduce((sum, item) => sum + item.weight, 0);
  const effective = totalWeight ** 2 / used.reduce((sum, item) => sum + item.weight ** 2, 0);
  const sameNeighborhood = used.filter(item => item.comparable.neighborhood === target.neighborhood).length;
  const confidence = sameNeighborhood >= 5 && effective >= 4 ? 'high' : used.length >= 3 && effective >= 2.5 ? 'medium' : 'low';
  return {
    low: roundPrice(low, target.operation),
    mid: roundPrice(mid, target.operation),
    high: roundPrice(high, target.operation),
    confidence,
    used,
    sameNeighborhood,
    demoOnly: used.every(item => item.comparable.demo),
  };
}
