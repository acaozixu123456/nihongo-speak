import { rich, type Src } from "@/lib/kintsugi-model";
import { KEYS, formOf, rightKey, shape, tailLabel, type Ask, type FormId, type Key, type Shape, type Verb } from "@/lib/verbs-model";
import { isFast, plainTail } from "@/lib/client/verbs";
import { pictureOf } from "@/lib/matsuri/pictures";
import { Bits } from "@/components/kintsugi/Ja";

// Small parts the pages of 花火 share.
export const Tiles = ({ src }: { src: Src }) => (
  <>{rich(src).map((t, i) => <span key={i} className="kg-t"><Bits tile={t} /></span>)}</>
);
export const secs = (ms: number) => (ms / 1000).toFixed(1);

// What came out, with the kana the key gave standing out: 飲 ま ない.
export function Form({ s, tone }: { s: Shape; tone: "ok" | "bad" | "ink" }) {
  // 来る keeps its kanji whatever the key, so all of it is marked.
  const whole = !s.hit || s.src.startsWith("来");
  const cut = whole ? 0 : s.src.length - s.tail.length - s.hit.length;
  return (
    <span className={`hn-form ${tone}`}>
      {whole ? <Tiles src={s.src} /> : <><Tiles src={s.src.slice(0, cut)} /><b>{s.hit}</b>{s.tail}</>}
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
    <div className="hn-rows">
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

// A verb's firework on paper: the same points it draws in the sky. lit: how many of them are burning.
export function Points({ id, lit, className }: { id: string; lit?: number; className?: string }) {
  const p = pictureOf(id);
  const d = (from: number, to: number) => p.slice(from, to).map(([x, y]) => `M${(x * 44).toFixed(1)} ${(-y * 44).toFixed(1)}h0`).join("");
  const n = lit === undefined ? p.length : Math.round(p.length * lit);
  return (
    <svg viewBox="-50 -50 100 100" className={className} fill="none" strokeLinecap="round" aria-hidden>
      {n < p.length && <path className="off" d={d(n, p.length)} />}
      {n > 0 && <path className="on" d={d(0, n)} />}
    </svg>
  );
}
