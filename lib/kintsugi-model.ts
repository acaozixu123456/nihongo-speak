// 金缮错题本: the learner's own mistakes, sorted by what caused them (病根). Each cause is one piece of
// pottery and each mistake one crack in it; a crack is filled with gold once the right form has been
// produced, in a sentence not seen before, on three different days.
// Shared by the page, the API and the AI that writes the practice.

export const ROOTS = ["nide", "gawo", "hawa", "mod", "clause", "form", "mada", "view", "tone", "word", "sound"] as const;
export type RootId = (typeof ROOTS)[number];
export const isRoot = (s: unknown): s is RootId => ROOTS.includes(s as RootId);

// ---- Sentences ----
// Written once, with everything a card needs: 駅{えき}|[で]|友達{ともだち}|を|待{ま}ちます。
// | cuts it into tiles, {} is the reading of the kanji just before it, [] the part being practised.
export type Src = string;
export type Bit = { t: string; r?: string; on?: boolean };
export type Tile = { bits: Bit[]; ja: string; kana: string; on: boolean };

const RUN = /([一-龯々〆ヶ0-9０-９A-Za-z]+)\{([^}]*)\}/g;
const memo = new Map<Src, Tile[]>();

export function rich(src: Src): Tile[] {
  const kept = memo.get(src);
  if (kept) return kept;
  const tiles = src
    .split("|")
    .filter(Boolean)
    .map((part): Tile => {
      const bits: Bit[] = [];
      for (const [k, seg] of part.split(/[[\]]/).entries()) {
        const on = k % 2 === 1 ? { on: true } : {};
        let at = 0;
        for (const m of seg.matchAll(RUN)) {
          if (m.index > at) bits.push({ t: seg.slice(at, m.index), ...on });
          bits.push({ t: m[1], r: m[2], ...on });
          at = m.index + m[0].length;
        }
        if (at < seg.length) bits.push({ t: seg.slice(at), ...on });
      }
      return { bits, on: bits.some((b) => b.on), ja: bits.map((b) => b.t).join(""), kana: bits.map((b) => b.r ?? b.t).join("") };
    });
  memo.set(src, tiles);
  return tiles;
}

export const plain = (src: Src) => rich(src).map((t) => t.ja).join("");
export const kanaOf = (src: Src) => rich(src).map((t) => t.kana).join("");
// The practised part alone, one entry for each [ ] (two in one sentence stay apart).
export const marksOf = (src: Src, kana = false) =>
  rich(src).filter((t) => t.on).map((t) => t.bits.filter((b) => b.on).map((b) => (kana ? (b.r ?? b.t) : b.t)).join(""));
export const markOf = (src: Src) => marksOf(src).join("…");
// What someone else said just before, in （）, is shown but isn't part of the answer.
export const answerOf = (src: Src) => src.replace(/（.*?）\|?/g, "");
export const promptOf = (src: Src) => /（(.*?)）/.exec(src)?.[1] ?? "";

// ---- One mistake ----
export type Say = { zh: string; ja: Src; lure?: string[]; alt?: string[] };
export type Item = {
  id: string;
  root: RootId;
  d: string; // the day it was made
  said: Src; // [] = the wrong part
  right: Src;
  zh: string;
  opts: string[]; // repairs to choose from; the first is the right one
  why: string;
  heard?: string[]; // what a listener takes it as, what was meant, and one more
  says: Say[]; // new sentences for the same point
  teach: { said: Src; right: Src; zh: string }; // someone else's mistake of the same kind
  ask: { ja: Src; zh: string }; // a question about the learner that the point answers
};

// The one text format every author writes (the nightly job, the ＋ button's AI):
//   #p01 nide 2026-12-21
//   S … R … Z … O a/b/c  W …  H a/b/c  Y zh=src~lure/lure^alt/alt  T said=>right=zh  Q src=zh
export function parseBook(text: string): { items: Item[]; errors: string[] } {
  const items: Item[] = [];
  const errors: string[] = [];
  for (const block of text.split(/\n(?=#)/)) {
    const lines = block.trim().split("\n").map((l) => l.trim()).filter(Boolean);
    const head = /^#(\S+)\s+(\S+)(?:\s+(\d{4}-\d\d-\d\d))?/.exec(lines[0] ?? "");
    if (!head) continue;
    const id = head[1];
    const get = (k: string) => lines.filter((l) => l.startsWith(`${k} `)).map((l) => l.slice(2).trim());
    const bad = (m: string) => errors.push(`#${id}: ${m}`);
    const n0 = errors.length;
    if (!/^[\w-]{1,40}$/.test(id)) bad("id");
    if (!isRoot(head[2])) bad(`unknown root ${head[2]}`);
    const [said] = get("S");
    const [right] = get("R");
    const [zh] = get("Z");
    const [why] = get("W");
    const opts = (get("O")[0] ?? "").split("/").map((s) => s.trim()).filter(Boolean);
    const heard = (get("H")[0] ?? "").split("/").map((s) => s.trim()).filter(Boolean);
    const says = get("Y").map((l): Say => {
      const eq = l.indexOf("=");
      const [body, alt] = l.slice(eq + 1).split("^");
      const [ja, lure] = body.split("~");
      const list = (s?: string) => s?.split("/").map((x) => x.trim()).filter(Boolean);
      return { zh: l.slice(0, eq).trim(), ja: ja.trim(), ...(lure && { lure: list(lure) }), ...(alt && { alt: list(alt) }) };
    });
    const t = /^(.+?)=>(.+?)=(.+)$/.exec(get("T")[0] ?? "");
    const q = /^(.+?)=(.+)$/.exec(get("Q")[0] ?? "");
    if (!said || !right || !zh || !why) bad("S, R, Z and W are needed");
    if (opts.length < 3) bad("O needs 3 choices");
    if (heard.length && heard.length !== 3) bad("H needs 3 choices");
    if (says.length < 3) bad("needs at least 3 Y lines");
    if (!t) bad("T: said=>right=zh");
    if (!q) bad("Q: src=zh");
    if (errors.length > n0 || !t || !q) continue;
    for (const [k, s] of [["S", said], ["R", right], ["T", t[1]], ["T", t[2]], ...says.map((y) => ["Y", y.ja])] as [string, string][]) checkSrc(s, k !== "S").forEach((e) => bad(`${k} ${e}: ${s}`));
    checkSrc(q[1], true, false).forEach((e) => bad(`Q ${e}: ${q[1]}`));
    if (plain(said) === plain(right)) bad("S and R are the same");
    if (says.some((y) => !y.zh)) bad("a Y line has no Chinese");
    if (says.some((y) => y.lure?.some((l) => marksOf(y.ja).includes(l)))) bad("a lure is the answer itself");
    const mark = markOf(right).replace(/[。、]/g, "");
    if (bareJa(opts[0]) !== bareJa(mark)) bad(`the first O (${opts[0]}) must be the [ ] part of R (${mark})`);
    if (errors.length > n0) continue;
    items.push({
      id, root: head[2] as RootId, d: head[3] ?? "", said, right, zh, opts, why,
      ...(heard.length === 3 && { heard }),
      says,
      teach: { said: t[1].trim(), right: t[2].trim(), zh: t[3].trim() },
      ask: { ja: q[1].trim(), zh: q[2].trim() },
    });
  }
  return { items, errors };
}

function checkSrc(s: Src, readings: boolean, marked = true): string[] {
  const out: string[] = [];
  const count = (c: string) => s.split(c).length;
  if (marked && !/\[[^\]]+\]/.test(s)) out.push("no [ ] part");
  if (count("[") !== count("]")) out.push("[ ] not closed");
  if (count("{") !== count("}")) out.push("{ } not closed");
  if (/[{}]/.test(plain(s))) out.push("a reading must follow kanji");
  // The learner's own words may hold Chinese (调皮捣蛋的); everything else needs its readings.
  else if (readings && rich(s).some((t) => t.bits.some((b) => !b.r && /[一-龯]/.test(b.t)))) out.push("kanji without a reading");
  return out;
}

// ---- Comparing ----
export const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const bareJa = (s: string) =>
  s.normalize("NFKC").replace(/[\s、。，,.!?「」『』()・~…:：ー-]/g, "").toLowerCase();

// ---- Progress ----
export const GOLD = 3; // days of producing it right
export type MarkState = {
  days: string[]; // days it was produced right in a new sentence (at most GOLD kept)
  due: string;
  n: number; // times produced
  miss: number;
  used: number; // how many of its sentences have been used
  met?: boolean; // the original mistake has been found and repaired once
  gap?: number; // days to the next check once golden
  at: number;
};
export type RootState = { met: string; last: string; at: number };
export type DayLog = { cards: number; right: number; gold: number };
export type Progress = { m: Record<string, MarkState>; roots: Partial<Record<RootId, RootState>>; log: Record<string, DayLog>; rush?: number; intro?: number };
export const emptyProgress = (): Progress => ({ m: {}, roots: {}, log: {} });

export const levelOf = (s?: MarkState) => Math.min(GOLD, s?.days.length ?? 0);

export function addDay(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const jstToday = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

const newMark = (): MarkState => ({ days: [], due: "", n: 0, miss: 0, used: 0, at: 0 });

// Producing it (say, type, build) is what counts. One step a day at most: right once on three days
// lasts far longer than right three times in one sitting (successive relearning).
export function produced(s: MarkState | undefined, right: boolean, day: string, at: number): MarkState {
  const m = { ...(s ?? newMark()), at };
  m.n++;
  if (!right) {
    m.miss++;
    m.due = addDay(day, 1);
    // A golden crack that opens again loses its last coat, not everything.
    if (m.days.length >= GOLD) m.days = m.days.slice(0, GOLD - 1);
    m.gap = undefined;
    return m;
  }
  if (m.days.includes(day)) return m;
  if (m.days.length >= GOLD) {
    m.gap = Math.min(120, (m.gap ?? 14) * 2);
    m.due = addDay(day, m.gap);
    return m;
  }
  m.days = [...m.days, day];
  m.gap = m.days.length >= GOLD ? 14 : undefined;
  m.due = addDay(day, m.days.length >= GOLD ? 14 : m.days.length === 1 ? 2 : 5);
  return m;
}

export const touched = (s: MarkState | undefined, patch: Partial<MarkState>, at: number): MarkState => ({ ...(s ?? newMark()), ...patch, at });

// Two copies (phone, server): the newer entry for each mistake and cause wins; a day's count keeps the larger.
export function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = { m: { ...a.m }, roots: { ...a.roots }, log: { ...a.log }, rush: Math.max(a.rush ?? 0, b.rush ?? 0) || undefined, intro: Math.max(a.intro ?? 0, b.intro ?? 0) || undefined };
  for (const [k, v] of Object.entries(b.m)) if (!out.m[k] || v.at > out.m[k].at) out.m[k] = v;
  for (const [k, v] of Object.entries(b.roots) as [RootId, RootState][]) if (!out.roots[k] || v.at > out.roots[k]!.at) out.roots[k] = v;
  for (const [k, v] of Object.entries(b.log)) if (!out.log[k] || v.cards > out.log[k].cards) out.log[k] = v;
  return out;
}
