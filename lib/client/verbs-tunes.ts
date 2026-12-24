"use client";

import { audioCtx } from "./audio";

// 动词琴's sound: a small piano made on the spot, and tunes everybody may play (all long out of copyright).
// A right answer plays the next notes of the sitting's tune; at the end the whole tune is played at the
// learner's own speed, so getting faster can be heard.
export type TuneNote = [midi: number, beats: number];
export type Tune = { id: string; name: string; notes: TuneNote[] };

const N: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
// "e4 e4 e4:2": the note, its octave, how many beats (1 when left out).
const read = (s: string): TuneNote[] =>
  s.trim().split(/\s+/).map((w) => {
    const [n, b] = w.split(":");
    return [12 * (Number(n[1]) + 1) + N[n[0]], b ? Number(b) : 1];
  });

export const TUNES: Tune[] = [
  { id: "star", name: "きらきら星", notes: read("c4 c4 g4 g4 a4 a4 g4:2 f4 f4 e4 e4 d4 d4 c4:2 g4 g4 f4 f4 e4 e4 d4:2 g4 g4 f4 f4 e4 e4 d4:2 c4 c4 g4 g4 a4 a4 g4:2 f4 f4 e4 e4 d4 d4 c4:2") },
  { id: "joy", name: "歓喜の歌", notes: read("e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 e4:1.5 d4:.5 d4:2 e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 d4:1.5 c4:.5 c4:2 d4 d4 e4 c4 d4 e4:.5 f4:.5 e4 c4 d4 e4:.5 f4:.5 e4 d4 c4 d4 g3:2 e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 d4:1.5 c4:.5 c4:2") },
  { id: "sakura", name: "さくらさくら", notes: read("a4 a4 b4:2 a4 a4 b4:2 a4 b4 c5 b4 a4 b4:.5 a4:.5 f4:2 e4 c4 e4 f4 e4 e4:.5 c4:.5 b3:2 a4 b4 c5 b4 a4 b4:.5 a4:.5 f4:2 e4 c4 e4 f4 e4 e4:.5 c4:.5 b3:2 a4 a4 b4:2 a4 a4 b4:2 e4 f4 b4:.5 a4:.5 f4 e4:3") },
  { id: "bridge", name: "ロンドン橋", notes: read("g4:1.5 a4:.5 g4 f4 e4 f4 g4:2 d4 e4 f4:2 e4 f4 g4:2 g4:1.5 a4:.5 g4 f4 e4 f4 g4:2 d4:2 g4:2 e4 c4:3") },
  { id: "grace", name: "アメイジング・グレイス", notes: read("g3 c4:2 e4:.5 c4:.5 e4:2 d4 c4:2 a3 g3:2 g3 c4:2 e4:.5 c4:.5 e4:2 d4 g4:5 e4 g4:2 e4:.5 c4:.5 e4:2 d4 c4:2 a3 g3:2 g3 c4:2 e4:.5 c4:.5 e4:2 d4 c4:4") },
  { id: "jingle", name: "ジングルベル", notes: read("e4 e4 e4:2 e4 e4 e4:2 e4 g4 c4:1.5 d4:.5 e4:4 f4 f4 f4:1.5 f4:.5 f4 e4 e4 e4:.5 e4:.5 e4 d4 d4 e4 d4:2 g4:2 e4 e4 e4:2 e4 e4 e4:2 e4 g4 c4:1.5 d4:.5 e4:4 f4 f4 f4:1.5 f4:.5 f4 e4 e4 e4:.5 e4:.5 g4 g4 f4 d4 c4:4") },
  { id: "hotaru", name: "蛍の光", notes: read("g3 c4:1.5 c4:.5 c4 e4 d4:1.5 c4:.5 d4 e4 c4:1.5 c4:.5 e4 g4 a4:3 a4 g4:1.5 e4:.5 e4 c4 d4:1.5 c4:.5 d4 e4 c4:1.5 a3:.5 a3 g3 c4:3 a4 g4:1.5 e4:.5 e4 c4 d4:1.5 c4:.5 d4 a4 g4:1.5 e4:.5 e4 g4 a4:3 c5 g4:1.5 e4:.5 e4 c4 d4:1.5 c4:.5 d4 e4 c4:1.5 a3:.5 a3 g3 c4:3") },
];

// The season's tune first, then the others in turn.
export function tuneFor(played: number, day: string): Tune {
  const md = day.slice(5);
  const byId = (id: string) => TUNES.find((t) => t.id === id)!;
  const season = md >= "12-01" && md <= "12-25" ? "jingle" : md >= "12-26" || md <= "01-03" ? "hotaru" : md >= "03-15" && md <= "04-15" ? "sakura" : "";
  if (season && played % 2 === 0) return byId(season);
  const rest = TUNES.filter((t) => !["jingle", "hotaru"].includes(t.id));
  return rest[played % rest.length];
}

// The tune in `n` parts, one for each card, as even as it goes; played round again when it is short.
export function partsOf(t: Tune, n: number): TuneNote[][] {
  let notes = t.notes;
  while (notes.length < n) notes = [...notes, ...t.notes];
  return Array.from({ length: n }, (_, i) => notes.slice(Math.round((i * notes.length) / n), Math.round(((i + 1) * notes.length) / n)));
}

// One piano note: a few partials dying away at their own speed, with a soft knock at the start.
let out: { ctx: AudioContext; node: AudioNode } | null = null;
function bus(ctx: AudioContext) {
  if (out?.ctx === ctx) return out.node;
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  out = { ctx, node: comp };
  return comp;
}
export function note(midi: number, at = 0, len = 1.1, vol = 0.2) {
  try {
    const ctx = audioCtx();
    const t = ctx.currentTime + at;
    const f = 440 * 2 ** ((midi - 69) / 12);
    const dest = bus(ctx);
    [1, 0.42, 0.2, 0.09, 0.05].forEach((a, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = f * (i + 1) * (1 + 0.0004 * i * i);
      const life = len / (1 + i * 0.55);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(vol * a * 0.35, t + 0.006 + life * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + life);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + life + 0.02);
    });
  } catch {}
}

// A right answer: its notes, quick and close together so the voice can follow.
export function playPart(notes: TuneNote[], at = 0) {
  const step = Math.min(0.17, 0.42 / Math.max(1, notes.length));
  notes.forEach(([m], i) => note(m + 12, at + i * step, 0.95, 0.17));
}

// A wrong key: a dull thud, two notes that don't go together.
export function thud() {
  note(41, 0, 0.35, 0.2);
  note(42, 0, 0.35, 0.16);
}

// The keys of the piano on the first page, played for fun: do re mi fa sol, and a chord for the pedal.
const FREE: Record<string, number[]> = { a: [72], i: [74], u: [76], e: [77], o: [79], tsu: [73], n: [75], ii: [78], ped: [60, 64, 67] };
export const freeKey = (k: string) => FREE[k]?.forEach((m) => note(m, 0, 1.3, 0.16));

// The whole tune at a speed of the learner's: 1 s an answer is a lively tempo, 4 s a slow one. A part never
// played right is left silent. on(i): the part now sounding, for the notes on the page. Returns a stop.
export function playWhole(parts: TuneNote[][], filled: boolean[], avgMs: number, on: (i: number) => void): () => void {
  const beat = Math.min(0.62, Math.max(0.26, 0.17 + avgMs / 9000));
  const timers: ReturnType<typeof setTimeout>[] = [];
  let at = 0.15;
  parts.forEach((p, i) => {
    timers.push(setTimeout(() => on(i), at * 1000));
    for (const [m, b] of p) {
      const t = at;
      // Handed to the sound card a moment before each note, so a stop is heard at once.
      if (filled[i]) timers.push(setTimeout(() => {
        note(m + 12, 0.03, Math.max(0.7, b * beat * 1.5), 0.2);
        if (b >= 1.5) note(m, 0.03, Math.max(0.7, b * beat * 1.5), 0.07);
      }, t * 1000));
      at += b * beat;
    }
  });
  timers.push(setTimeout(() => on(-1), at * 1000));
  return () => timers.forEach(clearTimeout);
}
