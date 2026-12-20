// Vardo (9 Duke of York Square; Nex for Cadogan, 2019): one layout shared by the model (dukeOfYork.ts), walking
// (nav.ts), the seated diners (life) and the roof-garden trees (osmMap nature). Sources: Nex / Archello ("a new,
// lusciously planted roof garden", "intensive planting ... green tree canopies"); Time Out (curved glass walls
// that retract downwards in sunny weather; a public roof terrace); Harden's ("a large outdoor terrace",
// "plenty of outside seating"); Olive ("foliage-adorned roof"). Stylised: the terrace's extent and furniture,
// the roof planting's layout and species, and the number of diners.

export type V2 = [number, number];
export const VARDO_ID = 'w124030215';
/** Duke of York Square's paving height (nav DOY_GROUND); the building itself is modelled from y = 0. */
export const VARDO_PAVING = 0.32;
/** Top of the roof slab (model space) and the roof garden's soil level. */
export const VARDO_ROOF = 3.9;
export const VARDO_SOIL = VARDO_ROOF + 0.55;

export interface VardoChair { x: number; z: number; yaw: number; diner: number }
export interface VardoLayout {
  cx: number; cz: number; r: number;
  /** Direction (radians, atan2(z, x)) the terrace faces: towards the open square. */
  face: number;
  tables: { x: number; z: number; seats: VardoChair[]; parasol: boolean }[];
  planters: { x: number; z: number; yaw: number }[];
  /** Roof-garden trees (small multi-stem trees in the beds). */
  roofTrees: { x: number; z: number; i: number }[];
  /** Obstacles for walking: tables with their chairs, planters. */
  obstacles: { x: number; z: number; r: number }[];
}

const hashN = (n: number) => { let h = 2166136261 ^ Math.imul(n + 1, 374761393); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function vardoLayout(ring: number[], face = Math.PI * 0.94): VardoLayout {
  const n = ring.length / 2;
  let cx = 0, cz = 0, r = 0;
  for (let i = 0; i < ring.length; i += 2) { cx += ring[i] / n; cz += ring[i + 1] / n; }
  for (let i = 0; i < ring.length; i += 2) r += Math.hypot(ring[i] - cx, ring[i + 1] - cz) / n;
  const P = (a: number, rr: number): V2 => [cx + Math.cos(a) * rr, cz + Math.sin(a) * rr];
  const tables: VardoLayout['tables'] = [], obstacles: VardoLayout['obstacles'] = [];
  // two arcs of bistro tables on the square side, leaving the entrances on the other sides free
  let k = 0;
  for (const [rr, span, count] of [[r + 2.6, 1.55, 9], [r + 5.2, 1.25, 8]] as [number, number, number][]) {
    for (let i = 0; i < count; i++) {
      const a = face - span / 2 + (span * (i + 0.5)) / count;
      const [x, z] = P(a, rr);
      // two or four chairs, facing the table; alternate tables are set across the arc
      const four = hashN(k * 3) < 0.4;
      const base = a + (i % 2 ? Math.PI / 2 : 0);
      const seats: VardoChair[] = [];
      for (let s = 0; s < (four ? 4 : 2); s++) {
        const ca = base + (four ? (s * Math.PI) / 2 : s * Math.PI);
        const sx = x + Math.cos(ca) * 0.62, sz = z + Math.sin(ca) * 0.62;
        // forward = (−sin yaw, −cos yaw) points from the chair to the table
        const fx = x - sx, fz = z - sz;
        seats.push({ x: sx, z: sz, yaw: Math.atan2(-fx, -fz), diner: hashN(k * 7 + s) < 0.62 ? 1 : 0 });
      }
      tables.push({ x, z, seats, parasol: i % 2 === 0 });
      obstacles.push({ x, z, r: 1.15 });
      k++;
    }
  }
  // low planters along the terrace's outer edge
  const planters: VardoLayout['planters'] = [];
  const pr = r + 7.2, pspan = 1.25;
  for (let i = 0; i <= 6; i++) {
    const a = face - pspan / 2 + (pspan * i) / 6;
    const [x, z] = P(a, pr);
    planters.push({ x, z, yaw: Math.atan2(Math.cos(a), -Math.sin(a)) });
    obstacles.push({ x, z, r: 0.75 });
  }
  // the roof garden: a ring of small trees in the beds, kept off the central stair drum
  const roofTrees: VardoLayout['roofTrees'] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const rr = r - 2.4 + hashN(i + 50) * 0.6;
    const [x, z] = P(a, rr);
    roofTrees.push({ x, z, i });
  }
  return { cx, cz, r, face, tables, planters, roofTrees, obstacles };
}

/** Where the name is lettered on the parapet: facing the square and facing King's Road (north). */
export const VARDO_SIGN_ANGLES = (l: VardoLayout): number[] => [l.face, -Math.PI / 2];

/** Seated diners: chairs that are taken (about six in ten), with a look and clothing per seat. */
export function vardoDiners(l: VardoLayout): { x: number; z: number; yaw: number; dress: boolean; look: number; col: [number, number, number] }[] {
  const out: { x: number; z: number; yaw: number; dress: boolean; look: number; col: [number, number, number] }[] = [];
  const COATS: [number, number, number][] = [[0.18, 0.22, 0.3], [0.62, 0.6, 0.55], [0.75, 0.32, 0.28], [0.28, 0.36, 0.3], [0.85, 0.82, 0.75], [0.35, 0.3, 0.42], [0.55, 0.45, 0.32], [0.12, 0.12, 0.14]];
  let k = 0;
  for (const t of l.tables) for (const s of t.seats) {
    k++;
    if (!s.diner) continue;
    const h = hashN(k * 13);
    out.push({ x: s.x, z: s.z, yaw: s.yaw, dress: h < 0.45, look: Math.floor(hashN(k * 17) * 24), col: COATS[Math.floor(hashN(k * 19) * COATS.length)] });
  }
  return out;
}
