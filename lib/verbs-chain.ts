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
// Every word on the way is one that somebody would say, not only the last: so no 飲まされたい.
export const WAYS: Way[] = [
  { id: "takunakatta", verbs: "行く 買う 書く 待つ 帰る 話す 読む 泳ぐ 手伝う 働く 走る 払う 謝る 返す 食べる 見る 起きる 着る 覚える 触る 並ぶ 休む", puts: [{ add: "たい", zh: "想＿" }, { add: "ない", zh: "不想＿" }, { add: "た", zh: "当时不想＿" }] },
  { id: "nakereba", verbs: "行く 書く 待つ 帰る 買う 払う 返す 働く 謝る 断る 運ぶ 直す 急ぐ 並ぶ 休む 食べる 起きる 調べる 決める 片付ける 伝える 覚える 辞める 降りる", puts: [{ add: "ない", zh: "不＿" }, { add: "ば", zh: "不＿的话" }, { join: "なる", add: "ない", zh: "必须＿" }, { add: "た", zh: "当时必须＿" }] },
  { id: "enakatta", verbs: "行く 書く 待つ 買う 話す 読む 泳ぐ 帰る 走る 働く 休む 運ぶ 直す 選ぶ 断る 食べる 起きる 決める 覚える 続ける", puts: [{ add: "える", zh: "能＿" }, { add: "ない", zh: "不能＿" }, { add: "た", zh: "没能＿" }] },
  { id: "teinakatta", verbs: "飲む 食べる 見る 書く 話す 読む 働く 泳ぐ 待つ 使う 聞く 寝る 走る 笑う 泣く", puts: [{ add: "ている", zh: "正在＿" }, { add: "ない", zh: "没在＿" }, { add: "た", zh: "当时没在＿" }] },
  { id: "yasukunatta", verbs: "書く 読む 使う 食べる 作る 覚える 運ぶ 走る 選ぶ 見つける", puts: [{ add: "やすい", zh: "容易＿" }, { add: "なる", zh: "会变得容易＿" }, { add: "た", zh: "变得容易＿了" }] },
  { id: "sugite", verbs: "飲む 食べる 買う 話す 働く 寝る 作る 笑う 考える 使う 走る", puts: [{ add: "すぎる", zh: "＿太多" }, { add: "てしまう", zh: "会不小心＿太多" }, { add: "た", zh: "不小心＿太多了" }] },
  { id: "temitakatta", verbs: "行く 飲む 食べる 読む 書く 話す 使う 作る 乗る 泳ぐ 着る 聞く 頼む 調べる 触る", puts: [{ add: "てみる", zh: "试着＿" }, { add: "たい", zh: "想试着＿" }, { add: "た", zh: "当时想试着＿" }] },
  { id: "aretakunakatta", verbs: "笑う 見る 怒る 呼ぶ 聞く 使う", puts: [{ add: "れる", zh: "被＿" }, { add: "たくない", zh: "不想被＿" }, { add: "た", zh: "当时不想被＿" }] },
  { id: "sarenakatta", verbs: "飲む 書く 行く 待つ 買う 読む 働く 手伝う 払う 運ぶ 走る", puts: [{ add: "される", zh: "被逼着＿" }, { add: "ない", zh: "不会被逼着＿" }, { add: "た", zh: "当时没被逼着＿" }] },
  { id: "setemorau", verbs: "休む 帰る 行く 使う 話す 読む 手伝う 食べる 見る 決める", puts: [{ add: "せる", zh: "让人＿" }, { add: "てもらう", zh: "获准＿" }, { add: "えない", zh: "不让我＿" }, { add: "た", zh: "当时没让我＿" }] },
  { id: "teokitakatta", verbs: "買う 調べる 決める 読む 作る 直す 洗う 確かめる", puts: [{ add: "ておく", zh: "先＿好" }, { add: "たい", zh: "想先＿好" }, { add: "た", zh: "当时想先＿好" }] },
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
  joined: boolean; // a new word came in just before
};
const voiced = (t: string) => t.replace(/^て/, "で").replace(/^た/, "だ");
// What a word ends in once this has been put on.
const clsOf = (add: string): Cls => (/い$/.test(add) ? "i" : /(せる|れる|える|される|られる|ている|てみる|すぎる)$/.test(add) ? "1" : "5");
// The keys an adjective's い goes to.
const adjKey = (add: string): Key => (/^た/.test(add) ? "tsu" : /^ば/.test(add) ? "ii" : /^(そう|すぎ)/.test(add) ? "ped" : "n");
const asVerb = (src: Src, cls: "5" | "1"): Verb => {
  const id = plain(src);
  return { id, src, cls, zh: "", known: true, fam: cls === "1" ? "1" : id.at(-1)! } as Verb;
};
// The endings that a verb without its る takes in a longer shape: 食べ られる, 食べ させる.
const long = (add: string, cls: Cls) => (cls !== "1" ? add : add.replace(/^え(?=る)/, "られ").replace(/^え(?=ない)/, "られ").replace(/^れる/, "られる").replace(/^せる/, "させる").replace(/^される/, "させられる"));

export function grow(v: Verb, way: Way): Link[] {
  let src = v.src, cls: Cls = v.cls === "1" ? "1" : "5";
  return way.puts.map((p) => {
    if (p.join) (src += p.join), (cls = "5");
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
    const out: Link = { base, last, cls, add: p.add, key, hit, tail, src: base + hit + tail, ja: plain(base + hit + tail), zh: p.zh.replace("＿", ZH[v.id] ?? v.zh.replace(/\(.*?\)/, "")), cell, joined: !!p.join };
    src = out.src;
    cls = clsOf(p.add);
    return out;
  });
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
export const verbsOf = (w: Way): Verb[] => w.verbs.split(" ").map((id) => VERB.get(id)!);
