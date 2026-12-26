// The same song by another band every time: who sings it, what the drums do, how the chords are broken, how fast, how high, and what
// becomes of it the second time round. A troupe is a handful of players who go together; only what suits them is left to chance.
import { CHORD, notesOf, stepped, written, type Note, type Phrase } from "./score";
import type { Song } from "./songs";

export type Singer = "koto" | "shaku" | "fue" | "sham" | "pno" | "bell" | "kokyu" | "str" | "choir" | "sho" | "pizz";
export type Plucked = "koto" | "pizz" | "pno" | "sham" | "bell";

// Sixteen steps to the bar. Each line is heard from its own level up.
type Beat = [from: number, drum: string, steps: string, vol: number, until?: number][];
export const GROOVE = {
  pop: [
    [0, "shaker", "x.x.X.x.x.x.X.x.", 0.13], [0, "rim", "....x.......x...", 0.22, 1], [1, "kick", "x.....x.x.......", 0.5, 1], [1, "hat", "x.x.x.x.x.x.x.x.", 0.13],
    [2, "kick", "x.....x.x..x....", 0.6], [2, "snare", "....x.......x...", 0.3], [2, "taikoL", "x...............", 0.4, 3], [3, "clap", "....x.......x...", 0.22], [3, "taikoH", "......x.......xx", 0.3],
    [3, "ohat", "..............x.", 0.16], [4, "taikoL", "x..x..x.x..x..x.", 0.42],
  ],
  fest: [
    [0, "clave", "x..x..x...x.x...", 0.12], [0, "taikoH", "x...x.x.x...x.x.", 0.26, 0], [1, "taikoL", "x.......x.......", 0.5, 3], [1, "taikoH", "..x.x.x...x.x.xx", 0.34],
    [2, "tri", "x.x.x.xxx.x.x.xx", 0.12], [2, "kick", "x.......x.......", 0.45], [3, "clap", "....x.......x...", 0.24], [3, "shaker", "x.xxx.xxx.xxx.xx", 0.12], [4, "taikoL", "x.x.x..xx.x.x..x", 0.46],
  ],
  slow: [
    [0, "shaker", "x...X...x...X...", 0.09], [1, "kick", "x.........x.....", 0.4], [1, "rim", "....x.......x...", 0.16, 2], [2, "hat", "x.x.x.x.x.x.x.x.", 0.1],
    [3, "taikoL", "x.........x.....", 0.34], [3, "snare", "....x.......x...", 0.22], [4, "taikoH", "......x.......xx", 0.26], [4, "tri", "x.......x.......", 0.12],
  ],
  // The big blow comes only once a bar: everything over it seems to float.
  half: [
    [0, "shaker", "....x.......x...", 0.1], [1, "kick", "x...............", 0.5, 1], [1, "rim", "........x.......", 0.22, 2], [2, "kick", "x.........x.....", 0.55], [2, "hat", "x.x.x.x.x.x.x.x.", 0.08],
    [3, "snare", "........x.......", 0.34], [3, "taikoL", "x.........x.....", 0.36], [4, "ohat", "......x.......x.", 0.12], [4, "taikoH", "..........x..x.x", 0.24],
  ],
  // Before a shrine: a tree of little bells, and the drum that walks.
  kagura: [
    [0, "jingle", "x.....x.x.....x.", 0.17], [0, "taikoL", "x...............", 0.26, 0], [1, "taikoL", "x..x....x..x....", 0.42], [2, "wood", "x...x...x...x...", 0.15], [2, "taikoH", "......x.....x.xx", 0.3],
    [3, "clave", "....x.....x.x...", 0.14], [3, "tri", "x.......x.......", 0.1], [4, "jingle", "..x.x.x...x.x.x.", 0.13], [4, "tom", "x...x.xxx...x.xx", 0.3],
  ],
  // Leaning back in a boat: two bars of clave, brushes, hardly a drum.
  sway: [
    [0, "clave", "x..x..x...x..x..", 0.13], [0, "shaker", "x.xxx.xxx.xxx.xx", 0.08], [1, "kick", "x..x....x..x....", 0.38], [2, "rim", "..x..x....x..x..", 0.17], [2, "hat", "x.x.x.x.x.x.x.x.", 0.08],
    [3, "snare", "....x.......x...", 0.15], [3, "taikoH", ".......x......xx", 0.24], [4, "taikoL", "x.....x.x.....x.", 0.34], [4, "tri", "..x...x...x...x.", 0.09],
  ],
  // Tsugaru in winter: it never stops for breath.
  gallop: [
    [0, "taikoH", "x..xx..xx..xx.xx", 0.15], [1, "taikoL", "x.......x.x.....", 0.46], [1, "rim", "....x.......x...", 0.2, 2], [2, "kick", "x...x...x...x...", 0.42], [2, "taikoH", "x..xX..xx..xX.xx", 0.2],
    [3, "snare", "....x.......x...", 0.28], [3, "clap", "....x.......x..x", 0.18], [4, "taikoL", "x..x..x.x..x..xx", 0.42], [4, "ohat", "..x...x...x...x.", 0.12],
  ],
  // Wind-up toys.
  toy: [
    [0, "wood", "x.......x.......", 0.16], [0, "tri", "....x.......x...", 0.08], [1, "kick", "x.......x.......", 0.36], [1, "wood", "..x...x...x..x..", 0.12], [2, "rim", "..x...x...x...x.", 0.15], [2, "clap", "....x.......x...", 0.16],
    [3, "snare", "....x..x....x...", 0.2], [3, "shaker", "x.x.x.x.x.x.x.x.", 0.11], [4, "taikoH", "x..x..x.x..x..x.", 0.26], [4, "jingle", "....x.......x...", 0.14],
  ],
} satisfies Record<string, Beat>;
export type GrooveName = keyof typeof GROOVE;

// What the bass does in one of the two beats of a chord: [when, note, how long, how loud]. low: the root; next: the root after it;
// beside: the note of the scale next to one, above it or below.
type Step = [at: number, m: number, len: number, vol: number][];
export const WALK = {
  pop: (low, half, lv) => (half ? [[0.5, lv >= 2 ? low + 12 : low, 0.45, 0.6]] : [[0, low, 1.3, 0.85]]),
  fest: (low, half, lv) => [[0, half ? low + 7 : low, 0.8, 0.8], ...(lv >= 3 ? ([[0.5, low + 12, 0.3, 0.45]] as Step) : [])],
  slow: (low, half) => (half ? [] : [[0, low, 1.8, 0.85]]),
  // On foot: every beat a note, and the last of them a step before the next chord.
  stroll: (low, half, lv, next, beside) => (half ? [[0, low + 7, 0.9, 0.7], ...(lv >= 2 && next !== null && next !== low ? ([[0.5, beside(next, next > low ? -1 : 1), 0.4, 0.46]] as Step) : [])] : [[0, low, 0.9, 0.85]]),
  three: (low, half) => (half ? [[0.5, low + 7, 0.42, 0.62]] : [[0, low, 0.7, 0.85], [0.75, low, 0.2, 0.5]]),
  oct: (low, half, lv) => [[0, low, 0.42, 0.8], ...(lv >= 1 || !half ? ([[0.5, low + 12, 0.3, 0.46]] as Step) : [])],
  drone: (low, half) => (half ? [] : [[0, low, 1.9, 0.8], [0, low + 7, 1.9, 0.34]]),
} satisfies Record<string, (low: number, half: number, lv: number, next: number | null, beside: (m: number, by: 1 | -1) => number) => Step>;
export type WalkName = keyof typeof WALK;

// Behind the singer. curl: the four notes of a broken chord by sixteenths, over two beats (0 the lowest); chop: short chords beside
// the beat, from the second level, and from the fourth.
type Chop = { by: Plucked; two: string; four: string };
type Troupe = {
  id: string;
  lead: [verse: Singer, refrain: Singer];
  shy: Plucked; // plays the melody before anybody else dares, and goes on under it
  along: Singer; // goes with it, a third or so below
  air: Singer; // holds long notes over it the second time round
  by: Plucked;
  low: number; // the lowest note of the broken chords
  aside: number; // how far from the middle whoever breaks them sits, when it is the singer's own twin
  curls: string[];
  chops: Chop[];
  pad: "pno" | "str" | "sho" | "open" | ""; // who holds the harmony; open: nobody, two strings of the shamisen that are never stopped
  swell: "str" | "sho" | ""; // and who joins in from the third level
  calm: boolean; // one harmony to the bar, not two
  grooves: (GrooveName | "own")[];
  walks: WalkName[];
  pace: number;
  keys: number[];
  tap: Plucked; // the note of one's own hand
  loud: number; // so that none of them is louder than another
};
const TROUPES: Troupe[] = [
  // The festival on the river, as it was the first night.
  {
    id: "matsuri", lead: ["shaku", "shaku"], shy: "koto", along: "str", air: "kokyu", by: "koto", low: 55, aside: 0, curls: ["1.2.3.2.", "0.2.1.3."], chops: [{ by: "sham", two: "..x...x.", four: "..xx..xx" }],
    pad: "pno", swell: "str", calm: false, grooves: ["own"], walks: ["pop", "three"], pace: 1, keys: [0], tap: "koto", loud: 1,
  },
  // Shamisen, and snow against the shutters: no chords at all, only two open strings that go on sounding under everything.
  {
    id: "tsugaru", lead: ["sham", "sham"], shy: "sham", along: "sham", air: "fue", by: "koto", low: 45, aside: 0, curls: ["0.......", "0...2..."], chops: [{ by: "koto", two: "......x.", four: "..x...x." }],
    pad: "open", swell: "", calm: false, grooves: ["gallop"], walks: ["oct", "fest"], pace: 1.13, keys: [0, 2], tap: "sham", loud: 0.83,
  },
  // Late, by one lamp: a piano, and strings when it gets to the heart of it.
  {
    id: "yowa", lead: ["pno", "str"], shy: "pno", along: "kokyu", air: "bell", by: "pno", low: 45, aside: 0, curls: ["0.1.2.3.", "0.2.3.2."], chops: [{ by: "bell", two: ".......x", four: "...x...x" }],
    pad: "str", swell: "", calm: true, grooves: ["half"], walks: ["slow", "drone"], pace: 0.84, keys: [-1, 1], tap: "pno", loud: 0.95,
  },
  // Before the shrine: a flute over little bells, reeds that breathe in and out, and a zither that rolls its strings.
  {
    id: "kagura", lead: ["shaku", "fue"], shy: "koto", along: "koto", air: "sho", by: "koto", low: 55, aside: 0, curls: ["0123....", "3210...."], chops: [{ by: "sham", two: "........", four: "......x." }],
    pad: "sho", swell: "sho", calm: false, grooves: ["kagura"], walks: ["drone", "fest"], pace: 0.9, keys: [-2, 0], tap: "koto", loud: 1.08,
  },
  // A bow on three strings, in a boat, with a koto and a shamisen: the three who have always played together.
  {
    id: "kokyu", lead: ["kokyu", "kokyu"], shy: "pizz", along: "shaku", air: "str", by: "koto", low: 55, aside: 0, curls: ["0.1.2.3.", "..1.3.2."], chops: [{ by: "sham", two: "..x..x..", four: "..x..x.x" }],
    pad: "", swell: "str", calm: false, grooves: ["sway"], walks: ["three", "stroll"], pace: 0.93, keys: [0, 1], tap: "pizz", loud: 1.07,
  },
  // A box with a handle: one comb for the tune and for what goes under it.
  {
    id: "suzu", lead: ["bell", "bell"], shy: "bell", along: "pizz", air: "shaku", by: "bell", low: 62, aside: 0, curls: ["0.2.1.2.", "3.2.1.2."], chops: [{ by: "pizz", two: "..x...x.", four: "..x.x.x." }],
    pad: "", swell: "", calm: false, grooves: ["toy"], walks: ["oct", "stroll"], pace: 1.08, keys: [0, 2], tap: "bell", loud: 1.32,
  },
  // Two kotos that know each other well, one on either side.
  {
    id: "nikin", lead: ["koto", "koto"], shy: "koto", along: "koto", air: "shaku", by: "koto", low: 50, aside: 0.8, curls: [".2.3.2.1", "0.2.1.3."], chops: [{ by: "pizz", two: "...x..x.", four: "...x.xx." }],
    pad: "", swell: "str", calm: false, grooves: ["sway", "slow"], walks: ["stroll", "slow"], pace: 0.97, keys: [0, 2], tap: "koto", loud: 0.8,
  },
];
export type Dress = Omit<Troupe, "curls" | "chops" | "grooves" | "walks" | "keys" | "pace"> & {
  curl: [string, string]; // the usual, and another one while one waits, or the second time round
  chop: Chop;
  groove: GrooveName;
  walk: WalkName;
  bridge: "drop" | "half" | "build"; // before the refrain
  fill: number;
  third: boolean; // whoever goes along sings another line, not the same
  colour: boolean; // chords of four notes
};
// A band that nobody has dressed.
export const PLAIN = (s: Song): Dress => ({ ...TROUPES[0], air: "str", curl: s.groove === "slow" ? ["0.1.2.3.", "0.1.2.3."] : ["1.2.3.2.", "1.2.3.2."], chop: { by: "sham", two: s.groove === "slow" ? "........" : "..x...x.", four: s.groove === "slow" ? "........" : "..xx..xx" }, groove: s.groove, walk: s.groove, bridge: "build", fill: 0, third: false, colour: false });

const dice = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const seedOf = (s: string) => [...s].reduce((a, c) => (Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

// ---- The second time round ----
const LIKE: Record<string, string[]> = { C: ["Am", "Em"], Am: ["F", "C"], F: ["Dm", "Am"], Dm: ["F"], Em: ["G", "C"], G: ["Em"] };
// How well a chord goes with what is sung over it: a long note on one of its own is good, one right beside them hurts.
export function fits(ch: string, ns: Note[], from: number, to = from + 2) {
  let sum = 0;
  for (const n of ns) {
    const len = Math.min(to, n.at + n.len) - Math.max(from, n.at);
    if (len <= 0) continue;
    const near = Math.min(...CHORD[ch].map((c) => Math.abs(((n.m - c + 6) % 12 + 12) % 12 - 6)));
    sum += len * (near === 0 ? 1 : near === 1 ? -1.6 : 0) * (n.at % 1 === 0 ? 1 : 0.6);
  }
  return sum;
}
function turned(p: Phrase, close: boolean, scale: number[], rnd: () => number): Phrase {
  const ns = notesOf(p.m), ch = p.ch.split(" ");
  // One or two chords give way to a relative, never the one it began with, nor any where the phrase comes home.
  for (const i of rnd() < 0.5 ? [2, 1] : [1, 2]) {
    if (close || rnd() < 0.3) continue;
    const have = fits(ch[i], ns, i * 2), better = (LIKE[ch[i]] ?? []).filter((c) => c !== ch[i - 1] && c !== ch[i + 1] && fits(c, ns, i * 2) >= Math.max(0.5, have - 0.8));
    if (better.length) (ch[i] = better[Math.floor(rnd() * better.length)]);
  }
  // And the singer, who knows it now, fills a gap or turns a long note.
  let left = 3;
  const out: Note[] = [];
  ns.forEach((n, i) => {
    const next = ns[i + 1], gap = next ? next.m - n.m : 0, sharp = [n, next].some((q) => q && [1, 3, 6, 8, 10].includes(q.m % 12));
    const legato = !!next && Math.abs(n.at + n.len - next.at) < 0.01;
    if (left && !sharp && legato && n.len === 1 && Math.abs(gap) >= 3 && Math.abs(gap) <= 5 && rnd() < 0.6) {
      left--;
      out.push({ ...n, len: 0.5 }, { m: stepped(gap > 0 ? n.m : next.m, 1, scale), at: n.at + 0.5, len: 0.5 });
    } else if (left && !sharp && n.len >= 2 && rnd() < 0.5) {
      left--;
      out.push({ ...n, len: n.len - 1 }, { m: stepped(n.m, 1, scale), at: n.at + n.len - 1, len: 0.25 }, { ...n, at: n.at + n.len - 0.75, len: 0.75 });
    } else out.push(n);
  });
  return { ch: ch.join(" "), m: written(out) };
}

// The notes a tune is made of, without those it only touches once or twice.
function scaleOf(form: Phrase[]) {
  const n = Array<number>(12).fill(0);
  for (const p of form) for (const x of notesOf(p.m)) n[x.m % 12]++;
  return n.flatMap((k, i) => (k > 3 ? [i] : []));
}
// Two harmonies to the bar become one: the one that goes better with all that is sung in it. Where neither goes with every long note, and
// where the song comes home, both stay.
function calmed(p: Phrase, home = false): Phrase {
  if (home) return p;
  const ns = notesOf(p.m), c = p.ch.split(" ");
  const rubs = (ch: string, from: number) => ns.some((n) => n.len >= 1 && n.at < from + 4 && n.at + n.len > from && CHORD[ch].some((x) => [1, 11].includes((((n.m - x) % 12) + 12) % 12)));
  const bar = (i: number) => {
    const [good] = [c[i], c[i + 1]].filter((ch) => !rubs(ch, i * 2)).sort((x, y) => fits(y, ns, i * 2, i * 2 + 4) - fits(x, ns, i * 2, i * 2 + 4));
    return good ? [good, good] : [c[i], c[i + 1]];
  };
  return { ch: [...bar(0), ...bar(2)].join(" "), m: p.m };
}

// The song for so many times played, on such a day. Once it is made it stays the same one.
const made = new Map<string, Song>();
export function dress(s: Song, played: number, day: string, salt = 0): Song {
  const id = `${s.id}|${played}|${day}|${salt}`, was = made.get(id);
  if (was) return was;
  const rnd = dice(seedOf(id)), pick = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];
  const T = TROUPES[(((played * 3 + salt) % TROUPES.length) + TROUPES.length) % TROUPES.length], g = pick(T.grooves);
  const { curls, chops, grooves: _g, walks, keys, pace, ...rest } = T, own = scaleOf(s.form), last = s.form.length - 1, as = (p: Phrase, i: number) => (T.calm ? calmed(p, i >= last) : p);
  const two = pick(curls), how: Dress = {
    ...rest, curl: [two, curls.find((c) => c !== two) ?? two], chop: pick(chops), groove: g === "own" ? s.groove : g, walk: g === "own" && s.groove !== "pop" ? s.groove : pick(walks),
    bridge: pick(["drop", "half", "build"] as const), fill: Math.floor(rnd() * 5), third: true, colour: rnd() < 0.6,
  };
  // Who has heard all of them once gets even the first time round a little turned here and there.
  const again = s.form.map((p, i) => as(turned(p, i === last || i % 4 === 3, own, rnd), i)), form = s.form.map((p, i) => (played >= 5 && rnd() < 0.4 ? again[i] : as(p, i)));
  const out: Song = {
    ...s, how, form, again, key: s.key + pick(keys), bpm: Math.round(Math.min(138, Math.max(80, s.bpm * pace * (0.985 + rnd() * 0.03)))), swing: s.swing ?? (how.groove === "toy" ? 0.1 : undefined),
  };
  made.set(id, out);
  return out;
}
