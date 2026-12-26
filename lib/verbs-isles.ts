// 群島: what the learner knows, as a sea of islands. One island for each verb; which season it has says how the verb changes.
import { FORM_IDS, VERB_LIST, cellKey, frameAsk, lineAsk, type FormId, type Verb, type VerbsProgress } from "./verbs-model";
import type { Climate, Plot } from "./world/gunto";

export function climateOf(v: Verb): Climate {
  if (v.cls === "1") return "kin";
  if (v.cls !== "5") return "fuji";
  const last = v.id.at(-1)!;
  return "うつる".includes(last) ? "haru" : "むぶぬ".includes(last) ? "natsu" : last === "す" ? "fuyu" : "aki";
}

export const formsOf = (v: Verb): FormId[] => {
  const has = new Set([...v.frames.map((f) => frameAsk(v, f.id).form), ...v.story.map((_, i) => lineAsk(v, i).form)]);
  return FORM_IDS.filter((f) => has.has(f));
};
const bit = (f: FormId) => 1 << FORM_IDS.indexOf(f);
export const inBits = (b: number): FormId[] => FORM_IDS.filter((f) => b & bit(f));
// Before this was kept for every verb there were only the days of a verb and what is known of each ending in its family: from
// those, as many of its endings as it was said rightly, the surest first.
export function guessed(p: VerbsProgress): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of VERB_LIST) {
    const s = p.v[v.id], n = s ? s.n - s.miss : 0;
    if (n <= 0) continue;
    const sure = (f: FormId) => p.c[cellKey(f, v.fam)]?.ok ?? 0;
    out[v.id] = formsOf(v).filter((f) => sure(f) > 0).sort((a, b) => sure(b) - sure(a)).slice(0, n).reduce((b, f) => b | bit(f), 0);
  }
  return out;
}
export const grown = (p: VerbsProgress): Record<string, number> => p.g ?? guessed(p);
export function plant(p: VerbsProgress, id: string, f: FormId): VerbsProgress {
  const g = grown(p), was = g[id] ?? 0;
  return p.g && was & bit(f) ? p : { ...p, g: { ...g, [id]: was | bit(f) } };
}
export function plotsOf(p: VerbsProgress, day: string): Plot[] {
  const g = grown(p);
  return VERB_LIST.map((v) => {
    const s = p.v[v.id];
    return { id: v.id, climate: climateOf(v), has: inBits(g[v.id] ?? 0), days: s?.days ?? 0, fog: !!s?.due && s.due <= day && s.n > 0, known: !!v.known || !!s || !!g[v.id], feast: !!p.fire?.[v.id] };
  });
}

// ---- 出海 ----
// The hard ones carry one farther: over the next island, to the one behind it.
export const FAR: ReadonlySet<FormId> = new Set<FormId>(["pass", "caus"]);
// What may stand on an island that one comes by without being in the way.
export const STANDS: ReadonlySet<FormId> = new Set<FormId>(["dic", "ta", "tai", "ba", "vol", "ren"]);
export const hopsOf = (f: FormId) => (FAR.has(f) ? 2 : 1);
