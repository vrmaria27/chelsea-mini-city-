import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM, osmMap } from '../src/map/osmMap';
import { fascias, placedShops, shopSignStats } from '../src/map/landmarks/shopSigns';


test('shop names: nearly every named OSM shop in the map is lettered, on a fascia where one is modelled', () => {
  osmMap.buildStatic();
  const shops = (OSM as unknown as { shops: { osm: string; name: string }[] }).shops;
  assert.ok(shops.length >= 200, `${shops.length} named shops exported`);
  assert.ok(placedShops.length >= shops.length * 0.95, `${placedShops.length} of ${shops.length} lettered`);
  assert.ok(shopSignStats.onFascias >= 120, `${shopSignStats.onFascias} on modelled fascias`);
  // one name per fascia, and every shop at most once
  assert.equal(new Set(placedShops.map((p) => p.osm)).size, placedShops.length);
  // building the map again does not double the fascias (two levels of detail, repeated builds)
  const n = fascias().length; osmMap.buildStatic(); assert.equal(fascias().length, n);
});

test('a name on a fascia belongs to that building (or one right beside it)', () => {
  osmMap.buildStatic();
  const own = placedShops.filter((p) => p.how === 'fascia' && p.own).length, all = placedShops.filter((p) => p.how === 'fascia').length;
  assert.ok(own / all > 0.95, `${own}/${all} in their own building`);
  for (const p of placedShops.filter((q) => q.how === 'fascia')) assert.ok((p.d ?? 0) < 22, `${p.name} within 22 m of its fascia`);
  // well-known examples sit where they should
  for (const name of ['Boots', 'Rixo', 'Bread Ahead']) assert.ok(placedShops.some((p) => p.name === name && p.how === 'fascia'), `${name} on its fascia`);
});

test('Duke of York Square: its shops are lettered on their own fronts, and the lanes in front of them are walkable', async () => {
  osmMap.buildStatic();
  const { NavField } = await import('../src/explore/nav');
  const nav = new NavField(OSM as unknown as import('../src/explore/nav').NavData);
  const doy = ['Polpo', 'Manicomio', 'Richard Ward', 'Aesop', 'Space NK', 'Taschen', 'A.P.C.', 'Joseph', 'Sunspel', 'Monica Vinader', 'Free People', 'OSKA', 'The Chelsea Grocer'];
  for (const n of doy) assert.ok(placedShops.some((p) => p.name === n && p.how === 'fascia' && p.own), `${n} on a fascia of its building`);
  // the precinct's pedestrian lanes are walkable (at the lane's centre line)
  const lanes = (OSM as unknown as { roads: { cls: string; name: string | null; pts: number[] }[] }).roads.filter((r) => r.cls === 'pedestrian' && r.name === 'Duke of York Square');
  assert.ok(lanes.length >= 3);
  for (const l of lanes) for (let i = 0; i + 3 < l.pts.length; i += 2) {
    const x = (l.pts[i] + l.pts[i + 2]) / 2, z = (l.pts[i + 1] + l.pts[i + 3]) / 2;
    if (Math.abs(x) > 340 || Math.abs(z) > 340) continue;
    const c = nav.classify(x, z);
    assert.ok(c === 'ok' || c === 'tree' || c === 'feature' || c === 'building', `lane at ${x.toFixed(0)},${z.toFixed(0)}: ${c}`);
  }
});
