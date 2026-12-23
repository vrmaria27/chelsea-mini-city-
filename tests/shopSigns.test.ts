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
