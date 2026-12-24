// The town on the far bank, painted once onto a canvas in the flat colours of a print: tiled roofs, paper
// windows, a pagoda, pines, a stone bank. The light on it (dusk, night, a firework) is the shader's work.
// Windows are only listed here; they are lit one by one as verbs are learned.
import { rng } from "./gl";

export type Light = { x: number; y: number; w: number; h: number; k: number }; // 0..1 across the picture, k: 0 window 1 lantern
export type Town = { canvas: HTMLCanvasElement; lights: Light[]; aspect: number; bank: number };
type C = CanvasRenderingContext2D;

const W = 2048;
const H = 560;
const BASE = 520; // the water line
const BANK = 34; // height of the stone bank

const INK = "#1d2740";

export function paintTown(snow: number, seed = 7): Town {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const r = rng(seed);
  const lights: Light[] = [];
  const at = (x: number, y: number, w: number, h: number, k = 0) => lights.push({ x: x / W, y: 1 - (y + h / 2) / H, w: w / W, h: h / H, k });

  // The hill behind, with its trees.
  hill(c, r, 0, W, 330, 95, "#5d7282", snow);
  pagoda(c, 1585, 352, 1.12, snow, at);
  hill(c, r, 1300, 1980, 372, 40, "#52677a", snow, 0.6);
  torii(c, 330, 398, snow);

  // Back row, a little paler, then the front row on the bank.
  let x = -40;
  while (x < W) {
    const w = 96 + r() * 90;
    house(c, r, x, BASE - BANK - 34, w, 74 + r() * 46, r() < 0.55 ? 2 : 1, true, snow, at);
    x += w * (0.72 + r() * 0.32);
  }
  haze(c, BASE - BANK - 150, 150);
  x = -70;
  while (x < W) {
    const w = 118 + r() * 104;
    const gap = r() < 0.22;
    house(c, r, x, BASE - BANK, w, 78 + r() * 34, r() < 0.62 ? 2 : 1, false, snow, at);
    x += w + (gap ? 34 : 4);
    if (gap) (r() < 0.5 ? willow : pine)(c, r, x - 18, BASE - BANK, 118 + r() * 40, snow);
  }
  pine(c, r, 712, BASE - BANK, 190, snow);
  pine(c, r, 1838, BASE - BANK, 170, snow);
  bank(c, r, snow);
  // A string of festival lanterns along the bank.
  for (let i = 0; i < 46; i++) {
    const lx = 14 + i * 44.6;
    const ly = BASE - BANK - 30 + Math.sin((i % 4) * (Math.PI / 4)) * 9;
    c.strokeStyle = "rgba(29,39,64,.8)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(lx + 44.6, BASE - BANK - 30 + Math.sin(((i + 1) % 4) * (Math.PI / 4)) * 9);
    c.stroke();
    if (i % 4 === 0) {
      c.fillStyle = INK;
      c.fillRect(lx - 1.5, ly - 6, 3, 38);
    }
    c.fillStyle = i % 2 ? "#e9e2d2" : "#c4452f";
    c.beginPath();
    c.ellipse(lx, ly + 9, 6.4, 8, 0, 0, 7);
    c.fill();
    at(lx - 7, ly, 14, 18, 1);
  }
  return { canvas, lights, aspect: W / H, bank: (H - BASE) / H };
}

function haze(c: C, y: number, h: number) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(150,170,195,0)");
  g.addColorStop(1, "rgba(150,170,195,.42)");
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = g;
  c.fillRect(0, y, W, h);
  c.globalCompositeOperation = "source-over";
}

function hill(c: C, r: () => number, x0: number, x1: number, y: number, amp: number, col: string, snow: number, edge = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x0, BASE);
  const top = (x: number) => {
    const t = (x - x0) / (x1 - x0);
    const e = edge ? Math.min(1, Math.min(t, 1 - t) / 0.35) : 1;
    return y + 60 * (1 - e) - amp * e * (0.5 + 0.5 * Math.sin(x / 210 + 1.3) * Math.sin(x / 97 + 0.4));
  };
  for (let x = x0; x <= x1; x += 6) c.lineTo(x, top(x) - Math.abs(Math.sin(x * 1.7) * 5) - r() * 3);
  c.lineTo(x1, BASE);
  c.fill();
  // Trees as rows of small rounded tops, each row a tone darker.
  for (let row = 0; row < 4; row++) {
    for (let x = x0 + r() * 20; x < x1; x += 11 + r() * 10) {
      const yy = top(x) + 6 + row * 17 + r() * 8;
      const s = 9 + r() * 7;
      c.fillStyle = shade(col, 0.96 - row * 0.09 - r() * 0.05);
      c.beginPath();
      c.moveTo(x - s, yy + s * 1.2);
      c.quadraticCurveTo(x - s * 0.7, yy - s * 0.5, x, yy - s * 1.3);
      c.quadraticCurveTo(x + s * 0.7, yy - s * 0.5, x + s, yy + s * 1.2);
      c.fill();
      if (snow && r() < 0.75) {
        c.fillStyle = `rgba(236,242,250,${0.85 * snow})`;
        c.beginPath();
        c.moveTo(x - s * 0.62, yy - s * 0.1);
        c.quadraticCurveTo(x, yy - s * 1.75, x + s * 0.62, yy - s * 0.1);
        c.quadraticCurveTo(x, yy - s * 0.55, x - s * 0.62, yy - s * 0.1);
        c.fill();
      }
    }
  }
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const WALLS = ["#c9b797", "#bda988", "#a98f70", "#8d745c", "#d6cab0", "#7d6a5b"];
const ROOFS = ["#51617a", "#475670", "#5a6679", "#3f4d66"];

function house(c: C, r: () => number, x: number, base: number, w: number, h: number, floors: number, far: boolean, snow: number, at: (x: number, y: number, w: number, h: number, k?: number) => void) {
  const wall = WALLS[Math.floor(r() * WALLS.length)];
  const roof = ROOFS[Math.floor(r() * ROOFS.length)];
  const gable = r() < 0.28;
  const fh = h / floors;
  const lift = far ? 0.9 : 1;
  c.fillStyle = shade(wall, lift);
  c.fillRect(x, base - h, w, h);
  // Timber frame.
  c.fillStyle = shade("#5a4437", lift);
  const posts = Math.max(3, Math.round(w / 34));
  for (let i = 0; i <= posts; i++) c.fillRect(x + (i * (w - 4)) / posts, base - h, 4, h);
  for (let f = 0; f < floors; f++) {
    const top = base - h + f * fh;
    const y = top + 16;
    const wh = fh - 28;
    const cell = w / posts;
    let i = 0;
    while (i < posts) {
      const n = r() < 0.45 && i + 1 < posts ? 2 : 1;
      const kind = r();
      const wx = x + i * cell + 6;
      const ww = n * cell - 8;
      if (kind < 0.72) paper(c, wx, y, ww, wh, r() < 0.4 ? 1 : 0, at);
      else if (kind < 0.86) {
        c.fillStyle = shade("#4a382f", lift);
        c.fillRect(wx, y - 2, ww, wh + 6);
        c.fillStyle = "rgba(255,255,255,.12)";
        for (let k = 0; k < ww; k += 5) c.fillRect(wx + k, y - 2, 1.6, wh + 6);
      }
      // A cloth hung over a shop's door.
      if (!far && f === floors - 1 && kind > 0.4 && kind < 0.6) {
        c.fillStyle = r() < 0.5 ? "#a93a2c" : "#2d4a78";
        c.fillRect(wx, y - 4, ww, wh * 0.46);
        c.fillStyle = "rgba(245,240,226,.9)";
        const m = 3 + Math.round(ww / 16);
        for (let k = 1; k < m; k++) c.fillRect(wx + (k * ww) / m - 0.6, y + wh * 0.12, 1.4, wh * 0.32);
        c.beginPath();
        c.arc(wx + ww / 2, y + wh * 0.16, 4.2, 0, 7);
        c.fill();
      }
      i += n;
    }
    // The rail of an upper floor, the shade under the eaves.
    c.fillStyle = "rgba(29,39,64,.34)";
    c.fillRect(x, top, w, 11);
    if (f < floors - 1) {
      c.fillStyle = shade("#4a382f", lift);
      c.fillRect(x - 4, top + fh - 13, w + 8, 3);
      c.fillRect(x - 4, top + fh - 6, w + 8, 2.4);
      for (let k = -2; k < w + 4; k += 9) c.fillRect(x + k, top + fh - 13, 2, 10);
    }
  }
  for (let f = 1; f < floors; f++) eaves(c, r, x, base - h + f * fh + 4, w, 14, shade(roof, lift), snow);
  if (gable) gableRoof(c, x, base - h, w, shade(roof, lift), wall, snow);
  else tiled(c, r, x, base - h, w, 30 + r() * 16, shade(roof, lift), snow);
}

// Paper window: a lattice over a pane that can be lit.
function paper(c: C, x: number, y: number, w: number, h: number, style: number, at: (x: number, y: number, w: number, h: number, k?: number) => void) {
  c.fillStyle = "#8f8f97";
  c.fillRect(x, y, w, h);
  c.fillStyle = "#4b3a31";
  const nx = Math.max(2, Math.round(w / (style ? 6 : 10)));
  const ny = style ? 1 : Math.max(2, Math.round(h / 11));
  for (let i = 0; i <= nx; i++) c.fillRect(x + (i * (w - 1.6)) / nx, y, 1.6, h);
  for (let i = 0; i <= ny; i++) c.fillRect(x, y + (i * (h - 1.6)) / ny, w, 1.6);
  at(x, y, w, h);
}

function tiled(c: C, r: () => number, x: number, y: number, w: number, h: number, col: string, snow: number) {
  const o = 15; // how far the eaves stand out
  const roof = () => {
    c.beginPath();
    c.moveTo(x - o, y + 7);
    c.quadraticCurveTo(x + 4, y - h * 0.38, x + 15, y - h);
    c.lineTo(x + w - 15, y - h);
    c.quadraticCurveTo(x + w - 4, y - h * 0.38, x + w + o, y + 7);
    c.closePath();
  };
  c.fillStyle = col;
  roof();
  c.fill();
  c.save();
  roof();
  c.clip();
  const n = Math.round(w / 8);
  for (let i = 0; i <= n; i++) {
    const a = i / n;
    c.strokeStyle = i % 2 ? "rgba(255,255,255,.13)" : "rgba(20,28,48,.34)";
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(x + 15 + a * (w - 30), y - h);
    c.quadraticCurveTo(x + 2 + a * (w - 4), y - h * 0.4, x - o + a * (w + 2 * o), y + 8);
    c.stroke();
  }
  for (let k = 1; k < 4; k++) {
    c.fillStyle = "rgba(20,28,48,.22)";
    c.fillRect(x - o, y - h + (k * h) / 3.4, w + 2 * o, 1.4);
  }
  if (snow) {
    c.fillStyle = `rgba(233,240,249,${0.95 * snow})`;
    c.beginPath();
    c.moveTo(x - o - 4, y - h - 6);
    c.lineTo(x + w + o + 4, y - h - 6);
    const deep = 0.56 + r() * 0.24;
    for (let a = 1; a >= -0.001; a -= 0.04) c.lineTo(x - o + a * (w + 2 * o), y - h + h * deep + Math.sin(a * 23 + x) * 3.4 + r() * 3);
    c.fill();
  }
  c.restore();
  // Edge of the eaves and the ridge.
  c.fillStyle = shade("#2a3550", 1);
  c.beginPath();
  c.moveTo(x - o - 2, y + 9);
  c.quadraticCurveTo(x + w / 2, y + 5, x + w + o + 2, y + 9);
  c.lineTo(x + w + o + 2, y + 5);
  c.quadraticCurveTo(x + w / 2, y + 1, x - o - 2, y + 5);
  c.fill();
  c.fillRect(x + 9, y - h - 6, w - 18, 7);
  c.fillRect(x + 6, y - h - 10, 6, 12);
  c.fillRect(x + w - 12, y - h - 10, 6, 12);
  if (snow) {
    c.fillStyle = `rgba(245,249,254,${snow})`;
    c.beginPath();
    c.ellipse(x + w / 2, y - h - 6, w / 2 - 8, 4.6, 0, Math.PI, 0);
    c.fill();
    c.fillRect(x - o - 2, y + 3.4, w + 2 * o + 4, 2.4);
  }
}

function eaves(c: C, r: () => number, x: number, y: number, w: number, h: number, col: string, snow: number) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x - 13, y + h);
  c.lineTo(x - 2, y);
  c.lineTo(x + w + 2, y);
  c.lineTo(x + w + 13, y + h);
  c.fill();
  c.strokeStyle = "rgba(20,28,48,.34)";
  c.lineWidth = 1.5;
  for (let k = 0; k < w; k += 8) {
    c.beginPath();
    c.moveTo(x + k, y);
    c.lineTo(x + k + ((k / w) * 2 - 1) * 9, y + h);
    c.stroke();
  }
  if (snow) {
    c.fillStyle = `rgba(233,240,249,${0.92 * snow})`;
    c.beginPath();
    c.moveTo(x - 4, y - 2);
    c.lineTo(x + w + 4, y - 2);
    for (let a = 1; a >= 0; a -= 0.05) c.lineTo(x - 9 + a * (w + 18), y + h * 0.55 + r() * 3);
    c.fill();
  }
  c.fillStyle = "#2a3550";
  c.fillRect(x - 14, y + h - 1, w + 28, 3);
}

function gableRoof(c: C, x: number, y: number, w: number, col: string, wall: string, snow: number) {
  const h = Math.min(64, w * 0.42);
  c.fillStyle = wall;
  c.beginPath();
  c.moveTo(x, y + 1);
  c.lineTo(x + w / 2, y - h + 8);
  c.lineTo(x + w, y + 1);
  c.fill();
  c.strokeStyle = "#5a4437";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x + w / 2, y - h + 8);
  c.lineTo(x + w / 2, y);
  c.moveTo(x + w * 0.22, y - h * 0.32);
  c.lineTo(x + w * 0.78, y - h * 0.32);
  c.stroke();
  const side = (k: number, wide: number, fill: string, up: number) => {
    c.strokeStyle = fill;
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(x + w / 2 + k * (w / 2 + 16), y + 8 - up);
    c.quadraticCurveTo(x + w / 2 + k * (w * 0.2), y - h * 0.42 - up, x + w / 2, y - h - up);
    c.stroke();
  };
  for (const k of [-1, 1]) {
    side(k, 11, col, 0);
    side(k, 3, "#2a3550", -5);
    if (snow) side(k, 5.4 * snow, "#e9f0f9", 6);
  }
}

function pagoda(c: C, x: number, base: number, s: number, snow: number, at: (x: number, y: number, w: number, h: number, k?: number) => void) {
  let y = base;
  let w = 78 * s;
  c.fillStyle = "#8a3f32";
  for (let i = 0; i < 5; i++) {
    const h = 24 * s;
    c.fillStyle = "#93463a";
    c.fillRect(x - w * 0.3, y - h, w * 0.6, h);
    c.fillStyle = "#e4d8c0";
    for (let k = 0; k < 3; k++) c.fillRect(x - w * 0.26 + k * w * 0.19, y - h + 7, w * 0.12, h - 10);
    at(x - w * 0.24, y - h + 7, w * 0.48, h - 10);
    y -= h;
    c.fillStyle = "#445470";
    c.beginPath();
    c.moveTo(x - w * 0.66, y + 5);
    c.quadraticCurveTo(x - w * 0.36, y, x - w * 0.24, y - 13 * s);
    c.lineTo(x + w * 0.24, y - 13 * s);
    c.quadraticCurveTo(x + w * 0.36, y, x + w * 0.66, y + 5);
    c.quadraticCurveTo(x, y + 1, x - w * 0.66, y + 5);
    c.fill();
    if (snow) {
      c.fillStyle = `rgba(233,240,249,${0.95 * snow})`;
      c.beginPath();
      c.moveTo(x - w * 0.52, y + 0.6);
      c.quadraticCurveTo(x - w * 0.34, y - 4, x - w * 0.25, y - 14 * s);
      c.lineTo(x + w * 0.25, y - 14 * s);
      c.quadraticCurveTo(x + w * 0.34, y - 4, x + w * 0.52, y + 0.6);
      c.quadraticCurveTo(x, y - 7, x - w * 0.52, y + 0.6);
      c.fill();
    }
    y -= 11 * s;
    w *= 0.875;
  }
  c.fillStyle = INK;
  c.fillRect(x - 1.5, y - 46 * s, 3, 50 * s);
  for (let i = 0; i < 6; i++) c.fillRect(x - 6 + i * 0.7, y - 8 - i * 5.4, 12 - i * 1.4, 2.4);
}

function torii(c: C, x: number, base: number, snow: number) {
  c.fillStyle = "#bf4530";
  c.fillRect(x - 27, base - 58, 6, 60);
  c.fillRect(x + 21, base - 58, 6, 60);
  c.fillRect(x - 33, base - 46, 66, 5);
  c.beginPath();
  c.moveTo(x - 44, base - 68);
  c.quadraticCurveTo(x, base - 57, x + 44, base - 68);
  c.lineTo(x + 41, base - 58);
  c.quadraticCurveTo(x, base - 50, x - 41, base - 58);
  c.fill();
  if (snow) {
    c.fillStyle = `rgba(240,245,252,${snow})`;
    c.beginPath();
    c.moveTo(x - 44, base - 68);
    c.quadraticCurveTo(x, base - 57, x + 44, base - 68);
    c.lineTo(x + 43, base - 72);
    c.quadraticCurveTo(x, base - 63, x - 43, base - 72);
    c.fill();
  }
}

function pine(c: C, r: () => number, x: number, base: number, h: number, snow: number) {
  c.strokeStyle = "#4a382f";
  c.lineCap = "round";
  const lean = (r() - 0.5) * 60;
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(x, base);
  c.bezierCurveTo(x + lean * 0.2 - 12, base - h * 0.35, x + lean + 14, base - h * 0.55, x + lean, base - h * 0.95);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const t = 0.36 + i * 0.085;
    const side = i % 2 ? 1 : -1;
    const px = x + lean * t + side * (26 - i * 2) * (0.7 + r() * 0.6);
    const py = base - h * t;
    const w = 40 - i * 2.8 + r() * 8;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + lean * t * 0.8, py + 10);
    c.lineTo(px, py + 3);
    c.stroke();
    c.fillStyle = shade("#3c5a50", 0.86 + r() * 0.3);
    c.beginPath();
    c.ellipse(px, py, w, 11, 0, 0, 7);
    c.fill();
    for (let k = -w; k < w; k += 5) {
      c.beginPath();
      c.ellipse(px + k, py - 6 + Math.abs(k / w) * 8, 5, 7, 0, 0, 7);
      c.fill();
    }
    if (snow) {
      c.fillStyle = `rgba(238,244,251,${0.92 * snow})`;
      c.beginPath();
      c.ellipse(px, py - 7, w * 0.8, 6, 0, Math.PI, 0);
      c.quadraticCurveTo(px, py - 2, px - w * 0.8, py - 7);
      c.fill();
    }
  }
}

function willow(c: C, r: () => number, x: number, base: number, h: number, snow: number) {
  c.strokeStyle = "#54443a";
  c.lineCap = "round";
  c.lineWidth = 8;
  c.beginPath();
  c.moveTo(x, base);
  c.quadraticCurveTo(x - 8, base - h * 0.5, x + 6, base - h * 0.8);
  c.stroke();
  for (let i = 0; i < 34; i++) {
    const a = (i / 33) * 2 - 1;
    const tx = x + 4 + a * 46;
    const ty = base - h * (0.98 - a * a * 0.22);
    const len = h * (0.36 + r() * 0.3);
    c.strokeStyle = snow ? `rgba(${200 + r() * 40},${214 + r() * 26},232,.8)` : `rgba(${84 + r() * 40},${120 + r() * 30},92,.9)`;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(x + 4, base - h * 0.78);
    c.quadraticCurveTo(tx - a * 8, ty - 6, tx, ty + 10);
    c.quadraticCurveTo(tx + 3, ty + len * 0.5, tx + (r() - 0.5) * 10, ty + len);
    c.stroke();
  }
}

function bank(c: C, r: () => number, snow: number) {
  c.fillStyle = "#6d7787";
  c.fillRect(0, BASE - BANK, W, BANK + 4);
  for (let row = 0; row < 3; row++) {
    let x = -r() * 30;
    while (x < W) {
      const w = 22 + r() * 26;
      c.fillStyle = shade("#76808f", 0.78 + r() * 0.36);
      c.beginPath();
      c.roundRect(x + 1, BASE - BANK + 5 + row * 10, w - 2, 9, 3);
      c.fill();
      x += w;
    }
  }
  c.fillStyle = snow ? `rgba(236,242,250,${snow})` : "#8c95a2";
  c.beginPath();
  c.moveTo(0, BASE - BANK - 3);
  c.lineTo(W, BASE - BANK - 3);
  for (let x = W; x >= 0; x -= 14) c.lineTo(x, BASE - BANK + 5 + Math.sin(x * 0.7) * 1.6);
  c.fill();
  // Steps down to the water, and mooring posts.
  c.fillStyle = "#4a382f";
  for (let x = 60; x < W; x += 170) {
    c.fillRect(x, BASE - 24, 6, 30);
    c.fillRect(x + 26, BASE - 20, 6, 26);
  }
}
