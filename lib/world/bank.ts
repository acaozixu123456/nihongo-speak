import type { Bank } from "./band";
import { LENGTH, RATE, strip } from "./synth";

// Once per visit; the samples stay when the phone throws its audio away.
let samples: Promise<Float32Array<ArrayBuffer>> | null = null;
export const instruments = () =>
  (samples ??= new Promise((done) => {
    const here = () => done(strip());
    try {
      const w = new Worker(new URL("./synth.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Float32Array<ArrayBuffer>>) => {
        done(e.data);
        w.terminate();
      };
      w.onerror = here;
    } catch {
      here();
    }
  }));
export async function makeBank(ctx: BaseAudioContext): Promise<Bank> {
  const s = await instruments(), buf = ctx.createBuffer(1, LENGTH, RATE);
  buf.copyToChannel(s, 0);
  return { buf, from: 0 };
}
