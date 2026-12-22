// Street life models: low-poly cars, people and dogs, built procedurally in real metres. Each faces -z
// (north at yaw 0), stands on y = 0 and is drawn instanced (renderer.instancedMesh): pure-white parts
// take the instance colour (car paint, clothing, fur), magenta parts a skin tone and cyan parts a hair
// colour chosen per instance. Limbs carry a swing (amplitude, pivot height) for walking.
//
// The vehicles are generic types (a classic London black cab, a small rear-engined sports coupé and a
// small retro hatchback) built from simple shapes, without makers' badges or exact production designs.
import { MeshBuilder, hex, type RGB } from '../engine/geometry';
import { MAT, tagColour } from '../engine/materials';
import { INST_STRIDE } from '../engine/renderer';

/** Instance-coloured paint (glossy enamel) and fabric (matt). */
const PAINT = tagColour([1, 1, 1] as RGB, MAT.ENAMEL);
const CLOTH = [1, 1, 1] as RGB;
const SKIN = [1, 0, 1] as RGB;
const HAIR = [0, 1, 1] as RGB;
const ROOF_WHITE = tagColour(hex('#ecebe4'), MAT.ENAMEL);
const GLASS = tagColour(hex('#2c3640'), MAT.GLASS);
const TYRE = hex('#1d1e20');
const HUB = tagColour(hex('#a9adb2'), MAT.METAL);
const CHROME = tagColour(hex('#c2c6cb'), MAT.METAL);
const BLACK_TRIM = hex('#26282b');
const LAMP = tagColour(hex('#f3ecd2'), MAT.EMISSIVE);
const TAIL = tagColour(hex('#a3161a'), MAT.EMISSIVE);
const TAXI_SIGN = tagColour(hex('#f2b233'), MAT.EMISSIVE);
const PLATE = hex('#e9e4c8');
/** UK rear plates are yellow. */
const PLATE_REAR = hex('#e8c43a');
const AMBER = tagColour(hex('#e88a1c'), MAT.EMISSIVE);
const LETTER = hex('#1b1a17');
const SHOE = hex('#2a2522');
const TROUSERS = hex('#30343d');
const JEANS = hex('#3e5878');
const STICK = hex('#5a4330');
const NOSE = hex('#2b2522');
const DARK_FUR = hex('#3a2f27');

type P3 = [number, number, number];

/** Collects geometry with a swing (amplitude, pivot) per vertex. */
class LifeBuilder {
  readonly b = new MeshBuilder();
  private swing: number[] = [];
  private amp = 0;
  private pivot = 0;

  /** Geometry added inside `fn` swings by `amp` radians about the x axis at height `pivot`. */
  limb(amp: number, pivot: number, fn: () => void): void {
    this.amp = amp; this.pivot = pivot;
    fn();
    this.amp = 0; this.pivot = 0;
  }

  private sync(): void {
    while (this.swing.length / 2 < this.b.vertexCount) this.swing.push(this.amp, this.pivot);
  }

  /** A face whose winding is fixed so its normal points along `out`. */
  face(pts: P3[], col: RGB, out: P3): void {
    const [a, b, c] = pts;
    const n = cross(sub(b, a), sub(c, a));
    const flip = dot(n, out) < 0;
    const q = flip ? [...pts].reverse() : pts;
    for (let i = 1; i + 1 < q.length; i++) this.b.tri(q[0], q[i], q[i + 1], col);
    this.sync();
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: RGB, bottom = false): void {
    this.b.box(x0, y0, z0, x1, y1, z1, col, bottom);
    this.sync();
  }

  /** A low-poly ellipsoid in one flat colour (keeps the paint / skin / hair markers intact). */
  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: RGB, seg = 8, rings = 5): void {
    const pt = (i: number, j: number): P3 => {
      const th = (j / rings) * Math.PI, ph = (i / seg) * Math.PI * 2;
      return [cx + Math.sin(th) * Math.cos(ph) * rx, cy + Math.cos(th) * ry, cz + Math.sin(th) * Math.sin(ph) * rz];
    };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      const mid: P3 = [(a[0] + c[0]) / 2 - cx, (a[1] + c[1]) / 2 - cy, (a[2] + c[2]) / 2 - cz];
      if (j === 0) this.face([a, c, d], col, mid);
      else if (j === rings - 1) this.face([a, b, c], col, mid);
      else this.face([a, b, c, d], col, mid);
    }
  }

  /**
   * Extrudes a convex side profile ([z, y] points, any winding) across the car's width: both side
   * faces plus the skin between consecutive points. halfW(y) gives the half width at a height (body
   * tumblehome). edgeCol(i) colours the skin from point i to i+1; side colours the two side faces.
   * window: also lay a glass panel just outside each side face, inset by `inset` from the outline.
   */
  extrude(prof: [number, number][], halfW: (y: number) => number, side: RGB, edgeCol: (i: number) => RGB | null, window?: { inset: number; col: RGB }): void {
    const n = prof.length;
    const cz = prof.reduce((s, p) => s + p[0], 0) / n, cy = prof.reduce((s, p) => s + p[1], 0) / n;
    for (const sgn of [1, -1]) this.face(prof.map(([z, y]) => [sgn * halfW(y), y, z] as P3), side, [sgn, 0, 0]);
    for (let i = 0; i < n; i++) {
      const col = edgeCol(i);
      if (!col) continue;
      const [z0, y0] = prof[i], [z1, y1] = prof[(i + 1) % n];
      const out: P3 = [0, (y0 + y1) / 2 - cy, (z0 + z1) / 2 - cz];
      this.face([[halfW(y0), y0, z0], [halfW(y1), y1, z1], [-halfW(y1), y1, z1], [-halfW(y0), y0, z0]], col, out);
    }
    if (window) {
      const w = window.inset;
      for (const sgn of [1, -1]) {
        const pts = prof.map(([z, y]) => {
          const dz = cz - z, dy = cy - y, l = Math.hypot(dz, dy) || 1;
          const zz = z + (dz / l) * w, yy = y + (dy / l) * w;
          return [sgn * (halfW(yy) + 0.012), yy, zz] as P3;
        });
        this.face(pts, window.col, [sgn, 0, 0]);
      }
    }
  }

  /** A wheel: a short cylinder along x, centred at (x, r, z). */
  wheel(x: number, z: number, r: number, w: number, n = 10): void {
    const ring = (xx: number) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [xx, r + Math.sin(a) * r, z + Math.cos(a) * r] as P3;
    });
    const a = ring(x - w / 2), b = ring(x + w / 2);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const mid: P3 = [0, (a[i][1] + a[j][1]) / 2 - r, (a[i][2] + a[j][2]) / 2 - z];
      this.face([a[i], a[j], b[j], b[i]], TYRE, mid);
    }
    const sgn = Math.sign(x) || 1;
    this.face(sgn > 0 ? b : a, TYRE, [sgn, 0, 0]);
    // hub cap just outside the outer face
    const hn = Math.max(6, n - 2);
    const hub = Array.from({ length: hn }, (_, i) => {
      const t = (i / hn) * Math.PI * 2;
      return [x + sgn * (w / 2 + 0.006), r + Math.sin(t) * r * 0.55, z + Math.cos(t) * r * 0.55] as P3;
    });
    this.face(hub, HUB, [sgn, 0, 0]);
  }

  build(): Float32Array {
    this.sync();
    const d = this.b.data, out = new Float32Array(this.b.vertexCount * INST_STRIDE);
    for (let v = 0; v < this.b.vertexCount; v++) {
      for (let k = 0; k < 9; k++) out[v * INST_STRIDE + k] = d[v * 9 + k];
      out[v * INST_STRIDE + 9] = this.swing[v * 2];
      out[v * INST_STRIDE + 10] = this.swing[v * 2 + 1];
    }
    return out;
  }
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const taper = (w0: number, w1: number, y0: number, y1: number) => (y: number) => w0 + (w1 - w0) * Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));

// ---- vehicles -------------------------------------------------------------------------------------

/** Lights, bumpers and number plates shared by the cars. */
function carDetails(L: LifeBuilder, front: number, rear: number, hw: number, lampY: number, opts: { roundLamps?: number; lampX?: number; grille?: number }): void {
  const lx = opts.lampX ?? hw - 0.2;
  // bumpers
  L.box(-hw + 0.02, 0.24, front - 0.06, hw - 0.02, 0.4, front + 0.04, BLACK_TRIM);
  L.box(-hw + 0.02, 0.24, rear - 0.04, hw - 0.02, 0.4, rear + 0.06, BLACK_TRIM);
  // headlamps
  const r = opts.roundLamps ?? 0.09;
  for (const s of [1, -1]) {
    L.box(s * lx - r, lampY - r, front - 0.03, s * lx + r, lampY + r, front + 0.01, LAMP);
    L.box(s * (hw - 0.14) - 0.08, lampY - 0.05, rear - 0.01, s * (hw - 0.14) + 0.08, lampY + 0.06, rear + 0.03, TAIL);
  }
  if (opts.grille) L.box(-opts.grille, lampY - 0.1, front - 0.035, opts.grille, lampY + 0.08, front, CHROME);
  // number plates
  L.box(-0.25, 0.42, front - 0.07, 0.25, 0.53, front - 0.05, PLATE);
  L.box(-0.25, 0.44, rear + 0.05, 0.25, 0.55, rear + 0.07, PLATE);
}

/** Body sides that bulge slightly at the waist and tuck in at the sill and shoulder. */
const bodySide = (sill: number, waist: number, top: number, wSill: number, wWaist: number, wTop: number) => (y: number) =>
  y < waist ? wSill + (wWaist - wSill) * Math.sin(((y - sill) / (waist - sill)) * Math.PI / 2) : wWaist + (wTop - wWaist) * ((y - waist) / (top - waist)) ** 2;

/**
 * Classic London black cab type (generic: no maker's badge, not a copy of one production model).
 * The cues that make the type: a tall, upright cabin with a high domed roof (about 1.83 m) for passengers
 * in hats; a long rounded bonnet between separate, swelling front wings carrying big round headlamps
 * in chrome rings; an upright chrome grille; chrome bumpers; separate front and rear doors with chrome
 * handles; and the amber TAXI sign at the front of the roof. 4.58 m long, 1.75 m wide.
 */
export function taxiModel(): Float32Array {
  const L = new LifeBuilder();
  const hw = 0.875;
  // body behind the bonnet: sill to waist, rounded tail
  L.extrude([[-1.02, 0.32], [-1.02, 1.03], [1.92, 1.05], [2.16, 1.0], [2.27, 0.88], [2.3, 0.62], [2.27, 0.32]],
    bodySide(0.32, 0.74, 1.05, 0.83, hw, 0.84), PAINT, (i) => (i === 6 || i === 0 ? null : PAINT));
  // the bonnet between the wings, rounding down to the grille
  L.extrude([[-2.24, 0.34], [-2.27, 0.62], [-2.22, 0.82], [-2.08, 0.92], [-1.7, 0.98], [-1.02, 1.03], [-1.02, 0.34]],
    () => 0.56, PAINT, (i) => (i === 6 || i === 5 ? null : PAINT));
  // swelling front wings with the headlamps at their noses (a long rounded mudguard over each wheel)
  for (const s of [1, -1]) {
    L.ball(s * 0.7, 0.72, -1.55, 0.19, 0.27, 0.72, PAINT, 10, 5);
    L.box(s * 0.56, 0.34, -2.1, s * 0.87, 0.6, -1.0, PAINT);
    // chrome-ringed round headlamp, a small round indicator below
    L.ball(s * 0.69, 0.79, -2.2, 0.135, 0.135, 0.06, CHROME, 10, 3);
    L.ball(s * 0.69, 0.79, -2.245, 0.112, 0.112, 0.04, LAMP, 10, 3);
    L.ball(s * 0.69, 0.55, -2.17, 0.045, 0.045, 0.03, AMBER, 8, 3);
    // a black arch shadow over each wheel and wing mirrors on the doors
    L.box(s * 0.872, 0.32, -1.92, s * 0.885, 0.7, -0.96, BLACK_TRIM);
    L.box(s * 0.872, 0.32, 1.06, s * 0.885, 0.72, 1.9, BLACK_TRIM);
    L.box(s * 0.86, 1.08, -0.86, s * 1.0, 1.2, -0.76, BLACK_TRIM);
  }
  // tall upright cabin with a high domed roof: windscreen, roof, rear window
  L.extrude([[-1.02, 1.03], [-0.9, 1.45], [-0.8, 1.64], [-0.6, 1.77], [-0.3, 1.83], [1.3, 1.84], [1.66, 1.77], [1.88, 1.56], [1.96, 1.05]],
    taper(0.84, 0.74, 1.03, 1.84), PAINT, (i) => [GLASS, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, GLASS, null][i], { inset: 0.085, col: GLASS });
  // window pillars between the front door, the rear door and the rear quarter (painted, over the glass)
  for (const s of [1, -1]) for (const z of [-0.12, 0.98]) L.box(s * 0.76, 1.08, z - 0.06, s * 0.83, 1.74, z + 0.06, PAINT);
  for (const s of [1, -1]) {
    // door seams and chrome handles: the front door, and the rear door (hinged at its back edge)
    for (const z of [-0.98, -0.12, 0.98]) L.box(s * 0.874, 0.36, z - 0.008, s * 0.886, 1.04, z + 0.008, BLACK_TRIM);
    for (const z of [-0.26, 0.84]) L.box(s * 0.874, 0.93, z - 0.07, s * 0.89, 0.96, z + 0.07, CHROME);
    L.box(s * 0.865, 0.36, -0.98, s * 0.885, 0.42, 1.95, CHROME); // sill trim
  }
  // upright chrome grille with dark slats, chrome bumpers, number plates (white front, yellow rear)
  L.box(-0.3, 0.44, -2.29, 0.3, 0.8, -2.24, CHROME);
  for (let k = 0; k < 4; k++) L.box(-0.26, 0.49 + k * 0.08, -2.3, 0.26, 0.52 + k * 0.08, -2.285, BLACK_TRIM);
  L.box(-hw + 0.04, 0.28, -2.32, hw - 0.04, 0.37, -2.24, CHROME);
  L.box(-hw + 0.06, 0.28, 2.27, hw - 0.06, 0.37, 2.33, CHROME);
  L.box(-0.26, 0.39, -2.345, 0.26, 0.5, -2.33, PLATE);
  L.box(-0.26, 0.48, 2.3, 0.26, 0.59, 2.315, PLATE_REAR);
  for (const s of [1, -1]) {
    L.box(s * 0.64, 0.6, 2.24, s * 0.8, 0.9, 2.3, TAIL);
    L.box(s * 0.64, 0.52, 2.24, s * 0.8, 0.6, 2.3, AMBER);
  }
  // the amber TAXI roof sign, with dark letters on its front
  L.box(-0.3, 1.83, -0.64, 0.3, 1.99, -0.38, TAXI_SIGN);
  L.box(-0.32, 1.83, -0.66, 0.32, 1.85, -0.36, BLACK_TRIM);
  taxiLetters(L, -0.645, -1); // on the front of the sign (the back is plain, as on many cabs)
  for (const z of [-1.47, 1.5]) for (const x of [-0.8, 0.8]) L.wheel(x, z, 0.36, 0.22, 12);
  return L.build();
}

/** T A X I in dark strokes on a sign face at z = zf, readable from the side `dir` faces (−1 front, +1 back). */
function taxiLetters(L: LifeBuilder, zf: number, dir: number): void {
  const t = 0.022, y0 = 1.865, h = 0.09, w = 0.07, gap = 0.035;
  const z0 = zf + dir * 0.004, z1 = zf + dir * 0.012;
  const zz: [number, number] = dir < 0 ? [z1, z0] : [z0, z1];
  // letters run left to right as seen by the viewer: from the front (looking +z) the viewer's left is +x
  const xs = (k: number) => -((4 * w + 3 * gap) / 2) + k * (w + gap);
  const X = (u: number) => (dir < 0 ? -u : u);
  const bar = (u0: number, v0: number, u1: number, v1: number) => {
    const a = X(u0), b = X(u1);
    L.box(Math.min(a, b), y0 + v0, zz[0], Math.max(a, b), y0 + v1, zz[1], LETTER);
  };
  const diag = (u0: number, v0: number, u1: number, v1: number) => {
    const n = 3;
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, m = (i + 0.5) / n; bar(u0 + (u1 - u0) * m - t / 2, v0 + (v1 - v0) * a, u0 + (u1 - u0) * m + t / 2, v0 + (v1 - v0) * b); }
  };
  let u = xs(0); bar(u, h - t, u + w, h); bar(u + w / 2 - t / 2, 0, u + w / 2 + t / 2, h); // T
  u = xs(1); diag(u, 0, u + w / 2, h); diag(u + w, 0, u + w / 2, h); bar(u + w * 0.25, h * 0.38, u + w * 0.75, h * 0.38 + t); // A
  u = xs(2); diag(u, 0, u + w, h); diag(u + w, 0, u, h); // X
  u = xs(3); bar(u + w / 2 - t / 2, 0, u + w / 2 + t / 2, h); // I
}

/** Small rear-engined sports coupé: low nose, raised round lamps, long sloping fastback. 4.5 m long. */
export function sportsModel(): Float32Array {
  const L = new LifeBuilder();
  const hw = 0.9;
  L.extrude([[-2.2, 0.28], [-2.25, 0.44], [-2.2, 0.57], [-2.05, 0.67], [-1.6, 0.75], [-0.75, 0.85], [1.7, 0.9], [2.05, 0.82], [2.22, 0.68], [2.25, 0.46], [2.2, 0.28]],
    bodySide(0.28, 0.6, 0.9, 0.84, hw, 0.84), PAINT, (i) => (i === 10 ? null : PAINT));
  L.extrude([[-0.75, 0.85], [-0.45, 1.09], [-0.15, 1.25], [0.25, 1.3], [0.7, 1.26], [1.2, 1.11], [1.7, 0.9]],
    taper(0.8, 0.6, 0.85, 1.3), PAINT, (i) => [GLASS, GLASS, PAINT, PAINT, GLASS, PAINT, null][i], { inset: 0.08, col: GLASS });
  // raised front wings carrying round lamps
  for (const s of [1, -1]) L.ball(s * 0.6, 0.72, -1.7, 0.23, 0.07, 0.52, PAINT, 8, 4);
  for (const z of [-1.38, 1.28]) for (const x of [-0.82, 0.82]) L.wheel(x, z, 0.33, 0.26);
  carDetails(L, -2.25, 2.25, hw, 0.62, { roundLamps: 0.085, lampX: 0.6 });
  // full-width rear light bar
  L.box(-hw + 0.1, 0.7, 2.24, hw - 0.1, 0.75, 2.27, TAIL);
  return L.build();
}

/** Small retro hatchback: wheels at the corners, upright cabin, contrasting white roof. 3.7 m long. */
export function hatchModel(): Float32Array {
  const L = new LifeBuilder();
  const hw = 0.82;
  L.extrude([[-1.8, 0.27], [-1.84, 0.45], [-1.82, 0.62], [-1.72, 0.76], [-1.45, 0.86], [-1.05, 0.92], [1.7, 0.93], [1.82, 0.8], [1.85, 0.55], [1.82, 0.27]],
    bodySide(0.27, 0.62, 0.93, 0.78, hw, 0.8), PAINT, (i) => (i === 9 ? null : PAINT));
  L.extrude([[-1.05, 0.92], [-0.78, 1.33], [-0.68, 1.38], [1.55, 1.4], [1.68, 1.32], [1.72, 0.93]], taper(0.79, 0.73, 0.92, 1.4), GLASS, (i) => [GLASS, GLASS, ROOF_WHITE, GLASS, GLASS, null][i]);
  // the "floating" white roof
  L.box(-0.75, 1.37, -0.8, 0.75, 1.43, 1.7, ROOF_WHITE);
  for (const z of [-1.25, 1.25]) for (const x of [-0.75, 0.75]) L.wheel(x, z, 0.28, 0.22);
  carDetails(L, -1.85, 1.85, hw, 0.68, { roundLamps: 0.09, lampX: 0.55, grille: 0.22 });
  return L.build();
}

// ---- people -----------------------------------------------------------------------------------------

interface Body {
  h: number; // overall height
  coat?: 'jacket' | 'long' | 'dress';
  legs: RGB;
  hairLong?: boolean;
  stoop?: number;
  stick?: boolean;
}

/** One walking figure. Legs and arms swing in opposition. */
function person(o: Body): Float32Array {
  const L = new LifeBuilder();
  const k = o.h / 1.72;
  const hip = 0.88 * k, shoulder = 1.42 * k, lean = o.stoop ?? 0;
  const legW = 0.075 * k, legA = 0.42;
  const skirt = o.coat === 'dress';
  for (const s of [1, -1]) {
    // a leg (skin below a skirt); left leg forward while the right arm swings forward
    L.limb(s * legA, hip, () => {
      L.box(s * 0.035 * k, 0, -0.06 * k, s * 0.035 * k + s * 2 * legW, hip, 0.06 * k, skirt ? SKIN : o.legs);
      L.box(s * 0.035 * k, 0, -0.12 * k, s * 0.035 * k + s * 2 * legW, 0.07 * k, 0.07 * k, SHOE);
    });
  }
  // torso and coat
  const coatBottom = o.coat === 'long' ? 0.5 * k : skirt ? 0.56 * k : hip - 0.04 * k;
  L.box(-0.2 * k, coatBottom, -0.11 * k + lean, 0.2 * k, shoulder, 0.11 * k + lean, CLOTH);
  if (skirt) L.box(-0.23 * k, 0.56 * k, -0.14 * k, 0.23 * k, 0.8 * k, 0.14 * k, CLOTH);
  for (const s of [1, -1]) {
    L.limb(-s * 0.34, shoulder - 0.04 * k, () => {
      L.box(s * 0.2 * k, hip - 0.02 * k, -0.055 * k + lean, s * 0.29 * k, shoulder, 0.055 * k + lean, CLOTH);
      L.box(s * 0.205 * k, hip - 0.1 * k, -0.045 * k + lean, s * 0.285 * k, hip - 0.02 * k, 0.045 * k + lean, SKIN);
      if (o.stick && s === 1) L.box(0.25 * k, 0, -0.1 * k + lean, 0.275 * k, hip - 0.06 * k, -0.075 * k + lean, STICK);
    });
  }
  // neck, head, hair
  const headY = shoulder + 0.14 * k;
  L.box(-0.045 * k, shoulder, -0.04 * k + lean * 1.3, 0.045 * k, shoulder + 0.06 * k, 0.04 * k + lean * 1.3, SKIN);
  L.ball(0, headY, lean * 1.5, 0.1 * k, 0.12 * k, 0.11 * k, SKIN, 8, 4);
  // hair: a cap set back on the head, so the face shows below its front edge
  L.ball(0, headY + 0.035 * k, 0.03 * k + lean * 1.5, 0.106 * k, 0.11 * k, 0.112 * k, HAIR, 8, 4);
  if (o.hairLong) L.box(-0.1 * k, shoulder - 0.05 * k, 0.05 * k + lean * 1.5, 0.1 * k, headY + 0.04 * k, 0.13 * k + lean * 1.5, HAIR);
  return L.build();
}

/** A seated diner: thighs forward on a 0.47 m seat, feet on the ground, forearms on the table, a slow gesture. */
function seated(o: { dress: boolean }): Float32Array {
  const L = new LifeBuilder();
  const seat = 0.47, hipZ = 0.02, knee = -0.42, shoulder = seat + 0.6, k = 1;
  for (const s of [1, -1]) {
    const x0 = s * 0.035, x1 = s * 0.035 + s * 0.15;
    L.box(x0, seat - 0.07, knee, x1, seat + 0.08, hipZ + 0.08, o.dress ? SKIN : TROUSERS); // thigh
    L.box(x0, 0.07, knee - 0.02, x1, seat - 0.02, knee + 0.12, o.dress ? SKIN : TROUSERS); // shin
    L.box(x0, 0, knee - 0.1, x1, 0.07, knee + 0.1, SHOE);
  }
  if (o.dress) L.box(-0.22, seat - 0.02, knee + 0.08, 0.22, seat + 0.14, hipZ + 0.1, CLOTH);
  L.box(-0.2, seat, -0.1, 0.2, shoulder, 0.12, CLOTH);
  for (const s of [1, -1]) {
    // upper arm down at the side, forearm resting forward toward the table; a small, slow movement
    L.limb(s * 0.06, shoulder - 0.04, () => {
      L.box(s * 0.2, seat + 0.24, -0.05, s * 0.29, shoulder, 0.06, CLOTH);
      L.box(s * 0.17, seat + 0.2, -0.36, s * 0.26, seat + 0.29, -0.02, CLOTH);
      L.box(s * 0.17, seat + 0.2, -0.45, s * 0.25, seat + 0.28, -0.36, SKIN);
    });
  }
  const headY = shoulder + 0.14 * k;
  L.box(-0.045, shoulder, -0.02, 0.045, shoulder + 0.06, 0.06, SKIN);
  L.ball(0, headY, 0.0, 0.1, 0.12, 0.11, SKIN, 8, 4);
  L.ball(0, headY + 0.035, 0.03, 0.106, 0.11, 0.112, HAIR, 8, 4);
  if (o.dress) L.box(-0.1, shoulder - 0.05, 0.05, 0.1, headY + 0.04, 0.13, HAIR);
  return L.build();
}

export const personModels = {
  /** Seated diner in trousers. */
  seated: () => seated({ dress: false }),
  /** Seated diner in a dress, long hair. */
  seatedDress: () => seated({ dress: true }),
  /** Adult in a jacket and trousers. */
  adult: () => person({ h: 1.76, coat: 'jacket', legs: TROUSERS }),
  /** Adult in a dress or skirt, long hair. */
  dress: () => person({ h: 1.66, coat: 'dress', legs: TROUSERS, hairLong: true }),
  /** Child in jeans. */
  child: () => person({ h: 1.18, coat: 'jacket', legs: JEANS }),
  /** Older adult in a long coat, slightly stooped, with a walking stick. */
  senior: () => person({ h: 1.64, coat: 'long', legs: TROUSERS, stoop: -0.03, stick: true }),
};

// ---- dogs --------------------------------------------------------------------------------------------

function dog(o: { len: number; legH: number; bodyH: number; w: number; headR: number; ears: 'up' | 'floppy'; tail: number }): Float32Array {
  const L = new LifeBuilder();
  const { len, legH, bodyH, w } = o;
  const top = legH + bodyH;
  L.box(-w, legH, -len / 2, w, top, len / 2, CLOTH);
  // head and snout
  const hz = -len / 2 - o.headR * 0.6, hy = top + o.headR * 0.35;
  L.box(-o.headR, hy - o.headR, hz - o.headR, o.headR, hy + o.headR, hz + o.headR, CLOTH);
  L.box(-o.headR * 0.55, hy - o.headR * 0.8, hz - o.headR * 1.9, o.headR * 0.55, hy - o.headR * 0.05, hz - o.headR * 0.9, CLOTH);
  L.box(-o.headR * 0.25, hy - o.headR * 0.3, hz - o.headR * 1.95, o.headR * 0.25, hy - o.headR * 0.05, hz - o.headR * 1.85, NOSE);
  for (const s of [1, -1]) {
    if (o.ears === 'up') L.box(s * o.headR * 0.35, hy + o.headR, hz - o.headR * 0.1, s * o.headR * 0.85, hy + o.headR * 1.7, hz + o.headR * 0.3, DARK_FUR);
    else L.box(s * o.headR, hy - o.headR * 0.7, hz - o.headR * 0.3, s * o.headR * 1.25, hy + o.headR * 0.8, hz + o.headR * 0.4, DARK_FUR);
  }
  // four legs: diagonal pairs move together
  const lw = Math.min(0.045, w * 0.4);
  for (const [s, front] of [[1, true], [-1, true], [1, false], [-1, false]] as [number, boolean][]) {
    const z = front ? -len / 2 + lw * 1.5 : len / 2 - lw * 1.5;
    const amp = (front ? 1 : -1) * s * 0.5;
    L.limb(amp, legH, () => L.box(s * (w - lw * 2), 0, z - lw, s * w, legH + 0.02, z + lw, CLOTH));
  }
  // tail, wagging a little
  L.limb(0.3, top, () => L.box(-0.02, top - 0.02, len / 2 - 0.02, 0.02, top + o.tail * 0.6, len / 2 + o.tail * 0.6, CLOTH));
  return L.build();
}

export const dogModels = {
  /** Labrador-sized dog. */
  large: () => dog({ len: 0.72, legH: 0.36, bodyH: 0.24, w: 0.13, headR: 0.1, ears: 'floppy', tail: 0.32 }),
  /** Small terrier-sized dog. */
  small: () => dog({ len: 0.42, legH: 0.15, bodyH: 0.17, w: 0.09, headR: 0.075, ears: 'up', tail: 0.16 }),
};

export const carModels = { taxi: taxiModel, sports: sportsModel, hatch: hatchModel };
