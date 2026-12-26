"use client";

import { Fragment, useEffect, useRef } from "react";
import { rich, type Src } from "@/lib/kintsugi-model";
import { BLACK, KEYS, WHITE, askedTail, columnOf, formOf, lastOf, rightKey, shape, stemOf, tailLabel, turned, whyWrong, type Ask, type FormId, type Key, type Shape, type Turned, type Verb } from "@/lib/verbs-model";
import { isFast, plainTail } from "@/lib/client/verbs";
import type { Climate } from "@/lib/world/gunto";
import { seedOf, washi } from "@/lib/world/washi";
import { Bits } from "@/components/kintsugi/Ja";
import { Cross } from "@/components/kintsugi/Signs";

// Small parts the pages of 言灵千羽 share.
// at, cuts: where lines begin, counted from the first of these, when they are to stay as they are.
export const Tiles = ({ src, at = 0, cuts }: { src: Src; at?: number; cuts?: number[] | null }) => (
  <>{rich(src).map((t, i) => <Fragment key={i}>{cuts?.includes(at + i) && <br />}<span className="kg-t"><Bits tile={t} /></span></Fragment>)}</>
);
// An island as it is on the sea, small: what grows on it, how high, and whether it is dry. Not met yet: a bare rock.
const LEAF: Record<Climate, string> = { haru: "#f7a8c0", natsu: "#3f9a5c", aki: "#ee6230", fuyu: "#e9f2fd", kin: "#f3bf38", fuji: "#a98be8" };
const TURF: Record<Climate, string> = { haru: "#a6c882", natsu: "#6aa864", aki: "#d79e52", fuyu: "#f4f8ff", kin: "#dcc362", fuji: "#9c92c8" };
export function IsleSign({ climate: c, days, dry, met }: { climate: Climate; days: number; dry: boolean; met: boolean }) {
  const h = 13 + Math.min(4, days) * 5, y = 44 - h, r = 6 + Math.min(4, days) * 2;
  return (
    <svg className="fw-isle" viewBox="0 0 64 64" width="64" height="64" aria-hidden>
      <path d="M2 53h60" stroke="#b9a6d8" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      {met ? <path d="M7 46l6 9h38l6-9z" fill="#e6d6be" /> : <path d="M15 48l5 7h24l5-7z" fill="#ddd2c0" />}
      {met && <path d="M5 46q12-6 27-6t27 6z" fill={TURF[c]} />}
      {met && <path d={`M32 44V${y + 3}M32 ${y + r}l-${r * 0.7} -${r * 0.6}M32 ${y + r * 0.8}l${r * 0.7} -${r * 0.6}`} stroke={dry ? "#8b7466" : "#6b4a42"} strokeWidth={2.4} strokeLinecap="round" fill="none" />}
      {met && !dry && (c === "fuyu" ? <g strokeLinejoin="round"><path d={`M32 ${y + 1}l${r * 1.25} ${h * 0.8}h-${r * 2.5}z`} fill="#2f626c" stroke="#2f626c" strokeWidth="1.5" /><path d={`M32 ${y - 5}l${r} ${h * 0.68}h-${r * 2}z`} fill="#45858f" stroke="#45858f" strokeWidth="1.5" /><path d={`M32 ${y - 5}l${r * 0.46} ${h * 0.31}h-${r * 0.92}z`} fill="#c4dcee" stroke="#c4dcee" strokeWidth="1.5" /></g> : <g fill={LEAF[c]}><circle cx={32 - r * 0.7} cy={y + r * 0.35} r={r * 0.75} /><circle cx={32 + r * 0.7} cy={y + r * 0.35} r={r * 0.75} /><circle cx="32" cy={y - r * 0.15} r={r * 0.85} /></g>)}
      {dry && <path d="M50 8c2.600 5 6.400 8 6.400 12.300a6.400 6.400 0 0 1-12.800 0C43.600 16 47.400 13 50 8z" fill="#3b8fe8" />}
    </svg>
  );
}
// A drop of water: this is about to be forgotten.
export const Drop = () => <svg className="fw-drop" viewBox="0 0 20 24" width="13" height="16" aria-hidden><path d="M10 1C13 6.500 18 10.500 18 15.500a8 8 0 0 1-16 0C2 10.500 7 6.500 10 1z" fill="#3b8fe8" /><path d="M6 16a4 4 0 0 0 3 4" fill="none" stroke="#d8efff" strokeWidth="1.8" strokeLinecap="round" /></svg>;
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

// As much of it as stays, and an empty box for the rest: 飲[〜て].
export function Blank({ s, label }: { s: Shape; label: string }) {
  const n = s.src.startsWith("来") ? s.src.indexOf("}") + 1 || 1 : s.src.length - s.tail.length - s.hit.length;
  return <span className="fw-form"><Tiles src={s.src.slice(0, n)} /><i className="fw-blank">{label}</i></span>;
}

// All of it but the one kana that matters: 泳□で. Where る goes and the ending comes, that is what is shown: 食べ[る]□.
export function Gap({ s }: { s: Shape }) {
  const kuru = s.src.startsWith("来"), n = s.src.length - s.tail.length - s.hit.length;
  if (kuru) return <><Tiles src="来" /><i className="fw-gap" /><span>{s.tail}</span></>;
  // Of an 一段 verb the る falls out of the box, over and over, and the box is as wide as what comes in its place.
  return <><Tiles src={s.src.slice(0, n)} /><i className="fw-gap" style={{ "--g": s.hit ? 1 : s.tail.length } as React.CSSProperties}>{!s.hit && s.tail !== "る" && <s className="fw-off">る</s>}</i><span>{s.hit ? s.tail : ""}</span></>;
}

// Where its ending begins, with the kana that changes: 飲|める, 食べ|ながら, 来{き}|ます.
export const endsAt = (s: Shape) => s.src.length - s.tail.length - (s.src.startsWith("来") ? 0 : s.hit.length);
export const Ending = ({ s }: { s: Shape }) => <><Tiles src={s.src.slice(0, endsAt(s))} /><u><Tiles src={s.src.slice(endsAt(s))} /></u></>;

// The verb with the one kana that has to change in a box. 遊[ぶ]た while it is asked; 遊[び✕]た when that was put in; 遊[ん]だ,
// waiting for its window, when it is shown; and the same once it is right, or is being judged. known, given: whether the
// verb and its ending are told; a verb that has to be found stands there in Chinese. fresh: it is told only now. set: it
// is over, and the box dissolves into the word.
export function Word({ v, tail, s, look = "ask", known = true, given = true, late, fresh, set, ghost, box }: {
  v: Verb;
  tail: string;
  s?: Shape; // what was made, or is to be
  look?: "ask" | "bad" | "wait" | "good" | "ink";
  known?: boolean;
  given?: boolean;
  late?: boolean; // its kana is still on the way
  fresh?: boolean;
  set?: boolean;
  ghost?: boolean; // for a moment the verb itself is there
  box?: React.Ref<HTMLSpanElement>;
}) {
  const ask = look === "ask" || !s;
  const kuru = v.cls === "k";
  return (
    <span className={`fw-verb ${look}${fresh ? " fresh" : ""}${set ? " set" : ""}${ghost ? " ghost" : ""}`}>
      {ghost && <span className="fw-ghost" aria-hidden><Tiles src={v.src} /></span>}
      {ask && !known ? <span className="fw-hid" lang="zh-Hans">{v.zh.replace(/\(.*?\)/, "")}</span> : !kuru && <Tiles src={stemOf(v)} />}
      <span className={`fw-box${late ? " late" : ""}${!ask && !s.hit ? " cut" : ""}`} ref={box}>
        {ask ? (known ? <Tiles src={lastOf(v)} /> : "？") : s.hit ? (kuru ? <Tiles src={`来{${s.hit}}`} /> : s.hit) : <s><Tiles src={lastOf(v)} /></s>}
        {look === "bad" && <i><Cross /></i>}
      </span>
      {ask ? (given ? <span className="fw-tail">{askedTail(tail)}</span> : <span className="fw-open" lang="zh-Hans">词尾</span>) : <span className="fw-tail">{s.tail}</span>}
    </span>
  );
}

// What was said, and where it went wrong; and then that kana folds over into the right one. 待[ち]て, 待[っ]て.
const cut = (src: Src) => rich(src).flatMap((t) => t.bits.flatMap((b) => (b.r ? [`${b.t}{${b.r}}`] : [...b.t])));
export function Mend({ was, now, done }: { was: Src; now: Src; done: boolean }) {
  const a = cut(was), b = cut(now), n = Math.min(a.length, b.length);
  let i = 0, j = 0;
  while (i < n && a[i] === b[i]) i++;
  while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const bad = a.slice(i, a.length - j).join(""), good = b.slice(i, b.length - j).join("");
  return (
    <span className={`fw-mend${done ? " done" : ""}`}>
      {i > 0 && <Tiles src={a.slice(0, i).join("")} />}
      {done && (good ? <b><Tiles src={good} /></b> : <u />)}
      <s className={bad ? "" : "none"} aria-hidden={done}>{bad ? <Tiles src={bad} /> : "　"}<i><Cross /></i></s>
      {j > 0 && <Tiles src={a.slice(a.length - j).join("")} />}
    </span>
  );
}

// 可能 〜える, or just 〜ない.
export const Label = ({ text }: { text: string }) => {
  const [a, b] = text.split(" ");
  return b ? <><small lang="zh-Hans">{a}</small> <span lang="ja">{b}</span></> : <span lang={/〜/.test(a) ? "ja" : "zh-Hans"}>{a}</span>;
};
// v: as that verb takes it, 見る with 可能 〜られる. The two odd ones follow no rule, so there only what it is for is said.
const ICHIDAN: Partial<Record<FormId, string>> = { pot: "可能 〜られる", vol: "意向 〜よう", pass: "被动 〜られる", caus: "使役 〜させる" };
export const FormName = ({ f, v }: { f: FormId; v?: Verb }) => {
  const t = tailLabel(plainTail(f));
  return <Label text={!v || v.cls === "5" ? t : v.cls === "1" ? (ICHIDAN[f] ?? t) : t.split(" ")[0]} />;
};

// What should have happened to the end of the verb, large: む ぶ ぬ → ん で, or る struck out and た after it.
// whole: with what stands before it, where only the end goes: 食べ [る] ない.
export const Turn = ({ v, tail, was = null, whole }: { v: Verb; tail: string; was?: Key | null; whole?: boolean }) => <Turns t={turned(v, tail, was)} me={v.id.at(-1)!} says={whyWrong(v, tail, was)} stem={whole && v.cls === "1" ? stemOf(v) : ""} />;
// me: which of them it is this time.
export function Turns({ t, me, says, stem = "" }: { t: Turned; me: string; says: string; stem?: Src }) {
  return (
    <p className="fw-turn" lang="ja" role="note" aria-label={says.replace(/[「」『』]/g, "")}>
      {stem && <span className="stem"><Tiles src={stem} /></span>}
      {t.from.length > 0 && <span className={`from${t.to ? "" : " gone"}`}>{t.from.map((f, i) => <i key={i} className={t.from.length === 1 || f === me ? "me" : ""}><Tiles src={f} /></i>)}</span>}
      {t.from.length > 0 && t.to && <svg viewBox="0 0 26 14" width="26" height="14" aria-hidden><path d="M1 7h21M16 1.500l6.500 5.500-6.500 5.500" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      {t.to && <b><Tiles src={t.to} /></b>}
      {t.add && <span className="add">{t.add}</span>}
      {t.note && <small lang="zh-Hans">{t.note}</small>}
    </p>
  );
}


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

// What each window says for this verb: 飲む ま み む め も, and the gate, that its る goes.
export const labelsOf = (v: Verb | null): Record<Key, string> => {
  const c = v ? columnOf(v) : ["あ", "い", "う", "え", "お"];
  return { a: c[0], i: c[1], u: c[2], e: c[3], o: c[4], tsu: "っ", n: "ん", ii: "い", ped: "−る" };
};
// The towers, small and flat, for the pages: storey for storey as they stand in the world.
type Floor = { k: Key; cx: number; y: number; w: number };
const FLOOR = 26;
const FLOORS: Floor[] = [
  ...WHITE.map((k, i) => ({ k, cx: 128, y: 24 + i * FLOOR, w: 54 + i * 5 })),
  ...BLACK.map((k, i) => ({ k, cx: 44, y: 24 + (i + 1) * FLOOR, w: 46 + i * 4 })),
  { k: "ped", cx: 44, y: 24 + 4 * FLOOR, w: 58 },
];
export function MiniTowers({ lit, only, className = "" }: { lit: Partial<Record<Key, "good">>; only?: Key[]; className?: string }) {
  const l = labelsOf(null), fs = FLOORS.filter((f) => !only || only.includes(f.k));
  const x0 = Math.min(...fs.map((f) => f.cx - f.w / 2)) - 14, x1 = Math.max(...fs.map((f) => f.cx + f.w / 2)) + 14, y0 = Math.min(...fs.map((f) => f.y)) - 24, y1 = Math.max(...fs.map((f) => f.y)) + FLOOR + 5;
  return (
    <svg className={`fw-mini ${className}`} viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} width={x1 - x0} height={y1 - y0} aria-hidden>
      {[...fs].reverse().map(({ k, cx, y, w }, i, all) => {
        const top = !all.some((f) => f.cx === cx && f.y < y), foot = !all.some((f) => f.cx === cx && f.y > y), good = lit[k], h = w / 2, e = h + 9, r = top ? 13 : 7;
        return (
          <g key={k}>
            {top && <path className="gold" d={`M${cx - 1.2} ${y - r}L${cx} ${y - 23}L${cx + 1.2} ${y - r}Z`} />}
            {foot && <rect className="stone" x={cx - h - 4} y={y + FLOOR - 1} width={w + 8} height={5} rx={1} />}
            <rect className="wall" x={cx - h} y={y} width={w} height={FLOOR} />
            <rect className={`pane${good ? " good" : ""}`} x={cx - h + 6} y={y + 4} width={w - 12} height={FLOOR - 6} rx={1} />
            <path className="tile" d={`M${cx - e} ${y - 2}Q${cx - h * 0.8} ${y + 4} ${cx} ${y + 4}Q${cx + h * 0.8} ${y + 4} ${cx + e} ${y - 2}Q${cx + h * 0.7} ${y - 1} ${cx + (top ? 5 : h * 0.8)} ${y - r}L${cx - (top ? 5 : h * 0.8)} ${y - r}Q${cx - h * 0.7} ${y - 1} ${cx - e} ${y - 2}Z`} />
            <text className={good ? "good" : ""} x={cx} y={y + 20} textAnchor="middle" lang="ja">{k === "ped" ? "る" : l[k]}</text>
            {k === "ped" && <path className={good ? "cut good" : "cut"} d={`M${cx - 10} ${y + 16}L${cx + 10} ${y + 12}`} />}
          </g>
        );
      })}
    </svg>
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

export const Mic = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
  </svg>
);
