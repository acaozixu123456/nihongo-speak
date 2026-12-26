// The song of a trip, hung over the way: every note of it is a lantern, as high as it sounds, on a thread of light that is
// spun while it is sung.
import type { Engine } from "./engine";
import type { Bits } from "./crane";
import { Thread } from "./breath";
import { clamp, pop, soft, type Show } from "./geki";
import type { P3 } from "./kit";
import { LEGS, SLOT, type Line } from "./uta";

export const BEATS = LEGS * SLOT;
const STEP = 0.45, LOW = 7; // metres to a semitone, and how high the lowest of them hangs over the water
// Which island (1 to 8, and all between) it has got to at that beat: each lies beside the middle of its word.
export const reach = (beat: number) => 1 + (beat - 0.75) / SLOT;

const M = 22; // so much of the thread to a beat

// Through all of these without a corner, column c at that beat.
const along = (k: number[][], c: number, beat: number) => {
  if (k.length < 2) return k[0][c];
  const next = k.findIndex((q) => q[0] > beat), j = next < 0 ? k.length - 1 : Math.max(1, next);
  const slope = (i: number) => { const a = k[Math.max(0, i - 1)], b = k[Math.min(k.length - 1, i + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); };
  const a = k[j - 1], b = k[j], T = b[0] - a[0], t = clamp((beat - a[0]) / T, 0, 1), u = 1 - t;
  return (1 + 2 * t) * u * u * a[c] + t * u * u * T * slope(j - 1) + t * t * (3 - 2 * t) * b[c] - t * t * u * T * slope(j);
};

type Bead = { beat: number; len: number; y: number; own: boolean };
export class Garland {
  private thread: Thread;
  private beads: Bead[] = [];
  private was = -9;
  private way: number[][]; // beat, x, z
  private tune: number[][] = []; // beat, y
  constructor(e: Engine, private bits: Bits, isles: { x: number; z: number }[], private end: P3) {
    this.way = isles.slice(0, LEGS).flatMap(({ x, z }, i) => [[0.1, -11, -2], [0.8, 0, -7], [1.5, 11, -11]].map(([b, dx, dz]) => [i * SLOT + b, x + dx, z + dz]));
    this.thread = new Thread(e);
    this.thread.u.uWide.value = 0.34;
    this.thread.u.uTint.value.set(1, 0.72, 0.3);
  }
  get group() {
    return this.thread.group;
  }
  // The notes of it, in beats; own: said by oneself, else it hangs there unlit.
  hang(line: Line[], own: boolean[], key: number) {
    this.beads = line.flatMap((l, i) => l.map((q) => ({ beat: i * SLOT + q.at, len: q.len, y: LOW + (clamp(q.midi - key, 57, 88) - 57) * STEP, own: own[i] })));
    this.was = -9;
    this.tune = this.beads.map((q) => [q.beat, q.y]);
    this.thread.lay(0, (BEATS + 1) * M, (s) => this.at(s / M));
  }
  // What came before that beat has been.
  skip(beat: number) {
    this.was = beat;
  }
  // Where the song is at that beat: over each island, behind what stands there, it goes from left to right as its word is sung, and
  // leaps to the next one at the end of it. After the last it comes down to the market.
  at(beat: number): P3 {
    const x = along(this.way, 1, beat), z = along(this.way, 2, beat), y = this.beads.length ? along(this.tune, 1, beat) : LOW + 8, k = soft(clamp((beat - BEATS + 0.48) / 1.08, 0, 1));
    return [x + (this.end[0] - x) * k, y + (this.end[1] - y) * k, z + (this.end[2] - z) * k];
  }
  // At every moment, at this beat of it; draws the lanterns with s, whose place is the middle of the world. eye: from where it is seen.
  step(beat: number, now: number, s: Show, eye: { x: number; y: number; z: number }, struck: (own: boolean, p: P3) => void) {
    const t = this.thread, on = beat > -0.5 && this.beads.length > 0;
    t.group.visible = on && beat < BEATS + 1.4;
    if (!on) return void (this.was = beat);
    const head = this.at(clamp(beat, 0, BEATS + 0.6)), out = clamp((beat - BEATS - 0.2) / 0.5, 0, 1);
    t.u.uTo.value = clamp(beat, 0.001, BEATS + 0.6) * M;
    t.u.uLit.value = clamp((beat + 0.5) * 2, 0, 1) * (1 - clamp((beat - BEATS - 0.4) / 0.9, 0, 1));
    // Of what lies behind only the word that is being sung stays: the leaps would cross the picture as bars.
    const word = Math.min(LEGS - 1, Math.floor(Math.max(0, beat) / SLOT)) * SLOT, q = soft(clamp((beat - word) / 0.7, 0, 1));
    t.u.uTail.value.set(((word - 1.5) * (1 - q) + (word + 0.1) * q) * M, 1e6);
    t.u.uAtS.value.set(...head, 1.7 * (1 - out) * (0.9 + 0.1 * Math.sin(now * 9)));
    if (beat > 0 && beat < BEATS + 0.4) this.bits.burst(head, 2, 1.4, [1, 0.82, 0.45], { kind: 1, size: 0.3, life: 1.1, k: 1.8, r: 0.3 });
    for (const q of this.beads) {
      const p = this.at(q.beat), k = pop(clamp((beat - q.beat) / 0.45, 0, 1)), hit = Math.exp(-3.2 * Math.max(0, beat - q.beat - 0.05));
      if (q.beat <= beat && q.beat > this.was) struck(q.own, p);
      // Not one of them before the very glass.
      const by = soft(clamp((Math.hypot(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z) - 15) / 16, 0, 1));
      if (k * by > 0) s.put(q.own ? "lampion" : "unlit", p[0], p[1] - 0.55, p[2], { s: k * by * (1.9 + 0.75 * Math.min(1.6, q.len)) * (1 + 0.55 * hit), ry: q.beat * 2, rz: 0.1 * Math.sin(now * 1.7 + q.beat) * (1 + 2 * hit) });
    }
    this.was = beat;
  }
  destroy() {
    this.group.traverse((o) => {
      const m = o as { geometry?: { dispose(): void }; material?: { dispose(): void } };
      m.geometry?.dispose();
      m.material?.dispose();
    });
  }
}
