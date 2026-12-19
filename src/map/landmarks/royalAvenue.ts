// Royal Avenue's gravel walk (see royalAvenueLayout.ts for the sources): limes in two rows, low white-painted
// iron railings with openings at each end, and benches facing the walk. The gravel itself is the OSM area,
// drawn by the map with the gravel material.
import { hex, type MeshBuilder, type RGB } from '../../engine/geometry';
import { MAT, tagColour } from '../../engine/materials';
import type { NatureBuilder } from '../../engine/nature';
import { buildBranches, buildCardFoliage, buildClumpFoliage, planeSkeleton, type TreeSpec } from './planeTree';
import { AVENUE_GROUND, avenueLayout, type AvenueLayout, type V2 } from './royalAvenueLayout';

const C = {
  white: tagColour(hex('#f1efe8'), MAT.METAL), whiteShade: tagColour(hex('#e2dfd6'), MAT.METAL),
  slat: hex('#5f6b4e'), frame: tagColour(hex('#262a27'), MAT.METAL), edge: tagColour(hex('#a9a69e'), MAT.KERB),
};
export const AVENUE_COLOURS = C;

let cache: { ring: number[]; l: AvenueLayout } | null = null;
export function royalAvenue(ring: number[]): AvenueLayout {
  if (cache?.ring !== ring) cache = { ring, l: avenueLayout(ring) };
  return cache.l;
}

/** Vertical quad from a to c, both faces. */
function wall2(b: MeshBuilder, a: V2, c: V2, y0: number, y1: number, col: RGB): void {
  const A = [a[0], y0, a[1]], B = [c[0], y0, c[1]], Cc = [c[0], y1, c[1]], D = [a[0], y1, a[1]];
  b.quad(A, B, Cc, D, col);
  b.quad(A, D, Cc, B, col);
}
function obox(b: MeshBuilder, cx: number, cz: number, u: V2, hl: number, hw: number, y0: number, y1: number, col: RGB): void {
  const v: V2 = [-u[1], u[0]];
  const P = (s: number, t: number): V2 => [cx + u[0] * hl * s + v[0] * hw * t, cz + u[1] * hl * s + v[1] * hw * t];
  const q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
  b.quad([q[0][0], y1, q[0][1]], [q[3][0], y1, q[3][1]], [q[2][0], y1, q[2][1]], [q[1][0], y1, q[1][1]], col);
  b.quad([q[0][0], y1, q[0][1]], [q[1][0], y1, q[1][1]], [q[2][0], y1, q[2][1]], [q[3][0], y1, q[3][1]], col);
  for (let i = 0; i < 4; i++) { const a = q[i], c = q[(i + 1) % 4]; wall2(b, a, c, y0, y1, col); }
}

export interface AvenueStats { tris: number; trees: number; benches: number; railM: number }
export let avenueStats: AvenueStats = { tris: 0, trees: 0, benches: 0, railM: 0 };

export function buildRoyalAvenue(b: MeshBuilder, ring: number[]): AvenueStats {
  const l = royalAvenue(ring);
  const start = b.vertexCount;
  const y = AVENUE_GROUND - 0.02;
  // a granite edging around the gravel
  const R = (s: number, t: number): V2 => [l.cx + l.u[0] * s + l.v[0] * t, l.cz + l.u[1] * s + l.v[1] * t];
  const corners = [R(-l.hl, -l.hw), R(l.hl, -l.hw), R(l.hl, l.hw), R(-l.hl, l.hw)];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], c = corners[(i + 1) % 4], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const u: V2 = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    obox(b, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, u, L / 2, 0.12, y - 0.05, y + 0.06, C.edge);
  }
  // low railings: top and bottom rails, close bars, standards with a small knob every 2.4 m
  let railM = 0;
  const H = 0.95;
  for (const r of l.rails) {
    const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
    if (L < 0.3) continue;
    railM += L;
    const u: V2 = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L];
    wall2(b, r.a, r.b, y + 0.1, y + 0.14, C.white);
    wall2(b, r.a, r.b, y + H - 0.08, y + H - 0.04, C.white);
    const nb = Math.floor(L / 0.13);
    for (let k = 1; k < nb; k++) {
      const q: V2 = [r.a[0] + u[0] * (L * k) / nb, r.a[1] + u[1] * (L * k) / nb];
      wall2(b, [q[0] - u[0] * 0.01, q[1] - u[1] * 0.01], [q[0] + u[0] * 0.01, q[1] + u[1] * 0.01], y, y + H - 0.02, C.white);
    }
    const ns = Math.max(1, Math.round(L / 2.4));
    for (let k = 0; k <= ns; k++) {
      const q: V2 = [r.a[0] + u[0] * (L * k) / ns, r.a[1] + u[1] * (L * k) / ns];
      obox(b, q[0], q[1], u, 0.025, 0.025, y, y + H + 0.03, C.white);
      b.blob(q[0], y + H + 0.07, q[1], 0.04, 0.05, C.whiteShade);
    }
  }
  // the openings: a pair of slightly taller standards with ball finials
  for (const o of l.openings) {
    const v = l.v;
    for (const s of [-1, 1]) {
      const p: V2 = [o.c[0] + v[0] * s * 1.6, o.c[1] + v[1] * s * 1.6];
      obox(b, p[0], p[1], l.u, 0.05, 0.05, y, y + 1.2, C.white);
      b.blob(p[0], y + 1.28, p[1], 0.08, 0.08, C.whiteShade);
    }
  }
  // benches: dark iron ends, green slatted seat and back
  for (const bn of l.benches) bench(b, bn.x, y, bn.z, bn.yaw);
  avenueStats = { tris: (b.vertexCount - start) / 3, trees: l.trees.length, benches: l.benches.length, railM: Math.round(railM) };
  return avenueStats;
}

function bench(b: MeshBuilder, x: number, y: number, z: number, yaw: number): void {
  const f: V2 = [-Math.sin(yaw), -Math.cos(yaw)], u: V2 = [f[1], -f[0]]; // u: along the seat
  const at = (s: number, t: number): V2 => [x + u[0] * s + f[0] * t, z + u[1] * s + f[1] * t];
  for (const s of [-0.85, 0.85]) {
    const p = at(s, 0);
    obox(b, p[0], p[1], f, 0.24, 0.03, y, y + 0.44, C.frame);
    const q = at(s, -0.22);
    obox(b, q[0], q[1], f, 0.03, 0.03, y + 0.44, y + 0.86, C.frame);
  }
  for (const t of [-0.15, 0, 0.15]) { const p = at(0, t); obox(b, p[0], p[1], u, 0.95, 0.06, y + 0.42, y + 0.46, C.slat); }
  for (const h of [0.58, 0.7, 0.82]) { const p = at(0, -0.24); obox(b, p[0], p[1], u, 0.95, 0.02, y + h - 0.04, y + h, C.slat); }
}

const hashN = (n: number) => { let h = 2166136261 ^ (n * 374761393); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Limes: taller and narrower than the street planes, with a lower clear trunk. */
export function avenueTrees(ring: number[]): { x: number; z: number; spec: TreeSpec; yaw: number; phase: number }[] {
  return royalAvenue(ring).trees.map((t) => {
    const r1 = hashN(t.i * 3 + 1), r2 = hashN(t.i * 3 + 2), r3 = hashN(t.i * 3 + 3);
    return { x: t.x, z: t.z, spec: { height: 15 + r1 * 3.5, spread: 6.2 + r2 * 1.6, clearTrunk: 2.6 + r3 * 0.8, trunkR: 0.3 + r1 * 0.08, seed: 7700 + Math.floor(r3 * 800) }, yaw: r2 * Math.PI * 2, phase: r3 * 6.28 + t.i * 0.53 };
  });
}

export function addRoyalAvenueNature(ring: number[], n: { branches: NatureBuilder; core: NatureBuilder; cards: NatureBuilder; lowB: NatureBuilder; lowF: NatureBuilder }): number {
  const ts = avenueTrees(ring);
  for (const t of ts) {
    const sk = planeSkeleton(t.spec);
    const o = { x: t.x, y: AVENUE_GROUND - 0.02, z: t.z, yaw: t.yaw, phase: t.phase };
    buildBranches(n.branches, sk, o, 0, 2, (k) => (k === 0 ? 8 : k === 1 ? 5 : 4));
    buildCardFoliage(n.core, n.cards, sk, o, 2);
    buildBranches(n.lowB, sk, o, 0, 1, (k) => (k === 0 ? 6 : 4));
    buildClumpFoliage(n.lowF, sk, o, 0.2);
  }
  return ts.length;
}
