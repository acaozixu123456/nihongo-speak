// The air over the water. As long as no music plays one hears where one is: water that laps, wind, and whoever sings at this time
// of the year and of the day, in Tokyo. It never repeats itself, and never says anything about right or wrong.
import { nowThere, sunAt, type When } from "./hours";
import type { Creature, Strip } from "./nature";
import { RATE } from "./synth";

export type Scene = "pond" | "sea";
// Who sings: how many of them there are, how many seconds each leaves between, how loud; rate: how large or how cold they are; far: 0 right
// here, 1 across the water; wide: how far to the sides; times: then they are done for today.
type Call = { who: Creature[]; n: number; every: [number, number]; vol: number; rate: [number, number]; far: [number, number]; wide: number; times?: number };
type Way = Partial<Omit<Call, "who" | "every" | "vol">>;
export function callsOf(scene: Scene, { month: m, day, hour: h }: When): Call[] {
  const out: Call[] = [], pond = scene === "pond", [rise, set] = sunAt(m, day), date = m + day / 100;
  const add = (who: Creature | Creature[], every: [number, number], vol: number, way: Way = {}) =>
    out.push({ who: ([] as Creature[]).concat(who), n: 1, every, vol, rate: [0.95, 1.05], wide: 0.8, ...way, far: (way.far ?? [0.1, 0.6]).map((x) => (pond ? x : 0.4 + 0.6 * x)) as [number, number] });
  const from = (a: number, b: number) => date >= a && date <= b, between = (a: number, b: number) => h >= a && h < b;
  const day_ = between(rise, set), dark = !between(rise - 1, set + 0.6), early = between(rise - 0.3, rise + 3);

  // The water itself.
  add(["lap0", "lap1", "lap2", "lap3"], pond ? [1.6, 6.5] : [1, 2.6], pond ? 0.3 : 0.42, { rate: [0.8, 1.2], far: [0, 0] });
  if (pond) add(["drop0", "drop1", "drop2"], [6, 17], 0.2, { rate: [0.85, 1.25], far: [0, 0.2] });
  // Six strokes when the sun has gone, as it has always been. And in the last night of the year a hundred and eight.
  const joya = (m === 12 && day === 31 && h >= 23) || (m === 1 && day === 1 && h < 1);
  if (joya) add("kane", [16, 20], 0.6, { rate: [0.98, 0.98], wide: 0.3, far: [0.3, 0.3] });
  else if (between(set, set + 0.8)) add("kane", [11, 13], 0.42, { rate: [0.98, 0.98], wide: 0.3, far: [0.5, 0.5], times: 6 });

  // Nights. The colder it is, the slower crickets sing; in November the last of them.
  const cold = m === 11 ? 0.86 : m === 10 ? 0.93 : 1, chill = (a: number, b: number): [number, number] => [a * cold, b * cold];
  if (dark || h >= set) {
    if (from(8.1, 10.2)) add(["suzumushi0", "suzumushi1"], [2, 9], 0.15, { n: 2, rate: chill(0.97, 1.03) });
    if (from(8.05, 11.25)) add("koorogi", m === 11 ? [5, 14] : [1.4, 7], 0.12, { n: m === 11 ? 1 : 3, rate: chill(0.92, 1.06) });
    if (from(9.01, 10.31)) add("matsumushi", [4, 12], 0.12, { rate: chill(0.97, 1.02) });
    if (pond && from(5.01, 7.31)) add(["kaeru0", "kaeru1", "kaeru2"], [3, 13], 0.13, { n: 3, rate: [0.78, 1.18], far: [0.1, 0.8] });
    if (pond && m === 4) add("kaeru0", [7, 20], 0.1, { rate: [0.85, 1.1] });
    if (pond && (m >= 11 || m <= 4)) add("fukurou", [18, 44], 0.42, { rate: [0.96, 1.02], far: [0.2, 0.4] });
    if (from(5.15, 7.1)) add("hototogisu", [20, 60], 0.2, { far: [0.4, 0.8] });
  }
  // Summer days belong to the cicadas, and each has its hours.
  if (from(6.25, 8.15) && day_) add("niinii", [1, 9], 0.1, { n: 2, far: [0.3, 0.9] });
  if (from(7.15, 9.1) && between(rise + 0.6, 15)) add("minmin", [3, 14], 0.17, { n: 2, rate: [0.94, 1.05], far: [0.1, 0.7] });
  if (from(7.15, 9.1) && between(11, set + 0.4)) add("abura", [2, 12], 0.12, { n: 2, rate: [0.94, 1.06], far: [0.1, 0.8] });
  if (from(8.12, 9.28) && between(13, set)) add("tsukutsuku", [5, 18], 0.16, { n: 2, rate: [0.96, 1.05], far: [0.1, 0.7] });
  // The evening cicada answers from hill to hill, when the light comes and when it goes.
  if (from(7.01, 9.05) && (between(rise - 0.7, rise + 0.3) || between(set - 1, set + 0.5))) add("higurashi", [0.5, 6], 0.13, { n: 4, rate: [0.94, 1.06], far: [0, 1], wide: 1 });
  // Birds. In spring and early summer they are all awake before the sun is.
  const chorus = m >= 4 && m <= 7 && between(rise - 0.7, rise + 0.6), sparrows: Creature[] = ["suzume0", "suzume1", "suzume2"];
  if (early || chorus) add(sparrows, chorus ? [0.8, 4] : [2.5, 9], 0.18, { n: 3, rate: [0.92, 1.1] });
  else if (day_) add(sparrows, [8, 24], 0.14, { n: 2, rate: [0.92, 1.1] });
  if (from(2.1, 7.31) && (day_ || chorus)) add("uguisu", chorus || early ? [8, 20] : [18, 45], 0.24, { rate: [0.96, 1.04], far: [0.2, 0.6] });
  if (chorus && from(5.15, 7.1)) add("hototogisu", [9, 24], 0.2, { far: [0.5, 0.9] });
  if (from(9.2, 11.3) && between(rise, set - 1)) add("mozu", early ? [12, 30] : [25, 60], 0.18, { far: [0.3, 0.7] });
  if (!pond && between(rise + 1, set - 0.5)) add("tonbi", [13, 34], 0.26, { rate: [0.94, 1.04], far: [0, 0.4] });
  if (between(rise - 0.5, rise + 0.4) || between(set - 1, set + 0.4)) add("karasu", [10, 34], 0.2, { n: 2, rate: [0.9, 1.06], far: [0.3, 0.8] });
  if (m >= 11 || m <= 2) add("leaf", [11, 30], 0.2, { rate: [0.8, 1.15], far: [0, 0.3] });
  return out;
}

const rung = { day: "", left: 0 }; // the evening bell: how much of it is still to be heard today
const made = new Map<string, Promise<Strip>>();
function voices(names: Creature[]): Promise<Strip> {
  const key = names.join(), was = made.get(key);
  if (was) return was;
  const p = new Promise<Strip>((done) => {
    const here = () => void import("./nature").then((n) => done(n.stripOf(names)));
    try {
      const w = new Worker(new URL("./nature.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Strip>) => (done(e.data), w.terminate());
      w.onerror = () => (w.terminate(), here());
      w.postMessage(names);
    } catch {
      here();
    }
  });
  // The ones of the last hour are let go.
  made.clear();
  made.set(key, p);
  return p;
}

// Somebody in particular, who stays where they are.
type Voice = Call & { next: number; left: number; high: number; to: GainNode };
type Stream = { f: BiquadFilterNode; g: GainNode };
export class Air {
  private all: GainNode; // comes and goes with the place
  private shut: GainNode; // while somebody speaks, or listens
  private buf: AudioBuffer | null = null;
  private at: Strip["at"] = {};
  private calls: Voice[] = [];
  private soft: BiquadFilterNode;
  private water: Stream;
  private wind: Stream;
  private swell: Stream[];
  private src: AudioBufferSourceNode;
  private scene: Scene | null = null;
  private key = "";
  private winter = false;
  private gust = 0; // when the next one comes
  private still = false; // between two of them
  private wave = 0;
  private turn = 0;
  private speed = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private ctx: BaseAudioContext, out: AudioNode, private rnd: () => number = Math.random) {
    this.all = ctx.createGain();
    this.shut = ctx.createGain();
    this.all.gain.value = 0;
    this.all.connect(this.shut).connect(out);
    // One roll of noise for everything that flows.
    const n = Math.floor(ctx.sampleRate * 7.3), roll = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const x = roll.getChannelData(c);
      for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    }
    this.src = ctx.createBufferSource();
    this.src.buffer = roll;
    this.src.loop = true;
    // Water and wind have no hiss in them, unless one is going fast.
    this.soft = ctx.createBiquadFilter();
    this.soft.type = "lowpass";
    this.soft.frequency.value = 1300;
    this.soft.Q.value = 0.4;
    this.soft.connect(this.all);
    const stream = (kind: BiquadFilterType, f: number, q: number, pan = 0): Stream => {
      const s = { f: ctx.createBiquadFilter(), g: ctx.createGain() };
      s.f.type = kind;
      s.f.frequency.value = f;
      s.f.Q.value = q;
      s.g.gain.value = 0;
      this.src.connect(s.f).connect(s.g);
      if (pan && "createStereoPanner" in ctx) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        s.g.connect(p).connect(this.all);
      } else s.g.connect(this.soft);
      return s;
    };
    this.water = stream("bandpass", 330, 0.7);
    this.wind = stream("bandpass", 480, 0.9);
    this.swell = [stream("lowpass", 300, 0.3, -0.35), stream("lowpass", 300, 0.3, 0.35)];
    this.src.start();
  }

  // Where one is now, or nowhere: then it fades away under the music.
  go(scene: Scene | null, when: When = nowThere(), secs = 1.8) {
    const t = this.ctx.currentTime;
    if (scene !== this.scene) this.all.gain.setTargetAtTime(scene ? 1 : 0, t, (scene ? secs : 0.5) / 3);
    this.scene = scene;
    if (!scene) return;
    const calls = callsOf(scene, when), names = [...new Set(calls.flatMap((c) => c.who))].sort(), key = `${scene}${when.month}-${when.day}-${Math.floor(when.hour * 2)}`;
    this.winter = when.month >= 12 || when.month <= 2;
    if (key === this.key) return;
    this.key = key;
    // Every evening anew.
    const day = `${when.month}-${when.day}`, bell = calls.find((c) => c.times)?.times;
    if (bell && rung.day !== day) (rung.day = day), (rung.left = bell);
    const gone = this.calls;
    setTimeout(() => gone.forEach((c) => c.to.disconnect()), 12000);
    this.calls = calls.flatMap((c) => Array.from({ length: c.n }, () => this.somebody(c, t)));
    this.gust = this.wave = t + 0.1;
    void voices(names).then((s) => {
      if (this.key !== key) return;
      this.buf = this.ctx.createBuffer(1, s.x.length, RATE);
      this.buf.copyToChannel(s.x, 0);
      this.at = s.at;
    });
  }
  run() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.pump(), 200);
  }
  hush(on: boolean) {
    this.shut.gain.cancelScheduledValues(0);
    this.shut.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.07 : 0.6);
  }
  duck(on: boolean) {
    if (this.scene) this.all.gain.setTargetAtTime(on ? 0.45 : 1, this.ctx.currentTime, on ? 0.08 : 0.5);
  }
  // How fast one goes, 0 to 1: the wind in one's ears.
  fly(k: number) {
    if (Math.abs(k - this.speed) < 0.04) return;
    this.speed = k;
    const t = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(this.blow(1), t, 0.25);
    this.wind.f.frequency.setTargetAtTime(this.pitch(1), t, 0.25);
    this.soft.frequency.setTargetAtTime(1300 + 2400 * k, t, 0.25);
  }
  private blow = (k: number) => (this.winter ? 0.05 : 0.03) * k * (this.scene === "sea" ? 1.25 : 1) + 0.06 * this.speed ** 1.5;
  private pitch = (k: number) => (this.winter ? 420 : 340) + 170 * k + 700 * this.speed;

  // The farther away, the softer, and the duller. A bell that has been rung this evening is not rung again.
  private somebody(c: Call, t: number): Voice {
    const r = this.rnd, far = c.far[0] + r() * (c.far[1] - c.far[0]), to = this.ctx.createGain(), dull = this.ctx.createBiquadFilter();
    dull.type = "lowpass";
    dull.Q.value = 0.3;
    dull.frequency.value = 15000 * (1 - 0.75 * far);
    to.gain.value = 1 - 0.68 * far;
    let last: AudioNode = to.connect(dull);
    if ("createStereoPanner" in this.ctx) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = (r() * 2 - 1) * c.wide;
      last = last.connect(p);
    }
    last.connect(this.all);
    return { ...c, to, high: c.rate[0] + r() * (c.rate[1] - c.rate[0]), next: t + 0.6 + r() * (c.times ? 4 : c.every[1] * 0.7), left: c.times ? rung.left : Infinity };
  }

  pump(ahead = 0.3) {
    const t = this.ctx.currentTime, r = this.rnd;
    if (!this.scene) return;
    // The wind takes a breath of its own, and then there is hardly anything for a while.
    if (t >= this.gust - ahead) {
      const at = Math.max(t, this.gust), sea = this.scene === "sea", k = this.still ? 0.12 : r() < 0.3 ? 1.6 + r() : 0.5 + r() * 0.8, T = 1.5 + r() * 1.2;
      this.wind.g.gain.setTargetAtTime(this.blow(k), at, T);
      this.wind.f.frequency.setTargetAtTime(this.pitch(k), at, T * 0.8);
      this.water.g.gain.setTargetAtTime(sea ? 0.03 + 0.02 * r() : this.still ? 0.006 : 0.03 * (0.6 + 0.8 * r()), at, 1.1);
      this.water.f.frequency.setTargetAtTime(250 + 230 * r(), at, 1.1);
      this.gust = at + (this.still ? 3 + r() * 5 : 2.5 + r() * 3);
      this.still = !this.still;
    }
    // Waves come in sets, and one of them is large. It swells for a long time, falls over at once, and draws back through the pebbles.
    if (t >= this.wave - ahead && this.scene === "sea") {
      const k = this.turn++, at = Math.max(t, this.wave) + 0.02, { f, g } = this.swell[k % 2], big = (k % 6 === 4 ? 1 : 0.3 + 0.35 * Math.sin((Math.PI * (k % 6)) / 6)) * (0.85 + 0.15 * r()), up = 1.9 + 1.3 * big + r() * 0.6, down = 1.1 + 0.9 * big;
      const to = (p: AudioParam, ways: [when: number, v: number, T: number][]) => (p.cancelScheduledValues(at), ways.forEach(([w, v, T]) => p.setTargetAtTime(v, at + w, T)));
      to(g.gain, [[0, 0.075 * big, up / 1.8], [up, 0.15 * big, 0.16], [up + 0.45, 0.055 * big, 0.7], [up + 1.5, 0.004, down]]);
      to(f.frequency, [[0, 300 + 260 * big, up / 2], [up - 0.1, 1100 + 1500 * big, 0.2], [up + 0.7, 700, 1.3], [up + 3.4, 280, 1]]);
      this.wave = at + up + 1.6 + 1.4 * big + r() * 1.6;
    }
    if (!this.buf) return;
    for (const c of this.calls) {
      if (t < c.next - ahead || !c.left) continue;
      // Whoever slept meanwhile does not make up for it.
      const at = Math.max(t, c.next), who = c.who[Math.floor(r() * c.who.length)], z = this.at[who];
      if (!z) continue;
      const rate = c.high * (0.99 + 0.02 * r()), wait = c.every[0] + r() * (c.every[1] - c.every[0]);
      // The seconds are counted from where it falls silent, only a bell is struck again before.
      c.next = at + wait + (who === "kane" || who === "leaf" || who.startsWith("lap") ? 0 : z[1] / rate);
      c.left--;
      if (c.times) rung.left = c.left;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = this.buf;
      s.playbackRate.value = rate;
      g.gain.value = c.vol * (0.75 + 0.25 * r());
      s.connect(g).connect(c.to);
      s.start(at, z[0], z[1]);
      s.onended = () => g.disconnect();
    }
  }
  stop() {
    clearInterval(this.timer);
    this.scene = null;
    try {
      this.src.stop();
    } catch {}
    this.shut.disconnect();
  }
}
