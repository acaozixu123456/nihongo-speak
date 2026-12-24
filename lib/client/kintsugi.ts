"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ROOT, ROOT_LIST } from "@/content/kintsugi-roots";
import {
  GOLD, addDay, answerOf, bareJa, emptyProgress, hira, jstToday, kanaOf, levelOf, mergeProgress, plain, produced, rich, touched,
  type Item, type Progress, type RootId, type Say, type Tile,
} from "@/lib/kintsugi-model";
import { closeness } from "./fx";

// ---- What the phone keeps ----
// The notebook and progress are shown from the phone at once, then brought in line with the server.
const BOOK = "kintsugi:book";
const PROG = "kintsugi:progress";
const read = <T,>(k: string, or: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? or;
  } catch {
    return or;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export type Shop = {
  items: Item[];
  progress: Progress;
  ready: boolean;
  error: string;
  update: (f: (p: Progress) => Progress) => Progress;
  addItems: (items: Item[]) => void;
  reload: () => void;
};

export function useShop(): Shop {
  const [items, setItems] = useState<Item[]>([]);
  const [progress, setProgress] = useState<Progress>(emptyProgress());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const now = useRef(progress);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const put = useCallback((p: Progress) => {
    now.current = p;
    write(PROG, p);
    setProgress(p);
  }, []);

  const push = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    // keepalive: the last answers still get through when the app is closed right after them.
    fetch("/api/kintsugi/progress", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(now.current), keepalive: true })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: Progress | null) => p && put(mergeProgress(p, now.current)))
      .catch(() => {});
  }, [put]);

  const reload = useCallback(() => {
    setError("");
    fetch("/api/kintsugi")
      .then(async (r) => {
        const d = (await r.json()) as { items?: Item[]; progress?: Progress; error?: string };
        if (!r.ok || !d.items) throw new Error(d.error);
        setItems(d.items);
        write(BOOK, d.items);
        if (d.progress) put(mergeProgress(d.progress, now.current));
      })
      .catch(() => {
        if (!read<Item[]>(BOOK, []).length) setError("没连上，点一下再试");
      })
      .finally(() => setReady(true));
  }, [put]);

  useEffect(() => {
    const kept = read<Item[]>(BOOK, []);
    put(mergeProgress(emptyProgress(), read(PROG, emptyProgress())));
    if (kept.length) {
      setItems(kept);
      setReady(true);
    }
    reload();
    const hide = () => document.hidden && timer.current && push();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      if (timer.current) push();
    };
  }, [put, push, reload]);

  const update = useCallback(
    (f: (p: Progress) => Progress) => {
      const p = f(now.current);
      put(p);
      clearTimeout(timer.current);
      timer.current = setTimeout(push, 2500);
      return p;
    },
    [put, push],
  );
  const addItems = useCallback((more: Item[]) => {
    setItems((old) => {
      const all = [...old.filter((o) => !more.some((m) => m.id === o.id)), ...more];
      write(BOOK, all);
      return all;
    });
  }, []);
  return { items, progress, ready, error, update, addItems, reload };
}

// ---- What to practise ----
export type Card =
  | { k: "heard"; id: string }
  | { k: "catch"; id: string }
  | { k: "same"; root: RootId; ids: string[] }
  | { k: "pair"; root: RootId; i: number; b: boolean; flip: boolean; ear: boolean }
  | { k: "say"; id: string; i: number; again?: boolean }
  | { k: "own"; id: string }
  | { k: "teach"; id: string; ok: boolean };

export const inRoot = (items: Item[], r: RootId) => items.filter((i) => i.root === r);
export const started = (p: Progress, id: string) => (p.m[id]?.n ?? 0) > 0;
export const isDue = (p: Progress, id: string, day = jstToday()) => started(p, id) && (p.m[id].due || day) <= day;
// For the link on 说: how many are due, from what the phone kept.
export function dueCount(): number {
  const p = mergeProgress(emptyProgress(), read(PROG, emptyProgress()));
  return read<Item[]>(BOOK, []).filter((i) => isDue(p, i.id)).length;
}
export const goldIn = (items: Item[], p: Progress) => items.filter((i) => levelOf(p.m[i.id]) >= GOLD).length;

// The cause to work on today: not the one from last time while others wait, those with something due
// first, and among new ones the order of the list (particles, the learner's most frequent, come first).
export function todaysRoot(items: Item[], p: Progress, day = jstToday()): RootId | null {
  const here = ROOT_LIST.filter((r) => items.some((i) => i.root === r.id));
  if (!here.length) return null;
  const last = Object.entries(p.roots).sort((a, b) => b[1].at - a[1].at)[0]?.[0];
  const score = (r: RootId) => {
    const mine = inRoot(items, r);
    const due = mine.filter((i) => isDue(p, i.id, day)).length;
    const fresh = mine.filter((i) => !started(p, i.id)).length;
    return Math.min(due, 4) * 3 + (due + fresh ? 2 : 0) + Math.min(fresh, 3) - (r === last ? 7 : 0) - here.findIndex((x) => x.id === r) * 0.4;
  };
  return [...here].sort((a, b) => score(b.id) - score(a.id))[0].id;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(a: T[], r: () => number = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// One sitting, about ten cards. The first time with a cause goes from the learner's own mistakes to what
// they share, then to telling close sentences apart, then to new sentences; later times start straight
// from new sentences. Mistakes from other causes come in between, so it's never obvious which rule is
// wanted: having to choose the rule is what carries over to real talk.
export function sitting(items: Item[], p: Progress, root: RootId, seed = Date.now()): Card[] {
  const r = rng(seed);
  const day = jstToday();
  const rank = (i: Item) => (isDue(p, i.id, day) ? 0 : !started(p, i.id) ? 1 : 2) * 10 + levelOf(p.m[i.id]);
  const mine = shuffle(inRoot(items, root), r).sort((a, b) => rank(a) - rank(b));
  const others = shuffle(items.filter((i) => i.root !== root && isDue(p, i.id, day)), r).sort((a, b) => levelOf(p.m[a.id]) - levelOf(p.m[b.id]) || p.m[a.id].due.localeCompare(p.m[b.id].due));
  const say = (i: Item, plus = 0): Card => ({ k: "say", id: i.id, i: ((p.m[i.id]?.used ?? 0) + plus) % i.says.length });
  const pairs = shuffle(ROOT[root].pairs.map((_, i) => i), r).map((i): Card => ({ k: "pair", root, i, b: r() < 0.5, flip: r() < 0.5, ear: !!ROOT[root].ear }));
  const [a, b, c, d] = mine;
  const review = others.slice(0, 3).map((i) => say(i));
  const out: (Card | undefined)[] = [];

  if (!p.roots[root]?.met) {
    // The first card is the one with the funniest misunderstanding, if there is one.
    const hook = mine.find((i) => i.heard) ?? a;
    const rest = mine.filter((i) => i !== hook);
    const three = [hook, ...rest].slice(0, 3);
    if (hook.heard) out.push({ k: "heard", id: hook.id });
    three.forEach((i) => out.push({ k: "catch", id: i.id }));
    out.push({ k: "same", root, ids: three.map((i) => i.id) });
    out.push(pairs[0], say(three[0]), review[0], pairs[1], three[1] && say(three[1]), { k: "teach", id: (three[2] ?? three[0]).id, ok: r() < 0.5 }, review[1], three[2] && say(three[2]));
  } else {
    const unmet = mine.find((i) => !p.m[i.id]?.met);
    const own = mine.find((i) => levelOf(p.m[i.id]) >= 1) ?? a;
    out.push(
      say(a), pairs[0], review[0], b && say(b),
      unmet?.heard ? { k: "heard", id: unmet.id } : undefined,
      unmet && { k: "catch", id: unmet.id },
      review[1], c ? say(c) : say(a, 1), pairs[1],
      r() < 0.5 ? { k: "teach", id: (d ?? b ?? a).id, ok: r() < 0.5 } : { k: "own", id: own.id },
      review[2], d && say(d),
    );
  }
  return out.filter((x): x is Card => !!x);
}

// ---- Keeping the result ----
export function countProduced(p: Progress, id: string, right: boolean, first: boolean): Progress {
  const at = Date.now();
  const s = p.m[id];
  // Only the first go at a mistake in a sitting moves it; the later one is there to end on a right answer.
  const next = first ? produced(s, right, jstToday(), at) : touched(s, {}, at);
  return { ...p, m: { ...p.m, [id]: { ...next, used: (s?.used ?? 0) + 1 } } };
}
export const countMet = (p: Progress, id: string): Progress => ({ ...p, m: { ...p.m, [id]: touched(p.m[id], { met: true }, Date.now()) } });
export function countRoot(p: Progress, root: RootId): Progress {
  const day = jstToday();
  return { ...p, roots: { ...p.roots, [root]: { met: p.roots[root]?.met || day, last: day, at: Date.now() } } };
}
export function countDay(p: Progress, add: { cards?: number; right?: number; gold?: number }): Progress {
  const day = jstToday();
  const t = p.log[day] ?? { cards: 0, right: 0, gold: 0 };
  const old = addDay(day, -120);
  const log = Object.fromEntries(Object.entries(p.log).filter(([k]) => k > old));
  return { ...p, log: { ...log, [day]: { cards: t.cards + (add.cards ?? 0), right: t.right + (add.right ?? 0), gold: t.gold + (add.gold ?? 0) } } };
}

// ---- Judging on the phone ----
const norm = (s: string) => bareJa(hira(s.normalize("NFKC")));

// The expected sentence (or one of its other wordings), by its letters or its reading. Anything else that
// might still be right goes to the AI: null.
export function quick(said: string, kana: string | undefined, say: Say): true | null {
  const src = answerOf(say.ja);
  const texts = [norm(said), kana ? norm(kana) : ""].filter(Boolean);
  const wants = [plain(src), kanaOf(src), ...(say.alt ?? [])].map(norm);
  if (texts.some((t) => wants.includes(t))) return true;
  // One small slip elsewhere is let through, but only with the practised part whole and in its place.
  const tiles = rich(src);
  const inPlace = (t: string, pick: (x: Tile) => string) =>
    tiles.every((x, i) => !x.on || t.includes(norm((i ? pick(tiles[i - 1]).slice(-2) : "") + pick(x) + (tiles[i + 1] ? pick(tiles[i + 1]).slice(0, 1) : ""))));
  if (inPlace(texts[0], (x) => x.ja) && closeness(texts[0], wants[0]) >= 0.93) return true;
  if (texts[1] && inPlace(texts[1], (x) => x.kana) && closeness(texts[1], wants[1]) >= 0.93) return true;
  return null;
}

const PARTICLE = /^(に|で|を|が|は|も|と|へ|の|な|から|まで|より)$/;
// Built from tiles. Japanese lets the parts before the verb change places, so any order counts as long as
// the end is the end, the practised part stands behind its own word, and a word stays with what it describes.
export function builtRight(built: string[], say: Say): boolean {
  const want = rich(answerOf(say.ja)).map((t) => t.ja.replace(/[、。]/g, ""));
  const got = built.map((t) => t.replace(/[、。]/g, ""));
  if (got.join("") === want.join("")) return true;
  if ([...got].sort().join("|") !== [...want].sort().join("|")) return false;
  if (got.at(-1) !== want.at(-1)) return false;
  const on = rich(answerOf(say.ja)).map((t) => t.on);
  return want.every((w, i) => {
    const next = want[i + 1];
    if (next === undefined) return true;
    // A part that ends in a particle can stand anywhere; a bare particle only behind its word.
    const loose = (t: string) => t.length > 1 && /[にでをがはもとへ]$/.test(t);
    const tied = PARTICLE.test(next) || /[のないるたうくぐすつぬぶむ]$/.test(w) || (on[i] && !loose(w) && !PARTICLE.test(w)) || (on[i + 1] && !loose(next));
    return !tied || got[got.indexOf(w) + 1] === next;
  });
}

// ---- Asking the server ----
async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/kintsugi/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(d.error ?? "没连上，再试一次");
  return d;
}
export type Judged = { point: boolean; ok: boolean; better: string; zh: string };
export type Student = { got: boolean; reply: string; ja: string; ok: boolean; right: string; zh: string; why: string };
export const askJudge = (id: string, said: string, say?: number) => post<Judged>("judge", { id, said, say });
export const askStudent = (id: string, text: string, ok: boolean) => post<Student>("student", { id, text, ok });
export const askAdd = (text: string) => post<{ items: Item[]; ok: string }>("add", { text });

// ---- 快闪: right or not, one after another ----
export type Flash = { src: string; ok: boolean; right: string; zh: string };
export function flashDeck(items: Item[], p: Progress): Flash[] {
  const known = items.filter((i) => p.roots[i.root]?.met);
  const from = known.length >= 4 ? known : items;
  const good = shuffle(from.flatMap((i) => [...i.says.slice(0, Math.max(1, Math.min(i.says.length, p.m[i.id]?.used ?? 1))).map((s) => ({ src: answerOf(s.ja), zh: s.zh })), { src: i.teach.right, zh: i.teach.zh }]));
  const bad = shuffle(from.flatMap((i) => [{ src: i.said, right: i.right, zh: i.zh }, { src: i.teach.said, right: i.teach.right, zh: i.teach.zh }]));
  const deck: Flash[] = [];
  for (let k = 0; k < Math.min(good.length, bad.length, 25); k++) deck.push({ src: good[k].src, ok: true, right: good[k].src, zh: good[k].zh }, { ...bad[k], ok: false });
  return shuffle(deck).filter((_, i) => i < 40);
}
