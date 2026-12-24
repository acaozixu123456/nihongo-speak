// The songs of the night, all written for it. A phrase is two bars: four chords, two beats each, and the melody over them. A right
// answer plays the next phrase, so a sitting answered quickly is a song without gaps.
//   m: "a4:.5 c5 r:2" note, octave, beats (1 when left out); r is a rest; written in C or A minor, moved by `key`.
export type Phrase = { ch: string; m: string };
export type Song = {
  id: string;
  name: string;
  bpm: number;
  key: number;
  groove: "pop" | "fest" | "slow";
  swing?: number; // how late the second eighth comes, in beats
  form: Phrase[]; // the whole song once
  lift: number[]; // phrases from here on are the refrain
  end: Phrase;
};
const p = (ch: string, m: string): Phrase => ({ ch, m });

export const SONGS: Song[] = [
  {
    id: "senba", name: "千羽", bpm: 104, key: -2, groove: "pop", lift: [8, 12],
    form: [
      p("Am F C G", "e5:1.5 d5:.5 c5 d5 e5 g5:.5 e5:.5 d5:2"),
      p("Am F C G", "e5:1.5 d5:.5 c5 a4 c5 d5:.5 e5:.5 d5:2"),
      p("F G Em Am", "a5:1.5 g5:.5 d5 e5:.5 g5:.5 g5 e5:.5 d5:.5 c5:2"),
      p("Dm F G G", "d5 e5:.5 f5:.5 a5 g5:.5 f5:.5 g5:1.5 a5:.5 b5:2"),
      p("F F G G", "c6:1.5 b5:.5 a5 g5 b5:1.5 a5:.5 g5 d5"),
      p("Em Em Am Am", "g5:1.5 a5:.5 b5 g5 c6:3 r"),
      p("Dm Dm Em Em", "f5 a5 d6 c6:.5 a5:.5 b5 g5 e5 g5"),
      p("F F G G", "a5:1.5 b5:.5 c6 a5 d6:1.5 c6:.5 b5 d6"),
      p("F G Em Am", "c6 e6 d6:1.5 c6:.5 b5 g5:.5 b5:.5 c6:2"),
      p("Dm G C C", "a5 d6:.5 c6:.5 b5:.5 a5:.5 b5:.5 d6:.5 c6:1.5 g5:.5 g5:2"),
      p("F G Em Am", "c6 e6 d6:1.5 c6:.5 b5 d6:.5 b5:.5 c6 e6"),
      p("Dm G C C", "f6 e6:.5 d6:.5 d6 b5:.5 d6:.5 c6:3 r"),
    ],
    end: p("F G C C", "c6 d6 e6:.5 d6:.5 b5 c6:4"),
  },
  {
    id: "kotodama", name: "言霊祭", bpm: 108, key: -3, groove: "pop", lift: [8, 12],
    form: [
      p("Am Am F G", "a4:.5 c5:.5 d5:.5 e5 d5:.5 c5:.5 a4:.5 c5 d5:.5 c5:.5 d5:2"),
      p("C G Am Am", "e5 g5:.5 e5:.5 d5 c5:.5 d5:.5 a4:3 r"),
      p("F G Em Am", "a4:.5 c5:.5 d5:.5 c5:.5 d5:.5 e5:.5 g5 e5 d5:.5 c5:.5 a4:2"),
      p("Dm Am F G", "d5 e5:.5 d5:.5 c5 a4:.5 g4:.5 a4 c5 d5:2"),
      p("F F G G", "c5:1.5 c5:.5 d5 c5 d5:1.5 d5:.5 e5 d5"),
      p("Em Em Am Am", "e5:1.5 e5:.5 g5 e5 a5:2 g5 e5"),
      p("Dm Dm Em Em", "f5 e5:.5 d5:.5 a4 d5 g5 e5:.5 d5:.5 b4 e5"),
      p("F F G G", "a5:1.5 g5:.5 e5 c5 d5 e5 g5:2"),
      p("F G Em Am", "a5 c6 b5:.5 a5:.5 g5 g5 e5:.5 g5:.5 a5:2"),
      p("F G C C", "a5 c6 d6:.5 c6:.5 b5 c6 g5 e5:2"),
      p("F G Em Am", "a5 c6 b5:.5 a5:.5 g5 g5:.5 a5:.5 b5:.5 d6:.5 c6:2"),
      p("F G Am Am", "d6 c6:.5 a5:.5 b5 g5 a5:3 r"),
    ],
    end: p("F G C C", "a5 b5 d6 b5 c6:4"),
  },
  {
    id: "yukimi", name: "雪見橋", bpm: 94, key: -5, groove: "slow", lift: [8, 12],
    form: [
      p("C G Am Em", "e5 d5:.5 e5:.5 g5 d5 c5 e5 b4:2"),
      p("F C F G", "a4 c5 e5 g5 a5 g5:.5 e5:.5 d5:2"),
      p("C G Am Em", "e5 d5:.5 e5:.5 g5 d5 e5:.5 d5:.5 c5 g4:2"),
      p("F G C C", "a4 c5 d5:.5 e5:.5 d5 c5:3 r"),
      p("Am Em F C", "c6:1.5 b5:.5 g5 e5 f5:.5 g5:.5 a5 g5:2"),
      p("Dm Am F G", "f5 e5:.5 d5:.5 e5 c5 a4 c5 d5:2"),
      p("Am Em F C", "c6:1.5 b5:.5 g5 b5 a5:.5 b5:.5 c6 g5:2"),
      p("Dm Em F G", "f5 a5 g5:.5 f5:.5 e5 a5 c6 b5 d6"),
      p("C G Am Em", "e6:1.5 d6:.5 b5 g5 a5 c6 b5:2"),
      p("F C Dm G", "a5 c6 g5 e5 f5:.5 g5:.5 a5 d5:2"),
      p("C G Am Em", "e6:1.5 d6:.5 b5 d6 c6:.5 b5:.5 a5 g5:2"),
      p("F G C C", "a5 c6 d6:.5 e6:.5 d6 c6:3 r"),
    ],
    end: p("F G C C", "a5 c6 d6 b5 c6:4"),
  },
  {
    id: "hayashi", name: "夜宮囃子", bpm: 126, key: -5, groove: "fest", swing: 0.12, lift: [8, 12],
    form: [
      p("C C Am G", "g5:.5 g5:.5 a5:.5 g5:.5 e5 g5 a5:.5 a5:.5 g5:.5 e5:.5 d5:2"),
      p("C C F G", "e5:.5 e5:.5 g5:.5 e5:.5 d5 c5 a4:.5 c5:.5 d5:.5 e5:.5 d5:2"),
      p("C C Am C", "g5:.5 g5:.5 a5:.5 g5:.5 e5 g5 c6:.5 c6:.5 a5:.5 g5:.5 a5 g5"),
      p("Dm G C C", "d5:.5 e5:.5 d5:.5 c5:.5 d5 g5 c5:3 r"),
      p("F C F G", "a5 a5 g5:.5 e5:.5 g5 a5 a5 g5:.5 e5:.5 d5"),
      p("F C Am G", "a5 c6 g5:.5 a5:.5 g5 e5:.5 d5:.5 e5:.5 g5:.5 d5:2"),
      p("F C F G", "a5 a5 g5:.5 e5:.5 g5 a5 a5 g5:.5 e5:.5 d5"),
      p("F G Am G", "a5:.5 c6:.5 a5:.5 g5:.5 b5 d6 c6 a5 b5 d6"),
      p("F G Em Am", "c6 c6:.5 a5:.5 d6 b5 b5:.5 g5:.5 e5:.5 g5:.5 a5:2"),
      p("F G C C", "c6 c6:.5 a5:.5 d6 b5 c6:.5 d6:.5 c6:.5 a5:.5 g5:2"),
      p("F G Em Am", "c6 c6:.5 a5:.5 d6 b5 b5:.5 g5:.5 b5:.5 d6:.5 c6:2"),
      p("F G C C", "a5:.5 c6:.5 d6:.5 c6:.5 b5:.5 d6:.5 e6:.5 d6:.5 c6:3 r"),
    ],
    end: p("F G C C", "a5:.5 c6:.5 d6:.5 c6:.5 b5 d6 c6:4"),
  },
  {
    id: "tsukiusagi", name: "月うさぎ", bpm: 102, key: -7, groove: "pop", lift: [8, 12],
    form: [
      p("Am F G C", "e5:.5 e5:.5 a5:.5 g5 e5:.5 c5 d5:.5 e5:.5 d5:.5 b4:.5 c5:2"),
      p("Am F G Em", "a4:.5 c5:.5 e5:.5 e5 d5:.5 c5 b4:.5 d5:.5 g5:.5 d5:.5 e5:2"),
      p("Am F G C", "e5:.5 e5:.5 a5:.5 c6 a5:.5 g5 b5:.5 a5:.5 g5:.5 d5:.5 e5:2"),
      p("Dm E Am Am", "f5 e5:.5 d5:.5 e5 g#4 a4:3 r"),
      p("F G C Am", "a5 g5:.5 f5:.5 g5 d5 e5:.5 f5:.5 g5 e5:2"),
      p("Dm G E E", "f5 a5 b5 a5:.5 g5:.5 g#5 b5 e5:2"),
      p("F G C Am", "c6 b5:.5 a5:.5 b5 g5 g5:.5 a5:.5 c6 a5:2"),
      p("Dm F G G", "d6 c6:.5 a5:.5 c6 a5 b5 c6 d6:2"),
      p("F G Em Am", "e6:1.5 d6:.5 d6:.5 c6:.5 b5 g5:.5 b5:.5 d6 c6:2"),
      p("Dm G C E", "f5:.5 a5:.5 c6 b5:.5 a5:.5 g5 c6 e6 d6:.5 b5:.5 g#5"),
      p("F G Em Am", "e6:1.5 d6:.5 d6:.5 e6:.5 g6 e6:.5 d6:.5 b5 c6:2"),
      p("Dm E Am Am", "d6 c6:.5 a5:.5 b5 g#5 a5:3 r"),
    ],
    end: p("Dm E Am Am", "d6 c6 b5 g#5 a5:4"),
  },
];
export const songById = (id: string) => SONGS.find((s) => s.id === id) ?? SONGS[0];

// Tonight's song: the crane's own on the first night, another one each time after.
export function songFor(played: number, day: string): Song {
  if (day.slice(5) >= "09-10" && day.slice(5) <= "09-30" && played % 3 === 2) return songById("tsukiusagi");
  return SONGS[played % SONGS.length];
}

// The song told in n phrases: whole times through, a first few phrases to make up the number, and the ending last.
export function phrasesFor(s: Song, n: number): { p: Phrase; lift: boolean; first: boolean }[] {
  const len = s.form.length;
  const body = Math.max(0, n - 1);
  const head = body % len;
  const at = (i: number) => ({ p: s.form[i], lift: i >= s.lift[0] && i < s.lift[1], first: i % 4 === 0 });
  const out = Array.from({ length: head }, (_, i) => at(i));
  for (let i = head; i < body; i++) out.push(at((i - head) % len));
  return n ? [...out, { p: s.end, lift: true, first: false }] : [];
}
