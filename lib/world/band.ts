// The festival band. It never stops while a night lasts: koto, bass and drums go round on the harmony of the
// phrase just played, and a right answer brings the next phrase in on the next beat, melody and all. The longer
// the run of right answers, the more of the band joins in. Notes are handed to Web Audio a moment ahead of time,
// so what the page is doing never shakes the beat.
import { SPEC } from "./synth";
import type { Phrase, Song } from "./songs";

export type Bank = { buf: AudioBuffer; from: number };
export type Hit = { at: number; kind: "phrase" | "note" | "beat"; n: number; lift?: boolean };
type Cue = { p: Phrase; lift: boolean; first: boolean; n: number; mute?: boolean };
type FxName = keyof (typeof SPEC)["fx"] | string;

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const CHORD: Record<string, [number, number, number]> = { C: [0, 4, 7], Dm: [2, 5, 9], D: [2, 6, 9], Em: [4, 7, 11], E: [4, 8, 11], F: [5, 9, 12], G: [7, 11, 14], Am: [9, 12, 16] };
type Note = { m: number; at: number; len: number };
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

// Sixteen steps to the bar. Each line is heard from its own level up.
type Beat = [from: number, drum: string, steps: string, vol: number, until?: number][];
const GROOVE: Record<Song["groove"], Beat> = {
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
};
const HOW: Record<string, { vol: number; pan: number; wet: number; hold?: number }> = {
  koto: { vol: 1.12, pan: -0.28, wet: 0.24 }, shaku: { vol: 1.12, pan: 0.08, wet: 0.42 }, str: { vol: 0.62, pan: 0.2, wet: 0.5 }, pno: { vol: 0.72, pan: -0.08, wet: 0.26 },
  bass: { vol: 0.6, pan: 0, wet: 0.03 }, sham: { vol: 0.6, pan: 0.36, wet: 0.2 }, bell: { vol: 0.5, pan: 0.24, wet: 0.5 }, pizz: { vol: 0.6, pan: -0.36, wet: 0.35 }, choir: { vol: 0.6, pan: 0, wet: 0.55 },
  drum: { vol: 0.74, pan: 0, wet: 0.14 }, voice: { vol: 1.5, pan: 0, wet: 0.34 }, fx: { vol: 1, pan: 0, wet: 0.3 },
};
const NOTES = Object.fromEntries(Object.entries(SPEC).filter(([k]) => k !== "drum" && k !== "fx").map(([k, v]) => [k, Object.keys(v).map(Number)]));
const PENTA = [0, 2, 4, 7, 9];

export class Band {
  readonly ctx: BaseAudioContext;
  private bus: Record<string, GainNode> = {};
  private tone: BiquadFilterNode;
  private duckG: GainNode;
  private restG: GainNode;
  private hushG: GainNode;
  private musicG: GainNode;
  private song: Song | null = null;
  private tb = 0; // when the next beat not yet written falls
  private beatNo = 0; // within the phrase
  private bars = 0;
  private cur: Cue | null = null;
  private vamp = true;
  private queue: (Cue & { from: number })[] = [];
  private rushing: Cue[] | null = null;
  private rushAt = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private pads: number[] = [60, 64, 67];
  private live = new Set<AudioBufferSourceNode>();
  hits: Hit[] = [];
  level = 0; // how much of the band is playing, 0 to 4
  spb = 0.55;

  constructor(ctx: BaseAudioContext, private bank: Bank, out: AudioNode = ctx.destination) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.006;
    comp.release.value = 0.2;
    const master = ctx.createGain();
    master.gain.value = 0.7;
    comp.connect(master).connect(out);
    this.musicG = ctx.createGain();
    this.hushG = ctx.createGain();
    this.duckG = ctx.createGain();
    this.restG = ctx.createGain();
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = 15000;
    this.tone.Q.value = 0.3;
    this.tone.connect(this.duckG).connect(this.restG).connect(this.hushG).connect(this.musicG).connect(comp);
    // The open air over a river: a short tail made on the spot.
    const room = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.9);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const x = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const k = 0.75 - 0.6 * t;
        lp += (Math.random() * 2 - 1 - lp) * k;
        x[i] = lp * (1 - t) ** 3.2 * (i < 300 ? i / 300 : 1);
      }
    }
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.85;
    room.connect(wet);
    wet.connect(this.tone);
    for (const [k, h] of Object.entries(HOW)) {
      const g = ctx.createGain();
      g.gain.value = h.vol;
      let last: AudioNode = g;
      if (h.pan && "createStereoPanner" in ctx) {
        const p = ctx.createStereoPanner();
        p.pan.value = h.pan;
        g.connect(p);
        last = p;
      }
      last.connect(k === "fx" ? comp : this.tone);
      const s = ctx.createGain();
      s.gain.value = h.wet;
      last.connect(s).connect(room);
      this.bus[k] = g;
    }
  }

  private sound(inst: string, name: string, at: number, o: { vol: number; rate?: number; len?: number; soft?: number; fade?: number; pan?: number; bus?: string }) {
    const z = SPEC[inst]?.[name];
    if (!z) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank.buf;
    src.playbackRate.value = o.rate ?? 1;
    const g = this.ctx.createGain();
    const t = Math.max(at, this.ctx.currentTime);
    const full = z[1] / 1000 / (o.rate ?? 1);
    const len = Math.min(o.len ?? full, full - 0.03);
    const fade = Math.min(o.fade ?? 0.12, full - len > 0.02 ? 9 : 0.03);
    const end = Math.min(t + full, t + len + fade);
    if (o.soft) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(o.vol, t + o.soft);
    } else g.gain.setValueAtTime(o.vol, t);
    g.gain.setValueAtTime(o.vol, Math.max(t + (o.soft ?? 0), end - fade));
    g.gain.linearRampToValueAtTime(0.0001, end);
    src.connect(g);
    if (o.pan && "createStereoPanner" in this.ctx) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p).connect(this.bus[o.bus ?? inst]);
    } else g.connect(this.bus[o.bus ?? inst]);
    src.start(t, Math.max(0, this.bank.from + z[0] / 1000), end - t + 0.02);
    this.live.add(src);
    src.onended = () => {
      this.live.delete(src);
      g.disconnect();
    };
  }
  private note(inst: string, midi: number, at: number, len: number, vol: number, o: { soft?: number; fade?: number; bus?: string } = {}) {
    let best = NOTES[inst][0];
    for (const n of NOTES[inst]) if (Math.abs(n - midi) < Math.abs(best - midi)) best = n;
    this.sound(inst, String(best), at, { vol, len, rate: 2 ** ((midi - best) / 12), ...o });
  }
  fx(name: FxName, vol = 0.6, o: { at?: number; rate?: number; pan?: number; len?: number } = {}) {
    this.sound("fx", String(name), o.at ?? this.ctx.currentTime, { vol, rate: o.rate, pan: o.pan, len: o.len });
  }
  // One string plucked, heard also while the music holds its breath.
  twang(midi: number, vol = 0.5, at = this.ctx.currentTime) {
    let best = NOTES.koto[0];
    for (const n of NOTES.koto) if (Math.abs(n - midi) < Math.abs(best - midi)) best = n;
    this.sound("koto", String(best), at, { vol, len: 1.6, rate: 2 ** ((midi - best) / 12), bus: "fx" });
  }
  // Any note of any of them, at any time; bus "fx": heard also while the music holds its breath.
  play(inst: string, midi: number, at: number, len: number, vol: number, bus?: string) {
    this.note(inst, midi, at, len, vol, bus ? { bus } : {});
  }
  // Somebody sings.
  voice(x: Float32Array<ArrayBuffer>, at: number, vol: number, pan = 0, rate = 16000) {
    const buf = this.ctx.createBuffer(1, x.length, rate), src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    buf.copyToChannel(x, 0);
    src.buffer = buf;
    g.gain.value = vol;
    src.connect(g);
    if (pan && "createStereoPanner" in this.ctx) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(this.bus.voice);
    } else g.connect(this.bus.voice);
    src.start(Math.max(at, this.ctx.currentTime));
    this.live.add(src);
    src.onended = () => (this.live.delete(src), g.disconnect());
  }
  drum(name: string, vol = 0.5, at = this.ctx.currentTime, rate = 1) {
    this.sound("drum", name, at, { vol, rate });
  }

  // ---- The night ----
  start(song: Song, lead = 0.12) {
    this.song = song;
    this.spb = 60 / song.bpm;
    this.tb = this.ctx.currentTime + lead;
    this.cur = { p: song.form[0], lift: false, first: true, n: -1, mute: true };
    this.beatNo = 0;
    this.bars = 0;
    this.vamp = false;
    this.queue = [];
    this.rushing = null;
    this.hits = [];
  }
  // Keeps itself going (a page); without it, pump() is called by hand (a test).
  run() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.pump(this.ctx.currentTime + 0.2), 30);
  }
  get playing() {
    return !!this.song;
  }
  stop(fade = 0.4) {
    clearInterval(this.timer);
    this.song = null;
    this.queue = [];
    const t = this.ctx.currentTime;
    this.musicG.gain.setTargetAtTime(0, t, fade / 3);
    const old = [...this.live];
    setTimeout(() => {
      for (const s of old) try { s.stop(); } catch {}
      this.musicG.gain.cancelScheduledValues(0);
      this.musicG.gain.value = this.on ? 1 : 0;
    }, fade * 1000 + 60);
  }
  private on = true;
  music(on: boolean) {
    this.on = on;
    this.musicG.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.08);
  }
  // Under a voice; and silent while the microphone listens.
  duck(on: boolean) {
    this.duckG.gain.setTargetAtTime(on ? 0.42 : 1, this.ctx.currentTime, on ? 0.06 : 0.22);
  }
  // Not a sound for so long.
  rest(secs: number, at = this.ctx.currentTime) {
    const g = this.restG.gain;
    g.cancelScheduledValues(at);
    g.setTargetAtTime(0, at, 0.025);
    g.setTargetAtTime(1, at + secs, 0.02);
  }
  hush(on: boolean) {
    this.hushG.gain.cancelScheduledValues(0);
    this.hushG.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.07 : 0.1);
  }
  // A miss takes the brightness out of the music; the next right answer gives it back.
  dull(on: boolean) {
    this.tone.frequency.setTargetAtTime(on ? 720 : 15000, this.ctx.currentTime, on ? 0.05 : 0.25);
  }

  // The next phrase, from the next beat that leaves time for the crane to get there. Returns when the drum should
  // tear: with the phrase if that is soon (or whole: however long that takes), else on a beat of its own while the
  // last phrase finishes.
  cue(p: Phrase, lift: boolean, first: boolean, n: number, lead = 0.34, whole = false): number {
    const now = this.ctx.currentTime;
    const next = this.tb;
    const after = (t: number) => t + Math.max(0, Math.ceil((now + lead - t) / this.spb - 1e-6)) * this.spb;
    if (this.queue.length > 1) this.queue.splice(0, this.queue.length - 1);
    if (this.vamp || !this.cur || this.cur.n < 0) {
      const at = after(next);
      this.queue.push({ p, lift, first, n, from: at - 0.01 });
      return at;
    }
    const end = next + (8 - this.beatNo) * this.spb;
    this.queue.push({ p, lift, first, n, from: 0 });
    if (whole) this.queue.splice(0, this.queue.length - 1);
    return end >= now + lead && (whole || end < now + lead + this.spb * 1.6) ? end : after(next - this.spb * 2);
  }
  // Many phrases, one straight after the other.
  line(ls: { p: Phrase; lift: boolean; first: boolean; n: number }[]) {
    this.queue = ls.map((l) => ({ ...l, from: 0 }));
  }
  // Seconds until what is queued has been played out.
  get left() {
    if (!this.song || (this.vamp && !this.queue.length)) return 0;
    return this.tb - this.ctx.currentTime + ((this.vamp ? 0 : 8 - this.beatNo) + this.queue.length * 8) * this.spb;
  }
  // 连发: the refrain goes round without its melody, everything in, and each answer picks the next note of a scale.
  rush(on: boolean) {
    const s = this.song;
    if (!s) return;
    this.queue = [];
    this.rushing = on ? s.form.slice(s.lift[0], s.lift[1]).map((p, i) => ({ p, lift: true, first: i === 0, n: -2, mute: true })) : null;
    this.rushAt = 0;
    if (on) {
      const x = this.rushing!;
      this.cur = x[0];
      this.rushAt = 1;
      this.beatNo = 0;
      this.vamp = false;
      const t = this.tb - this.spb;
      for (let i = 0; i < 4; i++) this.drum(i % 2 ? "taikoH" : "taikoL", 0.35 + i * 0.09, Math.max(this.ctx.currentTime, t + (i * this.spb) / 4));
    } else this.vamp = true;
  }
  // On the next sixteenth: note k of the scale going up.
  pluck(k: number): number {
    const step = this.spb / 4;
    const t = this.tb - Math.floor((this.tb - this.ctx.currentTime - 0.012) / step) * step;
    const at = t < this.ctx.currentTime + 0.012 ? t + step : t;
    const i = k % 15;
    const up = i < 10 ? i : 18 - i;
    const m = 60 + (this.song?.key ?? 0) + 12 * Math.floor(up / 5) + PENTA[up % 5] + (this.song && this.song.key < -4 ? 12 : 0);
    this.note("koto", m, at, 1.2, 0.95);
    this.note("koto", m + 12, at, 0.9, 0.4);
    this.note("bell", m + 12, at, 0.8, 0.35);
    return at;
  }
  // Every storey of a tower has its note, the higher the higher.
  stair(floor: number, at = this.ctx.currentTime + 0.015, last = true) {
    const m = 60 + (this.song?.key ?? 0) + (this.song && this.song.key < -4 ? 12 : 0) + 12 * Math.floor(floor / 5) + PENTA[floor % 5];
    this.note("koto", m, at, last ? 1.4 : 0.6, last ? 0.9 : 0.5);
    if (last) this.note("bell", m + 12, at, 1.6, 0.5);
  }
  // A run up the stairs, which ends at this one.
  climb(floor: number) {
    for (let i = 0; i <= floor; i++) this.stair(i, this.ctx.currentTime + 0.015 + (i * this.spb) / 8, i === floor);
  }

  pump(until: number) {
    if (!this.song) return;
    const now = this.ctx.currentTime;
    // After a sleep there is nothing to catch up on: go on from here.
    if (this.tb < now - 0.05) this.tb = now + 0.06;
    while (this.tb < until) {
      this.beat(this.tb);
      this.tb += this.spb;
    }
  }

  private beat(t: number) {
    const s = this.song!;
    if (this.beatNo >= 8) {
      this.beatNo = 0;
      this.vamp = true;
    }
    if (this.vamp) {
      if (this.rushing) {
        this.cur = this.rushing[this.rushAt++ % this.rushing.length];
        this.vamp = false;
        this.beatNo = 0;
      } else if (this.queue.length && t >= this.queue[0].from) {
        this.cur = this.queue.shift()!;
        this.vamp = false;
        this.beatNo = 0;
        this.hits.push({ at: t, kind: "phrase", n: this.cur.n, lift: this.cur.lift });
      }
    } else if (this.cur && this.cur.n === -1 && this.queue.length && t >= this.queue[0].from) {
      // The few bars before the first answer give way at once.
      this.cur = this.queue.shift()!;
      this.beatNo = 0;
      this.hits.push({ at: t, kind: "phrase", n: this.cur.n, lift: this.cur.lift });
    }
    const c = this.cur!;
    const b = this.beatNo;
    // While nobody answers, the last bar's harmony goes round.
    const inBar = b % 4;
    const chords = c.p.ch.split(" ");
    const ch = chords[this.vamp ? 2 + (inBar >> 1) : b >> 1];
    const lv = this.rushing ? 4 : Math.min(4, this.level + (c.lift && this.level > 0 && !this.vamp ? 1 : 0));
    this.back(t, ch, inBar, lv, s, c, b);
    if (!this.vamp && !c.mute) for (const n of notesOf(c.p.m)) if (n.at >= b && n.at < b + 1) this.sing(t + this.late(n.at - b, s) * this.spb, n, lv, s, c.n);
    this.hits.push({ at: t, kind: "beat", n: this.bars++ });
    if (this.hits.length > 400) this.hits.splice(0, 200);
    this.beatNo++;
  }
  private late = (x: number, s: Song) => (s.swing && x >= 0.45 && x <= 0.55 ? x + s.swing : x);

  private sing(t: number, n: Note, lv: number, s: Song, k: number) {
    const m = n.m + s.key;
    const len = n.len * this.spb;
    const v = 0.9 + (n.at % 2 === 0 ? 0.1 : 0) - (n.at % 1 ? 0.08 : 0);
    this.hits.push({ at: t, kind: "note", n: k });
    this.note("koto", m, t, Math.max(0.9, len * 1.4), v * (lv > 0 ? 0.62 : 0.95));
    if (lv === 0) return this.note("pno", m, t, Math.max(0.7, len * 1.2), v * 0.5);
    // A flute note of any length is come at from just below, the way it is played.
    if (n.len >= 1.5 && n.at % 2 === 0) this.note("shaku", m - 2, t - 0.055, 0.06, v * 0.5, { soft: 0.02, fade: 0.05 });
    this.note("shaku", m, t, Math.max(0.16, len * 0.94), v * 0.95, { soft: 0.028, fade: 0.11 });
    if (lv >= 3) this.note("str", m, t, len * 0.96, v * 0.5, { soft: 0.05, fade: 0.2 });
    if (lv >= 4 && n.at % 1 === 0) this.note("bell", m + 12 > 100 ? m : m + 12, t, 0.9, 0.3);
  }

  private back(t: number, name: string, b: number, lv: number, s: Song, c: Cue, inPhrase: number) {
    const spb = this.spb;
    const tri = CHORD[name].map((x) => x + s.key);
    const half = b % 2; // first or second beat of the chord
    const r = tri[0];
    const low = 36 + ((((r % 12) + 12) % 12) + 12) % 12 - (((r % 12) + 12) % 12 > 7 ? 12 : 0);
    const e = (x: number) => t + this.late(x, s) * spb;
    // Bass
    if (s.groove === "fest") {
      this.note("bass", half ? low + 7 : low, t, spb * 0.8, 0.8);
      if (lv >= 3) this.note("bass", low + 12, e(0.5), spb * 0.3, 0.45);
    } else if (!half) this.note("bass", low, t, spb * (s.groove === "slow" ? 1.8 : 1.3), 0.85);
    else if (s.groove === "pop") this.note("bass", lv >= 2 ? low + 12 : low, e(0.5), spb * 0.45, 0.6);
    // Koto, broken chords
    const up = [r + 48, tri[2] + 48, r + 60, tri[1] + 60].map((x) => (x > 78 ? x - 12 : x < 52 ? x + 12 : x));
    const pat = s.groove === "slow" ? [up[0], up[1], up[2], up[3]] : [up[1], up[2], up[3], up[2]];
    const soft = this.vamp ? 0.42 : 0.3;
    this.note("koto", pat[half * 2], t, 1.0, soft + (half ? 0 : 0.06));
    this.note("koto", pat[half * 2 + 1], e(0.5), 0.9, soft * 0.85);
    if (!half) {
      // The harmony held: piano, then strings, moving each voice as little as it can.
      const near = (x: number, to: number) => x + 12 * Math.round((to - x) / 12);
      this.pads = this.pads.map((p, i) => near(tri[(i + 1) % 3], 59 + i * 4 + (p - (59 + i * 4)) * 0.4));
      const set = [...new Set(this.pads)];
      for (const [i, p] of set.entries()) this.note("pno", p, t + i * 0.012, spb * 1.9, lv >= 1 ? 0.26 : 0.32);
      if (lv >= 3) for (const p of set) this.note("str", p, t, spb * 1.95, 0.24, { soft: 0.12, fade: 0.35 });
      if (lv >= 4 && c.lift) this.note("choir", set[set.length - 1], t, spb * 1.95, 0.3, { soft: 0.2, fade: 0.4 });
    }
    if (lv >= 2 && s.groove !== "slow") {
      for (const x of [tri[0] + 60, tri[2] + 60]) this.note("sham", x > 82 ? x - 12 : x, e(0.5), 0.3, 0.32);
      if (lv >= 4) this.note("sham", tri[1] + 60 > 82 ? tri[1] + 48 : tri[1] + 60, e(0.75), 0.2, 0.22);
    }
    if (lv >= 1 && s.groove === "slow") this.note("pizz", up[2] + (half ? 0 : 7) > 84 ? up[2] : up[2], e(0.5), 0.4, 0.2);
    // Drums
    for (const [from, d, steps, vol, until] of GROOVE[s.groove]) {
      if (lv < from || lv > (until ?? 9)) continue;
      for (let k = 0; k < 4; k++) {
        const x = steps[b * 4 + k];
        if (x === ".") continue;
        const at = k === 2 ? e(0.5) : t + (k / 4 + (s.swing && k % 2 ? s.swing * 0.5 : 0)) * spb;
        this.sound("drum", d, at, { vol: vol * (x === "X" ? 1.3 : 1) * (0.92 + Math.random() * 0.16) });
      }
    }
    // Into the next phrase, and out of the last.
    if (!this.vamp && inPhrase === 7 && lv >= 2) for (let k = 0; k < 4; k++) this.sound("drum", k < 2 ? "taikoH" : "tom", t + (k / 4) * spb, { vol: 0.2 + k * 0.07, rate: 1.1 - k * 0.07 });
    if (!this.vamp && inPhrase === 0 && c.first && lv >= 2) this.sound("drum", "crash", t, { vol: 0.2 + lv * 0.03 });
  }
}
