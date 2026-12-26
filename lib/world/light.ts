// The five seasons of one night, and the first morning: what colour the light is in each.
import { rgb, type P3 } from "./kit";
import { PAL_N } from "./glsl";

type C = number | [number, number]; // a colour, or a colour and how strong
export type Light = {
  zen: C; stars: number; mid: C; milky: number; low: C; clouds: number; glow: C; tight: number;
  sun: P3; r: number; disc: C; moon: boolean | number; cLit: C; cOp: number; cDrk: C; cSize: number;
  sky: C; haze: number; gnd: C; key: C; rim: number; deep: C; mirror: number; lamp: C;
  exp: number; sat: number; bloom: number; hazeH: number; glowK: number; halo: number; wave: number; river?: number;
};
export type Season = "haru" | "natsu" | "aki" | "fuyu" | "ten" | "asa" | "yoi" | "tsuki" | "ake" | "shiro" | "shima" | "hanabi" | "hiru" | "yuu";

// Angle round (0 = straight ahead, right is plus) and up, in degrees.
const dir = (az: number, el: number): P3 => {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
};

export const LIGHTS: Record<Season, Light> = {
  // Spring, just after sunset: rose and violet, the first lamps.
  haru: {
    zen: [0x1c2c78, 0.8], stars: 0.3, mid: [0x6e62bc, 0.72], milky: 0, low: [0xffa386, 0.86], clouds: 0.58, glow: [0xff7a48, 0.42], tight: 9,
    sun: dir(-9, 17), r: 0.12, disc: [0xffc79c, 1.05], moon: 0.6, cLit: [0xffa08c, 1.0], cOp: 0.92, cDrk: [0x5b4c9e, 0.6], cSize: 1.0,
    sky: [0x8088dc, 0.5], haze: 0.0034, gnd: [0x6e4660, 0.26], key: [0xff9a78, 0.56], rim: 0.9, deep: [0x141d4a, 0.55], mirror: 0.34, lamp: [0xffa04a, 1.2],
    exp: 1.0, sat: 1.1, bloom: 0.46, hazeH: 0.024, glowK: 3.2, halo: 0.8, wave: 1.0,
  },
  // Summer, night in the cedars: deep green blue, vermilion, fireflies.
  natsu: {
    zen: [0x071a35, 0.9], stars: 0.9, mid: [0x0f3f5c, 0.9], milky: 0.55, low: [0x2f8f8d, 0.62], clouds: 0.4, glow: [0x5ad2c0, 0.32], tight: 7,
    sun: dir(9, 21), r: 0.036, disc: [0xf3ffe9, 2.0], moon: true, cLit: [0x5fb7b4, 0.55], cOp: 0.7, cDrk: [0x0c2c42, 0.7], cSize: 1.1,
    sky: [0x3f8fa8, 0.36], haze: 0.0068, gnd: [0x10363a, 0.24], key: [0x9fe8dc, 0.42], rim: 1.0, deep: [0x04161f, 0.6], mirror: 0.3, lamp: [0xffa347, 1.3],
    exp: 1.08, sat: 1.1, bloom: 0.72, hazeH: 0.03, glowK: 4.2, halo: 1.15, wave: 0.8,
  },
  // Autumn under the harvest moon: indigo air, gold light, red leaves.
  aki: {
    zen: [0x10143f, 0.9], stars: 0.55, mid: [0x3a2f6e, 0.85], milky: 0.2, low: [0xd98a5a, 0.60], clouds: 0.5, glow: [0xffa04e, 0.30], tight: 16,
    sun: dir(-6, 15), r: 0.098, disc: [0xffd08c, 1.2], moon: true, cLit: [0xf0a56c, 0.75], cOp: 0.85, cDrk: [0x2c2458, 0.7], cSize: 0.9,
    sky: [0x6f6cc0, 0.42], haze: 0.0042, gnd: [0x5a3326, 0.36], key: [0xffc27a, 0.78], rim: 1.0, deep: [0x0d1030, 0.6], mirror: 0.3, lamp: [0xff8c3a, 1.25],
    exp: 1.0, sat: 1.12, bloom: 0.5, hazeH: 0.022, glowK: 3.8, halo: 1.05, wave: 1.1,
  },
  // Winter before dawn: ice blue, every window warm.
  fuyu: {
    zen: [0x0b1c4a, 0.95], stars: 0.75, mid: [0x2f62a8, 0.85], milky: 0.25, low: [0x9cc8ee, 0.62], clouds: 0.42, glow: [0xbfe4ff, 0.20], tight: 16,
    sun: dir(11, 24), r: 0.043, disc: [0xf4fbff, 1.9], moon: true, cLit: [0xbcdcf6, 0.8], cOp: 0.75, cDrk: [0x274c86, 0.8], cSize: 1.0,
    sky: [0x7fb0ea, 0.66], haze: 0.0046, gnd: [0x6f8fc0, 0.42], key: [0xd8ecff, 0.62], rim: 1.0, deep: [0x0a1f44, 0.6], mirror: 0.32, lamp: [0xffa24a, 1.35],
    exp: 1.0, sat: 1.1, bloom: 0.5, hazeH: 0.02, glowK: 4.2, halo: 1.1, wave: 0.55,
  },
  // Above the clouds: nothing but stars.
  ten: {
    zen: [0x040822, 0.95], stars: 1.5, mid: [0x141a55, 0.9], milky: 1.5, low: [0x5e58c4, 0.5], clouds: 0, glow: [0x8f8cff, 0.2], tight: 14,
    sun: dir(-14, 27), r: 0.052, disc: [0xf6f4ff, 1.35], moon: true, cLit: [0x8f98f0, 0.7], cOp: 0.5, cDrk: [0x20205e, 0.7], cSize: 1.0,
    sky: [0x5c66d8, 0.34], haze: 0.0024, gnd: [0x3a3c8c, 0.36], key: [0xd5d8ff, 0.62], rim: 1.2, deep: [0x05061f, 0.6], mirror: 0.3, lamp: [0xffb45a, 1.2],
    exp: 1.1, sat: 1.14, bloom: 0.78, hazeH: 0.012, glowK: 2.7, halo: 0.8, wave: 0.4, river: 1,
  },
  // Above the clouds as well, on the night when the moon is nearest: it stands on the clouds, larger than anything else.
  tsuki: {
    zen: [0x050a2c, 0.95], stars: 1.1, mid: [0x1a2470, 0.9], milky: 0.9, low: [0x6c68d0, 0.52], clouds: 0, glow: [0xb4a8ff, 0.24], tight: 13,
    sun: dir(-2, 10.6), r: 0.235, disc: [0xffe6c2, 1.22], moon: 0.74, cLit: [0x8f98f0, 0.7], cOp: 0.5, cDrk: [0x20205e, 0.7], cSize: 1.0,
    sky: [0x6a70e0, 0.38], haze: 0.0026, gnd: [0x3a3c8c, 0.36], key: [0xf0e4ff, 0.74], rim: 1.3, deep: [0x05061f, 0.6], mirror: 0.5, lamp: [0xffb45a, 1.2],
    exp: 1.04, sat: 1.12, bloom: 0.6, hazeH: 0.014, glowK: 2.7, halo: 0.9, wave: 0.9, river: 1,
  },
  // A clear night for fireworks: the moon stands low beside Fuji, and all above it is dark.
  hanabi: {
    zen: [0x03061c, 0.95], stars: 1.0, mid: [0x10174e, 0.9], milky: 0.6, low: [0x5a4fb4, 0.5], clouds: 0, glow: [0xd2a4e0, 0.24], tight: 14,
    sun: dir(-7.5, 9), r: 0.085, disc: [0xffe9c6, 1.5], moon: 0.6, cLit: [0x8f98f0, 0.7], cOp: 0.5, cDrk: [0x20205e, 0.7], cSize: 1.0,
    sky: [0x5c62d8, 0.36], haze: 0.0026, gnd: [0x34347c, 0.34], key: [0xe6dcff, 0.6], rim: 1.2, deep: [0x04051a, 0.6], mirror: 0.5, lamp: [0xffb45a, 1.3],
    exp: 1.04, sat: 1.16, bloom: 0.62, hazeH: 0.014, glowK: 2.7, halo: 0.9, wave: 0.9, river: 1,
  },
  // The first sunrise.
  asa: {
    zen: [0x3a68c8, 0.8], stars: 0.1, mid: [0xe88fae, 0.62], milky: 0, low: [0xffb878, 0.86], clouds: 0.5, glow: [0xff8a3c, 0.55], tight: 12,
    sun: dir(-7, 6.5), r: 0.03, disc: [0xfff0c8, 6], moon: false, cLit: [0xffc090, 1.05], cOp: 0.9, cDrk: [0xa866a0, 0.6], cSize: 1.0,
    sky: [0x9a96e0, 0.5], haze: 0.0022, gnd: [0xc87890, 0.3], key: [0xffb070, 1.05], rim: 1.1, deep: [0x4a4a86, 0.6], mirror: 0.32, lamp: [0xffb060, 0.6],
    exp: 0.96, sat: 1.12, bloom: 0.42, hazeH: 0.014, glowK: 2.4, halo: 0.6, wave: 0.8, river: 0.5,
  },
  // The same sunrise over the sea of islands: seen from above, so there is more light on what stands with its back to it.
  shima: {
    zen: [0x4a78d4, 0.85], stars: 0, mid: [0xf0a0b8, 0.7], milky: 0, low: [0xffc79a, 0.86], clouds: 0.5, glow: [0xff9450, 0.42], tight: 13,
    sun: dir(-9, 8.5), r: 0.03, disc: [0xfff0c8, 6], moon: false, cLit: [0xffd0ac, 1.05], cOp: 0.9, cDrk: [0xb078b0, 0.62], cSize: 1.0,
    sky: [0xe0d0f4, 0.92], haze: 0.0021, gnd: [0xf0b8a8, 0.62], key: [0xffc088, 1.1], rim: 1.1, deep: [0x3a5a9c, 0.62], mirror: 0.32, lamp: [0xffb060, 0.7],
    exp: 0.94, sat: 1.1, bloom: 0.36, hazeH: 0.012, glowK: 2.0, halo: 0.5, wave: 0.6,
  },
  // Before the sun is up, looking away from it: the moon goes down, large and pale, into rose and blue.
  ake: {
    zen: [0x2a3c90, 0.85], stars: 0.35, mid: [0x9f84cc, 0.72], milky: 0, low: [0xffb4a4, 0.8], clouds: 0.2, glow: [0xffb8a4, 0.24], tight: 13,
    sun: dir(2, 9.6), r: 0.19, disc: [0xffe6c8, 0.98], moon: 0.8, cLit: [0xffb49c, 0.95], cOp: 0.8, cDrk: [0x6c5aa6, 0.6], cSize: 1.0,
    sky: [0x8c90e4, 0.46], haze: 0.0026, gnd: [0x7a5a88, 0.3], key: [0xffd8cc, 0.7], rim: 1.1, deep: [0x1c2458, 0.6], mirror: 0.4, lamp: [0xffa850, 1.0],
    exp: 1.0, sat: 1.12, bloom: 0.48, hazeH: 0.016, glowK: 2.4, halo: 0.75, wave: 0.8,
  },
  // And after the night: a white morning, the sun small and pale behind the mist.
  shiro: {
    zen: [0x6cb0ec, 0.95], stars: 0, mid: [0xf4d0c4, 0.9], milky: 0, low: [0xffe6c4, 1.0], clouds: 0.4, glow: [0xffcf98, 0.34], tight: 9,
    sun: dir(-6, 15), r: 0.045, disc: [0xfff4dc, 1.7], moon: false, cLit: [0xfff0e0, 0.95], cOp: 0.8, cDrk: [0xa8b4d0, 0.7], cSize: 1.0,
    sky: [0xb0ccf0, 0.66], haze: 0.0042, gnd: [0xc8a89c, 0.38], key: [0xffdcb0, 1.0], rim: 0.9, deep: [0x3f86a4, 0.62], mirror: 0.36, lamp: [0xffb060, 0.5],
    exp: 1.06, sat: 1.16, bloom: 0.34, hazeH: 0.02, glowK: 2.0, halo: 0.45, wave: 0.7,
  },
  // Noon: the sun high behind one's back, so that everything has its own colours, under white clouds.
  hiru: {
    zen: [0x1c5cc4, 0.95], stars: 0, mid: [0x5aa8ec, 0.92], milky: 0, low: [0xb4dcf4, 1.0], clouds: 0.5, glow: [0xffffff, 0.06], tight: 9,
    sun: dir(-128, 46), r: 0.03, disc: [0xfff8e4, 4], moon: false, cLit: [0xffffff, 1.12], cOp: 0.95, cDrk: [0x9cbce4, 0.86], cSize: 1.05,
    sky: [0xbcd8ff, 0.74], haze: 0.0015, gnd: [0xa8c4b0, 0.42], key: [0xfff0d4, 1.02], rim: 0.6, deep: [0x0f78a4, 0.72], mirror: 0.36, lamp: [0xffc070, 0.4],
    exp: 0.98, sat: 1.12, bloom: 0.26, hazeH: 0.012, glowK: 1.6, halo: 0.3, wave: 0.7,
  },
  // Late in the afternoon: the sky still blue above, and a low gold sun that runs along every edge.
  yuu: {
    zen: [0x3c6cc0, 0.88], stars: 0, mid: [0xa8b4dc, 0.82], milky: 0, low: [0xffcf8a, 0.98], clouds: 0.62, glow: [0xffb054, 0.5], tight: 12,
    sun: dir(-11, 11), r: 0.036, disc: [0xfff4d0, 5], moon: false, cLit: [0xffdca8, 1.12], cOp: 0.94, cDrk: [0x9a90c0, 0.7], cSize: 1.05,
    sky: [0xa8bce8, 0.6], haze: 0.0017, gnd: [0xc8a080, 0.34], key: [0xffc67c, 1.1], rim: 1.0, deep: [0x1c5a98, 0.66], mirror: 0.36, lamp: [0xffb050, 0.8],
    exp: 0.98, sat: 1.14, bloom: 0.3, hazeH: 0.014, glowK: 1.8, halo: 0.36, wave: 0.7,
  },
  // The blue hour, for the first page.
  yoi: {
    zen: [0x0b1a4e, 0.95], stars: 0.85, mid: [0x2a3f96, 0.85], milky: 0.3, low: [0xe08fb0, 0.6], clouds: 0.5, glow: [0xffa27a, 0.34], tight: 8,
    sun: dir(-15, 19), r: 0.038, disc: [0xfff3dc, 1.8], moon: true, cLit: [0xb78cc4, 0.72], cOp: 0.88, cDrk: [0x28327c, 0.7], cSize: 1.0,
    sky: [0x6478dc, 0.46], haze: 0.0034, gnd: [0x3c3468, 0.3], key: [0xffc8bc, 0.36], rim: 1.0, deep: [0x0c1440, 0.6], mirror: 0.34, lamp: [0xffa04a, 1.35],
    exp: 1.0, sat: 1.14, bloom: 0.5, hazeH: 0.015, glowK: 2.4, halo: 0.9, wave: 0.8,
  },
};

// The same hour on a night without a moon: only the glow is left where it was.
const bare = new Map<Season, Light>();
export function moonless(s: Season): Light {
  if (!bare.has(s)) bare.set(s, { ...LIGHTS[s], r: 0.0001 });
  return bare.get(s)!;
}
// The same, with sun or moon standing so far round to the right of where it was.
export const turnedTo = (l: Light, a: number): Light => ({ ...l, sun: [l.sun[0] * Math.cos(a) - l.sun[2] * Math.sin(a), l.sun[1], l.sun[2] * Math.cos(a) + l.sun[0] * Math.sin(a)] });

const lin = (c: C): [number, number, number] => {
  const [hex, k] = typeof c === "number" ? [c, 1] : c;
  return rgb(hex).map((x) => x ** 2.2 * k) as [number, number, number];
};
export function pack(l: Light, to: Float32Array, at: number) {
  const len = Math.hypot(...l.sun);
  const rows: number[][] = [
    [...lin(l.zen), l.stars], [...lin(l.mid), l.milky], [...lin(l.low), l.clouds], [...lin(l.glow), l.tight],
    [l.sun[0] / len, l.sun[1] / len, l.sun[2] / len, l.r], [...lin(l.disc), +l.moon], [...lin(l.cLit), l.cOp], [...lin(l.cDrk), l.cSize],
    [...lin(l.sky), l.haze], [...lin(l.gnd), l.river ?? 0], [...lin(l.key), l.rim], [...lin(l.deep), l.mirror], [...lin(l.lamp), 0],
    [l.exp, l.sat, l.bloom, 0], [l.hazeH, l.glowK, l.halo, l.wave],
  ];
  rows.forEach((r, i) => to.set(r, (at * PAL_N + i) * 4));
}
export function blend(a: Light, b: Light, k: number): Light {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const rows = (l: Light) => {
    const r = new Float32Array(PAL_N * 4), was = (l as Light & { packed?: Float32Array }).packed;
    if (was) r.set(was);
    else pack(l, r, 0);
    return r;
  };
  // A large pale moon and a small fierce sun never meet halfway: the one shrinks before the other shines.
  const first = Math.min(1, k * 2), then = Math.max(0, k * 2 - 1), less = b.r < a.r;
  const A = rows(a), B = rows(b), packed = A.map((x, i) => x + (B[i] - x) * (i === 4 * 4 + 3 ? (less ? first : then) : i >= 5 * 4 && i < 6 * 4 ? (less ? then : first) : k));
  // Sun and moon stay in the sky on their way from one place to the other.
  const at = 4 * 4, [x, y, z] = packed.slice(at, at + 3), n = Math.max(1e-3, Math.hypot(x, y, z)), sun: P3 = [x / n, y / n, z / n];
  packed.set(sun, at);
  return { ...a, sun, packed } as Light;
}
