// Street life: cars on the real road network and pedestrians (some with a child or a dog) on the
// pavements and paths. Pure logic, no rendering: each frame it fills one instance array per model for the
// renderer's instanced draw (x, y, z, yaw, r, g, b, walk phase, look).
//
// Cars drive on the left (UK). They follow the OSM road centre lines offset into a lane, pick a turn at
// each junction, keep their distance from whatever is ahead in their lane (cars, people crossing, the
// visitor), and leave and re-enter at the edge of the map. Pedestrians walk along validated pavement
// strips beside the roads and along footways, crossing between them where the ground allows. Nothing
// here is a traffic model: it is gentle background life.
import { rng } from '../engine/geometry';
import { INSTANCE_FLOATS } from '../engine/renderer';

export interface LifeRoad { cls: string; hw: string; w: number; wv?: number[]; pts: number[]; name?: string }
export interface LifeArea { kind: string; ring: number[]; name?: string }
/** A rebuilt street (King's Road and the corridors): its fitted centre line and carriageway width. */
export interface LifeCorridor {
  name: string; sStart: number; sEnd: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  near(x: number, z: number): { d: number; s: number; p: [number, number]; t: [number, number] };
  hw(s: number): number;
}
export interface LifeNav { classify(x: number, z: number): string; groundY(x: number, z: number): number; readonly corridors?: readonly LifeCorridor[] }

export type CarKind = 'taxi' | 'sports' | 'hatch';
export type PersonKind = 'adult' | 'dress' | 'child' | 'senior';
export type DinerKind = 'seated' | 'seatedDress';
/** Someone sitting still (Vardo's terrace): drawn every frame, never simulated. */
export interface Diner { x: number; y: number; z: number; yaw: number; dress: boolean; look: number; col: [number, number, number] }
export type DogKind = 'dogLarge' | 'dogSmall';
export type ModelId = CarKind | PersonKind | DogKind | DinerKind;
export const MODEL_IDS: ModelId[] = ['taxi', 'sports', 'hatch', 'adult', 'dress', 'child', 'senior', 'dogLarge', 'dogSmall', 'seated', 'seatedDress'];

const CAR_HW = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const FOOT_HW = new Set(['footway', 'pedestrian', 'path']);

type RGB = [number, number, number];
const PAINTS: Record<CarKind, RGB[]> = {
  // most cabs are black; a few in other liveries
  // London cabs are overwhelmingly black; the odd one is silver, maroon or dark blue
  taxi: [[0.03, 0.03, 0.035], [0.03, 0.03, 0.035], [0.03, 0.03, 0.035], [0.03, 0.03, 0.035], [0.035, 0.035, 0.04], [0.03, 0.03, 0.035], [0.035, 0.035, 0.04], [0.03, 0.03, 0.035], [0.03, 0.03, 0.035], [0.52, 0.53, 0.55], [0.28, 0.05, 0.07], [0.06, 0.12, 0.24]],
  sports: [[0.7, 0.71, 0.72], [0.74, 0.07, 0.06], [0.9, 0.9, 0.88], [0.08, 0.08, 0.09], [0.92, 0.75, 0.1], [0.12, 0.24, 0.5], [0.2, 0.36, 0.3]],
  hatch: [[0.06, 0.26, 0.16], [0.72, 0.08, 0.07], [0.55, 0.72, 0.84], [0.08, 0.08, 0.09], [0.9, 0.78, 0.2], [0.7, 0.7, 0.72], [0.15, 0.28, 0.55]],
};
const CLOTHES: RGB[] = [
  [0.14, 0.18, 0.32], [0.72, 0.58, 0.4], [0.33, 0.37, 0.22], [0.45, 0.1, 0.14], [0.22, 0.22, 0.24], [0.88, 0.86, 0.8],
  [0.7, 0.14, 0.12], [0.1, 0.38, 0.4], [0.78, 0.6, 0.18], [0.1, 0.1, 0.11], [0.5, 0.55, 0.62], [0.55, 0.32, 0.45], [0.24, 0.42, 0.62],
];
const FUR: RGB[] = [[0.1, 0.09, 0.08], [0.78, 0.6, 0.32], [0.42, 0.26, 0.15], [0.9, 0.86, 0.78], [0.55, 0.53, 0.5], [0.62, 0.4, 0.22]];

export interface LifeCounts { cars: number; walkers: number; dogs: number; children: number }
export const FULL_COUNTS: LifeCounts = { cars: 72, walkers: 130, dogs: 30, children: 14 };

/** Busier around the places a visitor explores: Sloane Square, King's Road, Duke of York Square. */
const BUSY: [number, number, number][] = [[177, -150, 90], [0, 30, 70], [-140, 140, 70], [-60, 80, 60], [-230, 190, 60]];
const busyWeight = (x: number, z: number) => (BUSY.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r) ? 4 : 1);

interface Path { pts: Float64Array; y: Float64Array; cum: Float64Array; len: number; room?: Float64Array }

interface Lane {
  path: Path; edge: number; rev: boolean; from: string; to: string;
  main: boolean; exit: boolean; uturn: boolean;
}

interface Car {
  kind: CarKind; col: RGB; lane: Lane; path: Path; s: number; v: number; vmax: number;
  x: number; z: number; y: number; fx: number; fz: number; stuck: number; ghost: number; active: boolean;
}

interface PedEdge { a: number; b: number; path: Path; rpath: Path }
interface PedEnd { edge: number; atStart: boolean; x: number; z: number; links: { end: number; path: Path }[] }

interface Walker {
  kind: PersonKind; col: RGB; look: number; speed: number; stride: number; side: number;
  path: Path; s: number; end: number; // the endpoint this path leads to (-1 = an edge end via a connector)
  onEdge: boolean; edge: number; atEnd: number;
  x: number; z: number; y: number; fx: number; fz: number; v: number; phase: number; wait: number; active: boolean;
}

interface Follower {
  kind: PersonKind | DogKind; col: RGB; look: number; leader: number; side: number; back: number; stride: number;
  x: number; z: number; y: number; yaw: number; phase: number; active: boolean;
}

function makePath(pts: number[], yOf: (x: number, z: number) => number): Path {
  const n = pts.length / 2;
  const p = new Float64Array(pts), y = new Float64Array(n), cum = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    y[i] = yOf(p[i * 2], p[i * 2 + 1]);
    if (i) cum[i] = cum[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  }
  return { pts: p, y, cum, len: cum[n - 1] };
}

function reversePath(pt: Path): Path {
  const n = pt.y.length, pts: number[] = [];
  for (let i = n - 1; i >= 0; i--) pts.push(pt.pts[i * 2], pt.pts[i * 2 + 1]);
  const ys = Array.from(pt.y).reverse();
  return makePath(pts, (() => { let k = 0; return () => ys[k++]; })());
}

/** Position, height and direction at distance s along a path (written into out). */
function sample(pt: Path, s: number, out: { x: number; z: number; y: number; fx: number; fz: number; room?: number }): void {
  const { cum, pts } = pt, n = cum.length;
  s = Math.max(0, Math.min(pt.len, s));
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg;
  const ax = pts[lo * 2], az = pts[lo * 2 + 1], bx = pts[hi * 2], bz = pts[hi * 2 + 1];
  out.x = ax + (bx - ax) * t;
  out.z = az + (bz - az) * t;
  out.y = pt.y[lo] + (pt.y[hi] - pt.y[lo]) * t;
  if (pt.room && 'room' in out) (out as { room: number }).room = Math.min(pt.room[lo], pt.room[hi]);
  const l = Math.hypot(bx - ax, bz - az) || 1;
  out.fx = (bx - ax) / l;
  out.fz = (bz - az) / l;
}

/** Offsets a polyline sideways (positive = to the left of its direction of travel; map x east, z south). */
function offsetLine(pts: number[], d: number): number[] {
  const n = pts.length / 2, out: number[] = [];
  for (let i = 0; i < n; i++) {
    let lx = 0, lz = 0;
    for (const [a, b] of [[i - 1, i], [i, i + 1]]) {
      if (a < 0 || b >= n) continue;
      const dx = pts[b * 2] - pts[a * 2], dz = pts[b * 2 + 1] - pts[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
      lx += dz / l; lz += -dx / l; // left of travel
    }
    const l = Math.hypot(lx, lz) || 1;
    out.push(pts[i * 2] + (lx / l) * d, pts[i * 2 + 1] + (lz / l) * d);
  }
  return out;
}

/** Cuts `trim` metres off both ends of a polyline (empty if too short). */
function trimLine(pts: number[], trim: number): number[] {
  const n = pts.length / 2;
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]));
  const L = cum[n - 1];
  if (L <= trim * 2 + 4) return [];
  const at = (s: number) => {
    let i = 1;
    while (i < n - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return [pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * t, pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * t];
  };
  const out = [...at(trim)];
  for (let i = 1; i < n - 1; i++) if (cum[i] > trim && cum[i] < L - trim) out.push(pts[i * 2], pts[i * 2 + 1]);
  out.push(...at(L - trim));
  return out;
}

/** Resamples a polyline every `step` metres (keeping its ends). */
function resample(pts: number[], step: number): number[] {
  const n = pts.length / 2, out = [pts[0], pts[1]];
  let carry = 0;
  for (let i = 1; i < n; i++) {
    const ax = pts[i * 2 - 2], az = pts[i * 2 - 1], bx = pts[i * 2], bz = pts[i * 2 + 1];
    const L = Math.hypot(bx - ax, bz - az);
    let s = step - carry;
    while (s < L) { out.push(ax + ((bx - ax) * s) / L, az + ((bz - az) * s) / L); s += step; }
    carry = L - (s - step);
  }
  const lx = out[out.length - 2], lz = out[out.length - 1];
  if (Math.hypot(lx - pts[n * 2 - 2], lz - pts[n * 2 - 1]) > 0.2) out.push(pts[n * 2 - 2], pts[n * 2 - 1]);
  return out;
}

export class StreetLife {
  readonly lanes: Lane[] = [];
  private out = new Map<string, Lane[]>();
  private portals: Lane[] = [];
  readonly cars: Car[] = [];
  readonly pedEdges: PedEdge[] = [];
  readonly pedEnds: PedEnd[] = [];
  readonly walkers: Walker[] = [];
  readonly followers: Follower[] = [];
  /** Instance data per model, filled by step(). */
  readonly groups = new Map<ModelId, { data: Float32Array; count: number }>();
  private visitor: { x: number; z: number } | null = null;
  private lastTime = -1;
  private rand: () => number;
  private tmp = { x: 0, z: 0, y: 0, fx: 0, fz: 1, room: 0 };
  private density = 1;

  private diners: Diner[];

  constructor(roads: LifeRoad[], private nav: LifeNav, private roadY: (cls: string) => number, opts: { seed?: number; counts?: LifeCounts; plazas?: LifeArea[]; diners?: Diner[] } = {}) {
    this.diners = opts.diners ?? [];
    this.rand = rng(opts.seed ?? 1987);
    const counts = opts.counts ?? FULL_COUNTS;
    this.buildRoads(roads);
    this.buildPavements(roads, opts.plazas ?? []);
    for (const id of MODEL_IDS) {
      const max = id === 'taxi' || id === 'sports' || id === 'hatch' ? counts.cars : id === 'dogLarge' || id === 'dogSmall' ? counts.dogs : id === 'seated' || id === 'seatedDress' ? this.diners.length : counts.walkers + counts.children;
      this.groups.set(id, { data: new Float32Array(Math.max(1, max) * INSTANCE_FLOATS), count: 0 });
    }
    this.spawnCars(counts.cars);
    this.spawnWalkers(counts.walkers, counts.dogs, counts.children);
  }

  // ---- networks -----------------------------------------------------------------------------------

  private buildRoads(roads: LifeRoad[]): void {
    const key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
    const car = roads.filter((r) => CAR_HW.has(r.hw) && r.pts.length >= 4);
    const count = new Map<string, number>();
    for (const r of car) for (let i = 0; i < r.pts.length; i += 2) { const k = key(r.pts[i], r.pts[i + 1]); count.set(k, (count.get(k) ?? 0) + 1); }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const r of car) for (let i = 0; i < r.pts.length; i += 2) { minX = Math.min(minX, r.pts[i]); maxX = Math.max(maxX, r.pts[i]); minZ = Math.min(minZ, r.pts[i + 1]); maxZ = Math.max(maxZ, r.pts[i + 1]); }
    const nearEdge = (k: string) => { const [x, z] = k.split(',').map((v) => +v / 2); return x - minX < 30 || maxX - x < 30 || z - minZ < 30 || maxZ - z < 30; };
    const pieces: { pts: number[]; w: number; cls: string; a: string; b: string; name: string }[] = [];
    for (const r of car) {
      const n = r.pts.length / 2;
      let start = 0;
      for (let i = 1; i < n; i++) {
        const k = key(r.pts[i * 2], r.pts[i * 2 + 1]);
        if (i === n - 1 || (count.get(k) ?? 0) >= 2) {
          const pts = r.pts.slice(start * 2, i * 2 + 2);
          const w = r.wv ? Math.min(...r.wv.slice(start, i + 1)) : r.w;
          let L = 0;
          for (let j = 2; j < pts.length; j += 2) L += Math.hypot(pts[j] - pts[j - 2], pts[j + 1] - pts[j - 1]);
          if (L > 1) pieces.push({ pts, w, cls: r.cls, a: key(pts[0], pts[1]), b: key(pts[pts.length - 2], pts[pts.length - 1]), name: r.name ?? '' });
          start = i;
        }
      }
    }
    const degree = new Map<string, number>();
    for (const p of pieces) for (const k of [p.a, p.b]) degree.set(k, (degree.get(k) ?? 0) + 1);
    pieces.forEach((p, e) => {
      const off = Math.max(1.4, Math.min(2.6, p.w / 4));
      const y = this.roadY(p.cls) + 0.01;
      for (const rev of [false, true]) {
        const line = rev ? [...p.pts].reverse().reduce<number[]>((o, v, i, arr) => (i % 2 ? o : (o.push(arr[i + 1], v), o)), []) : p.pts;
        const lane: Lane = {
          path: makePath(this.snapToCorridors(resample(offsetLine(line, off), 4), off, p.name), () => y),
          edge: e, rev, from: rev ? p.b : p.a, to: rev ? p.a : p.b, main: p.cls === 'main',
          exit: false, uturn: false,
        };
        const deg = degree.get(lane.to) ?? 0;
        if (deg <= 1) { if (nearEdge(lane.to)) lane.exit = true; else lane.uturn = true; }
        this.lanes.push(lane);
        const list = this.out.get(lane.from) ?? [];
        list.push(lane);
        this.out.set(lane.from, list);
        if ((degree.get(lane.from) ?? 0) <= 1 && nearEdge(lane.from)) this.portals.push(lane);
      }
    });
  }

  /**
   * On the rebuilt streets the kerbs follow each corridor's own fitted centre line and carriageway width,
   * which can differ from the OSM road a little: move lane points into the corridor's lane on the same side.
   */
  private snapToCorridors(pts: number[], off: number, name: string): number[] {
    // only the corridor rebuilt for this street (the same street name)
    const cs = (this.nav.corridors ?? []).filter((c) => c.name === name);
    if (!cs.length) return pts;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], z = pts[i + 1];
      for (const c of cs) {
        const b = c.bounds;
        if (x < b.minX - 8 || x > b.maxX + 8 || z < b.minZ - 8 || z > b.maxZ + 8) continue;
        const q = c.near(x, z);
        if (q.s < c.sStart - 8 || q.s > c.sEnd + 8) continue;
        const hw = c.hw(q.s);
        if (q.d > hw + 3) continue;
        // which side of the corridor line this lane point is on
        const nx = -q.t[1], nz = q.t[0];
        const side = (x - q.p[0]) * nx + (z - q.p[1]) * nz >= 0 ? 1 : -1;
        const o = Math.max(1.1, Math.min(off, hw * 0.5));
        pts[i] = q.p[0] + nx * o * side;
        pts[i + 1] = q.p[1] + nz * o * side;
        break;
      }
    }
    return pts;
  }

  private walkable(x: number, z: number): boolean {
    return this.nav.classify(x, z) === 'ok';
  }

  /** Runs of a polyline (sampled every 1.5 m) that stay on walkable ground, at least `min` metres long. */
  private validRuns(pts: number[], min: number): number[][] {
    const s = resample(pts, 1.5), runs: number[][] = [];
    let cur: number[] = [];
    for (let i = 0; i < s.length; i += 2) {
      if (this.walkable(s[i], s[i + 1])) cur.push(s[i], s[i + 1]);
      else { if (cur.length) runs.push(cur); cur = []; }
    }
    if (cur.length) runs.push(cur);
    return runs.filter((r) => {
      let L = 0;
      for (let i = 2; i < r.length; i += 2) L += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]);
      return L >= min;
    });
  }

  private pedY = (x: number, z: number) => {
    const c = this.nav.classify(x, z);
    return c === 'carriageway' ? this.roadY('main') + 0.01 : this.nav.groundY(x, z);
  };

  /** How far to the left of a walking path each point can be offset and stay on walkable ground. */
  private withRoom(pt: Path): Path {
    const n = pt.y.length, room = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const j = Math.min(n - 1, i + 1), k = Math.max(0, i - 1);
      const dx = pt.pts[j * 2] - pt.pts[k * 2], dz = pt.pts[j * 2 + 1] - pt.pts[k * 2 + 1], l = Math.hypot(dx, dz) || 1;
      const lx = dz / l, lz = -dx / l, x = pt.pts[i * 2], z = pt.pts[i * 2 + 1];
      room[i] = this.walkable(x + lx * 0.65, z + lz * 0.65) ? 0.6 : this.walkable(x + lx * 0.35, z + lz * 0.35) ? 0.3 : 0;
    }
    pt.room = room;
    return pt;
  }

  private buildPavements(roads: LifeRoad[], plazas: LifeArea[]): void {
    const lines: number[][] = [];
    // open squares: a few straight walks across each one, between walkable points on opposite sides
    for (const a of plazas) {
      const r = a.ring, n = r.length / 2;
      let cx = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += r[i * 2]; cz += r[i * 2 + 1]; }
      cx /= n; cz /= n;
      for (let k = 0; k < 8; k++) {
        const i = Math.floor(this.rand() * n), j = (i + Math.floor(n / 3) + Math.floor(this.rand() * (n / 3))) % n;
        // pull both ends a little inside the outline
        const ax = r[i * 2] + (cx - r[i * 2]) * 0.15, az = r[i * 2 + 1] + (cz - r[i * 2 + 1]) * 0.15;
        const bx = r[j * 2] + (cx - r[j * 2]) * 0.15, bz = r[j * 2 + 1] + (cz - r[j * 2 + 1]) * 0.15;
        // bend through a point near the middle so the walks don't all cross at one spot
        const mx = cx + (this.rand() - 0.5) * 12, mz = cz + (this.rand() - 0.5) * 12;
        lines.push(...this.validRuns([ax, az, mx, mz, bx, bz], 10));
      }
    }
    for (const r of roads) {
      if (r.pts.length < 4) continue;
      if (CAR_HW.has(r.hw) || r.hw === 'service') {
        const w = r.wv ? Math.max(...r.wv) : r.w;
        for (const side of [1, -1]) {
          // the pavement strip just beyond the kerb: try a few distances, keep the one that walks furthest
          let best: number[][] = [], bestLen = 0;
          for (const d of [w / 2 + 1.6, w / 2 + 2.6, w / 2 + 1.0, w / 2 + 3.6]) {
            const runs = this.validRuns(trimLine(offsetLine(r.pts, side * d), 1), 8);
            const len = runs.reduce((s, q) => s + q.length, 0);
            if (len > bestLen) { best = runs; bestLen = len; }
          }
          lines.push(...best);
        }
      } else if (FOOT_HW.has(r.hw)) {
        lines.push(...this.validRuns(r.pts, 6));
      }
    }
    for (const pts of lines) {
      const sparse = resample(pts, 3);
      const path = makePath(sparse, this.pedY);
      const e = this.pedEdges.length;
      const a = this.pedEnds.length, b = a + 1;
      this.pedEnds.push({ edge: e, atStart: true, x: sparse[0], z: sparse[1], links: [] });
      this.pedEnds.push({ edge: e, atStart: false, x: sparse[sparse.length - 2], z: sparse[sparse.length - 1], links: [] });
      this.pedEdges.push({ a, b, path: this.withRoom(path), rpath: this.withRoom(reversePath(path)) });
    }
    // connect nearby ends where the straight line between them can be walked (crossing a road is fine)
    const cell = 14, grid = new Map<string, number[]>();
    const gk = (x: number, z: number) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    this.pedEnds.forEach((p, i) => { const k = gk(p.x, p.z); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); });
    this.pedEnds.forEach((p, i) => {
      const cx = Math.floor(p.x / cell), cz = Math.floor(p.z / cell);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
        for (const j of grid.get(`${gx},${gz}`) ?? []) {
          if (j <= i) continue;
          const q = this.pedEnds[j];
          if (q.edge === p.edge) continue;
          const d = Math.hypot(q.x - p.x, q.z - p.z);
          if (d > 13) continue;
          let road = 0, n = Math.max(2, Math.ceil(d / 0.75)), ok = true;
          for (let k = 1; k < n; k++) {
            const x = p.x + ((q.x - p.x) * k) / n, z = p.z + ((q.z - p.z) * k) / n, c = this.nav.classify(x, z);
            if (c === 'carriageway') road++;
            else if (c !== 'ok') { ok = false; break; }
          }
          if (!ok || road > n * 0.75) continue;
          const path = makePath(d < 0.05 ? [p.x, p.z, q.x + 0.01, q.z] : [p.x, p.z, q.x, q.z], this.pedY);
          p.links.push({ end: j, path });
          q.links.push({ end: i, path: reversePath(path) });
        }
      }
    });
  }

  // ---- spawning --------------------------------------------------------------------------------------

  private pick<T>(a: T[]): T { return a[Math.floor(this.rand() * a.length)]; }

  /** Weighted choice: through traffic keeps mostly to the main roads. */
  private pickLane(a: Lane[], exitWeight = 0.5): Lane {
    const w = a.map((l) => (l.main ? 4 : 1) * (l.exit ? exitWeight : 1));
    let r = this.rand() * w.reduce((s, v) => s + v, 0);
    for (let i = 0; i < a.length; i++) { r -= w[i]; if (r <= 0) return a[i]; }
    return a[a.length - 1];
  }

  private carAt(car: Car, lane: Lane, s: number): void {
    car.lane = lane; car.path = lane.path; car.s = s;
    sample(car.path, s, this.tmp);
    car.x = this.tmp.x; car.z = this.tmp.z; car.y = this.tmp.y; car.fx = this.tmp.fx; car.fz = this.tmp.fz;
  }

  private clearOfCars(x: number, z: number, r: number, except?: Car): boolean {
    return this.cars.every((c) => c === except || !c.active || Math.hypot(c.x - x, c.z - z) > r);
  }

  private spawnCars(n: number): void {
    const kinds: CarKind[] = ['taxi', 'hatch', 'sports'];
    const total = this.lanes.reduce((s, l) => s + l.path.len, 0);
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % 3];
      const car: Car = {
        kind, col: this.pick(PAINTS[kind]), lane: this.lanes[0], path: this.lanes[0].path, s: 0, v: 0,
        vmax: (kind === 'sports' ? 8.8 : 7.6) * (0.88 + this.rand() * 0.2), x: 0, z: 0, y: 0, fx: 0, fz: 1, stuck: 0, ghost: 0, active: true,
      };
      for (let tries = 0; tries < 40; tries++) {
        // main roads get more traffic
        let r = this.rand() * total, lane = this.lanes[0];
        for (const l of this.lanes) { r -= l.path.len * (l.main ? 1 : 0.25) * (busyWeight(l.path.pts[0], l.path.pts[1]) > 1 ? 1.6 : 1); if (r <= 0) { lane = l; break; } }
        const s = this.rand() * lane.path.len;
        sample(lane.path, s, this.tmp);
        if (this.clearOfCars(this.tmp.x, this.tmp.z, 10)) { this.carAt(car, lane, s); break; }
      }
      car.v = car.vmax * 0.6;
      this.cars.push(car);
    }
  }

  private respawn(car: Car): void {
    for (let tries = 0; tries < 20; tries++) {
      const lane = this.pickLane(this.portals.length ? this.portals : this.lanes, 1);
      sample(lane.path, 0, this.tmp);
      if (this.clearOfCars(this.tmp.x, this.tmp.z, 12, car)) { this.carAt(car, lane, 0); car.v = car.vmax * 0.5; return; }
    }
    car.v = 0; // try again next frame
  }

  private spawnWalkers(n: number, dogs: number, children: number): void {
    if (!this.pedEdges.length) return;
    const weight = this.pedEdges.map((e) => e.path.len * busyWeight(e.path.pts[0], e.path.pts[1]));
    const total = weight.reduce((s, v) => s + v, 0);
    const kinds: PersonKind[] = ['adult', 'dress', 'adult', 'dress', 'senior'];
    for (let i = 0; i < n; i++) {
      let r = this.rand() * total, e = 0;
      for (let k = 0; k < this.pedEdges.length; k++) { r -= weight[k]; if (r <= 0) { e = k; break; } }
      const kind = kinds[i % kinds.length];
      const rev = this.rand() < 0.5, edge = this.pedEdges[e];
      const w: Walker = {
        kind, col: this.pick(CLOTHES), look: Math.floor(this.rand() * 4) + 4 * (kind === 'senior' ? 4 : Math.floor(this.rand() * 6)),
        speed: (kind === 'senior' ? 0.85 : 1.25 + this.rand() * 0.3), stride: kind === 'senior' ? 1.1 : 1.45,
        side: 0.25 + this.rand() * 0.35, path: rev ? edge.rpath : edge.path, s: this.rand() * edge.path.len,
        end: rev ? edge.a : edge.b, onEdge: true, edge: e, atEnd: rev ? edge.a : edge.b,
        x: 0, z: 0, y: 0, fx: 0, fz: 1, v: 0, phase: this.rand() * 6.28, wait: 0, active: true,
      };
      if (kind === 'senior' && w.look >= 24) w.look = (w.look % 4) + 16;
      this.placeWalker(w);
      this.walkers.push(w);
    }
    // dogs and children walk beside an adult (never beside an older person with a stick for children)
    const owners = this.walkers.map((_, i) => i);
    for (let i = owners.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [owners[i], owners[j]] = [owners[j], owners[i]]; }
    let o = 0;
    for (let i = 0; i < dogs && o < owners.length; i++, o++) {
      const leader = owners[o];
      const kind: DogKind = this.rand() < 0.5 ? 'dogSmall' : 'dogLarge';
      this.followers.push({ kind, col: this.pick(FUR), look: 0, leader, side: this.rand() < 0.5 ? 0.6 : -0.6, back: 0.15, stride: kind === 'dogSmall' ? 0.55 : 0.85, x: 0, z: 0, y: 0, yaw: 0, phase: 0, active: true });
    }
    for (let i = 0; i < children && o < owners.length; o++) {
      const leader = owners[o];
      if (this.walkers[leader].kind === 'senior') continue;
      this.walkers[leader].speed = Math.min(this.walkers[leader].speed, 1.15);
      this.followers.push({ kind: 'child', col: this.pick(CLOTHES), look: Math.floor(this.rand() * 4) + 4 * Math.floor(this.rand() * 4), leader, side: this.followers.some((f) => f.leader === leader) ? -0.7 : 0.7, back: 0, stride: 1.0, x: 0, z: 0, y: 0, yaw: 0, phase: 0, active: true });
      i++;
    }
    for (const f of this.followers) {
      const w = this.walkers[f.leader];
      f.x = w.x + w.fz * f.side; f.z = w.z - w.fx * f.side; f.y = w.y; f.yaw = Math.atan2(-w.fx, -w.fz);
    }
  }

  private placeWalker(w: Walker): void {
    sample(w.path, w.s, this.tmp);
    w.x = this.tmp.x; w.z = this.tmp.z; w.y = this.tmp.y; w.fx = this.tmp.fx; w.fz = this.tmp.fz;
  }

  // ---- per frame ------------------------------------------------------------------------------------

  /** The visitor's map position at street level (cars and people make way), or null. */
  setVisitor(p: { x: number; z: number } | null): void { this.visitor = p; }

  /** 0..1: the share of cars and people shown (Low detail uses half). */
  setDensity(f: number): void {
    this.density = Math.max(0, Math.min(1, f));
    const on = (i: number, n: number) => i < Math.round(n * this.density);
    this.cars.forEach((c, i) => (c.active = on(i, this.cars.length)));
    this.walkers.forEach((w, i) => (w.active = on(i, this.walkers.length)));
    for (const f of this.followers) f.active = this.walkers[f.leader].active;
  }

  /** Advances to `time` (seconds) and refills the instance arrays. Calling twice with one time is free. */
  step(time: number): void {
    if (time === this.lastTime) return;
    const dt = this.lastTime < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    if (dt > 0) {
      this.recycle(dt);
      this.stepCars(dt);
      this.stepWalkers(dt);
      this.stepFollowers(dt);
    }
    this.fill();
  }

  private recycleBudget = 0;

  /**
   * At street level only the streets around the visitor can be seen: now and then move a car or a walker
   * that is far away (and so out of sight) to a street 80-220 m from the visitor, also out of sight, so
   * the same number of agents keeps the visitor's surroundings lively.
   */
  private recycle(dt: number): void {
    const v = this.visitor;
    if (!v) return;
    this.recycleBudget = Math.min(3, this.recycleBudget + dt * 2.5);
    while (this.recycleBudget >= 1) {
      this.recycleBudget -= 1;
      const pool = this.rand() < 0.45 ? 'car' : 'walker';
      if (pool === 'car') {
        const far = this.cars.filter((c) => c.active && Math.hypot(c.x - v.x, c.z - v.z) > 320);
        if (!far.length) continue;
        const car = this.pick(far);
        for (let tries = 0; tries < 12; tries++) {
          const lane = this.pickLane(this.lanes, 1);
          const s = this.rand() * lane.path.len;
          sample(lane.path, s, this.tmp);
          const d = Math.hypot(this.tmp.x - v.x, this.tmp.z - v.z);
          if (d < 80 || d > 220 || !this.clearOfCars(this.tmp.x, this.tmp.z, 12, car)) continue;
          this.carAt(car, lane, s);
          car.v = car.vmax * 0.6;
          break;
        }
      } else {
        const far = this.walkers.filter((w) => w.active && Math.hypot(w.x - v.x, w.z - v.z) > 260);
        if (!far.length || !this.pedEdges.length) continue;
        const w = this.pick(far);
        for (let tries = 0; tries < 12; tries++) {
          const e = Math.floor(this.rand() * this.pedEdges.length), edge = this.pedEdges[e];
          const rev = this.rand() < 0.5;
          const path = rev ? edge.rpath : edge.path, s = this.rand() * path.len;
          sample(path, s, this.tmp);
          const d = Math.hypot(this.tmp.x - v.x, this.tmp.z - v.z);
          if (d < 70 || d > 200) continue;
          w.path = path; w.s = s; w.end = rev ? edge.a : edge.b; w.onEdge = true; w.edge = e;
          this.placeWalker(w);
          break;
        }
      }
    }
  }

  private gapAhead(x: number, z: number, fx: number, fz: number, range: number, width: number, self: unknown, cars: boolean): number {
    let gap = range;
    const test = (ox: number, oz: number) => {
      const dx = ox - x, dz = oz - z, along = dx * fx + dz * fz;
      if (along <= 0 || along >= gap) return;
      if (Math.abs(dx * fz - dz * fx) < width) gap = along;
    };
    if (cars) for (const c of this.cars) if (c !== self && c.active) test(c.x, c.z);
    for (const w of this.walkers) if (w !== self && w.active) test(w.x, w.z);
    if (this.visitor) test(this.visitor.x, this.visitor.z);
    return gap;
  }

  private stepCars(dt: number): void {
    for (const c of this.cars) {
      if (!c.active) continue;
      const gap = this.gapAhead(c.x, c.z, c.fx, c.fz, 22, 1.4, c, c.ghost <= 0);
      const target = c.vmax * Math.max(0, Math.min(1, (gap - 5.5) / (6 + c.vmax * 0.8)));
      c.v += Math.max(-7 * dt, Math.min(2.2 * dt, target - c.v));
      if (c.v < 0.15) { c.stuck += dt; if (c.stuck > 7) { c.ghost = 2.5; c.stuck = 0; } } else c.stuck = 0;
      if (c.ghost > 0) c.ghost -= dt;
      c.s += c.v * dt;
      if (c.s >= c.path.len) this.nextLane(c);
      sample(c.path, c.s, this.tmp);
      c.x = this.tmp.x; c.z = this.tmp.z; c.y = this.tmp.y;
      // ease the heading so turns look smooth
      const k = Math.min(1, dt * 8);
      c.fx += (this.tmp.fx - c.fx) * k; c.fz += (this.tmp.fz - c.fz) * k;
      const l = Math.hypot(c.fx, c.fz) || 1;
      c.fx /= l; c.fz /= l;
    }
  }

  private nextLane(c: Car): void {
    const lane = c.lane;
    const over = c.s - c.path.len;
    if (lane.exit) { this.respawn(c); return; }
    let options = (this.out.get(lane.to) ?? []).filter((l) => l.edge !== lane.edge);
    if (!options.length) options = (this.out.get(lane.to) ?? []);
    if (!options.length) { this.respawn(c); return; }
    const next = this.pickLane(options);
    // a short curve from the end of this lane through the junction to the start of the next
    const ex = c.path.pts[c.path.pts.length - 2], ez = c.path.pts[c.path.pts.length - 1];
    const sx = next.path.pts[0], sz = next.path.pts[1];
    const [nx, nz] = lane.to.split(',').map((v) => +v / 2);
    const mx = (ex + sx) / 2, mz = (ez + sz) / 2;
    const cx = (nx + mx) / 2, cz = (nz + mz) / 2;
    const pts: number[] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5, u = 1 - t;
      pts.push(u * u * ex + 2 * u * t * cx + t * t * sx, u * u * ez + 2 * u * t * cz + t * t * sz);
    }
    for (let i = 2; i < next.path.pts.length; i++) pts.push(next.path.pts[i]);
    const y0 = c.path.y[c.path.y.length - 1], y1 = next.path.y[0];
    c.lane = next;
    c.path = makePath(pts, () => (y0 + y1) / 2);
    c.s = Math.max(0, over);
  }

  private stepWalkers(dt: number): void {
    for (const w of this.walkers) {
      if (!w.active) continue;
      const gap = this.gapAhead(w.x, w.z, w.fx, w.fz, 2.5, 0.55, w, false);
      const target = gap < 1.1 ? 0 : w.speed * Math.min(1, (gap - 1.1) / 1.2 + 0.4);
      w.v += Math.max(-4 * dt, Math.min(2 * dt, target - w.v));
      if (w.wait > 0) { w.wait -= dt; w.v = 0; }
      w.s += w.v * dt;
      w.phase += (w.v * dt / w.stride) * Math.PI * 2;
      if (w.s >= w.path.len) this.nextWalk(w);
      sample(w.path, w.s, this.tmp);
      const k = Math.min(1, dt * 6);
      w.fx += (this.tmp.fx - w.fx) * k; w.fz += (this.tmp.fz - w.fz) * k;
      const l = Math.hypot(w.fx, w.fz) || 1;
      w.fx /= l; w.fz /= l;
      // keep to the left of the way so people pass each other (as far as the pavement allows)
      const side = w.path.room ? Math.min(w.side, this.tmp.room) : 0;
      w.x = this.tmp.x + this.tmp.fz * side;
      w.z = this.tmp.z - this.tmp.fx * side;
      w.y = this.tmp.y;
    }
  }

  private nextWalk(w: Walker): void {
    const over = w.s - w.path.len;
    if (w.onEdge) {
      // at an edge end: cross to a linked end, or turn back
      const end = this.pedEnds[w.end];
      if (end.links.length && this.rand() < 0.92) {
        const l = this.pick(end.links);
        w.path = l.path; w.onEdge = false; w.end = l.end;
      } else {
        const e = this.pedEdges[end.edge];
        const fromStart = end.atStart;
        w.path = fromStart ? e.path : e.rpath; w.end = fromStart ? e.b : e.a; w.onEdge = true;
        if (this.rand() < 0.3) w.wait = 1 + this.rand() * 4; // stop for a moment (a shop window, a phone)
      }
    } else {
      // arrived at another edge's end: walk along that edge away from it
      const end = this.pedEnds[w.end];
      const e = this.pedEdges[end.edge];
      w.path = end.atStart ? e.path : e.rpath; w.end = end.atStart ? e.b : e.a; w.onEdge = true; w.edge = end.edge;
    }
    w.s = Math.max(0, Math.min(over, w.path.len));
  }

  private stepFollowers(dt: number): void {
    for (const f of this.followers) {
      if (!f.active) continue;
      const w = this.walkers[f.leader];
      const tx = w.x + w.fz * f.side - w.fx * f.back, tz = w.z - w.fx * f.side - w.fz * f.back;
      const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
      if (d > 6) { f.x = tx; f.z = tz; } // fell behind at a turn: catch up
      else if (d > 0.01) {
        const stepLen = Math.min(d, Math.max(w.v * 1.3, d * 2.5) * dt);
        f.x += (dx / d) * stepLen; f.z += (dz / d) * stepLen;
        f.phase += (stepLen / f.stride) * Math.PI * 2;
        if (stepLen > 0.002) {
          const want = Math.atan2(-dx, -dz);
          let diff = want - f.yaw;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          f.yaw += diff * Math.min(1, dt * 8);
        }
      }
      f.y = w.y;
    }
  }

  private fill(): void {
    for (const g of this.groups.values()) g.count = 0;
    const put = (id: ModelId, x: number, y: number, z: number, yaw: number, col: RGB, phase: number, look: number) => {
      const g = this.groups.get(id)!;
      const o = g.count * INSTANCE_FLOATS;
      if (o + INSTANCE_FLOATS > g.data.length) return;
      const d = g.data;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = yaw;
      d[o + 4] = col[0]; d[o + 5] = col[1]; d[o + 6] = col[2]; d[o + 7] = phase; d[o + 8] = look;
      g.count++;
    };
    for (const c of this.cars) if (c.active) put(c.kind, c.x, c.y, c.z, Math.atan2(-c.fx, -c.fz), c.col, 0, 0);
    for (const w of this.walkers) if (w.active) put(w.kind, w.x, w.y, w.z, Math.atan2(-w.fx, -w.fz), w.col, w.v > 0.05 ? w.phase : 0, w.look);
    for (const f of this.followers) if (f.active) put(f.kind, f.x, f.y, f.z, f.yaw, f.col, f.phase, f.look);
    // diners sit still; their arms move slowly (the phase advances with time); low density shows half of them
    const t = Math.max(0, this.lastTime);
    this.diners.forEach((d, i) => { if (this.density > 0 && (this.density >= 1 || i % 2 === 0)) put(d.dress ? 'seatedDress' : 'seated', d.x, d.y, d.z, d.yaw, d.col, t * 0.9 + i * 1.7, d.look); });
  }
}
