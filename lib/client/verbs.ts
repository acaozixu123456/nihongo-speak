"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { plant } from "@/lib/verbs-isles";
import { jstToday, plain, type Src } from "@/lib/kintsugi-model";
import { BLACK, PLAIN,
  FORMS, FORM_IDS, FRAMES, GOAL_MS, VERB, VERB_LIST, addVerbDay, cellKey, cellLevel, emptyVerbs, formOf, frameAsk, lineAsk, mergeVerbs, play as playKey, playedCell, playedVerb, rightKey, spoken,
  type Ask, type FormId, type Key, type Verb, type VerbsProgress,
} from "@/lib/verbs-model";
import { FOLDS, WAYS, flickOf, grow, verbsOf, type Link } from "@/lib/verbs-chain";
import { shuffle } from "./kintsugi";
import { play, preload, recording, ttsUrl } from "./player";
import { decode } from "./recorder";
import type { HeardVerb } from "@/app/api/verbs/hear/route";

// ---- What the phone keeps ----
const PROG = "verbs:progress";
function kept(): VerbsProgress {
  try {
    const p = JSON.parse(localStorage.getItem(PROG) ?? "null") as VerbsProgress | null;
    return p ? mergeVerbs(emptyVerbs(), p) : emptyVerbs();
  } catch {
    return emptyVerbs();
  }
}

export type Verbs = { p: VerbsProgress; ready: boolean; update: (f: (p: VerbsProgress) => VerbsProgress) => VerbsProgress };

// Shown from the phone at once, then brought in line with the server; saved there a moment after the last answer.
export function useVerbs(): Verbs {
  const [p, setP] = useState<VerbsProgress>(emptyVerbs());
  const [ready, setReady] = useState(false);
  const now = useRef(p);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const put = useCallback((q: VerbsProgress) => {
    now.current = q;
    try {
      localStorage.setItem(PROG, JSON.stringify(q));
    } catch {}
    setP(q);
  }, []);
  const push = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    fetch("/api/verbs", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(now.current), keepalive: true })
      .then((r) => (r.ok ? r.json() : null))
      .then((q: VerbsProgress | null) => q && put(mergeVerbs(q, now.current)))
      .catch(() => {});
  }, [put]);
  useEffect(() => {
    put(kept());
    const slow = setTimeout(() => setReady(true), 1500);
    // A phone that has played before starts from its own copy without waiting.
    if (Object.keys(now.current.c).length) setReady(true);
    fetch("/api/verbs")
      .then((r) => (r.ok ? r.json() : null))
      .then((q: VerbsProgress | null) => q && put(mergeVerbs(q, now.current)))
      .catch(() => {})
      .finally(() => {
        clearTimeout(slow);
        setReady(true);
      });
    const hide = () => document.hidden && timer.current && push();
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(slow);
      document.removeEventListener("visibilitychange", hide);
      if (timer.current) push();
    };
  }, [put, push]);
  const update = useCallback(
    (f: (p: VerbsProgress) => VerbsProgress) => {
      const q = f(now.current);
      put(q);
      clearTimeout(timer.current);
      timer.current = setTimeout(push, 3000);
      return q;
    },
    [put, push],
  );
  return { p, ready, update };
}

// ---- Sound ----
const VOICE = "ja-JP-Nanami:DragonHDLatestNeural|ja-JP-NanamiNeural";
const url = (text: string) => ttsUrl(text, VOICE);
export const sayAsk = (a: Ask) => play(url(spoken(a))).catch(() => {});
export const sayText = (src: string) => play(url(plain(src))).catch(() => {});
export const warmSay = (words: Src[]) => preload(words.map((w) => url(plain(w))));
// The same as bare sound, 16000 samples a second.
export const soundOf = (src: Src) => recording(url(plain(src))).then(decode);
export const warmDeck = (cards: Card[]) => preload(cards.flatMap((c) => (c.k === "play" ? [url(spoken(c.ask))] : c.k === "meet" ? [url(c.v.id)] : [])));

// ---- A sitting ----
// word: the verb is given (飲む); without it, it has to be found from the Chinese. tail: the ending is given.
export type Play = { k: "play"; ask: Ask; at: { line?: number; frame?: string }; word: boolean; tail: boolean; part: Part; slot: number; again?: number };
// Every right answer there ever was is a crane.
export const cranes = (p: VerbsProgress) => Object.values(p.c).reduce((n, c) => n + c.ok, 0);
export type Part = "warm" | "story" | "scale" | "mix" | "retell";
export type Card = Play | { k: "meet"; v: Verb } | { k: "rule"; form: FormId };

const lv = (p: VerbsProgress, f: FormId, v: Verb) => cellLevel(p.c[cellKey(f, v.fam)]);
export const started = (p: VerbsProgress, v: Verb) => v.known || !!p.v[v.id];
export const pool = (p: VerbsProgress) => VERB_LIST.filter((v) => started(p, v));
export const dueVerbs = (p: VerbsProgress, day = jstToday()) => VERB_LIST.filter((v) => p.v[v.id]?.due && p.v[v.id].due <= day);
export const nextVerb = (p: VerbsProgress) => VERB_LIST.find((v) => !started(p, v)) ?? null;

// The endings in the order they come in. Six to begin with, all of which an N4 learner has met; one more each
// time those so far have been said right a few times.
const ORDER: FormId[] = ["nai", "te", "masu", "ta", "tai", "dic", "pot", "ba", "ren", "vol", "imp", "pass", "caus"];
const okOf = (p: VerbsProgress, f: FormId) => Object.entries(p.c).reduce((n, [k, c]) => (k.startsWith(`${f}:`) ? n + c.ok : n), 0);
export function openForms(p: VerbsProgress): FormId[] {
  let k = 6;
  while (k < ORDER.length && ORDER.slice(0, k).filter((f) => okOf(p, f) < 4).length <= 1) k++;
  return ORDER.slice(0, k);
}

// Everything that can be asked of a verb: its sentence patterns, and the lines of its story once that was told.
type Can = { v: Verb; form: FormId; line?: number; frame?: string };
function can(v: Verb, p: VerbsProgress): Can[] {
  const frames = v.frames.map((f): Can => ({ v, form: formOf(FRAMES[f.id].tail), frame: f.id }));
  const told = p.v[v.id]?.story || v.known;
  return told ? [...frames, ...v.story.map((l, line): Can => ({ v, form: formOf(l.tail), line }))] : frames;
}

const askOf = (c: Can): Ask => (c.frame ? frameAsk(c.v, c.frame) : lineAsk(c.v, c.line!));
const at = (c: Can) => (c.frame ? { frame: c.frame } : { line: c.line });
// The ending is no longer given once it comes at once for verbs like this; the word, once it is known.
function card(c: Can, p: VerbsProgress, part: Part, word?: boolean): Play {
  const l = lv(p, c.form, c.v);
  const s = p.v[c.v.id];
  const knows = c.v.known ? l >= 2 || (s?.days ?? 0) > 0 : (s?.days ?? 0) > 0;
  return { k: "play", ask: askOf(c), at: at(c), word: word ?? !knows, tail: l < 3 || part === "scale", part, slot: 0 };
}

// What a slip comes back as: never the same sentence, since then it is the window that is remembered and not the rule. The
// first time the same change on another verb of its kind (頼みたい, 飲みたい), the second time on one of another kind that goes to
// the same storey (遊びたい). Where it was the word that didn't come to mind it is the same word, in another sentence and
// again only from what it means. deck: what is asked in this flight.
export function anew(p: VerbsProgress, c: Play, deck: Card[], word: boolean): Play {
  const v = c.ask.v, form = c.ask.form, key = rightKey(v, form), on = deck.flatMap((x) => (x.k === "play" ? [x] : []));
  const asked = (x: Can) => on.some((o) => o.ask.v === x.v && o.at.frame === x.frame && o.at.line === x.line) || (x.v === v && x.frame === c.at.frame && x.line === c.at.line);
  const open = openForms(p), near = on.slice(-1).concat(on.filter((x) => x.again)).map((x) => x.ask.v);
  const other = (x: Can) => !(x.v === v && x.frame === c.at.frame && x.line === c.at.line), like = (x: Can) => x.v.cls === v.cls && rightKey(x.v, x.form) === key && other(x), every = word ? [] : pool(p).flatMap((o) => can(o, p));
  const same = word ? can(v, p).filter((x) => (open.includes(x.form) || x.form === form) && other(x)) : every.filter((x) => x.form === form && like(x));
  // An ending that is only in one sentence yet: another one on the same storey, 頼まれて and 飲まない.
  const all = same.length ? same : every.filter((x) => FORMS[x.form].row === FORMS[form].row && open.includes(x.form) && like(x));
  const worth = (x: Can) => (asked(x) ? -8 : 0) + (word ? (x.form === form ? 0 : 2) : (x.v === v ? -6 : 0) + (near.includes(x.v) ? -3 : 0) + ((x.v.fam === v.fam) === !c.again ? 4 : 0) + (x.v.known ? 1 : 0) + (x.frame ? 1 : 0)) + Math.random();
  const [to] = all.map((x) => ({ x, k: worth(x) })).sort((a, b) => b.k - a.k);
  const again = (c.again ?? 0) + 1;
  return to ? { ...c, ask: askOf(to.x), at: at(to.x), word: !word, tail: true, again } : { ...c, word: true, tail: true, again };
}

// Takes cards one at a time, the best by score with a little chance in it, never the same verb twice running.
function draw(from: Can[], n: number, score: (c: Can) => number, used: Map<string, number>, last: { v: string }): Can[] {
  const out: Can[] = [];
  const left = shuffle(from).map((c) => ({ c, s: score(c) + Math.random() * 1.5 }));
  const key = (c: Can) => `${c.v.id}/${c.frame ?? c.line}`;
  while (out.length < n) {
    let best = -1;
    let top = -Infinity;
    left.forEach(({ c, s }, i) => {
      const x = s - (used.get(c.v.id) ?? 0) * 1.6 - (used.get(key(c)) ?? 0) * 50 - (out.filter((o) => o.form === c.form).length) * 1.2 - (c.v.id === last.v ? 30 : 0);
      if (x > top) [best, top] = [i, x];
    });
    if (best < 0) break;
    const c = left.splice(best, 1)[0].c;
    out.push(c);
    last.v = c.v.id;
    used.set(c.v.id, (used.get(c.v.id) ?? 0) + 1);
    used.set(key(c), 1);
  }
  return out;
}

// The ending to drill today: the slowest or least sure of the open ones, not the one from last time.
export function scaleForm(p: VerbsProgress): FormId {
  const vs = pool(p);
  const forms = openForms(p).filter((f) => f !== "dic" && vs.filter((v) => can(v, p).some((c) => c.form === f)).length >= 5);
  const score = (f: FormId) => {
    const ls = [...new Set(vs.map((v) => v.fam))].map((fam) => cellLevel(p.c[cellKey(f, fam)]));
    return ls.reduce<number>((n, x) => n + x, 0) / ls.length + (p.scale?.f === f ? 3 : 0);
  };
  return [...forms].sort((a, b) => score(a) - score(b) || ORDER.indexOf(a) - ORDER.indexOf(b))[0] ?? "nai";
}

// The first flight begins with one ending, 〜ない, on a few common verbs: two that move along the row, one that drops
// its る, and one more. What has to be done is learned before what is right: none of those that only look as if they
// dropped it, 帰る, and not 買う to 買わ before anything else.
function firstCards(p: VerbsProgress, used: Map<string, number>, last: { v: string }): Card[] {
  const from = pool(p).filter((v) => v.known).flatMap((v) => can(v, p)).filter((c) => c.frame && c.form === "nai" && !(c.v.cls === "5" && c.v.fam === "る"));
  const fams = new Set<string>();
  return (["5", "5", "1", "5"] as const).flatMap((cls, i) => {
    const [c] = draw(from.filter((x) => x.v.cls === cls && !fams.has(x.v.fam) && (i || x.v.fam !== "う")), 1, (x) => (x.frame === "nai" ? 3 : 0), used, last);
    if (c) fams.add(c.v.fam);
    return c ? [{ ...card(c, p, "warm", true), tail: true }] : [];
  });
}
const NEW = 8; // right answers until it is no longer the first flight

const WARM = 4;
const SCALE = 6;
const MIX = 9;
const number = (cards: Card[]): Card[] => {
  let n = 0;
  return cards.map((c) => (c.k === "play" ? { ...c, slot: n++ } : c));
};

function scaleCards(p: VerbsProgress, form: FormId, n: number, used: Map<string, number>, last: { v: string }): Card[] {
  const from = pool(p).flatMap((v) => can(v, p)).filter((c) => c.form === form);
  // One verb of each kind before a second of any: the ending is the same, what happens to the verb isn't.
  const fams = new Map<string, number>();
  const out: Can[] = [];
  for (let i = 0; i < n; i++) {
    const [c] = draw(from.filter((x) => !out.includes(x)), 1, (x) => 6 - (fams.get(x.v.fam) ?? 0) * 6 - lv(p, form, x.v) - (x.frame ? 0 : 0.8), used, last);
    if (!c) break;
    out.push(c);
    fams.set(c.v.fam, (fams.get(c.v.fam) ?? 0) + 1);
  }
  const met = okOf(p, form) >= 3;
  return [...(met ? [] : [{ k: "rule" as const, form }]), ...out.map((c) => card(c, p, "scale", true))];
}

// Warm up on what is due, meet one new verb in a five-line story, drill one ending across verbs, then everything
// mixed, and last the new verb's story again from the Chinese alone. Drilling one ending makes the rule run;
// only mixing makes it come when it is needed; the word is met in a story, then has to be found again.
export function sitting(p: VerbsProgress): Card[] {
  const day = jstToday();
  const used = new Map<string, number>();
  const last = { v: "" };
  const vs = pool(p);
  const open = openForms(p);
  const due = dueVerbs(p, day);
  const fresh = due.length > 14 ? null : nextVerb(p);
  const cans = vs.flatMap((v) => can(v, p)).filter((c) => open.includes(c.form));
  const isDue = new Set(due.map((v) => v.id));
  const first = cranes(p) < NEW || readTaught().n < 3;
  const warm = first ? [] : draw(cans, WARM, (c) => (isDue.has(c.v.id) ? 6 : 0) + lv(p, c.form, c.v) * 1.2 + (c.v.known ? 1 : 0), used, last);
  const out: Card[] = first ? firstCards(p, used, last) : warm.map((c) => card(c, p, "warm", isDue.has(c.v.id) ? false : undefined));
  if (fresh) {
    out.push({ k: "meet", v: fresh });
    fresh.story.forEach((_, line) => out.push(card({ v: fresh, form: lineAsk(fresh, line).form, line }, p, "story", true)));
    last.v = fresh.id;
  }
  const form = first ? "te" : scaleForm(p);
  out.push(...scaleCards(p, form, SCALE, used, last));
  const weak = (c: Can) => (3 - lv(p, c.form, c.v)) * 1.3 + (isDue.has(c.v.id) ? 3 : 0) + (c.v.known ? 0 : 1.2) - (c.form === form ? 1.5 : 0) + (c.line !== undefined ? 0.6 : 0);
  out.push(...draw(cans, first ? MIX - 4 : MIX, weak, used, last).map((c) => card(c, p, "mix")));
  if (fresh) {
    const lines = shuffle(fresh.story.map((_, i) => i)).slice(0, 3).sort((a, b) => a - b);
    lines.forEach((line) => out.push({ ...card({ v: fresh, form: lineAsk(fresh, line).form, line }, p, "retell", false), tail: true }));
  }
  return number(out);
}

// Only one ending: from the piano on the first page.
export function formSitting(p: VerbsProgress, form: FormId): Card[] {
  const cards = scaleCards(p, form, 12, new Map(), { v: "" });
  return number(cards[0]?.k === "rule" ? cards : [{ k: "rule", form }, ...cards]);
}
// Only one verb: from its page. Its story, then its patterns, the slow ones first.
export function verbSitting(p: VerbsProgress, v: Verb): Card[] {
  const frames = shuffle(v.frames.map((f): Can => ({ v, form: formOf(FRAMES[f.id].tail), frame: f.id }))).sort((a, b) => lv(p, a.form, v) - lv(p, b.form, v));
  const story = v.story.map((_, line) => card({ v, form: lineAsk(v, line).form, line }, p, "story", true));
  return number([...(started(p, v) ? [] : [{ k: "meet" as const, v }]), ...story, ...frames.slice(0, 7).map((c) => card(c, p, "mix", true))]);
}

// ---- Keeping the result ----
// ms: without the time it takes to read the sheet, which is what is learnt from; whole: as it is shown.
export type Result = { right: boolean; ms: number | null; whole?: number; gaveWord?: boolean; wrongWord?: boolean };
export function count(p: VerbsProgress, c: Play, r: Result): VerbsProgress {
  const now = Date.now();
  const day = jstToday();
  const v = c.ask.v;
  const k = cellKey(c.ask.form, v.fam);
  const q = { ...p, c: { ...p.c }, v: { ...p.v } };
  // A word that didn't come to mind says nothing about its endings.
  if (!r.wrongWord) q.c[k] = playedCell(p.c[k], r.right, r.gaveWord ? null : r.ms, now);
  if (!c.word && !c.again) q.v[v.id] = { ...playedVerb(p.v[v.id], r.right && !r.gaveWord && !r.wrongWord, day, now), story: true };
  else if (r.wrongWord) q.v[v.id] = { ...playedVerb(p.v[v.id], false, day, now), story: true };
  return addVerbDay(r.right && !r.wrongWord ? plant(q, v.id, c.ask.form, day) : q, day, r.right, r.ms);
}
export const metVerb = (p: VerbsProgress, id: string): VerbsProgress =>
  p.v[id] ? p : { ...p, v: { ...p.v, [id]: { days: 0, last: "", due: jstToday(), n: 0, miss: 0, story: true, at: Date.now() } } };
export const drilled = (p: VerbsProgress, cards: Card[]): VerbsProgress => {
  const f = cards.find((c): c is Play => c.k === "play" && c.part === "scale")?.ask.form;
  return { ...p, tune: (p.tune ?? 0) + 1, ...(f && { scale: { f, at: Date.now() } }) };
};

// ---- Knowing how to play ----
// How many drums were ever touched rightly on this phone, and whether the one without る was: until then a hand shows it.
const TAUGHT = "nihongo-speak:senba-taught";
// small: whether a window of the tower of three was. hid: how many cards there were with only the meaning of the verb: at first it is shown for a moment.
export type Taught = { n: number; ped: boolean; small: boolean; hid: number; cut: number };
export function readTaught(): Taught {
  try {
    const t = JSON.parse(localStorage.getItem(TAUGHT) ?? "null") as Taught | null;
    return { n: t?.n ?? 0, ped: !!t?.ped, small: t?.small ?? (t?.n ?? 0) > 20, hid: t?.hid ?? 0, cut: t?.cut ?? 0 };
  } catch {
    return { n: 0, ped: false, small: false, hid: 0, cut: 0 };
  }
}
const keep = (q: Taught): Taught => {
  try {
    localStorage.setItem(TAUGHT, JSON.stringify(q));
  } catch {}
  return q;
};
export const learnt = (key: Key) => {
  const t = readTaught();
  return keep({ ...t, n: Math.min(99, t.n + 1), ped: t.ped || key === "ped", small: t.small || BLACK.includes(key) });
};
export const hidOnce = () => {
  const t = readTaught();
  return keep({ ...t, hid: Math.min(99, t.hid + 1) });
};

export const cutOnce = () => {
  const t = readTaught();
  return keep({ ...t, cut: Math.min(99, t.cut + 1) });
};

// ---- 60 秒快弹 ----
export type Quick = { v: Verb; tail: string; form: FormId };
export const plainTail = (f: FormId) => PLAIN[f];
export const shapeOf = (v: Verb, f: FormId) => playKey(v, plainTail(f), rightKey(v, f));
// Whether anyone says it with nothing behind it. 遅れたくない is said, 遅れたい isn't.
const said = (v: Verb, f: FormId) => f !== "tai" || [...v.frames.map((x) => FRAMES[x.id].tail), ...v.story.map((l) => l.tail)].some((t) => t.startsWith("たい"));
export function quickDeck(p: VerbsProgress): Quick[] {
  const vs = pool(p);
  // Not the plain form (there is nothing to do), nor endings a verb never takes: 要られる, 分かろ.
  const forms = openForms(p).filter((f) => f !== "dic");
  const all = vs.flatMap((v) => forms.filter((f) => said(v, f) && can(v, p).some((c) => c.form === f)).map((form) => ({ v, form, tail: PLAIN[form] })));
  const out: Quick[] = [];
  for (const x of shuffle(all)) if (out.at(-1)?.v !== x.v && out.at(-1)?.form !== x.form) out.push(x);
  return out;
}
// 连发: that ending and two others, verb after verb: never the same window twice running, so that where it was the last
// time tells nothing.
export function volleyDeck(p: VerbsProgress, want: FormId): Quick[] {
  // Only what has been right once, today or before: a dragon is no place to meet an ending for the first time.
  const met = openForms(p).filter((f) => f !== "dic" && okOf(p, f) > 0), form = met.includes(want) || !met.length ? want : met[Math.floor(Math.random() * met.length)];
  const other = shuffle(met.filter((f) => f !== form)).sort((a, b) => Number(FORMS[a].row === FORMS[form].row) - Number(FORMS[b].row === FORMS[form].row));
  const forms = [form, ...other.slice(0, 2)];
  const all = pool(p).flatMap((v) => can(v, p).filter((c, i, l) => forms.includes(c.form) && said(v, c.form) && l.findIndex((x) => x.form === c.form) === i).map(({ form }): Quick => ({ v, form, tail: PLAIN[form] })));
  const out: Quick[] = [], of = all.length > 5 ? Math.min(60, all.length * 4) : 0;
  let bag: Quick[] = [];
  const pick = () => {
    const was = out.at(-1), free = bag.filter((x) => x.v !== was?.v && (!was || quickKey(x) !== quickKey(was)));
    return free.find((x) => x.form !== was?.form) ?? free[0];
  };
  while (out.length < of) {
    let x = pick();
    // What is left all goes to one window: shuffled anew.
    if (!x) (bag = shuffle(all)), (x = pick() ?? bag[0]);
    bag.splice(bag.indexOf(x), 1);
    out.push(x);
  }
  return out;
}
// 千门: question after question for as long as the flame lasts, in threes: one verb with three endings, one ending where the
// sound changes with three kinds of verbs, or three that have nothing in common. What comes slowest or was never right comes
// more often; never the same door twice running, so that where it was the last time tells nothing.
const ALWAYS: FormId[] = ["nai", "te", "masu", "ta"]; // every verb takes these
// life: how many seconds a full flame lasts at the first door. Whoever is slow has more of them, but not in proportion, so that
// who gets quicker also gets further.
export type GateRun = { next: () => Quick; again: (x: Quick) => void; life: number };
export function gateRun(p: VerbsProgress): GateRun | null {
  const may = openForms(p).filter((f) => f !== "dic"), met = may.filter((f) => okOf(p, f) > 0), open = met.length > 2 ? met : may, vs = pool(p);
  const all = vs.flatMap((v) => open.filter((f) => said(v, f) && (ALWAYS.includes(f) || can(v, p).some((c) => c.form === f))).map((form): Quick => ({ v, form, tail: PLAIN[form] })));
  const doors = (qs: Quick[]) => new Set(qs.map(quickKey)).size;
  const rich = vs.filter((v) => doors(all.filter((q) => q.v === v)) > 2);
  if (!rich.length || doors(all) < 4) return null;
  const ms = Object.values(p.c).flatMap((c) => (c?.ok ? [c.ms] : [])).sort((a, b) => a - b), mine = Math.min(6000, Math.max(900, ms[ms.length >> 1] ?? 3000));
  const seen = new Map<string, number>(), was: Quick[] = [], late: Quick[] = [];
  const cell = (q: Quick) => cellKey(q.form, q.v.fam), had = (k: string) => seen.get(k) ?? 0;
  const worth = (q: Quick) => (3 - lv(p, q.form, q.v)) * 0.8 + Math.random() * 2.4 - had(q.v.id + q.form) * 6 - had(cell(q)) * 1.1 - (was.slice(-4).some((o) => o.v === q.v) ? 2.5 : 0);
  // so many out of these, each behind another door than those beside it. て and た are one and the same for one verb.
  const draw = (of: Quick[], n: number, ok: (q: Quick, got: Quick[]) => boolean) => {
    const got: Quick[] = [], row = of.map((q) => ({ q, k: worth(q) })).sort((a, b) => b.k - a.k);
    while (got.length < n) {
      const last = got.at(-1) ?? was.at(-1), x = row.find(({ q }) => !got.includes(q) && (!last || quickKey(last) !== quickKey(q)) && ok(q, got));
      if (!x) break;
      got.push(x.q);
    }
    return got;
  };
  const other = (q: Quick, got: Quick[]) => !got.some((o) => quickKey(o) === quickKey(q));
  let turn = 0, block: Quick[] = [];
  const fill = () => {
    const kind = turn++ % 4;
    if (kind % 2 === 0) {
      const v = rich.map((v) => ({ v, k: draw(all.filter((q) => q.v === v), 3, other).reduce((n, q) => n + worth(q), 0) })).sort((a, b) => b.k - a.k)[0].v;
      block = draw(all.filter((q) => q.v === v), 3, other);
    } else if (kind === 1) {
      const form = Math.random() < 0.5 && open.includes("ta") ? "ta" : "te";
      block = draw(all.filter((q) => q.form === form), 3, (q, got) => other(q, got) && !got.some((o) => o.v.fam === q.v.fam));
    }
    if (kind === 3 || block.length < 2) block = draw(all, 3, (q, got) => other(q, got) && !got.some((o) => o.v === q.v || o.form === q.form));
    if (!block.length) block = [shuffle(all)[0]];
  };
  return {
    life: 4.7 * Math.sqrt(mine / 1000),
    again: (x) => void late.push(x),
    next: () => {
      if (!block.length) fill();
      const back = late.findIndex((q) => !was.length || quickKey(was.at(-1)!) !== quickKey(q)), x = back < 0 ? block.shift()! : late.splice(back, 1)[0];
      seen.set(x.v.id + x.form, had(x.v.id + x.form) + 1);
      seen.set(cell(x), had(cell(x)) + 1);
      was.push(x);
      return x;
    },
  };
}
// 登天: a word that grows. Of all the ways it can, one whose steps are practice of what has come right already, the slowest
// first, with at most one new; never one of the last few, but one that slipped the last time comes again.
const GROWN = "nihongo-speak:senba-grown";
type Grown = { last: string[]; slipped?: { way: string; verb: string } };
const readGrown = (): Grown => {
  try {
    const g = JSON.parse(localStorage.getItem(GROWN) ?? "null") as Grown | null;
    return { last: g?.last ?? [], slipped: g?.slipped };
  } catch {
    return { last: [] };
  }
};
export type Chain = { v: Verb; way: string; links: Link[] };
export function grewUp(c: Chain, clean: boolean) {
  try {
    localStorage.setItem(GROWN, JSON.stringify({ last: [c.way, ...readGrown().last].slice(0, 5), ...(!clean && { slipped: { way: c.way, verb: c.v.id } }) } satisfies Grown));
  } catch {}
}
export function chainDeck(p: VerbsProgress): Chain | null {
  const open = openForms(p), met = new Set(pool(p)), g = readGrown();
  const all = WAYS.flatMap((w) => verbsOf(w).filter((v) => met.has(v)).map((v) => ({ v, way: w.id, links: grow(v, w) }))).filter((c) => c.links.every((l) => !l.cell || open.includes(l.cell.form)));
  const back = all.find((c) => c.way === g.slipped?.way && c.v.id === g.slipped.verb);
  if (back) return back;
  const of = all.map((c) => {
    const lvs = c.links.flatMap((l) => (l.cell ? [cellLevel(p.c[cellKey(l.cell.form, l.cell.fam)])] : []));
    // A step said slowly so far is worth the most; the first two flights up have three of them.
    const worth = lvs.reduce<number>((n, x) => n + [0.4, 2, 1.4, 0.6][x], 0) / lvs.length, seen = g.last.indexOf(c.way);
    return { c, fresh: lvs.filter((x) => !x).length, k: worth + Math.random() * 1.4 + (c.v.known ? 0.4 : 0) - (seen < 0 ? 0 : 5 - seen) - (g.last.length < 2 && c.links.length > 3 ? 4 : 0) };
  });
  return of.filter((x) => x.fresh < 2).sort((a, b) => b.k - a.k)[0]?.c ?? null;
}
// 一气呵成: three words of that kind, each in one breath. Of ways one has climbed before, and with other verbs than there: what
// is wanted is the way, not the word. The easiest comes first, the longest last.
const BREATHED = "nihongo-speak:senba-breath";
const readBreath = (): string[] => {
  try {
    return (JSON.parse(localStorage.getItem(BREATHED) ?? "null") as string[] | null) ?? [];
  } catch {
    return [];
  }
};
export function breathed(c: Chain, clean: boolean) {
  try {
    const was = readBreath().filter((w) => w !== c.way);
    localStorage.setItem(BREATHED, JSON.stringify(clean ? [...was, c.way] : [c.way, ...was]));
  } catch {}
}
export function breathDeck(p: VerbsProgress, of = 3): Chain[] {
  const open = openForms(p), met = pool(p), g = readGrown(), was = readBreath();
  if (!g.last.length) return [];
  const ways = WAYS.map((w) => {
    const all = verbsOf(w).filter((v) => met.includes(v)).map((v) => ({ v, way: w.id, links: grow(v, w) })).filter((c) => c.links.every((l) => !l.cell || (open.includes(l.cell.form) && cellLevel(p.c[cellKey(l.cell.form, l.cell.fam)]) > 0)));
    // Climbed already counts for most, and what hasn't been flown for the longest.
    return { all: shuffle(all.filter((c) => c.links.length === 3)), k: (g.last.includes(w.id) ? 0 : 3) + (was.indexOf(w.id) + 1) * 0.5 + Math.random() };
  }).filter((x) => x.all.length).sort((a, b) => a.k - b.k);
  const out: Chain[] = [];
  for (const { all } of ways) {
    const c = all.find((x) => !out.some((o) => o.v === x.v) && x.v.id !== g.slipped?.verb) ?? all[0];
    out.push(c);
    if (out.length === of) break;
  }
  return out.sort((a, b) => a.links.length - b.links.length || a.links.at(-1)!.ja.length - b.links.at(-1)!.ja.length);
}
// 一指成词: three words, each step of them one move of the finger; the shortest first. What was folded the longest ago comes first.
const FOLDED = "nihongo-speak:senba-fold";
export type Folded = { n: number; last: string[]; go: number; tour: number; gated: number; far: number }; // go: with which of the stages the next flight begins; tour: how many there were, for the way it takes; far: through how many gates of 千门 the longest flight went
const NONE: Folded = { n: 0, last: [], go: 0, tour: 0, gated: 0, far: 0 };
export function readFolded(): Folded {
  try {
    return { ...NONE, ...(JSON.parse(localStorage.getItem(FOLDED) ?? "null") as Folded | null) };
  } catch {
    return { ...NONE };
  }
}
export function writeFolded(x: Partial<Folded>) {
  try {
    localStorage.setItem(FOLDED, JSON.stringify({ ...readFolded(), ...x }));
  } catch {}
}
// Whether an ending goes one way in one of these words and another in the next (書かない, 食べない): then it is the verb that has
// to be looked at. How many such pairs there are.
const pairs = (ls: Link[]) => ls.reduce((n, l, i) => n + +ls.slice(0, i).some((o) => o.add === l.add && flickOf(o) !== flickOf(l)), 0);
// Two that sound the same or both end in る, and yet go different ways: only who knows them can tell. 切る and 着る, 帰る and 変える.
const kanaOf = (c: Chain) => c.v.src.replace(/[^{}ぁ-ん]+\{([^}]*)\}/g, "$1");
const twins = (cs: Chain[]) => cs.reduce((n, c, i) => n + cs.slice(0, i).reduce((m, o) => m + (flickOf(o.links[0]) === flickOf(c.links[0]) ? 0 : kanaOf(o) === kanaOf(c) ? 6 : o.v.id.endsWith("る") && c.v.id.endsWith("る") ? 2 : 0), 0), 0);
export function foldDeck(p: VerbsProgress, of = 3): Chain[] {
  const open = openForms(p), met = pool(p), was = readFolded(), n = was.last.length;
  const ways = FOLDS.map((w) => {
    const all = verbsOf(w).filter((v) => met.includes(v)).map((v) => ({ v, way: w.id, links: grow(v, w) })).filter((c) => c.links.every((l) => !l.cell || (open.includes(l.cell.form) && cellLevel(p.c[cellKey(l.cell.form, l.cell.fam)]) > 0)));
    // The first time the shortest of them, so that what is new is only the finger.
    return { all, k: (was.last.indexOf(w.id) + 1) * (6 / Math.max(6, n)) + (was.n ? 0 : w.puts.length * 3) };
  }).filter((x) => x.all.length);
  const keys = (c: Chain) => c.links.map(flickOf).join();
  const one = () => {
    const out: Chain[] = [];
    for (const { all } of ways.map((x) => ({ ...x, k: x.k + Math.random() * 1.5 })).sort((a, b) => a.k - b.k)) {
      // No two of the same moves, nor of the same verb.
      const c = shuffle(all.filter((x) => !out.some((o) => o.v === x.v || keys(o) === keys(x))))[0];
      if (c) out.push(c);
      if (out.length === of) break;
    }
    const ls = out.flatMap((c) => c.links);
    return { out, good: out.length * 9 + pairs(ls) * 2 + twins(out) + new Set(ls.map(flickOf)).size };
  };
  const { out } = Array.from({ length: 12 }, one).sort((a, b) => b.good - a.good)[0];
  return out.sort((a, b) => a.links.length - b.links.length || a.links.at(-1)!.ja.length - b.links.at(-1)!.ja.length);
}
// A quick one tells how fast the ending comes, but not when it is given alone that it would in a sentence: it
// can make a time better, never settle it.
export const countQuick = (p: VerbsProgress, x: Quick, took: number | null) => countCell(p, x.form, x.v, took);
export function countCell(p0: VerbsProgress, form: FormId, v: Verb, took: number | null): VerbsProgress {
  const k = cellKey(form, v.fam), p = took === null ? p0 : plant(p0, v.id, form, jstToday());
  const c = p.c[k] ?? { ms: 0, n: 0, ok: 0, run: 0, at: 0 };
  const ms = took === null ? c.ms : c.ms ? Math.round(c.ms + (Math.min(took, 6000) - c.ms) / 6) : Math.round(Math.min(took, 6000));
  return { ...p, c: { ...p.c, [k]: { ms, n: c.n + 1, ok: c.ok + (took === null ? 0 : 1), run: took === null ? 0 : c.run + (c.run ? 0 : 1), at: Date.now() } } };
}
// Said freely, from memory, before the lanterns of its island. How long it took to think of it isn't known, so of its speed that
// tells nothing.
export function countSaid(p: VerbsProgress, v: Verb, form: FormId, clean: boolean): VerbsProgress {
  const q = plant(p, v.id, form, jstToday()), k = cellKey(form, v.fam), c = q.c[k];
  if (!clean) return q;
  return addVerbDay(c?.ms ? { ...q, c: { ...q.c, [k]: { ...c, n: c.n + 1, ok: c.ok + 1, run: c.run + 1, at: Date.now() } } } : q, jstToday(), true, null);
}
// All its lanterns were lit in one go, in so many ms. clean: without a look at any of them, so the verb is known for today.
export function countLit(p: VerbsProgress, v: Verb, ms: number, clean: boolean): VerbsProgress {
  const was = p.fire?.[v.id], q = { ...p, fire: { ...p.fire, [v.id]: Math.min(was ?? ms, ms) } };
  return clean ? { ...q, v: { ...q.v, [v.id]: { ...playedVerb(p.v[v.id], true, jstToday(), Date.now()), story: true } } } : q;
}
// The whole way was gone by these, and in so many ms; none where one of the eight was not said.
export const countTrip = (p: VerbsProgress, ms: number | null, by: FormId[]): VerbsProgress => ({ ...p, sail: ms === null ? p.sail : Math.min(p.sail ?? ms, ms), rides: by.reduce((b, f) => b | (1 << FORM_IDS.indexOf(f)), p.rides ?? 0) });
export const quickKey = (x: Quick) => rightKey(x.v, x.form);

// ---- The ear ----
export async function hearVerb(c: Play, wav: Blob): Promise<HeardVerb> {
  const q = new URLSearchParams({ v: c.ask.v.id, ...(c.at.frame ? { f: c.at.frame } : { l: String(c.at.line) }) });
  const res = await fetch(`/api/verbs/hear?${q}`, { method: "POST", body: wav, headers: { "content-type": "audio/wav" } });
  const d = (await res.json().catch(() => ({}))) as HeardVerb & { error?: string };
  if (!res.ok) throw new Error(d.error ?? "没连上");
  return d;
}

// Any form of it, as one likes: which it was.
export async function hearAny(v: Verb, wav: Blob): Promise<HeardVerb> {
  const res = await fetch(`/api/verbs/hear?${new URLSearchParams({ v: v.id, any: "1" })}`, { method: "POST", body: wav, headers: { "content-type": "audio/wav" } });
  const d = (await res.json().catch(() => ({}))) as HeardVerb & { error?: string };
  if (!res.ok) throw new Error(d.error ?? "没连上");
  return d;
}

// How long the sentence takes to read; the clock starts after it, so what is timed is the change of the verb.
export const readMs = (c: Play) => Math.min(1500, 250 + c.ask.zh.length * 34 + plain(c.ask.before).length * 22);
export const isFast = (ms: number | null) => ms !== null && ms <= GOAL_MS;
export { FORM_IDS, VERB };
