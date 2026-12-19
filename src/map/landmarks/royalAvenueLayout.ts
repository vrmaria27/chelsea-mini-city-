// Royal Avenue's gravel walk: one layout shared by the model (royalAvenue.ts) and walking (nav.ts), so the
// railings, openings, trees and benches people bump into are the ones drawn. The walk's outline is the
// OpenStreetMap area (way 630720415, surface=gravel). Historic England (list entry 1000353): the central
// reservation running the length of the avenue "is covered with gravel and lined with lime trees, the whole
// being enclosed within low, white-painted iron railings". Stylised: the number and spacing of the trees,
// the openings (one at each end, on the central path), the railing height and the benches.

export type V2 = [number, number];
export const AVENUE_ID = 'w630720415';
/** The avenue's central footpath (OSM way 900607449), drawn as part of the gravel rather than as a ribbon. */
export const AVENUE_PATH_ID = 900607449;
/** Walking surface height on the gravel (map metres). */
export const AVENUE_GROUND = 0.2;
/** Railings stand this far inside the gravel's edge. */
export const RAIL_INSET = 0.35;
/** Width of the openings in the railings at each end. */
export const OPENING_W = 3.2;

export interface AvenueLayout {
  ring: V2[];
  /** Centre, unit axis (King's Road → St Leonard's Terrace), half-length and half-width. */
  cx: number; cz: number; u: V2; v: V2; hl: number; hw: number;
  /** Railing runs (the gaps at the openings are left out). */
  rails: { a: V2; b: V2 }[];
  openings: { c: V2; dir: V2 }[];
  trees: { x: number; z: number; i: number }[];
  benches: { x: number; z: number; yaw: number }[];
}

export function avenueLayout(ringFlat: number[]): AvenueLayout {
  const ring: V2[] = [];
  for (let i = 0; i < ringFlat.length; i += 2) ring.push([ringFlat[i], ringFlat[i + 1]]);
  // long axis from the longest edge, oriented away from King's Road (north-west)
  let best = 0, u: V2 = [1, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > best) { best = L; u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
  }
  if (u[1] < 0) u = [-u[0], -u[1]];
  const v: V2 = [-u[1], u[0]];
  let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
  for (const q of ring) { const s = q[0] * u[0] + q[1] * u[1], t = q[0] * v[0] + q[1] * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const sm = (s0 + s1) / 2, tm = (t0 + t1) / 2;
  const cx = u[0] * sm + v[0] * tm, cz = u[1] * sm + v[1] * tm, hl = (s1 - s0) / 2, hw = (t1 - t0) / 2;
  const P = (s: number, t: number): V2 => [cx + u[0] * s + v[0] * t, cz + u[1] * s + v[1] * t];
  // railings: the rectangle inset by RAIL_INSET, with an opening centred on each short end
  const ri = hl - RAIL_INSET, rw = hw - RAIL_INSET, o = OPENING_W / 2;
  const rails = [
    { a: P(-ri, -rw), b: P(ri, -rw) }, { a: P(ri, rw), b: P(-ri, rw) },
    { a: P(ri, -rw), b: P(ri, -o) }, { a: P(ri, o), b: P(ri, rw) },
    { a: P(-ri, rw), b: P(-ri, o) }, { a: P(-ri, -o), b: P(-ri, -rw) },
  ];
  const openings = [{ c: P(-ri, 0), dir: [-u[0], -u[1]] as V2 }, { c: P(ri, 0), dir: u }];
  // limes in two rows just inside the railings, evenly spaced; benches facing the walk in alternate gaps
  const inset = 2.1, endGap = 6, n = Math.max(2, Math.round((2 * hl - 2 * endGap) / 9.2) + 1);
  const trees: AvenueLayout['trees'] = [], benches: AvenueLayout['benches'] = [];
  let i = 0;
  for (const side of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const s = -hl + endGap + ((2 * hl - 2 * endGap) * k) / (n - 1);
      const p = P(s, side * (hw - inset));
      trees.push({ x: p[0], z: p[1], i: i++ });
      if (k < n - 1 && k % 2 === 1) {
        const sb = s + (2 * hl - 2 * endGap) / (n - 1) / 2, q = P(sb, side * (hw - inset - 0.6));
        // facing the centre of the walk (forward = (−sin yaw, −cos yaw))
        const f: V2 = [-v[0] * side, -v[1] * side];
        benches.push({ x: q[0], z: q[1], yaw: Math.atan2(-f[0], -f[1]) });
      }
    }
  }
  return { ring, cx, cz, u, v, hl, hw, rails, openings, trees, benches };
}

const segDist = (x: number, z: number, a: V2, b: V2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};

export function inAvenue(l: AvenueLayout, x: number, z: number): boolean {
  const dx = x - l.cx, dz = z - l.cz;
  return Math.abs(dx * l.u[0] + dz * l.u[1]) <= l.hl && Math.abs(dx * l.v[0] + dz * l.v[1]) <= l.hw;
}

/** What blocks walking at a point on the gravel: the railings (and the strip outside them), trunks, benches. */
export function avenueObstacle(l: AvenueLayout, x: number, z: number): 'feature' | 'tree' | null {
  const dx = x - l.cx, dz = z - l.cz;
  const s = dx * l.u[0] + dz * l.u[1], t = dx * l.v[0] + dz * l.v[1];
  const atOpening = Math.abs(t) < OPENING_W / 2 - 0.3 && Math.abs(s) > l.hl - RAIL_INSET - 1.2;
  if (!atOpening) {
    if (Math.abs(t) > l.hw - RAIL_INSET - 0.4 || Math.abs(s) > l.hl - RAIL_INSET - 0.4) return 'feature';
    for (const r of l.rails) if (segDist(x, z, r.a, r.b) < 0.4) return 'feature';
  }
  for (const tr of l.trees) if (Math.hypot(x - tr.x, z - tr.z) < 0.75) return 'tree';
  for (const b of l.benches) if (Math.hypot(x - b.x, z - b.z) < 1.0) return 'feature';
  return null;
}
