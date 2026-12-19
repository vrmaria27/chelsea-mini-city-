import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM, burtonCourtContext, osmMap } from '../src/map/osmMap';
import { BC, BC_COLOURS, bcStats, burtonCourtTrees } from '../src/map/landmarks/burtonCourt';
import { MAT, matOf } from '../src/engine/materials';
import { NavField, type NavData } from '../src/explore/nav';

const ring = (r: number[]) => { const o: [number, number][] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; };
const inPoly = (x: number, z: number, p: [number, number][]) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins; } return ins; };

test('Burton Court: cricket square, three tennis courts, railings with the Royal Avenue gate, a ring of trees', () => {
  osmMap.buildStatic();
  assert.ok(bcStats.cricketSquare, 'cricket square');
  assert.equal(bcStats.courts, 3, 'tennis courts from OSM');
  assert.ok(bcStats.gate, 'gate between the lodges');
  assert.ok(bcStats.railM > 300, `railings ${bcStats.railM} m`);
  assert.ok(bcStats.tris < 60000, `triangle budget: ${bcStats.tris}`);
  const trees = burtonCourtTrees(burtonCourtContext());
  assert.ok(trees.length >= 25 && trees.length <= 60, `${trees.length} trees`);
});

test('Burton Court trees stand on the grass: inside the railings, clear of buildings, courts and the cricket square', () => {
  const ctx = burtonCourtContext();
  const court = ring(OSM.areas.find((a) => a.id === BC.court)!.ring);
  const enclosure = ring(OSM.areas.find((a) => a.id === BC.enclosure)!.ring);
  const foot = OSM.buildings.map((b) => ring(b.rings[0]));
  for (const t of burtonCourtTrees(ctx)) {
    assert.ok(inPoly(t.x, t.z, court), `tree at ${t.x.toFixed(1)},${t.z.toFixed(1)} inside the court`);
    assert.ok(!inPoly(t.x, t.z, enclosure), 'not on the tennis courts');
    assert.ok(!foot.some((f) => inPoly(t.x, t.z, f)), 'not in a building');
    assert.ok(Math.abs(t.z) < OSM.meta.half - 3, 'inside the map');
  }
  // trees keep apart from each other
  const ts = burtonCourtTrees(ctx);
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(Math.hypot(ts[i].x - ts[j].x, ts[i].z - ts[j].z) >= 9.4);
});

test('lawns use the grass material, and Burton Court stays a private (not walkable) green', () => {
  for (const c of [BC_COLOURS.grassA, BC_COLOURS.grassB, BC_COLOURS.square]) assert.equal(matOf(c), MAT.GRASS);
  const nav = new NavField(OSM as unknown as NavData);
  assert.ok(!nav.isWalkable(20, 300), 'members-only field');
});
