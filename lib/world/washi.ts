import { rgb, rng } from "./kit";

// ---- Patterned paper ----
// Every sheet has its own pattern and colours, always the same for the same word.
export const INKS: [number, number, number][] = [
  [0xd8362a, 0xffe9d2, 0xf2b84a], [0x24489c, 0xeaf2ff, 0xf2c45a], [0x1f7a6a, 0xeefbe8, 0xf6cf6a], [0xe88aa8, 0xfff3f2, 0xc8304a], [0x6a3f9a, 0xf6ecff, 0xf4c860],
  [0xf09a2a, 0xfff6da, 0xc83a22], [0x2a2f5e, 0xf4e6c4, 0xe0b04a], [0xb02848, 0xffeef0, 0xf0c46a], [0x3f8fc0, 0xf2fbff, 0xe8584a], [0x4a7a34, 0xf8f8dc, 0xe88a3a],
];
const css = (h: number) => `#${h.toString(16).padStart(6, "0")}`;
export function washi(g: CanvasRenderingContext2D, S: number, seed: number, text = "", o: { x?: number; y?: number; big?: boolean } = {}) {
  const R = rng(seed * 7919 + 13), [a, b, c] = INKS[Math.floor(R() * INKS.length)], kind = Math.floor(R() * 6), n = 5 + Math.floor(R() * 2);
  g.save();
  g.translate(o.x ?? 0, o.y ?? 0);
  g.beginPath();
  g.rect(0, 0, S, S);
  g.clip();
  g.fillStyle = css(a);
  g.fillRect(0, 0, S, S);
  g.strokeStyle = css(b);
  g.lineWidth = S * 0.011;
  g.globalAlpha = 0.85;
  const u = S / n;
  if (kind === 0) {
    // Waves, scale on scale.
    for (let j = -1; j < n * 2 + 2; j++)
      for (let i = -1; i <= n; i++) {
        const x = (i + (j % 2 ? 0.5 : 0) + 0.5) * u, y = j * u * 0.5 + u * 0.5;
        g.fillStyle = css(a);
        g.beginPath();
        g.arc(x, y, u * 0.56, Math.PI, 0);
        g.fill();
        for (const r of [0.54, 0.38, 0.22]) (g.beginPath(), g.arc(x, y, u * r, Math.PI, 0), g.stroke());
      }
  } else if (kind === 1) {
    // Hemp leaves.
    const h = u * 0.866;
    for (let j = -1; j < n * 1.3; j++)
      for (let i = -1; i <= n; i++) {
        const x = (i + (((j % 2) + 2) % 2 ? 0.5 : 0)) * u, y = j * h;
        const T = [[x, y], [x + u, y], [x + u / 2, y + h]], T2 = [[x + u, y], [x + u / 2, y + h], [x + u * 1.5, y + h]];
        for (const t of [T, T2]) {
          const m = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3];
          g.beginPath();
          t.forEach((p, k) => (g.moveTo(p[0], p[1]), g.lineTo(t[(k + 1) % 3][0], t[(k + 1) % 3][1]), g.moveTo(p[0], p[1]), g.lineTo(m[0], m[1])));
          g.stroke();
        }
      }
  } else if (kind === 2) {
    // Seven treasures: rings through rings.
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) for (const d of [0, 0.5]) (g.beginPath(), g.arc((i + d) * u, (j + d) * u, u * 0.5, 0, 7), g.stroke());
  } else if (kind === 3) {
    // Plum blossom, thrown.
    for (let k = 0; k < 16; k++) {
      const x = R() * S, y = R() * S, r = u * (0.24 + R() * 0.26), t = R() * 6;
      g.fillStyle = css(R() < 0.7 ? b : c);
      for (let q = 0; q < 5; q++) (g.beginPath(), g.arc(x + Math.cos(t + q * 1.2566) * r * 0.62, y + Math.sin(t + q * 1.2566) * r * 0.62, r * 0.46, 0, 7), g.fill());
      g.fillStyle = css(a);
      (g.beginPath(), g.arc(x, y, r * 0.2, 0, 7), g.fill());
    }
  } else if (kind === 4) {
    // Arrow feathers.
    for (let i = 0; i <= n; i++)
      for (let j = -1; j < n; j++) {
        const x = i * u, y = (j + (i % 2 ? 0.5 : 0)) * u * 1.4;
        g.fillStyle = css(j % 2 ? b : c);
        g.globalAlpha = 0.7;
        g.beginPath();
        g.moveTo(x, y + u * 0.35);
        g.lineTo(x + u / 2, y);
        g.lineTo(x + u, y + u * 0.35);
        g.lineTo(x + u, y + u);
        g.lineTo(x + u / 2, y + u * 0.66);
        g.lineTo(x, y + u);
        g.fill();
      }
  } else for (let j = 0; j <= n * 2; j++) for (let i = 0; i <= n; i++) (g.fillStyle = css(b), g.beginPath(), g.arc((i + (j % 2 ? 0.5 : 0)) * u, j * u * 0.5, u * 0.11, 0, 7), g.fill());
  g.globalAlpha = 1;
  // Gold thrown over it.
  g.fillStyle = css(c);
  for (let k = 0; k < 26; k++) {
    const x = R() * S, y = R() * S, r = S * (0.004 + R() * 0.012);
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x, y - r * 0.8);
    g.lineTo(x + r * 1.2, y + r * 0.3);
    g.lineTo(x, y + r);
    g.fill();
  }
  if (text) {
    // The sentence, on a clear band across the sheet.
    const lines = split(text, 9), fs = S * Math.min(0.13, 0.86 / Math.max(...lines.map((l) => l.length))), h = fs * 1.32 * lines.length;
    g.fillStyle = "rgba(255,250,238,.93)";
    g.fillRect(0, S / 2 - h / 2 - fs * 0.36, S, h + fs * 0.72);
    g.fillStyle = "#241a22";
    g.font = `600 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((l, i) => g.fillText(l, S / 2, S / 2 - h / 2 + fs * 1.32 * (i + 0.5)));
  }
  g.restore();
  return rgb(a);
}
// The sheet of the crane we fly: white, the crown red, gold and vermilion waves running out to the wing tips.
export function tancho(g: CanvasRenderingContext2D, S: number) {
  g.fillStyle = "#fffaf0";
  g.fillRect(0, 0, S, S);
  const tip = (x: number, y: number) => {
    const u = S * 0.075;
    for (let r = S * 0.62; r > 0; r -= u) {
      const k = r / (S * 0.62);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = k > 0.9 ? "#f3dca0" : k > 0.78 ? "#fff4dd" : k > 0.66 ? "#f0b64e" : k > 0.52 ? "#f7d58c" : k > 0.4 ? "#f0703a" : k > 0.28 ? "#e0422e" : k > 0.15 ? "#c42a2a" : "#2a2036";
      g.fill();
      g.lineWidth = S * 0.006;
      g.strokeStyle = "#fff3cf";
      g.stroke();
    }
  };
  tip(S, 0);
  tip(0, S);
  // The head is folded from one corner, the tail from the one across.
  const crown = g.createRadialGradient(S, S, 0, S, S, S * 0.2);
  crown.addColorStop(0, "#d8261e");
  crown.addColorStop(0.55, "#d8261e");
  crown.addColorStop(0.62, "#2a2036");
  crown.addColorStop(1, "rgba(42,32,54,0)");
  g.fillStyle = crown;
  g.fillRect(S * 0.7, S * 0.7, S * 0.3, S * 0.3);
  const tail = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.24);
  tail.addColorStop(0, "#2a2036");
  tail.addColorStop(0.6, "#2a2036");
  tail.addColorStop(0.66, "#f0b64e");
  tail.addColorStop(0.74, "rgba(240,182,78,0)");
  g.fillStyle = tail;
  g.fillRect(0, 0, S * 0.3, S * 0.3);
}
// The same sheet as it grows richer, up to the phoenix: 1 gilded, 2 aflame, 3 all fire, with eyes on its wings.
const RICH: Record<number, { ground: string; rings: string[]; line: string; crown: string }> = {
  1: { ground: "#fff1cf", rings: ["#f6cf72", "#fff0c4", "#f0b040", "#ffe09a", "#f08a34", "#e8602c", "#d8402a", "#a82a26"], line: "#fffbe6", crown: "#d8261e" },
  2: { ground: "#ffdf96", rings: ["#ffb03a", "#ffe6a0", "#f58a26", "#ffc858", "#ea5a22", "#dc3820", "#b81e22", "#6e1426"], line: "#fff3c4", crown: "#c81a1a" },
  3: { ground: "#ff9a30", rings: ["#f4701e", "#ffc24a", "#ea4418", "#ffd66a", "#d42418", "#0e8c8e", "#ffd66a", "#14246e"], line: "#ffeeb0", crown: "#a80f1c" },
};
export function plumage(g: CanvasRenderingContext2D, S: number, rank: number) {
  const c = RICH[rank];
  if (!c) return tancho(g, S);
  g.fillStyle = c.ground;
  g.fillRect(0, 0, S, S);
  const tip = (x: number, y: number) => {
    const n = c.rings.length, R = S * 0.8;
    for (let i = 0; i < n; i++) {
      const r = R * (1 - i / n), m = 9;
      // Rows of feathers, each a scallop.
      for (let k = 0; k <= m; k++) {
        const a = (k / m) * (Math.PI / 2) + (x ? Math.PI / 2 : -Math.PI / 2), px = x + Math.cos(a) * r * 0.86, py = y + Math.sin(a) * r * 0.86;
        g.beginPath();
        g.arc(px, py, (r * 0.86 * Math.PI) / 2 / m / 1.55 + S * 0.012, 0, 7);
        g.fillStyle = c.rings[i];
        g.fill();
        g.lineWidth = S * 0.005;
        g.strokeStyle = c.line;
        g.stroke();
      }
      g.beginPath();
      g.arc(x, y, r * 0.86, 0, 7);
      g.fillStyle = c.rings[i];
      g.fill();
    }
  };
  tip(S, 0);
  tip(0, S);
  for (const [x, y, r, col] of [[S, S, S * 0.24, c.crown], [0, 0, S * 0.28, c.crown]] as [number, number, number, string][]) {
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, col);
    d.addColorStop(0.62, col);
    d.addColorStop(0.7, c.line);
    d.addColorStop(0.78, "rgba(255,220,140,0)");
    g.fillStyle = d;
    g.fillRect(x ? S * 0.66 : 0, y ? S * 0.66 : 0, S * 0.34, S * 0.34);
  }
}
function split(t: string, n: number) {
  if (t.length <= n + 2) return [t];
  const at = [...t].findIndex((c, i) => i >= t.length * 0.35 && i <= t.length * 0.7 && "、。".includes(c));
  const k = at > 0 ? at + 1 : Math.ceil(t.length / 2);
  return [t.slice(0, k), t.slice(k)];
}

// Its own pattern for every word.
export const seedOf = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7);
