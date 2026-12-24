"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { jstToday } from "@/lib/kintsugi-model";
import {
  FORMS, FORM_IDS, KEYS, VERB_LIST, cellKey, cellLevel, formOf, frameAsk, lineAsk, play as playKey, rightKey, speedOf, tailLabel, whyWrong,
  type FormId, type Key, type Verb, type VerbsProgress,
} from "@/lib/verbs-model";
import {
  count, drilled, formSitting, isFast, metVerb, plainTail, pool, quickDeck, quickKey, sayAsk, sayText, sitting, started, useVerbs, verbSitting, warmDeck,
  type Card, type Play, type Quick, type Result, type Verbs as Shop,
} from "@/lib/client/verbs";
import { freeKey, partsOf, playPart, playWhole, thud, tuneFor, type Tune, type TuneNote } from "@/lib/client/verbs-tunes";
import { renewAudio } from "@/lib/client/audio";
import { buzz, confetti, sfx, verdict } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import { Cross } from "@/components/kintsugi/Signs";
import Piano, { labelsOf, type Lit } from "./Piano";
import Staff, { type Head } from "./Staff";
import Stage, { Bolt, RuleRows, Tiles, Why, keysOf, secs } from "./Stage";

type Tally = { heads: Head[]; parts: TuneNote[][]; tune: Tune; ms: number[]; verbs: Verb[] };
type View =
  | { v: "home" }
  | { v: "sit"; cards: Card[]; tune: Tune }
  | { v: "done"; tally: Tally }
  | { v: "rush" }
  | { v: "words" }
  | { v: "word"; verb: Verb }
  | { v: "form"; form: FormId };

// 动词琴: a verb is changed by playing it. Every practice here ends with the ending on its key, the word in a
// sentence, and a time; what comes at once turns the keys to gold.
export default function Verbs() {
  const shop = useVerbs();
  const { p, ready } = shop;
  const [view, setView] = useState<View>({ v: "home" });
  const [key, setKey] = useState<Key | null>(null);
  // Where the arrow leads: 错题本 when it was opened from there.
  const [from, setFrom] = useState("/speak");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("from") === "kintsugi") setFrom("/kintsugi");
  }, []);
  const deep = useRef(0);

  // The phone's back button steps back through the inner screens instead of leaving.
  const go = (v: View, keep = false) => {
    if (!keep) {
      deep.current++;
      history.pushState({ vb: deep.current }, "");
      trail.current.push(view);
    }
    stopAudio();
    setView(v);
    window.scrollTo(0, 0);
  };
  const trail = useRef<View[]>([]);
  const back = () => history.back();
  useEffect(() => {
    const pop = () => {
      stopAudio();
      setView(trail.current.pop() ?? { v: "home" });
    };
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      stopAudio();
    };
  }, []);

  const begin = (cards: Card[], keep = false) => {
    unlock();
    renewAudio();
    go({ v: "sit", cards, tune: tuneFor(p.tune ?? 0, jstToday()) }, keep);
  };
  const rush = (keep = false) => {
    unlock();
    renewAudio();
    go({ v: "rush" }, keep);
  };

  if (view.v === "sit") return <Sit key={view.cards.length + String(view.cards[0]?.k)} view={view} shop={shop} onClose={back} onDone={(tally) => setView({ v: "done", tally })} />;
  if (view.v === "done") return <Done tally={view.tally} onHome={back} onRush={() => rush(true)} />;
  if (view.v === "rush") return <Rush shop={shop} onClose={back} />;
  if (view.v === "words") return <Words p={p} onBack={back} onPick={(verb) => go({ v: "word", verb })} />;
  if (view.v === "word") return <WordPage verb={view.verb} p={p} onBack={back} onStart={() => begin(verbSitting(p, view.verb))} />;
  if (view.v === "form") return <FormPage form={view.form} p={p} onBack={back} onStart={() => begin(formSitting(p, view.form))} />;

  const avg = speedOf(p);
  const gold = goldOf(p);
  const forms = key ? FORM_IDS.filter((f) => f !== "dic" && FAMS.some((v) => rightKey(v, f) === key)) : [];
  return (
    <main className="vb vb-home">
      <header className="vb-head-bar">
        <Link href={from} className="vb-back" aria-label="返回">←</Link>
        <h1>动词琴</h1>
      </header>
      <section className="vb-hero">
        <div className="vb-avg" aria-label={avg ? `平均 ${secs(avg)} 秒` : undefined}>
          {avg ? <><small>平均</small><b className={isFast(avg) ? "fast" : ""}>{secs(avg)}</b><span>秒</span></> : <i lang="ja">飲<em>む</em></i>}
        </div>
        <Piano labels={labelsOf(null)} gold={gold} on={key} press={(k) => { renewAudio(); freeKey(k); setKey(k); }} />
        <div className="vb-forms">
          {forms.map((f) => {
            const ms = speedOf(p, (x, fam) => x === f && FAMS.some((v) => v.fam === fam && rightKey(v, f) === key));
            return (
              <button key={f} onClick={() => go({ v: "form", form: f })}>
                <b><FormName f={f} /></b>
                <small className={ms && isFast(ms) ? "fast" : ""}>{ms ? `${secs(ms)} 秒` : "还没练"}</small>
              </button>
            );
          })}
        </div>
      </section>
      <div className="vb-dock">
        <button className="vb-go" disabled={!ready} onClick={() => begin(sitting(p))}>开始</button>
        <div className="vb-two">
          <button onClick={() => rush()}><b><Bolt /> 60 秒快弹</b>{!!p.best && <span>最高 {p.best}</span>}</button>
          <button onClick={() => go({ v: "words" })}><b>单词</b><span>{pool(p).length} / {VERB_LIST.length}</span></button>
        </div>
      </div>
    </main>
  );
}

// One verb of each kind: what an ending does depends on nothing else.
const FAMS = VERB_LIST.filter((v, i) => VERB_LIST.findIndex((x) => x.fam === v.fam) === i);
// How much of each key comes at once by now.
function goldOf(p: VerbsProgress): Record<Key, number> {
  const got = Object.fromEntries(KEYS.map((k) => [k, [0, 0]])) as Record<Key, [number, number]>;
  for (const f of FORM_IDS)
    for (const v of FAMS) {
      const g = got[rightKey(v, f)];
      g[0] += [0, 0, 0.35, 1][cellLevel(p.c[cellKey(f, v.fam)])];
      g[1]++;
    }
  return Object.fromEntries(KEYS.map((k) => [k, got[k][1] ? got[k][0] / got[k][1] : 0])) as Record<Key, number>;
}

// 可能 〜える, or just 〜ない.
const FormName = ({ f }: { f: FormId }) => {
  const [a, b] = tailLabel(plainTail(f)).split(" ");
  return b ? <><i lang="zh-Hans">{a}</i> <span lang="ja">{b}</span></> : <span lang={a.startsWith("〜") ? "ja" : "zh-Hans"}>{a}</span>;
};

// ---- A sitting ----
const COUNT_IN = 3; // cards between a miss and its coming back
function Sit({ view, shop, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; onClose: () => void; onDone: (t: Tally) => void }) {
  const [cards, showCards] = useState(view.cards);
  const deck = useRef(view.cards); // the same, for what runs after a wait
  const setCards = (cs: Card[]) => {
    deck.current = cs;
    showCards(cs);
  };
  const [pos, setPos] = useState(0);
  const [voice, setVoice] = useState(false);
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);
  const slots = useMemo(() => view.cards.filter((c) => c.k === "play").length, [view.cards]);
  const parts = useMemo(() => partsOf(view.tune, slots), [view.tune, slots]);
  const [heads, setHeads] = useState<Head[]>(() => Array(slots).fill(""));
  const ms = useRef<number[]>([]);
  const before = useRef<{ p: VerbsProgress; cards: Card[] } | null>(null);
  const card = cards[pos];

  useEffect(() => {
    setVoice(!readSilent());
    setReady(true);
  }, []);
  useEffect(() => warmDeck(cards.slice(pos, pos + 8)), [pos, cards]);

  const head = (slot: number, h: Head) => setHeads((hs) => hs.map((x, i) => (i === slot ? h : x)));
  function result(c: Play, r: Result) {
    const cs = deck.current;
    before.current = { p: shop.p, cards: cs };
    // The second time round it was just seen: it is right, but its time says nothing.
    if (c.again) r = { ...r, ms: null };
    shop.update((p) => count(p, c, r));
    if (r.right) {
      if (r.ms !== null) ms.current.push(r.ms);
      head(c.slot, isFast(r.ms) && !r.gaveWord ? "gold" : "ok");
      return;
    }
    head(c.slot, "miss");
    // It comes round again a few cards on, with the word given, so the sitting doesn't end on a miss.
    if ((c.again ?? 0) < 2) setCards([...cs.slice(0, pos + 1 + COUNT_IN), { ...c, again: (c.again ?? 0) + 1, word: true, tail: true }, ...cs.slice(pos + 1 + COUNT_IN)]);
  }
  function redo() {
    const b = before.current;
    if (!b || card.k !== "play") return;
    const c = card;
    shop.update((p) => {
      const k = cellKey(c.ask.form, c.ask.v.fam);
      const q = { ...p, c: { ...p.c }, v: { ...p.v }, log: b.p.log };
      if (b.p.c[k]) q.c[k] = { ...b.p.c[k], at: Date.now() };
      else delete q.c[k];
      if (b.p.v[c.ask.v.id]) q.v[c.ask.v.id] = { ...b.p.v[c.ask.v.id], at: Date.now() };
      else delete q.v[c.ask.v.id];
      return q;
    });
    setCards(b.cards);
  }
  function next() {
    stopAudio();
    setNote("");
    if (card.k === "meet") shop.update((p) => metVerb(p, card.v.id));
    if (pos + 1 < deck.current.length) return setPos(pos + 1);
    shop.update((p) => drilled(p, view.cards));
    const verbs = view.cards.flatMap((c) => (c.k === "meet" ? [c.v] : []));
    onDone({ heads, parts, tune: view.tune, ms: ms.current, verbs });
  }

  function toggle() {
    const v = !voice;
    renewAudio();
    writeSilent(!v);
    setNote("");
    setVoice(v);
  }
  return (
    <main className="vb vb-sit">
      <header className="vb-bar">
        <button className="vb-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <Staff parts={parts} heads={heads} at={card.k === "play" ? card.slot : -1} />
        <button className={`vb-voice${voice ? " on" : ""}`} aria-pressed={voice} onClick={toggle}>{voice ? "出声" : "不出声"}</button>
      </header>
      {note && <p className="vb-err">{note}</p>}
      {ready && card.k === "play" && (
        <Stage
          key={`${pos}${voice}`}
          card={card}
          voice={voice}
          notes={parts[card.slot]}
          onResult={(r) => result(card, r)}
          onNext={next}
          onRedo={redo}
          onNoMic={() => { setVoice(false); setNote("麦克风没打开，先用琴键"); }}
        />
      )}
      {card.k === "meet" && <Meet v={card.v} onNext={next} />}
      {card.k === "rule" && <Rule form={card.form} onNext={next} />}
    </main>
  );
}

function Meet({ v, onNext }: { v: Verb; onNext: () => void }) {
  useEffect(() => {
    void sayText(v.src);
  }, [v]);
  return (
    <>
      <button className="vb-mid vb-meet" onClick={() => sayText(v.src)}>
        <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
        <span className="vb-zh" lang="zh-Hans">{v.zh}</span>
      </button>
      <div className="vb-dock"><button className="vb-go" onClick={onNext}>继续</button></div>
    </>
  );
}

// Which verbs show an ending best: one of each kind of 五段 for て and た, else one 五段, one 一段 and the two odd ones.
const pick = (ids: string[]) => ids.map((id) => VERB_LIST.find((v) => v.id === id)!).filter(Boolean);
const samples = (f: FormId): Verb[] =>
  f === "te" || f === "ta" ? pick(["買う", "待つ", "帰る", "飲む", "遊ぶ", "書く", "泳ぐ", "話す", "行く", "食べる", "する", "来る"]) : pick(["飲む", "書く", "帰る", "食べる", "する", "来る"]);

function Rule({ form, onNext }: { form: FormId; onNext: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form) }));
  return (
    <>
      <div className="vb-mid vb-rule">
        <h2><FormName f={form} /> <small lang="zh-Hans">{FORMS[form].zh}</small></h2>
        <RuleRows rows={rows.length > 8 ? rows.filter((_, i) => ![1, 4, 8].includes(i)) : rows} onHear={sayText} />
        <Piano small labels={labelsOf(null)} lit={keysOf(rows, form)} />
      </div>
      <div className="vb-dock"><button className="vb-go" onClick={onNext}>继续</button></div>
    </>
  );
}

// ---- The end ----
function Done({ tally, onHome, onRush }: { tally: Tally; onHome: () => void; onRush: () => void }) {
  const { heads, parts, tune, ms, verbs } = tally;
  const avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const fast = heads.filter((h) => h === "gold").length;
  const [at, setAt] = useState(-1);
  const stop = useRef<(() => void) | null>(null);
  function listen() {
    stop.current?.();
    renewAudio();
    stop.current = playWhole(parts, heads.map((h) => h === "gold" || h === "ok"), avg || 3000, setAt);
  }
  useEffect(() => {
    const t = setTimeout(listen, 500);
    if (fast >= heads.length * 0.6) setTimeout(() => confetti(70), 700);
    return () => {
      clearTimeout(t);
      stop.current?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main className="vb vb-done">
      <div className="vb-mid">
        <button className="vb-tune" onClick={listen} aria-label={`再听一遍 ${tune.name}`}>
          <Staff big parts={parts} heads={heads} at={at} />
          <span lang="ja">{tune.name}</span>
        </button>
        {!!avg && <div className="vb-avg"><small>平均</small><b className={isFast(avg) ? "fast" : ""}>{secs(avg)}</b><span>秒</span></div>}
        <p className="vb-fast"><Bolt /> 瞬间 {fast} / {heads.length}</p>
        {verbs.map((v) => (
          <button key={v.id} className="vb-new" onClick={() => sayText(v.src)}>
            <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
            <span className="vb-zh" lang="zh-Hans">{v.zh}</span>
          </button>
        ))}
      </div>
      <div className="vb-dock">
        <button className="vb-go" onClick={onHome}>完成</button>
        <button className="vb-text" onClick={onRush}><Bolt /> 60 秒快弹</button>
      </div>
    </main>
  );
}

// ---- 60 秒快弹: the word, the ending, the key ----
const RUSH_MS = 60_000;
function Rush({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const [deck, setDeck] = useState<Quick[]>(() => quickDeck(shop.p));
  const [k, setK] = useState(0);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(RUSH_MS);
  const [bad, setBad] = useState<Key | null>(null);
  const [flash, setFlash] = useState<{ id: number; ja: string } | null>(null);
  const [missed, setMissed] = useState<Quick[]>([]);
  const best = useRef(shop.p.best ?? 0);
  const [tune, setTune] = useState<Tune>(() => tuneFor((shop.p.tune ?? 0) + 1, jstToday()));
  const from = useRef(0);
  const over = left <= 0;
  const x = deck[k % deck.length];

  useEffect(() => {
    if (over) return;
    const end = Date.now() + left;
    const t = setInterval(() => setLeft(Math.max(0, end - Date.now())), 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  useEffect(() => {
    from.current = performance.now();
  }, [k]);
  useEffect(() => {
    if (!over) return;
    if (score > best.current) {
      sfx("win");
      confetti(60);
      shop.update((p) => ({ ...p, best: score }));
    } else sfx("stamp");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  function press(key: Key) {
    if (over) return;
    const right = rightKey(x.v, x.form);
    const made = playKey(x.v, x.tail, key);
    if (key === right || made.kana === playKey(x.v, x.tail, right).kana) {
      playPart([tune.notes[score % tune.notes.length]]);
      buzz();
      if (!bad) {
        verdict("right", true, false);
        setScore((s) => s + 1);
        const took = performance.now() - from.current;
        shop.update((p) => ({ ...p, c: { ...p.c, [cellKey(x.form, x.v.fam)]: countQuick(p, x, took) } }));
      }
      setFlash({ id: k, ja: playKey(x.v, x.tail, right).src });
      setBad(null);
      setK(k + 1);
    } else {
      thud();
      buzz(2);
      if (!bad) {
        verdict("wrong", true, false);
        setMissed((m) => [...m, x]);
        shop.update((p) => ({ ...p, c: { ...p.c, [cellKey(x.form, x.v.fam)]: countQuick(p, x, null) } }));
      }
      setBad(key);
    }
  }
  function again() {
    best.current = Math.max(best.current, score);
    renewAudio();
    setTune(tuneFor((shop.p.tune ?? 0) + Math.floor(Math.random() * 7), jstToday()));
    setDeck(quickDeck(shop.p));
    setK(0);
    setScore(0);
    setMissed([]);
    setBad(null);
    setFlash(null);
    setLeft(RUSH_MS);
  }

  if (over)
    return (
      <main className="vb vb-done">
        <div className="vb-mid">
          <div className="vb-score"><b>{score}</b><span>最高 {Math.max(best.current, score)}</span></div>
          {!!missed.length && <RuleRows rows={[...new Map(missed.map((m) => [m.v.id, { v: m.v, tail: m.tail }])).values()].slice(0, 6)} onHear={sayText} />}
        </div>
        <div className="vb-dock">
          <button className="vb-go" onClick={again}>再来一次</button>
          <button className="vb-text" onClick={onClose}>完成</button>
        </div>
      </main>
    );
  const lit: Lit = bad ? { [bad]: "bad", [quickKey(x)]: "hint" } : {};
  return (
    <main className="vb vb-sit vb-rush">
      <header className="vb-bar">
        <button className="vb-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className="vb-clock" role="timer"><i style={{ width: `${(left / RUSH_MS) * 100}%` }} /></div>
        <b className="vb-pts">{score}</b>
      </header>
      <div className="vb-mid">
        <div className="vb-flash" key={flash?.id} lang="ja">{flash && <Tiles src={flash.ja} />}</div>
        <div className="vb-quick" key={k}>
          <span className="kg-ja" lang="ja"><Tiles src={x.v.src} /></span>
          <span className="vb-chip tail"><FormName f={x.form} /></span>
        </div>
        <p className={bad ? "vb-why" : "vb-zh"} lang="zh-Hans">{bad ? <Why text={whyWrong(x.v, x.tail, bad)} /> : x.v.zh}</p>
      </div>
      <div className="vb-foot"><Piano labels={labelsOf(x.v)} lit={lit} press={press} /></div>
    </main>
  );
}
// A quick one tells how fast the ending comes, but not when it is given alone that it would in a sentence: it
// can make a time better, never settle it.
function countQuick(p: VerbsProgress, x: Quick, took: number | null) {
  const c = p.c[cellKey(x.form, x.v.fam)] ?? { ms: 0, n: 0, ok: 0, run: 0, at: 0 };
  const ms = took === null ? c.ms : c.ms ? Math.round(c.ms + (Math.min(took, 6000) - c.ms) / 6) : Math.round(Math.min(took, 6000));
  return { ms, n: c.n + 1, ok: c.ok + (took === null ? 0 : 1), run: took === null ? 0 : c.run + (c.run ? 0 : 1), at: Date.now() };
}

// ---- The words ----
const Days = ({ n }: { n: number }) => <span className="vb-days" aria-label={`记住 ${n} 次`}>{[1, 2, 3, 4].map((i) => <i key={i} className={n >= i ? "on" : ""} />)}</span>;
function Words({ p, onBack, onPick }: { p: VerbsProgress; onBack: () => void; onPick: (v: Verb) => void }) {
  const mine = VERB_LIST.filter((v) => started(p, v));
  const rest = VERB_LIST.filter((v) => !started(p, v));
  const row = (v: Verb) => (
    <button key={v.id} onClick={() => onPick(v)}>
      <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
      <span className="vb-zh" lang="zh-Hans">{v.zh}</span>
      {started(p, v) && <Days n={p.v[v.id]?.days ?? 0} />}
    </button>
  );
  return (
    <main className="vb">
      <header className="vb-head-bar"><button className="vb-back" aria-label="返回" onClick={onBack}>←</button><h1>单词</h1></header>
      <div className="vb-list">{mine.map(row)}</div>
      {!!rest.length && <><h2 className="vb-sec">还没学</h2><div className="vb-list later">{rest.map(row)}</div></>}
    </main>
  );
}

function WordPage({ verb: v, p, onBack, onStart }: { verb: Verb; p: VerbsProgress; onBack: () => void; onStart: () => void }) {
  const has = new Set([...v.frames.map((f) => frameAsk(v, f.id).form), ...v.story.map((_, i) => lineAsk(v, i).form)]);
  const forms = FORM_IDS.filter((f) => f !== "dic" && has.has(f));
  return (
    <main className="vb vb-word">
      <header className="vb-head-bar"><button className="vb-back" aria-label="返回" onClick={onBack}>←</button></header>
      <button className="vb-meet" onClick={() => { unlock(); void sayText(v.src); }}>
        <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
        <span className="vb-zh" lang="zh-Hans">{v.zh}</span>
      </button>
      <div className="vb-story">
        {v.story.map((l, i) => {
          const a = lineAsk(v, i);
          const s = playKey(v, l.tail, rightKey(v, formOf(l.tail)));
          return (
            <button key={i} onClick={() => { unlock(); void sayAsk(a); }}>
              <span className="kg-ja" lang="ja"><Tiles src={l.before} /><span className="vb-form ok"><Tiles src={s.src} /></span><Tiles src={l.after} /></span>
              <span className="vb-zh" lang="zh-Hans">{l.zh}</span>
            </button>
          );
        })}
      </div>
      <div className="vb-grid">
        {forms.map((f) => {
          const s = playKey(v, plainTail(f), rightKey(v, f));
          const c = p.c[cellKey(f, v.fam)];
          return (
            <button key={f} className={cellLevel(c) === 3 ? "fast" : ""} onClick={() => { unlock(); void sayText(s.src); }}>
              <span className="kg-ja" lang="ja"><Tiles src={s.src} /></span>
              <small><FormName f={f} /></small>
            </button>
          );
        })}
      </div>
      <div className="vb-dock stick"><button className="vb-go" onClick={onStart}>练这个词</button></div>
    </main>
  );
}

function FormPage({ form, p, onBack, onStart }: { form: FormId; p: VerbsProgress; onBack: () => void; onStart: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form), ms: p.c[cellKey(form, v.fam)]?.ok ? p.c[cellKey(form, v.fam)].ms || null : null }));
  return (
    <main className="vb vb-formpage">
      <header className="vb-head-bar"><button className="vb-back" aria-label="返回" onClick={onBack}>←</button><h1><FormName f={form} /></h1></header>
      <Piano small labels={labelsOf(null)} lit={keysOf(rows, form)} />
      <RuleRows rows={rows} onHear={(s) => { unlock(); void sayText(s); }} />
      <div className="vb-dock stick"><button className="vb-go" onClick={onStart}>练这个</button></div>
    </main>
  );
}
