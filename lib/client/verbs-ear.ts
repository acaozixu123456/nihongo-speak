"use client";

import { audioCtx } from "./audio";
import { encodeWav, setAudioSession } from "./recorder";

// The ear of 言灵千羽 and 言灵金缮 for one answer: opens the mic, notices when the voice starts (that moment is what is timed) and
// when it has stopped, and hands back just the voice as 16 kHz WAV. No button: an answer that has to come at
// once can't wait for one. The mic is shut before anything is played, so iPhone keeps using its speaker.
// Runs on the shared Web Audio context, which has to have been started in a tap (renewAudio()).
const OUT = 16000;
const PRE_S = 0.25; // kept from before the voice was noticed
const MAX_S = 7;
const DEAF_S = 0.25; // at first, while the last notes die away

export type EarEvents = {
  live: () => void; // really listening
  start: (at: number) => void; // the voice began (performance.now())
  end: (wav: Blob) => void;
  level?: (x: number) => void; // 0 to 1, for the ring
  fail: () => void;
};

export class Ear {
  private stream: MediaStream | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private node: ScriptProcessorNode | null = null;
  private sink: GainNode | null = null;
  private bits: Float32Array[] = [];
  private have = 0; // samples in bits
  private floor = 0.004;
  private loud = 0; // seconds of voice in a row
  private hush = 0; // seconds since the last voice
  private voice = 0; // seconds of voice in all
  private from = 0; // when it began, 0 before
  private closed = false;
  private alive = false;
  private age = 0; // seconds heard

  // expect: about how long the answer takes to say; a pause before that much was said isn't the end yet.
  // pause: how long a silence ends it, once enough was said and before that; most: the longest answer.
  // keep: it stays open and hands over one after another, until it is closed.
  constructor(private expect: number, private on: EarEvents, private pause: [number, number] = [0.45, 0.9], private most = MAX_S, private keep = false) {}

  async open() {
    setAudioSession("play-and-record");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (this.closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const ctx = audioCtx();
      this.src = ctx.createMediaStreamSource(stream);
      this.node = ctx.createScriptProcessor(1024, 1, 1);
      this.sink = ctx.createGain();
      this.sink.gain.value = 0;
      this.node.onaudioprocess = (e) => this.hear(new Float32Array(e.inputBuffer.getChannelData(0)), ctx.sampleRate);
      this.src.connect(this.node);
      this.node.connect(this.sink);
      this.sink.connect(ctx.destination);
      // A context iPhone won't run hands over nothing: say so rather than wait for ever.
      setTimeout(() => !this.alive && !this.closed && (this.close(), this.on.fail()), 2500);
    } catch {
      if (this.closed) return;
      this.close();
      this.on.fail();
    }
  }

  private hear(x: Float32Array, rate: number) {
    if (this.closed) return;
    if (!this.alive) {
      this.alive = true;
      this.on.live();
    }
    const dur = x.length / rate;
    let e = 0;
    for (let i = 0; i < x.length; i++) e += x[i] * x[i];
    const rms = Math.sqrt(e / x.length);
    this.on.level?.(Math.min(1, rms * 9));
    this.bits.push(x);
    this.have += x.length;
    this.age += dur;
    const loud = this.age > DEAF_S && rms > Math.max(0.011, this.floor * 3) * (performance.now() < this.shy ? 2.4 : 1);
    if (!this.from) {
      if (loud) this.loud += dur;
      else {
        this.loud = 0;
        if (this.age > DEAF_S) this.floor = this.floor * 0.95 + rms * 0.05;
      }
      // Only the last moment is kept until the voice begins.
      while (this.have - this.bits[0].length > (PRE_S + this.loud) * rate) this.have -= this.bits.shift()!.length;
      // A click is shorter than this, the shortest syllable longer.
      if (this.loud >= 0.08) {
        this.from = performance.now() - this.loud * 1000;
        this.voice = this.loud;
        this.on.start(this.from);
      }
      return;
    }
    if (loud) {
      this.voice += dur;
      this.hush = 0;
    } else this.hush += dur;
    const enough = this.voice >= this.expect * 0.7;
    if (this.hush >= this.pause[enough ? 0 : 1] || this.have / rate > this.most) this.finish(rate);
  }

  // Something is about to sound here for so long: only a voice that is louder than that counts as one.
  private shy = 0;
  mind(ms: number) {
    this.shy = Math.max(this.shy, performance.now() + ms);
  }
  // Said by hand that it is all. False if nothing has been heard yet.
  end() {
    if (this.closed || !this.from) return false;
    this.finish(audioCtx().sampleRate);
    return true;
  }

  private finish(rate: number) {
    const all = new Float32Array(this.have);
    let at = 0;
    for (const b of this.bits) {
      all.set(b, at);
      at += b.length;
    }
    const ratio = rate / OUT;
    const out = new Float32Array(Math.floor(all.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const a = Math.floor(i * ratio);
      const b = Math.min(all.length, Math.max(a + 1, Math.floor((i + 1) * ratio)));
      let s = 0;
      for (let j = a; j < b; j++) s += all[j];
      out[i] = s / (b - a);
    }
    if (this.keep) {
      this.bits = [];
      this.have = this.loud = this.hush = this.voice = this.from = 0;
    } else this.close();
    this.on.end(encodeWav(out, OUT));
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.node) this.node.onaudioprocess = null;
    try {
      this.src?.disconnect();
      this.node?.disconnect();
      this.sink?.disconnect();
    } catch {}
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    setAudioSession("playback");
  }
}
