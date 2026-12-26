// How a tune is written down, and read. "a4:.5 c5 r:2": note, octave, beats (1 when left out); r is a rest. All of it in C or A minor.
export type Phrase = { ch: string; m: string }; // two bars: four chords, two beats each, and the melody over them
export type Note = { m: number; at: number; len: number };

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const NAMES = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];
export const CHORD: Record<string, [number, number, number]> = { C: [0, 4, 7], Dm: [2, 5, 9], D: [2, 6, 9], Em: [4, 7, 11], E: [4, 8, 11], F: [5, 9, 12], G: [7, 11, 14], Am: [9, 12, 16] };
const read = new Map<string, Note[]>();
export function notesOf(m: string): Note[] {
  let out = read.get(m);
  if (out) return out;
  out = [];
  let at = 0;
  for (const w of m.trim().split(/\s+/)) {
    const [n, b] = w.split(":");
    const len = b ? Number(b) : 1;
    if (n !== "r") out.push({ m: 12 * (Number(n.at(-1)) + 1) + PC[n[0]] + (n[1] === "#" ? 1 : 0), at, len });
    at += len;
  }
  read.set(m, out);
  return out;
}
// And written down again, rests and all.
export function written(ns: Note[], beats = 8): string {
  let at = 0;
  const out: string[] = [], rest = (to: number) => to - at > 0.01 && out.push(`r:${to - at}`);
  for (const n of ns) {
    rest(n.at);
    out.push(`${NAMES[n.m % 12]}${Math.floor(n.m / 12) - 1}:${n.len}`);
    at = n.at + n.len;
  }
  rest(beats);
  return out.join(" ");
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// So many steps of a scale up or down.
export function stepped(m: number, by: number, scale: readonly number[] = MAJOR) {
  const i = scale.indexOf(((m % 12) + 12) % 12), n = scale.length;
  if (i < 0) return m;
  const k = i + by;
  return 12 * (Math.floor(m / 12) + Math.floor(k / n)) + scale[((k % n) + n) % n];
}
