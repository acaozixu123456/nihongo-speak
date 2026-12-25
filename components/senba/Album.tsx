"use client";

import { useEffect } from "react";
import { FORMS, FORM_IDS, VERB_LIST, cellKey, cellLevel, formOf, frameAsk, lineAsk, play as playKey, rightKey, speedOf, type FormId, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { climateOf } from "@/lib/verbs-isles";
import { dueVerbs, isFast, plainTail, pool, sayAsk, sayText, started } from "@/lib/client/verbs";
import { unlock } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import { seedOf } from "@/lib/world/washi";
import { FormName, IsleSign, MiniTowers, RuleRows, Tiles, keysOf, secs } from "./bits";

const Back = ({ onBack }: { onBack: () => void }) => <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>;

// Which verbs show an ending best: one of each kind of 五段 for て and た, else one 五段, one 一段 and the two odd ones.
const pick = (ids: string[]) => ids.map((id) => VERB_LIST.find((v) => v.id === id)!).filter(Boolean);
export const samples = (f: FormId): Verb[] =>
  f === "te" || f === "ta" ? pick(["買う", "待つ", "帰る", "飲む", "遊ぶ", "書く", "泳ぐ", "話す", "行く", "食べる", "する", "来る"]) : pick(["飲む", "書く", "帰る", "食べる", "する", "来る"]);

// The list of all islands, each as it is on the sea.
export default function Album({ p, tab, onTab, onBack, onVerb, onForm }: { p: VerbsProgress; tab: "verbs" | "forms"; onTab: (t: "verbs" | "forms") => void; onBack: () => void; onVerb: (v: Verb) => void; onForm: (f: FormId) => void }) {
  const dry = new Set(dueVerbs(p).map((v) => v.id));
  return (
    <div className="fw-page">
      <header className="fw-top">
        <Back onBack={onBack} />
        <div className="fw-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "verbs"} onClick={() => onTab("verbs")}>单词 {pool(p).length}/{VERB_LIST.length}</button>
          <button role="tab" aria-selected={tab === "forms"} onClick={() => onTab("forms")}>变形</button>
        </div>
      </header>
      {tab === "verbs" ? (
        <div className="fw-album">
          {[...VERB_LIST].sort((a, b) => Number(started(p, b)) - Number(started(p, a))).map((v) => {
            const s = p.v[v.id];
            const has = started(p, v);
            return (
              <button key={v.id} className={has ? `d${Math.min(4, s?.days ?? 0)}` : "not"} onClick={() => onVerb(v)}>
                <IsleSign climate={climateOf(v)} days={s?.days ?? 0} dry={dry.has(v.id)} met={has} />
                <span lang="ja">{v.id}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="fw-forms">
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

export function FormPage({ form, p, onBack, onStart }: { form: FormId; p: VerbsProgress; onBack: () => void; onStart: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form), ms: p.c[cellKey(form, v.fam)]?.ok ? p.c[cellKey(form, v.fam)].ms || null : null }));
  return (
    <div className="fw-page">
      <header className="fw-top"><Back onBack={onBack} /><h1><FormName f={form} /></h1></header>
      <MiniTowers lit={keysOf(rows)} />
      <RuleRows rows={rows} onHear={(s) => { unlock(); void sayText(s); }} />
      <div className="fw-stick"><button className="fw-go" onClick={onStart}>练这个</button></div>
    </div>
  );
}
