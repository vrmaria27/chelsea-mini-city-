import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM, osmMap } from '../src/map/osmMap';
import { NavField, type NavData } from '../src/explore/nav';
import { AVENUE_GROUND, AVENUE_ID, avenueLayout } from '../src/map/landmarks/royalAvenueLayout';
import { avenueStats } from '../src/map/landmarks/royalAvenue';
import { MAT, matOf } from '../src/engine/materials';
import { hex } from '../src/engine/geometry';

const ring = OSM.areas.find((a) => a.id === AVENUE_ID)!.ring;
const l = avenueLayout(ring);
const nav = new NavField(OSM as unknown as NavData);
const P = (s: number, t: number): [number, number] => [l.cx + l.u[0] * s + l.v[0] * t, l.cz + l.u[1] * s + l.v[1] * t];

test('Royal Avenue: two rows of limes, benches, low railings around the gravel with an opening at each end', () => {
  osmMap.buildStatic();
  assert.ok(l.hl > 60 && l.hw > 7, 'the OSM gravel walk');
  assert.ok(l.trees.length >= 24 && l.trees.length <= 40, `${l.trees.length} limes`);
  assert.ok(avenueStats.benches >= 6, `${avenueStats.benches} benches`);
  assert.ok(avenueStats.railM > 2 * (2 * l.hl - 2) + 2 * (2 * l.hw - 6), `railings ${avenueStats.railM} m`);
  assert.equal(l.openings.length, 2);
  // the King's Road end is the near (north-west) end
  assert.ok(Math.hypot(l.openings[0].c[0] + 162, l.openings[0].c[1] - 146) < 6, 'opening on King\'s Road');
});

test('the gravel is walkable inside the railings, entered at the ends; railings, trunks and benches block', () => {
  for (let s = -l.hl + 4; s < l.hl - 4; s += 6) {
    const [x, z] = P(s, 0);
    assert.equal(nav.classify(x, z), 'ok', `centre of the walk at s=${s.toFixed(0)}`);
    assert.equal(nav.groundY(x, z), AVENUE_GROUND);
  }
  for (const o of l.openings) assert.equal(nav.classify(o.c[0], o.c[1]), 'ok', 'opening');
  // across the long railings: blocked between the openings
  for (let s = -l.hl + 8; s < l.hl - 8; s += 10) for (const side of [-1, 1]) {
    const [x, z] = P(s, side * (l.hw - 0.35));
    assert.notEqual(nav.classify(x, z), 'ok', `railing at s=${s.toFixed(0)}`);
  }
  for (const t of l.trees) assert.equal(nav.classify(t.x, t.z), 'tree');
  for (const b of l.benches) assert.notEqual(nav.classify(b.x, b.z), 'ok');
});

test('both sides of Royal Avenue are rebuilt streets, and the gravel uses the gravel material', () => {
  const ids = (OSM as unknown as { corridors: { id: string }[] }).corridors.map((c) => c.id);
  assert.ok(ids.includes('sd-royal-ave') && ids.includes('sd-royal-ave-w'));
  const west = OSM.buildings.filter((b) => b.custom?.startsWith('sd:') && ['w901038383', 'w901038384'].includes(b.id));
  assert.equal(west.length, 2, 'west terraces have façades');
  assert.equal(matOf(hex('#b3a07e')), MAT.GRAVEL);
});
