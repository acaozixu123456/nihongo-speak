// 连变: a word that grows. 書く, 書かない, 書かなければ, 書かなければならない: what an ending makes of a verb is a word
// again, and its own last kana moves when the next one is put on. A verb of five rows, one that drops its る, or, after
// ない and たい, an adjective, whose い turns into く, かっ or けれ, or goes. Shared by the page and the check script.
import { BLACK, KEYS, VERB, WHITE, columnOf, formOf, rightKey, type FormId, type Key, type Verb } from "@/lib/verbs-model";
import { plain, type Src } from "@/lib/kintsugi-model";

type Cls = "5" | "1" | "i";
// What each window of the small tower says for an adjective; and the gate, that its い goes.
export const ADJ: Partial<Record<Key, string>> = { tsu: "かっ", n: "く", ii: "けれ", ped: "−い" };
const ADJ_KEYS: Key[] = ["tsu", "n", "ii", "ped"];
// join: a word that comes in between by itself (書かなければ なる); add: what is put on, as it is written there.
type Put = { join?: string; add: string; zh: string };
// One way for a word to grow. zh: ＿ is where the meaning of the verb goes.
type Way = { id: string; puts: Put[]; verbs: string };
// The meaning of a verb where it stands inside a sentence, when that isn't the word in the list.
const ZH: Record<string, string> = { 話す: "说", 作る: "做", 考える: "想", 降りる: "下车", 乗る: "坐车", 走る: "跑", 泳ぐ: "游", 払う: "付钱", 返す: "归还", 忘れる: "忘", 覚える: "记住", 座る: "坐", 急ぐ: "赶快", 休む: "休息", 寝る: "睡", 怒る: "骂" };
// Every word on the way is one that somebody would say, not only the last: so no 飲まされたい. And the windows of the last
// step are as mixed as can be: they don't all end in なかった, or where it is would be learnt instead of what it is.
export const WAYS: Way[] = [
  { id: "takunakatta", verbs: "行く 買う 書く 待つ 帰る 話す 読む 泳ぐ 手伝う 働く 走る 払う 謝る 返す 食べる 見る 起きる 着る 覚える 触る 並ぶ 休む", puts: [{ add: "たい", zh: "想＿" }, { add: "ない", zh: "不想＿" }, { add: "た", zh: "当时不想＿" }] },
  { id: "takunakereba", verbs: "行く 買う 飲む 食べる 話す 働く 走る 泳ぐ 払う 起きる 触る 並ぶ", puts: [{ add: "たい", zh: "想＿" }, { add: "ない", zh: "不想＿" }, { add: "ば", zh: "不想＿的话" }] },
  { id: "tagaranai", verbs: "帰る 行く 話す 食べる 飲む 働く 走る 起きる 着る 寝る 泳ぐ 休む", puts: [{ add: "たい", zh: "想＿" }, { add: "がる", zh: "（别人）想＿" }, { add: "ない", zh: "（别人）不愿意＿" }] },
  { id: "tagatteiru", verbs: "帰る 行く 飲む 食べる 読む 使う 見る 話す 買う 触る 乗る", puts: [{ add: "たい", zh: "想＿" }, { add: "がる", zh: "（别人）想＿" }, { add: "ている", zh: "（别人）正想＿" }] },
  { id: "nakereba", verbs: "行く 書く 待つ 帰る 買う 払う 返す 働く 謝る 断る 運ぶ 直す 急ぐ 並ぶ 休む 食べる 起きる 調べる 決める 片付ける 伝える 覚える 辞める 降りる", puts: [{ add: "ない", zh: "不＿" }, { add: "ば", zh: "不＿的话" }, { join: "なる", add: "ません", zh: "必须＿" }] },
  { id: "enakatta", verbs: "行く 書く 待つ 買う 話す 読む 泳ぐ 帰る 走る 働く 休む 運ぶ 直す 選ぶ 断る 食べる 起きる 決める 覚える 続ける", puts: [{ add: "える", zh: "能＿" }, { add: "ない", zh: "不能＿" }, { add: "た", zh: "没能＿" }] },
  { id: "enakute", verbs: "行く 書く 話す 読む 泳ぐ 帰る 走る 休む 運ぶ 食べる 起きる 決める 覚える", puts: [{ add: "える", zh: "能＿" }, { add: "ない", zh: "不能＿" }, { add: "て", zh: "因为没能＿，…" }] },
  { id: "teinakatta", verbs: "飲む 食べる 見る 書く 話す 読む 働く 泳ぐ 待つ 使う 聞く 寝る 走る 笑う 泣く", puts: [{ add: "ている", zh: "正在＿" }, { add: "ない", zh: "没在＿" }, { add: "た", zh: "当时没在＿" }] },
  { id: "yasukunarisou", verbs: "書く 読む 使う 食べる 作る 覚える 運ぶ 走る 選ぶ 見つける", puts: [{ add: "やすい", zh: "容易＿" }, { add: "なる", zh: "会变得容易＿" }, { add: "そう", zh: "看样子会变得容易＿" }] },
  { id: "sugite", verbs: "飲む 食べる 買う 話す 働く 寝る 作る 笑う 考える 使う 走る", puts: [{ add: "すぎる", zh: "＿太多" }, { add: "てしまう", zh: "会不小心＿太多" }, { add: "た", zh: "不小心＿太多了" }] },
  { id: "temitakereba", verbs: "行く 飲む 食べる 読む 書く 話す 使う 作る 乗る 泳ぐ 着る 聞く 触る", puts: [{ add: "てみる", zh: "试着＿" }, { add: "たい", zh: "想试着＿" }, { add: "ば", zh: "想试着＿的话" }] },
  { id: "aretakunakute", verbs: "笑う 見る 怒る 呼ぶ 断る", puts: [{ add: "れる", zh: "被＿" }, { add: "たくない", zh: "不想被＿" }, { add: "て", zh: "因为不想被＿，…" }] },
  { id: "saresou", verbs: "飲む 書く 待つ 買う 読む 働く 手伝う 払う 運ぶ 走る", puts: [{ add: "される", zh: "被逼着＿" }, { add: "そうになる", zh: "快要被逼着＿" }, { add: "た", zh: "差点被逼着＿" }] },
  { id: "setemoraou", verbs: "休む 帰る 使う 話す 読む 手伝う 食べる 見る 決める 行く", puts: [{ add: "せる", zh: "让人＿" }, { add: "てもらう", zh: "获准＿" }, { add: "う", zh: "请人让我＿吧" }] },
  { id: "teokebayokatta", verbs: "買う 調べる 決める 読む 作る 直す 洗う 確かめる", puts: [{ add: "ておく", zh: "先＿好" }, { add: "ば", zh: "先＿好的话" }, { join: "よい", add: "た", zh: "要是先＿好就好了" }] },
  { id: "enakunatta", verbs: "行く 泳ぐ 走る 話す 書く 読む 乗る 使う 働く 食べる 待つ", puts: [{ add: "える", zh: "能＿" }, { add: "ない", zh: "不能＿" }, { add: "なる", zh: "会变得不能＿" }, { add: "た", zh: "变得不能＿了" }] },
];

// One step of it: the word as it stands, the kana that has to move, and what comes of it.
export type Link = {
  base: Src; // before the box
  last: string; // in the box
  cls: Cls;
  add: string; // put on: 〜ない
  key: Key;
  hit: string; // what the box turns into
  tail: string; // the ending as it comes out: で after ん
  src: Src; // all of it now
  ja: string;
  zh: string;
  cell: { form: FormId; fam: string } | null; // what of the verb's own changes this is practice of
  join?: string; // a word that came in just before, by itself: なる
};
const voiced = (t: string) => t.replace(/^て/, "で").replace(/^た/, "だ");
// What a word ends in once this has been put on.
const clsOf = (add: string): Cls => (/い$/.test(add) ? "i" : /(せる|れる|える|される|られる|ている|てみる|すぎる)$/.test(add) ? "1" : "5");
// The keys an adjective's い goes to.
const adjKey = (add: string): Key => (/^た/.test(add) ? "tsu" : /^ば/.test(add) ? "ii" : /^(そう|すぎ|がる)/.test(add) ? "ped" : "n");
const asVerb = (src: Src, cls: "5" | "1"): Verb => {
  const id = plain(src);
  return { id, src, cls, zh: "", known: true, fam: cls === "1" ? "1" : id.at(-1)! } as Verb;
};
// The endings that a verb without its る takes in a longer shape: 食べ られる, 食べ させる.
const long = (add: string, cls: Cls) => (cls !== "1" ? add : add.replace(/^え(?=る)/, "られ").replace(/^え(?=ない)/, "られ").replace(/^れる/, "られる").replace(/^せる/, "させる").replace(/^される/, "させられる"));

// What it means, where it is told by itself.
export const zhOf = (v: Verb) => ZH[v.id] ?? v.zh.replace(/[(（].*?[)）]/, "");
export function grow(v: Verb, way: Way): Link[] {
  let src = v.src, cls: Cls = v.cls === "1" ? "1" : "5";
  return way.puts.map((p) => {
    if (p.join) (src += p.join), (cls = clsOf(p.join));
    const last = src.slice(-1), base = src.slice(0, -1);
    let key: Key, hit: string, tail: string, cell: Link["cell"] = null;
    if (cls === "i") {
      key = adjKey(p.add);
      hit = ADJ[key]!.replace("−い", "");
      tail = p.add;
    } else {
      const w = src === v.src ? v : asVerb(src, cls), form: FormId = p.add === "される" ? "pass" : formOf(p.add);
      key = rightKey(w, form);
      hit = key === "ped" ? "" : ({ tsu: "っ", n: "ん", ii: "い" } as Partial<Record<Key, string>>)[key] ?? columnOf(w)[WHITE.indexOf(key)];
      tail = cls === "5" && /^え/.test(p.add) ? p.add.slice(1) : long(p.add, cls);
      // む ぶ ぬ ぐ: 飲んで, 泳いで.
      if ("むぶぬぐ".includes(last) && cls === "5" && (form === "te" || form === "ta")) tail = voiced(tail);
      cell = { form, fam: w.fam };
    }
    const out: Link = { base, last, cls, add: p.add, key, hit, tail, src: base + hit + tail, ja: plain(base + hit + tail), zh: p.zh.replace("＿", zhOf(v)), cell, join: p.join };
    src = out.src;
    cls = clsOf(p.add);
    return out;
  });
}
// 剪线: between which kana the word can be cut to have what it was before this step again: 行かなけれ｜ば or 行かな｜ければ,
// and the last that stays turns back into い. A word that came in by itself goes whole: 行かなければ｜なりません. It is the
// same place whatever has been put on since.
export function cutsOf(l: Link): [number, number] {
  const n = [...plain(l.base)].length;
  return l.join ? [n + 1 - l.join.length, n + 1 - l.join.length] : [n, n + l.hit.length];
}
// How far it is to be cut back, a step at a time or two: as many steps as it has then. Not always the same, or one would
// cut where one cut the last time.
export function cutsBack(of: number, times = 2): number[] {
  const all = Array.from({ length: of }, (_, i) => i);
  while (all.length > times) all.splice(Math.floor(Math.random() * all.length), 1);
  return all.reverse();
}
// And what its last kana may be then: the right one, the one that stood there, and one that other words end in. A word
// that is whole again needs none.
export function endsOf(l: Link, v: Verb): string[] | null {
  if (l.join) return null;
  const all = [l.last, [...(l.hit + l.tail)][0], "い", "る", plain(v.src).at(-1)!, "う"].filter((c, i, a) => a.indexOf(c) === i).slice(0, 3);
  return all.map((c) => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.c);
}
// The windows there are for it, and what they say.
export function towersOf(l: Link): { keys: Key[]; labels: Partial<Record<Key, string>> } {
  if (l.cls === "i") return { keys: ADJ_KEYS, labels: ADJ };
  const w = asVerb(l.base + l.last, l.cls), c = columnOf(w), x = l.cell!.form === "te" || l.cell!.form === "ta";
  return { keys: KEYS.filter((k) => (k === "ped" ? l.last === "る" : x || !BLACK.includes(k))), labels: { a: c[0], i: c[1], u: c[2], e: c[3], o: c[4], tsu: "っ", n: "ん", ii: "い", ped: "−る" } };
}
// What another window makes of it.
export function putIn(l: Link, k: Key): { hit: string; tail: string; ja: string } {
  if (k === l.key) return l;
  const hit = towersOf(l).labels[k]!.replace(/^−./, "");
  const tail = l.cls === "i" ? l.add : k === "ped" ? long(l.add, l.cls) : k === "n" || (k === "ii" && l.last === "ぐ") ? voiced(l.add) : /^え/.test(l.add) ? l.add.slice(1) : l.add;
  return { hit, tail, ja: plain(l.base + hit + tail) };
}
// How the ending is written while the word before it is still as it was.
export const askedAs = (l: Link) => (l.cls !== "i" && /^え/.test(l.add) ? l.add.slice(1) : l.add);
export function whyLink(l: Link): string {
  const put = l.tail ? `接「${l.tail}」` : "";
  if (l.key === "ped") return `去掉『${l.last}』，${put}`;
  if (l.cls === "i") return `い 变「${l.hit}」，${put}`;
  return `${l.last} 变「${l.hit}」，${put}`;
}
// ---- 一指成词: words whose every step is one move of a finger, as on a Japanese phone: the kana in the middle by a tap, い to the
// left, う up, え to the right, お down. A verb goes along its row: か き く け こ; and what comes after it moves in the same way,
// く up and けれ to the right. So there are only verbs of five rows here, and nothing with っ in the verb itself.
const five = "行く 書く 話す 飲む 買う 帰る 読む 待つ 使う 働く 泳ぐ 走る 払う 手伝う";
export const FOLDS: Way[] = [
  { id: "f-nakatta", verbs: five, puts: [{ add: "ない", zh: "不＿" }, { add: "た", zh: "当时没＿" }] },
  { id: "f-takatta", verbs: five, puts: [{ add: "たい", zh: "想＿" }, { add: "た", zh: "当时想＿" }] },
  { id: "f-nakunarimashita", verbs: "行く 話す 飲む 買う 読む 使う 働く 走る 笑う 手伝う", puts: [{ add: "ない", zh: "不＿" }, { add: "なりました", zh: "不再＿了" }] },
  { id: "f-takunarimashita", verbs: five, puts: [{ add: "たい", zh: "想＿" }, { add: "なりました", zh: "变得想＿了" }] },
  { id: "f-toomoimasu", verbs: five, puts: [{ add: "う", zh: "＿吧" }, { join: "と思{おも}う", add: "ます", zh: "打算＿" }] },
  { id: "f-bayokatta", verbs: "行く 書く 話す 買う 帰る 読む 待つ 使う 払う 手伝う", puts: [{ add: "ば", zh: "＿的话" }, { join: "よい", add: "た", zh: "要是＿了就好了" }] },
  { id: "f-nakerebayokatta", verbs: "行く 話す 飲む 買う 帰る 読む 使う 払う 笑う", puts: [{ add: "ない", zh: "不＿" }, { add: "ば", zh: "不＿的话" }, { join: "よい", add: "た", zh: "要是没＿就好了" }] },
  { id: "f-takunakatta", verbs: five, puts: [{ add: "たい", zh: "想＿" }, { add: "ない", zh: "不想＿" }, { add: "た", zh: "当时不想＿" }] },
  { id: "f-takunakereba", verbs: "行く 買う 飲む 話す 働く 走る 泳ぐ 払う", puts: [{ add: "たい", zh: "想＿" }, { add: "ない", zh: "不想＿" }, { add: "ば", zh: "不想＿的话" }] },
  { id: "f-nakerebanarimasen", verbs: "行く 書く 待つ 帰る 買う 払う 働く 謝る 急ぐ 休む", puts: [{ add: "ない", zh: "不＿" }, { add: "ば", zh: "不＿的话" }, { join: "なる", add: "ません", zh: "必须＿" }] },
];
export const FLICKS = ["tap", "left", "up", "right", "down"] as const;
export type Flick = (typeof FLICKS)[number];
export type Fold = { kana: string; hit: string; tail: string; ja: string };
// What lies in each direction, and what would come of it; nothing below for an adjective.
export function foldsOf(l: Link): Partial<Record<Flick, Fold>> {
  if (l.cls === "i") {
    const put = (hit: string): Fold => ({ kana: hit, hit, tail: l.add, ja: plain(l.base + hit + l.add) });
    return { tap: put("かっ"), left: put("い"), up: put("く"), right: put("けれ") };
  }
  const row = towersOf(l).labels;
  return Object.fromEntries(FLICKS.map((f, i) => [f, { ...putIn(l, WHITE[i]), kana: row[WHITE[i]]! }])) as Record<Flick, Fold>;
}
export const flickOf = (l: Link): Flick => FLICKS.find((f) => foldsOf(l)[f]?.ja === l.ja)!;
export const verbsOf = (w: Way): Verb[] => w.verbs.split(" ").map((id) => VERB.get(id)!);
