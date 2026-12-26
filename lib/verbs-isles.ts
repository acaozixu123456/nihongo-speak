// 群島: what the learner knows, as a sea of islands. One island for each verb; which season it has says how the verb changes.
import { FORM_IDS, VERB_LIST, cellKey, frameAsk, lastDays, lineAsk, type FormId, type Verb, type VerbsProgress } from "./verbs-model";
import type { Climate, Plot } from "./world/gunto";
import type { Bloom } from "./world/niwa";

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
export function plant(p: VerbsProgress, id: string, f: FormId, day: string): VerbsProgress {
  const g = grown(p), was = g[id] ?? 0, now = p.said?.[day], had = now?.[id] ?? 0;
  if (p.g && was & bit(f) && had & bit(f)) return p;
  return { ...p, g: { ...g, [id]: was | bit(f) }, said: lastDays({ ...p.said, [day]: { ...now, [id]: had | bit(f) } }) };
}
// ---- 庭 ----
// What floats on the water at home: everything that was right on the last days, each a flower. age: 0 said today and still a bud,
// 1 the last day before that, and so on: not by how long ago it was, so that nobody finds the water empty after a week away.
const ROOM = [14, 22, 9, 5]; // so many of each
export function bloomsOf(p: VerbsProgress, day: string): Bloom[] {
  let said = p.said;
  // Before this was kept there were only the days of a verb: the last of them, with two of its endings.
  if (!said) {
    const g = grown(p), last = [...new Set(Object.values(p.v).map((s) => s.last).filter(Boolean))].sort().slice(-2);
    said = Object.fromEntries(last.map((d) => [d, Object.fromEntries(VERB_LIST.filter((v) => p.v[v.id]?.last === d && g[v.id]).map((v) => [v.id, inBits(g[v.id]).slice(-2).reduce((b, f) => b | bit(f), 0)]))]));
  }
  const days = Object.keys(said).sort().reverse(), old = days.filter((d) => d < day);
  return days.filter((d) => d <= day).flatMap((d) => {
    const age = d === day ? 0 : old.indexOf(d) + 1, left = Object.entries(said[d]).map(([id, b]) => ({ v: VERB_LIST.find((v) => v.id === id), fs: inBits(b).reverse() })).filter((q) => q.v && q.fs.length), out: Bloom[] = [];
    // One of each verb in turn, so that no two of the same lie side by side.
    for (let i = 0; out.length < (ROOM[age] ?? 0) && left.some((q) => q.fs.length > i); i++) for (const q of left) if (q.fs[i] && out.length < ROOM[age]) out.push({ id: q.v!.id, form: q.fs[i], climate: climateOf(q.v!), age, day: d });
    return out;
  });
}
export function plotsOf(p: VerbsProgress, day: string): Plot[] {
  const g = grown(p);
  return VERB_LIST.map((v) => {
    const s = p.v[v.id];
    return { id: v.id, climate: climateOf(v), has: inBits(g[v.id] ?? 0), days: s?.days ?? 0, fog: !!s?.due && s.due <= day && s.n > 0, known: !!v.known || !!s || !!g[v.id], feast: !!p.fire?.[v.id] };
  });
}

// And which islands lie behind it: those of what floats there, one that is dry among them, and the finest of the others.
export function shoresOf(p: VerbsProgress, day: string, blooms: Bloom[], n = 6): Plot[] {
  const all = plotsOf(p, day).filter((q) => q.known), said = new Set(blooms.filter((b) => b.age < 2).map((b) => b.id)), worth = (q: Plot) => q.has.length + q.days * 1.5;
  const wet = all.filter((q) => !q.fog).sort((a, b) => +said.has(b.id) - +said.has(a.id) || worth(b) - worth(a)), dry = all.filter((q) => q.fog).sort((a, b) => worth(b) - worth(a));
  return [...wet.slice(0, 2), ...dry.slice(0, 1), ...wet.slice(2), ...dry.slice(1)].slice(0, n);
}

// ---- 出海 ----
// The hard ones carry one farther: over the next island, to the one behind it.
export const FAR: ReadonlySet<FormId> = new Set<FormId>(["pass", "caus"]);
// What may stand on an island that one comes by without being in the way.
export const STANDS: ReadonlySet<FormId> = new Set<FormId>(["dic", "ta", "tai", "ba", "vol", "ren"]);
export const hopsOf = (f: FormId) => (FAR.has(f) ? 2 : 1);
