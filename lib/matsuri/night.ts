// One night of the festival: the picture and the band, kept on the same beat. A page tells it what happened
// (a key was right, a word was wrong) and it makes the show of it.
import { audioCtx, currentAudio } from "@/lib/client/audio";
import { onSound } from "@/lib/client/player";
import { setAudioSession } from "@/lib/client/recorder";
import type { Key } from "@/lib/verbs-model";
import { Band, decodeBank, type Bank } from "./band";
import { pictureOf } from "./pictures";
import { makeRiver, type River } from "./river";
import { INKS, botan, kamuro, kiku, picture, ringed, senrin, yashi, type Shell } from "./shells";
import { phrasesFor, type Song } from "./songs";

type V3 = [number, number, number];

// ---- The sounds, fetched once ----
let data: Promise<ArrayBuffer> | null = null;
let bank: Promise<Bank> | null = null;
export const fetchBank = () => (data ??= fetch("/matsuri/band.1.mp3").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).catch((e) => ((data = null), Promise.reject(e))));
const bankFor = (ctx: BaseAudioContext) => (bank ??= fetchBank().then((d) => decodeBank(ctx, d.slice(0))).catch((e) => ((bank = null), Promise.reject(e))));

const MUSIC = "matsuri:music";
export const musicOn = () => {
  try {
    return localStorage.getItem(MUSIC) !== "0";
  } catch {
    return true;
  }
};

// Every key has its colour and its flower, so the row a sound is on can be seen in the sky: あ red, い gold,
// う green, え blue, お violet.
export const KEY_INK: Record<Key, V3> = { a: INKS.red, i: INKS.gold, u: INKS.green, e: INKS.blue, o: INKS.violet, tsu: INKS.silver, n: INKS.pink, ii: INKS.cyan, ped: INKS.peach };
const KEY_SHELL: Record<Key, Shell> = {
  a: kiku(INKS.red, INKS.gold), i: kiku(INKS.gold, INKS.red), u: botan(INKS.green, INKS.lemon), e: ringed(INKS.blue, INKS.gold), o: botan(INKS.violet, INKS.pink),
  tsu: senrin(INKS.silver, INKS.gold), n: ringed(INKS.pink, INKS.silver), ii: yashi(INKS.cyan), ped: kamuro(0.72),
};
export type Grade = "fast" | "fine" | "ok";
const SIZE: Record<Grade, number> = { fast: 1.1, fine: 0.88, ok: 0.68 };
const REFRAIN = 24;

export class Night {
  river: River | null = null;
  band: Band | null = null;
  private el: HTMLCanvasElement;
  private raf = 0;
  private lastDraw = 0;
  private off: () => void;
  private at = 0;
  private lines: ReturnType<typeof phrasesFor> = [];
  private song: Song | null = null;
  private side = 1;
  private show: { keys: { key: Key; grade: Grade | null }[]; pic?: string; done?: () => void } | null = null;
  calm = false; // nobody is playing: a slower picture will do
  combo = 0;
  frames = { n: 0, late: 0, worst: 0 };

  constructor(host: HTMLElement, o: { snow: number; moon: number }) {
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-hidden", "true");
    host.appendChild(this.el);
    try {
      this.river = makeRiver(this.el, { ...o, maxDpr: 2 });
    } catch (e) {
      console.warn("no picture", e); // the page has a painted sky behind it
    }
    this.off = onSound((on) => this.band?.duck(on));
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      const gap = t - this.lastDraw;
      if (this.calm && !this.river?.busy && gap < 30) return;
      if (this.lastDraw && gap < 1000) {
        this.frames.n++;
        if (gap > 34 && !this.calm) this.frames.late++;
        this.frames.worst = Math.max(this.frames.worst, gap);
      }
      this.lastDraw = t;
      this.beats();
      this.river?.render(t);
    };
    this.raf = requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", this.hide);
    document.addEventListener("pointerdown", this.touch);
  }
  // The first tap after coming back to the page: the old audio is gone by then, so the band is hired anew.
  private touch = () => {
    if (this.band) setTimeout(() => this.band?.ctx !== currentAudio() && void this.sound(), 0);
  };
  private hide = () => {
    if (document.hidden) this.band?.music(false);
    else if (musicOn()) this.band?.music(true);
  };
  destroy() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener("visibilitychange", this.hide);
    document.removeEventListener("pointerdown", this.touch);
    this.off();
    this.band?.stop(0.2);
    this.river?.destroy();
    this.el.remove();
  }

  // ---- Sound ----
  // From a tap. The phone may have thrown the old audio away while the page was hidden: a new band is hired.
  async sound(): Promise<Band | null> {
    try {
      const ctx = audioCtx();
      const b = await bankFor(ctx);
      if (this.band && this.band.ctx === currentAudio()) return this.band;
      const old = this.band;
      this.band = new Band(audioCtx(), b);
      this.band.music(musicOn());
      this.band.hush(this.quiet);
      const was = old?.playing;
      old?.stop(0);
      if (was && this.song) {
        this.band.level = old!.level;
        this.band.start(this.song);
        this.band.run();
      }
      return this.band;
    } catch {
      return null;
    }
  }
  // The band holds its breath while somebody speaks, also when it was only just hired.
  private quiet = false;
  hush(on: boolean) {
    this.quiet = on;
    this.band?.hush(on);
  }
  setMusic(on: boolean) {
    try {
      localStorage.setItem(MUSIC, on ? "1" : "0");
    } catch {}
    this.band?.music(on);
  }
  async begin(song: Song, slots: number) {
    this.song = song;
    this.lines = phrasesFor(song, Math.max(2, slots));
    this.at = 0;
    this.combo = 0;
    this.show = null;
    // Heard with the phone's side switch on silent too, like the voices are.
    if (!this.quiet) setAudioSession("playback");
    const b = await this.sound();
    if (!b || this.song !== song) return;
    b.level = 0;
    b.dull(false);
    b.hush(this.quiet);
    b.start(song);
    b.run();
  }
  end() {
    this.song = null;
    this.show = null;
    this.band?.stop(0.7);
  }
  private get clock() {
    return this.band?.ctx.currentTime ?? performance.now() / 1000;
  }
  private setLevel() {
    if (this.band) this.band.level = this.combo >= 11 ? 4 : this.combo >= 7 ? 3 : this.combo >= 4 ? 2 : this.combo >= 2 ? 1 : 0;
    this.river?.lanterns(Math.min(1, 0.25 + this.combo * 0.09));
  }
  // The next phrase of the song: seconds from now until the shell should burst.
  private phrase(last = false): number {
    if (!this.band?.playing) return 0.6;
    const l = last ? this.lines[this.lines.length - 1] : this.lines[Math.min(this.at, this.lines.length - 2)];
    this.at++;
    return Math.max(0.1, this.band.cue(l.p, l.lift, l.first, this.at, last ? 0.8 : undefined, last) - this.clock);
  }

  // ---- The show ----
  private boom(size: number, wait: number, x: number, long = false) {
    const b = this.band;
    if (!b) return;
    const at = this.clock + wait;
    b.fx(size > 1 ? "boomL" : size > 0.6 ? "boom" : "pop", 0.34 + size * 0.24, { at, rate: 1.12 - size * 0.12 + Math.random() * 0.06, pan: (x - 0.5) * 0.9 });
    if (size > 0.75) b.fx(long ? "crackleL" : "crackle", 0.13 + size * 0.07, { at: at + 0.32, pan: (x - 0.5) * 0.9, rate: 0.9 + Math.random() * 0.25 });
  }
  // From where on the screen a shell of this key goes up.
  static place(el: Element | null) {
    if (!el) return { x: 0.5, y: 0.2 };
    const r = el.getBoundingClientRect();
    return { x: (r.left + r.width / 2) / innerWidth, y: 1 - (r.top + r.height * 0.3) / innerHeight };
  }

  // Right: up it goes, to burst on the beat. small: a shell beside the constellation. Returns seconds to the burst.
  fire(key: Key, from: { x: number; y: number }, o: { grade: Grade; fixed?: boolean; small?: boolean; charge?: number }): number {
    this.combo = o.fixed ? 0 : this.combo + 1;
    this.setLevel();
    const b = this.band;
    b?.dull(false);
    const wait = this.phrase();
    const R = this.river;
    const size = o.fixed ? 0.5 : (o.charge ?? SIZE[o.grade]);
    const home = 0.2 + 0.6 * from.x;
    const x = o.small ? (this.side = -this.side) * 0.33 + 0.5 : home + (Math.random() - 0.5) * 0.1;
    const y = o.small ? 0.3 + Math.random() * 0.14 : (o.charge ? 0.6 : 0.46) + Math.random() * 0.12;
    b?.drum("taikoL", 0.5);
    b?.fx("launch", 0.5);
    if (size > 0.6) b?.fx("whistle", 0.13, { rate: Math.max(0.8, 0.95 / Math.max(0.5, wait)), pan: (x - 0.5) * 0.8, len: wait });
    R?.rocket(from.x, from.y, x, y, wait);
    R?.spray(from.x, from.y, 16, KEY_INK[key], { up: 0.5, wide: 0.25, life: 0.5 });
    const shell = o.charge ? kamuro(1) : KEY_SHELL[key];
    R?.burst(shell, x, y, { wait, scale: o.small ? size * 0.6 : size });
    if (o.charge) R?.burst(KEY_SHELL[key], x, y, { wait, scale: size * 0.55 });
    this.boom(size, wait, x, !!o.charge || key === "ped");
    // A long run of right answers brings its own company.
    const beat = b?.spb ?? 0.55;
    if (!o.small && !o.fixed && this.combo >= 5) {
      const n = this.combo >= 12 ? 3 : this.combo >= 8 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const w = wait + beat * (0.5 + i * 0.5);
        const sx = (x + 0.33 + i * 0.29) % 0.86 + 0.07;
        R?.burst(KEY_SHELL[(["a", "o", "e", "u", "i", "n"] as Key[])[(this.combo + i * 2) % 6]], sx, 0.3 + ((i * 0.37 + this.combo * 0.13) % 0.4), { wait: w, scale: 0.42 });
        this.boom(0.45, w, sx);
      }
    }
    return wait;
  }
  // Wrong: it leaves the tube, coughs and drops into the river.
  fizzle(from: { x: number; y: number }, sound = true) {
    this.combo = 0;
    this.setLevel();
    const R = this.river;
    if (R) {
      R.rocket(from.x, from.y, from.x + (Math.random() - 0.5) * 0.1, 0.1, 0.42, [0.7, 0.45, 0.3]);
      setTimeout(() => R.spray(from.x, R.horizon + 0.07, 14, [0.5, 0.4, 0.38], { up: 0.05, wide: 0.12, life: 0.9, size: 0.012 }), 400);
    }
    if (sound) this.band?.fx("fizz", 0.55);
    this.band?.dull(true);
  }
  // Said aloud: it climbs while it is being decided. Returns what to do then.
  climb(from: { x: number; y: number }) {
    const b = this.band;
    b?.fx("launch", 0.45);
    const stop = this.river?.climb(from.x, from.y, 0.5, 0.62);
    let over = false;
    return {
      // As fire(), from where it is.
      burst: (key: Key, o: { grade: Grade; small?: boolean; charge?: number }): number => {
        if (over) return 0;
        over = true;
        this.combo++;
        this.setLevel();
        b?.dull(false);
        const wait = Math.min(this.phrase(), 0.9);
        const size = o.charge ?? SIZE[o.grade];
        const to = stop?.(wait) ?? { x: 0.5, y: 0.6 };
        this.river?.burst(o.charge ? kamuro(1) : KEY_SHELL[key], to.x, to.y, { wait, scale: o.small ? size * 0.6 : size });
        this.boom(size, wait, 0.5, !!o.charge);
        return wait;
      },
      fizzle: () => {
        if (over) return;
        over = true;
        const to = stop?.(0.05) ?? { x: 0.5, y: 0.6 };
        const R = this.river;
        R?.spray(to.x, R.horizon + to.y * (1 - R.horizon), 26, [0.6, 0.46, 0.4], { up: 0.02, wide: 0.16, life: 1.2, size: 0.012 });
        this.combo = 0;
        this.setLevel();
        b?.fx("fizz", 0.55);
        b?.dull(true);
      },
      // Nothing was heard: it goes out without a word.
      drop: () => {
        if (over) return;
        over = true;
        stop?.(0.3);
      },
    };
  }
  // The verb's own firework.
  picture(id: string, x: number, y: number, wait = 0, scale = 1, ink: V3 = INKS.gold) {
    this.river?.burst(picture(ink), x, y, { wait, scale, icon: { id, pts: pictureOf(id) } });
    this.boom(0.9 * scale, wait, x);
  }
  // Somebody touches the sky.
  tap(x: number, y: number, id?: string) {
    const R = this.river;
    if (!R) return;
    const up = Math.min(0.82, Math.max(0.2, (y - R.horizon) / (1 - R.horizon)));
    this.band?.fx("launch", 0.4);
    R.rocket(x, R.horizon, x, up, 0.55);
    if (id) this.picture(id, Math.min(0.74, Math.max(0.26, x)), up, 0.55, 0.8, Object.values(KEY_INK)[Math.floor(Math.random() * 9)]);
    else {
      const ks = Object.values(KEY_SHELL);
      R.burst(ks[Math.floor(Math.random() * ks.length)], x, up, { wait: 0.55, scale: 0.7 });
      this.boom(0.7, 0.55, x);
    }
  }

  // ---- 连发 ----
  rush(on: boolean) {
    this.band?.dull(false);
    this.band?.rush(on);
    if (on) this.river?.lanterns(1);
    else this.setLevel();
  }
  // One of many, at once: they fan out over the river from left to right and back.
  volley(k: number, key: Key, from: { x: number; y: number }) {
    const at = this.band?.playing ? this.band.pluck(k) - this.clock : 0.05;
    const i = k % 12;
    const x = 0.14 + 0.72 * (i < 6 ? i / 5 : (11 - i) / 5);
    const y = 0.34 + ((k * 0.618) % 1) * 0.42;
    const R = this.river;
    R?.spray(from.x, from.y, 12, KEY_INK[key], { up: 0.6, wide: 0.22, life: 0.4 });
    R?.rocket(x, R.horizon, x, y, 0.16 + at);
    R?.burst(KEY_SHELL[key], x, y, { wait: 0.16 + at, scale: 0.5 + Math.min(0.35, k * 0.02) });
    this.boom(0.5 + Math.min(0.3, k * 0.015), 0.16 + at, x);
    this.band?.drum(k % 4 ? "taikoH" : "taikoL", 0.45, this.clock + at);
  }

  // ---- The end of the night: everything there is left, on the beat, under the last phrase ----
  finale(from: { x: number; y: number }, pic?: string): number {
    const spb = this.band?.spb ?? 0.55;
    if (this.band) this.band.level = 4;
    const t = this.phrase(true);
    const R = this.river;
    R?.lanterns(1);
    this.band?.fx("launch", 0.6);
    this.band?.fx("whistle", 0.16, { rate: 0.85 });
    R?.rocket(from.x, from.y, 0.5, 0.62, t);
    const go = (beat: number, shell: Shell, x: number, y: number, scale: number) => {
      R?.burst(shell, x, y, { wait: t + beat * spb, scale });
      this.boom(scale, t + beat * spb, x, scale > 1);
    };
    go(0, kamuro(1), 0.5, 0.62, 1.15);
    const ks = Object.values(KEY_SHELL);
    for (let i = 0; i < 12; i++) go(1 + i * 0.25, ks[(i * 4) % 9], 0.1 + ((i * 0.37) % 0.8), 0.26 + ((i * 0.23) % 0.4), 0.45 + (i % 3) * 0.08);
    go(4, kiku(INKS.gold, INKS.red), 0.26, 0.6, 0.85);
    go(4, kiku(INKS.gold, INKS.red), 0.74, 0.6, 0.85);
    if (pic) this.picture(pic, 0.5, 0.58, t + 5 * spb, 1.15);
    go(pic ? 8 : 6, kamuro(1), 0.5, 0.64, 1.3);
    go(pic ? 8.5 : 6.5, kamuro(1), 0.18, 0.5, 0.8);
    go(pic ? 8.5 : 6.5, kamuro(1), 0.82, 0.5, 0.8);
    return t + (pic ? 11 : 9) * spb;
  }

  // The night over again without a pause: the whole song, every phrase with the shell that was fired for it.
  async replay(song: Song, keys: { key: Key; grade: Grade | null }[], pic: string | undefined, on: (i: number) => void) {
    const b = await this.sound();
    if (!b) return;
    this.song = song;
    b.level = 3;
    b.dull(false);
    b.start(song);
    // Not longer than a song: the last part of a long night.
    const from = Math.max(0, keys.length - REFRAIN);
    const part = keys.slice(from);
    b.line(phrasesFor(song, part.length).map((l, i) => ({ ...l, n: from + i })));
    b.run();
    this.show = { keys, pic, done: () => on(-1) };
    this.onPart = on;
  }
  private onPart: (i: number) => void = () => {};
  private beats() {
    const b = this.band;
    if (!b) return;
    while (b.hits.length && b.hits[0].at <= b.ctx.currentTime + 0.02) {
      const h = b.hits.shift()!;
      const s = this.show;
      if (!s || h.n < 0) continue;
      if (h.kind === "phrase") {
        this.onPart(h.n);
        const k = s.keys[h.n];
        const last = h.n === s.keys.length - 1;
        if (!k) continue;
        b.level = last ? 4 : 3;
        if (last) {
          this.river?.burst(kamuro(1), 0.5, 0.62, { scale: 1.2 });
          if (s.pic) this.picture(s.pic, 0.5, 0.58, b.spb * 3, 1.1);
          this.river?.burst(kamuro(1), 0.5, 0.62, { scale: 1.35, wait: b.spb * 6 });
          this.boom(1, b.spb * 6, 0.5, true);
          this.show = null;
          s.done?.();
        } else if (k.grade) {
          const x = 0.24 + ((h.n * 0.381) % 0.52);
          this.river?.burst(KEY_SHELL[k.key], x, 0.42 + ((h.n * 0.27) % 0.24), { scale: SIZE[k.grade] * 0.95 });
          this.boom(SIZE[k.grade] * 0.8, 0, x);
        }
      } else if (h.kind === "note") {
        const x = 0.12 + ((h.at * 0.73) % 0.76);
        this.river?.burst(TINY[Math.floor(h.at * 7) % TINY.length], x, 0.2 + ((h.at * 1.37) % 0.36), { scale: 0.3 });
      }
    }
  }
}
const TINY = [botan(INKS.pink, INKS.lemon), botan(INKS.cyan, INKS.silver), botan(INKS.gold, INKS.red), ringed(INKS.violet, INKS.gold)];

// How round the moon is over Japan now, from the new moon of 2000-01-06: -1 to 1, waning below 0.
export function moonNow(t = Date.now()): number {
  const age = (((t / 86400000 - 10962.76) % 29.530588) + 29.530588) % 29.530588;
  const lit = (1 - Math.cos((age / 29.530588) * 2 * Math.PI)) / 2;
  return (age < 14.77 ? 1 : -1) * Math.max(0.06, lit);
}
