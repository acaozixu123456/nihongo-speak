"use client";

import { FORMS, FORM_IDS, KEYS, WHITE, rightKey, play, type FormId, type Shape, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { formsOf, grown, hopsOf, inBits } from "@/lib/verbs-isles";
import { cellKey, cellLevel } from "@/lib/verbs-model";
import { dueVerbs, openForms, plainTail, pool, shapeOf } from "./verbs";

// 出海: from island to island, one verb for each, and at each two ways of going on: two of its forms.
export type Stop = { n: number; v: Verb; two: FormId[]; air?: boolean }; // n: at which pier; air: it is flown over, and its verb is said on the way in the very form that carries one
export const LEGS = 8;
const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map(([, x]) => x);
const word = (v: Verb, f: FormId) => shapeOf(v, f).kana;

// What is said of which verb, so that no 忘れながら is ever asked for. The first four every one of them takes.
const ALWAYS: FormId[] = ["nai", "te", "masu", "ta"], NEVER: Partial<Record<FormId, string>> = { ren: "忘れる", tai: "遅れる 忘れる 慣れる", pot: "慣れる" };
const ALSO: Partial<Record<FormId, string>> = {
  imp: "飲む 食べる 行く 見る 来る 書く 待つ 帰る 話す 読む 泳ぐ 手伝う 急ぐ 捨てる 選ぶ 運ぶ 並ぶ 謝る 調べる 直す 確かめる 決める 続ける 返す 払う 探す 作る 消す 切る 入る 走る 座る 降りる 乗る 起きる 寝る 働く 休む 変える 考える 覚える 聞く 呼ぶ 脱ぐ 着る 洗う 笑う 諦める 頑張る 逃げる 防ぐ",
  caus: "飲む 食べる 行く 見る 来る 買う 書く 待つ 帰る 話す 読む 遊ぶ 泳ぐ 手伝う 急ぐ 捨てる 選ぶ 運ぶ 並ぶ 謝る 調べる 決める 続ける 払う 探す 使う 作る 入る 走る 座る 降りる 乗る 寝る 働く 休む 辞める 考える 覚える 聞く 脱ぐ 着る 洗う 笑う 泣く 怒る 驚く 喜ぶ 諦める 悩む",
  pass: "食べる 見る 使う 呼ぶ 断る 選ぶ 運ぶ 調べる 直す 決める 切る 消す 壊す 触る 捨てる 頼む 誘う 迎える 見つける 褒める 怒る 笑う 泣く 聞く 教える 変える 防ぐ 比べる 読む 作る",
};
const listed = (l: string | undefined, v: Verb) => !!l?.split(" ").includes(v.id);
export const waysOf = (v: Verb): FormId[] => [...new Set([...ALWAYS, ...formsOf(v), ...FORM_IDS.filter((f) => listed(ALSO[f], v))])].filter((f) => f !== "dic" && !listed(NEVER[f], v));

// Whom one comes by. Half of them at most are thirsty ones, or it would be the same way twice in a day.
export function tripWay(p: VerbsProgress): Verb[] {
  const due = new Set(dueVerbs(p)), verbs = shuffle(pool(p));
  const them = [...new Set([...verbs.filter((v) => due.has(v)).slice(0, LEGS / 2), ...verbs.filter((v) => !due.has(v)), ...verbs])].slice(0, LEGS);
  // Those of which most can be said come last: there it is chosen between what has been dodged.
  const many = [...them].sort((a, b) => waysOf(b).length - waysOf(a).length).slice(0, 2), rest = them.filter((v) => !many.includes(v));
  // Who flies over two of them says both alike, so two that can be have to stand side by side: of a few ways the one with most of that.
  const far = (w: Verb[]) => FORM_IDS.filter((f) => hopsOf(f) > 1).reduce((s, f) => s + Math.min(2, w.filter((v, i) => i && waysOf(v).includes(f) && waysOf(w[i - 1]).includes(f)).length), 0);
  const way = Array.from({ length: 12 }, () => [...shuffle(rest), ...shuffle(many)]).sort((a, b) => far(b) - far(a))[0];
  // Its island has a question mark on it, which beside the first question would only puzzle.
  if (way[0]?.id === "忘れる") way.splice(1, 0, way.shift()!);
  return way;
}
// What lies waiting at that pier. One of each sails on a trip, and what was left lying is gone too, for as long as there is
// something new to choose from. The last two times it comes back, the hardest of it first: there one can only choose between
// what one has dodged.
export function stopAt(p: VerbsProgress, way: Verb[], n: number, taken: FormId[], left: FormId[]): Stop {
  const v = way[n], open = new Set(openForms(p)), has = inBits(grown(p)[v.id] ?? 0), all = waysOf(v).filter((f) => hopsOf(f) < 2 || (n + 2 <= LEGS && waysOf(way[n + 1]).includes(f))), free = all.filter((f) => !taken.includes(f));
  // 見られる is both "can" and "is": which of them was meant nobody could tell. て and た are the same change.
  const fits = (a: FormId, f: FormId) => f !== a && word(v, f) !== word(v, a) && !(FORMS[f].row === "x" && FORMS[a].row === "x" && v.cls === "5"), pair = (l: FormId[]) => l.some((a) => l.some((f) => fits(a, f)));
  const late = n >= LEGS - 2, back = free.filter((f) => left.includes(f)), from = (late ? [back, free] : [free.filter((f) => !left.includes(f) && open.has(f)), free]).find(pair) ?? all;
  // What comes hardest is offered most, and what its island hasn't got yet; the other is mostly one that is known.
  const need = (f: FormId) => 3 - cellLevel(p.c[cellKey(f, v.fam)]) + (has.includes(f) ? 0 : 1) + (left.includes(f) ? (late ? 3 : -1.5) : 0) - (open.has(f) ? 0 : 2.5) + Math.random() * 1.6;
  const pick = (l: FormId[]) => l.map((f) => [need(f), f] as const).sort((x, y) => y[0] - x[0])[0]?.[1];
  // One of those that carry over two is still owing when the last two islands are in sight: then that is the way.
  const owing = n === LEGS - 2 ? free.filter((f) => hopsOf(f) > 1 && open.has(f) && (left.includes(f) || cellLevel(p.c[cellKey(f, v.fam)]) < 2)) : [];
  if (owing.length) return { n, v, two: [pick(owing)!] };
  // At the very last there is nothing to choose: what has been dodged longest is what is left, and never one of the easy ones before the others.
  if (n === LEGS - 1) {
    const hard = (l: FormId[]) => l.filter((f) => !ALWAYS.includes(f)), long = hard(left).find((f) => back.includes(f));
    return { n, v, two: [long ?? pick([hard(free).filter((f) => open.has(f)), hard(free), free, all].find((l) => l.length)!)!] };
  }
  const a = pick(from.filter((f) => from.some((g) => fits(f, g))))!, rest = from.filter((f) => fits(a, f)), known = rest.filter((f) => open.has(f) && hopsOf(f) < 2);
  const b = pick(known.length && !late && (hopsOf(a) > 1 || !open.has(a) || Math.random() < 0.55) ? known : rest)!;
  return { n, v, two: Math.random() < 0.5 ? [a, b] : [b, a] };
}

// The verb of the island one flies past on the way there.
export const passing = (way: Verb[], n: number, f: FormId): Stop | null => (hopsOf(f) > 1 ? { n: n + 1, v: way[n + 1], two: [f], air: true } : null);

// How those that drop their る are got wrong: made like the others, hung on to the whole word, or with half of the ending gone.
const SLIPS: Partial<Record<FormId, [string, string]>> = {
  nai: ["らない", "るない"], te: ["って", "るて"], ta: ["った", "るた"], masu: ["ります", "るます"], tai: ["りたい", "るたい"], ren: ["りながら", "るながら"],
  ba: ["ば", "るば"], vol: ["ろう", "おう"], imp: ["れ", "るろ"], pot: ["らる", "るれる"], pass: ["れる", "らる"], caus: ["らせる", "せる"],
};
// For whoever can't speak now: the right one, and two as they are often got wrong.
export function threeOf(v: Verb, f: FormId): Shape[] {
  const key = rightKey(v, f), t = plainTail(f), right = shapeOf(v, f), white = WHITE.includes(key), stem = v.src.slice(0, -1);
  // 見せる and 着せる are words of their own.
  const slips = v.cls === "1" && (f === "caus" && v.kana.length < 3 ? ["らせる", "るせる"] : SLIPS[f]);
  if (slips) return shuffle([right, ...slips.map((tail) => ({ key: "ped" as const, hit: "", tail, src: stem + tail, ja: v.id.slice(0, -1) + tail, kana: v.kana.slice(0, -1) + tail }))]);
  const near = shuffle(KEYS.filter((k) => k !== key && (key === "ped" ? ["i", "tsu", "a", "e"].includes(k) : white ? WHITE.includes(k) || (k === "ped" && v.id.endsWith("る")) : !WHITE.includes(k) || k === "i")));
  const out: Shape[] = [right];
  for (const k of near) {
    const s = play(v, t, k);
    if (s.kana && out.every((o) => o.kana !== s.kana)) out.push(s);
    if (out.length === 3) break;
  }
  return shuffle(out);
}
