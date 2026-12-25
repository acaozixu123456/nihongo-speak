// Checks 动词琴's verbs and the way they are changed: npx tsx scripts/test-verbs.ts [all]
// "all" also prints every sentence it can ask, to be read through.
import { VERBS } from "../content/verbs";
import { plain, rich } from "../lib/kintsugi-model";
import {
  FORMS, KEYS, OTHERS, VERB, VERB_LIST, accepted, cellKey, formOf, frameAsk, fullSrc, hearings, hungBlind, isOther, lineAsk, parseVerbs, play, playedCell, playedVerb, mergeVerbs, emptyVerbs,
  rightKey, rightShapes, shape, whyWrong,
} from "../lib/verbs-model";
import { climbDeck } from "../lib/client/verbs";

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

// 登天: one verb, three endings, each in another window; whoever hasn't had enough endings right yet isn't sent up.
is(climbDeck(emptyVerbs()).length, 0, "nothing said right yet");
let known = emptyVerbs();
for (const f of ["nai", "te", "masu", "ba"] as const) known = { ...known, c: { ...known.c, ...Object.fromEntries(VERB_LIST.map((v) => [cellKey(f, v.fam), playedCell(undefined, true, 1500, 1)])) } };
for (let i = 0; i < 60; i++) {
  const d = climbDeck(known), keys = d.map((x) => rightKey(x.v, x.form));
  if (d.length !== 3 || new Set(keys).size !== 3 || new Set(d.map((x) => x.v.id)).size !== 1 || d[0].v.cls !== "5") fail(`登天: ${d.map((x) => `${x.v.id} ${x.form}`).join(", ")}`);
  if (d.filter((x) => ["nai", "te", "masu", "ba"].includes(x.form)).length < 2) fail(`登天, too much that is new: ${d.map((x) => x.form).join(", ")}`);
}

const count = (f: (v: (typeof VERB_LIST)[number]) => string) => Object.entries(VERB_LIST.reduce<Record<string, number>>((o, v) => ({ ...o, [f(v)]: (o[f(v)] ?? 0) + 1 }), {})).map(([k, n]) => `${k}${n}`).join(" ");
console.log(`${VERB_LIST.length} verbs (${count((v) => v.fam)}), ${VERB_LIST.reduce((n, v) => n + v.story.length + v.frames.length, 0)} sentences, ${Object.keys(FORMS).length} forms: ${bad ? `${bad} problems` : "all good"}`);
process.exit(bad ? 1 : 0);
