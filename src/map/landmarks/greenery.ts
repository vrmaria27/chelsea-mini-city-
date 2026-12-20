// Greenery outside the rebuilt streets and squares, all with the same branch-and-leaf-card trees as King's Road.
//   1. Mapped trees: every OpenStreetMap natural=tree node that no street, square or Burton Court plants
//      (exported by scripts/osm/process.mjs as `trees`), at its mapped position. OSM gives no species here,
//      so the crown form is a stylised mix (mostly London plane, some lime-like and smaller ornamental forms).
//   2. Garden planting: communal gardens and greens with few or no mapped trees get trees laid out the way London
//      garden squares are planted (a ring of trees inside the railings around an open lawn; one or two trees
//      in small gardens). Stylised positions, replacing the old cone-shaped decorative scatter.
import type { NatureBuilder } from '../../engine/nature';
import { buildBranches, buildCardFoliage, buildClumpFoliage, planeSkeleton, type TreeSpec } from './planeTree';

type V2 = [number, number];
export interface GreenTreeData { osm: string; x: number; z: number }
export interface GreeneryContext {
  /** OSM trees not planted elsewhere. */
  trees: GreenTreeData[];
  areas: { id: string; kind: string; ring: number[] }[];
  buildings: { rings: number[][] }[];
  roads: { cls: string; w: number; pts: number[] }[];
  /** Areas that keep open grass or are planted by their own model (Burton Court, pitches). */
  skipAreas: Set<string>;
  /** Areas whose mapped trees are planted by their own model (Burton Court). */
  ownTrees: (x: number, z: number) => boolean;
  y: { green: number; street: number };
  half: number;
}
export interface PlantedTree { x: number; z: number; y: number; spec: TreeSpec; yaw: number; phase: number; source: 'osm' | 'garden'; osm?: string }

const ringPts = (r: number[]): V2[] => { const o: V2[] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; };
function inPoly(x: number, z: number, p: V2[]): boolean {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
const segDist = (px: number, pz: number, a: V2, b: V2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L));
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
};
const edgeDist = (x: number, z: number, p: V2[]) => { let d = 1e9; for (let i = 0; i < p.length; i++) d = Math.min(d, segDist(x, z, p[i], p[(i + 1) % p.length])); return d; };
const areaOf = (p: V2[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const hashN = (n: number) => { let h = 2166136261 ^ Math.imul(n, 374761393); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hashS = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };

/** Crown forms: a mature plane, a tall narrow lime-like tree, and a smaller ornamental (cherry/rowan-like). */
export function treeForm(seed: number, scale = 1): TreeSpec {
  const r1 = hashN(seed * 3 + 1), r2 = hashN(seed * 3 + 2), r3 = hashN(seed * 3 + 3), k = hashN(seed * 3 + 4);
  const s = Math.max(0.55, Math.min(1.1, scale));
  if (k < 0.55) return { height: (15 + r1 * 6) * s, spread: (9 + r2 * 3.5) * s, clearTrunk: 3 + r3 * 1.2, trunkR: (0.36 + r1 * 0.14) * s, seed: 4100 + Math.floor(r3 * 900) };
  if (k < 0.82) return { height: (13 + r1 * 4) * s, spread: (6 + r2 * 1.8) * s, clearTrunk: 2.4 + r3 * 0.8, trunkR: (0.28 + r1 * 0.08) * s, seed: 5200 + Math.floor(r3 * 900) };
  return { height: (7.5 + r1 * 3) * s, spread: (5 + r2 * 2) * s, clearTrunk: 1.6 + r3 * 0.6, trunkR: (0.18 + r1 * 0.06) * s, seed: 6300 + Math.floor(r3 * 900) };
}

let cache: { ctx: GreeneryContext; out: PlantedTree[] } | null = null;
export const greeneryStats = { osm: 0, garden: 0, skippedOsm: 0 };

export function greeneryTrees(ctx: GreeneryContext): PlantedTree[] {
  if (cache?.ctx === ctx) return cache.out;
  const out: PlantedTree[] = [];
  const blds = ctx.buildings.map((b) => ringPts(b.rings[0]));
  const greens = ctx.areas.filter((a) => a.kind === 'green').map((a) => ({ id: a.id, p: ringPts(a.ring) }));
  const roadSegs = ctx.roads.filter((r) => r.cls === 'main' || r.cls === 'street' || r.cls === 'service').flatMap((r) => {
    const p = ringPts(r.pts), o: { a: V2; b: V2; hw: number }[] = [];
    for (let i = 0; i + 1 < p.length; i++) o.push({ a: p[i], b: p[i + 1], hw: r.w / 2 });
    return o;
  });
  const inBuilding = (x: number, z: number, m: number) => blds.some((p) => inPoly(x, z, p) || edgeDist(x, z, p) < m);
  const onCarriageway = (x: number, z: number) => roadSegs.some((s) => segDist(x, z, s.a, s.b) < s.hw - 0.3);
  const clearOfOthers = (x: number, z: number, d: number) => !out.some((t) => Math.hypot(t.x - x, t.z - z) < d);
  let skipped = 0;
  // 1. mapped trees
  for (const t of ctx.trees) {
    if (ctx.ownTrees(t.x, t.z)) continue;
    if (inBuilding(t.x, t.z, 0.6) || onCarriageway(t.x, t.z) || !clearOfOthers(t.x, t.z, 2.5)) { skipped++; continue; }
    const g = greens.find((a) => inPoly(t.x, t.z, a.p));
    const seed = hashS(t.osm);
    // street trees beside buildings are kept smaller so their crowns don't swallow façades
    const room = Math.min(...blds.map((p) => edgeDist(t.x, t.z, p)), 30);
    out.push({ x: t.x, z: t.z, y: g ? ctx.y.green : ctx.y.street, spec: treeForm(seed, 0.6 + room / 20), yaw: hashN(seed) * Math.PI * 2, phase: hashN(seed + 9) * 6.28, source: 'osm', osm: t.osm });
  }
  const osmCount = out.length;
  // 2. gardens with no mapped trees
  let id = 0;
  for (const a of greens) {
    if (ctx.skipAreas.has(a.id)) continue;
    const A = areaOf(a.p);
    // gardens well covered by mapped trees keep just those; a garden with only one or two gets planted round them
    const mapped = ctx.trees.filter((t) => inPoly(t.x, t.z, a.p)).length;
    if (mapped >= Math.max(2, A / 500)) continue;
    if (A < 120) continue;
    const ok = (x: number, z: number, edge: number, sep: number) =>
      inPoly(x, z, a.p) && edgeDist(x, z, a.p) >= edge && Math.abs(x) < ctx.half - 3 && Math.abs(z) < ctx.half - 3 && !inBuilding(x, z, 3) && clearOfOthers(x, z, sep);
    const before = out.length;
    if (A >= 900) {
      // a ring inside the railings, about 13 m apart, leaving the lawn open
      for (let i = 0; i < a.p.length; i++) {
        const p0 = a.p[i], p1 = a.p[(i + 1) % a.p.length], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (L < 6) continue;
        const u: V2 = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L];
        for (let s = 4; s < L - 3; s += 13) {
          const r = hashN(id++ * 5 + 11);
          // inward: try both normals, keep the one inside
          for (const sg of [1, -1]) {
            const ins = 3.6 + r * 1.2;
            const x = p0[0] + u[0] * s - u[1] * ins * sg, z = p0[1] + u[1] * s + u[0] * ins * sg;
            if (ok(x, z, 3, 10)) { out.push(gardenTree(x, z, ctx.y.green, id, Math.min(1, Math.sqrt(A) / 60 + 0.45))); break; }
          }
        }
      }
    }
    // small gardens (or a ring that found no room): one tree per ~350 m², well apart, away from the edges
    // (a long, narrow garden is planted along its length, about one tree per 9 m)
    let per = 0; for (let i = 0; i < a.p.length; i++) { const p0 = a.p[i], p1 = a.p[(i + 1) % a.p.length]; per += Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); }
    const want = A >= 900 ? 0 : Math.max(1, Math.min(7, Math.floor(Math.max(A / 350, per / 2 / 9))));
    const xs = a.p.map((q) => q[0]), zs = a.p.map((q) => q[1]);
    for (let k = 0, placed = 0; k < 160 && placed < want; k++) {
      const x = Math.min(...xs) + hashN(id * 7 + k) * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + hashN(id * 7 + k + 101) * (Math.max(...zs) - Math.min(...zs));
      if (ok(x, z, Math.min(2.2, Math.max(1.2, A / per)), 7)) { out.push(gardenTree(x, z, ctx.y.green, id + k, 0.6 + Math.min(0.3, A / 3000))); placed++; }
    }
    id++;
    void before;
  }
  greeneryStats.osm = osmCount; greeneryStats.garden = out.length - osmCount; greeneryStats.skippedOsm = skipped;
  cache = { ctx, out };
  return out;
}

function gardenTree(x: number, z: number, y: number, seed: number, scale: number): PlantedTree {
  const sd = 90000 + seed;
  return { x, z, y, spec: treeForm(sd, scale), yaw: hashN(sd) * Math.PI * 2, phase: hashN(sd + 3) * 6.28, source: 'garden' };
}

export function addGreeneryNature(ctx: GreeneryContext, n: { branches: NatureBuilder; core: NatureBuilder; cards: NatureBuilder; lowB: NatureBuilder; lowF: NatureBuilder }): number {
  const ts = greeneryTrees(ctx);
  for (const t of ts) {
    const sk = planeSkeleton(t.spec);
    const o = { x: t.x, y: t.y, z: t.z, yaw: t.yaw, phase: t.phase };
    // a leaner build than the close-up street trees (no fine twigs, one leaf card per tip): these are mostly
    // seen from a distance, over railings or between buildings, and there are many of them
    buildBranches(n.branches, sk, o, 0, 1, (k) => (k === 0 ? 6 : 4));
    buildCardFoliage(n.core, n.cards, sk, o, 1);
    buildBranches(n.lowB, sk, o, 0, 1, (k) => (k === 0 ? 6 : 4));
    buildClumpFoliage(n.lowF, sk, o, 0.2);
  }
  return ts.length;
}
