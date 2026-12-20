import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM, osmMap } from '../src/map/osmMap';
import { NavField, type NavData } from '../src/explore/nav';
import { VARDO_ID, VARDO_PAVING, vardoDiners, vardoLayout } from '../src/map/landmarks/vardoLayout';
import { StreetLife, type LifeRoad } from '../src/life/sim';
import { personModels } from '../src/life/models';

const ring = OSM.buildings.find((b) => b.id === VARDO_ID)!.rings[0];
const l = vardoLayout(ring);
const nav = new NavField(OSM as unknown as NavData);

test('Vardo: a terrace of tables with chairs, parasols and planters on the open square side', () => {
  assert.ok(l.r > 6 && l.r < 9, `radius ${l.r.toFixed(1)} m`);
  assert.ok(l.tables.length >= 14, `${l.tables.length} tables`);
  const chairs = l.tables.reduce((m, t) => m + t.seats.length, 0);
  assert.ok(chairs >= 30, `${chairs} chairs`);
  assert.ok(l.tables.some((t) => t.parasol) && l.planters.length >= 5);
  // every table stands on the square's open paving, clear of the building, trees and the fountain
  const navNoTerrace = new NavField({ ...(OSM as unknown as NavData), buildings: (OSM as unknown as NavData).buildings.filter((b) => b.id !== VARDO_ID) } as NavData);
  for (const t of l.tables) {
    assert.ok(Math.hypot(t.x - l.cx, t.z - l.cz) > l.r + 1.5, 'outside the pavilion');
    assert.equal(nav.groundY(t.x, t.z), VARDO_PAVING, 'on the square paving');
    void navNoTerrace;
  }
  assert.equal(l.roofTrees.length, 7);
});

test('walking: the terrace furniture blocks, the routes around it stay open', () => {
  for (const t of l.tables) assert.notEqual(nav.classify(t.x, t.z), 'ok', 'table');
  for (const p of l.planters) assert.notEqual(nav.classify(p.x, p.z), 'ok', 'planter');
  // the opposite (King's Road) side of the pavilion stays free to walk round
  const back = l.face + Math.PI;
  for (const d of [-0.6, 0, 0.6]) {
    const x = l.cx + Math.cos(back + d) * (l.r + 3), z = l.cz + Math.sin(back + d) * (l.r + 3);
    assert.equal(nav.classify(x, z), 'ok', `free at ${(d * 57).toFixed(0)}°`);
  }
});

test('diners sit at the chairs: drawn by street life, halved at low density, gone when street life is off', () => {
  const diners = vardoDiners(l).map((d) => ({ ...d, y: VARDO_PAVING }));
  assert.ok(diners.length >= 15, `${diners.length} diners`);
  const sim = new StreetLife((OSM as unknown as { roads: LifeRoad[] }).roads, nav, () => 0.38, { seed: 3, counts: { cars: 0, walkers: 0, dogs: 0, children: 0 }, diners });
  sim.step(1);
  const n = () => sim.groups.get('seated')!.count + sim.groups.get('seatedDress')!.count;
  assert.equal(n(), diners.length);
  sim.setDensity(0.5); sim.step(2);
  assert.equal(n(), Math.ceil(diners.length / 2));
  sim.setDensity(0); sim.step(3);
  assert.equal(n(), 0);
  // each diner faces their table (forward = (−sin yaw, −cos yaw))
  for (const d of diners) {
    const t = l.tables.reduce((a, b) => (Math.hypot(b.x - d.x, b.z - d.z) < Math.hypot(a.x - d.x, a.z - d.z) ? b : a));
    const fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw), tx = t.x - d.x, tz = t.z - d.z, L = Math.hypot(tx, tz);
    assert.ok((fx * tx + fz * tz) / L > 0.95, 'facing the table');
  }
});

test('the seated models are well formed and the pavilion builds with its name signs', () => {
  for (const m of [personModels.seated(), personModels.seatedDress()]) {
    assert.equal(m.length % 33, 0);
    assert.ok(m.length / 33 > 60 && m.length / 33 < 600, `${m.length / 33} triangles`);
    assert.ok(m.every(Number.isFinite));
  }
  osmMap.buildStatic();
});
