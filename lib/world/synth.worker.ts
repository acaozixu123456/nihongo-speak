// Makes the instruments away from the page.
import { strip } from "./synth";

const me = self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void };
const s = strip();
me.postMessage(s, [s.buffer]);
