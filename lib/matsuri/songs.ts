// The songs of the festival. A phrase is two bars: four chords, two beats each, and the melody over them. A right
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
  // From here on tunes that are long out of copyright.
  {
    id: "sakura", name: "さくらさくら", bpm: 88, key: -2, groove: "slow", lift: [5, 7],
    form: [
      p("Am Am Am Am", "a5 a5 b5:2 a5 a5 b5:2"),
      p("Am Am Dm Dm", "a5 b5 c6 b5 a5 b5:.5 a5:.5 f5:2"),
      p("Am Am E E", "e5 c5 e5 f5 e5 e5:.5 c5:.5 b4:2"),
      p("Am Am Dm Dm", "a5 b5 c6 b5 a5 b5:.5 a5:.5 f5:2"),
      p("Am Am E E", "e5 c5 e5 f5 e5 e5:.5 c5:.5 b4:2"),
      p("Am Am Am Am", "a5 a5 b5:2 a5 a5 b5:2"),
    ],
    end: p("Am Dm E E", "e5 f5 b5:.5 a5:.5 f5 e5:4"),
  },
  {
    id: "kojo", name: "荒城の月", bpm: 84, key: -3, groove: "slow", lift: [4, 6],
    form: [
      p("Am Am Am Am", "e5 e5 a5 b5 c6 b5 a5:2"),
      p("Dm Am E E", "f5 f5 e5 d5 e5:4"),
      p("Am Am Am Am", "e5 e5 a5 b5 c6 b5 a5:2"),
      p("Dm E Am Am", "f5 d5 e5:1.5 e5:.5 a4:3 r"),
      p("Am Am Dm Am", "c6 c6 b5 a5 f5 f5 e5:2"),
      p("Dm Dm E E", "d5 d5 e5 f5 e5:4"),
      p("Am Am Am Am", "e5 e5 a5 b5 c6 b5 a5:2"),
    ],
    end: p("Dm E Am Am", "f5 d5 e5:1.5 e5:.5 a4:4"),
  },
  {
    id: "jingle", name: "ジングルベル", bpm: 132, key: 0, groove: "pop", lift: [4, 7],
    form: [
      p("C C C C", "e5 e5 e5:2 e5 e5 e5:2"),
      p("C C C C", "e5 g5 c5:1.5 d5:.5 e5:4"),
      p("F F C C", "f5 f5 f5:1.5 f5:.5 f5 e5 e5 e5:.5 e5:.5"),
      p("D D G G", "e5 d5 d5 e5 d5:2 g5:2"),
      p("C C C C", "e5 e5 e5:2 e5 e5 e5:2"),
      p("C C C C", "e5 g5 c5:1.5 d5:.5 e5:4"),
      p("F F C C", "f5 f5 f5:1.5 f5:.5 f5 e5 e5 e5:.5 e5:.5"),
    ],
    end: p("G G C C", "g5 g5 f5 d5 c5:4"),
  },
  {
    id: "hotaru", name: "蛍の光", bpm: 92, key: 2, groove: "slow", lift: [4, 7],
    form: [
      p("C C G G", "c5:1.5 c5:.5 c5 e5 d5:1.5 c5:.5 d5 e5"),
      p("C C F F", "c5:1.5 c5:.5 e5 g5 a5:3 a5"),
      p("C C G G", "g5:1.5 e5:.5 e5 c5 d5:1.5 c5:.5 d5 e5"),
      p("F G C C", "c5:1.5 a4:.5 a4 g4 c5:3 a5"),
      p("C C G G", "g5:1.5 e5:.5 e5 c5 d5:1.5 c5:.5 d5 a5"),
      p("C C F F", "g5:1.5 e5:.5 e5 g5 a5:3 c6"),
      p("C C G G", "g5:1.5 e5:.5 e5 c5 d5:1.5 c5:.5 d5 e5"),
    ],
    end: p("F G C C", "c5:1.5 a4:.5 a4 g4 c5:4"),
  },
];
export const songById = (id: string) => SONGS.find((s) => s.id === id) ?? SONGS[0];

// Tonight's song: the festival's own on the first nights, a new one each time after, and the season's on its days.
export function songFor(played: number, day: string): Song {
  const md = day.slice(5);
  const season = md >= "12-20" && md <= "12-25" ? "jingle" : md >= "12-28" && md <= "12-31" ? "hotaru" : md >= "03-20" && md <= "04-12" ? "sakura" : md >= "09-10" && md <= "09-30" ? "tsukiusagi" : "";
  if (season && played % 3 === 2) return songById(season);
  const turn = ["kotodama", "yukimi", "hayashi", "tsukiusagi", "sakura", "kojo"];
  return songById(turn[played % turn.length]);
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
