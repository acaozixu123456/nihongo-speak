// The painting on each vessel, done with a brush on a sheet that is then wrapped around it: across is once around
// (the front in the middle), down is along the outline. Everything is drawn in the vessel's own units, so that a
// circle stays one on a narrow neck.
import type { VesselKind } from "@/content/kintsugi-roots";
import { rng } from "./shatter";
import type { Shape } from "./shapes";

const W = 1024;
const H = 512;
type Skin = { body: string; deep: string; clay: string; inside: string; rough: number; dark?: boolean; paint: (b: Brush, s: Shape) => void };
type XY = [number, number];

class Brush {
  constructor(public g: CanvasRenderingContext2D, public s: Shape, public r: () => number) {}
  // Draws around the point u, v with 1 = one unit on the vessel, y down.
  on(u: number, v: number, f: (g: CanvasRenderingContext2D) => void, turn = 0, size = 1) {
    const { g, s } = this;
    const sx = W / (2 * Math.PI * Math.max(0.12, s.r(v)));
    const sy = H / s.len;
    for (const wrap of [0, -W, W]) {
      const x = u * W + wrap;
      if (x < -W * 0.4 || x > W * 1.4) continue;
      g.save();
      g.translate(x, v * H);
      g.scale(sx * size, sy * size);
      g.rotate(turn);
      f(g);
      g.restore();
    }
  }
  // A stroke that swells and thins like one made with a wet brush.
  stroke(g: CanvasRenderingContext2D, p: XY[], w0: number, w1 = 0, belly = 1) {
    const n = p.length;
    const L: XY[] = [];
    const R: XY[] = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)];
      const b = p[Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = i / (n - 1);
      const w = ((w0 + (w1 - w0) * t) * (1 + (belly - 1) * Math.sin(Math.PI * t)) * (0.9 + 0.2 * this.r())) / 2;
      const nx = (-(b[1] - a[1]) / l) * w;
      const ny = ((b[0] - a[0]) / l) * w;
      L.push([p[i][0] + nx, p[i][1] + ny]);
      R.push([p[i][0] - nx, p[i][1] - ny]);
    }
    g.beginPath();
    [...L, ...R.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }
  curve(a: XY, b: XY, c: XY, n = 14): XY[] {
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const q = 1 - t;
      return [q * q * a[0] + 2 * q * t * b[0] + t * t * c[0], q * q * a[1] + 2 * q * t * b[1] + t * t * c[1]];
    });
  }
  band(v: number, h: number, color: string, wave = 0) {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) g.lineTo(x, (v + (wave ? wave * Math.sin((x / W) * Math.PI * 2 * 5) * 0.5 + wave * Math.sin((x / W) * Math.PI * 2 * 11 + 2) * 0.3 : 0)) * H);
    for (let x = W; x >= 0; x -= 8) g.lineTo(x, (v + h) * H);
    g.fill();
  }
  // Glaze that ran down before it set.
  drip(v: number, color: string, deep: number, n = 9) {
    const { g, r } = this;
    const lows = Array.from({ length: n }, () => v + deep * (0.25 + r() * r() * 1.3));
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -4);
    const at = (x: number) => {
      const t = ((x / W) * n) % n;
      const i = Math.floor(t);
      const k = t - i;
      const bump = Math.sin(Math.PI * k) ** 1.4;
      return (v + (lows[i % n] - v) * bump) * H;
    };
    for (let x = 0; x <= W; x += 4) g.lineTo(x, at(x));
    g.lineTo(W, -4);
    g.fill();
  }
  sakura(g: CanvasRenderingContext2D, size: number, petal: string, heart: string, open = 1) {
    for (let i = 0; i < 5; i++) {
      g.save();
      g.rotate((i / 5) * Math.PI * 2);
      g.scale(size, size * open);
      g.fillStyle = petal;
      g.beginPath();
      g.moveTo(0, -0.12);
      g.bezierCurveTo(0.5, -0.35, 0.42, -0.95, 0.13, -1);
      g.lineTo(0, -0.84);
      g.lineTo(-0.13, -1);
      g.bezierCurveTo(-0.42, -0.95, -0.5, -0.35, 0, -0.12);
      g.fill();
      g.strokeStyle = heart;
      g.lineWidth = 0.05;
      g.beginPath();
      g.moveTo(0, -0.1);
      g.lineTo(0, -0.42);
      g.stroke();
      g.fillStyle = heart;
      g.beginPath();
      g.arc(0, -0.46, 0.06, 0, 7);
      g.fill();
      g.restore();
    }
  }
  leaf(g: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, w: number) {
    this.stroke(g, this.curve([x, y], [x + Math.cos(a - 0.3) * l * 0.5, y + Math.sin(a - 0.3) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l], 8), w * 0.3, 0, 3.4);
  }
  waves(v0: number, v1: number, size: number, color: string, lw = 0.016) {
    // 青海波: rows of rings, each hiding half of the one behind it.
    const { g, s } = this;
    const round = Math.round((2 * Math.PI * s.r((v0 + v1) / 2)) / (size * 2));
    const step = (size * 0.5) / s.len;
    let row = 0;
    for (let v = v0; v <= v1; v += step, row++)
      for (let i = 0; i < round; i++)
        this.on((i + (row % 2 ? 0.5 : 0)) / round, v + step * 1.5, (g2) => {
          g2.fillStyle = this.under;
          g2.strokeStyle = color;
          g2.lineWidth = lw;
          for (const k of [1, 0.66, 0.33]) {
            g2.beginPath();
            g2.arc(0, 0, size * k, Math.PI, 0);
            if (k === 1) g2.fill();
            g2.stroke();
          }
        });
    void g;
  }
  under = "#fff";
}

export const SKINS: Record<VesselKind, Skin> = {
  // に・で: white porcelain, indigo plum
  vase: {
    body: "#f4f6f4", deep: "#c9d6de", clay: "#e9ddcb", inside: "#e8eef0", rough: 0.1,
    paint(b, s) {
      const ink = "#234a86";
      b.band(0, 0.03, ink);
      b.under = "#f4f6f4";
      b.waves(0.2, 0.31, 0.15, ink);
      b.band(0.185, 0.012, ink);
      b.band(0.35, 0.012, ink);
      b.band(0.362 + 0.01, 0.004, ink);
      b.band(0.8, 0.012, ink);
      b.waves(0.83, 0.9, 0.12, ink);
      for (const [u, turn] of [[0.31, 0], [0.7, 0.1], [0.02, 0.2]] as const)
        b.on(u, 0.62, (g) => {
          g.fillStyle = ink;
          // It grows up from the line under it.
          const main = b.curve([-0.42, 0.18 * s.len + 0.01], [-0.02, 0.22], [0.16, -0.62], 18);
          b.stroke(g, main, 0.11, 0.02);
          b.stroke(g, b.curve([-0.08, 0.1], [-0.4, -0.05], [-0.46, -0.44]), 0.05, 0.008);
          b.stroke(g, b.curve([0.1, -0.12], [0.36, -0.14], [0.5, -0.44]), 0.045, 0.008);
          for (const [x, y, z] of [[-0.46, -0.4, 0.13], [0.5, -0.42, 0.14], [0.12, -0.6, 0.12], [-0.22, 0.12, 0.15], [0.3, -0.12, 0.11], [-0.3, -0.12, 0.09], [0.02, -0.2, 0.1]] as const) {
            g.save();
            g.translate(x, y);
            g.rotate(x * 9);
            b.sakura(g, z, "#5b86c4", "#17356a");
            g.restore();
          }
        }, turn);
      // Petals the wind has taken, over the bare sides.
      for (const [u, v, z, a] of [[0.17, 0.5, 0.11, 0.4], [0.13, 0.66, 0.08, 2.1], [0.2, 0.7, 0.1, 4], [0.86, 0.55, 0.1, 1.2], [0.89, 0.71, 0.08, 3.3], [0.82, 0.43, 0.07, 5], [0.43, 0.74, 0.07, 0.9], [0.57, 0.72, 0.08, 2.8]] as const)
        b.on(u, v, (g) => {
          g.rotate(a);
          g.fillStyle = "#5b86c4";
          g.beginPath();
          g.moveTo(0, z);
          g.bezierCurveTo(z * 1.1, z * 0.3, z * 0.7, -z, z * 0.2, -z);
          g.lineTo(0, -z * 0.72);
          g.lineTo(-z * 0.2, -z);
          g.bezierCurveTo(-z * 0.7, -z, -z * 1.1, z * 0.3, 0, z);
          g.fill();
        });
    },
  },
  // が・を: black raku, ash like snow on the lip
  teabowl: {
    body: "#25201f", deep: "#0c0a0a", clay: "#6d5a4c", inside: "#1c1817", rough: 0.3, dark: true,
    paint(b) {
      b.drip(0.07, "rgba(236,228,212,.92)", 0.16, 11);
      b.drip(0.04, "rgba(190,196,196,.5)", 0.28, 8);
      const { g, r } = b;
      for (let i = 0; i < 420; i++) {
        g.fillStyle = r() > 0.5 ? "rgba(214,120,66,.28)" : "rgba(240,232,214,.32)";
        const v = 0.1 + r() ** 1.6 * 0.7;
        g.beginPath();
        g.ellipse(r() * W, v * H, 0.8 + r() * 2.4, 0.8 + r() * 1.6, 0, 0, 7);
        g.fill();
      }
      for (const u of [0.31, 0.69]) b.on(u, 0.5, (c) => {
        c.fillStyle = "#c0452c";
        b.stroke(c, b.curve([-0.3, 0.1], [0, -0.22], [0.34, 0.04]), 0.14, 0.03);
      });
    },
  },
  // は・が: celadon, two fish going round
  plate: {
    body: "#b5d5c4", deep: "#7fab98", clay: "#d9cbb4", inside: "#a9cbb9", rough: 0.12,
    paint() {},
  },
  // の・な・い: iron red clay, white bamboo
  teapot: {
    body: "#a4482a", deep: "#5f2413", clay: "#8a4a30", inside: "#7c3a22", rough: 0.42,
    paint(b) {
      const { g, r } = b;
      for (let i = 0; i < 700; i++) {
        g.fillStyle = r() > 0.5 ? "rgba(60,18,8,.16)" : "rgba(240,170,110,.14)";
        g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
      }
      for (const [u, k] of [[0.3, 1], [0.7, -1]] as const)
        b.on(u, 0.5, (c) => {
          c.fillStyle = "#f6e9cf";
          b.stroke(c, b.curve([-0.1 * k, 0.6], [0.02 * k, 0], [0.12 * k, -0.62]), 0.05, 0.022);
          for (const [x, y, a, l] of [[0.08, -0.4, 0.5, 0.4], [0.07, -0.42, 1.2, 0.36], [0.06, -0.38, -0.1, 0.34], [0, 0, 2.6, 0.42], [0, 0.02, 2, 0.36], [0.0, -0.02, 3.2, 0.32], [0.02, 0.24, 0.7, 0.36], [0.02, 0.22, 0.2, 0.3]] as const) b.leaf(c, x * k, y, k > 0 ? a : Math.PI - a, l, 0.09);
        });
      b.band(0.2, 0.008, "#f6e9cf");
      b.band(0.215, 0.004, "#f6e9cf");
    },
  },
  // 動詞＋名詞: a wind bell, goldfish in blue water
  bell: {
    body: "#8fb6d6", deep: "#35628f", clay: "#dcd6cc", inside: "#cfe0ec", rough: 0.1,
    paint(b) {
      b.band(0, 0.14, "#2f5f92", 0.03);
      b.under = "rgba(232,243,250,.0)";
      for (let i = 0; i < 4; i++) b.on(i / 4 + 0.06, 0.86 + (i % 2) * 0.02, (g) => {
        g.strokeStyle = "rgba(255,255,255,.85)";
        g.lineWidth = 0.028;
        g.lineCap = "round";
        for (const k of [0, 1, 2]) {
          g.beginPath();
          for (let x = -0.55 + k * 0.1; x < 0.55 - k * 0.12; x += 0.04) g.lineTo(x, k * 0.1 + Math.sin(x * 11) * 0.028);
          g.stroke();
        }
      });
      for (const [u, v, d, c1] of [[0.29, 0.62, 1, "#e2502f"], [0.72, 0.68, -1, "#f1efe8"], [0.02, 0.4, 1, "#e2502f"]] as const)
        b.on(u, v, (g) => {
          g.scale(d, 1);
          g.fillStyle = c1;
          b.stroke(g, b.curve([0.2, 0], [0, -0.06], [-0.18, 0.02]), 0.06, 0.05, 2.8);
          for (const a of [2.5, 3.1, 3.7]) b.leaf(g, -0.14, 0.01, a, 0.3, 0.13);
          b.leaf(g, 0.02, 0.05, 2, 0.16, 0.07);
          g.fillStyle = "#1c1c22";
          g.beginPath();
          g.arc(0.15, -0.015, 0.018, 0, 7);
          g.fill();
        });
    },
  },
  // 词尾变化: a sake bottle, ash glaze running over cream
  bottle: {
    body: "#efe4c9", deep: "#b79d6f", clay: "#c69a6c", inside: "#cbbd9b", rough: 0.22,
    paint(b) {
      b.drip(0.26, "rgba(94,122,84,.88)", 0.22, 10);
      b.drip(0.2, "rgba(56,82,62,.75)", 0.16, 8);
      for (const [u, f] of [[0.31, 1], [0.7, -1]] as const)
        b.on(u, 0.7, (g) => {
          g.fillStyle = "#7c4a24";
          for (const [x, h, k] of [[0, -0.55, 0.1], [0.08, -0.42, 0.26], [-0.08, -0.46, -0.2], [0.14, -0.26, 0.36]] as const) {
            const p = b.curve([x * 0.4 * f, 0.26], [x * f, h * 0.4], [(x + k) * f, h]);
            b.stroke(g, p, 0.026, 0.008);
            for (let i = 0; i < 6; i++) b.leaf(g, (x + k) * f - i * 0.02 * f, h + i * 0.045, f > 0 ? 0.5 : 2.6, 0.12, 0.05);
          }
        });
    },
  },
  // ます・ている: deep indigo, a moon rabbit's night
  jar: {
    body: "#274a80", deep: "#0f2246", clay: "#cbb69a", inside: "#1c3460", rough: 0.12, dark: true,
    paint(b) {
      const { g, r } = b;
      const white = "#eef3f7";
      b.band(0.05, 0.01, white);
      b.band(0.07, 0.004, white);
      for (let i = 0; i < 70; i++) b.on(r(), 0.14 + r() * 0.5, (c) => {
        c.fillStyle = "rgba(255,240,200,.85)";
        c.beginPath();
        c.arc(0, 0, 0.007 + r() * 0.012, 0, 7);
        c.fill();
      });
      b.on(0.655, 0.27, (c) => {
        c.fillStyle = "#f7e7b8";
        c.beginPath();
        c.arc(0, 0, 0.2, 0, 7);
        c.fill();
      });
      for (const [u, k] of [[0.3, 1], [0.72, -1], [0.97, 1]] as const)
        b.on(u, 0.6, (c) => {
          c.scale(k * 0.95, 0.95);
          c.fillStyle = white;
          b.stroke(c, b.curve([-0.2, 0.06], [-0.02, -0.08], [0.16, 0]), 0.14, 0.12, 1.7);
          c.beginPath();
          c.ellipse(0.2, -0.1, 0.085, 0.075, 0, 0, 7);
          c.fill();
          b.leaf(c, 0.17, -0.14, -2.1, 0.24, 0.085);
          b.leaf(c, 0.19, -0.15, -1.75, 0.24, 0.075);
          b.leaf(c, -0.14, 0.1, 2.5, 0.2, 0.09);
          b.leaf(c, 0.12, 0.06, 0.5, 0.2, 0.06);
          c.fillStyle = "#c8432c";
          c.beginPath();
          c.arc(0.23, -0.11, 0.014, 0, 7);
          c.fill();
        });
      b.under = "#1c3a6c";
      b.waves(0.76, 0.86, 0.14, white, 0.013);
      void g;
    },
  },
  // 谁对谁: wisteria hanging down
  urn: {
    body: "#e9e4f1", deep: "#a59bc2", clay: "#dccdbd", inside: "#cfc6e0", rough: 0.12,
    paint(b) {
      const { r } = b;
      b.band(0.0, 0.02, "#7a66ab");
      for (const u of [0.12, 0.22, 0.31, 0.69, 0.78, 0.9, 0.0]) {
        const long = 0.5 + r() * 0.36;
        b.on(u, 0.3, (g) => {
          g.fillStyle = "#5f7d4a";
          b.stroke(g, b.curve([-0.24, -0.14], [-0.04, -0.2], [0, 0]), 0.03, 0.012);
          for (const a of [0.4, 2.7, 1.2]) b.leaf(g, 0, -0.06, a, 0.24, 0.08);
          for (let i = 0; i < 26; i++) {
            const t = i / 26;
            const w = 0.13 * (1 - t) + 0.012;
            g.fillStyle = ["#7f69b6", "#9a86cb", "#b8a8de", "#6a54a3"][i % 4];
            g.beginPath();
            g.ellipse((r() - 0.5) * 2 * w, t * long, 0.045 * (1 - t * 0.5), 0.036 * (1 - t * 0.5), r() * 3, 0, 7);
            g.fill();
          }
        });
      }
      b.band(0.82, 0.01, "#7a66ab");
    },
  },
  // 语气: a hagi cup, petals on milk
  cup: {
    body: "#efc9bb", deep: "#bf8372", clay: "#d8a78d", inside: "#f3ddd2", rough: 0.2,
    paint(b) {
      const { r } = b;
      b.drip(0.3, "rgba(255,248,240,.82)", 0.12, 12);
      for (const [u, v, z, t] of [[0.29, 0.52, 0.22, 0.3], [0.72, 0.58, 0.24, 1], [0.1, 0.6, 0.15, 2], [0.66, 0.2, 0.13, 0], [0.96, 0.36, 0.17, 1.4], [0.36, 0.16, 0.11, 0.8]] as const) b.on(u, v, (g) => b.sakura(g, z, "#e2718a", "#a8324f"), t);
      for (let i = 0; i < 16; i++) b.on(r(), 0.2 + r() * 0.5, (g) => {
        g.fillStyle = "#e58a9d";
        g.beginPath();
        g.ellipse(0, 0, 0.045, 0.026, 0, 0, 7);
        g.fill();
      }, r() * 6);
    },
  },
  // 直译词: a lidded box, tortoise shell lattice
  chest: {
    body: "#d9b64f", deep: "#8f6d1c", clay: "#b98d4f", inside: "#a8862f", rough: 0.24,
    paint(b, s) {
      const ink = "#6a4312";
      const size = 0.17;
      const vh = (size * 1.5) / s.len;
      let row = 0;
      for (let v = 0.34; v < 0.86; v += vh, row++)
        for (let i = 0; i < 16; i++) b.on((i + (row % 2 ? 0.5 : 0)) / 16, v, (g) => {
          g.strokeStyle = ink;
          g.lineWidth = 0.02;
          for (const k of [1, 0.55]) {
            g.beginPath();
            for (let a = 0; a <= 6; a++) g.lineTo(Math.sin((a / 6) * Math.PI * 2) * size * k, Math.cos((a / 6) * Math.PI * 2) * size * k);
            g.stroke();
          }
        });
      b.band(0.255, 0.02, "#a8321f");
      b.band(0.28, 0.006, ink);
      b.on(0.5, 0.05, (g) => {
        g.fillStyle = "#a8321f";
        g.beginPath();
        g.arc(0, 0, 0.3, 0, 7);
        g.fill();
      });
    },
  },
  // 读音: plain white, a rabbit's grass
  bowl: {
    body: "#f3f1ea", deep: "#c2c4bb", clay: "#e3d3bb", inside: "#eef0ea", rough: 0.14,
    paint(b) {
      b.band(0.005, 0.016, "#8a4b2c");
      for (const [u, f] of [[0.29, 1], [0.71, -1], [0.0, 1]] as const)
        b.on(u, 0.46, (g) => {
          g.fillStyle = "#5d8a5c";
          for (const [k, h] of [[0.5, -0.6], [0.2, -0.75], [-0.2, -0.62], [-0.5, -0.4], [0.75, -0.36]] as const) b.stroke(g, b.curve([0, 0.2], [k * 0.1 * f, h * 0.5], [k * f, h]), 0.045, 0.004, 1.2);
          for (const [x, y, z] of [[0.42, -0.5, 0.09], [-0.16, -0.55, 0.08], [0.16, -0.7, 0.07]] as const) {
            g.save();
            g.translate(x * f, y);
            b.sakura(g, z, "#4f6fae", "#f0c84a");
            g.restore();
          }
        });
    },
  },
};

// The sheet for one vessel. A plate is painted as it is seen, not around.
export function paintSkin(s: Shape): { sheet: HTMLCanvasElement; skin: Skin } {
  const skin = SKINS[s.kind];
  const sheet = document.createElement("canvas");
  sheet.width = s.disc ? H * 2 : W;
  sheet.height = s.disc ? H * 2 : H;
  const g = sheet.getContext("2d")!;
  const r = rng(s.kind.length * 97 + s.kind.charCodeAt(0));
  g.fillStyle = skin.body;
  g.fillRect(0, 0, sheet.width, sheet.height);
  const b = new Brush(g, s, r);
  if (s.disc) plate(b, sheet.width);
  else {
    // Thicker where it gathers: darker to the foot, and cloudy.
    const low = g.createLinearGradient(0, 0, 0, H);
    low.addColorStop(0, "rgba(255,255,255,.12)");
    low.addColorStop(0.45, "rgba(255,255,255,0)");
    low.addColorStop(1, skin.deep);
    g.globalAlpha = 0.6;
    g.fillStyle = low;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.07;
    for (let i = 0; i < 60; i++) {
      const x = r() * W;
      const y = r() * H;
      const z = 40 + r() * 120;
      const c = g.createRadialGradient(x, y, 0, x, y, z);
      c.addColorStop(0, i % 2 ? "#fff" : skin.deep);
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(x - z, y - z, z * 2, z * 2);
    }
    g.globalAlpha = 1;
    skin.paint(b, s);
  }
  crackle(g, sheet.width, sheet.height, r, skin.dark ? "rgba(255,255,255,.07)" : "rgba(70,50,30,.10)");
  return { sheet, skin };
}

// 貫入: the net of hairlines in an old glaze.
function crackle(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = 0.9;
  for (let i = 0; i < 90; i++) {
    let x = r() * w;
    let y = r() * h;
    let a = r() * 6.28;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      a += (r() - 0.5) * 1.3;
      x += Math.cos(a) * 16;
      y += Math.sin(a) * 16;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

function plate(b: Brush, w: number) {
  const { g } = b;
  const c = w / 2;
  const deep = g.createRadialGradient(c, c, w * 0.12, c, c, w * 0.5);
  deep.addColorStop(0, "#c8e2d3");
  deep.addColorStop(0.62, "#a6cab8");
  deep.addColorStop(0.72, "#7fae99");
  deep.addColorStop(0.8, "#b7d8c8");
  deep.addColorStop(1, "#8fbaa7");
  g.fillStyle = deep;
  g.fillRect(0, 0, w, w);
  g.save();
  g.translate(c, c);
  g.scale(w / 2, w / 2);
  g.strokeStyle = "rgba(46,96,80,.6)";
  for (const [k, l] of [[0.95, 0.012], [0.74, 0.008], [0.71, 0.004]]) {
    g.lineWidth = l;
    g.beginPath();
    g.arc(0, 0, k, 0, 7);
    g.stroke();
  }
  // Petals cut into the rim.
  for (let i = 0; i < 24; i++) {
    g.save();
    g.rotate((i / 24) * Math.PI * 2);
    g.lineWidth = 0.007;
    g.beginPath();
    g.moveTo(-0.085, -0.76);
    g.quadraticCurveTo(-0.1, -0.92, 0, -0.935);
    g.quadraticCurveTo(0.1, -0.92, 0.085, -0.76);
    g.stroke();
    g.restore();
  }
  for (const a of [0.15, Math.PI + 0.15]) {
    g.save();
    g.rotate(a);
    g.translate(0, 0.52);
    g.fillStyle = a > 1 ? "#d5583a" : "#3f7d70";
    b.stroke(g, b.curve([0.3, 0.02], [0, 0.09], [-0.26, -0.02]), 0.08, 0.05, 2.3);
    b.leaf(g, -0.22, -0.01, 2.75, 0.24, 0.12);
    b.leaf(g, -0.22, -0.01, 3.7, 0.24, 0.12);
    b.leaf(g, 0.06, -0.03, -2.2, 0.17, 0.07);
    b.leaf(g, 0.02, 0.1, 2, 0.17, 0.07);
    g.fillStyle = "#fbf6e6";
    g.beginPath();
    g.arc(0.23, 0.015, 0.026, 0, 7);
    g.fill();
    g.fillStyle = "#1d1d20";
    g.beginPath();
    g.arc(0.235, 0.015, 0.014, 0, 7);
    g.fill();
    g.restore();
  }
  g.restore();
}
