// The spirit's face, brushed on the front of its vessel. Drawn anew whenever it looks, blinks or speaks.
export type Mood = "angry" | "hurt" | "calm" | "happy" | "wow" | "sleep";
export type Look = { mood: Mood; x: number; y: number; blink: number; talk: number };

export const FACE_W = 448;
export const FACE_H = 288;
const INK = "#1b1618";

function lid(g: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number) {
  // One wet stroke: thin, thick, thin.
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy - w0, x1, y1);
  g.quadraticCurveTo(cx, cy + w1, x0, y0);
  g.fill();
}

export function drawFace(g: CanvasRenderingContext2D, l: Look) {
  g.clearRect(0, 0, FACE_W, FACE_H);
  g.save();
  g.translate(FACE_W / 2, FACE_H / 2 - 12);
  g.lineCap = "round";
  g.lineJoin = "round";
  const { mood } = l;
  if (mood === "happy" || mood === "calm" || mood === "wow")
    for (const s of [-1, 1]) {
      const c = g.createRadialGradient(s * 150, 46, 0, s * 150, 46, 46);
      c.addColorStop(0, `rgba(226,84,74,${mood === "happy" ? 0.62 : 0.34})`);
      c.addColorStop(1, "rgba(226,84,74,0)");
      g.fillStyle = c;
      g.fillRect(s * 150 - 50, -4, 100, 100);
    }
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 92, 0);
    g.scale(s, 1);
    if (mood === "happy" || mood === "sleep" || mood === "hurt" || l.blink > 0.82) {
      // Shut: an arch for joy, a hollow for sleep, a pinch for pain. White under the ink, so that it reads on black clay.
      const way = () => {
        g.beginPath();
        if (mood === "hurt") {
          g.moveTo(-40, -30);
          g.lineTo(22, 2);
          g.lineTo(-40, 32);
        } else {
          const up = mood === "happy" ? -46 : 30;
          g.moveTo(-44, 10 - up * 0.2);
          g.quadraticCurveTo(0, up, 44, 10 - up * 0.2);
        }
      };
      way();
      g.strokeStyle = "rgba(255,250,238,.92)";
      g.lineWidth = 27;
      g.stroke();
      way();
      g.strokeStyle = INK;
      g.lineWidth = 14;
      g.stroke();
    } else {
      const wide = mood === "wow" ? 58 : 52;
      const tall = (mood === "wow" ? 62 : mood === "angry" ? 46 : 54) * (1 - l.blink);
      const eye = () => {
        g.beginPath();
        if (mood === "angry") {
          // The upper lid slants down to the middle of the face.
          g.moveTo(-wide, tall * 0.05);
          g.bezierCurveTo(-wide * 0.5, -tall * 0.3, wide * 0.4, -tall * 1.1, wide, -tall * 0.72);
          g.bezierCurveTo(wide * 1.15, tall * 0.6, wide * 0.3, tall, 0, tall);
          g.bezierCurveTo(-wide * 0.6, tall, -wide, tall * 0.5, -wide, tall * 0.05);
        } else g.ellipse(0, 0, wide, Math.max(3, tall), 0, 0, 7);
      };
      eye();
      g.fillStyle = "#fffaf0";
      g.fill();
      g.save();
      eye();
      g.clip();
      const px = l.x * 17 * s - 6;
      const py = l.y * 14 + (mood === "angry" ? 6 : 2);
      const r = mood === "wow" ? 24 : 35;
      const iris = g.createRadialGradient(px, py + 10, 4, px, py, r);
      iris.addColorStop(0, mood === "angry" ? "#ffb13d" : "#e39a3e");
      iris.addColorStop(1, mood === "angry" ? "#b3231a" : "#7b3f1d");
      g.fillStyle = iris;
      g.beginPath();
      g.arc(px, py, r, 0, 7);
      g.fill();
      g.fillStyle = INK;
      g.beginPath();
      if (mood === "angry") g.ellipse(px, py, r * 0.36, r * 0.86, 0, 0, 7);
      else g.arc(px, py, r * 0.62, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(px - 11 * s, py - 13, 9.5, 0, 7);
      g.arc(px + 11 * s, py + 12, 4.5, 0, 7);
      g.fill();
      g.fillStyle = "rgba(40,20,20,.22)";
      g.beginPath();
      g.ellipse(0, -tall - 6, wide * 1.2, tall * 0.55, 0, 0, 7);
      g.fill();
      g.restore();
      eye();
      g.strokeStyle = INK;
      g.lineWidth = 7;
      g.stroke();
      g.fillStyle = INK;
      if (mood === "angry") {
        lid(g, -wide - 8, tall * 0.08, -wide * 0.1, -tall * 0.82, wide + 12, -tall * 0.84, 15, 0);
        lid(g, -62, -34, -8, -74, 52, -88, 17, 3);
      } else {
        lid(g, -wide - 5, -tall * 0.3, 0, -tall * 1.42, wide + 10, -tall * 0.34, 12, 0);
        const lift = mood === "wow" ? -28 : 0;
        g.globalAlpha = 0.85;
        lid(g, -24, -80 + lift, 10, -92 + lift, 40, -76 + lift, 8, 2);
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }
  // The mouth
  const y = 74;
  g.strokeStyle = INK;
  g.lineWidth = 8;
  const open = Math.max(l.talk, mood === "wow" ? 0.6 : 0);
  if (open > 0.06 || mood === "happy") {
    const w = mood === "happy" ? 34 : 22 + open * 8;
    const h = mood === "happy" ? 24 + open * 14 : 8 + open * 30;
    const lips = () => {
      g.beginPath();
      if (mood === "happy") {
        g.moveTo(-w, y - 8);
        g.quadraticCurveTo(0, y - 1, w, y - 8);
        g.quadraticCurveTo(w * 0.8, y + h, 0, y + h);
        g.quadraticCurveTo(-w * 0.8, y + h, -w, y - 8);
        g.closePath();
      } else g.ellipse(0, y + 4, w, h, 0, 0, 7);
    };
    g.lineJoin = "round";
    lips();
    g.strokeStyle = "rgba(255,250,238,.85)";
    g.lineWidth = 16;
    g.stroke();
    g.fillStyle = "#7c1f22";
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#e8796c";
    g.beginPath();
    g.ellipse(0, y + h + 2, w * 0.7, h * 0.55, 0, 0, 7);
    g.fill();
    g.restore();
    lips();
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.stroke();
  } else if (mood === "angry") {
    g.beginPath();
    g.moveTo(-38, y + 10);
    for (let i = 1; i <= 6; i++) g.lineTo(-38 + i * 12.7, y + 10 + (i % 2 ? -13 : 0));
    g.strokeStyle = "rgba(255,250,238,.85)";
    g.lineWidth = 18;
    g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 8;
    g.stroke();
  } else {
    const p = () => {
      g.beginPath();
      if (mood === "hurt") {
        g.moveTo(-24, y + 12);
        g.quadraticCurveTo(-10, y - 6, 0, y + 6);
        g.quadraticCurveTo(10, y + 16, 24, y);
      } else {
        g.moveTo(-26, y - 4);
        g.quadraticCurveTo(-12, y + 14, 0, y);
        g.quadraticCurveTo(12, y + 14, 26, y - 4);
      }
    };
    p();
    g.strokeStyle = "rgba(255,250,238,.85)";
    g.lineWidth = 17;
    g.stroke();
    p();
    g.strokeStyle = INK;
    g.lineWidth = 7.5;
    g.stroke();
  }
  g.restore();
}
