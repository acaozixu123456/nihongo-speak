// 歌. What is said on a trip over the sea becomes a song. Every form is a small figure of two beats that moves the way it means:
// ない falls, て stays open, た comes to rest, 命令 is one blow of the drum. On the way each is heard as soon as it is said; on the
// way home all of them follow one another, with bass and drums, and each word is sung by the very voice that said it.
import type { FormId } from "../verbs-model";
import type { Band } from "./band";
import { listen, octaves, sing, type Sung, type Voice } from "./sing";
import type { Song } from "./songs";

export const SLOT = 2; // beats for each
export const LEGS = 8;
type Player = "koto" | "shaku" | "str" | "pno" | "sham" | "bell" | "pizz" | "bass";
type Figure = { by: Player; n: [at: number, step: number, len: number][]; hits?: [at: number, drum: string, vol: number][] }; // step: of the scale, from the root of the chord up
const FIGURES: Record<FormId, Figure> = {
  dic: { by: "koto", n: [[0, 0, 1], [1, 4, 1]] },
  nai: { by: "shaku", n: [[0, 4, 0.5], [0.5, 2, 0.5], [1, 0, 1]] },
  te: { by: "koto", n: [[0, 0, 0.5], [0.5, 2, 0.5], [1, 4, 1]] },
  ta: { by: "pno", n: [[0, 2, 0.5], [0.5, 1, 0.5], [1, 0, 0.75]], hits: [[1.5, "clap", 0.34]] },
  masu: { by: "pno", n: [[0, 4, 0.5], [0.5, 2, 0.5], [1, 4, 1]] },
  tai: { by: "str", n: [[0, 0, 0.5], [0.5, 7, 1], [1.5, 4, 0.5]] },
  pot: { by: "bell", n: [[0, 0, 0.5], [0.5, 2, 0.25], [0.75, 4, 0.25], [1, 7, 1]] },
  vol: { by: "sham", n: [[0, 4, 0.5], [0.5, 4, 0.5], [1, 7, 1]], hits: [[0.5, "taikoH", 0.3]] },
  imp: { by: "bass", n: [[0, 0, 1.6]], hits: [[0, "taikoL", 0.8], [0, "tom", 0.4]] },
  ba: { by: "pizz", n: [[0, 0, 0.75], [0.75, 2, 0.25], [1, 3, 0.5], [1.5, 2, 0.5]] },
  ren: { by: "koto", n: [[0, 2, 0.5], [0.5, 4, 0.5], [1, 2, 0.5], [1.5, 4, 0.5]] },
  pass: { by: "str", n: [[0, 7, 0.5], [0.5, 4, 0.5], [1, 2, 0.5], [1.5, 0, 0.5]] },
  caus: { by: "sham", n: [[0, 0, 0.5], [0.5, 0, 0.5], [1, 4, 0.5], [1.5, 4, 0.5]], hits: [[0, "taikoL", 0.3]] },
};
const NAMES = ["C", "Dm", "Em", "F", "G", "Am"], SCALE = [0, 2, 4, 5, 7, 9, 11];
// The harmony under it, two beats a chord, as steps of the scale; after the last one it comes home to C.
const WAYS = [[3, 4, 2, 5, 1, 4, 5, 4], [0, 4, 5, 2, 3, 0, 1, 4], [5, 3, 0, 4, 5, 3, 1, 4], [3, 2, 1, 0, 3, 4, 5, 4]];
const note = (step: number) => 60 + 12 * Math.floor(step / 7) + SCALE[((step % 7) + 7) % 7];
export type Line = { at: number; len: number; midi: number }[]; // in beats

export class Uta {
  readonly bpm: number;
  readonly key: number;
  readonly chords: number[];
  readonly said: (FormId | null)[] = Array(LEGS).fill(null);
  readonly own: boolean[] = Array(LEGS).fill(false); // whether that is really what was said, or only what would have been right
  private voices: (Voice | null)[] = Array(LEGS).fill(null);
  private sung: (Float32Array<ArrayBuffer> | null)[] = Array(LEGS).fill(null);
  private choir: Float32Array<ArrayBuffer>[] = [];
  private at0 = 0; // when its first beat falls, once it is played
  private next = 0; // on the way: when the next beat falls that hasn't been written yet, 0 as long as nobody has said anything
  private beats = 0;
  private slot = 0;
  constructor(private band: () => Band | null, seed: number) {
    this.bpm = 108 + (seed % 3) * 4;
    this.key = [-5, -3, -2, 0, 2][Math.floor(seed / 3) % 5];
    this.chords = WAYS[Math.floor(seed / 15) % WAYS.length];
  }
  get spb() {
    return 60 / this.bpm;
  }
  // The figure of each, as near as can be to where the last one ended.
  line(slots = this.said): Line[] {
    let last = 72;
    return slots.map((f, i) => {
      if (!f) return [];
      const n = FIGURES[f].n.map(([at, step, len]) => ({ at, len, midi: note(this.chords[i] + step) })), mean = n.reduce((a, q) => a + q.midi, 0) / n.length;
      const up = [-12, 0, 12].map((o) => [Math.abs(n[0].midi + o - last) + 1.6 * Math.max(0, Math.abs(mean + o - 71) - 5), o]).sort((a, b) => a[0] - b[0])[0][1];
      n.forEach((q) => (q.midi += up));
      last = n[n.length - 1].midi;
      return n;
    });
  }
  // ---- On the way ----
  // It has been said: its figure begins with the next half beat, soft enough for a mic that is open.
  take(slot: number, f: FormId, own: boolean, loud: number) {
    this.said[slot] = f;
    this.own[slot] = own;
    this.slot = slot;
    const b = this.band();
    if (!b) return;
    const now = b.ctx.currentTime, half = this.spb / 2;
    if (!this.next) (this.next = now + 0.06), (this.beats = 0);
    if (!own) return;
    const at = this.next - Math.floor((this.next - now - 0.03) / half) * half, F = FIGURES[f];
    for (const q of this.line()[slot]) b.play(F.by === "bass" ? "koto" : F.by, q.midi + this.key, at + q.at * this.spb, Math.max(0.5, q.len * this.spb), 0.5 * loud, "fx");
    for (const [t, d, v] of F.hits ?? []) b.drum(d, v * loud, at + t * this.spb);
  }
  // Whatever else is plucked on the way is a note of the chord that is reached, on a quarter of a beat.
  pluck(midi: number, vol: number) {
    const b = this.band();
    if (!b) return;
    const root = this.chords[Math.min(this.slot, LEGS - 1)], tones = [0, 2, 4, 7, 9, 11, 14].flatMap((s) => [note(root + s) - 12, note(root + s)]).map((m) => m + this.key), q = this.spb / 4, now = b.ctx.currentTime;
    const at = this.next ? this.next - Math.floor((this.next - now - 0.008) / q) * q : now;
    b.twang(tones.reduce((a, m) => (Math.abs(m - midi) < Math.abs(a - midi) ? m : a)), vol, at);
  }
  // Between two of them the band waits on that chord, very quietly; still: not even that.
  step(still: boolean) {
    const b = this.band();
    if (!b || !this.next || (this.at0 && this.next > this.at0 - this.spb / 2)) return;
    const now = b.ctx.currentTime, s = this.spb;
    if (this.next < now - 0.1) this.next = now + 0.05;
    while (this.next < now + 0.18) {
      const t = this.next, r = note(this.chords[this.slot]) + this.key, two = this.beats % 2;
      if (!still) {
        if (!two) for (const [i, k] of [0, 2, 4].entries()) b.play("pno", note(this.chords[this.slot] + k) + this.key - (k > 2 ? 12 : 0), t + i * 0.012, s * 1.9, 0.2);
        b.play("bass", r - 24 + (two ? 7 : 0), t, s * 0.9, two ? 0.34 : 0.5);
        for (const [i, k] of (two ? [7, 4] : [0, 4]).entries()) b.play("koto", note(this.chords[this.slot] + k) + this.key, t + (i * s) / 2, 0.8, 0.2);
        for (let i = 0; i < 4; i++) b.drum("shaker", i % 2 ? 0.05 : 0.1, t + (i * s) / 4);
        if (two) b.drum("rim", 0.12, t);
      }
      this.next += s;
      this.beats++;
    }
  }
  // ---- The voices ----
  hear(slot: number, x: Float32Array, rate: number) {
    this.voices[slot] = listen(x, rate);
    this.sung[slot] = null;
  }
  // Gets one of them ready to be sung each time it is called; false when all are.
  ready(): boolean {
    const s = this.spb, line = this.line(), i = this.voices.findIndex((v, k) => v && !this.sung[k] && line[k].length);
    const have = this.voices.filter((v): v is Voice => !!v), mids = have.map((v) => v.mid).sort((a, b) => a - b), mid = mids[mids.length >> 1] ?? 57;
    if (i >= 0) {
      const v = this.voices[i]!, tune: Sung[] = line[i].map((q) => ({ at: q.at * s, len: q.len * s, midi: q.midi + this.key }));
      // One who speaks much higher or lower than the rest, as the voice that helps out may, keeps to where it is at home.
      this.sung[i] = sing(v, tune, octaves(Math.abs(v.mid - mid) > 7 ? v.mid : mid, [71 + this.key]));
      return true;
    }
    // The last word once more, by three of that voice, on the chord that it all comes home to.
    const last = [...this.voices.keys()].reverse().find((k) => this.voices[k] && this.own[k]);
    if (last !== undefined && this.choir.length < 3) {
      const v = this.voices[last]!, m = [67, 72, 76][this.choir.length] + this.key;
      this.choir.push(sing(v, [{ at: 0, len: 3.4 * s, midi: m }], octaves(mid, [71 + this.key])));
      return true;
    }
    return false;
  }
  // ---- All of it ----
  // Begins in so many seconds, or a little later where that is on the beat. From then on `beat` tells where it has got to.
  play(secs: number) {
    const b = this.band();
    if (!b) return;
    while (this.ready());
    const s = this.spb, now = b.ctx.currentTime, lead = this.next > now ? this.next - now + Math.ceil((now + secs - this.next) / s - 0.1) * s : secs, at = (this.at0 = now + lead), line = this.line(), ch = this.chords.map((c) => NAMES[c]);
    const song: Song = { id: "uta", name: "", bpm: this.bpm, key: this.key, groove: "pop", form: [{ ch: ch.slice(0, 4).join(" "), m: "r:8" }, { ch: ch.slice(4).join(" "), m: "r:8" }], lift: [1, 2], end: { ch: "C C C C", m: "r:8" } };
    b.level = 1;
    b.start(song, lead);
    b.line([...song.form, song.end].map((p, i) => ({ p, lift: i > 0, first: true, n: i })));
    b.run();
    for (let i = 0; i < 4; i++) b.play("koto", note([4, 6, 8, 11][i]) - 12 + this.key, at - ((4 - i) * s) / 2, 0.9, 0.3 + 0.06 * i);
    for (let i = 0; i < 6; i++) b.drum(i < 4 ? "taikoH" : "taikoL", 0.16 + i * 0.07, at - ((6 - i) * s) / 4);
    line.forEach((l, i) => {
      const f = this.said[i], t = at + i * SLOT * s;
      if (!f) return;
      const F = FIGURES[f], v = this.sung[i];
      if (v) b.voice(v, t, this.own[i] ? 1 : 0.5);
      if (!this.own[i]) return;
      for (const q of l) b.play(F.by, q.midi + this.key - (F.by === "bass" ? 24 : 0), t + q.at * s, Math.max(0.35, q.len * s), v ? 0.42 : 0.8);
      for (const [q, d, vol] of F.hits ?? []) b.drum(d, vol, t + q * s);
    });
    const end = at + LEGS * SLOT * s;
    this.choir.forEach((v, i) => b.voice(v, end, i === 1 ? 0.8 : 0.5, (i - 1) * 0.5));
    for (const [i, k] of [0, 4, 7, 9, 11, 14].entries()) b.play(i > 3 ? "bell" : "koto", note(k) + this.key, end + i * 0.05, 3, 0.6 - i * 0.05);
    b.drum("taikoL", 0.8, end);
    b.fx("boomL", 0.4, { at: end });
  }
  // Enough of it.
  stop(fade = 0.5) {
    if (!this.at0) return;
    this.at0 = this.next = 0;
    this.band()?.stop(fade);
  }
  // One of them by itself.
  solo(slot: number) {
    const b = this.band(), f = this.said[slot];
    if (!b || !f) return;
    while (this.ready());
    const at = b.ctx.currentTime + 0.05, F = FIGURES[f], v = this.sung[slot];
    if (v) b.voice(v, at, 1);
    for (const q of this.line()[slot]) b.play(F.by === "bass" ? "koto" : F.by, q.midi + this.key, at + q.at * this.spb, Math.max(0.4, q.len * this.spb), v ? 0.42 : 0.8);
  }
  // Beats since it began, a little under 0 before; null as long as it isn't heard.
  get beat(): number | null {
    const b = this.band();
    return this.at0 && b && b.ctx.state === "running" ? (b.ctx.currentTime - this.at0) / this.spb : null;
  }
  // The band comes in with one more after the other. Called at every moment while it is played.
  swell(beat: number) {
    const b = this.band();
    if (!b || !this.at0) return;
    b.level = beat < 3.4 ? 1 : beat < 7.4 ? 2 : beat < 15.4 ? 3 : beat < 18 ? 4 : beat < 20 ? 1 : 0;
    if (beat > 23.5) this.stop(3);
  }
}
