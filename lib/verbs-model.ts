// 动词琴: changing a verb is playing a key. The five rows a 五段 verb's last sound moves through (ま み む め も)
// are five white keys, the sound changes before て and た (っ ん い) the three black ones between them, and a 一段
// verb, which only drops its る, has the pedal. Shared by the page, the API and the check script.
import { VERBS } from "@/content/verbs";
import { addDay, hira, kanaOf, plain, type Src } from "@/lib/kintsugi-model";

// ---- Keys and forms ----
export const KEYS = ["a", "i", "u", "e", "o", "tsu", "n", "ii", "ped"] as const;
export type Key = (typeof KEYS)[number];
export const WHITE: Key[] = ["a", "i", "u", "e", "o"];
export const BLACK: Key[] = ["tsu", "n", "ii"];
// The windows of a tower that stands there for another verb: a row that isn't this one's.
export const OTHERS = ["xa", "xi", "xu", "xe", "xo"] as const;
export type Other = (typeof OTHERS)[number];
export type Pane = Key | Other;
export const isOther = (k: Pane): k is Other => k[0] === "x";
export type VerbClass = "5" | "1" | "s" | "k";

// What is being practised, as the learner thinks of it: the ending. eg: how it is shown (飲む).
export const FORMS = {
  nai: { name: "〜ない", zh: "不", eg: "飲{の}まない", row: "a" },
  pass: { name: "〜れる", zh: "被", eg: "飲{の}まれる", row: "a" },
  caus: { name: "〜せる", zh: "让", eg: "飲{の}ませる", row: "a" },
  masu: { name: "〜ます", zh: "礼貌", eg: "飲{の}みます", row: "i" },
  tai: { name: "〜たい", zh: "想", eg: "飲{の}みたい", row: "i" },
  ren: { name: "〜ながら", zh: "接别的词", eg: "飲{の}みながら", row: "i" },
  dic: { name: "〜る", zh: "原形", eg: "飲{の}む", row: "u" },
  pot: { name: "〜える", zh: "能", eg: "飲{の}める", row: "e" },
  ba: { name: "〜ば", zh: "的话", eg: "飲{の}めば", row: "e" },
  imp: { name: "〜ろ", zh: "命令", eg: "飲{の}め", row: "e" },
  vol: { name: "〜う", zh: "一起…吧", eg: "飲{の}もう", row: "o" },
  te: { name: "〜て", zh: "て", eg: "飲{の}んで", row: "x" },
  ta: { name: "〜た", zh: "た", eg: "飲{の}んだ", row: "x" },
} as const;
export type FormId = keyof typeof FORMS;
export const FORM_IDS = Object.keys(FORMS) as FormId[];

// The ending as authors write it says which form it is. Order matters: なが and なさ before な, たい before た.
const TAIL: [RegExp, FormId][] = [
  [/^(ながら|なさい|すぎ|に|やす|にく|そう|方)/, "ren"],
  [/^(ない|なか|なけ|なく|なきゃ|ず)/, "nai"],
  [/^ま[すせし]/, "masu"],
  [/^た[いくか](?!ら)/, "tai"],
  [/^る/, "dic"],
  [/^え/, "pot"],
  [/^ば/, "ba"],
  [/^ろ/, "imp"],
  [/^う/, "vol"],
  [/^れ/, "pass"],
  [/^せ/, "caus"],
  [/^(て|で|ちゃ|じゃ)/, "te"],
  [/^(た|だ)/, "ta"],
];
export function formOf(tail: string): FormId {
  const f = TAIL.find(([re]) => re.test(tail))?.[1];
  if (!f) throw new Error(`unknown ending ${tail}`);
  return f;
}

// How an ending is asked for: 〜なければ as it is, and by name where it changes with the verb (飲める, 食べられる).
export function tailLabel(tail: string): string {
  const t = flat(tail.replace(/[、。]/g, ""));
  const form = formOf(tail);
  if (form === "pot") return `可能 〜${/^え[なまたて]/.test(t) ? t.slice(1) : t}`;
  if (form === "vol") return "意向 〜う";
  if (form === "imp") return "命令";
  if (form === "pass") return `被动 〜${t}`;
  if (form === "caus") return `使役 〜${t}`;
  return form === "dic" ? "原形" : `〜${t}`;
}

// The same while the verb is still as the dictionary has it: 遊[ぶ]た, 飲[む]ます, where the kana in the box is what has
// to change. Such an ending doesn't show which of two it is (飲みます, 飲めます): its tag says so.
export function askedTail(tail: string): string {
  const f = formOf(tail), t = flat(tail);
  return f === "dic" || f === "imp" || f === "pot" ? t.slice(1) : t;
}
// Whether something comes in between where a る is only dropped (食べられる, 食べさせる, 食べよう): then the ending by itself doesn't
// say yet how the word will end.
export const varies = (last: string, tail: string): boolean => last === "る" && !/^され/.test(tail) && ["pass", "caus", "vol", "pot"].includes(formOf(tail));
// What such an ending is to mean, where it doesn't show. 〜う by itself is …吧; 〜うと思う is what somebody has in mind.
export const tagOf = (f: FormId): string => (f === "vol" ? "…吧" : ["pot", "pass", "caus", "imp", "dic"].includes(f) ? FORMS[f].zh : "");
export function askedTag(a: Ask): string {
  const on = plain(a.after);
  return a.form !== "vol" ? tagOf(a.form) : /^とし|^とす/.test(on) ? "正想" : /^と/.test(on) ? "想要" : "…吧";
}

// ---- A verb ----
export type Line = { before: Src; tail: string; after: Src; zh: string };
export type FrameUse = { id: string; zh: string };
export type Verb = {
  id: string; // as written: 飲む
  src: Src; // 飲{の}む
  cls: VerbClass;
  zh: string;
  known: boolean; // in from the first day
  obj: Src; // コーヒーを
  vo: (mid?: string) => string; // 喝咖啡, 喝了咖啡
  frames: FrameUse[];
  story: Line[];
  kana: string;
  fam: string; // the last kana for 五段, else the class: what the sound change depends on
};

const ROWS: Record<string, string[]> = {
  う: ["わ", "い", "う", "え", "お"], く: ["か", "き", "く", "け", "こ"], ぐ: ["が", "ぎ", "ぐ", "げ", "ご"],
  す: ["さ", "し", "す", "せ", "そ"], つ: ["た", "ち", "つ", "て", "と"], ぬ: ["な", "に", "ぬ", "ね", "の"],
  ぶ: ["ば", "び", "ぶ", "べ", "ぼ"], む: ["ま", "み", "む", "め", "も"], る: ["ら", "り", "る", "れ", "ろ"],
};
const ONBIN: Record<string, Key> = { う: "tsu", つ: "tsu", る: "tsu", む: "n", ぶ: "n", ぬ: "n", く: "ii", ぐ: "ii", す: "i" };
const BLACK_KANA: Partial<Record<Key, string>> = { tsu: "っ", n: "ん", ii: "い" };

// The white keys' kana for this verb: 飲む ま み む め も, 食べる ら り る れ ろ (the keys a 一段 verb is wrongly
// played on), する さ し す せ そ, 来る か き く け こ.
export const columnOf = (v: Verb) => (v.cls === "s" ? ROWS["す"] : v.cls === "k" ? ROWS["く"] : ROWS[v.id.at(-1)!]);

// The part that never changes, with its reading: 飲{の}, 食{た}べ, and for 来る the 来 whose reading does change.
export const stemOf = (v: Verb): Src => (v.cls === "k" ? "来" : v.src.slice(0, -1).replace(v.cls === "s" ? /す$/ : /$^/, ""));

// The part that does: the last kana, and all of する and 来る.
export const lastOf = (v: Verb): Src => (v.cls === "k" ? v.src : v.cls === "s" ? "する" : v.src.slice(-1));

// The drums that make sense for it: the sound changes only before て and た, the one without る only where there is a る.
export function hung(v: Verb, form: FormId | null): Key[] {
  const x = !form || FORMS[form].row === "x";
  return KEYS.filter((k) => (k === "ped" ? v.id.endsWith("る") : x || !BLACK.includes(k)));
}

// The windows for a verb that has to be found from what it means: its own row would give it away. Before て and た, where
// the row says nothing, a row stands there that is right for す only; otherwise its own beside another one's, or a row
// beside the gate: then it is a verb of that row or one that drops its る, and which of the two is what has to be known.
export function hungBlind(a: Ask, form: FormId | null, pick: number): { keys: Pane[]; row: string[] | null } {
  const own = columnOf(a.v), right = rightKey(a.v, a.form), keys = hung(a.v, form);
  if (a.v.cls === "s" || a.v.cls === "k") return { keys, row: null };
  if (FORMS[a.form].row === "x") return right === "i" ? { keys: [...WHITE, ...BLACK, "ped"], row: null } : { keys: [...BLACK, "ped", ...OTHERS], row: ROWS["す"] };
  const rows = Object.values(ROWS).filter((r) => r[2] !== own[2] && r[2] !== "ぬ"), row = rows[pick % rows.length];
  if (a.v.cls === "1") return right === "ped" && pick % 4 ? { keys: ["ped", ...OTHERS], row } : { keys, row: null };
  return pick % 3 ? { keys: [...WHITE, ...OTHERS], row } : { keys: [...WHITE, "ped"], row: null };
}

export type Shape = { key: Key; hit: string; tail: string; src: Src; ja: string; kana: string };
const voiced = (t: string) => t.replace(/^て/, "で").replace(/^た/, "だ").replace(/^ちゃ/, "じゃ");
const flat = (t: string) => t.replace(/^で/, "て").replace(/^だ/, "た").replace(/^じゃ/, "ちゃ");

// Which key a form is on for this verb, and what the ending becomes there.
export function rightKey(v: Verb, form: FormId): Key {
  if (v.cls === "5") {
    const row = FORMS[form].row;
    return row !== "x" ? (row as Key) : v.id === "行く" ? "tsu" : ONBIN[v.id.at(-1)!];
  }
  if (form === "dic") return "u";
  if (form === "ba") return v.cls === "1" ? "e" : "u";
  if (form === "imp" && v.cls === "1") return "o";
  if (v.cls === "1") return "ped";
  if (v.cls === "s") return form === "pass" || form === "caus" ? "a" : "i";
  return form === "masu" || form === "tai" || form === "ren" || form === "te" || form === "ta" ? "i" : "o";
}

// The verb as it comes out when this key is played for this ending, right or not: 飲みない, 食べらない, 行いて.
export function play(v: Verb, tail: string, key: Key): Shape {
  const form = formOf(tail);
  const t0 = flat(tail);
  // Whoever can do it says another word.
  if (v.cls === "s" && form === "pot") return { key, hit: "", tail: `でき${t0.slice(1)}`, src: `でき${t0.slice(1)}`, ja: `でき${t0.slice(1)}`, kana: `でき${t0.slice(1)}` };
  const hit = key === "ped" ? "" : (BLACK_KANA[key] ?? columnOf(v)[WHITE.indexOf(key)]);
  let t: string = t0;
  if (form === "dic") t = v.cls === "5" || key !== "u" ? t0.slice(1) : v.cls === "1" ? t0.slice(1) : t0;
  else if (form === "pot") t = v.cls === "5" && key !== "ped" ? `る${t0.slice(1)}`.replace(/^るる/, "る").replace(/^る(?=[なまたて])/, "") : `られ${t0.slice(1)}`;
  else if (form === "ba") t = v.cls === "s" || v.cls === "k" ? `れ${t0}` : t0;
  else if (form === "imp") t = v.cls === "5" || key === "o" && v.cls === "1" ? t0.slice(1) : v.cls === "k" ? `い${t0.slice(1)}` : t0;
  else if (form === "vol") t = v.cls === "5" && key !== "ped" ? t0 : `よ${t0}`;
  else if (form === "pass") t = v.cls === "5" || v.cls === "s" ? t0 : `ら${t0}`;
  else if (form === "caus") t = v.cls === "5" || v.cls === "s" ? t0 : `さ${t0}`;
  else if ((form === "te" || form === "ta") && (key === "n" || (key === "ii" && v.id.endsWith("ぐ")))) t = voiced(t0);
  const stem = stemOf(v);
  // 来 is read こ き く by the key; elsewhere the key's kana is written out.
  const src = v.cls === "k" ? (hit ? `来{${hit}}${t}` : `来${t}`) : `${stem}${hit}${t}`;
  return { key, hit, tail: t, src, ja: plain(src), kana: v.cls === "k" ? `${hit}${t}` : kanaOf(src) };
}
export const shape = (v: Verb, tail: string): Shape => play(v, tail, rightKey(v, formOf(tail)));

// ---- Reading content/verbs.ts ----
// Sentence patterns any verb can go into: the ending, what stands around it, and the Chinese made from the
// verb and what it is used with (v 喝, o 咖啡: vo("") 喝咖啡, vo("了") 喝了咖啡).
type Zh = (vo: (mid?: string) => string, before: boolean) => string;
export const FRAMES: Record<string, { tail: string; pre?: Src; post?: Src; zh: Zh }> = {
  masu: { pre: "毎日{まいにち}、|", tail: "ます", zh: (vo) => `每天${vo()}` },
  nai: { tail: "ない", zh: (vo) => `不${vo()}` },
  nakatta: { pre: "昨日{きのう}は、|", tail: "なかった", zh: (vo) => `昨天没${vo()}` },
  naide: { tail: "ないで", post: "ください", zh: (vo) => `请别${vo()}` },
  nakya: { tail: "なければ", post: "なりません", zh: (vo) => `必须${vo()}` },
  nakute: { tail: "なくても", post: "いいです", zh: (vo) => `不${vo()}也行` },
  tai: { tail: "たい", post: "です", zh: (vo) => `想${vo()}` },
  nagara: { tail: "ながら、", post: "…", zh: (vo) => `一边${vo()}一边…` },
  sugi: { tail: "すぎました", zh: (vo) => `${vo()}过头了` },
  ni: { tail: "に", post: "行{い}きます", zh: (vo) => `去${vo()}` },
  pot: { tail: "えます", zh: (vo) => `能${vo()}` },
  potnai: { tail: "えません", zh: (vo) => `没法${vo()}` },
  ba: { tail: "ば、", post: "…", zh: (vo) => `${vo()}的话` },
  vol: { tail: "う", zh: (vo) => `我们${vo()}吧` },
  te: { tail: "て", post: "ください", zh: (vo) => `请${vo()}` },
  teiru: { tail: "ています", zh: (vo) => `正在${vo()}`.replace("在在", "在") },
  temo: { tail: "ても", post: "いいですか", zh: (vo) => `可以${vo()}吗？` },
  shimau: { tail: "てしまいました", zh: (vo) => `不小心${vo("了")}` },
  mada: { pre: "まだ|", tail: "ていません", zh: (vo) => `还没${vo()}` },
  ta: { pre: "昨日{きのう}、|", tail: "た", zh: (vo) => `昨天${vo("了")}` },
  koto: { tail: "た", post: "ことがあります", zh: (vo) => `${vo("过")}` },
  tara: { tail: "たら、", post: "…", zh: (vo, before) => `${vo(before ? "" : "了")}以后，…` },
  mae: { tail: "る", post: "前{まえ}に", zh: (vo) => `${vo()}之前` },
  tsumori: { tail: "る", post: "つもりです", zh: (vo) => `打算${vo()}` },
};

export function parseVerbs(text: string): { verbs: Verb[]; errors: string[] } {
  const verbs: Verb[] = [];
  const errors: string[] = [];
  for (const block of text.split(/\n(?=# )/)) {
    const [head, ...rest] = block.trim().split("\n").map((l) => l.trim()).filter(Boolean);
    if (!head?.startsWith("# ")) continue;
    const m = /^# (\S+) ([51sk]) (.+?)( !)? @ ?(\S*?)=(.*?) ?: ?(.+)$/.exec(head);
    if (!m) {
      errors.push(`can't read: ${head}`);
      continue;
    }
    const [, src, cls, zh, known, obj, objZh, frames] = m;
    const id = plain(src);
    const before = objZh.endsWith("+");
    const o = objZh.replace(/\+$/, "");
    const v = zh.replace(/\(.*?\)/, "");
    const vo = (mid = "") => (before ? `${o}${v}${mid}` : `${v}${mid}${o}`);
    const verb: Verb = {
      id, src, cls: cls as VerbClass, zh, known: !!known, obj, vo,
      frames: frames.split(/ (?=[a-z]+(?::|\b))/).map((f) => {
        const [k, own] = f.trim().split(":");
        if (!FRAMES[k]) errors.push(`${id}: no frame ${k}`);
        return { id: k, zh: own ?? FRAMES[k]?.zh(vo, before) ?? "" };
      }),
      story: rest.map((l) => {
        const s = /^(.*?)\[(.+?)\](.*?)=(.+)$/.exec(l);
        if (!s) errors.push(`${id}: can't read: ${l}`);
        else {
          try {
            formOf(s[2]);
          } catch (e) {
            errors.push(`${id}: ${(e as Error).message}: ${l}`);
          }
        }
        return { before: s?.[1] ?? "", tail: s?.[2] ?? "ない", after: s?.[3] ?? "", zh: s?.[4] ?? "" };
      }),
      kana: kanaOf(src),
      fam: cls === "5" ? (id === "行く" ? "行く" : id.at(-1)!) : cls,
    };
    if (cls === "5" && !ROWS[id.at(-1)!]) errors.push(`${id}: ends in no 五段 kana`);
    if (verbs.some((x) => x.id === id)) errors.push(`${id}: twice`);
    verbs.push(verb);
  }
  return { verbs, errors };
}
export const VERB_LIST = parseVerbs(VERBS).verbs;
export const VERB = new Map(VERB_LIST.map((v) => [v.id, v]));

// ---- One thing to say ----
export type Ask = { v: Verb; before: Src; tail: string; after: Src; zh: string; form: FormId };
export function lineAsk(v: Verb, i: number): Ask {
  const l = v.story[i];
  return { v, ...l, form: formOf(l.tail) };
}
export function frameAsk(v: Verb, id: string): Ask {
  const f = FRAMES[id];
  return { v, before: `${f.pre ?? ""}${v.obj ? `${v.obj}|` : ""}`, tail: f.tail, after: f.post ?? (/[、。]$/.test(f.tail) ? "" : "。"), zh: v.frames.find((x) => x.id === id)?.zh ?? "", form: formOf(f.tail) };
}
export const fullSrc = (a: Ask): Src => `${a.before}${shape(a.v, a.tail).src}${a.after}`;
export const spoken = (a: Ask) => plain(fullSrc(a)).replace(/…。?$/, "").replace(/、$/, "");

// The other ways of saying the same thing, plain for polite and back, which are right too when the ending
// isn't given: 飲まない for 飲みません.
const TWINS: [RegExp, string[]][] = [
  [/^ない$/, ["ません", "ないです"]],
  [/^ません$/, ["ない", "ないです"]],
  [/^なかった$/, ["ませんでした", "なかったです"]],
  [/^ませんでした$/, ["なかった", "なかったです"]],
  [/^た$/, ["ました"]],
  [/^ました$/, ["た"]],
  [/^ます$/, ["る"]],
  [/^う$/, ["ましょう"]],
  [/^ば、?$/, ["たら"]],
  [/^たら、?$/, ["ば"]],
  [/^えます$/, ["える"]],
  [/^えません$/, ["えない", "えないです"]],
  [/^ています$/, ["ている", "てる", "てます"]],
  [/^ていません$/, ["ていない", "てない", "てません"]],
  [/^ていました$/, ["ていた", "てた", "てました"]],
  [/^てしまいました$/, ["てしまった", "ちゃった", "ちゃいました"]],
  [/^なければ$/, ["なきゃ", "ないと", "なくては", "なくちゃ"]],
  [/^すぎました$/, ["すぎた"]],
];
// A twin only fits where the sentence ends or goes on the same way after it.
export function accepted(a: Ask): string[] {
  const ends = /^[。！？」]?$/.test(plain(a.after).slice(0, 1)) || /^(ば|たら|なければ)/.test(a.tail);
  return [a.tail, ...(ends ? TWINS.filter(([re]) => re.test(a.tail)).flatMap(([, t]) => t) : [])];
}
// Which keys are right for this, and what each of them makes. open: the ending wasn't given, so its twins count.
export function rightShapes(a: Ask, open = true): Shape[] {
  const out: Shape[] = [];
  for (const t of open ? accepted(a) : [a.tail]) {
    const s = shape(a.v, t);
    if (!out.some((x) => x.key === s.key)) out.push(s);
  }
  // 食べれる for 食べられる: everyone says it.
  if (a.form === "pot" && a.v.cls === "1") out.push(raNuki(a.v, a.tail));
  // い is both on its row and among the sound changes (買い): either key makes the same word.
  for (const key of KEYS) {
    const s = play(a.v, a.tail, key);
    if (!out.some((x) => x.key === key) && out.some((x) => x.kana === s.kana)) out.push(s);
  }
  return out;
}
const raNuki = (v: Verb, tail: string): Shape => {
  const s = shape(v, tail);
  const src = `${stemOf(v)}れ${flat(tail).slice(1)}`;
  return { key: "e", hit: "れ", tail: s.tail.slice(2), src, ja: plain(src), kana: kanaOf(src) };
};

// What the ear has to tell apart: every right way of saying it and what comes out on each wrong key.
export function hearings(a: Ask): { kana: string; ok: boolean; key: Key | null }[] {
  const out = new Map<string, { kana: string; ok: boolean; key: Key | null }>();
  const add = (kana: string, ok: boolean, key: Key | null) => {
    const k = trim(kana);
    if (k && !out.has(k)) out.set(k, { kana: k, ok, key });
  };
  for (const t of accepted(a)) add(shape(a.v, t).kana, true, null);
  if (a.form === "pot" && a.v.cls === "1") add(raNuki(a.v, a.tail).kana, true, null);
  for (const key of KEYS) add(play(a.v, a.tail, key).kana, false, key);
  return [...out.values()];
}
// Every form with nothing behind it.
export const PLAIN: Record<FormId, string> = { nai: "ない", pass: "れる", caus: "せる", masu: "ます", tai: "たい", ren: "ながら", dic: "る", pot: "える", ba: "ば", imp: "ろ", vol: "う", te: "て", ta: "た" };
// What can come out when any form of it is said, as one likes: all that are right, and the slips that are made most. Some
// verbs have two forms that sound the same (食べられる), so there can be more than one.
export type Free = { kana: string; ja: string; src: Src; forms: FormId[]; ok: boolean };
export function freely(v: Verb): Free[] {
  const out = new Map<string, Free>();
  for (const f of FORM_IDS) {
    const right = [shape(v, PLAIN[f]), ...(f === "pot" && v.cls === "1" ? [raNuki(v, PLAIN[f])] : [])];
    for (const s of right) {
      const k = trim(s.kana), was = out.get(k);
      if (was) was.forms.push(f);
      else out.set(k, { kana: k, ja: s.ja, src: s.src, forms: [f], ok: true });
    }
  }
  for (const f of ["te", "ta", "nai", "masu", "ba"] as const) for (const key of KEYS) {
    const s = play(v, PLAIN[f], key), k = trim(s.kana);
    if (k && !out.has(k)) out.set(k, { kana: k, ja: s.ja, src: s.src, forms: [f], ok: false });
  }
  return [...out.values()];
}
const trim = (s: string) => hira(s).replace(/[、。…！？\s]/g, "");

// The rule as it is shown after a slip: the kana that turn (む ぶ ぬ), what they turn into (ん), or nothing if a る only
// goes, and what comes after it (で).
export type Turned = { from: Src[]; to: Src; add: string; note: string };
export function turned(v: Verb, tail: string, key: Key | null = null): Turned {
  const form = formOf(tail), s = shape(v, tail), last = v.id.at(-1)!, add = s.tail.replace(/[、。…]/g, "");
  if (form === "dic") return { from: [], to: lastOf(v), add: "", note: "原形，不用变" };
  if (v.cls === "s" || v.cls === "k") return { from: [lastOf(v)], to: v.cls === "k" ? `来{${s.hit}}` : s.hit, add, note: "" };
  if (v.cls === "1") return { from: ["る"], to: s.hit, add, note: "" };
  const onbin = form === "te" || form === "ta";
  if (onbin && v.id === "行く") return { from: ["く"], to: s.hit, add, note: "只有行く" };
  const like = onbin ? ["うつる", "むぶぬ"].find((g) => g.includes(last)) : undefined;
  return { from: [...(like ?? last)], to: s.hit, add, note: key === "ped" && last === "る" ? "る 不能去掉" : "" };
}

// Why the key played was wrong, in one short Chinese line.
export function whyWrong(v: Verb, tail: string, key: Key | null): string {
  const form = formOf(tail);
  const s = shape(v, tail);
  const last = v.id.at(-1)!;
  const rest = askedTail(tail).replace(/[、。]/g, "");
  const add = rest ? `，再接 ${rest}` : "";
  if (form === "dic") return "这里用原形，不用变";
  if (v.cls === "1") return s.key === "ped" ? `${v.id}：去掉『る』，加「${s.tail.replace(/[、。]/g, "")}」` : `${v.id}：る 变「${s.hit}」${add}`;
  if (v.cls === "s") return `する 是特别的：${s.ja.slice(plain(v.src).length - 2)}`;
  if (v.cls === "k") return `来る 是特别的：读「${s.hit}」`;
  if (key === "ped") return last === "る" ? `${v.id} 的 る 不能去掉，要变「${s.hit}」` : `${v.id} 没有 る 可去，${last} 变「${s.hit}」${add}`;
  if (form === "te" || form === "ta") {
    const t = form === "te" ? "て" : "た";
    if (v.id === "行く") return `行く 是特别的：く 变「っ${t}」`;
    if ("うつる".includes(last)) return `う・つ・る 结尾，变「っ${t}」`;
    if ("むぶぬ".includes(last)) return `む・ぶ・ぬ 结尾，变「ん${voiced(t)}」`;
    if (last === "く") return `く 结尾，变「い${t}」`;
    if (last === "ぐ") return `ぐ 结尾，变「い${voiced(t)}」`;
    return `す 结尾，变「し${t}」`;
  }
  return `${last} 变「${s.hit}」${add}`;
}

// ---- Progress ----
export const GOAL_MS = 1500; // from seeing it to starting to say it: "at once"
export const FINE_MS = 2600;
// ms: how long it takes now (moves a third of the way with each right answer); n answers, ok right ones;
// run: right ones in a row; at: when it last changed.
export type Cell = { ms: number; n: number; ok: number; run: number; at: number };
// A verb: the days it came out right from its meaning alone, and when it is asked again.
export type VerbState = { days: number; last: string; due: string; n: number; miss: number; story?: boolean; at: number };
export type VerbsDay = { n: number; ok: number; fast: number; ms: number };
// scale: the ending drilled last time, so the next sitting takes another; tune: how many tunes were played; g: which endings
// each verb was said in, a bit for each in the order of FORM_IDS (see verbs-isles); fire: in how short a time (ms) all of them
// were said in one go; said: on each of the last days with any, what was right of which verb, as in g; sail: the shortest time (ms) from the first pier to the last; rides: which of the thirteen ways of
// going on have been taken, a bit for each.
export type VerbsProgress = { v: Record<string, VerbState>; c: Record<string, Cell>; log: Record<string, VerbsDay>; best?: number; dragons?: number; tune?: number; scale?: { f: string; at: number }; g?: Record<string, number>; fire?: Record<string, number>; said?: Record<string, Record<string, number>>; sail?: number; rides?: number };
export const emptyVerbs = (): VerbsProgress => ({ v: {}, c: {}, log: {} });
export const cellKey = (form: FormId, fam: string) => `${form}:${fam}`;

export function playedCell(c: Cell | undefined, right: boolean, ms: number | null, at: number): Cell {
  const o = c ?? { ms: 0, n: 0, ok: 0, run: 0, at: 0 };
  const took = ms === null ? 0 : Math.min(ms, 9000);
  return { n: o.n + 1, ok: o.ok + (right ? 1 : 0), run: right ? o.run + 1 : 0, ms: right && took ? Math.round(o.ms ? o.ms + (took - o.ms) / 3 : took) : o.ms, at };
}
// Right without fail and at once; still slow; not yet.
export const cellLevel = (c?: Cell): 0 | 1 | 2 | 3 => (!c?.ok ? 0 : c.run >= 2 && c.ms <= GOAL_MS ? 3 : c.run >= 1 && c.ms <= FINE_MS ? 2 : 1);

// What a run without a slip is worth: 3 when the crane is a phoenix.
export const rankOf = (combo: number): 0 | 1 | 2 | 3 => (combo >= 10 ? 3 : combo >= 6 ? 2 : combo >= 3 ? 1 : 0);

const GAPS = [1, 3, 7, 14, 30, 60];
export function playedVerb(s: VerbState | undefined, right: boolean, day: string, at: number): VerbState {
  const o = s ?? { days: 0, last: "", due: "", n: 0, miss: 0, at: 0 };
  if (!right) return { ...o, n: o.n + 1, miss: o.miss + 1, days: Math.max(0, o.days - 1), last: day, due: addDay(day, 1), at };
  // One step a day: coming back after some days is what makes it stay.
  if (o.last === day && o.days > 0) return { ...o, n: o.n + 1, at };
  return { ...o, n: o.n + 1, days: o.days + 1, last: day, due: addDay(day, GAPS[Math.min(o.days, GAPS.length - 1)]), at };
}

export function addVerbDay(p: VerbsProgress, day: string, right: boolean, ms: number | null): VerbsProgress {
  const t = p.log[day] ?? { n: 0, ok: 0, fast: 0, ms: 0 };
  const old = addDay(day, -120);
  const log = Object.fromEntries(Object.entries(p.log).filter(([k]) => k > old));
  const took = right && ms !== null ? Math.min(ms, 9000) : 0;
  return { ...p, log: { ...log, [day]: { n: t.n + 1, ok: t.ok + (right ? 1 : 0), fast: t.fast + (took && took <= GOAL_MS ? 1 : 0), ms: t.ms + took } } };
}

// The water at home holds what was said on a few days, not more.
const SAID_DAYS = 4;
export const lastDays = <T,>(said: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(said).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, SAID_DAYS));

export function mergeVerbs(a: VerbsProgress, b: VerbsProgress): VerbsProgress {
  const newer = <T extends { at: number }>(x: Record<string, T>, y: Record<string, T>) => {
    const out = { ...x };
    for (const [k, v] of Object.entries(y)) if (!out[k] || v.at > out[k].at) out[k] = v;
    return out;
  };
  const log = { ...a.log };
  for (const [k, v] of Object.entries(b.log)) if (!log[k] || v.n > log[k].n) log[k] = v;
  const g = a.g || b.g ? { ...a.g } : undefined;
  if (g) for (const [k, n] of Object.entries(b.g ?? {})) g[k] = (g[k] ?? 0) | n;
  const fire = a.fire || b.fire ? { ...a.fire } : undefined;
  if (fire) for (const [k, ms] of Object.entries(b.fire ?? {})) fire[k] = Math.min(fire[k] ?? ms, ms);
  const said = a.said || b.said ? { ...a.said } : undefined;
  if (said) for (const [day, q] of Object.entries(b.said ?? {})) said[day] = Object.fromEntries([...new Set([...Object.keys(said[day] ?? {}), ...Object.keys(q)])].map((k) => [k, (said[day]?.[k] ?? 0) | (q[k] ?? 0)]));
  return { v: newer(a.v, b.v), c: newer(a.c, b.c), log, said: said && lastDays(said), best: Math.max(a.best ?? 0, b.best ?? 0) || undefined, dragons: Math.max(a.dragons ?? 0, b.dragons ?? 0) || undefined, tune: Math.max(a.tune ?? 0, b.tune ?? 0) || undefined, scale: (b.scale?.at ?? 0) > (a.scale?.at ?? 0) ? b.scale : a.scale, ...(g && { g }), ...(fire && { fire }), sail: Math.min(a.sail ?? 1e9, b.sail ?? 1e9) % 1e9 || undefined, rides: (a.rides ?? 0) | (b.rides ?? 0) || undefined };
}

// The time it takes now, over everything played: the one number that should fall.
export function speedOf(p: VerbsProgress, pick: (form: FormId, fam: string) => boolean = () => true): number | null {
  const cs = Object.entries(p.c).filter(([k, c]) => c.ok && c.ms && pick(...(k.split(":") as [FormId, string]))).map(([, c]) => c.ms);
  return cs.length ? Math.round(cs.reduce((n, x) => n + x, 0) / cs.length) : null;
}
