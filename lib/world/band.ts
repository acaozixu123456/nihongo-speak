// The festival band. It never stops while a night lasts: koto, bass and drums go round on the harmony of the
// phrase just played, and a right answer brings the next phrase in on the next beat, melody and all. The longer
// the run of right answers, the more of the band joins in. Notes are handed to Web Audio a moment ahead of time,
// so what the page is doing never shakes the beat.
import { GROOVE, PLAIN, WALK, type Dress, type Plucked, type Singer } from "./arrange";
import { CHORD, notesOf, stepped, type Note, type Phrase } from "./score";
import type { Line, Song } from "./songs";
import { SPEC } from "./synth";

export type Bank = { buf: AudioBuffer; from: number };
export type Hit = { at: number; kind: "phrase" | "note" | "beat"; n: number; lift?: boolean };
type Cue = Line & { n: number; mute?: boolean };
type FxName = keyof (typeof SPEC)["fx"] | string;
type How = { soft?: number; fade?: number; bus?: string; slide?: number; pan?: number };

const HOW: Record<string, { vol: number; pan: number; wet: number; hold?: number }> = {
  koto: { vol: 1.12, pan: -0.28, wet: 0.24 }, shaku: { vol: 1.12, pan: 0.08, wet: 0.42 }, str: { vol: 0.62, pan: 0.2, wet: 0.5 }, pno: { vol: 0.72, pan: -0.08, wet: 0.26 },
  bass: { vol: 0.6, pan: 0, wet: 0.03 }, sham: { vol: 0.6, pan: 0.36, wet: 0.2 }, bell: { vol: 0.5, pan: 0.24, wet: 0.5 }, pizz: { vol: 0.6, pan: -0.36, wet: 0.35 }, choir: { vol: 0.6, pan: 0, wet: 0.55 }, kokyu: { vol: 1, pan: 0.05, wet: 0.4 }, sho: { vol: 0.6, pan: -0.12, wet: 0.6 },
  drum: { vol: 0.74, pan: 0, wet: 0.14 }, voice: { vol: 1.5, pan: 0, wet: 0.34 }, fx: { vol: 1, pan: 0, wet: 0.3 },
};
const NOTES = Object.fromEntries(Object.entries(SPEC).filter(([k]) => k !== "drum" && k !== "fx").map(([k, v]) => [k, Object.keys(v).map(Number)]));
const PENTA = [0, 2, 4, 7, 9];
// Where each of them is at home, and how much louder it plays when it leads.
const HOME: Record<Singer, [low: number, high: number, vol: number]> = {
  koto: [58, 88, 1.05], shaku: [60, 89, 1.02], fue: [74, 100, 1], sham: [55, 79, 1.7], pno: [58, 90, 1.5], bell: [72, 102, 1.7], kokyu: [57, 85, 1], str: [55, 86, 1.6], choir: [55, 82, 1.7], pizz: [58, 88, 1.7], sho: [66, 92, 1.2],
};

// A fourth note for each chord, soft enough not to be asked where it came from.
const COLOUR: Record<string, number> = { C: 2, Dm: 0, Em: 2, F: 7, G: 9, Am: 7 };
// The reeds of a shō: over whatever is the root the same few high ones go on, a tone apart, and only the lowest pipes change.
const ROOF = [79, 81, 86, 88], REEDS: Record<string, number[]> = { C: [67, 72, ...ROOF], Dm: [69, 74, ...ROOF], Em: [67, 76, ...ROOF], F: [69, 72, 79, 81, 84, 88], G: [67, 74, ...ROOF], Am: [69, 72, 76, 79, 81, 88], E: [71, 76, 80, 83, 88], D: [69, 74, 78, 81, 86] };
// Two strings that nobody stops; they go with nearly everything.
const OPEN: Record<string, [number, number]> = { E: [52, 59], D: [50, 57] };
const FILLS: [at: number, drum: string, vol: number, rate: number][][] = [
  [[0, "taikoH", 0.2, 1.1], [0.25, "taikoH", 0.27, 1.03], [0.5, "tom", 0.34, 0.96], [0.75, "tom", 0.41, 0.89]],
  [[0, "snare", 0.16, 1], [0.25, "snare", 0.2, 1], [0.375, "snare", 0.16, 1.05], [0.5, "snare", 0.26, 1], [0.75, "taikoL", 0.4, 1.1]],
  [[0, "clap", 0.26, 1], [0.375, "clap", 0.2, 1.05], [0.75, "clap", 0.3, 0.95]],
  [[0, "wood", 0.24, 1.3], [0.25, "wood", 0.22, 1.12], [0.5, "wood", 0.24, 0.96], [0.75, "wood", 0.26, 0.8]],
  [[0, "taikoL", 0.42, 1.2], [0.5, "jingle", 0.24, 1], [0.625, "jingle", 0.16, 1.1], [0.75, "jingle", 0.22, 1]],
];

export class Band {
  readonly ctx: BaseAudioContext;
  readonly mouth: AudioNode; // what goes in here is heard beside the music, and never louder than all of it may be
  private bus: Record<string, GainNode> = {};
  private tone: BiquadFilterNode;
  private duckG: GainNode;
  private restG: GainNode;
  private fitG: GainNode; // as loud as the other bands
  private hushG: GainNode;
  private musicG: GainNode;
  private song: Song | null = null;
  private how!: Dress;
  private octave = new Map<string, number>(); // which one each of them takes the tune in
  private was = 0; // the last note that was sung
  private aloft = 72; // the last long one over it
  private waited = 0; // beats since the last phrase ran out
  private ahead: Phrase | null = null; // how the song would go on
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
  private pad = ""; // the chord that is being held
  private under = -1; // and the root it stands on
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
    // And nothing ever goes over the edge. (It makes up for what it takes by 1.7 dB, by its own rules.)
    const master = ctx.createGain(), edge = ctx.createDynamicsCompressor();
    master.gain.value = 0.575;
    edge.threshold.value = -3;
    edge.knee.value = 0;
    edge.ratio.value = 20;
    edge.attack.value = 0.001;
    edge.release.value = 0.08;
    comp.connect(master).connect(edge).connect(out);
    this.mouth = comp;
    this.musicG = ctx.createGain();
    this.hushG = ctx.createGain();
    this.duckG = ctx.createGain();
    this.restG = ctx.createGain();
    this.fitG = ctx.createGain();
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = 15000;
    this.tone.Q.value = 0.3;
    this.tone.connect(this.duckG).connect(this.restG).connect(this.hushG).connect(this.fitG).connect(this.musicG).connect(comp);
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

  private sound(inst: string, name: string, at: number, o: { vol: number; rate?: number; len?: number; soft?: number; fade?: number; pan?: number; bus?: string; slide?: number }) {
    const z = SPEC[inst]?.[name];
    if (!z) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank.buf;
    src.playbackRate.value = o.rate ?? 1;
    const g = this.ctx.createGain();
    const t = Math.max(at, this.ctx.currentTime);
    // Come at from another note, so many times as high.
    if (o.slide) {
      src.playbackRate.setValueAtTime((o.rate ?? 1) * o.slide, t);
      src.playbackRate.exponentialRampToValueAtTime(o.rate ?? 1, t + 0.075);
    }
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
  private note(inst: string, midi: number, at: number, len: number, vol: number, o: How = {}) {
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
    this.how = song.how ?? PLAIN(song);
    this.fitG.gain.value = this.how.loud;
    this.octave.clear();
    this.was = this.waited = 0;
    this.ahead = null;
    this.pad = "";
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

  // What the next right answer would play: somebody hums how it begins, until it comes.
  hint(p: Phrase | null) {
    this.ahead = p;
  }
  // The next phrase, from the next beat that leaves time for the crane to get there. Returns when the drum should
  // tear: with the phrase if that is soon (or whole: however long that takes), else on a beat of its own while the
  // last phrase finishes.
  cue(l: Line, n: number, lead = 0.34, whole = false): number {
    const now = this.ctx.currentTime;
    const next = this.tb;
    // On a strong beat, unless that would keep one waiting.
    const after = (t: number) => {
      const k = Math.max(0, Math.ceil((now + lead - t) / this.spb - 1e-6)), at = t + k * this.spb, odd = (this.beatNo + Math.round((at - next) / this.spb)) % 2 !== 0;
      return odd && at + this.spb < now + Math.max(lead, 0.34) + 0.75 ? at + this.spb : at;
    };
    if (this.queue.length > 1) this.queue.splice(0, this.queue.length - 1);
    if (this.vamp || !this.cur || this.cur.n < 0) {
      const at = after(next);
      this.queue.push({ ...l, n, from: at - 0.01 });
      if (l.first || l.i === undefined) this.runUp(l, at);
      return at;
    }
    const end = next + (8 - this.beatNo) * this.spb;
    this.queue.push({ ...l, n, from: 0 });
    if (whole) this.queue.splice(0, this.queue.length - 1);
    return end >= now + lead && (whole || end < now + lead + this.spb * 1.6) ? end : after(next - this.spb * 2);
  }
  // A handful of notes that hurry towards the first one of a new part.
  private runUp(l: Line, at: number) {
    const s = this.song!, to = notesOf(l.p.m)[0], step = this.spb / 6, room = Math.floor((at - this.ctx.currentTime - 0.02) / step);
    if (!s.how || !to || room < 3) return;
    const up: number[] = [];
    for (let m = to.m - 1; up.length < Math.min(6, room) && m > to.m - 20; m--) if (PENTA.includes(m % 12)) up.unshift(m);
    up.forEach((m, i) => this.note(this.how.shy, m + s.key + this.place(this.how.shy), at - (up.length - i) * step, 0.7, (0.2 + 0.05 * i) * HOME[this.how.shy][2]));
  }
  // Many phrases, one straight after the other.
  line(ls: (Line & { n: number })[]) {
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
    this.rushing = on ? s.form.slice(s.lift[0], s.lift[1]).map((p, i) => ({ p, lift: true, first: i === 0, i: s.lift[0] + i, n: -2, mute: true })) : null;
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
    const by = this.how?.tap ?? "koto", x = m + (by === "sham" ? -12 : 0), v = HOME[by][2] * 0.9;
    this.note(by, x, at, 1.2, v);
    this.note(by, x + 12, at, 0.9, v * 0.42);
    if (by !== "bell") this.note("bell", m + 12, at, 0.8, 0.35);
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
      if (!this.vamp) this.waited = 0;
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
    // While nobody answers, the band goes round on what comes next. Every other time, but not at once, somebody hums how it begins, and
    // one after the other they lay down what they play.
    const inBar = b % 4, round = this.waited >> 3, p = this.vamp && s.how ? (this.ahead ?? c.p) : c.p, at = this.vamp && s.how ? this.waited % 8 : b;
    const chords = p.ch.split(" "), slot = this.vamp && !s.how ? 2 + (inBar >> 1) : at >> 1;
    if (this.vamp) this.waited++;
    const less = !this.vamp || !s.how ? 0 : this.waited > 20 ? 2 : this.waited > 8 ? 1 : 0;
    const lv = this.rushing ? 4 : Math.max(0, Math.min(4, this.level + (c.lift && this.level > 0 && !this.vamp ? 1 : 0)) - less);
    const next = this.vamp ? chords[s.how ? (slot + 1) % 4 : slot === 2 ? 3 : 2] : chords[slot + 1];
    const hum = this.vamp && s.how && !this.rushing && !this.queue.length && round % 2 === 1 ? notesOf(p.m).filter((n, i) => i < 4 && n.at < 3) : [];
    this.sung = this.vamp ? hum : c.mute ? [] : notesOf(p.m);
    this.back(t, chords[slot], next, s.how ? at % 4 : inBar, lv, s, c, at);
    for (const n of hum) if (n.at >= at && n.at < at + 1) this.perform(this.how.shy, n.m + s.key + this.place(this.how.shy), t + this.late(n.at - at, s) * this.spb, n.len, 0.42, false, false);
    if (!this.vamp && !c.mute) for (const n of notesOf(c.p.m)) if (n.at >= b && n.at < b + 1) this.sing(t + this.late(n.at - b, s) * this.spb, n, lv, s, c, chords[b >> 1]);
    this.hits.push({ at: t, kind: "beat", n: this.bars++ });
    if (this.hits.length > 400) this.hits.splice(0, 200);
    this.beatNo++;
  }
  private sung: Note[] = []; // what is sung over these two bars
  private late = (x: number, s: Song) => (s.swing && x >= 0.45 && x <= 0.55 ? x + s.swing : x);

  // The octave in which most of what somebody sings lies where they are at home. Where another one takes over for the refrain, they
  // don't take it below where the verse was.
  private place(who: Singer, lift?: boolean): number {
    const s = this.song!, [verse, refrain] = this.how.lead, part = lift === undefined || verse === refrain ? "" : lift ? "+" : "-", key = who + part, was = this.octave.get(key);
    if (was !== undefined) return was;
    const [low, high] = HOME[who], of = (up: boolean) => s.form.filter((_, i) => (i >= s.lift[0] && i < s.lift[1]) === up).flatMap((p) => notesOf(p.m)), mean = (l: Note[]) => l.reduce((a, n) => a + n.m, 0) / (l.length || 1);
    const all = part ? of(part === "+") : s.form.flatMap((p) => notesOf(p.m)), least = part === "+" ? mean(of(false)) + this.place(verse, false) : -99;
    const off = (o: number) => all.reduce((a, n) => a + Math.max(0, low - n.m - s.key - o, n.m + s.key + o - high) ** 1.5, 0) + (mean(all) + o < least ? 1e4 : 0);
    const o = [0, -12, 12].reduce((a, x) => (off(x) < off(a) - 1 ? x : a));
    this.octave.set(key, o);
    return o;
  }
  // One note the way each of them plays it. grand: it is the one that leads; from: the note before, if there was one just now.
  private perform(who: Singer, m: number, t: number, beats: number, v0: number, strong: boolean, grand: boolean, from = 0) {
    const len = beats * this.spb, v = v0 * HOME[who][2], half = this.spb / 2;
    switch (who) {
      case "shaku":
        // A flute note of any length is come at from just below, the way it is played.
        if (grand && beats >= 1.5 && strong) this.note("shaku", m - 2, t - 0.055, 0.06, v * 0.55, { soft: 0.02, fade: 0.05 });
        return this.note("shaku", m, t, Math.max(0.16, len * 0.94), v, { soft: 0.028, fade: 0.11 });
      case "fue":
        // The small flute strikes the hole above.
        if (grand && strong && beats >= 0.75) this.note("shaku", m + 2, t - 0.045, 0.045, v * 0.6, { soft: 0.008, fade: 0.03 });
        return this.note("shaku", m, t, Math.max(0.14, len * 0.9), v, { soft: 0.014, fade: 0.08 });
      case "kokyu":
        return this.note("kokyu", m, t, Math.max(0.2, len * 0.98), v, { soft: from ? 0.02 : 0.06, fade: 0.14, slide: from && Math.abs(from - m) <= 7 ? 2 ** ((from - m) / 12) : 0 });
      case "str":
        return this.note("str", m, t, len * 0.96, v, { soft: 0.05, fade: 0.2 });
      case "choir":
        return this.note("choir", m, t, len * 0.96, v, { soft: 0.08, fade: 0.26 });
      case "sho":
        return this.note("sho", m, t, len * 0.96, v, { soft: 0.22, fade: 0.3 });
      case "sham":
        // A string that dies away at once is struck again as long as the note lasts.
        if (grand && strong) this.note("sham", m - 2, t - 0.05, 0.05, v * 0.4);
        this.note("sham", m, t, Math.max(0.3, Math.min(len, 0.8)), v);
        if (grand) for (let k = 1; k < beats * 4 - 0.5; k++) if (k % 4 !== 1 || beats >= 2) this.note("sham", m, t + (k * half) / 2, 0.24, v * (k % 2 ? 0.26 : 0.46));
        return;
      case "pno":
        this.note("pno", m, t, Math.max(0.7, len * 1.2), v);
        if (grand) this.note("pno", m - 12, t, Math.max(0.6, len), v * 0.45);
        return;
      case "bell":
        this.note("bell", m, t, Math.max(0.9, len * 1.3), v);
        if (grand && beats >= 1) this.note("bell", m, t + half * 1.5, 0.7, v * 0.24);
        return;
      default:
        this.note(who, m, t, Math.max(0.9, len * 1.5), v);
        // What is left of a long note runs on in its octave.
        if (grand && beats >= 1.5) for (const [k, up] of [[1, 12], [2, 0], [3, 12]]) if (k * half < len - 0.05) this.note(who, m + up > 90 ? m : m + up, t + k * half, 0.7, v * (0.36 - k * 0.05));
        if (grand && beats < 1.5 && strong) this.note(who, m - 12, t, 0.9, v * 0.4);
    }
  }
  // The nearest note of the chord that lies a third or more below.
  private below(m: number, tri: number[]) {
    for (let x = m - 3; x > m - 11; x--) if (tri.some((c) => (((x - c) % 12) + 12) % 12 === 0)) return x;
    return m - 12;
  }

  private sing(t: number, n: Note, lv: number, s: Song, c: Cue, chord: string) {
    const a = this.how, m = n.m + s.key, strong = n.at % 2 === 0;
    const v = (0.9 + (strong ? 0.1 : 0) - (n.at % 1 ? 0.08 : 0)) * (a.third ? 1 + 0.07 * Math.max(0, lv - 1) : 1); // over a fuller band one sings out
    this.hits.push({ at: t, kind: "note", n: c.n });
    const who = a.lead[c.lift ? 1 : 0];
    // At first there is only one who dares, and whoever is to lead hums along.
    if (lv === 0 || who !== a.shy) this.perform(a.shy, m + this.place(a.shy), t, n.len, v * (lv > 0 ? 0.55 : 0.9), strong, false);
    if (lv === 0) {
      if (!a.third) return this.note("pno", m, t, Math.max(0.7, n.len * this.spb * 1.2), v * 0.5);
      if (who !== a.shy) return this.perform(who, m + this.place(who, c.lift), t, n.len, v * 0.45, strong, false);
      return this.perform(who === "bell" ? "pizz" : who === "pno" ? "bell" : who, who === "bell" ? m : who === "pno" ? m + this.place("bell") : m + this.place(who, c.lift) - 12, t, n.len, v * 0.28, strong, false);
    }
    const up = this.place(who, c.lift);
    this.perform(who, m + up, t, n.len, v, strong, true, n.at > 0 || this.waited === 0 ? this.was : 0);
    this.was = m + up;
    if (a.third) {
      // Whoever goes along moves on the beats only, and holds each note until the next.
      const goes = (q: Note) => q.len >= 0.5 && q.at % 1 === 0, then = this.sung.find((q) => q.at > n.at && goes(q))?.at ?? n.at + n.len;
      if ((lv >= 3 || (lv >= 2 && (c.round ?? 0) % 2)) && goes(n)) this.perform(a.along, this.below(m, CHORD[chord].map((x) => x + s.key)) + up, t, Math.max(n.len, Math.min(2, then - n.at)), v * 0.42, strong, false);
    } else if (lv >= 3) this.note("str", m, t, n.len * this.spb * 0.96, v * 0.5, { soft: 0.05, fade: 0.2 });
    if (lv >= 4 && n.at % 1 === 0 && who !== "bell") this.note("bell", m + 12 > 100 ? m : m + 12, t, 0.9, 0.3);
  }

  // The three voices of a chord, each moved as little as it can from where it was; the one on top is not to go along with the bass.
  private voices(was: number[], tri: number[]) {
    const from = was.slice(0, 3), low = tri.map((x) => 52 + ((((x - 52) % 12) + 12) % 12)), top = (l: number[]) => l[2] % 12;
    let best = from, least = Infinity;
    for (let k = 0; k < 8; k++) {
      const v = low.map((x, j) => x + (k & (1 << j) ? 12 : 0)).sort((a, b) => a - b);
      if (v[2] > 72 || v[2] - v[0] > 16) continue;
      const moves = v.map((x, j) => x - from[j]), root = tri[0] % 12;
      const cost = moves.reduce((a, d) => a + Math.abs(d), 0) + (moves.every((d) => d > 0) || moves.every((d) => d < 0) ? 3 : 0) + (top(v) === root ? (top(from) === this.under ? 7 : 2) : 0) + Math.abs(v[1] - 62) * 0.25;
      if (cost < least) (least = cost), (best = v);
    }
    this.under = tri[0] % 12;
    return best;
  }

  private back(t: number, name: string, next: string | undefined, b: number, lv: number, s: Song, c: Cue, inPhrase: number) {
    const a = this.how, spb = this.spb;
    const tri = CHORD[name].map((x) => x + s.key);
    const half = b % 2; // first or second beat of the chord
    const r = tri[0];
    const root = (x: number) => 36 + (((x % 12) + 12) % 12) - (((x % 12) + 12) % 12 > 7 ? 12 : 0);
    const e = (x: number) => t + this.late(x, s) * spb;
    // Before the refrain the ground gives way for a moment, or the walk slows down, or everything runs up to it: a little the first
    // time, and for longer the second.
    const i = c.i ?? -1, again = !this.vamp && (c.round ?? 0) % 2 === 1, bridge = s.how && lv >= 2 && !this.vamp && !c.mute && i >= (again ? 4 : 6) && i < 8 ? a.bridge : "";
    const rise = i === 7 && inPhrase >= 4 ? inPhrase - 3 : 0, bare = bridge === "drop" && !rise;
    for (const [at, m, len, vol] of WALK[bare ? "drone" : a.walk](root(r), half, lv, next === undefined ? null : root(CHORD[next][0] + s.key), (m, by) => stepped(m - s.key, by) + s.key)) this.note("bass", m, e(at), len * spb, vol);
    // One harmony to the bar is held through all of it.
    const long = a.calm && b === 0 && next === name, held = a.calm && b >= 2 && this.pad === name, beats = spb * (long ? 3.95 : 1.95);
    // Nobody holds a note right beside one that is being sung.
    const sung = this.sung.filter((n) => n.at < inPhrase + (long ? 4 : 2) - half && n.at + n.len > inPhrase - half);
    const hurts = (x: number, at = -1, rings = 0.9) => sung.some((n) => [1, 11].includes((((n.m + s.key - x) % 12) + 12) % 12) && (at >= 0 ? Math.min(n.at + n.len, at + rings) - Math.max(n.at, at) > 0.2 : n.len >= 0.5));
    // The fullest of the bands leaves its singer room when everybody plays.
    const give = a.pad === "pno" && lv >= 3 ? 0.78 : 1, sixteenth = (k: number) => (k === 2 ? e(0.5) : t + (k / 4 + (s.swing && k % 2 ? s.swing * 0.5 : 0)) * spb);
    // Broken chords: four of its notes, one above the other.
    const up: number[] = [];
    for (let m = a.low; up.length < 4; m++) if (tri.some((x) => (m - x) % 12 === 0)) up.push(m);
    const curl = a.curl[(this.vamp && this.waited > 8) || again ? 1 : 0], loud = (this.vamp ? 0.42 : 0.3) * (a.by === "koto" ? 1 : HOME[a.by][2] * 0.72) * (a.aside ? 1.5 : 1) * give, rings = a.by === "bell" ? 1.6 : 0.9;
    for (let k = 0; k < 4; k++) {
      const x = curl[half * 4 + k];
      const m = x === "." ? undefined : [up[Number(x)], up[0], up[1]].find((q) => !hurts(q, inPhrase + k / 4, rings));
      if (m !== undefined) this.note(a.by, m, sixteenth(k), k % 2 ? 0.7 : 1, loud * (k === 0 ? (half ? 1 : 1.2) : k === 2 ? 0.85 : 0.6), a.aside ? { pan: a.aside } : {});
    }
    // Whoever holds the harmony.
    if (a.pad === "open") {
      const [low, high] = OPEN[name] ?? [55, 62];
      this.note("sham", (half ? high : low) + s.key, t, 0.8, 0.34);
      for (const m of [low, high]) this.note("sham", m + s.key, e(0.5), 0.5, 0.2);
    }
    if (!half && !held) {
      this.pad = name;
      this.pads = this.voices(this.pads, tri);
      const colour = COLOUR[name], more = colour === undefined ? 0 : colour + s.key + 12 * Math.round((66 - colour - s.key) / 12), all = [...this.pads];
      if (a.colour && more && lv >= 1 && all.every((x) => Math.abs(x - more) > 1)) all.push(more);
      const calm = all.filter((x) => !hurts(x)), set = calm.length > 1 ? calm : all;
      if (a.pad === "sho" || a.swell === "sho") {
        // They breathe in and out, and never stop between.
        const more = (lv >= 3 ? 0.15 : 0.1) * (bare ? 1.3 : 1);
        for (const m of REEDS[name]) if (!hurts(m + s.key)) this.note("sho", m + s.key, t, beats, more * (m > 78 ? 0.8 : 1), { soft: 0.45 * spb, fade: 0.5 });
      }
      if (a.pad === "pno") for (const [j, p] of set.entries()) this.note("pno", p, t + j * 0.012, spb * 1.9, (lv >= 1 ? 0.26 : 0.32) * (set.length > 3 ? 0.85 : 1));
      if (a.pad === "str") for (const p of set) this.note("str", p, t, beats, lv >= 3 ? 0.3 : lv >= 1 ? 0.2 : 0.24, { soft: 0.16, fade: 0.4 });
      // From the third level on, the strings: only the outer voices, there is enough in the middle.
      else if (a.swell === "str" && (lv >= 3 || bare)) for (const p of bare ? set : [set[0], set[set.length - 1]]) this.note("str", p, t, beats, bare ? 0.3 : 0.26, { soft: 0.12, fade: 0.35 });
      if (lv >= 4 && c.lift && (a.pad === "str" || a.swell === "str")) this.note("choir", Math.max(...set), t, beats, 0.3, { soft: 0.2, fade: 0.4 });
      // One more, who has listened long enough: a line of its own over the tune.
      if (s.how && !this.vamp && !c.mute && lv >= 2 && (again || bare)) {
        const free = tri.flatMap((x) => [x + 48, x + 60, x + 72]).filter((x) => x >= 64 && x <= 80 && !hurts(x) && !sung.some((n) => (n.m + s.key - x) % 12 === 0));
        if (free.length) {
          this.aloft = free.reduce((q, x) => (Math.abs(x - this.aloft) + (x === this.aloft ? 1.5 : 0) < Math.abs(q - this.aloft) + (q === this.aloft ? 1.5 : 0) ? x : q));
          this.perform(a.air, this.aloft + (a.air === "bell" || a.air === "fue" ? 12 : 0), t, beats / spb, 0.4, true, false);
        }
      }
    }
    if (lv >= 2 && !bare) {
      const steps = lv >= 4 ? a.chop.four : a.chop.two, short = [tri[0] + 60, tri[lv >= 4 ? 1 : 2] + 60].map((x) => (x > 82 ? x - 12 : x) + (a.chop.by === "bell" ? 12 : 0));
      for (let k = 0; k < 4; k++) if (steps[half * 4 + k] === "x") for (const x of k === 2 ? short : short.slice(1)) if (!hurts(x, inPhrase + k / 4)) this.note(a.chop.by, x, sixteenth(k), 0.3, (k === 2 ? 0.32 : 0.24) * give * (a.chop.by === "koto" ? 0.6 : 1));
    }
    // Drums
    for (const [from, d, steps, vol, until] of GROOVE[bridge === "half" && !rise ? "half" : a.groove]) {
      if (lv < from || lv > (until ?? 9) || (bare && from > 0) || (rise && bridge && from > 1)) continue;
      for (let k = 0; k < 4; k++) {
        const x = steps[b * 4 + k];
        if (x === ".") continue;
        this.sound("drum", d, sixteenth(k), { vol: vol * (x === "X" ? 1.3 : 1) * (0.92 + Math.random() * 0.16) });
      }
    }
    if (bridge && rise) for (let k = 0; k < (rise > 2 ? 4 : 2); k++) this.sound("drum", rise > 2 ? "snare" : "taikoH", t + (k / (rise > 2 ? 4 : 2)) * spb, { vol: 0.1 + rise * 0.045 + k * 0.015, rate: 1 + rise * 0.03 });
    // Into the next phrase, and out of the last.
    if (!this.vamp && inPhrase === 7 && lv >= 2 && !bridge && (i < 0 || i % 4 === 3)) for (const [at, d, vol, rate] of FILLS[(a.fill + (Math.max(0, i) >> 2) + (c.round ?? 0)) % FILLS.length]) this.sound("drum", d, t + at * spb, { vol, rate });
    if (!this.vamp && inPhrase === 0 && c.first && lv >= 2) this.sound("drum", "crash", t, { vol: 0.2 + lv * 0.03 });
  }
}
