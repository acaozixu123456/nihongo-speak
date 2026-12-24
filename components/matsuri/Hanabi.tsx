"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { jstToday } from "@/lib/kintsugi-model";
import { FORMS, VERB_LIST, cellKey, type FormId, type Key, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import {
  count, drilled, formSitting, isFast, metVerb, openForms, plainTail, pool, quickDeck, sayText, scaleForm, sitting, useVerbs, verbSitting, volleyDeck, warmDeck,
  type Card, type Play, type Quick, type Result, type Verbs as Shop,
} from "@/lib/client/verbs";
import { renewAudio } from "@/lib/client/audio";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import { Night, fetchBank, moonNow, musicOn, type Grade } from "@/lib/matsuri/night";
import { songFor, type Song } from "@/lib/matsuri/songs";
import { Cross } from "@/components/kintsugi/Signs";
import Album, { FormPage, VerbPage, samples } from "./Album";
import Cat from "./Cat";
import Keys, { labelsOf } from "./Keys";
import Shot, { gradeOf } from "./Shot";
import Volley, { Missed } from "./Volley";
import { FormName, Points, RuleRows, Tiles, keysOf, secs } from "./bits";

type Fired = { key: Key; grade: Grade | null }; // grade null: not right the first time
type Tally = { song: Song; fired: Fired[]; ms: number[]; verb: Verb | null; volley: number };
type View =
  | { v: "home" }
  | { v: "sit"; cards: Card[]; song: Song }
  | { v: "done"; tally: Tally }
  | { v: "rush"; n: number }
  | { v: "album" }
  | { v: "verb"; verb: Verb }
  | { v: "form"; form: FormId };

const played = (cards: Card[]) => cards.filter((c) => c.k === "play").length;

// 言灵花火: a festival night on the river. Every right form of a verb sends up a firework, every verb learned has one
// of its own, and the town lights a window for it.
export default function Hanabi() {
  const shop = useVerbs();
  const { p, ready } = shop;
  const [view, setView] = useState<View>({ v: "home" });
  const [tab, setTab] = useState<"verbs" | "forms">("verbs");
  const [night, setNight] = useState<Night | null>(null);
  const host = useRef<HTMLDivElement>(null);
  // Where the arrow leads: 错题本 when it was opened from there.
  const [from, setFrom] = useState("/speak");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("from") === "kintsugi") setFrom("/kintsugi");
    const m = Number(jstToday().slice(5, 7));
    const n = new Night(host.current!, { snow: m === 12 || m <= 2 ? 1 : 0, moon: moonNow() });
    n.calm = true;
    n.river?.to({ tod: 2.2, horizon: 0.4 }, true);
    n.river?.to({ tod: 2.75 });
    setNight(n);
    (window as unknown as { __night?: Night }).__night = n;
    void fetchBank().catch(() => {});
    return () => n.destroy();
  }, []);
  const known = pool(p).length;
  useEffect(() => night?.river?.windows(Math.max(6, Math.round((known / VERB_LIST.length) * night.river.windowCount))), [night, known]);

  // The phone's back button steps back through the inner screens instead of leaving.
  const trail = useRef<View[]>([]);
  const go = (v: View, keep = false) => {
    if (!keep) {
      trail.current.push(view);
      history.pushState({ hn: trail.current.length }, "");
    }
    stopAudio();
    setView(v);
  };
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

  const tune = () => songFor(p.tune ?? 0, jstToday());
  const wake = () => {
    unlock();
    renewAudio();
  };
  const begin = (cards: Card[], keep = false) => {
    wake();
    go({ v: "sit", cards, song: tune() }, keep);
  };
  const rush = (keep = false) => {
    wake();
    go({ v: "rush", n: Date.now() }, keep);
  };

  const idle = view.v !== "sit" && view.v !== "rush";
  useEffect(() => {
    if (!night) return;
    night.calm = idle && view.v !== "done";
    if (view.v === "home") night.river?.to({ tod: 2.75, horizon: 0.4, shade: 0, townH: 0.2 });
    else if (view.v === "verb") night.river?.to({ tod: 3, horizon: 0.56 });
    if (["home", "album", "form", "verb"].includes(view.v)) night.end();
  }, [night, view, idle]);
  // A shell now and then from across the river, one of those already learned.
  const words = useRef<string[]>([]);
  words.current = pool(p).map((v) => v.id);
  useEffect(() => {
    if (!night || view.v !== "home") return;
    let k = 0;
    const next = () => {
      const w = words.current;
      const id = k % 3 === 1 && w.length ? w[Math.floor(Math.random() * w.length)] : undefined;
      night.tap(0.24 + ((k * 0.381) % 0.24), 0.7 + ((k * 0.27) % 0.12), id);
      k++;
    };
    const a = setTimeout(next, 900);
    const t = setInterval(() => !document.hidden && next(), 4600);
    return () => {
      clearTimeout(a);
      clearInterval(t);
    };
  }, [night, view.v]);

  return (
    <main className={`hn at-${view.v}`}>
      <div ref={host} className="hn-scene" />
      {view.v === "home" && <Home p={p} ready={ready} from={from} night={night} onStart={() => begin(sitting(p))} onRush={() => rush()} onAlbum={() => go({ v: "album" })} />}
      {view.v === "sit" && night && <Sit key={view.song.id + view.cards.length} view={view} shop={shop} night={night} onClose={back} onDone={(tally) => setView({ v: "done", tally })} />}
      {view.v === "done" && night && <Done tally={view.tally} night={night} onHome={back} onRush={() => rush(true)} />}
      {view.v === "rush" && night && <Rush key={view.n} shop={shop} night={night} song={tune()} onClose={back} onAgain={() => rush(true)} />}
      {view.v === "album" && <Album p={p} tab={tab} onTab={setTab} onBack={back} onVerb={(verb) => go({ v: "verb", verb })} onForm={(form) => go({ v: "form", form })} />}
      {view.v === "verb" && <VerbPage verb={view.verb} p={p} night={night} onBack={back} onStart={() => begin(verbSitting(p, view.verb))} />}
      {view.v === "form" && <FormPage form={view.form} p={p} onBack={back} onStart={() => begin(formSitting(p, view.form))} />}
    </main>
  );
}

function Home({ p, ready, from, night, onStart, onRush, onAlbum }: { p: VerbsProgress; ready: boolean; from: string; night: Night | null; onStart: () => void; onRush: () => void; onAlbum: () => void }) {
  const [music, setMusic] = useState(true);
  useEffect(() => setMusic(musicOn()), []);
  return (
    <>
      <button
        className="hn-sky"
        aria-label="放一发花火"
        onPointerDown={(e) => {
          const w = pool(p);
          unlock();
          void night?.sound();
          night?.tap(e.clientX / innerWidth, 1 - e.clientY / innerHeight, w.length ? w[Math.floor(Math.random() * w.length)].id : undefined);
        }}
      />
      <header className="hn-bar">
        <Link href={from} className="hn-back" aria-label="返回">←</Link>
        <button className={`hn-note-btn${music ? "" : " off"}`} aria-pressed={music} aria-label="音乐" onClick={() => { renewAudio(); void night?.sound(); night?.setMusic(!music); setMusic(!music); }}>♪</button>
      </header>
      <h1 className="hn-title"><span>言灵</span><span>花火</span></h1>
      <div className="hn-dock">
        <Cat spb={0.9} />
        <button className="hn-go" disabled={!ready || !night} onClick={onStart}>放花火</button>
        <div className="hn-two">
          <button onClick={onRush} disabled={!night}><b>60 秒连发</b>{!!p.best && <span>最高 {p.best}</span>}</button>
          <button onClick={onAlbum}><b>花火图鉴</b><span>{pool(p).length} / {VERB_LIST.length}</span></button>
        </div>
      </div>
    </>
  );
}

// ---- A night ----
const COUNT_IN = 3; // cards between a miss and its coming back
const VOLLEY_AT = 6; // right in a row before a 连发
const VOLLEY_SECS = 12;
// The water line sits just behind the card, whatever its height.
function useShore(night: Night, dep: unknown) {
  const foot = useRef<HTMLElement>(null);
  const [hz, setHz] = useState(0.52);
  useLayoutEffect(() => {
    const el = foot.current;
    if (!el) return;
    const fit = () => {
      const h = Math.min(0.64, Math.max(0.34, el.getBoundingClientRect().height / innerHeight - 0.005));
      night.river?.to({ horizon: h, tod: 3, townH: 0.15 });
      setHz(h);
    };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    addEventListener("resize", fit);
    return () => {
      o.disconnect();
      removeEventListener("resize", fit);
    };
  }, [night, dep]);
  return { foot, hz };
}

function Sit({ view, shop, night, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; night: Night; onClose: () => void; onDone: (t: Tally) => void }) {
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
  const [name, setName] = useState(true); // tonight's song, for a moment
  const slots = useMemo(() => played(view.cards), [view.cards]);
  const [fired, setFired] = useState<(Fired | null)[]>(() => Array(slots).fill(null));
  const fires = useRef(fired);
  const [combo, setCombo] = useState(0);
  const [rush, setRush] = useState<Quick[] | null>(null);
  const [last, setLast] = useState(false); // the finale: only the sky
  const run = useRef({ n: 0, since: 0, volleys: 0, due: false, shells: 0 });
  const ms = useRef<number[]>([]);
  const before = useRef<{ p: VerbsProgress; cards: Card[]; fired: (Fired | null)[] } | null>(null);
  const card = cards[pos];
  const fresh = useMemo(() => view.cards.find((c) => c.k === "meet")?.v ?? null, [view.cards]);
  const { foot, hz } = useShore(night, `${rush ? 1 : 0}${last}`);

  useEffect(() => {
    setVoice(!readSilent());
    setReady(true);
    void night.begin(view.song, slots + 1);
    const t = setTimeout(() => setName(false), 3200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => warmDeck(cards.slice(pos, pos + 8)), [pos, cards]);

  const mark = (slot: number, f: Fired) => {
    fires.current = fires.current.map((x, i) => (i === slot ? f : x));
    setFired(fires.current);
  };
  function result(c: Play, r: Result, key: Key) {
    const cs = deck.current;
    const s = run.current;
    before.current = { p: shop.p, cards: cs, fired: fires.current };
    // The second time round it was just seen: it is right, but its time says nothing.
    if (c.again) r = { ...r, ms: null };
    shop.update((p) => count(p, c, r));
    s.since++;
    if (r.right) {
      if (r.ms !== null) ms.current.push(r.ms);
      if (!c.again) mark(c.slot, { key, grade: r.gaveWord ? "ok" : gradeOf(r.ms) });
      s.n++;
      setCombo(s.n);
      // A long enough run opens the 连发, not twice in a row and not so near the end that it would steal it.
      if (s.n % VOLLEY_AT === 0 && s.since >= 5 && s.volleys < 2 && pos < cs.length - 4) s.due = true;
      return;
    }
    s.n = 0;
    setCombo(0);
    mark(c.slot, { key, grade: null });
    // It comes round again a few cards on, with the word given, so the night doesn't end on a miss.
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
    fires.current = b.fired;
    setFired(b.fired);
    setCards(b.cards);
  }
  function next() {
    stopAudio();
    setNote("");
    if (card.k === "meet") shop.update((p) => metVerb(p, card.v.id));
    const s = run.current;
    if (s.due) {
      s.due = false;
      const scale = view.cards.find((c): c is Play => c.k === "play" && c.part === "scale")?.ask.form ?? scaleForm(shop.p);
      const open = openForms(shop.p).filter((f) => f !== "dic");
      const items = volleyDeck(shop.p, s.volleys ? open[Math.floor(Math.random() * open.length)] : scale);
      if (items.length > 5) {
        s.volleys++;
        s.since = 0;
        return setRush(items);
      }
    }
    step();
  }
  function step() {
    if (pos + 1 < deck.current.length) return setPos(pos + 1);
    shop.update((p) => drilled(p, view.cards));
    setLast(true);
    const t = night.finale({ x: 0.5, y: 0.1 }, fresh?.id);
    const done = () => onDone({ song: view.song, fired: fires.current.map((f) => f ?? { key: "i", grade: null }), ms: ms.current, verb: fresh, volley: run.current.shells });
    timer.current = setTimeout(done, t * 1000);
    skip.current = done;
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skip = useRef<(() => void) | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function toggle() {
    const v = !voice;
    renewAudio();
    void night.sound();
    writeSilent(!v);
    setNote("");
    setVoice(v);
  }
  // The new verb's picture hangs in the sky as an outline; every line of its story lights a fifth of it.
  const inStory = !rush && !last && !!fresh && (card.k === "meet" || (card.k === "play" && card.part === "story"));
  const storyDone = fresh ? cards.slice(0, pos).filter((c) => c.k === "play" && c.part === "story" && !c.again).length : 0;
  const drawn = useRef(false);
  const lines = fresh?.story.length ?? 5;
  useEffect(() => {
    if (!fresh || drawn.current || storyDone < lines || pos === 0) return;
    drawn.current = true;
    night.picture(fresh.id, 0.5, 0.55, 0.05, 1);
  }, [fresh, storyDone, lines, night, pos]);
  const charge = card.k === "play" && card.part === "retell" && !card.again ? 0.85 + 0.15 * (3 - Math.min(3, cards.slice(pos).filter((c) => c.k === "play" && c.part === "retell").length)) : undefined;

  if (last) return <button className="hn-sky top" aria-label="继续" onClick={() => { clearTimeout(timer.current); skip.current?.(); }} />;
  return (
    <>
      <header className="hn-bar">
        <button className="hn-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className="hn-rack" aria-label={`${fired.filter(Boolean).length} / ${slots}`}>
          {fired.map((f, i) => <i key={i} className={`${f ? f.grade ?? "miss" : ""}${card.k === "play" && card.slot === i && !rush ? " at" : ""}`} />)}
        </div>
        <button className={`hn-voice${voice ? " on" : ""}`} aria-pressed={voice} onClick={toggle}>{voice ? "出声" : "不出声"}</button>
      </header>
      {name && <p className="hn-song" lang="ja">♪ {view.song.name}</p>}
      {note && <p className="hn-err">{note}</p>}
      {combo >= 2 && !rush && <div className="hn-combo" key={combo}><b>{combo}</b><span>连</span></div>}
      {inStory && (
        <div className="hn-stars" style={{ bottom: `${(hz + 0.55 * (1 - hz)) * 100}%` }}><Points id={fresh!.id} lit={storyDone / lines} /></div>
      )}
      <section ref={foot} className="hn-foot">
        {rush ? (
          <Volley deck={rush} secs={VOLLEY_SECS} shop={shop} night={night} onDone={(n) => { run.current.shells += n; setRush(null); step(); }} />
        ) : (
          <>
            {ready && card.k === "play" && (
              <Shot
                key={`${pos}${voice}`}
                card={card}
                voice={voice}
                night={night}
                small={card.part === "story"}
                charge={charge}
                onResult={(r, k) => result(card, r, k)}
                onNext={next}
                onRedo={redo}
                onNoMic={() => { setVoice(false); setNote("麦克风没打开，先用按键"); }}
              />
            )}
            {card.k === "meet" && <Meet v={card.v} onNext={next} />}
            {card.k === "rule" && <Rule form={card.form} onNext={next} />}
          </>
        )}
      </section>
    </>
  );
}

function Meet({ v, onNext }: { v: Verb; onNext: () => void }) {
  useEffect(() => {
    void sayText(v.src);
  }, [v]);
  return (
    <>
      <button className="hn-card meet" onClick={() => sayText(v.src)}>
        <Cat />
        <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
        <span className="hn-zh" lang="zh-Hans">{v.zh}</span>
      </button>
      <div className="hn-next"><button className="hn-go" onClick={onNext}>继续</button></div>
    </>
  );
}

function Rule({ form, onNext }: { form: FormId; onNext: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form) }));
  return (
    <>
      <div className="hn-card rule">
        <h2><FormName f={form} /> <small lang="zh-Hans">{FORMS[form].zh}</small></h2>
        <RuleRows rows={rows.length > 8 ? rows.filter((_, i) => [0, 2, 3, 5, 6, 7, 9, 10].includes(i)) : rows} onHear={sayText} />
      </div>
      <div className="hn-act" />
      <Keys labels={labelsOf(null)} lit={keysOf(rows)} />
      <div className="hn-next"><button className="hn-go" onClick={onNext}>继续</button></div>
    </>
  );
}

// ---- After the finale: the night is shown again, to the song without a gap ----
const WORTH: Record<Grade, number> = { fast: 1, fine: 0.85, ok: 0.7 };
export const starsOf = (fired: Fired[]) => {
  const x = fired.reduce((n, f) => n + (f.grade ? WORTH[f.grade] : 0.2), 0) / Math.max(1, fired.length);
  return x >= 0.86 ? 3 : x >= 0.66 ? 2 : 1;
};
function Done({ tally, night, onHome, onRush }: { tally: Tally; night: Night; onHome: () => void; onRush: () => void }) {
  const { fired, song, ms, verb, volley } = tally;
  const avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const fast = fired.filter((f) => f.grade === "fast").length;
  const stars = starsOf(fired);
  const [at, setAt] = useState(-1);
  const { foot } = useShore(night, 0);
  const replay = () => {
    renewAudio();
    void night.replay(song, fired, verb?.id, setAt);
  };
  useEffect(() => {
    const t = setTimeout(replay, 900);
    const beats = [0, 1, 2].slice(0, stars).map((i) => setTimeout(() => night.band?.fx("gold", 0.3 + i * 0.08, { rate: 1 + i * 0.122 }), 250 + i * 260));
    return () => [t, ...beats].forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <header className="hn-bar">
        <span />
        <button className="hn-rack" onClick={replay} aria-label={`再放一遍 ${song.name}`}>{fired.map((f, i) => <i key={i} className={`${f.grade ?? "miss"}${at === i ? " at" : ""}`} />)}</button>
        <span />
      </header>
      <section ref={foot} className="hn-foot">
        <div className="hn-card done">
          <Cat mood="joy" spb={night.band?.spb} />
          <div className="hn-star3" aria-label={`${stars} 颗星`}>{[1, 2, 3].map((i) => <Star key={i} on={i <= stars} i={i} />)}</div>
          <dl>
            {!!avg && <div className={isFast(avg) ? "fast" : ""}><dt>平均</dt><dd><b>{secs(avg)}</b> 秒</dd></div>}
            <div><dt>瞬</dt><dd><b>{fast}</b> / {fired.length}</dd></div>
            {!!volley && <div><dt>连发</dt><dd><b>{volley}</b> 发</dd></div>}
          </dl>
          {verb && (
            <button className="hn-new" onClick={() => sayText(verb.src)}>
              <Points id={verb.id} />
              <span className="kg-ja" lang="ja"><Tiles src={verb.src} /></span>
              <span className="hn-zh" lang="zh-Hans">{verb.zh}</span>
            </button>
          )}
        </div>
        <div className="hn-next">
          <button className="hn-go" onClick={onHome}>完成</button>
          <button className="hn-text" onClick={onRush}>60 秒连发</button>
        </div>
      </section>
    </>
  );
}
const Star = ({ on, i }: { on: boolean; i: number }) => (
  <svg viewBox="0 0 48 48" className={on ? "on" : ""} style={{ "--i": i } as React.CSSProperties} aria-hidden><path d="M24 4.500l6 12.600 13.600 1.900-9.900 9.600 2.400 13.700L24 35.800l-12.100 6.500 2.400-13.700L4.400 19 18 17.100z" /></svg>
);

// ---- 60 秒连发 ----
function Rush({ shop, night, song, onClose, onAgain }: { shop: Shop; night: Night; song: Song; onClose: () => void; onAgain: () => void }) {
  const [deck] = useState(() => quickDeck(shop.p));
  const [end, setEnd] = useState<{ score: number; missed: Quick[] } | null>(null);
  const [on, setOn] = useState(false);
  const best = useRef(shop.p.best ?? 0);
  const { foot } = useShore(night, !!end);
  useEffect(() => {
    void night.begin(song, 4).then(() => setOn(true));
    const t = setTimeout(() => setOn(true), 2500); // without the band, if it isn't there by then
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const top = !!end && end.score > best.current;
  return (
    <>
      <header className="hn-bar"><button className="hn-x" aria-label="结束" onClick={onClose}><Cross /></button><span /><span /></header>
      <section ref={foot} className="hn-foot">
        {!end ? (
          on && <Volley deck={deck} secs={60} shop={shop} night={night} onDone={(score, missed) => {
            if (score > best.current) shop.update((p) => ({ ...p, best: score }));
            night.finale({ x: 0.5, y: 0.1 });
            setEnd({ score, missed });
          }} />
        ) : (
          <>
            <div className="hn-card done">
              <Cat mood={top ? "wow" : "joy"} />
              <div className="hn-score"><b>{end.score}</b><span>{top ? "新纪录" : `最高 ${best.current}`}</span></div>
              <Missed list={end.missed} />
            </div>
            <div className="hn-next">
              <button className="hn-go" onClick={onAgain}>再来一次</button>
              <button className="hn-text" onClick={onClose}>完成</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
