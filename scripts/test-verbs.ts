// Checks 动词琴's verbs and the way they are changed: npx tsx scripts/test-verbs.ts [all]
// "all" also prints every sentence it can ask, to be read through.
import { VERBS } from "../content/verbs";
import { plain, rich } from "../lib/kintsugi-model";
import {
  FORMS, FORM_IDS, KEYS, OTHERS, VERB, VERB_LIST, accepted, cellKey, formOf, frameAsk, freely, fullSrc, hearings, hungBlind, isOther, lineAsk, parseVerbs, play, playedCell, playedVerb, mergeVerbs, emptyVerbs,
  rightKey, rightShapes, shape, whyWrong, type VerbsProgress,
} from "../lib/verbs-model";
import { breathDeck, chainDeck, foldDeck, openForms, plainTail, readFolded, quickKey, sitting, volleyDeck, writeFolded } from "../lib/client/verbs";
import { DENIED, OMENS, omenOf, type Omen } from "../lib/verbs-omen";
import { FLICKS, FOLDS, WAYS, cutsBack, cutsOf, endsOf, flickOf, foldsOf, grow, putIn, towersOf, verbsOf } from "../lib/verbs-chain";
import { onStage } from "../lib/verbs-stage";
import { bloomsOf, plant } from "../lib/verbs-isles";

let bad = 0;
const fail = (m: string) => {
  bad++;
  console.log("✕", m);
};
const is = (got: unknown, want: unknown, what: string) => JSON.stringify(got) !== JSON.stringify(want) && fail(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);

parseVerbs(VERBS).errors.forEach(fail);

// Written by hand, not made by the code: one verb of each kind through every ending.
const ENDS = ["ない", "れる", "せる", "ます", "たい", "ながら", "る", "えます", "ば", "ろ", "う", "て", "た", "ていました", "なければ", "えなかった", "られ"].slice(0, 16);
const TABLE: Record<string, string> = {
  飲む: "飲まない 飲まれる 飲ませる 飲みます 飲みたい 飲みながら 飲む 飲めます 飲めば 飲め 飲もう 飲んで 飲んだ 飲んでいました 飲まなければ 飲めなかった",
  買う: "買わない 買われる 買わせる 買います 買いたい 買いながら 買う 買えます 買えば 買え 買おう 買って 買った 買っていました 買わなければ 買えなかった",
  待つ: "待たない 待たれる 待たせる 待ちます 待ちたい 待ちながら 待つ 待てます 待てば 待て 待とう 待って 待った 待っていました 待たなければ 待てなかった",
  帰る: "帰らない 帰られる 帰らせる 帰ります 帰りたい 帰りながら 帰る 帰れます 帰れば 帰れ 帰ろう 帰って 帰った 帰っていました 帰らなければ 帰れなかった",
  遊ぶ: "遊ばない 遊ばれる 遊ばせる 遊びます 遊びたい 遊びながら 遊ぶ 遊べます 遊べば 遊べ 遊ぼう 遊んで 遊んだ 遊んでいました 遊ばなければ 遊べなかった",
  書く: "書かない 書かれる 書かせる 書きます 書きたい 書きながら 書く 書けます 書けば 書け 書こう 書いて 書いた 書いていました 書かなければ 書けなかった",
  行く: "行かない 行かれる 行かせる 行きます 行きたい 行きながら 行く 行けます 行けば 行け 行こう 行って 行った 行っていました 行かなければ 行けなかった",
  泳ぐ: "泳がない 泳がれる 泳がせる 泳ぎます 泳ぎたい 泳ぎながら 泳ぐ 泳げます 泳げば 泳げ 泳ごう 泳いで 泳いだ 泳いでいました 泳がなければ 泳げなかった",
  話す: "話さない 話される 話させる 話します 話したい 話しながら 話す 話せます 話せば 話せ 話そう 話して 話した 話していました 話さなければ 話せなかった",
  食べる: "食べない 食べられる 食べさせる 食べます 食べたい 食べながら 食べる 食べられます 食べれば 食べろ 食べよう 食べて 食べた 食べていました 食べなければ 食べられなかった",
  見る: "見ない 見られる 見させる 見ます 見たい 見ながら 見る 見られます 見れば 見ろ 見よう 見て 見た 見ていました 見なければ 見られなかった",
};
for (const [id, row] of Object.entries(TABLE)) row.split(" ").forEach((want, i) => is(shape(VERB.get(id)!, ENDS[i]).ja, want, `${id} ${ENDS[i]}`));
const SURU = "しない される させる します したい しながら する - すれば しろ しよう して した していました しなければ -".split(" ");
const KURU = "こない こられる こさせる きます きたい きながら くる こられます くれば こい こよう きて きた きていました こなければ こられなかった".split(" ");
SURU.forEach((want, i) => want !== "-" && is(shape(VERB.get("する")!, ENDS[i]).ja, want, `する ${ENDS[i]}`));
KURU.forEach((want, i) => is(shape(VERB.get("来る")!, ENDS[i]).kana, want, `来る ${ENDS[i]}`));
is(play(VERB.get("飲む")!, "ない", "i").ja, "飲みない", "wrong key");
is(play(VERB.get("食べる")!, "ない", "a").ja, "食べらない", "wrong key");
is(play(VERB.get("行く")!, "て", "ii").ja, "行いて", "wrong key");
is(play(VERB.get("帰る")!, "ない", "ped").ja, "帰ない", "wrong key");

const kanji = (src: string) => rich(src).some((t) => t.bits.some((b) => !b.r && /[一-龯々]/.test(b.t)));
for (const v of VERB_LIST) {
  if (kanji(v.src)) fail(`${v.id}: a kanji without a reading`);
  if (v.story.length !== 5) fail(`${v.id}: ${v.story.length} lines`);
  if (new Set(v.story.map((l) => rightKey(v, formOf(l.tail)))).size < (v.cls === "5" ? 2 : 1)) fail(`${v.id}: the story stays on too few keys: ${v.story.map((l) => l.tail).join(" ")}`);
  if (new Set(v.story.map((l) => formOf(l.tail))).size < 3) fail(`${v.id}: too few forms: ${v.story.map((l) => l.tail).join(" ")}`);
  const asks = [...v.story.map((_, i) => lineAsk(v, i)), ...v.frames.map((f) => frameAsk(v, f.id))];
  if (v.frames.length < 3) fail(`${v.id}: too few frames`);
  for (const a of asks) {
    const full = fullSrc(a);
    if (kanji(full)) fail(`${v.id}: a kanji without a reading: ${full}`);
    if (!a.zh || /undefined/.test(a.zh)) fail(`${v.id}: no Chinese: ${full}`);
    if (/[{}[\]]/.test(plain(full))) fail(`${v.id}: brackets left: ${plain(full)}`);
    const rights = rightShapes(a);
    const hs = hearings(a);
    if (!hs[0].ok || hs.filter((h) => !h.ok).length < 3) fail(`${v.id}: too few wrong ways: ${JSON.stringify(hs)}`);
    for (const k of KEYS) if (!rights.some((s) => s.key === k) && rights.some((s) => s.kana === play(v, a.tail, k).kana)) fail(`${v.id} ${a.tail}: key ${k} also makes ${play(v, a.tail, k).ja}`);
    if (!whyWrong(v, a.tail, "ped")) fail("no reason");
    if (process.argv[2] === "all") console.log(`${plain(full)}\t${a.zh}\t${accepted(a).slice(1).map((t) => shape(v, t).ja).join(" ")}`);
  }
}

// Said of one's own accord: every form is among what can be heard, and none of it is there twice.
for (const v of VERB_LIST) {
  const all = freely(v), right = all.filter((o) => o.ok), forms = right.flatMap((o) => o.forms);
  for (const f of FORM_IDS) if (!forms.includes(f)) fail(`${v.id}: ${f} can't be heard`);
  if (new Set(all.map((o) => o.kana)).size !== all.length) fail(`${v.id}: heard twice`);
  if (all.length > 60 || all.length - right.length < 8) fail(`${v.id}: ${all.length} to tell apart, ${right.length} of them right`);
  for (const o of all) if (!/^[ぁ-ゖー]+$/.test(o.kana)) fail(`${v.id}: ${o.ja} ${o.kana}`);
}

// Found from what it means alone: the right window is always there, no two say the same, and how they stand says nothing
// about the row of the verb.
for (const v of VERB_LIST)
  for (const ask of [...v.story.map((_, i) => lineAsk(v, i)), ...v.frames.map((f) => frameAsk(v, f.id))])
    for (let pick = 0; pick < 9; pick++) {
      const { keys, row } = hungBlind(ask, null, pick), right = rightKey(v, ask.form);
      if (!keys.includes(right)) fail(`${v.id} ${ask.tail}: hung without ${right}`);
      if (keys.some(isOther) !== !!row) fail(`${v.id} ${ask.tail}: a tower without its row`);
      const says = keys.map((k) => (isOther(k) ? row![OTHERS.indexOf(k)] : play(v, ask.tail, k).hit || "−"));
      if (new Set(says).size !== says.length) fail(`${v.id} ${ask.tail}: twice the same: ${says.join("")}`);
      if (row && !v.id.endsWith("る") && v.cls === "5" && row.includes(v.id.at(-1)!)) fail(`${v.id} ${ask.tail}: two of its own row`);
    }

// Getting quicker, and coming back after longer and longer gaps.
let c = playedCell(undefined, true, 3000, 1);
is([c.ms, c.run], [3000, 1], "first time");
c = playedCell(c, true, 1500, 2);
is([c.ms, c.run], [2500, 2], "a third of the way");
const missed = playedCell(c, false, 900, 3);
is([missed.ms, missed.n, missed.ok, missed.run], [2500, 3, 2, 0], "a miss keeps the time");
let s = playedVerb(undefined, true, "2026-01-01", 1);
is([s.days, s.due], [1, "2026-01-02"], "day 1");
is(playedVerb(s, true, "2026-01-01", 2).days, 1, "same day counts once");
s = playedVerb(s, true, "2026-01-02", 3);
is([s.days, s.due], [2, "2026-01-05"], "day 2");
is([playedVerb(s, false, "2026-01-05", 4).days, playedVerb(s, false, "2026-01-05", 4).due], [1, "2026-01-06"], "a miss");
is(mergeVerbs({ ...emptyVerbs(), v: { a: { ...s, at: 5 } } }, { ...emptyVerbs(), v: { a: { ...s, days: 9, at: 4 } } }).v.a.days, 2, "newer wins");
is(mergeVerbs({ ...emptyVerbs(), dragons: 4 }, { ...emptyVerbs(), dragons: 2 }).dragons, 4, "a dragon once awake stays");

// 连变: written by hand, one word to each way of growing, and one that drops its る.
const GROWN: Record<string, string> = {
  takunakatta: "書く:書きたい 書きたくない 書きたくなかった|起きる:起きたい 起きたくない 起きたくなかった|読む:読みたい 読みたくない 読みたくなかった",
  takunakereba: "行く:行きたい 行きたくない 行きたくなければ|食べる:食べたい 食べたくない 食べたくなければ",
  tagaranai: "帰る:帰りたい 帰りたがる 帰りたがらない|寝る:寝たい 寝たがる 寝たがらない",
  tagatteiru: "行く:行きたい 行きたがる 行きたがっている|見る:見たい 見たがる 見たがっている",
  nakereba: "書く:書かない 書かなければ 書かなければなりません|食べる:食べない 食べなければ 食べなければなりません|買う:買わない 買わなければ 買わなければなりません",
  enakatta: "行く:行ける 行けない 行けなかった|食べる:食べられる 食べられない 食べられなかった|話す:話せる 話せない 話せなかった",
  enakute: "書く:書ける 書けない 書けなくて|起きる:起きられる 起きられない 起きられなくて",
  teinakatta: "飲む:飲んでいる 飲んでいない 飲んでいなかった|泳ぐ:泳いでいる 泳いでいない 泳いでいなかった|見る:見ている 見ていない 見ていなかった|話す:話している 話していない 話していなかった",
  yasukunarisou: "読む:読みやすい 読みやすくなる 読みやすくなりそう|食べる:食べやすい 食べやすくなる 食べやすくなりそう",
  sugite: "飲む:飲みすぎる 飲みすぎてしまう 飲みすぎてしまった|寝る:寝すぎる 寝すぎてしまう 寝すぎてしまった",
  temitakereba: "行く:行ってみる 行ってみたい 行ってみたければ|着る:着てみる 着てみたい 着てみたければ",
  aretakunakute: "怒る:怒られる 怒られたくない 怒られたくなくて|見る:見られる 見られたくない 見られたくなくて",
  saresou: "飲む:飲まされる 飲まされそうになる 飲まされそうになった|書く:書かされる 書かされそうになる 書かされそうになった",
  setemoraou: "休む:休ませる 休ませてもらう 休ませてもらおう|食べる:食べさせる 食べさせてもらう 食べさせてもらおう",
  teokebayokatta: "買う:買っておく 買っておけば 買っておけばよかった|読む:読んでおく 読んでおけば 読んでおけばよかった",
  enakunatta: "走る:走れる 走れない 走れなくなる 走れなくなった|食べる:食べられる 食べられない 食べられなくなる 食べられなくなった",
};
let grown = 0;
for (const w of WAYS) {
  for (const t of (GROWN[w.id] ?? fail(`连变 ${w.id}: not written out by hand`) ?? "").split("|").filter(Boolean)) {
    const [id, want] = t.split(":");
    is(grow(VERB.get(id)!, w).map((l) => l.ja).join(" "), want, `连变 ${w.id} ${id}`);
  }
  for (const v of verbsOf(w)) {
    if (!v) fail(`连变 ${w.id}: a verb that isn't there`);
    else
      for (const l of grow(v, w)) {
        const { keys, labels } = towersOf(l), same = keys.filter((k) => putIn(l, k).ja === l.ja);
        grown++;
        if (!keys.includes(l.key) || !labels[l.key]) fail(`连变 ${l.ja}: no window for it`);
        if (same.length > 1 && !(l.cls === "1" && l.add.startsWith("れ"))) fail(`连变 ${l.ja}: ${same.join(" and ")} both make it`);
        if ([...l.ja].length > 15) fail(`连变 ${l.ja}: too long for the kites`);
        if (/[＿()]/.test(l.zh)) fail(`连变 ${l.ja}: ${l.zh}`);
      }
  }
}
// 一指成词: written out by hand, with the way each step goes.
const FOLDED: Record<string, string> = {
  "f-nakatta": "行く:行かない 行かなかった:tap tap|買う:買わない 買わなかった:tap tap|食べる:食べない 食べなかった:cut tap|帰る:帰らない 帰らなかった:tap tap",
  "f-takatta": "話す:話したい 話したかった:left tap|見る:見たい 見たかった:cut tap",
  "f-nakunarimashita": "飲む:飲まない 飲まなくなりました:tap up|食べる:食べない 食べなくなりました:cut up",
  "f-takunarimashita": "帰る:帰りたい 帰りたくなりました:left up|寝る:寝たい 寝たくなりました:cut up",
  "f-toomoimasu": "行く:行こう 行こうと思います:down left|作る:作ろう 作ろうと思います:down left|食べる:食べよう 食べようと思います:cut left",
  "f-toomotta": "書く:書こう 書こうと思った:down tap|買う:買おう 買おうと思った:down tap|帰る:帰ろう 帰ろうと思った:down tap|変える:変えよう 変えようと思った:cut tap|休む:休もう 休もうと思った:down tap",
  "f-bayokatta": "書く:書けば 書けばよかった:right tap|食べる:食べれば 食べればよかった:right tap",
  "f-teimasen": "書く:書いている 書いていません:right cut|話す:話している 話していません:left cut|飲む:飲んでいる 飲んでいません:up cut|待つ:待っている 待っていません:tap cut|食べる:食べている 食べていません:cut cut|泳ぐ:泳いでいる 泳いでいません:right cut",
  "f-temitai": "行く:行ってみる 行ってみたい:tap cut|飲む:飲んでみる 飲んでみたい:up cut|着る:着てみる 着てみたい:cut cut|切る:切ってみる 切ってみたい:tap cut",
  "f-temiyou": "飲む:飲んでみる 飲んでみよう:up cut|書く:書いてみる 書いてみよう:right cut|話す:話してみる 話してみよう:left cut|食べる:食べてみる 食べてみよう:cut cut",
  "f-teokou": "買う:買っておく 買っておこう:tap down|読む:読んでおく 読んでおこう:up down|直す:直しておく 直しておこう:left down|調べる:調べておく 調べておこう:cut down",
  "f-temoraitai": "手伝う:手伝ってもらう 手伝ってもらいたい:tap left|書く:書いてもらう 書いてもらいたい:right left|運ぶ:運んでもらう 運んでもらいたい:up left|教える:教えてもらう 教えてもらいたい:cut left",
  "f-teshimatta": "忘れる:忘れてしまう 忘れてしまった:cut tap|飲む:飲んでしまう 飲んでしまった:up tap|話す:話してしまう 話してしまった:left tap",
  "f-sugita": "飲む:飲みすぎる 飲みすぎた:left cut|食べる:食べすぎる 食べすぎた:cut cut",
  "f-tasou": "行く:行きたい 行きたそう:left cut|食べる:食べたい 食べたそう:cut cut",
  "f-nakerebayokatta": "買う:買わない 買わなければ 買わなければよかった:tap right tap|見る:見ない 見なければ 見なければよかった:cut right tap",
  "f-takunakatta": "行く:行きたい 行きたくない 行きたくなかった:left up tap|起きる:起きたい 起きたくない 起きたくなかった:cut up tap",
  "f-takunakereba": "飲む:飲みたい 飲みたくない 飲みたくなければ:left up right",
  "f-nakerebanarimasen": "行く:行かない 行かなければ 行かなければなりません:tap right left|覚える:覚えない 覚えなければ 覚えなければなりません:cut right left",
  "f-enakatta": "行く:行ける 行けない 行けなかった:right cut tap|食べる:食べられる 食べられない 食べられなかった:cut cut tap",
  "f-teinakatta": "聞く:聞いている 聞いていない 聞いていなかった:right cut tap|寝る:寝ている 寝ていない 寝ていなかった:cut cut tap",
};
for (const w of FOLDS) {
  for (const t of (FOLDED[w.id] ?? fail(`一指成词 ${w.id}: not written out by hand`) ?? "").split("|").filter(Boolean)) {
    const [id, want, ways] = t.split(":"), ls = grow(VERB.get(id)!, w);
    is(ls.map((l) => l.ja).join(" "), want, `一指成词 ${w.id} ${id}`);
    is(ls.map(flickOf).join(" "), ways, `一指成词 ${w.id} ${id}, which way`);
  }
  for (const v of verbsOf(w)) {
    if (!v) fail(`一指成词 ${w.id}: a verb that isn't there`);
    else
      for (const l of grow(v, w)) {
        const f = foldsOf(l), all = FLICKS.flatMap((k) => f[k] ?? []);
        grown++;
        if (all.length < 4 || all.filter((x) => x.ja === l.ja).length !== 1 || new Set(all.map((x) => x.ja)).size !== all.length) fail(`一指成词 ${l.ja}: ${all.map((x) => x.ja).join(" ")}`);
        if (/[＿()]/.test(l.zh)) fail(`一指成词 ${l.ja}: ${l.zh}`);
      }
  }
}
// The same ending has to go different ways, or one learns the way and not the verb.
for (const w of FOLDS) {
  const first = new Set(verbsOf(w).map((v) => flickOf(grow(v, w)[0])));
  if (first.size < 2 && w.id !== "f-bayokatta") fail(`一指成词 ${w.id}: always ${[...first].join()}`);
}
// 剪线: cut where it says, what stays is the word as it was before, but for its last kana.
for (const w of WAYS)
  for (const v of verbsOf(w))
    grow(v, w).forEach((l, i, all) => {
      const was = [...(i ? all[i - 1].ja : v.id)], is = [...l.ja], [lo, hi] = cutsOf(l);
      if (lo < 1 || hi < lo || hi >= is.length || is.slice(0, lo).join("") !== was.slice(0, lo).join("") || was.length !== lo + (l.join ? 0 : 1)) fail(`剪线 ${l.ja}: ${lo}-${hi}, before ${was.join("")}`);
      // From any longer word it is the same place.
      for (const m of all.slice(i + 1)) if ([...m.ja].slice(0, hi).join("") !== is.slice(0, hi).join("")) fail(`剪线 ${m.ja}, back to ${was.join("")}: not at ${hi}`);
      const ends = endsOf(l, v);
      if (ends && (ends.length !== 3 || new Set(ends).size !== 3 || !ends.includes(was.at(-1)!))) fail(`剪线 ${was.join("")}: ends ${ends.join(" ")}`);
    });
for (let i = 0; i < 40; i++) for (const of of [3, 4]) {
  const c = cutsBack(of);
  if (c.length !== 2 || c[0] <= c[1] || c[0] >= of || c[1] < 0) fail(`剪线: back to ${c.join(" ")} of ${of}`);
}
const lasts = WAYS.map((w) => { const l = grow(verbsOf(w)[0], w).at(-1)!; return l.cls + l.key; });
if (Math.max(...lasts.map((k) => lasts.filter((x) => x === k).length)) > WAYS.length / 3) fail(`连变: the last windows are ${lasts.join(" ")}`);
if (!WAYS.some((w) => verbsOf(w).some((v) => grow(v, w).some((l) => l.cls === "i" && l.key === "ped")))) fail("连变: −い is never right");
// What a browser keeps by itself: two ways were climbed before.
const kept: Record<string, string> = { "nihongo-speak:senba-grown": JSON.stringify({ last: WAYS.slice(0, 2).map((w) => w.id) }) };
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v) }, configurable: true });
let known = emptyVerbs();
for (let i = 0; i < 40; i++) {
  // The first card of all: nothing that only looks as if it dropped its る.
  const c = sitting(known).find((x) => x.k === "play");
  if (c?.k !== "play" || ["る", "う"].includes(c.ask.v.fam)) fail(`the first card is ${c?.k === "play" ? c.ask.v.id : "none"}`);
}
for (const f of ["nai", "te", "masu", "ba"] as const) known = { ...known, c: { ...known.c, ...Object.fromEntries(VERB_LIST.map((v) => [cellKey(f, v.fam), playedCell(undefined, true, 1500, 1)])) } };
const all = { ...known, c: Object.fromEntries((Object.keys(FORMS) as (keyof typeof FORMS)[]).flatMap((f) => VERB_LIST.map((v) => [cellKey(f, v.fam), { ...playedCell(undefined, true, 1500, 1), ok: 9 }]))), v: Object.fromEntries(VERB_LIST.map((v) => [v.id, { days: 1, last: "", due: "", n: 1, miss: 0, story: true, at: 1 }])) };
for (let i = 0; i < 60; i++) {
  const c = chainDeck(known), open = openForms(known);
  if (!c || c.links.length < 3) fail("登天: nothing to grow");
  else if (c.links.some((l) => l.cell && !open.includes(l.cell.form))) fail(`登天, not open yet: ${c.links.map((l) => l.ja).join(" ")}`);
  // 一气呵成: words of three windows or four, no verb twice, nothing that isn't open yet; three of them once all is known.
  for (const p of [known, all]) {
    const b = breathDeck(p), may = openForms(p);
    if (b.length < (p === all ? 3 : 2) || new Set(b.map((x) => x.v.id)).size !== b.length || b.some((x) => x.links.length < 3 || x.links.length > 4)) fail(`一气呵成: ${b.map((x) => x.links.at(-1)!.ja).join(" ")}`);
    if (b.some((x) => x.links.some((l) => l.cell && !may.includes(l.cell.form)))) fail("一气呵成, not open yet");
  }
  // 一指成词: as many as are open, no verb and no two moves twice.
  for (const p of [known, all]) {
    const b = foldDeck(p), may = openForms(p);
    if (b.length < (p === all ? 3 : 2) || new Set(b.map((x) => x.v.id)).size !== b.length || new Set(b.map((x) => x.links.map(flickOf).join())).size !== b.length) fail(`一指成词: ${b.map((x) => x.links.at(-1)!.ja).join(" ")}`);
    if (b.some((x) => x.links.some((l) => l.cell && !may.includes(l.cell.form)))) fail("一指成词, not open yet");
    if (i % 2) writeFolded({ n: i, last: [...readFolded().last.filter((w) => !b.some((x) => x.way === w)), ...b.map((x) => x.way)] });
  }
  // 画龙 before 〜て was ever right: it isn't asked for there.
  { const few = { ...emptyVerbs(), c: Object.fromEntries(VERB_LIST.map((v) => [cellKey("nai", v.fam), playedCell(undefined, true, 1500, 1)])) }, q = volleyDeck(few, "te"); if (!q.length || q.some((x) => x.form !== "nai")) fail(`画龙, never right yet: ${[...new Set(q.map((x) => x.form))].join(" ")}`); }
  if (volleyDeck(all, "tai").some((x) => x.form === "tai" && ["遅れる", "悩む"].includes(x.v.id))) fail("画龙: 遅れたい");
  // 画龙: that ending and two more, and never the same window twice running.
  const d = volleyDeck(known, "te");
  if (d.length < 30 || new Set(d.map((x) => x.form)).size !== 3) fail(`画龙: ${d.length} of ${[...new Set(d.map((x) => x.form))].join(" ")}`);
  const twice = d.filter((x, n) => n && (x.v === d[n - 1].v || quickKey(x) === quickKey(d[n - 1]))).length;
  if (twice > 1) fail(`画龙: the same twice running, ${twice} times`);
}

// What the whole ending means, by hand; and in the sentences: where the word itself is denied, nothing of it comes about.
const SAYS: Record<string, Omen> = {
  "て いいます": "te", "ています 。": "keep", "ても いいですか": "may", "ても 大丈夫ですよ。": "may", "ても 、楽しいですよ。": "te", "ていません 。": "mada", "ていませんでした 」": "mada", "て いませんでした。": "mada", "てしまいました 。": "oops", "て しまいました。痛い！": "oops", "て ください": "please", "で ください。": "please", "でいます 。": "keep", "ていました 。": "keep",
  "た 。": "ta", "た ことがあります": "ta", "たら 、終わりです。": "ba", "だら 、雨が止みました。": "te", "たら 、…": "te", "ました 。": "ta", "ませんでした 。": "never", "なかった 。": "never", "ない 。": "nai", "ません 。": "nai", "ない と決めました。": "nai", "ないで ください": "nai", "なければ なりません": "must", "なければ よかった。": "ba", "ないと 、ホテルがなくなります。": "ba", "ないと いけません。": "must", "なければ 、入れません。": "ba",
  "なくても いいです": "spare", "たい です": "tai", "たく なりました。": "tai", "たくない です。": "loath", "れたくない です。": "loath", "れたい です。": "tai", "ます 。": "masu", "えます 。": "pot", "えません 。": "unable", "えません でした。": "unable", "えない 気がします。": "unable", "すぎました 。": "much", "ながら 、…": "ren", "に 行きます": "te", "なさい 」と母。": "imp",
  "る つもりです": "dic", "う 。": "vol", "う としたら、駅に着きました。": "vol", "ば 、大丈夫です。": "ba", "れました 。": "pass", "せました 。": "caus", "ろ ！": "imp",
};
for (const [k, o] of Object.entries(SAYS)) is(omenOf(k.split(" ")[0], k.split(" ")[1]), o, `言灵 ${k}`);
const seen: Partial<Record<Omen, number>> = {};
for (const a of VERB_LIST.flatMap((v) => [...v.story.map((_, i) => lineAsk(v, i)), ...v.frames.map((f) => frameAsk(v, f.id))])) {
  const o = omenOf(a.tail, a.after);
  seen[o] = (seen[o] ?? 0) + 1;
  if (/^(て|で)?い?(えま|ま|えな|な|たくな|れたくな)(せん|い$|かった|い)/.test(a.tail) && !/^(ないと|なさい)/.test(a.tail) && !DENIED.includes(o)) fail(`言灵: ${a.tail}${plain(a.after)} is ${o}`);
}
for (const o of OMENS) if (!seen[o]) fail(`言灵: nothing ever means ${o}`);
if (process.argv[2] === "omens") console.log(Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join("  "));

// What is said on the stage of an island: with the word in it just as it is said, every kanji to be read, and no longer than two lines.
let staged = 0;
for (const v of VERB_LIST) for (const f of FORM_IDS) {
  const q = onStage(v, f);
  if (!q) continue;
  const full = fullSrc(q), word = plain(shape(v, plainTail(f)).src).replace(f === "pass" ? /る$/ : "", "");
  staged++;
  if (q.form !== f || (formOf(q.tail) !== f)) fail(`stage, ${v.id} ${f}: ends in ${q.tail}`);
  if (!plain(full).includes(word)) fail(`stage, ${v.id} ${f}: no ${word} in ${plain(full)}`);
  if (kanji(full)) fail(`stage, ${v.id} ${f}: a kanji without a reading: ${full}`);
  if (/[+=*]|undefined/.test(full + q.zh) || !q.zh) fail(`stage, ${v.id} ${f}: ${q.zh}`);
  if (plain(full).length > 21) fail(`stage, ${v.id} ${f}: too long: ${plain(full)}`);
  if (process.argv[2] === "stage") console.log(`${f}\t${plain(full)}\t${q.zh}`);
}
if (staged < 1000) fail(`stage: only ${staged} sentences`);

// 庭: what was right on a day is a bud that day and open the next; nothing is lost where two phones meet, and nobody finds the water empty.
{
  const [a, b] = VERB_LIST, d = ["2026-12-20", "2026-12-21", "2026-12-26"], ages = (p: VerbsProgress, day: string) => bloomsOf(p, day).map((q) => `${q.id} ${q.form} ${q.age}`).sort().join();
  const p1 = plant(plant(emptyVerbs(), a.id, "te", d[0]), a.id, "nai", d[0]), p2 = plant(emptyVerbs(), a.id, "te", d[1]), both = mergeVerbs(p1, plant(p2, b.id, "ta", d[1]));
  is(ages(p1, d[0]), [`${a.id} nai 0`, `${a.id} te 0`].join(), "庭, the evening it was said");
  is(ages(p1, d[2]), [`${a.id} nai 1`, `${a.id} te 1`].join(), "庭, after a week away");
  is(ages(both, d[1]), [`${a.id} nai 1`, `${a.id} te 0`, `${a.id} te 1`, `${b.id} ta 0`].sort().join(), "庭, two phones");
  is(String(Object.keys(["01", "02", "03", "04", "05", "06"].reduce((p, n) => plant(p, a.id, "te", `2026-12-${n}`), emptyVerbs()).said!).length), "4", "庭, days kept");
  is(String(plant(both, a.id, "te", d[1]) === both), "true", "庭, nothing new");
  const full = VERB_LIST.reduce((p, v) => FORM_IDS.reduce((q, f) => plant(q, v.id, f, d[1]), p), emptyVerbs()), much = bloomsOf(full, d[2]);
  if (much.length !== 22 || new Set(much.map((q) => q.id)).size !== 22) fail(`庭: ${much.length} flowers of ${new Set(much.map((q) => q.id)).size} verbs`);
  is(String(bloomsOf(emptyVerbs(), d[0]).length), "0", "庭, nobody yet");
}

const count = (f: (v: (typeof VERB_LIST)[number]) => string) => Object.entries(VERB_LIST.reduce<Record<string, number>>((o, v) => ({ ...o, [f(v)]: (o[f(v)] ?? 0) + 1 }), {})).map(([k, n]) => `${k}${n}`).join(" ");
console.log(`${VERB_LIST.length} verbs (${count((v) => v.fam)}), ${VERB_LIST.reduce((n, v) => n + v.story.length + v.frames.length, 0)} sentences, ${Object.keys(FORMS).length} forms, ${grown} steps of 连变: ${bad ? `${bad} problems` : "all good"}`);
process.exit(bad ? 1 : 0);
