// Vardo's planting, drawn with the leaf-card foliage the trees use (the textured, alpha-tested leaf layer):
// mounded shrubs and grasses in the roof beds, trailing foliage hanging over the parapet ("foliage-adorned
// roof", Olive; "lusciously planted roof garden", Archello) and shrubs in the terrace planters. Positions and
// plant forms are stylised.
import type { NatureBuilder, V3 } from '../../engine/nature';
import type { RGB } from '../../engine/geometry';
import { VARDO_PAVING, VARDO_ROOF, type VardoLayout } from './vardoLayout';

type N = { core: NatureBuilder; cards: NatureBuilder; lowF: NatureBuilder };
const TOP: RGB = [0.36, 0.52, 0.25], BOTTOM: RGB = [0.2, 0.32, 0.15];
const TINTS: RGB[] = [[1.0, 1.06, 0.9], [1.1, 1.08, 0.82], [0.9, 1.0, 0.95], [1.05, 0.98, 0.86]];

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sc = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** One leaf card facing `face`, size s (metres across). */
function card(n: N, c: V3, face: V3, s: number, r: () => number, sway: number, phase: number): void {
  const f = norm(face), ref: V3 = Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const roll = r() * Math.PI * 2;
  let ax = norm(cross(f, ref)), ay = cross(f, ax);
  const ca = Math.cos(roll), sa = Math.sin(roll);
  [ax, ay] = [[ax[0] * ca + ay[0] * sa, ax[1] * ca + ay[1] * sa, ax[2] * ca + ay[2] * sa], [ay[0] * ca - ax[0] * sa, ay[1] * ca - ax[1] * sa, ay[2] * ca - ax[2] * sa]];
  const cell = Math.floor(r() * 4);
  const uv: [number, number, number, number] = [(cell % 2) * 0.5, Math.floor(cell / 2) * 0.5, (cell % 2) * 0.5 + 0.5, Math.floor(cell / 2) * 0.5 + 0.5];
  const t = TINTS[Math.floor(r() * TINTS.length)], k = 0.82 + r() * 0.25;
  n.cards.card(c, sc(ax, s / 2), sc(ay, s / 2), uv, f, [t[0] * k, t[1] * k, t[2] * k], sway, phase);
}

/** A rounded shrub: a dark core and a shell of leaf cards. */
function shrub(n: N, c: V3, rad: number, h: number, r: () => number, phase: number): void {
  n.core.clump([c[0], c[1] + h * 0.45, c[2]], rad * 0.75, h / rad * 0.6, [c[0], c[1] + h * 0.5, c[2]], TOP, BOTTOM, r, 0.15, phase);
  n.lowF.clump([c[0], c[1] + h * 0.45, c[2]], rad * 0.9, h / rad * 0.6, [c[0], c[1] + h * 0.5, c[2]], TOP, BOTTOM, r, 0.15, phase);
  const m = Math.max(4, Math.round(rad * 9));
  for (let i = 0; i < m; i++) {
    const a = r() * Math.PI * 2, e = r() * 1.2 - 0.1;
    const d: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e) * 0.9 + 0.2, Math.sin(a) * Math.cos(e)];
    const p: V3 = [c[0] + d[0] * rad * 0.8, c[1] + h * 0.45 + d[1] * h * 0.5, c[2] + d[2] * rad * 0.8];
    card(n, p, d, 0.55 + r() * 0.35, r, 0.3, phase);
  }
}

export function addVardoPlanting(l: VardoLayout, n: N, signAngles: number[]): { cards: number } {
  const r = rng(7311);
  const before = n.cards.vertexCount;
  const H = VARDO_ROOF, bed = H + 0.6;
  const P = (a: number, rr: number, y: number): V3 => [l.cx + Math.cos(a) * rr, y, l.cz + Math.sin(a) * rr];
  // roof beds: shrubs of different sizes between the trees, grasses toward the walk
  for (let k = 0; k < 30; k++) {
    const a = r() * Math.PI * 2, rr = 2.5 + r() * (l.r - 4.2);
    shrub(n, P(a, rr, bed), 0.45 + r() * 0.5, 0.6 + r() * 0.7, r, k * 0.7);
  }
  for (let k = 0; k < 22; k++) {
    // ornamental grasses: upright narrow cards in a tuft at the bed edge
    const a = (k / 22) * Math.PI * 2 + r() * 0.1, c = P(a, l.r - 1.85, bed);
    for (let j = 0; j < 3; j++) {
      const f: V3 = [Math.cos(a + j * 2.1), 0.05, Math.sin(a + j * 2.1)];
      card(n, [c[0], bed + 0.4, c[2]], f, 0.75, r, 0.6, k);
    }
  }
  // trailing foliage over the parapet, hanging outward; the signs stay clear
  const N2 = 64;
  for (let k = 0; k < N2; k++) {
    const a = (k / N2) * Math.PI * 2;
    if (signAngles.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 1.55 / l.r)) continue;
    const out: V3 = [Math.cos(a), -0.25, Math.sin(a)];
    const drop = 0.2 + r() * 0.55;
    card(n, P(a + (r() - 0.5) * 0.05, l.r + 0.12, H + 0.25 - drop), out, 0.75 + r() * 0.35, r, 0.35, k * 0.31);
    if (r() < 0.6) card(n, P(a + 0.04, l.r - 0.05, H + 0.55), [Math.cos(a), 0.6, Math.sin(a)], 0.7, r, 0.35, k * 0.17);
  }
  // planters on the terrace: a low shrub in each
  for (const p of l.planters) shrub(n, [p.x, VARDO_PAVING + 0.45, p.z], 0.55, 0.55, r, p.x);
  return { cards: (n.cards.vertexCount - before) / 6 };
}
