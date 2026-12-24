"use client";

import { useEffect, useState } from "react";
import { FORMS, FORM_IDS, VERB_LIST, cellKey, cellLevel, formOf, frameAsk, lineAsk, play as playKey, rightKey, speedOf, type FormId, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { isFast, plainTail, pool, sayAsk, sayText, started } from "@/lib/client/verbs";
import { unlock } from "@/lib/client/player";
import type { Night } from "@/lib/matsuri/night";
import Keys, { labelsOf } from "./Keys";
import { Form, FormName, Points, RuleRows, Tiles, keysOf, secs } from "./bits";

const Back = ({ onBack }: { onBack: () => void }) => <button className="hn-back" aria-label="返回" onClick={onBack}>←</button>;

// Which verbs show an ending best: one of each kind of 五段 for て and た, else one 五段, one 一段 and the two odd ones.
const pick = (ids: string[]) => ids.map((id) => VERB_LIST.find((v) => v.id === id)!).filter(Boolean);
export const samples = (f: FormId): Verb[] =>
  f === "te" || f === "ta" ? pick(["買う", "待つ", "帰る", "飲む", "遊ぶ", "書く", "泳ぐ", "話す", "行く", "食べる", "する", "来る"]) : pick(["飲む", "書く", "帰る", "食べる", "する", "来る"]);

// 花火图鉴: every verb is a firework of its own. The ones learned are in colour, and more golden with each day they
// were remembered; the others wait as outlines.
export default function Album({ p, tab, onTab, onBack, onVerb, onForm }: { p: VerbsProgress; tab: "verbs" | "forms"; onTab: (t: "verbs" | "forms") => void; onBack: () => void; onVerb: (v: Verb) => void; onForm: (f: FormId) => void }) {
  return (
    <div className="hn-page">
      <header className="hn-top">
        <Back onBack={onBack} />
        <div className="hn-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "verbs"} onClick={() => onTab("verbs")}>单词 {pool(p).length}/{VERB_LIST.length}</button>
          <button role="tab" aria-selected={tab === "forms"} onClick={() => onTab("forms")}>变形</button>
        </div>
      </header>
      {tab === "verbs" ? (
        <div className="hn-album">
          {[...VERB_LIST].sort((a, b) => Number(started(p, b)) - Number(started(p, a))).map((v) => {
            const s = p.v[v.id];
            const has = started(p, v);
            return (
              <button key={v.id} className={has ? `d${Math.min(4, s?.days ?? 0)}` : "not"} onClick={() => onVerb(v)}>
                <Points id={v.id} />
                <span lang="ja">{v.id}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="hn-forms">
          {FORM_IDS.filter((f) => f !== "dic").map((f) => {
            const ms = speedOf(p, (x) => x === f);
            return (
              <button key={f} onClick={() => onForm(f)}>
                <b><FormName f={f} /></b>
                <span className="kg-ja" lang="ja"><Tiles src={FORMS[f].eg} /></span>
                <small className={ms && isFast(ms) ? "fast" : ""}>{ms ? `${secs(ms)} 秒` : "还没练"}</small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// One verb: its firework goes up over the page, its story and its forms below.
export function VerbPage({ verb: v, p, night, onBack, onStart }: { verb: Verb; p: VerbsProgress; night: Night | null; onBack: () => void; onStart: () => void }) {
  const has = new Set([...v.frames.map((f) => frameAsk(v, f.id).form), ...v.story.map((_, i) => lineAsk(v, i).form)]);
  const forms = FORM_IDS.filter((f) => f !== "dic" && has.has(f));
  const again = () => {
    unlock();
    night?.tap(0.5, 0.82, v.id);
    void sayText(v.src);
  };
  useEffect(() => {
    const t = setTimeout(() => night?.tap(0.5, 0.82, v.id), 250);
    return () => clearTimeout(t);
  }, [night, v]);
  return (
    <div className="hn-page half">
      <button className="hn-sky" aria-label={`放 ${v.id} 的花火`} onClick={again} />
      <Back onBack={onBack} />
      <div className="hn-sheet">
        <button className="hn-word" onClick={again}>
          <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
          <span className="hn-zh" lang="zh-Hans">{v.zh}</span>
        </button>
        <div className="hn-story">
          {v.story.map((l, i) => {
            const a = lineAsk(v, i);
            const s = playKey(v, l.tail, rightKey(v, formOf(l.tail)));
            return (
              <button key={i} onClick={() => { unlock(); void sayAsk(a); }}>
                <span className="kg-ja" lang="ja"><Tiles src={l.before} /><Form s={s} tone="ok" /><Tiles src={l.after} /></span>
                <span className="hn-zh" lang="zh-Hans">{l.zh}</span>
              </button>
            );
          })}
        </div>
        <div className="hn-grid">
          {forms.map((f) => {
            const s = playKey(v, plainTail(f), rightKey(v, f));
            return (
              <button key={f} className={cellLevel(p.c[cellKey(f, v.fam)]) === 3 ? "fast" : ""} onClick={() => { unlock(); void sayText(s.src); }}>
                <span className="kg-ja" lang="ja"><Tiles src={s.src} /></span>
                <small><FormName f={f} /></small>
              </button>
            );
          })}
        </div>
        <div className="hn-stick"><button className="hn-go" onClick={onStart}>放这个词的花火</button></div>
      </div>
    </div>
  );
}

export function FormPage({ form, p, onBack, onStart }: { form: FormId; p: VerbsProgress; onBack: () => void; onStart: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form), ms: p.c[cellKey(form, v.fam)]?.ok ? p.c[cellKey(form, v.fam)].ms || null : null }));
  const [labels] = useState(() => labelsOf(null));
  return (
    <div className="hn-page">
      <header className="hn-top"><Back onBack={onBack} /><h1><FormName f={form} /></h1></header>
      <div className="hn-keysmall"><Keys labels={labels} lit={keysOf(rows)} /></div>
      <RuleRows rows={rows} onHear={(s) => { unlock(); void sayText(s); }} />
      <div className="hn-stick"><button className="hn-go" onClick={onStart}>练这个</button></div>
    </div>
  );
}
