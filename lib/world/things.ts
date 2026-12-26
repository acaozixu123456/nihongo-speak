// The things the world is furnished with, each folded from paper. All stand on y = 0 with their front to +z.
import { type Mesher, type P3, type RGB, mix, rgb } from "./kit";

export const WARM: RGB = [1, 0.62, 0.28];
const LIT = rgb(0xffd69a);

// ---- Houses ----
// A roof over a w by d plan, from y = 0 at the wall up to h at the ridge, which runs along x. Sheets of tile, a little
// hollow in the slope, the eaves turned up.
export function roof(m: Mesher, w: number, d: number, h: number, over: number, tile: RGB, o: { y?: number; steps?: number; hollow?: number; rib?: number; ridge?: RGB; snow?: number } = {}) {
  const { y = 0, steps = 3, hollow = 0.28, rib = 0.62 } = o;
  const D = d / 2 + over, W = w + over * 1.3, slope = h / (d / 2);
  const pr = (t: number): [number, number] => [D * (1 - t), y + h - slope * D * (1 - t) + slope * D * hollow * (1 - t) * t * -1 + (1 - t) ** 6 * 0.18];
  const n = Math.max(3, Math.round(W / rib));
  const white = rgb(0xf2f7ff);
  for (const s of [1, -1])
    for (let i = 0; i < n; i++) {
      const a = -W / 2 + (W * i) / n, b = -W / 2 + (W * (i + 1)) / n;
      for (let j = 0; j < steps; j++) {
        const [z0, y0] = pr(j / steps), [z1, y1] = pr((j + 1) / steps);
        const k = (i % 2 ? 0.86 : 1.08) * (0.9 + 0.14 * (j / steps));
        m.color(tile);
        const q: [P3, P3, P3, P3] = [[a, y0, z0 * s], [b, y0, z0 * s], [b, y1, z1 * s], [a, y1, z1 * s]];
        if (s < 0) q.reverse();
        m.quad(...q, [k, k, k, k]);
        if (o.snow) {
          // Snow lies on the slope as a thick sheet of its own, hanging a little over the eave.
          const t = o.snow, e = j === 0 ? 0.12 : 0;
          const p = i % 2 ? 0.96 : 1;
          m.color(white);
          const g: [P3, P3, P3, P3] = [[a, y0 + t, (z0 + e) * s], [b, y0 + t, (z0 + e) * s], [b, y1 + t, z1 * s], [a, y1 + t, z1 * s]];
          if (s < 0) g.reverse();
          m.quad(...g, [p, p, p, p]);
          if (j === 0) m.quad([a, y0 - 0.02, (z0 + e) * s], [b, y0 - 0.02, (z0 + e) * s], [b, y0 + t, (z0 + e) * s], [a, y0 + t, (z0 + e) * s], [0.85, 0.85, 0.9, 0.9]);
        }
      }
      const [z0, y0] = pr(0);
      m.color(mix(tile, [0, 0, 0], 0.25)).quad([a, y0 - 0.14, z0 * s], [b, y0 - 0.14, z0 * s], [b, y0, z0 * s], [a, y0, z0 * s]);
    }
  if (o.snow) {
    m.color(white);
    for (const x of [-W / 2, W / 2])
      for (const s of [1, -1])
        for (let j = 0; j < steps; j++) {
          const [z0, y0] = pr(j / steps), [z1, y1] = pr((j + 1) / steps);
          m.quad([x, y0, z0 * s], [x, y1, z1 * s], [x, y1 + o.snow, z1 * s], [x, y0 + o.snow, z0 * s], [0.86, 0.86, 0.9, 0.9]);
        }
  }
  const rc = o.ridge ?? mix(tile, [0, 0, 0], 0.2);
  m.color(o.snow ? white : rc).box(W + 0.1, 0.26, 0.42, 0, y + h - 0.06 + (o.snow ?? 0), 0);
  m.color(rc);
  for (const x of [-W / 2, W / 2]) m.box(0.22, 0.52, 0.5, x, y + h - 0.12 + (o.snow ?? 0) * 0.6, 0);
}
// The wall under a roof's end, up to the ridge.
function gable(m: Mesher, w: number, d: number, h: number, y: number) {
  for (const s of [1, -1]) {
    const x = (s * w) / 2;
    const t: [P3, P3, P3] = [[x, y, d / 2], [x, y, -d / 2], [x, y + h * 0.97, 0]];
    if (s < 0) t.reverse();
    m.tri(...t);
  }
}
// A paper window with the light on inside: the sheet, then its lattice in front of it.
export function shoji(m: Mesher, x: number, y: number, z: number, w: number, h: number, nx: number, ny: number, glow = 0.8, bar: RGB = rgb(0x2c1c1a), c: RGB = LIT) {
  m.color(c, glow).quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [0.86, 0.92, 1.05, 1]);
  m.color(bar);
  const t = 0.045, f = z + 0.035;
  const v = (a: number, q = t) => m.quad([a - q, y, f], [a + q, y, f], [a + q, y + h, f], [a - q, y + h, f]);
  const g = (b: number, q = t) => m.quad([x - w / 2, b - q, f], [x + w / 2, b - q, f], [x + w / 2, b + q, f], [x - w / 2, b + q, f]);
  for (let i = 0; i <= nx; i++) v(x - w / 2 + (w * i) / nx, i === 0 || i === nx ? 0.08 : t);
  for (let j = 0; j <= ny; j++) g(y + (h * j) / ny, j === 0 || j === ny ? 0.08 : t);
}
// A paper lantern hanging from its top at p.
export function chochin(m: Mesher, p: P3, r: number, c: RGB, o: { glow?: number; light?: number; reach?: number; long?: number; halo?: number } = {}) {
  const h = r * 2.2 * (o.long ?? 1);
  const [x, y, z] = p;
  m.color(rgb(0x1c1414)).lathe([[r * 0.42, y - r * 0.2], [r * 0.42, y]], 8, { x, z, cap: true });
  const pr: [number, number][] = [[r * 0.42, y - h - r * 0.2], [r * 0.86, y - h * 0.84 - r * 0.2], [r, y - h * 0.5 - r * 0.2], [r * 0.86, y - h * 0.16 - r * 0.2], [r * 0.42, y - r * 0.2]];
  m.color(c, o.glow ?? 0.85).lathe(pr, 8, { x, z, tone: (j) => [0.82, 1, 1, 0.82][j] });
  m.color(rgb(0x1c1414)).lathe([[r * 0.3, y - h - r * 0.4], [r * 0.42, y - h - r * 0.2]], 8, { x, z });
  if (o.light !== 0) m.lamp([x, y - h * 0.5, z], o.light ?? 1, o.reach ?? 7, mix(WARM, c, 0.35), o.halo ?? r * 4.4);
}

export type HouseStyle = { wall: RGB; wood: RGB; tile: RGB; cloth: RGB; snow?: number; lit?: number };
// A town house: shop below, a low room above, two roofs.
export function machiya(m: Mesher, w: number, d: number, s: HouseStyle, two = true) {
  const R = m.rnd, h1 = 2.9, h2 = two ? 2.3 : 0;
  const lit = s.lit ?? 0.8;
  m.color(s.wood).box(w, h1 + 1.4, d, 0, -1.4, 0, { no: "b" });
  // The front: door with its cloth, then lattice windows.
  const door = R() < 0.5 ? -1 : 1, dw = 1.5;
  const dx = door * (w / 2 - dw / 2 - 0.35), f = d / 2 + 0.02;
  m.color(LIT, lit * 0.92).quad([dx - dw / 2, 0, f], [dx + dw / 2, 0, f], [dx + dw / 2, 2.2, f], [dx - dw / 2, 2.2, f], [0.95, 0.95, 0.7, 0.7]);
  m.color(s.wood);
  for (const x of [-dw / 2, dw / 2]) m.box(0.14, 2.35, 0.16, dx + x, 0, f + 0.04);
  m.box(dw + 0.2, 0.16, 0.18, dx, 2.2, f + 0.04);
  for (let i = 0; i < 3; i++) {
    const a = dx - dw / 2 + 0.06 + (i * (dw - 0.12)) / 3, b = a + (dw - 0.12) / 3 - 0.05;
    m.color(s.cloth).quad([a, 1.35, f + 0.2 + i * 0.01], [b, 1.35, f + 0.17], [b, 2.24, f + 0.1], [a, 2.24, f + 0.1], [0.85, 0.85, 1, 1]);
  }
  const ww = w - dw - 1.1, wx = -door * (w / 2 - ww / 2 - 0.35);
  shoji(m, wx, 0.55, f, ww, 1.75, Math.max(3, Math.round(ww / 0.42)), 2, lit, s.wood);
  m.color(mix(s.wood, [1, 1, 1], 0.1)).box(ww + 0.3, 0.5, 0.35, wx, 0, f + 0.12);
  m.push().turn(0, h1 - 0.35, d / 2 - 0.1);
  // The lean-to roof over the street.
  const n = Math.round((w + 0.5) / 0.62), W = w + 0.5;
  for (let i = 0; i < n; i++) {
    const a = -W / 2 + (W * i) / n, b = -W / 2 + (W * (i + 1)) / n, k = i % 2 ? 0.86 : 1.08;
    m.color(s.tile).quad([a, 0, 1.25], [b, 0, 1.25], [b, 0.62, 0], [a, 0.62, 0], [k, k, k * 0.9, k * 0.9]);
    m.color(mix(s.tile, [0, 0, 0], 0.3)).quad([a, -0.12, 1.25], [b, -0.12, 1.25], [b, 0, 1.25], [a, 0, 1.25]);
    if (s.snow) {
      m.color(rgb(0xf2f7ff)).quad([a, 0.0 + s.snow, 1.3], [b, 0.0 + s.snow, 1.3], [b, 0.62 + s.snow, 0], [a, 0.62 + s.snow, 0]);
      m.quad([a, 0, 1.3], [b, 0, 1.3], [b, s.snow, 1.3], [a, s.snow, 1.3], [0.86, 0.86, 0.92, 0.92]);
    }
  }
  m.pop();
  if (R() < 0.75) chochin(m, [dx + door * 0.0 - door * (dw / 2 + 0.35), h1 - 0.42, d / 2 + 0.85], 0.27, R() < 0.5 ? rgb(0xff5a35) : rgb(0xffe0a8), { reach: 6.5, light: 0.9 });
  m.lamp([wx, 1.4, d / 2 + 0.9], 0.55, 5.5, WARM, 0);
  const top = h1 + h2;
  if (two) {
    const d2 = d - 0.7;
    m.color(s.wall).box(w, h2, d2, 0, h1, -0.35, { no: "bt" });
    const z = d2 / 2 - 0.35 + 0.02;
    if (R() < 0.82) shoji(m, 0, h1 + 0.72, z, w * 0.72, 1.12, Math.round((w * 0.72) / 0.34), 1, lit * (0.6 + R() * 0.45), s.wood);
    else m.color(s.wood).box(w * 0.7, 1.1, 0.08, 0, h1 + 0.72, z);
    m.color(s.wood).box(w + 0.04, 0.16, 0.1, 0, h1 + 0.5, z);
    m.push().turn(0, top, -0.35);
    m.color(s.wall);
    gable(m, w, d2, 1.7, 0);
    roof(m, w, d2, 1.7, 0.75, s.tile, { snow: s.snow });
    m.pop();
  } else {
    m.push().turn(0, top, 0);
    m.color(s.wood);
    gable(m, w, d, 1.9, 0);
    roof(m, w, d, 1.9, 0.75, s.tile, { snow: s.snow });
    m.pop();
  }
}
// A farmhouse with praying-hands thatch, for the snow country.
export function gassho(m: Mesher, w: number, d: number, snow: number, lit = 0.85) {
  const wood = rgb(0x4a382e), thatch = rgb(0x6d5644), h = 2.5, H = 6.2;
  m.color(wood).box(w, h + 1.5, d, 0, -1.5, 0, { no: "b" });
  shoji(m, 0, 0.5, d / 2 + 0.02, w * 0.74, 1.55, 8, 2, lit, wood);
  m.lamp([0, 1.3, d / 2 + 1.1], 0.9, 8, WARM, 2.2);
  // The ridge runs front to back, so the tall gable with its windows looks out.
  const z = d / 2;
  for (const s of [1, -1]) {
    const f = z * s, q: [P3, P3, P3] = [[-w / 2, h, f], [w / 2, h, f], [0, h + H * 0.95, f]];
    if (s < 0) q.reverse();
    m.color(mix(wood, [1, 1, 1], 0.08)).tri(...q);
  }
  shoji(m, 0, h + 0.7, z + 0.03, w * 0.42, 1.15, 5, 1, lit, wood);
  shoji(m, 0, h + 2.6, z + 0.03, w * 0.2, 0.85, 2, 1, lit * 0.9, wood);
  const over = 0.7, L = d + 1.5, n = 7;
  for (const s of [1, -1])
    for (let i = 0; i < n; i++) {
      const a = L / 2 - (L * i) / n, b = L / 2 - (L * (i + 1)) / n, k = i % 2 ? 0.9 : 1.05;
      const ex = (w / 2 + over) * s, ey = h - over * (H / (w / 2)) * 0.98;
      const put = (dx: number, dy: number, e: number, t: [number, number, number, number]) => {
        const q: [P3, P3, P3, P3] = [[ex + dx * s, ey + dy, a], [ex + dx * s, ey + dy, b], [0, h + H + dy * 1.0, b + e], [0, h + H + dy * 1.0, a + e]];
        if (s < 0) q.reverse();
        m.quad(...q, t);
      };
      m.color(thatch);
      put(0, 0, 0, [k * 0.8, k * 0.8, k, k]);
      m.color(rgb(0xf4f8ff));
      put(0.42, 0.1 + snow, 0, [0.95 * k, 0.95 * k, k, k]);
      const q: [P3, P3, P3, P3] = [[ex - 0.1 * s, ey - 0.15, a], [ex - 0.1 * s, ey - 0.15, b], [ex + 0.42 * s, ey + 0.1 + snow, b], [ex + 0.42 * s, ey + 0.1 + snow, a]];
      if (s < 0) q.reverse();
      m.quad(...q, [0.8, 0.8, 0.92, 0.92]);
    }
  // The thick edge of the thatch, front and back.
  for (const e of [L / 2, -L / 2])
    for (const s of [1, -1]) {
      const ex = (w / 2 + over) * s, ey = h - over * (H / (w / 2)) * 0.98;
      m.color(mix(thatch, [0, 0, 0], 0.15)).quad([ex, ey, e], [ex + 0.42 * s, ey + 0.1, e], [0, h + H + 0.12, e], [0, h + H - 0.55, e]);
      m.color(rgb(0xe6eefc)).quad([ex + 0.42 * s, ey + 0.1, e], [ex + 0.42 * s, ey + 0.1 + snow, e], [0, h + H + snow, e], [0, h + H + 0.1, e]);
    }
}

export function pagoda(m: Mesher, s: number, floors: number, o: { body?: RGB; tile?: RGB; snow?: number; lit?: number } = {}) {
  const body = o.body ?? rgb(0xb8402c), tile = o.tile ?? rgb(0x33405e), lit = o.lit ?? 0.8, wood = rgb(0x3a2220);
  m.color(rgb(0x8d8a94)).box(s * 1.35, 2.2, s * 1.35, 0, -1.5, 0, { no: "b" });
  let y = 0.7;
  for (let f = 0; f < floors; f++) {
    const w = s * (1 - f * 0.105), h = s * (f ? 0.36 : 0.48);
    m.color(body).box(w * 0.74, h, w * 0.74, 0, y, 0, { no: "bt" });
    for (let k = 0; k < 4; k++) {
      m.push().turn(0, y, 0, (k * Math.PI) / 2);
      const z = w * 0.37 + 0.02;
      shoji(m, 0, h * 0.24, z, w * 0.42, h * 0.52, 4, 2, lit, wood);
      m.color(body);
      for (const x of [-0.37, -0.23, 0.23, 0.37]) m.box(w * 0.035, h, w * 0.035, x * w, 0, z);
      // The rail round each floor.
      m.color(mix(body, [1, 1, 1], 0.12)).box(w * 0.92, h * 0.05, h * 0.05, 0, h * 0.2, w * 0.46);
      for (const x of [-0.46, -0.23, 0, 0.23, 0.46]) m.box(h * 0.04, h * 0.2, h * 0.04, x * w, 0, w * 0.46);
      m.pop();
    }
    m.color(wood).box(w * 0.94, h * 0.06, w * 0.94, 0, y - h * 0.03, 0);
    y += h;
    // Four slopes, the corners turned up.
    const e = w * 0.78, i = w * (f === floors - 1 ? 0.03 : 0.33), H = w * 0.27, N = 6;
    const at = (t: number, u: number): P3 => {
      const x = e + (i - e) * t, lift = (Math.abs(u) ** 3) * (1 - t) ** 2 * w * 0.11;
      return [u * x, y - w * 0.05 + H * (t * 0.62 + t * t * 0.38) + lift, x];
    };
    for (let k = 0; k < 4; k++) {
      m.push().turn(0, 0, 0, (k * Math.PI) / 2);
      for (let j = 0; j < 3; j++)
        for (let q = 0; q < N; q++) {
          const a = -1 + (2 * q) / N, b = -1 + (2 * (q + 1)) / N, t0 = j / 3, t1 = (j + 1) / 3, c = q % 2 ? 0.88 : 1.06;
          m.color(tile).quad(at(t0, a), at(t0, b), at(t1, b), at(t1, a), [c, c, c, c]);
          if (o.snow) {
            const up = (p: P3): P3 => [p[0], p[1] + o.snow! * (1 - 0.0 * p[2]), p[2]];
            m.color(rgb(0xf2f7ff)).quad(up(at(t0, a)), up(at(t0, b)), up(at(t1, b)), up(at(t1, a)), [c * 0.96, c * 0.96, 1, 1]);
            if (!j) m.quad(at(0, a), at(0, b), up(at(0, b)), up(at(0, a)), [0.85, 0.85, 0.9, 0.9]);
          }
        }
      for (let q = 0; q < N; q++) {
        const a = -1 + (2 * q) / N, b = -1 + (2 * (q + 1)) / N, A = at(0, a), B = at(0, b);
        m.color(mix(body, [0, 0, 0], 0.35)).quad([a * w * 0.38, y - w * 0.02, w * 0.38], [b * w * 0.38, y - w * 0.02, w * 0.38], [B[0], B[1] - 0.06, B[2]], [A[0], A[1] - 0.06, A[2]], [0.7, 0.7, 1, 1]);
        m.color(mix(tile, [0, 0, 0], 0.35)).quad([A[0], A[1] - 0.12, A[2]], [B[0], B[1] - 0.12, B[2]], B, A);
      }
      if (f < 3) {
        const c = at(0, 1);
        chochin(m, [c[0] * 0.93, c[1] - w * 0.04, c[2] * 0.93], w * 0.032, rgb(0xffc070), { light: 0, glow: 0.8 });
      }
      m.pop();
    }
    m.lamp([0, y - h * 0.4, w * 0.62], 0.7, w * 1.1, WARM, 0);
    m.lamp([w * 0.62, y - h * 0.4, 0], 0.7, w * 1.1, WARM, 0);
    m.lamp([-w * 0.62, y - h * 0.4, 0], 0.7, w * 1.1, WARM, 0);
    y += H * 0.93;
  }
  // The spire with its nine rings.
  const g = rgb(0xd6a545);
  m.color(g).lathe([[s * 0.07, y - 0.3], [s * 0.05, y + s * 0.06], [s * 0.012, y + s * 0.07], [s * 0.012, y + s * 0.52], [0, y + s * 0.6]], 6);
  for (let i = 0; i < 7; i++) m.lathe([[s * 0.012, y + s * (0.12 + i * 0.047)], [s * (0.05 - i * 0.003), y + s * (0.128 + i * 0.047)], [s * 0.012, y + s * (0.136 + i * 0.047)]], 8);
  return y;
}

// ---- Gates, bridges, boats ----
export function torii(m: Mesher, w: number, h: number, r: number, o: { snow?: number; plaque?: boolean; red?: RGB } = {}) {
  const red = o.red ?? rgb(0xe8401f), black = rgb(0x221a1e);
  for (const s of [1, -1]) {
    const b = (s * w) / 2;
    m.color(red).lathe([[r * 1.06, 0], [r, h * 0.5], [r * 0.92, h * 0.93]], 9, { x: b });
    m.color(black).lathe([[r * 1.22, -1.8], [r * 1.22, h * 0.09], [r * 1.05, h * 0.105]], 9, { x: b });
  }
  const t = r * 0.85;
  m.color(red).box(w + r * 7, t * 1.5, t * 0.9, 0, h * 0.72, 0);
  // The great beam bends up at its ends.
  const L = w + r * 11, N = 8, y = h * 0.92, D = t * 1.5;
  const bend = (u: number) => u ** 4 * r * 1.5;
  for (let i = 0; i < N; i++) {
    const a = -1 + (2 * i) / N, b = -1 + (2 * (i + 1)) / N, x0 = (a * L) / 2, x1 = (b * L) / 2, y0 = y + bend(a), y1 = y + bend(b);
    const lay = (c: RGB, lo: number, hi: number, dd: number) => {
      m.color(c);
      m.quad([x0, y0 + lo, dd], [x1, y1 + lo, dd], [x1, y1 + hi, dd], [x0, y0 + hi, dd]);
      m.quad([x1, y1 + lo, -dd], [x0, y0 + lo, -dd], [x0, y0 + hi, -dd], [x1, y1 + hi, -dd]);
      m.quad([x0, y0 + hi, dd], [x1, y1 + hi, dd], [x1, y1 + hi, -dd], [x0, y0 + hi, -dd]);
      m.quad([x0, y0 + lo, -dd], [x1, y1 + lo, -dd], [x1, y1 + lo, dd], [x0, y0 + lo, dd], [0.7, 0.7, 0.7, 0.7]);
      if (i === 0) m.quad([x0, y0 + lo, -dd], [x0, y0 + lo, dd], [x0, y0 + hi, dd], [x0, y0 + hi, -dd]);
      if (i === N - 1) m.quad([x1, y1 + lo, dd], [x1, y1 + lo, -dd], [x1, y1 + hi, -dd], [x1, y1 + hi, dd]);
    };
    lay(red, 0, t * 1.5, D * 0.62);
    lay(black, t * 1.5, t * 2.3, D * 0.86);
    if (o.snow) lay(rgb(0xf2f7ff), t * 2.3, t * 2.3 + o.snow, D * 0.8);
  }
  if (o.plaque) {
    m.color(black).box(r * 3.1, h * 0.17, t * 0.5, 0, h * 0.755, t * 0.4);
    m.color(rgb(0xe2b45c)).box(r * 2.4, h * 0.135, t * 0.1, 0, h * 0.772, t * 0.66);
  }
}
// The moon bridge: with its own reflection it makes a whole circle.
export function moonBridge(m: Mesher, span: number, h: number, wide: number, c: RGB, o: { snow?: number } = {}) {
  const N = 18, dark = mix(c, [0, 0, 0], 0.35);
  const at = (i: number): [number, number] => {
    const u = i / N;
    return [(-0.5 + u) * span, h * Math.sin(Math.PI * u) ** 0.86];
  };
  const z = wide / 2;
  for (let i = 0; i < N; i++) {
    const [x0, y0] = at(i), [x1, y1] = at(i + 1), t = 0.55;
    m.color(o.snow ? rgb(0xf2f7ff) : rgb(0x8a5a40)).quad([x0, y0, z], [x1, y1, z], [x1, y1, -z], [x0, y0, -z], i % 2 ? [0.9, 0.9, 0.9, 0.9] : [1, 1, 1, 1]);
    m.color(dark).quad([x0, y0 - t, -z], [x1, y1 - t, -z], [x1, y1 - t, z], [x0, y0 - t, z], [0.7, 0.7, 0.7, 0.7]);
    m.color(c).quad([x0, y0 - t, z], [x1, y1 - t, z], [x1, y1, z], [x0, y0, z]).quad([x1, y1 - t, -z], [x0, y0 - t, -z], [x0, y0, -z], [x1, y1, -z]);
    for (const s of [z - 0.08, -z + 0.08]) {
      for (const [lo, hi] of [[1.0, 1.16], [0.5, 0.6]]) {
        m.color(c).quad([x0, y0 + lo, s + 0.06], [x1, y1 + lo, s + 0.06], [x1, y1 + hi, s + 0.06], [x0, y0 + hi, s + 0.06]);
        m.quad([x1, y1 + lo, s - 0.06], [x0, y0 + lo, s - 0.06], [x0, y0 + hi, s - 0.06], [x1, y1 + hi, s - 0.06]);
        m.quad([x0, y0 + hi, s + 0.06], [x1, y1 + hi, s + 0.06], [x1, y1 + hi, s - 0.06], [x0, y0 + hi, s - 0.06]);
      }
      if (i % 2 === 0) {
        m.color(c).box(0.18, 1.42, 0.18, x0, y0 - 0.05, s, { no: "b" });
        m.color(rgb(0xd6a545)).lathe([[0.13, 1.37], [0.15, 1.5], [0.08, 1.62], [0, 1.78]], 6, { x: x0, y: y0, z: s });
      }
    }
  }
  for (const s of [-1, 1])
    for (const zz of [z - 0.3, -z + 0.3]) {
      const x = s * span * 0.33, u = 0.5 + s * 0.33;
      m.color(dark).box(0.42, h * Math.sin(Math.PI * u) ** 0.86 + 2.2, 0.42, x, -2.6, zz, { no: "bt" });
    }
}
export function boat(m: Mesher, L: number, o: { cabin?: boolean; hull?: RGB; snow?: number } = {}) {
  const hull = o.hull ?? rgb(0x5a3a2c), N = 7, B = L * 0.135;
  const at = (i: number): { z: number; w: number; y: number; k: number } => {
    const u = i / N, a = Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.95)) ** 0.55;
    return { z: L / 2 - u * L, w: B * a, y: 0.62 + (2 * u - 1) ** 4 * 0.75, k: -0.32 + (2 * u - 1) ** 6 * 0.5 };
  };
  for (let i = 0; i < N; i++) {
    const a = at(i), b = at(i + 1);
    for (const s of [1, -1]) {
      const q: [P3, P3, P3, P3] = [[a.w * 0.55 * s, a.k, a.z], [b.w * 0.55 * s, b.k, b.z], [b.w * s, b.y, b.z], [a.w * s, a.y, a.z]];
      if (s < 0) q.reverse();
      m.color(hull).quad(...q, [0.7, 0.7, 1, 1]);
      m.color(mix(hull, [1, 1, 1], 0.2)).quad([a.w * s, a.y, a.z], [b.w * s, b.y, b.z], [b.w * s * 0.86, b.y, b.z], [a.w * s * 0.86, a.y, a.z]);
    }
    m.color(mix(hull, [1, 0.9, 0.7], 0.16)).quad([-a.w * 0.86, a.y - 0.24, a.z], [a.w * 0.86, a.y - 0.24, a.z], [b.w * 0.86, b.y - 0.24, b.z], [-b.w * 0.86, b.y - 0.24, b.z]);
  }
  if (o.cabin) {
    const w = B * 1.5, l = L * 0.5, wood = rgb(0x3a2420);
    for (const s of [0, 1, 2, 3]) {
      m.push().turn(0, 0.42, 0, (s * Math.PI) / 2);
      const side = s % 2, ww = side ? l : w, dd = side ? w / 2 : l / 2;
      shoji(m, 0, 0.32, dd, ww, 0.95, side ? 8 : 3, 1, 0.9, wood);
      m.color(wood).quad([-ww / 2, 0, dd], [ww / 2, 0, dd], [ww / 2, 0.32, dd], [-ww / 2, 0.32, dd]);
      m.pop();
    }
    m.push().turn(0, 1.7, 0, Math.PI / 2);
    m.color(rgb(0x6a3a2e));
    gable(m, l, w, 0.42, 0);
    roof(m, l, w, 0.42, 0.3, rgb(0x7a3a30), { steps: 2, rib: 0.8, snow: o.snow });
    m.pop();
    for (const z of [-l / 2 - 0.35, l / 2 + 0.35]) chochin(m, [0, 1.8, z], 0.2, rgb(0xff6a3c), { light: 1, reach: 6 });
    m.lamp([w, 0.9, 0], 0.8, 6, WARM, 0).lamp([-w, 0.9, 0], 0.8, 6, WARM, 0);
  } else {
    m.color(rgb(0x3a2420)).stick([0, 0.3, -L * 0.3], [0, 2.1, -L * 0.33], 0.05, 0.04, 4);
    m.stick([0, 2.05, -L * 0.33], [0, 2.05, -L * 0.33 + 0.45], 0.03, 0.03, 4);
    chochin(m, [0, 2.03, -L * 0.33 + 0.42], 0.22, rgb(0xffcf80), { light: 1.1, reach: 7 });
  }
}
// Lanterns on a line between two poles, w apart.
export function lanternLine(m: Mesher, w: number, h: number, n: number, sag: number, cols: RGB[], o: { r?: number; pole?: boolean } = {}) {
  const wood = rgb(0x2e1f1e);
  if (o.pole !== false)
    for (const s of [1, -1]) {
      m.color(wood).stick([(s * w) / 2, -1.6, 0], [(s * w) / 2, h + 0.4, 0], 0.16, 0.12, 6);
      m.color(rgb(0xd6a545)).lathe([[0.17, h + 0.35], [0.2, h + 0.5], [0, h + 0.75]], 6, { x: (s * w) / 2 });
    }
  const y = (u: number) => h - sag * (1 - (2 * u - 1) ** 2);
  const N = n * 2;
  m.color(wood);
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N;
    m.stick([(-0.5 + a) * w, y(a), 0], [(-0.5 + b) * w, y(b), 0], 0.025, 0.025, 3);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = (-0.5 + u) * w, c = cols[i % cols.length];
    m.color(wood).stick([x, y(u), 0], [x, y(u) - 0.2, 0], 0.02, 0.02, 3);
    chochin(m, [x, y(u) - 0.18, 0], o.r ?? 0.42, c, { light: 0.85, reach: 9 });
  }
}
export function stoneLantern(m: Mesher, s: number, snow = 0) {
  const g = rgb(0x8f8d98);
  m.color(g).lathe([[0.5 * s, -0.8], [0.5 * s, 0.14 * s], [0.2 * s, 0.24 * s], [0.17 * s, 1.0 * s], [0.42 * s, 1.16 * s], [0.42 * s, 1.26 * s]], 6);
  m.color(LIT, 0.9).lathe([[0.24 * s, 1.26 * s], [0.24 * s, 1.66 * s]], 6);
  m.color(g);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0) / 6) * Math.PI * 2;
    m.stick([Math.sin(a) * 0.27 * s, 1.26 * s, Math.cos(a) * 0.27 * s], [Math.sin(a) * 0.27 * s, 1.66 * s, Math.cos(a) * 0.27 * s], 0.045 * s, 0.045 * s, 4);
  }
  m.color(snow ? rgb(0xf2f7ff) : g).lathe([[0.62 * s, 1.62 * s], [0.6 * s, 1.72 * s + snow], [0.2 * s, 2.0 * s + snow], [0.1 * s, 2.1 * s + snow], [0.13 * s, 2.2 * s + snow], [0, 2.36 * s + snow]], 6);
  m.lamp([0, 1.46 * s, 0], 0.8, 5.5 * s, WARM, 1.1 * s);
}

// ---- Trees ----
function limbs(m: Mesher, c: RGB, h: number, r: number, spread: number, n: number): P3[] {
  const R = m.rnd, tips: P3[] = [];
  const lean = (R() - 0.5) * 0.5;
  const a: P3 = [0, -1.2, 0], b: P3 = [lean * h * 0.2, h * 0.3, (R() - 0.5) * h * 0.1], d: P3 = [lean * h * 0.42, h * 0.55, (R() - 0.5) * h * 0.16];
  m.color(c).stick(a, b, r * 1.25, r * 0.85, 6).stick(b, d, r * 0.85, r * 0.6, 6);
  const t0 = R() * 6.3;
  for (let i = 0; i < n; i++) {
    const t = t0 + (i / n) * 6.283 + (R() - 0.5) * 0.7, from = i % 2 ? d : b;
    const l = spread * (0.7 + R() * 0.5);
    const e: P3 = [from[0] + Math.cos(t) * l * 0.55, from[1] + h * (0.13 + R() * 0.1), from[2] + Math.sin(t) * l * 0.55];
    const f: P3 = [from[0] + Math.cos(t + 0.25) * l, from[1] + h * (0.24 + R() * 0.2), from[2] + Math.sin(t + 0.25) * l];
    m.stick(from, e, r * 0.5, r * 0.3, 4).stick(e, f, r * 0.3, r * 0.12, 4);
    tips.push(f);
  }
  tips.push([d[0], d[1] + h * 0.2, d[2]]);
  return tips;
}
// A crown of paper blossom or leaves on bending limbs.
export function crownTree(m: Mesher, h: number, bark: RGB, cols: RGB[], inner: RGB, n = 6, leaves = 90, size = 0.42) {
  m.foot = 0.45;
  const tips = limbs(m, bark, h, h * 0.034, h * 0.36, n);
  m.foot = 0;
  for (const [i, t] of tips.entries()) {
    const r = h * (i === tips.length - 1 ? 0.25 : 0.2 + m.rnd() * 0.05);
    m.sway = 0.12;
    if (leaves > 12) m.color(inner).lump(t[0], t[1], t[2], r * 0.72, r * 0.5, 0.2, 1); // else as good as bare
    m.sway = 0.35;
    m.leaves(t[0], t[1], t[2], r, r * 0.68, leaves, size, cols);
  }
  m.sway = 0;
}
// Boughs in tiers: a cedar, or a fir under snow.
export function cedar(m: Mesher, h: number, r: number, c: RGB, o: { tiers?: number; snow?: number; bark?: RGB; from?: number; sides?: number } = {}) {
  const T = o.tiers ?? 6, from = o.from ?? 0.2, S = o.sides ?? 8;
  m.color(o.bark ?? rgb(0x4a2f28)).lathe([[r * 0.2, -1.4], [r * 0.13, h * from], [r * 0.05, h * 0.9]], 6);
  m.foot = 0;
  const white = rgb(0xf4f8ff);
  for (let i = 0; i < T; i++) {
    const u = i / T, y0 = h * (from + (1 - from) * u * 0.94), H = (h * (1 - from)) / T * 1.75, R = r * (1 - u * 0.82), tw = m.rnd() * 6;
    const at = (k: number, up: number): P3 => {
      const a = (k / S) * Math.PI * 2 + tw, z = k % 2 ? 0.72 : 1.06;
      return [Math.sin(a) * R * z, y0 + up - (k % 2 ? -0.1 : 0.16) * H, Math.cos(a) * R * z];
    };
    for (let k = 0; k < S; k++) {
      const v = 0.72 + 0.34 * u;
      m.sway = 0.1 + 0.2 * u;
      m.color(c).tri(at(k, 0), at(k + 1, 0), [0, y0 + H, 0], [v * 0.8, v * 0.8, v * 1.12]);
      m.color(mix(c, [0, 0, 0], 0.45)).tri(at(k + 1, 0), at(k, 0), [0, y0 + H * 0.24, 0]);
      if (o.snow) {
        const a = at(k, 0), b = at(k + 1, 0), q = 0.36, top: P3 = [0, y0 + H + 0.05, 0];
        const p = (e: P3): P3 => [e[0] * (1 - q) * 1.05, e[1] + (top[1] - e[1]) * q + 0.1, e[2] * (1 - q) * 1.05];
        m.color(white).tri(p(a), p(b), top, [0.9, 0.9, 1.02]);
      }
    }
  }
  m.sway = 0;
}
export function bamboo(m: Mesher, h: number, lean: number, c: RGB, leaf: RGB[]) {
  const N = 6, at = (u: number): P3 => [lean * u * u * h * 0.35, h * u, 0];
  m.foot = 0.3;
  m.sway = 0.0;
  for (let i = 0; i < N; i++) {
    const a = at(i / N), b = at((i + 1) / N), r = 0.13 * (1 - (i / N) * 0.6);
    m.color(c).stick(i ? a : [0, -1.2, 0], b, r, r * 0.92, 5);
    m.color(mix(c, [1, 1, 1], 0.3)).stick([b[0], b[1] - 0.05, b[2]], [b[0], b[1] + 0.05, b[2]], r * 1.1, r * 1.1, 5);
  }
  m.foot = 0;
  m.sway = 0.6;
  for (let i = 3; i <= N; i++) {
    const p = at(i / N);
    m.leaves(p[0], p[1], p[2], h * 0.12, h * 0.08, 16, 0.55, leaf, { hollow: 0.9 });
  }
  m.sway = 0;
}
// Long hanging strips.
export function willow(m: Mesher, h: number, cols: RGB[]) {
  const tips = limbs(m, rgb(0x4a3a30), h, h * 0.036, h * 0.3, 6);
  m.foot = 0;
  for (const t of tips) {
    for (let k = 0; k < 16; k++) {
      const a = m.rnd() * 6.283, r = m.rnd() * h * 0.17, x = t[0] + Math.cos(a) * r, z = t[2] + Math.sin(a) * r;
      const l = Math.min(h * (0.3 + m.rnd() * 0.3), t[1] - 0.5), w = 0.07 + m.rnd() * 0.07, y = t[1] + h * 0.06 * (1 - r / (h * 0.17));
      const cx = Math.cos(a + 1.57) * w, cz = Math.sin(a + 1.57) * w;
      m.color(cols[Math.floor(m.rnd() * cols.length)]);
      let p: P3 = [x, y, z];
      for (let s = 0; s < 4; s++) {
        const o = 0.18 * (s + 1), q: P3 = [x + Math.cos(a) * o * 1.2, y - (l * (s + 1)) / 4, z + Math.sin(a) * o * 1.2];
        const e = s === 3 ? 0.2 : 1;
        m.sway = 0.25 + s * 0.25;
        m.quad([p[0] - cx, p[1], p[2] - cz], [p[0] + cx, p[1], p[2] + cz], [q[0] + cx * e, q[1], q[2] + cz * e], [q[0] - cx * e, q[1], q[2] - cz * e], [1 - s * 0.05, 1 - s * 0.05, 0.95 - s * 0.05, 0.95 - s * 0.05]);
        p = q;
      }
    }
  }
  m.sway = 0;
}
export function rock(m: Mesher, r: number, c: RGB, o: { snow?: boolean; moss?: RGB; tall?: number } = {}) {
  const t = o.tall ?? 0.7;
  m.foot = 0.4;
  m.footH = r;
  m.color(c).lump(0, r * t * 0.45, 0, r, r * t, 0.2, 1);
  if (o.snow || o.moss) m.color(o.snow ? rgb(0xf4f8ff) : o.moss!).lump(0, r * t * 0.62, 0, r * 0.86, r * t * 0.92, 0.12, 1);
}

// A wall of standing rock with a channel worn down its middle, w wide, for water to fall in; its back goes into the hill.
export function crag(m: Mesher, w: number, h: number, back: number, cols: RGB[], leaf: RGB[]) {
  cols = cols.map((c) => mix(c, rgb(0xb08a78), 0.3));
  const R = m.rnd, X = [-w / 2 - 3.6, -w / 2 - 2.1, -w / 2 - 0.7, -w / 2, w / 2, w / 2 + 0.7, w / 2 + 2.1, w / 2 + 3.6], Z = [-1.6, 0.5, 1.15, 0, 0, 1.15, 0.5, -1.6], rows = [0, 0.3, 0.62, 1];
  const top = X.map((_, i) => (i > 2 && i < 5 ? 0 : [0.2, 0.9, 1.3, 0, 0, 1.6, 0.5, -0.4][i] + R() * 0.5));
  const off = X.map((_, i) => rows.map((_, j) => (i > 2 && i < 5 ? 0 : (R() - 0.5) * (j ? 0.7 : 0.3))));
  const at = (i: number, j: number): P3 => [X[i] * (1 - rows[j] * (i < 3 || i > 4 ? 0.12 : 0)), h * rows[j] + (j === 3 ? top[i] : 0), Z[i] * (1 - rows[j] * 0.35) + off[i][j]];
  m.foot = 0.3;
  m.footH = 5;
  m.jitter = 0.09;
  for (let i = 0; i < X.length - 1; i++) {
    const c = i === 3 ? mix(cols[2], [0.1, 0.12, 0.25], 0.45) : cols[(i * 3) % cols.length];
    for (let j = 0; j < 3; j++) {
      const [A, B, C, D] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      m.color(c);
      if ((i + j) % 2) m.tri(A, B, C).tri(A, C, D);
      else m.tri(A, B, D).tri(B, C, D);
    }
    // The top runs back into the hill.
    const [A, B] = [at(i, 3), at(i + 1, 3)];
    if (i === 3) {
      // The stream it comes from, white only where it goes over the edge.
      const n = 5, z = (k: number) => A[2] - (back + 2) * (k / n) ** 1.5, y = (k: number) => h - 0.06 + 0.16 * (k / n);
      for (let k = 0; k < n; k++)
        for (const e of [0, 1, 2]) {
          const x0 = A[0] + ((B[0] - A[0]) * e) / 3, x1 = A[0] + ((B[0] - A[0]) * (e + 1)) / 3;
          m.color(mix(rgb(0xb9c4ea), mix(cols[2], rgb(0x27365e), 0.72), Math.min(1, 0.12 + k * 0.4 + (e === 1 ? 0.1 : 0))), k ? 0.05 : 0.16).quad([x0, y(k), z(k)], [x1, y(k), z(k)], [x1, y(k + 1), z(k + 1)], [x0, y(k + 1), z(k + 1)]);
        }
    }
    else m.color(mix(cols[i % cols.length], rgb(0xb0602e), 0.5)).quad(A, B, [B[0], B[1], -back - 2], [A[0], A[1], -back - 2]);
  }
  for (const i of [0, X.length - 1])
    for (let j = 0; j < 3; j++) {
      const A = at(i, j), D = at(i, j + 1), q: [P3, P3, P3, P3] = [[A[0], A[1], -back - 2], A, D, [D[0], D[1], -back - 2]];
      m.color(cols[(j + 1) % cols.length]);
      if (i) m.quad(q[1], q[0], q[3], q[2]);
      else m.quad(...q);
    }
  // Boulders lean on both sides of it and stand along its top, and bushes hang over them: nowhere does it end in a ruled line.
  for (const s of [1, -1]) {
    for (let i = 0; i < 7; i++) {
      const k = (i + 0.2 + R() * 0.5) / 7, r = (2 - k * 0.6) * (0.75 + R() * 0.45);
      m.color(cols[(i * 2 + (s > 0 ? 1 : 0)) % cols.length]).lump(s * (w / 2 + 0.55 + r * 0.55 + R() * 0.7), h * k, 1 - k * 0.7, r, r * (1.1 + R() * 0.5), 0.22, 1);
    }
    for (let z = -2.4; z > -back; z -= 2.1 + R()) m.color(cols[(1 - Math.round(z)) % cols.length]).lump(s * (w / 2 - 0.1 + R() * 0.5), h + 0.1, z, 0.8 + R() * 0.6, 0.6 + R() * 0.3, 0.24, 1);
    for (let i = 0; i < 4; i++) m.color(cols[(i + 1) % cols.length]).lump(s * (w / 2 + 0.3 + i * 1.5), h + 0.5 + R() * 0.5 + (i === 1 ? 0.7 : 0), -0.6 - i * 0.7, 1.1 + R() * 0.5, 1 + R() * 0.5, 0.22, 1);
    m.leaves(s * (w / 2 + 1.5), h + 1.9, 0.2, 2.1, 1.3, 90, 0.42, leaf, { glow: 0.2 });
    m.leaves(s * (w / 2 + 3.2), h * (0.5 + R() * 0.16), 1.5, 1.5, 1.1, 54, 0.38, leaf, { glow: 0.2 });
  }
  // Three stand in its lip, and the water goes over between them: see FALL_FRAG, which parts there.
  [[-0.26, 0.5], [0.05, 0.62], [0.31, 0.46]].forEach(([x, r], i) => m.color(mix(cols[(i + 1) % cols.length], [0.1, 0.12, 0.25], 0.25)).lump(x * w, h - 0.02, 0.35, r, r * 0.95, 0.2, 1));
  // One in its way: the water breaks on it.
  m.color(cols[2]).lump(w * (R() < 0.5 ? 0.2 : -0.2), h * 0.4, -0.1, 0.95, 0.8, 0.2, 1);
}

// ---- On the water ----
// A little lamp set afloat: a cross of wood, four sheets of paper, a flame.
export function floatLamp(m: Mesher, s: number, c: RGB) {
  const w = rgb(0x4a3226), a = 0.3 * s, h = 0.62 * s;
  m.color(w).box(1.0 * s, 0.07 * s, 0.16 * s, 0, 0.02, 0).box(0.16 * s, 0.07 * s, 1.0 * s, 0, 0.03, 0);
  m.color(c, 0.9);
  const q: [number, number][] = [[-a, a], [a, a], [a, -a], [-a, -a]];
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = q[i], [x1, z1] = q[(i + 1) % 4];
    m.quad([x0, 0.1 * s, z0], [x1, 0.1 * s, z1], [x1 * 1.12, h, z1 * 1.12], [x0 * 1.12, h, z0 * 1.12], [1.05, 1.05, 0.72, 0.72]);
  }
  m.color(w);
  for (const [x, z] of q) m.stick([x * 1.02, 0.08 * s, z * 1.02], [x * 1.15, h + 0.03 * s, z * 1.15], 0.028 * s, 0.028 * s, 4);
  m.lamp([0, 0.36 * s, 0], 0.75, 4.6, mix(WARM, c, 0.4), 1.3 * s);
}
// Small flat pieces lying on the water: petals, or leaves come down.
export function adrift(m: Mesher, n: number, wide: number, long: number, size: number, cols: RGB[]) {
  const R = m.rnd;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()), x = Math.cos(a) * r * wide, z = Math.sin(a) * r * long, t = R() * 6.283, k = size * (0.65 + R() * 0.7), y = 0.045 + R() * 0.04;
    const p = (u: number, v: number, up = 0): P3 => [x + (Math.cos(t) * u - Math.sin(t) * v) * k, y + up * k, z + (Math.sin(t) * u + Math.cos(t) * v) * k];
    m.color(cols[Math.floor(R() * cols.length)]).tri(p(0, -1), p(-0.62, 0.1, 0.12), p(0, 0.8)).tri(p(0, -1), p(0, 0.8), p(0.62, 0.1, 0.16));
  }
}
// Leaves of lotus, and one flower open in the night.
export function lotus(m: Mesher, n: number, flower: boolean) {
  const R = m.rnd, greens = [rgb(0x3f8a62), rgb(0x4f9c68), rgb(0x2f7460), rgb(0x6aae6c)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + R(), d = i ? 0.75 + R() * 0.9 : 0, r = 0.45 + R() * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.05 + i * 0.012, k = 9, t0 = R() * 6.283;
    m.color(greens[i % 4]);
    for (let j = 0; j < k; j++) {
      const u = t0 + 0.2 + (j / k) * 5.9, v = t0 + 0.2 + ((j + 1) / k) * 5.9, e = 0.05 + 0.05 * (j % 2), f = 0.05 + 0.05 * ((j + 1) % 2);
      m.tri([x, y, z], [x + Math.cos(v) * r, y + f, z + Math.sin(v) * r], [x + Math.cos(u) * r, y + e, z + Math.sin(u) * r]);
    }
  }
  if (!flower) return;
  const pink = [rgb(0xffd3e2), rgb(0xff9cc0), rgb(0xffeaf0)];
  for (const [ring, len, up] of [[9, 0.52, 0.2], [7, 0.44, 0.38], [5, 0.3, 0.46]] as const)
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * 6.283 + ring, c = Math.cos(a), s = Math.sin(a), w = len * 0.34, o = 0.05;
      m.color(pink[(i + ring) % 3], 0.16).quad([c * o, 0.14, s * o], [c * len * 0.6 + s * w, 0.14 + up * 0.55, s * len * 0.6 - c * w], [c * len, 0.14 + up, s * len], [c * len * 0.6 - s * w, 0.14 + up * 0.55, s * len * 0.6 + c * w], [0.8, 1, 1.05, 1]);
    }
  m.color(rgb(0xffd86a), 0.7).lathe([[0.09, 0.14], [0.1, 0.26], [0, 0.28]], 6);
}
// Ice, broken, with snow on it.
export function floe(m: Mesher, r: number) {
  const R = m.rnd, n = 7, t0 = R() * 6, k = Array.from({ length: n }, () => r * (0.72 + R() * 0.4)), h = 0.1;
  const p = (i: number, y: number, s = 1): P3 => [Math.cos(t0 + (i / n) * 6.283) * k[i % n] * s, y, Math.sin(t0 + (i / n) * 6.283) * k[i % n] * s];
  for (let i = 0; i < n; i++) {
    m.color(rgb(0x9cc4ec)).quad(p(i + 1, -0.12), p(i, -0.12), p(i, h), p(i + 1, h));
    m.color(rgb(0xf2f8ff)).tri([0, h + 0.09, 0], p(i + 1, h), p(i, h));
  }
}
