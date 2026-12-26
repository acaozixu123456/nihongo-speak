// Works out the voices of this hour away from the page.
import { stripOf, type Creature } from "./nature";

const me = self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void; onmessage: ((e: MessageEvent<Creature[]>) => void) | null };
me.onmessage = (e) => {
  const s = stripOf(e.data);
  me.postMessage(s, [s.x.buffer]);
};
