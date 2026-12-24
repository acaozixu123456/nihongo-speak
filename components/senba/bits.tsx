"use client";

import { useEffect, useRef } from "react";
import { rich, type Src } from "@/lib/kintsugi-model";
import { BLACK, KEYS, WHITE, askedTail, columnOf, formOf, lastOf, rightKey, shape, stemOf, tailLabel, type Ask, type FormId, type Key, type Shape, type Verb } from "@/lib/verbs-model";
import { isFast, plainTail } from "@/lib/client/verbs";
import { seedOf, washi } from "@/lib/world/washi";
import { Bits } from "@/components/kintsugi/Ja";
import { Cross } from "@/components/kintsugi/Signs";

// Small parts the pages of 言灵千羽 share.
export const Tiles = ({ src }: { src: Src }) => (
  <>{rich(src).map((t, i) => <span key={i} className="kg-t"><Bits tile={t} /></span>)}</>
);
export const secs = (ms: number) => (ms / 1000).toFixed(1);

// What came out, with the kana the key gave standing out: 飲 ま ない.
export function Form({ s, tone, late }: { s: Shape; tone: "ok" | "ink"; late?: boolean }) {
  // 来る keeps its kanji whatever the key, so all of it is marked.
  const whole = !s.hit || s.src.startsWith("来");
  const cut = whole ? 0 : s.src.length - s.tail.length - s.hit.length;
  return (
    <span className={`fw-form ${tone}${late ? " late" : ""}`}>
      {whole ? <Tiles src={s.src} /> : <><Tiles src={s.src.slice(0, cut)} /><b>{s.hit}</b>{s.tail}</>}
    </span>
  );
}

// The verb with the one kana that has to change in a box. 遊[ぶ]た while it is asked; 遊[び✕]た when that was put in; and
// 遊[ん]だ, waiting for its drum, when it is shown. known, given: whether the verb and its ending are told; a verb that
// has to be found stands there in Chinese.
export function Word({ v, tail, s, look = "ask", known = true, given = true, late, box }: {
  v: Verb;
  tail: string;
  s?: Shape; // what was made, or is to be
  look?: "ask" | "bad" | "wait";
  known?: boolean;
  given?: boolean;
  late?: boolean; // its kana is still on the way
  box?: React.Ref<HTMLSpanElement>;
}) {
  const ask = look === "ask" || !s;
  const kuru = v.cls === "k";
  return (
    <span className={`fw-verb ${look}`}>
      {ask && !known ? <span className="fw-hid" lang="zh-Hans">{v.zh.replace(/\(.*?\)/, "")}</span> : !kuru && <Tiles src={stemOf(v)} />}
      <span className={`fw-box${late ? " late" : ""}`} ref={box}>
        {ask ? (known ? <Tiles src={lastOf(v)} /> : "？") : s.hit ? (kuru ? <Tiles src={`来{${s.hit}}`} /> : s.hit) : <s><Tiles src={lastOf(v)} /></s>}
        {look === "bad" && <i><Cross /></i>}
      </span>
      {ask ? (given ? <span className="fw-tail">{askedTail(tail)}</span> : <span className="fw-open">？</span>) : <span className="fw-tail">{s.tail}</span>}
    </span>
  );
}

// 可能 〜える, or just 〜ない.
export const Label = ({ text }: { text: string }) => {
  const [a, b] = text.split(" ");
  return b ? <><small lang="zh-Hans">{a}</small> <span lang="ja">{b}</span></> : <span lang={/〜/.test(a) ? "ja" : "zh-Hans"}>{a}</span>;
};
export const FormName = ({ f }: { f: FormId }) => <Label text={tailLabel(plainTail(f))} />;

// The kana in 「」 is what to look at, in 『』 what goes.
export const Why = ({ text }: { text: string }) => (
  <>{text.split(/(「.+?」|『.+?』)/).map((t, i) => (t.startsWith("「") ? <b key={i} lang="ja">{t.slice(1, -1)}</b> : t.startsWith("『") ? <s key={i} lang="ja">{t.slice(1, -1)}</s> : <span key={i}>{t}</span>))}</>
);

export function RuleRows({ rows, onHear }: { rows: { v: Verb; tail: string; ms?: number | null }[]; onHear?: (s: string) => void }) {
  return (
    <div className="fw-rows">
      {rows.map(({ v, tail, ms }) => {
        const s = shape(v, tail);
        return (
          <button key={v.id} type="button" onClick={() => onHear?.(s.ja)} disabled={!onHear}>
            <span className="kg-ja from" lang="ja"><Tiles src={v.src} /></span>
            <i>→</i>
            <span className="kg-ja" lang="ja"><Form s={s} tone="ok" /></span>
            {ms !== undefined && <small className={ms && isFast(ms) ? "fast" : ""}>{ms ? `${secs(ms)} 秒` : ""}</small>}
          </button>
        );
      })}
    </div>
  );
}
// The keys an ending is on, leaving する and 来る out: they go their own way.
export const keysOf = (rows: { v: Ask["v"]; tail: string }[]): Partial<Record<Key, "good">> =>
  Object.fromEntries(KEYS.filter((k) => rows.some((r) => "51".includes(r.v.cls) && rightKey(r.v, formOf(r.tail)) === k)).map((k) => [k, "good" as const]));

// What each drum says for this verb: 飲む ま み む め も, and the long one that its る goes.
export const labelsOf = (v: Verb | null): Record<Key, string> => {
  const c = v ? columnOf(v) : ["あ", "い", "う", "え", "お"];
  return { a: c[0], i: c[1], u: c[2], e: c[3], o: c[4], tsu: "っ", n: "ん", ii: "い", ped: "−る" };
};
// The rack of drums, small and flat, for the pages.
const ROWS: Key[][] = [BLACK, WHITE, ["ped"]];
export function MiniRack({ lit }: { lit: Partial<Record<Key, "good">> }) {
  const l = labelsOf(null);
  return (
    <div className="fw-mini" aria-hidden>
      {ROWS.map((r, i) => <div key={i}>{r.map((k) => <span key={k} lang="ja" className={`k-${k}${lit[k] ? " good" : ""}`}>{k === "ped" ? <s>る</s> : l[k]}</span>)}</div>)}
    </div>
  );
}

// A sheet of patterned paper, one pattern to each verb: what its crane is folded from.
export function Washi({ id, size = 72, blank }: { id: string; size?: number; blank?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || blank) return;
    c.width = c.height = size * 2;
    washi(c.getContext("2d")!, size * 2, seedOf(id));
  }, [id, size, blank]);
  return <canvas ref={ref} className={`fw-washi${blank ? " blank" : ""}`} style={{ width: size, height: size }} aria-hidden />;
}
