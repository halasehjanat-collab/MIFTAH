import { buildings, properties, type Building, type Property } from './darna-data';

export const MANAGER_DEMO_STORAGE = 'darna-building-manager-demo-v1';

export type UnitCondition = 'available' | 'good' | 'attention' | 'critical' | 'inactive';
export type MaintenancePriority = 'low' | 'medium' | 'high' | 'urgent';
export type MaintenanceStatus = 'new' | 'in-progress' | 'waiting' | 'resolved';

export type ManagerUnit = {
  id: string;
  buildingId: string;
  floor: number;
  number: string;
  status: UnitCondition;
  occupancy: 'unknown' | 'available';
  property?: Property;
};

export type ManagerMaintenance = {
  id: string;
  buildingId: string;
  reference: string;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  reportedAt: string;
  technician: string;
  resolution: string;
  demo: true;
};

export type ManagerDemoState = {
  unitStatuses: Record<string, UnitCondition>;
  maintenance: ManagerMaintenance[];
};

export const defaultManagerDemoState = (): ManagerDemoState => ({ unitStatuses: {}, maintenance: [] });

export function loadManagerDemoState(storage?: Storage): ManagerDemoState {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return defaultManagerDemoState();
  try {
    const value = target.getItem(MANAGER_DEMO_STORAGE);
    if (!value) return defaultManagerDemoState();
    const parsed: unknown = JSON.parse(value);
    if (isManagerDemoState(parsed)) return parsed;
  } catch { /* Demo workspace remains usable if browser storage is unavailable. */ }
  return defaultManagerDemoState();
}

export function saveManagerDemoState(state: ManagerDemoState, storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try { target?.setItem(MANAGER_DEMO_STORAGE, JSON.stringify(state)); } catch { /* Keep the current interaction in memory. */ }
}

export function unitsForBuilding(building: Building, state: ManagerDemoState): ManagerUnit[] {
  const matches = properties.filter(property => property.building === building.id);
  const units: ManagerUnit[] = [];
  const baseUnits = Math.floor(building.units / building.floors);
  const extraUnits = building.units % building.floors;
  for (let floor = 1; floor <= building.floors; floor += 1) {
    const unitsOnFloor = baseUnits + (floor <= extraUnits ? 1 : 0);
    for (let position = 1; position <= unitsOnFloor; position += 1) {
      const property = matches.find(candidate => candidate.floor === floor && !units.some(unit => unit.property?.id === candidate.id));
      const id = `${building.id}-unit-${floor}-${position}`;
      units.push({
        id,
        buildingId: building.id,
        floor,
        number: `${floor}${String(position).padStart(2, '0')}`,
        status: state.unitStatuses[id] ?? (property ? 'available' : 'inactive'),
        occupancy: 'unknown',
        ...(property ? { property } : {}),
      });
    }
  }
  return units;
}

export function getManagerBuilding(buildingId: string): Building {
  return buildings.find(building => building.id === buildingId) ?? buildings[0]!;
}

export function isManagerDemoState(value: unknown): value is ManagerDemoState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ManagerDemoState>;
  return !!candidate.unitStatuses && typeof candidate.unitStatuses === 'object'
    && Array.isArray(candidate.maintenance)
    && candidate.maintenance.every(issue => issue && issue.demo === true
      && typeof issue.id === 'string' && typeof issue.buildingId === 'string'
      && typeof issue.title === 'string' && typeof issue.description === 'string'
      && ['new', 'in-progress', 'waiting', 'resolved'].includes(issue.status));
}
