// Street life: cars on the roads (driving on the left), people on walkable ground, pets with their owners.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM } from '../src/map/osmMap';
import { NavField, type NavData } from '../src/explore/nav';
import { StreetLife, FULL_COUNTS, type LifeArea, type LifeRoad } from '../src/life/sim';
import { INSTANCE_FLOATS } from '../src/engine/renderer';
import { carModels, personModels, dogModels } from '../src/life/models';

const nav = new NavField(OSM as unknown as NavData);
const roads = (OSM as unknown as { roads: LifeRoad[] }).roads;
const Y: Record<string, number> = { main: 0.38, street: 0.34 };
const carRoads = roads.filter((r) => ['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'].includes(r.hw));
/** Within a car road's carriageway (its half width plus a little), by geometry. */
function onCarRoad(x: number, z: number): boolean {
  for (const r of carRoads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const ax = r.pts[i], az = r.pts[i + 1], bx = r.pts[i + 2], bz = r.pts[i + 3];
    const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2));
    const w = r.wv ? Math.max(r.wv[i / 2], r.wv[i / 2 + 1]) : r.w;
    if (Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) <= w / 2 + 0.6) return true;
  }
  return false;
}
const plazas: LifeArea[] = [
  ...(OSM as unknown as { areas: LifeArea[] }).areas.filter((a) => a.kind === 'plaza'),
  { kind: 'plaza', name: 'Sloane Square', ring: (OSM as unknown as { square: { ring: number[] } }).square.ring },
];
const make = (seed = 7) => new StreetLife(roads, nav, (c) => Y[c] ?? 0.34, { seed, plazas });

const t0 = performance.now();
const life = make();
const buildMs = performance.now() - t0;

test('the networks are built from the map in reasonable time (generous limit for slow CI machines)', () => {
  assert.ok(life.lanes.length > 150, `${life.lanes.length} lanes`);
  assert.ok(life.pedEdges.length > 150, `${life.pedEdges.length} pavement and path strips`);
  assert.ok(buildMs < 15000, `built in ${buildMs.toFixed(0)} ms`);
  assert.equal(life.cars.length, FULL_COUNTS.cars);
  assert.equal(life.walkers.length, FULL_COUNTS.walkers);
  assert.equal(life.followers.filter((f) => f.kind.startsWith('dog')).length, FULL_COUNTS.dogs);
  assert.ok(life.followers.filter((f) => f.kind === 'child').length >= FULL_COUNTS.children - 2);
});

test('over two simulated minutes: cars on the carriageway, people on walkable ground, pets beside owners', () => {
  const sim = make(11);
  let carSamples = 0, carOnRoad = 0, pedSamples = 0, pedOk = 0, pedBad = 0, maxDog = 0, carMoves = 0;
  const startX = sim.cars.map((c) => c.x);
  for (let i = 1; i <= 120 * 20; i++) {
    sim.step(i / 20);
    if (i % 20) continue;
    for (const c of sim.cars) {
      assert.ok(Number.isFinite(c.x + c.z + c.y), 'car position is a number');
      carSamples++;
      if (onCarRoad(c.x, c.z)) carOnRoad++;
    }
    for (const w of sim.walkers) {
      assert.ok(Number.isFinite(w.x + w.z + w.y), 'walker position is a number');
      pedSamples++;
      const k = nav.classify(w.x, w.z);
      if (k === 'ok') pedOk++;
      else if (k !== 'carriageway') pedBad++;
    }
    for (const f of sim.followers) maxDog = Math.max(maxDog, Math.hypot(f.x - sim.walkers[f.leader].x, f.z - sim.walkers[f.leader].z));
  }
  sim.cars.forEach((c, i) => { if (Math.abs(c.x - startX[i]) > 1) carMoves++; });
  assert.ok(carOnRoad / carSamples > 0.97, `cars on the carriageway ${(100 * carOnRoad / carSamples).toFixed(1)}%`);
  assert.ok(pedOk / pedSamples > 0.85, `people on pavements and paths ${(100 * pedOk / pedSamples).toFixed(1)}%`);
  assert.ok(pedBad / pedSamples < 0.02, `people inside buildings, gardens etc. ${(100 * pedBad / pedSamples).toFixed(1)}%`);
  assert.ok(maxDog < 6.5, `pets and children stay with their adult (max ${maxDog.toFixed(1)} m)`);
  assert.ok(carMoves > sim.cars.length * 0.8, `${carMoves} of ${sim.cars.length} cars moved`);
});

test('cars keep to the left of the road centre line', () => {
  // for each lane, its points lie to the left of the travel direction relative to the opposite lane
  let left = 0, total = 0;
  for (const lane of life.lanes) {
    const p = lane.path.pts;
    if (p.length < 4) continue;
    const opp = life.lanes.find((l) => l.edge === lane.edge && l.rev !== lane.rev)!;
    const ox = opp.path.pts[opp.path.pts.length - 2], oz = opp.path.pts[opp.path.pts.length - 1];
    const dx = p[2] - p[0], dz = p[3] - p[1];
    // left of travel = (dz, -dx); the opposite lane should be on our right
    const rx = ox - p[0], rz = oz - p[1];
    if (rx * dz + rz * -dx < 0) left++;
    total++;
  }
  assert.ok(left / total > 0.95, `${left} of ${total} lanes on the left`);
});

test('instance arrays: one entry per visible agent, density halves them, same seed same result', () => {
  const a = make(3), b = make(3);
  for (let i = 1; i <= 200; i++) { a.step(i / 10); b.step(i / 10); }
  let n = 0;
  for (const [id, g] of a.groups) {
    n += g.count;
    const gb = b.groups.get(id)!;
    assert.deepEqual(Array.from(g.data.slice(0, g.count * INSTANCE_FLOATS)), Array.from(gb.data.slice(0, gb.count * INSTANCE_FLOATS)), `${id} deterministic`);
  }
  assert.equal(n, a.cars.length + a.walkers.length + a.followers.length);
  a.setDensity(0.5);
  a.step(20.1);
  const half = [...a.groups.values()].reduce((s, g) => s + g.count, 0);
  assert.ok(half < n * 0.62 && half > n * 0.38, `${half} of ${n} at half density`);
  a.step(20.1);
  assert.equal([...a.groups.values()].reduce((s, g) => s + g.count, 0), half, 'stepping to the same time again changes nothing');
});

test('people gather where visitors explore: Sloane Square, King\'s Road, Duke of York Square', () => {
  const sim = make(13);
  sim.step(0);
  const near = (x: number, z: number, r: number) => sim.walkers.filter((w) => Math.hypot(w.x - x, w.z - z) < r).length;
  assert.ok(near(177, -150, 90) >= 10, `${near(177, -150, 90)} people around Sloane Square`);
  assert.ok(near(0, 30, 70) >= 5, `${near(0, 30, 70)} people around Duke of York Square`);
});

test('on the rebuilt streets (King\'s Road, Sloane Street, side streets) cars never sink into the raised pavements', () => {
  const sim = make(17);
  let inZone = 0, inPavement = 0;
  for (let i = 1; i <= 90 * 10; i++) {
    sim.step(i / 10);
    if (i % 10) continue;
    for (const c of sim.cars) {
      const zones = nav.corridors.filter((k) => k.inZone(c.x, c.z));
      if (!zones.length) continue;
      inZone++;
      // a raised pavement: walkable ground well above the car, off every corridor's carriageway there
      // (pedestrian crossings are walkable but part of the carriageway)
      if (nav.classify(c.x, c.z) === 'ok' && nav.groundY(c.x, c.z) > c.y + 0.05 && !zones.some((k) => k.onCarriageway(c.x, c.z))) inPavement++;
    }
  }
  assert.ok(inZone > 300, `${inZone} car samples on rebuilt streets`);
  assert.ok(inPavement / inZone < 0.02, `${(100 * inPavement / inZone).toFixed(1)}% inside a raised pavement`);
});

test('around a visitor at street level the streets stay lively', () => {
  const at = { x: -172, z: 120 }; // King's Road
  const count = (sim: StreetLife) => sim.cars.filter((c) => Math.hypot(c.x - at.x, c.z - at.z) < 200).length;
  const a = make(19), b = make(19);
  b.setVisitor(at);
  for (let i = 1; i <= 600; i++) { a.step(i / 10); b.step(i / 10); }
  assert.ok(count(b) >= count(a) + 5, `${count(b)} cars within 200 m with the visitor there, ${count(a)} without`);
  assert.ok(b.walkers.filter((w) => Math.hypot(w.x - at.x, w.z - at.z) < 150).length >= 15, 'people nearby too');
});

test('cars stop for the visitor standing in the road', () => {
  const sim = make(5);
  sim.step(0);
  const c = sim.cars[0];
  // stand 8 m ahead of the first car, in its lane
  sim.setVisitor({ x: c.x + c.fx * 8, z: c.z + c.fz * 8 });
  const sx = c.x, sz = c.z;
  for (let i = 1; i <= 100; i++) sim.step(i / 10);
  const moved = Math.hypot(c.x - sx, c.z - sz);
  assert.ok(moved < 6, `the car stopped short of the visitor (moved ${moved.toFixed(1)} m)`);
});

test('models are well formed', () => {
  for (const [name, f] of Object.entries({ ...carModels, ...personModels, ...dogModels })) {
    const v = f();
    assert.equal(v.length % 11, 0, name);
    assert.ok(v.length / 11 > 30 && v.length / 11 < 4000, `${name}: ${v.length / 11} vertices`);
    for (let i = 0; i < v.length; i++) assert.ok(Number.isFinite(v[i]), `${name} finite`);
  }
});
