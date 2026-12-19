import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OSM, greeneryContext } from '../src/map/osmMap';
import { greeneryStats, greeneryTrees } from '../src/map/landmarks/greenery';

const ring = (r: number[]) => { const o: [number, number][] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; };
const inPoly = (x: number, z: number, p: [number, number][]) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins; } return ins; };

test('every mapped OSM tree outside the rebuilt areas is planted at its position (new-standard trees only)', () => {
  const ts = greeneryTrees(greeneryContext());
  const loose = (OSM as unknown as { trees: { osm: string }[] }).trees;
  assert.ok(loose.length >= 80, `${loose.length} loose OSM trees exported`);
  const planted = new Set(ts.filter((t) => t.source === 'osm').map((t) => t.osm));
  assert.ok(planted.size >= 60, `${planted.size} planted at mapped positions`);
  assert.ok(greeneryStats.skippedOsm <= 3, `${greeneryStats.skippedOsm} skipped (in a building or on a carriageway)`);
  // the old cone-shaped scatter is gone from the map builder
  assert.ok(!/\btree\(b,/.test(readFileSync('src/map/osmMap.ts', 'utf8')), 'no palette tree() calls left');
});

test('gardens without mapped trees get planting inside them, clear of buildings and the open sports grounds', () => {
  const ts = greeneryTrees(greeneryContext()).filter((t) => t.source === 'garden');
  assert.ok(ts.length >= 60 && ts.length <= 200, `${ts.length} garden trees`);
  const foot = OSM.buildings.map((b) => ring(b.rings[0]));
  const greens = OSM.areas.filter((a) => a.kind === 'green').map((a) => ({ id: a.id, p: ring(a.ring) }));
  for (const t of ts) {
    assert.ok(greens.some((g) => inPoly(t.x, t.z, g.p)), 'inside a green');
    assert.ok(!foot.some((f) => inPoly(t.x, t.z, f)), 'not in a building');
    assert.ok(!greeneryContext().skipAreas.has(greens.find((g) => inPoly(t.x, t.z, g.p))!.id), 'not on an open playing field');
  }
  const named = ['Markham Square Gardens', 'Sloane Gardens West Garden', 'Cadogan Gardens'];
  for (const n of named) {
    const g = OSM.areas.find((a) => a.name === n)!;
    assert.ok(ts.some((t) => inPoly(t.x, t.z, ring(g.ring))), `${n} is planted`);
  }
});
