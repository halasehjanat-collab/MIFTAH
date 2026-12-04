import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BuildingModel } from '@/components/darna-management';
import { buildings } from '@/lib/darna-data';
import { defaultManagerDemoState, loadManagerDemoState, MANAGER_DEMO_STORAGE, saveManagerDemoState, unitsForBuilding } from '@/lib/darna-manager-demo';

const t = (_ar: string, en: string) => en;
const l = (labels: [string, string, string]) => labels[1];

describe('building manager demo', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } as Storage;
  beforeEach(() => values.clear());

  it('builds unit lists from the existing building records and links matching sample properties', () => {
    const b1 = unitsForBuilding(buildings.find(building => building.id === 'b1')!, defaultManagerDemoState());
    const b2 = unitsForBuilding(buildings.find(building => building.id === 'b2')!, defaultManagerDemoState());
    expect(b1).toHaveLength(18);
    expect(b1.filter(unit => unit.floor === 3)).toHaveLength(3);
    expect(b1.find(unit => unit.property?.id === 'd4')?.floor).toBe(1);
    expect(b2).toHaveLength(14);
    expect(b2.filter(unit => unit.floor === 5)).toHaveLength(2);
    expect(b1.every(unit => unit.occupancy === 'unknown')).toBe(true);
  });

  it('persists only local demo statuses and maintenance records', () => {
    const next = { ...defaultManagerDemoState(), unitStatuses: { 'b1-unit-1-1': 'attention' as const } };
    saveManagerDemoState(next, storage);
    expect(loadManagerDemoState(storage).unitStatuses['b1-unit-1-1']).toBe('attention');
    expect(values.has(MANAGER_DEMO_STORAGE)).toBe(true);
  });

  it('supports selecting a floor and an apartment in the interactive model', () => {
    const units = unitsForBuilding(buildings[0]!, defaultManagerDemoState());
    const onFloor = vi.fn();
    const onUnit = vi.fn();
    render(<BuildingModel units={units} floorCount={buildings[0]!.floors} rotation={-23} zoom={1} selectedFloor={0} selectedUnitId="" facilities={[]} selectedFacility="" parkingAvailable onRotation={vi.fn()} onZoom={vi.fn()} onFloor={onFloor} onUnit={onUnit} onFacility={vi.fn()} t={t} l={l}/>);

    fireEvent.click(screen.getByRole('button', { name: 'Select floor 3' }));
    expect(onFloor).toHaveBeenCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: /Apartment 101, floor 1, Available/ }));
    expect(onUnit).toHaveBeenCalledWith(units.find(unit => unit.number === '101'));
  });
});
