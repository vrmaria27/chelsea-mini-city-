// Shop names on the shop fronts. Names come from OpenStreetMap (shop=*, and cafés, restaurants, pubs, banks and
// pharmacies; exported by scripts/osm/process.mjs as `shops`, retrieval date in the map's meta). They are set in
// plain lettering (no logos or house typefaces) on:
//   1. the fascias of the rebuilt shopfronts (every shop unit records its fascia while it is built), matched by
//      the building the shop is in and its distance along the façade;
//   2. for shops in buildings without a modelled shopfront, a painted fascia board on the building's wall that
//      faces the street, centred on the shop's position.
// One shop per fascia; a fascia that matches no shop stays blank.
import type { RGB } from '../../engine/geometry';
import type { SignQuad } from './buildingKit';

type V2 = [number, number];
export interface ShopData { osm: string; name: string; kind: string; x: number; z: number; street: string | null; num: string | null }
export interface Fascia { bid: string | null; corners: number[][]; col: RGB; a: V2; b: V2 }

let current: string | null = null;
const registry: Fascia[] = [];
const seen = new Set<string>();

/** The building whose façade is being built (set by the builders' loop). */
export function setFasciaBuilding(id: string | null): void { current = id; }
export function clearFascias(): void { registry.length = 0; seen.clear(); current = null; }
export function fascias(): readonly Fascia[] { return registry; }

/** Records a fascia's front face: corners bottom-left, bottom-right, top-right, top-left (as seen from the street). */
export function registerFascia(corners: number[][], col: RGB): void {
  const key = corners.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)},${p[2].toFixed(1)}`).join('|');
  if (seen.has(key)) return; // the same façade built at two levels of detail
  seen.add(key);
  registry.push({ bid: current, corners, col, a: [corners[0][0], corners[0][2]], b: [corners[1][0], corners[1][2]] });
}

const segDist = (x: number, z: number, a: V2, b: V2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};
function inPoly(x: number, z: number, r: number[]): boolean {
  let ins = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
const hex2 = (c: RGB) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const hashS = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
const SERIF_KINDS = new Set(['restaurant', 'cafe', 'pub', 'bar', 'jewelry', 'wine', 'books', 'art', 'antiques', 'bakery', 'chocolate', 'perfumery', 'tea']);

/** Lettering colour for a fascia: cream or gilt on dark grounds, near-black on light ones. */
function letterColour(bg: RGB, seed: number): string {
  if (lum(bg) > 0.45) return seed % 3 === 0 ? '#2a3a32' : '#1f1f1d';
  return seed % 4 === 0 ? '#d6bd78' : '#f1ead8';
}

export interface ShopSignInput {
  shops: ShopData[];
  buildings: { id: string; rings: number[][] }[];
  roads: { cls: string; w: number; pts: number[] }[];
  /** Texts already lettered by a landmark model (Peter Jones, Saatchi Gallery…): not repeated. */
  existing: string[];
  /** Ground height for boards on buildings without a modelled shopfront. */
  groundY: (x: number, z: number) => number;
  half: number;
}
export interface ShopSignStats { shops: number; onFascias: number; onBoards: number; skipped: number; fascias: number }
export let shopSignStats: ShopSignStats = { shops: 0, onFascias: 0, onBoards: 0, skipped: 0, fascias: 0 };
export const placedShops: { osm: string; name: string; how: 'fascia' | 'board'; x: number; z: number; d?: number; own?: boolean }[] = [];

export function shopSigns(o: ShopSignInput): SignQuad[] {
  placedShops.length = 0;
  const out: SignQuad[] = [];
  const existing = o.existing.map((t) => t.toLowerCase());
  const shops = o.shops.filter((s) => !existing.some((e) => e.length > 3 && (s.name.toLowerCase().includes(e) || e.includes(s.name.toLowerCase()))));
  const inBuilding = new Map<string, string | null>();
  for (const s of shops) inBuilding.set(s.osm, o.buildings.find((b) => inPoly(s.x, s.z, b.rings[0]))?.id ?? null);
  // 1. fascias: candidate pairs scored by distance, a large bonus when the shop is inside the fascia's building
  const pairs: { s: ShopData; f: number; score: number }[] = [];
  registry.forEach((f, fi) => {
    for (const s of shops) {
      const d = segDist(s.x, s.z, f.a, f.b);
      if (d > 22) continue;
      const own = f.bid && inBuilding.get(s.osm) === f.bid;
      if (!own && d > 9) continue;
      pairs.push({ s, f: fi, score: d - (own ? 15 : 0) });
    }
  });
  pairs.sort((p, q) => p.score - q.score);
  const usedF = new Set<number>(), done = new Set<string>();
  for (const p of pairs) {
    if (usedF.has(p.f) || done.has(p.s.osm)) continue;
    usedF.add(p.f); done.add(p.s.osm);
    const f = registry[p.f], h = hashS(p.s.osm);
    out.push({ corners: f.corners, text: p.s.name, bg: hex2(f.col), fg: letterColour(f.col, h), weight: 600, font: SERIF_KINDS.has(p.s.kind) ? 'serif' : undefined });
    placedShops.push({ osm: p.s.osm, name: p.s.name, how: 'fascia', x: p.s.x, z: p.s.z, d: segDist(p.s.x, p.s.z, f.a, f.b), own: !!f.bid && inBuilding.get(p.s.osm) === f.bid });
  }
  // 2. boards on plainer buildings: the building's wall nearest the shop that faces a street
  const roadSegs = o.roads.filter((r) => r.cls !== 'path').flatMap((r) => { const s: [V2, V2][] = []; for (let i = 0; i + 3 < r.pts.length; i += 2) s.push([[r.pts[i], r.pts[i + 1]], [r.pts[i + 2], r.pts[i + 3]]]); return s; });
  const nearRoad = (x: number, z: number) => Math.min(...roadSegs.map(([a, b]) => segDist(x, z, a, b)));
  let skipped = 0;
  const boards: { a: V2; b: V2 }[] = [];
  for (const s of shops) {
    if (done.has(s.osm)) continue;
    const bid = inBuilding.get(s.osm);
    const cands = bid ? o.buildings.filter((b) => b.id === bid) : o.buildings.filter((b) => { const r = b.rings[0]; for (let i = 0; i + 3 < r.length; i += 2) if (segDist(s.x, s.z, [r[i], r[i + 1]], [r[i + 2], r[i + 3]]) < 8) return true; return false; });
    let best: { a: V2; b: V2; n: V2; t: number; L: number; score: number } | null = null;
    for (const bl of cands) {
      const r = bl.rings[0];
      let A = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; A += r[i] * r[j + 1] - r[j] * r[i + 1]; }
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, a: V2 = [r[i], r[i + 1]], b: V2 = [r[j], r[j + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 2.4) continue;
        const u: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const n: V2 = A > 0 ? [u[1], -u[0]] : [-u[1], u[0]]; // outward
        const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const road = nearRoad(m[0] + n[0] * 3, m[1] + n[1] * 3);
        if (road > 14) continue; // not a street front
        const t = Math.max(1.2, Math.min(L - 1.2, (s.x - a[0]) * u[0] + (s.z - a[1]) * u[1]));
        const score = segDist(s.x, s.z, a, b) + road * 0.5;
        if (!best || score < best.score) best = { a, b, n, t, L, score };
      }
    }
    if (!best) { skipped++; continue; }
    const len = Math.min(best.L - 0.6, Math.max(1.8, s.name.length * 0.24 + 0.6), 7);
    const u: V2 = [(best.b[0] - best.a[0]) / best.L, (best.b[1] - best.a[1]) / best.L];
    let t = Math.max(len / 2 + 0.2, Math.min(best.L - len / 2 - 0.2, best.t));
    // keep boards on the same wall apart
    const P = (tt: number): V2 => [best!.a[0] + u[0] * tt + best!.n[0] * 0.16, best!.a[1] + u[1] * tt + best!.n[1] * 0.16];
    for (let k = 0; k < 6 && boards.some((q) => segDist((P(t)[0]), P(t)[1], q.a, q.b) < 0.4); k++) t = Math.min(best.L - len / 2 - 0.2, t + len + 0.3);
    const p0 = P(t - len / 2), p1 = P(t + len / 2);
    if (boards.some((q) => segDist(p0[0], p0[1], q.a, q.b) < 0.3 || segDist(p1[0], p1[1], q.a, q.b) < 0.3)) { skipped++; continue; }
    boards.push({ a: p0, b: p1 });
    const gy = o.groundY((p0[0] + p1[0]) / 2 + best.n[0] * 2, (p0[1] + p1[1]) / 2 + best.n[1] * 2);
    const y0 = gy + 3.0, y1 = gy + 3.55;
    // corners left→right as seen from the street (the outward normal faces the viewer)
    const [L0, R0] = (u[0] * -best.n[1] + u[1] * best.n[0]) > 0 ? [p1, p0] : [p0, p1];
    const h = hashS(s.osm), bgs = ['#1f2a26', '#22262b', '#2c2420', '#ece6d6', '#243246', '#3b2a2a'];
    const bg = bgs[h % bgs.length];
    out.push({ corners: [[L0[0], y0, L0[1]], [R0[0], y0, R0[1]], [R0[0], y1, R0[1]], [L0[0], y1, L0[1]]], text: s.name, bg, fg: bg === '#ece6d6' ? '#1f1f1d' : h % 4 === 0 ? '#d6bd78' : '#f1ead8', weight: 600, font: SERIF_KINDS.has(s.kind) ? 'serif' : undefined });
    placedShops.push({ osm: s.osm, name: s.name, how: 'board', x: s.x, z: s.z });
  }
  shopSignStats = { shops: o.shops.length, onFascias: done.size, onBoards: placedShops.length - done.size, skipped: skipped + (o.shops.length - shops.length), fascias: registry.length };
  return out;
}
