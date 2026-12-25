// Folds a page of the world away from the page being looked at, so the picture never stops for it.
import type { Country } from "./land";
import { folded } from "./needle";

const me = self as unknown as { onmessage: (e: MessageEvent<{ id: number; c: Country; kind: number }>) => void; postMessage: (m: unknown, t: Transferable[]) => void };
me.onmessage = (e) => {
  const { id, c, kind } = e.data;
  const r = folded(c, kind);
  me.postMessage({ id, r }, [r.pos.buffer, r.piv.buffer, r.nor.buffer, r.col.buffer, r.aux.buffer, r.idx.buffer]);
};
