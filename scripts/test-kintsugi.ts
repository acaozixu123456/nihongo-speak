// Checks 错题本's rules: what the phone may call right by itself, tiles in any fair order, days to gold,
// two phones' progress brought together. Run: npx tsx scripts/test-kintsugi.ts
import { readFileSync } from "node:fs";
import { builtRight, quick } from "../lib/client/kintsugi";
import { GOLD, addDay, levelOf, mergeProgress, emptyProgress, parseBook, produced, type MarkState, type Say } from "../lib/kintsugi-model";

let bad = 0;
const is = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

const wait: Say = { ja: "駅{えき}|[で]|友達{ともだち}を|待{ま}ちます。", zh: "在车站等朋友。", lure: ["に", "を"] };
is("exact", quick("駅で友達を待ちます", undefined, wait), true);
is("by its reading", quick("駅で友だちを待ちます。", "えきでともだちをまちます", wait), true);
is("wrong particle goes to the AI", quick("駅に友達を待ちます", "えきにともだちをまちます", wait), null);
is("other wording goes to the AI", quick("友達を駅で待っています", "ともだちをえきでまっています", wait), null);
is("half a sentence goes to the AI", quick("駅で待ちます", "えきでまちます", wait), null);
is("the prompt isn't part of the answer", quick("いいえ、まだです", undefined, { ja: "（もう食{た}べましたか。）いいえ、|[まだ]です。", zh: "" }), true);

is("tiles in order", builtRight(["駅", "で", "友達を", "待ちます"], wait), true);
is("tiles, object first", builtRight(["友達を", "駅", "で", "待ちます"], wait), true);
is("tiles, particle loose", builtRight(["駅", "友達を", "で", "待ちます"], wait), false);
is("tiles, verb not last", builtRight(["駅", "で", "待ちます", "友達を"], wait), false);
const cup: Say = { ja: "お茶{ちゃ}を|[二杯{にはい}]|ください。", zh: "请给我两杯茶。" };
is("tiles, counter before its thing", builtRight(["二杯", "お茶を", "ください"], cup), false);
is("tiles, whole phrase moves", builtRight(["母に", "昨日", "もらいました"], { ja: "昨日{きのう}|[母{はは}に]|もらいました。", zh: "" }), true);
is("tiles, wrong one", builtRight(["駅", "に", "友達を", "待ちます"], wait), false);

let s: MarkState | undefined;
let day = "2026-01-05";
const seen: number[] = [];
for (let k = 0; k < 4; k++) {
  s = produced(s, true, day, k);
  seen.push(levelOf(s));
  day = s.due;
}
is("three days to gold", seen, [1, 2, 3, 3]);
is("twice in a day is one day", levelOf(produced(produced(undefined, true, "2026-01-05", 1), true, "2026-01-05", 2)), 1);
is("a miss comes back tomorrow", produced(s, false, "2026-02-01", 9).due, addDay("2026-02-01", 1));
is("gold is three", GOLD, 3);

const a = { ...emptyProgress(), m: { x: { ...produced(undefined, true, "2026-01-05", 5) } }, rush: 3 };
const b = { ...emptyProgress(), m: { x: { ...produced(produced(undefined, true, "2026-01-05", 5), true, "2026-01-07", 8) }, y: produced(undefined, false, "2026-01-07", 7) }, rush: 9 };
const both = mergeProgress(a, b);
is("two phones: the later one counts", [levelOf(both.m.x), Object.keys(both.m).sort(), both.rush], [2, ["x", "y"], 9]);
is("either way round", mergeProgress(b, a).m, both.m);

const { errors } = parseBook("#t1 nide 2026-01-05\nS 駅{えき}|[に]|待{ま}ちます。\n");
is("a half-written block is refused", errors.length > 0, true);

if (process.argv[2]) {
  // The whole notebook, from a file kept outside the repository.
  const { items, errors } = parseBook(readFileSync(process.argv[2], "utf8"));
  is("notebook reads clean", errors, []);
  for (const i of items)
    for (const y of i.says) {
      const at = y.ja.replace(/（[^）]*）/g, "");
      const text = (t: string) => t.replace(/\{[^}]*\}/g, "").replace(/[[\]|]/g, "");
      if (quick(text(at), undefined, y) !== true) is(`${i.id} own answer`, false, true);
      for (const l of y.lure ?? []) if (quick(text(at.replace(/\[[^\]]*\]/, l)), undefined, y) === true) is(`${i.id} lure ${l} passed: ${text(at)}`, true, null);
      const tiles = at.split("|").map(text);
      if (!builtRight(tiles, y)) is(`${i.id} tiles`, false, true);
    }
  console.log(items.length, "mistakes checked");
}
console.log(bad ? `${bad} failed` : "all good");
process.exit(bad ? 1 : 0);
