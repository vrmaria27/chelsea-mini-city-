// Burton Court: the Royal Hospital's private playing field between St Leonard's Terrace, Franklins Row
// and Royal Hospital Road. Outlines from OpenStreetMap: the court (way 5318737), its cricket pitch
// (way 37767748, sport=cricket), football pitch (way 901262118), three tennis courts (ways 5318791,
// 1341923775, 1341923776) inside a fenced enclosure (way 1341923777) and two single-storey buildings
// (ways 901262119 and 901262120). Sources for the character: Historic England list entry 1000353 (the
// Royal Hospital landscape) and the listed railings to the south of Burton's Court ("plain iron railings
// with pine cone finials", RBKC 57/31); the Royal Hospital's description of a gated, members-only field
// with a cricket pitch and a traditional pavilion. Not sourced and therefore stylised: tree positions
// (OpenStreetMap maps none here), the cricket square's size and strips, railing height, pavement widths,
// lamp positions, and which building is the pavilion (the larger one, beside the cricket pitch).
import { hex, shade, type MeshBuilder, type RGB } from '../../engine/geometry';
import { MAT, tagColour } from '../../engine/materials';
import type { NatureBuilder } from '../../engine/nature';
import { buildBranches, buildCardFoliage, buildClumpFoliage, planeSkeleton, type TreeSpec } from './planeTree';

type V2 = [number, number];
export interface BcArea { id: string; ring: number[]; tris: number[] }
export interface BcRoad { id: number; name: string | null; cls: string; w: number; pts: number[] }
export interface BcBuilding { id: string; rings: number[][]; tris: number[] }
export interface BcContext {
  areas: BcArea[]; roads: BcRoad[]; buildings: BcBuilding[];
  /** Map half-size (the map is cut at ±half). */
  half: number;
  /** Layer heights (osmMap Y). */
  y: { green: number; street: number; main: number };
  /** Street trees already planted by the rebuilt Franklins Row (kept clear of). */
  streetTrees: V2[];
  /** True where a rebuilt street already lays a pavement (Franklins Row). */
  paved: (x: number, z: number) => boolean;
}

export const BC = {
  court: 'w5318737', cricket: 'w37767748', football: 'w901262118',
  tennis: ['w5318791', 'w1341923775', 'w1341923776'], enclosure: 'w1341923777',
  pavilion: 'w901262119', lodges: ['w901262112', 'w901262113'], store: 'w901262120',
} as const;
/** Areas drawn by this module instead of the generic flat fill (and kept free of scatter trees). */
export const BC_AREAS = new Set<string>([BC.court, BC.cricket, BC.football, ...BC.tennis, BC.enclosure]);
/** Footprints replaced by a model here (no generic extrusion). */
export const BC_BUILDINGS = new Set<string>([BC.pavilion, ...BC.lodges]);

const grass = (c: string) => tagColour(hex(c), MAT.GRASS);
const C = {
  grassA: grass('#6e9450'), grassB: grass('#7aa159'),
  square: grass('#97a865'), squareB: grass('#a2af6d'), strip: grass('#c2b788'),
  line: hex('#f4f2ea'), stump: hex('#efe6cf'),
  court: hex('#3f7656'), surround: hex('#94584a'), net: hex('#2a2d2c'), fence: tagColour(hex('#2d4636'), MAT.METAL),
  iron: tagColour(hex('#1d201f'), MAT.METAL), plinth: tagColour(hex('#cfc4ae'), MAT.STONE), pier: tagColour(hex('#d8cdb6'), MAT.STONE),
  pave: tagColour(hex('#d7cfbf'), MAT.PAVING), kerb: tagColour(hex('#a7a59f'), MAT.KERB),
  board: tagColour(hex('#f6f4ee'), MAT.ENAMEL),
  weather: tagColour(hex('#f3eee2'), MAT.STUCCO), trim: hex('#2f4a3a'), roof: hex('#5d6a66'), brick: tagColour(hex('#9b4f3b'), MAT.BRICK),
  glass: tagColour(hex('#2c3438'), MAT.GLASS), lamp: tagColour(hex('#fff1c9'), MAT.EMISSIVE), gold: tagColour(hex('#b8933e'), MAT.BRONZE),
};
export const BC_COLOURS = C;

// ---- small geometry helpers ------------------------------------------------------------------------

const ringPts = (r: number[]): V2[] => { const o: V2[] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; };
function inPoly(x: number, z: number, p: V2[]): boolean {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function segDist(px: number, pz: number, a: V2, b: V2): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L));
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
function edgeDist(x: number, z: number, p: V2[]): number {
  let d = 1e9;
  for (let i = 0; i < p.length; i++) d = Math.min(d, segDist(x, z, p[i], p[(i + 1) % p.length]));
  return d;
}
/** Keeps the part of a convex polygon where n·p ≤ c. */
function clip(poly: V2[], nx: number, nz: number, c: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0 && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
/** Horizontal polygon facing up (convex, either winding). */
function up(b: MeshBuilder, p: V2[], y: number, col: RGB): void {
  for (let i = 1; i + 1 < p.length; i++) {
    const a = p[0], c = p[i], d = p[i + 1];
    const ny = (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]);
    if (Math.abs(ny) < 1e-9) continue;
    if (ny > 0) b.tri([a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], col);
    else b.tri([a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], col);
  }
}
/** Vertical quad from a to c between y0 and y1, facing the side of normal n (both sides when n is null). */
function wall(b: MeshBuilder, a: V2, c: V2, y0: number, y1: number, col: RGB, n: V2 | null): void {
  const A = [a[0], y0, a[1]], B = [c[0], y0, c[1]], Cc = [c[0], y1, c[1]], D = [a[0], y1, a[1]];
  // (A,B,C,D) faces (−ez, ex); (A,D,C,B) faces the opposite way
  const ex = c[0] - a[0], ez = c[1] - a[1];
  const nx = -ez, nz = ex;
  const front = (p: V2 | null) => !p || nx * p[0] + nz * p[1] < 0;
  if (front(n)) b.quad(A, D, Cc, B, col);
  if (!n || !front(n)) b.quad(A, B, Cc, D, col);
}
/** Oriented box: centre, unit axis u (along), half-length hl, half-width hw. */
function obox(b: MeshBuilder, cx: number, cz: number, u: V2, hl: number, hw: number, y0: number, y1: number, col: RGB, topCol = col): void {
  const v: V2 = [-u[1], u[0]];
  const P = (s: number, t: number): V2 => [cx + u[0] * hl * s + v[0] * hw * t, cz + u[1] * hl * s + v[1] * hw * t];
  const q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
  up(b, q, y1, topCol);
  const c: V2 = [cx, cz];
  for (let i = 0; i < 4; i++) {
    const a = q[i], d = q[(i + 1) % 4];
    wall(b, a, d, y0, y1, col, [(a[0] + d[0]) / 2 - c[0], (a[1] + d[1]) / 2 - c[1]]);
  }
}
/** A strip of width w along a→c, flat at y (for painted lines and kerb tops). */
function strip(b: MeshBuilder, a: V2, c: V2, w: number, y: number, col: RGB): void {
  const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w / 2, nz = (dx / L) * w / 2;
  up(b, [[a[0] + nx, a[1] + nz], [c[0] + nx, c[1] + nz], [c[0] - nx, c[1] - nz], [a[0] - nx, a[1] - nz]], y, col);
}
/** Oriented bounding box of a footprint, aligned with its longest edge. */
function obb(p: V2[]) {
  let best = 0, u: V2 = [1, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L > best) { best = L; u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L]; }
  }
  const v: V2 = [-u[1], u[0]];
  let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
  for (const q of p) { const s = q[0] * u[0] + q[1] * u[1], t = q[0] * v[0] + q[1] * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const sm = (s0 + s1) / 2, tm = (t0 + t1) / 2;
  return { u, v, cx: u[0] * sm + v[0] * tm, cz: u[1] * sm + v[1] * tm, hl: (s1 - s0) / 2, hw: (t1 - t0) / 2 };
}
const local = (o: { u: V2; v: V2; cx: number; cz: number }) => (s: number, t: number): V2 => [o.cx + o.u[0] * s + o.v[0] * t, o.cz + o.u[1] * s + o.v[1] * t];

// ---- layout (shared by the ground, the railings and the trees) ----------------------------------------

interface Layout {
  court: V2[]; axis: V2;
  edges: { a: V2; b: V2; street: boolean; road: BcRoad | null; paved: boolean; out: V2 }[];
  cricket: { o: ReturnType<typeof obb>; c: V2 } | null;
  enclosure: V2[] | null; courts: ReturnType<typeof obb>[];
  pavilion: V2[] | null; blocked: V2[][]; gate: { a: V2; b: V2 } | null;
}
let cached: { ctx: BcContext; l: Layout } | null = null;

function layout(ctx: BcContext): Layout | null {
  if (cached?.ctx === ctx) return cached.l;
  const area = (id: string) => ctx.areas.find((a) => a.id === id);
  const ca = area(BC.court);
  if (!ca) return null;
  const court = ringPts(ca.ring);
  // stripes and the cricket square run along the long axis of the pitches (about 45° here)
  const fp = area(BC.football);
  const axis = fp ? obb(ringPts(fp.ring)).u : ([Math.SQRT1_2, Math.SQRT1_2] as V2);
  const H = ctx.half - 0.5;
  const onBorder = (a: V2, b: V2) => (Math.abs(a[0]) >= H && Math.abs(b[0]) >= H) || (Math.abs(a[1]) >= H && Math.abs(b[1]) >= H);
  let cx = 0, cz = 0; for (const p of court) { cx += p[0]; cz += p[1]; } cx /= court.length; cz /= court.length;
  const roads = ctx.roads.filter((r) => r.cls === 'street' || r.cls === 'main');
  const edges: Layout['edges'] = [];
  for (let i = 0; i < court.length; i++) {
    const a = court[i], b = court[(i + 1) % court.length];
    if (onBorder(a, b) || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue;
    const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let road: BcRoad | null = null, rd = 1e9;
    for (const r of roads) { const p = ringPts(r.pts); for (let k = 0; k + 1 < p.length; k++) { const d = segDist(m[0], m[1], p[k], p[k + 1]); if (d < rd) { rd = d; road = r; } } }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let out: V2 = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    if (out[0] * (m[0] - cx) + out[1] * (m[1] - cz) < 0) out = [-out[0], -out[1]];
    const street = rd < 14;
    edges.push({ a, b, street, road: street ? road : null, paved: ctx.paved(m[0], m[1]) || ctx.paved(m[0] + out[0] * 3, m[1] + out[1] * 3), out });
  }
  const cr = area(BC.cricket);
  let cricket: Layout['cricket'] = null;
  if (cr) {
    // the square sits where the pitch is widest, well inside the court and the map
    const p = ringPts(cr.ring);
    let bx = 0, bz = 0, bd = -1;
    const o0 = obb(p);
    for (let s = -o0.hl; s <= o0.hl; s += 2) for (let t = -o0.hw; t <= o0.hw; t += 2) {
      const q = local(o0)(s, t);
      if (!inPoly(q[0], q[1], p) || !inPoly(q[0], q[1], court)) continue;
      const d = Math.min(edgeDist(q[0], q[1], court), H - Math.abs(q[1]) + 6, H - Math.abs(q[0]) + 6);
      if (d > bd) { bd = d; bx = q[0]; bz = q[1]; }
    }
    if (bd > 12) cricket = { o: { u: axis, v: [-axis[1], axis[0]], cx: bx, cz: bz, hl: 13, hw: 12 }, c: [bx, bz] };
  }
  const en = area(BC.enclosure);
  const courts = BC.tennis.map((id) => area(id)).filter((a): a is BcArea => !!a).map((a) => obb(ringPts(a.ring)));
  const fp2 = ctx.buildings.find((x) => x.id === BC.pavilion);
  const blocked = ctx.buildings.filter((x) => (BC.lodges as readonly string[]).includes(x.id) || x.id === BC.store || x.id === BC.pavilion).map((x) => ringPts(x.rings[0]));
  // the gate from Royal Avenue: the gap on the court's edge between the two lodges
  let gate: Layout['gate'] = null;
  const lodges = ctx.buildings.filter((x) => (BC.lodges as readonly string[]).includes(x.id)).map((x) => ringPts(x.rings[0]));
  if (lodges.length === 2) {
    for (const e of edges) {
      const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      let s0 = -1, s1 = -1;
      for (let s = 0; s <= L; s += 0.25) {
        const x = e.a[0] + ((e.b[0] - e.a[0]) * s) / L, z = e.a[1] + ((e.b[1] - e.a[1]) * s) / L;
        const near = lodges.map((lp) => inPoly(x, z, lp) || edgeDist(x, z, lp) < 0.4);
        if (!near[0] && !near[1] && lodges.every((lp) => edgeDist(x, z, lp) < 14)) { if (s0 < 0) s0 = s; s1 = s; }
      }
      if (s0 >= 0 && s1 - s0 > 3 && s1 - s0 < 16) {
        const mid = (s0 + s1) / 2, half = Math.min(3.2, (s1 - s0) / 2 - 0.6);
        const P = (s: number): V2 => [e.a[0] + ((e.b[0] - e.a[0]) * s) / L, e.a[1] + ((e.b[1] - e.a[1]) * s) / L];
        gate = { a: P(mid - half), b: P(mid + half) };
        break;
      }
    }
  }
  const l: Layout = { court, axis, edges, cricket, enclosure: en ? ringPts(en.ring) : null, courts, pavilion: fp2 ? ringPts(fp2.rings[0]) : null, blocked, gate };
  cached = { ctx, l };
  return l;
}

// ---- static geometry -----------------------------------------------------------------------------

export interface BcStats { tris: number; trees: number; railM: number; gate: boolean; cricketSquare: boolean; courts: number }
export let bcStats: BcStats = { tris: 0, trees: 0, railM: 0, gate: false, cricketSquare: false, courts: 0 };

export function buildBurtonCourt(b: MeshBuilder, ctx: BcContext): BcStats {
  const l = layout(ctx);
  const ca = ctx.areas.find((a) => a.id === BC.court);
  if (!l || !ca) return bcStats;
  const start = b.vertexCount;
  const G = ctx.y.green;
  // 1. mown grass: the court's triangles cut into 7 m stripes along the pitch axis (no overlap, no z-fighting)
  const W = 7, A = l.axis;
  for (let i = 0; i < ca.tris.length; i += 6) {
    const t: V2[] = [[ca.tris[i], ca.tris[i + 1]], [ca.tris[i + 2], ca.tris[i + 3]], [ca.tris[i + 4], ca.tris[i + 5]]];
    const ss = t.map((p) => p[0] * A[0] + p[1] * A[1]);
    for (let k = Math.floor(Math.min(...ss) / W); k * W < Math.max(...ss); k++) {
      const piece = clip(clip(t, -A[0], -A[1], -k * W), A[0], A[1], (k + 1) * W);
      if (piece.length >= 3) up(b, piece, G, k % 2 ? C.grassA : C.grassB);
    }
  }
  // 2. cricket square: strips across the axis, the match strip with its creases and stumps
  if (l.cricket) {
    const o = l.cricket.o, P = local(o), y = G + 0.03;
    const n = 8, sw = (2 * o.hw) / n;
    for (let k = 0; k < n; k++) {
      const t0 = -o.hw + k * sw, t1 = t0 + sw;
      up(b, [P(-o.hl, t0), P(o.hl, t0), P(o.hl, t1), P(-o.hl, t1)], y, k === 4 ? C.strip : k % 2 ? C.square : C.squareB);
    }
    const tm = -o.hw + 4.5 * sw, ly = y + 0.012, lw = 0.08;
    for (const e of [-1, 1]) {
      const sb = e * 10.06, sp = e * (10.06 - 1.22);
      strip(b, P(sb, tm - 1.32), P(sb, tm + 1.32), lw, ly, C.line); // bowling crease
      strip(b, P(sp, tm - 1.83), P(sp, tm + 1.83), lw, ly, C.line); // popping crease
      for (const s of [-1, 1]) strip(b, P(sb - e * 1.22, tm + s * 1.32), P(sb + e * 0.3, tm + s * 1.32), lw, ly, C.line); // return creases
      for (const d of [-0.11, 0, 0.11]) { const q = P(sb, tm + d); obox(b, q[0], q[1], o.u, 0.018, 0.018, ly, ly + 0.71, C.stump); }
    }
    // white boundary rope: a circle around the square, only where it lies well inside the court
    const R = 46, seg = 64;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const p0: V2 = [l.cricket.c[0] + Math.cos(a0) * R, l.cricket.c[1] + Math.sin(a0) * R];
      const p1: V2 = [l.cricket.c[0] + Math.cos(a1) * R, l.cricket.c[1] + Math.sin(a1) * R];
      const ok = (p: V2) => inPoly(p[0], p[1], l.court) && edgeDist(p[0], p[1], l.court) > 3 && Math.abs(p[1]) < ctx.half - 1 && !(l.enclosure && (inPoly(p[0], p[1], l.enclosure) || edgeDist(p[0], p[1], l.enclosure) < 2));
      if (ok(p0) && ok(p1)) strip(b, p0, p1, 0.12, G + 0.02, C.line);
    }
    // sight screens behind each end, inside the rope
    for (const e of [-1, 1]) {
      const q = P(e * (R - 3), tm);
      if (!inPoly(q[0], q[1], l.court) || edgeDist(q[0], q[1], l.court) < 2 || Math.abs(q[1]) > ctx.half - 1) continue;
      const v: V2 = [-o.u[1], o.u[0]];
      obox(b, q[0], q[1], v, 3.6, 0.06, G + 0.5, G + 3.9, C.board);
      for (const s of [-3.3, 0, 3.3]) { const r = [q[0] + v[0] * s, q[1] + v[1] * s]; obox(b, r[0] + o.u[0] * e * 0.4, r[1] + o.u[1] * e * 0.4, o.u, 0.5, 0.05, G, G + 0.5, C.board); }
    }
  }
  // 3. tennis: red-brown surround, green courts with white lines and nets, a dark green fence
  if (l.enclosure) {
    const en = l.enclosure;
    for (let i = 1; i + 1 < en.length; i++) {
      // the enclosure is convex enough to fan from a vertex; clip each fan triangle to the court (map edge)
      up(b, [en[0], en[i], en[i + 1]], G + 0.03, C.surround);
    }
    for (let i = 0; i < en.length; i++) {
      const a = en[i], c = en[(i + 1) % en.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 0.5 || (Math.abs(a[1]) > ctx.half - 0.5 && Math.abs(c[1]) > ctx.half - 0.5)) continue;
      const n = Math.max(1, Math.round(L / 3));
      const u: V2 = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
      for (let k = 0; k <= n; k++) { const q: V2 = [a[0] + (c[0] - a[0]) * (k / n), a[1] + (c[1] - a[1]) * (k / n)]; obox(b, q[0], q[1], u, 0.04, 0.04, G, G + 2.75, C.fence); }
      for (const h of [0.08, 1.35, 2.72]) wall(b, a, c, G + h, G + h + 0.05, C.fence, null);
      // the chain-link mesh, kept faint: a thin band of darker posts' shadow colour near the top and bottom
      wall(b, a, c, G + 0.05, G + 0.35, shade(C.fence, 0.9), null);
    }
  }
  for (const o of l.courts) {
    const P = local(o), y = G + 0.05, ly = y + 0.01, lw = 0.07;
    const hl = Math.min(o.hl - 0.5, 18.3), hw = Math.min(o.hw - 0.3, 9.2);
    up(b, [P(-hl, -hw), P(hl, -hw), P(hl, hw), P(-hl, hw)], y, C.court);
    const L2 = 11.885, W2 = 5.485, S2 = 4.115, SV = 6.4;
    const line = (s0: number, t0: number, s1: number, t1: number) => strip(b, P(s0, t0), P(s1, t1), lw, ly, C.line);
    line(-L2, -W2, L2, -W2); line(-L2, W2, L2, W2); line(-L2, -S2, L2, -S2); line(-L2, S2, L2, S2);
    line(-L2, -W2, -L2, W2); line(L2, -W2, L2, W2); line(-SV, -S2, -SV, S2); line(SV, -S2, SV, S2); line(-SV, 0, SV, 0);
    line(-L2, 0, -L2 + 0.15, 0); line(L2 - 0.15, 0, L2, 0);
    // net: posts beyond the doubles lines, a dark band, white tape
    for (const s of [-1, 1]) { const q = P(0, s * (W2 + 0.914)); obox(b, q[0], q[1], o.u, 0.04, 0.04, y, y + 1.07, C.net); }
    const a = P(0, -(W2 + 0.914)), c = P(0, W2 + 0.914);
    wall(b, a, c, y + 0.06, y + 0.94, C.net, null);
    wall(b, a, c, y + 0.94, y + 1.0, C.line, null);
  }
  bcStats.courts = l.courts.length;
  // 4. railings on a low stone plinth along the streets, with Royal Avenue's gate between the lodges
  const blockedAt = (x: number, z: number) => l.blocked.some((p) => inPoly(x, z, p) || edgeDist(x, z, p) < 0.3);
  const inGate = (x: number, z: number) => !!l.gate && segDist(x, z, l.gate.a, l.gate.b) < 0.25;
  let railM = 0;
  const PL = 0.62, RH = 1.6, inset = 0.25;
  for (const e of l.edges) {
    const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const u: V2 = [(e.b[0] - e.a[0]) / L, (e.b[1] - e.a[1]) / L];
    const base = G;
    // walk the edge in 0.5 m steps, building runs that avoid buildings and the gate
    const step = 0.5;
    let run: V2 | null = null;
    const flush = (endP: V2) => {
      if (!run) return;
      const a = run, c = endP, len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      run = null;
      if (len < 0.6) return;
      railM += len;
      const m: V2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      obox(b, m[0], m[1], u, len / 2, 0.2, base, base + PL, C.plinth);
      const y0 = base + PL;
      for (const s of [0.07, 0.11]) wall(b, a, c, y0 + s - 0.02, y0 + s + 0.02, C.iron, null);
      wall(b, a, c, y0 + RH - 0.1, y0 + RH - 0.05, C.iron, null);
      const nb = Math.floor(len / 0.14);
      for (let k = 1; k < nb; k++) {
        const t = k / nb, q: V2 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
        const h = y0 + RH;
        wall(b, [q[0] - u[0] * 0.012, q[1] - u[1] * 0.012], [q[0] + u[0] * 0.012, q[1] + u[1] * 0.012], y0, h, C.iron, null);
      }
      // standards with pine-cone finials every 2.7 m
      const ns = Math.max(1, Math.round(len / 2.7));
      for (let k = 0; k <= ns; k++) {
        const t = k / ns, q: V2 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
        obox(b, q[0], q[1], u, 0.028, 0.028, y0, y0 + RH + 0.04, C.iron);
        b.blob(q[0], y0 + RH + 0.1, q[1], 0.045, 0.13, C.iron); // pine-cone finial
      }
    };
    for (let s = 0; s <= L + 1e-6; s += step) {
      const x = e.a[0] + u[0] * s - e.out[0] * inset, z = e.a[1] + u[1] * s - e.out[1] * inset;
      const free = !blockedAt(x, z) && !inGate(x, z) && Math.abs(z) < ctx.half - 0.3 && Math.abs(x) < ctx.half - 0.3;
      if (free && !run) run = [x, z];
      if (!free || s + step > L + 1e-6) flush([x, z]);
    }
  }
  bcStats.railM = Math.round(railM);
  if (l.gate) {
    // stone piers with ball caps and a pair of taller iron gates
    const { a, c } = { a: l.gate.a, c: l.gate.b };
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]), u: V2 = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    for (const p of [a, c]) {
      obox(b, p[0], p[1], u, 0.38, 0.38, G, G + 2.7, C.pier);
      obox(b, p[0], p[1], u, 0.46, 0.46, G + 2.7, G + 2.85, C.pier);
      b.blob(p[0], G + 3.05, p[1], 0.24, 0.24, C.pier);
    }
    const g0: V2 = [a[0] + u[0] * 0.4, a[1] + u[1] * 0.4], g1: V2 = [c[0] - u[0] * 0.4, c[1] - u[1] * 0.4];
    const gl = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), nb = Math.floor(gl / 0.13);
    for (const h of [0.15, 1.1, 2.15]) wall(b, g0, g1, G + h, G + h + 0.05, C.iron, null);
    for (let k = 0; k <= nb; k++) {
      const t = k / nb, q: V2 = [g0[0] + (g1[0] - g0[0]) * t, g0[1] + (g1[1] - g0[1]) * t];
      const arch = 2.3 + 0.35 * Math.sin(Math.PI * ((t * 2) % 1)); // each leaf rises to its middle
      wall(b, [q[0] - u[0] * 0.013, q[1] - u[1] * 0.013], [q[0] + u[0] * 0.013, q[1] + u[1] * 0.013], G + 0.05, G + arch, C.iron, null);
    }
    bcStats.gate = true;
  }
  // 5. pavements with granite kerbs on the field side of St Leonard's Terrace and Royal Hospital Road,
  // where no rebuilt street has laid one, and Victorian-style lamps along them
  for (const e of l.edges) {
    if (!e.street || e.paved || !e.road) continue;
    const r = e.road, ry = r.cls === 'main' ? ctx.y.main : ctx.y.street, top = ry + 0.12;
    const rp = ringPts(r.pts);
    const dist = (p: V2) => { let d = 1e9; for (let k = 0; k + 1 < rp.length; k++) d = Math.min(d, segDist(p[0], p[1], rp[k], rp[k + 1])); return d; };
    const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const n = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k < n; k++) {
      const p0: V2 = [e.a[0] + ((e.b[0] - e.a[0]) * k) / n, e.a[1] + ((e.b[1] - e.a[1]) * k) / n];
      const p1: V2 = [e.a[0] + ((e.b[0] - e.a[0]) * (k + 1)) / n, e.a[1] + ((e.b[1] - e.a[1]) * (k + 1)) / n];
      const w0 = Math.max(0.8, Math.min(6, dist(p0) - r.w / 2 - 0.15)), w1 = Math.max(0.8, Math.min(6, dist(p1) - r.w / 2 - 0.15));
      const o = e.out, q0: V2 = [p0[0] + o[0] * w0, p0[1] + o[1] * w0], q1: V2 = [p1[0] + o[0] * w1, p1[1] + o[1] * w1];
      if ([p0, p1, q0, q1].some((p) => blockedAt(p[0], p[1]) && !inPoly(p[0], p[1], l.court))) continue;
      up(b, [p0, p1, q1, q0], top, C.pave);
      // kerb: granite top band and its face down to the road
      const k0: V2 = [q0[0] - o[0] * 0.3, q0[1] - o[1] * 0.3], k1: V2 = [q1[0] - o[0] * 0.3, q1[1] - o[1] * 0.3];
      up(b, [k0, k1, q1, q0], top + 0.004, C.kerb);
      wall(b, q0, q1, ry - 0.02, top, C.kerb, o);
      // the plinth's foot on the pavement side (the court is lower than the pavement)
      wall(b, p0, p1, G, top, C.plinth, o);
      if (k % 7 === 3) {
        const m: V2 = [(p0[0] + q0[0] * 3) / 4, (p0[1] + q0[1] * 3) / 4];
        lamp(b, m[0] - o[0] * 0.25, m[1] - o[1] * 0.25, top);
      }
    }
  }
  // 6. the pavilion: white weatherboarding on a brick plinth, a veranda facing the cricket, a clock cupola
  if (l.pavilion) pavilion(b, l, G);
  // 7. the two single-storey lodges at the Royal Avenue gate: brick, sash windows, stone parapet
  for (const id of BC.lodges) { const bl = ctx.buildings.find((x) => x.id === id); if (bl) lodge(b, bl, G); }
  bcStats.cricketSquare = !!l.cricket;
  bcStats.tris = (b.vertexCount - start) / 3;
  return bcStats;
}

function lodge(b: MeshBuilder, bl: BcBuilding, G: number): void {
  const p = ringPts(bl.rings[0]);
  let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length;
  // ring winding: outward normal from the signed area
  let A = 0; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; A += a[0] * c[1] - c[0] * a[1]; }
  const sgn = A > 0 ? 1 : -1;
  const yt = G + 3.6;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 0.2) continue;
    const u: V2 = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n: V2 = [u[1] * sgn, -u[0] * sgn];
    wall(b, a, c, G, yt, C.brick, n);
    // stone parapet coping and a plinth band
    const m: V2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    obox(b, m[0] + n[0] * 0.02, m[1] + n[1] * 0.02, u, L / 2 + 0.06, 0.16, yt, yt + 0.22, C.pier);
    obox(b, m[0] + n[0] * 0.02, m[1] + n[1] * 0.02, u, L / 2, 0.06, G, G + 0.35, C.pier);
    // sash windows: white frame, dark glass, a glazing bar, stone sill
    const nw = Math.floor((L - 0.8) / 2.4);
    for (let k = 0; k < nw; k++) {
      const s = (L - nw * 2.4) / 2 + 1.2 + k * 2.4;
      const q: V2 = [a[0] + u[0] * s + n[0] * 0.03, a[1] + u[1] * s + n[1] * 0.03];
      const w0: V2 = [q[0] - u[0] * 0.55, q[1] - u[1] * 0.55], w1: V2 = [q[0] + u[0] * 0.55, q[1] + u[1] * 0.55];
      wall(b, w0, w1, G + 0.9, G + 2.85, C.weather, n);
      const g0: V2 = [w0[0] + u[0] * 0.08 + n[0] * 0.01, w0[1] + u[1] * 0.08 + n[1] * 0.01], g1: V2 = [w1[0] - u[0] * 0.08 + n[0] * 0.01, w1[1] - u[1] * 0.08 + n[1] * 0.01];
      wall(b, g0, g1, G + 0.98, G + 1.82, C.glass, n);
      wall(b, g0, g1, G + 1.9, G + 2.77, C.glass, n);
      obox(b, q[0] + n[0] * 0.06, q[1] + n[1] * 0.06, u, 0.65, 0.08, G + 0.82, G + 0.9, C.pier);
    }
  }
  // flat lead roof behind the parapet and a brick chimney stack
  for (let i = 0; i < bl.tris.length; i += 6) up(b, [[bl.tris[i], bl.tris[i + 1]], [bl.tris[i + 2], bl.tris[i + 3]], [bl.tris[i + 4], bl.tris[i + 5]]], yt + 0.05, C.roof);
  obox(b, cx, cz, [1, 0], 0.45, 0.3, yt, yt + 1.3, C.brick);
  obox(b, cx, cz, [1, 0], 0.52, 0.37, yt + 1.3, yt + 1.42, C.pier);
}

function lamp(b: MeshBuilder, x: number, z: number, y: number): void {
  const u: V2 = [1, 0];
  obox(b, x, z, u, 0.16, 0.16, y, y + 0.5, C.iron);
  obox(b, x, z, u, 0.06, 0.06, y + 0.5, y + 4.2, C.iron);
  obox(b, x, z, u, 0.2, 0.2, y + 4.2, y + 4.3, C.iron);
  obox(b, x, z, u, 0.17, 0.17, y + 4.3, y + 4.85, C.lamp);
  obox(b, x, z, u, 0.24, 0.24, y + 4.85, y + 4.95, C.iron);
  b.blob(x, y + 5.05, z, 0.1, 0.14, C.iron);
}

function pavilion(b: MeshBuilder, l: Layout, G: number): void {
  const fp = l.pavilion!;
  const o = obb(fp), P = local(o);
  // face the cricket square: the veranda goes on the long side nearest to it
  const target = l.cricket?.c ?? [o.cx + 30, o.cz];
  const side = (target[0] - o.cx) * o.v[0] + (target[1] - o.cz) * o.v[1] > 0 ? 1 : -1;
  const hl = o.hl, hw = o.hw;
  const deep = Math.min(2.2, hw * 0.3), body = hw - deep / 2; // body behind, veranda in front (inside the footprint)
  const bc = local({ u: o.u, v: o.v, cx: o.cx - o.v[0] * side * deep / 2, cz: o.cz - o.v[1] * side * deep / 2 });
  const y0 = G, yp = G + 0.45, yw = G + 3.4, ridge = G + 6.2;
  // brick plinth and the weatherboarded body (horizontal boards suggested by thin shadow lines)
  const bp = bc(0, 0);
  obox(b, bp[0], bp[1], o.u, hl, body, y0, yp, C.brick);
  obox(b, bp[0], bp[1], o.u, hl - 0.05, body - 0.05, yp, yw, C.weather);
  for (let y = yp + 0.25; y < yw; y += 0.25) {
    const f = (s: number, t: number) => bc(s, t);
    const n: V2 = [o.v[0] * side, o.v[1] * side];
    wall(b, f(-hl, side * body + 0.0), f(hl, side * body), y, y + 0.02, shade(C.weather, 0.9), n);
  }
  // veranda floor, posts and the long glazed front with dark green doors
  const vf = (s: number, t: number) => bc(s, side * (body + t));
  up(b, [vf(-hl, 0), vf(hl, 0), vf(hl, deep), vf(-hl, deep)], yp, shade(C.weather, 0.86));
  wall(b, vf(-hl, deep), vf(hl, deep), y0, yp, C.brick, [o.v[0] * side, o.v[1] * side]);
  const np = Math.max(3, Math.round((2 * hl) / 2.4));
  for (let k = 0; k <= np; k++) { const q = vf(-hl + 0.15 + ((2 * hl - 0.3) * k) / np, deep - 0.15); obox(b, q[0], q[1], o.u, 0.08, 0.08, yp, yw, C.weather); }
  for (let k = 0; k < np; k++) {
    const s0 = -hl + 0.3 + ((2 * hl - 0.6) * k) / np, s1 = s0 + (2 * hl - 0.6) / np - 0.3;
    const g0 = vf(s0 + 0.15, 0.02), g1 = vf(s1 + 0.15, 0.02);
    wall(b, g0, g1, yp + 0.15, yw - 0.6, k === Math.floor(np / 2) ? C.trim : C.glass, [o.v[0] * side, o.v[1] * side]);
  }
  // pitched roof over body and veranda, ridge along the long side, with deep eaves
  const rw = hw + 0.5, rl = hl + 0.5;
  const R = (s: number, t: number, y: number) => { const q = P(s, t); return [q[0], y, q[1]]; };
  const both = (q: number[][], col: RGB) => { b.quad(q[0], q[1], q[2], q[3], col); b.quad(q[3], q[2], q[1], q[0], col); };
  both([R(-rl, -rw, yw), R(rl, -rw, yw), R(rl, 0, ridge), R(-rl, 0, ridge)], C.roof);
  both([R(rl, rw, yw), R(-rl, rw, yw), R(-rl, 0, ridge), R(rl, 0, ridge)], C.roof);
  // gable ends (white boarding) and a white fascia along the eaves
  for (const s of [-1, 1]) {
    const a = R(s * (hl - 0.05), -hw + 0.05, yw), c = R(s * (hl - 0.05), hw - 0.05, yw), t = R(s * (hl - 0.05), 0, ridge - 0.25);
    b.tri(a, t, c, C.weather); b.tri(c, t, a, C.weather);
  }
  for (const t of [-1, 1]) wall(b, P(-rl, t * rw), P(rl, t * rw), yw - 0.25, yw, C.weather, [o.v[0] * t, o.v[1] * t]);
  // clock cupola on the ridge with a weather vane
  const cq = P(0, 0);
  obox(b, cq[0], cq[1], o.u, 0.75, 0.75, ridge - 0.3, ridge + 1.2, C.weather);
  const face = P(0, side * 0.76);
  b.blob(face[0], ridge + 0.55, face[1], 0.42, 0.42, C.board);
  const pk = [cq[0], ridge + 2.1, cq[1]];
  const cs = [P(-0.95, -0.95), P(0.95, -0.95), P(0.95, 0.95), P(-0.95, 0.95)];
  for (let i = 0; i < 4; i++) { const a = cs[i], c = cs[(i + 1) % 4]; b.tri([a[0], ridge + 1.2, a[1]], [c[0], ridge + 1.2, c[1]], pk, C.trim); b.tri([c[0], ridge + 1.2, c[1]], [a[0], ridge + 1.2, a[1]], pk, C.trim); }
  obox(b, cq[0], cq[1], o.u, 0.02, 0.02, ridge + 2.1, ridge + 2.9, C.gold);
  obox(b, cq[0], cq[1], o.u, 0.4, 0.015, ridge + 2.7, ridge + 2.82, C.gold);
}

// ---- trees -------------------------------------------------------------------------------------

const hashN = (n: number) => { let h = 2166136261 ^ n; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Mature London planes in a ring inside the railings (stylised positions: OSM maps no trees here). */
export function burtonCourtTrees(ctx: BcContext): { x: number; z: number; spec: TreeSpec; yaw: number; phase: number }[] {
  const l = layout(ctx);
  if (!l) return [];
  const out: { x: number; z: number; spec: TreeSpec; yaw: number; phase: number }[] = [];
  let id = 0;
  const clearOf = (x: number, z: number) => {
    if (!inPoly(x, z, l.court) || edgeDist(x, z, l.court) < 3.5) return false;
    if (Math.abs(z) > ctx.half - 4 || Math.abs(x) > ctx.half - 4) return false;
    if (l.enclosure && (inPoly(x, z, l.enclosure) || edgeDist(x, z, l.enclosure) < 4)) return false;
    if (l.blocked.some((p) => inPoly(x, z, p) || edgeDist(x, z, p) < 4)) return false;
    if (l.gate && segDist(x, z, l.gate.a, l.gate.b) < 9) return false;
    if (l.cricket && Math.hypot(x - l.cricket.c[0], z - l.cricket.c[1]) < 49) return false;
    if (ctx.streetTrees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 7)) return false;
    return !out.some((t) => Math.hypot(t.x - x, t.z - z) < 9.5);
  };
  for (const e of l.edges) {
    const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const u: V2 = [(e.b[0] - e.a[0]) / L, (e.b[1] - e.a[1]) / L];
    for (let s = 5; s < L - 3; s += 11.5) {
      const r1 = hashN(id * 7 + 1), r2 = hashN(id * 7 + 2), r3 = hashN(id * 7 + 3);
      id++;
      const inset = 6 + r1 * 1.6, ss = s + (r2 - 0.5) * 2.5;
      const x = e.a[0] + u[0] * ss - e.out[0] * inset, z = e.a[1] + u[1] * ss - e.out[1] * inset;
      if (!clearOf(x, z)) continue;
      const seed = 9300 + Math.floor(r3 * 900);
      out.push({ x, z, spec: { height: 17 + r1 * 6, spread: 10 + r2 * 3.5, clearTrunk: 3.4 + r3 * 1.4, trunkR: 0.42 + r1 * 0.14, seed }, yaw: r2 * Math.PI * 2, phase: r3 * 6.28 + id * 0.41 });
    }
  }
  bcStats.trees = out.length;
  return out;
}

export function addBurtonCourtNature(ctx: BcContext, n: { branches: NatureBuilder; core: NatureBuilder; cards: NatureBuilder; lowB: NatureBuilder; lowF: NatureBuilder }): number {
  const ts = burtonCourtTrees(ctx);
  for (const t of ts) {
    const sk = planeSkeleton(t.spec);
    const o = { x: t.x, y: ctx.y.green, z: t.z, yaw: t.yaw, phase: t.phase };
    buildBranches(n.branches, sk, o, 0, 2, (k) => (k === 0 ? 8 : k === 1 ? 5 : 4));
    buildCardFoliage(n.core, n.cards, sk, o, 2);
    buildBranches(n.lowB, sk, o, 0, 1, (k) => (k === 0 ? 6 : 4));
    buildClumpFoliage(n.lowF, sk, o, 0.2);
  }
  return ts.length;
}
