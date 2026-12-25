"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { jstToday } from "@/lib/kintsugi-model";
import { FORMS, VERB_LIST, cellKey, rankOf, type FormId, type Key, type Pane, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import {
  breathDeck, chainDeck, count, cranes, drilled, foldDeck, formSitting, metVerb, openForms, plainTail, pool, quickDeck, readFolded, readTaught, sayText, scaleForm, sitting, useVerbs, verbSitting, volleyDeck, warmDeck, writeFolded,
  type Card, type Chain, type Play, type Quick, type Result, type Verbs as Shop,
} from "@/lib/client/verbs";
import { renewAudio } from "@/lib/client/audio";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import type { Flight, Grade } from "@/lib/world/flight";
import type { Country } from "@/lib/world/land";
import { musicOn } from "@/lib/world/music";
import { songFor, type Song } from "@/lib/world/songs";
import { Cross } from "@/components/kintsugi/Signs";
import Album, { FormPage, VerbPage, samples } from "./Album";
import Breath from "./Breath";
import Climb from "./Climb";
import Fold from "./Fold";
import Ask, { gradeOf, type Hand } from "./Ask";
import Volley, { DragonSign, Missed } from "./Volley";
import HowTo from "./HowTo";
import { FormName, MiniTowers, RuleRows, Tiles, Washi, keysOf, secs } from "./bits";

type Flown = { key: Key; grade: Grade | null }; // grade null: not right the first time
type Tally = { flown: Flown[]; ms: number[]; verb: Verb | null; dragons: number; lights: [number, number] };
type View =
  | { v: "home" }
  | { v: "sit"; cards: Card[]; song: Song }
  | { v: "done"; tally: Tally }
  | { v: "rush"; n: number }
  | { v: "album" }
  | { v: "verb"; verb: Verb }
  | { v: "form"; form: FormId };

const played = (cards: Card[]) => cards.filter((c) => c.k === "play").length;

// Which country each card is flown in. A whole sitting goes once round the year and up above the clouds, one part of it
// in each season; a short one sees a season or two, not the same every day.
const PART: Record<Play["part"], Country> = { warm: "haru", story: "natsu", scale: "aki", mix: "fuyu", retell: "ten" };
function route(cards: Card[]): Country[] {
  const parts = new Set(cards.map((c) => (c.k === "play" ? c.part : c.k)));
  if (parts.has("meet") && parts.size > 3) return cards.map((c) => (c.k === "meet" ? "natsu" : c.k === "rule" ? "aki" : PART[c.part]));
  const from = Number(jstToday().slice(8)) % 4, four: Country[] = ["haru", "natsu", "aki", "fuyu"], n = cards.length;
  return cards.map((_, i) => (i < n * 0.36 ? four[from] : i < n * 0.72 ? four[(from + 1) % 4] : "ten"));
}

// 言灵千羽: a night's flight through a country folded out of paper. Every right form of a verb opens a little more of
// it, and every sentence said becomes one more crane.
export default function Senba() {
  const shop = useVerbs();
  const { p, ready } = shop;
  const [view, setView] = useState<View>({ v: "home" });
  const [tab, setTab] = useState<"verbs" | "forms">("verbs");
  const [flight, setFlight] = useState<Flight | null>(null);
  const [fail, setFail] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const hand: Hand = useRef<((k: Pane | null) => void) | null>(null);
  // Where the arrow leads: 错题本 when it was opened from there.
  const [from, setFrom] = useState("/speak");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("from") === "kintsugi") setFrom("/kintsugi");
    let f: Flight | null = null, off = false;
    void import("@/lib/world/flight")
      .then(({ Flight }) => {
        if (off || !host.current) return;
        f = new Flight(host.current);
        (window as unknown as { __flight?: Flight }).__flight = f;
        setFlight(f);
      })
      .catch(() => setFail(true));
    return () => {
      off = true;
      f?.destroy();
    };
  }, []);

  // The phone's back button steps back through the inner screens instead of leaving.
  const trail = useRef<View[]>([]);
  const go = (v: View, keep = false) => {
    if (!keep) {
      trail.current.push(view);
      history.pushState({ fw: trail.current.length }, "");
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

  // At home the cranes of the verbs learned fly along.
  const flock = useRef<{ id: string; text: string }[]>([]);
  flock.current = pool(p).slice(-9).map((v) => ({ id: v.id, text: v.id }));
  const dragons = useRef(0);
  dragons.current = p.dragons ?? 0;
  const quiet = ["home", "album", "form", "verb"].includes(view.v);
  useEffect(() => {
    if (!flight || !quiet) return;
    flight.quietDown();
    flight.home(flock.current, dragons.current);
  }, [flight, quiet, ready]);

  const last = useRef<{ id: number; x: number; y: number; from: [number, number, number] } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (!flight) return;
    const k = flight.pick(e.clientX, e.clientY);
    if (k && hand.current) return hand.current(k);
    last.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY, performance.now()] };
    if (view.v === "home" || view.v === "done") {
      const t = flight.open(e.clientX, e.clientY);
      if (t) {
        unlock();
        void sayText(t);
      }
    }
  };
  const move = (e: React.PointerEvent) => {
    const l = last.current;
    if (!l || l.id !== e.pointerId || !flight) return;
    flight.steer(e.clientX - l.x, e.clientY - l.y);
    last.current = { ...l, x: e.clientX, y: e.clientY };
  };
  const up = (e: React.PointerEvent) => {
    const l = last.current;
    last.current = null;
    // A tap, not a pull at the crane.
    if (l && Math.hypot(e.clientX - l.from[0], e.clientY - l.from[1]) < 9 && performance.now() - l.from[2] < 300) hand.current?.(null);
  };
  // From a keyboard: the vowels are themselves, t っ, n ん, y い, r る; or 1 to 9.
  useEffect(() => {
    const KEY: Record<string, Key> = { a: "a", i: "i", u: "u", e: "e", o: "o", t: "tsu", n: "n", y: "ii", r: "ped", 1: "a", 2: "i", 3: "u", 4: "e", 5: "o", 6: "tsu", 7: "n", 8: "ii", 9: "ped" };
    const on = (e: KeyboardEvent) => {
      const k = KEY[e.key.toLowerCase()];
      if (k && !e.repeat && !e.metaKey && !e.ctrlKey && hand.current) hand.current(k);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);

  return (
    <main className={`fw at-${view.v}`}>
      <div ref={host} className={`fw-scene${flight ? " on" : ""}`} />
      <div className="fw-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {view.v === "home" && <Home p={p} ready={ready && !!flight} from={from} flight={flight} onStart={() => begin(sitting(p))} onRush={() => rush()} onAlbum={() => go({ v: "album" })} />}
      {fail && <p className="fw-err">画面没能打开，请刷新一次</p>}
      {view.v === "sit" && flight && <Sit key={view.song.id + view.cards.length} view={view} shop={shop} flight={flight} hand={hand} onClose={back} onDone={(tally) => setView({ v: "done", tally })} />}
      {view.v === "done" && flight && <Done tally={view.tally} p={p} flight={flight} onHome={back} onRush={() => rush(true)} />}
      {view.v === "rush" && flight && <Rush key={view.n} shop={shop} flight={flight} hand={hand} song={tune()} onClose={back} onAgain={() => rush(true)} />}
      {view.v === "album" && <Album p={p} tab={tab} onTab={setTab} onBack={back} onVerb={(verb) => go({ v: "verb", verb })} onForm={(form) => go({ v: "form", form })} />}
      {view.v === "verb" && <VerbPage verb={view.verb} p={p} flight={flight} onBack={back} onStart={() => begin(verbSitting(p, view.verb))} />}
      {view.v === "form" && <FormPage form={view.form} p={p} onBack={back} onStart={() => begin(formSitting(p, view.form))} />}
    </main>
  );
}

function Home({ p, ready, from, flight, onStart, onRush, onAlbum }: { p: VerbsProgress; ready: boolean; from: string; flight: Flight | null; onStart: () => void; onRush: () => void; onAlbum: () => void }) {
  const [music, setMusic] = useState(true);
  const [how, setHow] = useState(false);
  useEffect(() => setMusic(musicOn()), []);
  const n = cranes(p);
  return (
    <>
      <header className="fw-bar">
        <Link href={from} className="fw-back" aria-label="返回">←</Link>
        <button className="fw-how" aria-label="怎么玩" onClick={() => setHow(true)}>怎么玩</button>
        <button className={`fw-note-btn${music ? "" : " off"}`} aria-pressed={music} aria-label="音乐" onClick={() => { renewAudio(); void flight?.sound(); flight?.setMusic(!music); setMusic(!music); }}>♪</button>
      </header>
      {how ? <HowTo ready={ready} onStart={onStart} onClose={() => setHow(false)} /> : <h1 className="fw-title"><span>言灵</span><span>千羽</span></h1>}
      <div className="fw-dock" hidden={how}>
        {n > 0 && <p className="fw-cranes"><Crane /><b>{n}</b> / {Math.max(1000, Math.ceil((n + 1) / 1000) * 1000)}{!!p.dragons && <span className="fw-dragons"><DragonSign /><b>{p.dragons}</b></span>}</p>}
        <button className="fw-go" disabled={!ready} onClick={onStart}>起飞</button>
        <div className="fw-two">
          <button onClick={onRush} disabled={!ready}><b>60 秒连发</b>{!!p.best && <span>最高 {p.best}</span>}</button>
          <button onClick={onAlbum}><b>千代纸</b><span>{pool(p).length} / {VERB_LIST.length}</span></button>
        </div>
      </div>
    </>
  );
}
const Crane = () => (
  <svg viewBox="0 0 40 30" width="30" height="23" aria-hidden><path d="M20 24L3 5l12 8 5 11z" fill="#fff" /><path d="M20 24L37 5l-12 8-5 11z" fill="#ffe3b8" /><path d="M20 24l-5-11 5-3 5 3z" fill="#ffc678" /><path d="M20 10l-3-8-4 1 4 2 0 8z" fill="#fff" /></svg>
);

// ---- A flight ----
const COUNT_IN = 3; // cards between a miss and its coming back
const VOLLEY_AT = 5; // right in a row before a 连发, or
const VOLLEY_BY = 8; // right in all since the last one: whoever slips now and then sees the dragon too
const VOLLEY_AGAIN = 0.78; // how far on the way the second one comes at the earliest
const VOLLEY_SECS = 20;
const CLIMB_AT = 0.45; // how far into a flight 登天 comes, once to each
const BREATH_AT = 0.6; // and 一气呵成, or
const FOLD_AT = 0.28; // 一指成词: one of the two to a flight, by turns
const SHEETS: Country[] = ["haru", "ten", "aki", "asa", "fuyu", "natsu"]; // the countries it is folded out of
// The first dragons are soon done; those after them take more.
const partsOf = (dragons: number) => (dragons < 2 ? 5 : dragons < 6 ? 6 : 8);

function Sit({ view, shop, flight, hand, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; flight: Flight; hand: Hand; onClose: () => void; onDone: (t: Tally) => void }) {
  const way = useMemo(() => new Map(route(view.cards).map((c, i) => [view.cards[i], c])), [view.cards]);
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
  const [flown, setFlown] = useState<(Flown | null)[]>(() => Array(slots).fill(null));
  const now = useRef(flown);
  const [combo, setCombo] = useState(0);
  const [rush, setRush] = useState<Quick[] | null>(null);
  const [climb, setClimb] = useState<Chain | null>(null);
  const [breath, setBreath] = useState<Chain[] | null>(null);
  const [fold, setFold] = useState<Chain[] | null>(null);
  const [folds] = useState(() => readFolded().turn !== "fold" && foldDeck(shop.p).length > 1);
  const [between, setBetween] = useState(false); // on the way through the great doors, or home: nothing to read
  const [last, setLast] = useState(false);
  const run = useRef({ n: 0, run: 0, good: 0, volleys: 0, due: false, dragons: 0, apart: 0, climbed: false, breathed: false, folded: false, other: true });
  const parts = useRef(5);
  const ms = useRef<number[]>([]);
  const before = useRef<{ p: VerbsProgress; cards: Card[]; flown: (Flown | null)[] } | null>(null);
  const alive = useRef(true);
  const card = cards[pos];
  const [first] = useState(() => cranes(shop.p) < 8); // the first flight of all has enough that is new
  const fresh = useMemo(() => view.cards.find((c) => c.k === "meet")?.v ?? null, [view.cards]);

  useEffect(() => {
    alive.current = true;
    // The first few by touch, whatever was chosen elsewhere: one new thing at a time.
    setVoice(!readSilent() && readTaught().n >= 3);
    const here = way.get(view.cards[0]) ?? "haru";
    flight.start(here);
    flight.prepare(here);
    void flight.play(view.song, slots + 1);
    const a = setTimeout(() => setReady(true), 700), t = setTimeout(() => {
      setName(false);
      if (folds && !first) flight.foresee(...SHEETS);
    }, 3200);
    return () => {
      alive.current = false;
      clearTimeout(a);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    warmDeck(cards.slice(pos, pos + 8));
    // The season after this one is folded while there is time.
    const next = cards.slice(pos).map((c) => way.get(c)).find((c) => c && c !== flight.here);
    flight.prepare(next ?? "asa");
  }, [pos, cards, flight, way]);

  const mark = (slot: number, f: Flown) => {
    now.current = now.current.map((x, i) => (i === slot ? f : x));
    setFlown(now.current);
  };
  function result(c: Play, r: Result, key: Key) {
    const cs = deck.current;
    const s = run.current;
    before.current = { p: shop.p, cards: cs, flown: now.current };
    // The second time round it was just seen: it is right, but its time says nothing.
    if (c.again) r = { ...r, ms: null };
    shop.update((p) => count(p, c, r));
    if (r.right) {
      if (r.ms !== null) ms.current.push(r.whole ?? r.ms);
      if (!c.again) mark(c.slot, { key, grade: r.gaveWord ? "ok" : gradeOf(r.ms === null ? null : (r.whole ?? r.ms)) });
      s.n++;
      s.run++;
      s.good++;
      s.apart++;
      setCombo(s.n);
      // A long enough run opens the 连发. The second one only late, so that the last stretch has its height too, and after another
      // stage has been there; never so near the end that it would steal it.
      const late = pos >= cs.length * VOLLEY_AGAIN;
      const ready = s.volleys ? late && s.other && s.run >= 3 : s.run >= VOLLEY_AT || s.good >= VOLLEY_BY;
      if (ready && s.volleys < 2 && pos < cs.length - 3) s.due = true;
      // Above the clouds, every line told again brings the whale up, unless a dragon is to come.
      if (flight.here === "ten" && !s.due) setTimeout(() => alive.current && flight.whaleUp(s.n % 2 ? 1 : 0, s.n % 2 ? 1 : -1), 900);
      return;
    }
    s.n = s.run = 0;
    setCombo(0);
    mark(c.slot, { key, grade: null });
    // It comes round again a few cards on, with the word given, so the flight doesn't end on a miss.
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
    now.current = b.flown;
    setFlown(b.flown);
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
        s.other = false;
        parts.current = partsOf(shop.p.dragons ?? 0);
        s.run = s.good = 0;
        return setRush(items);
      }
    }
    if (foldNext()) {
      const deck = foldDeck(shop.p);
      if (deck.length > 1) {
        s.folded = s.other = true;
        s.run = s.good = s.apart = 0;
        return setFold(deck);
      }
    }
    if (upNext()) {
      const chain = chainDeck(shop.p);
      if (chain) {
        s.climbed = s.other = true;
        s.run = s.good = s.apart = 0;
        return setClimb(chain);
      }
    }
    if (breathNext()) {
      const deck = breathDeck(shop.p);
      if (deck.length > 1) {
        s.breathed = s.other = true;
        writeFolded({ turn: "breath" });
        s.run = s.good = s.apart = 0;
        return setBreath(deck);
      }
    }
    void step();
  }
  // 一指成词 comes early, once what lies under the first sheet is there.
  const foldNext = () => {
    const s = run.current, cs = deck.current;
    return folds && !first && !s.folded && !s.due && s.apart > 1 && pos >= cs.length * FOLD_AT && !!cs[pos + 1] && flight.foldable;
  };
  // 一气呵成 comes later than that, on the last lake before the clouds.
  const breathNext = () => {
    const s = run.current, cs = deck.current;
    return !folds && !first && !s.breathed && !s.due && s.apart > 1 && pos >= cs.length * BREATH_AT && !!cs[pos + 1] && flight.lakeside;
  };
  // 登天 comes past the middle, not close on a 连发, and where there is a mountain with more of the country behind it.
  const upNext = () => {
    const s = run.current, cs = deck.current, on = cs[pos + 1], to = on && way.get(on);
    return !first && !s.climbed && !s.due && s.apart > 1 && pos >= cs.length * CLIMB_AT && !!on && (!to || to === flight.here) && flight.climbable;
  };
  // What is asked next, if one flies straight on to it.
  const peek = () => {
    const n = deck.current[pos + 1], to = n && way.get(n);
    return n?.k === "play" && !run.current.due && !foldNext() && !upNext() && !breathNext() && (!to || to === flight.here) ? { id: String(pos + 1), card: n } : null;
  };
  async function step() {
    if (pos + 1 < deck.current.length) {
      const to = way.get(deck.current[pos + 1]);
      if (to && to !== flight.here) {
        setBetween(true);
        await flight.door(to);
        if (to === "ten") {
          // Out above the clouds: something is swimming in them.
          flight.whaleUp(3, 1);
          await new Promise((r) => setTimeout(r, 4400));
        }
        if (!alive.current) return;
        setBetween(false);
      }
      return setPos(pos + 1);
    }
    shop.update((p) => drilled(p, view.cards));
    setLast(true);
    const plays = view.cards.filter((c): c is Play => c.k === "play");
    const word = fresh?.id ?? plays[plays.length - 1]?.ask.v.id ?? "言葉";
    const done = () => alive.current && onDone({ flown: now.current.map((f) => f ?? { key: "i", grade: null }), ms: ms.current, verb: fresh, dragons: run.current.dragons, lights: [flight.lights, flight.lightsAll] });
    await flight.door("asa");
    if (!alive.current) return;
    timer.current = setTimeout(done, flight.finale(word) * 1000);
    skip.current = done;
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skip = useRef<(() => void) | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function toggle() {
    const v = !voice;
    renewAudio();
    void flight.sound();
    writeSilent(!v);
    setNote("");
    setVoice(v);
  }

  if (last) return <button className="fw-skip" aria-label="继续" onClick={() => { clearTimeout(timer.current); skip.current?.(); }} />;
  return (
    <>
      <header className="fw-bar">
        <button className="fw-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className="fw-dots9" aria-label={`${flown.filter(Boolean).length} / ${slots}`}>
          {flown.map((f, i) => <i key={i} className={`${f ? f.grade ?? "miss" : ""}${card.k === "play" && card.slot === i && !rush && !climb && !breath && !fold ? " at" : ""}`} />)}
        </div>
        {/* Going up, and against the dragon, there are only the windows. */}
        <div className={`fw-seg${rush || climb || breath || fold ? " out" : ""}`} role="group" aria-label="怎么回答">
          <button aria-pressed={!voice} onClick={() => voice && toggle()}>点</button>
          <button aria-pressed={voice} onClick={() => !voice && toggle()}>说</button>
        </div>
      </header>
      {name && <p className="fw-song" lang="ja">♪ {view.song.name}</p>}
      {note && <p className="fw-err">{note}</p>}
      {combo >= 2 && !rush && !climb && !breath && !fold && !between && ready && card.k === "play" && <div className="fw-combo" data-rank={rankOf(combo)} key={combo}><b>{combo}</b><span>连</span></div>}
      {rush ? (
        <Volley
          deck={rush}
          secs={VOLLEY_SECS}
          parts={parts.current}
          shop={shop}
          flight={flight}
          hand={hand}
          onDone={(_, __, n) => {
            const s = run.current;
            s.dragons += n;
            s.apart = 0;
            // What was right in a row there counts on.
            s.n = flight.combo;
            setCombo(s.n);
            setRush(null);
            void step();
          }}
        />
      ) : climb ? (
        <Climb
          chain={climb}
          shop={shop}
          flight={flight}
          hand={hand}
          onDone={() => {
            run.current.n = flight.combo;
            setCombo(flight.combo);
            setClimb(null);
            void step();
          }}
        />
      ) : breath ? (
        <Breath
          deck={breath}
          shop={shop}
          flight={flight}
          hand={hand}
          onDone={() => {
            run.current.n = flight.combo;
            setCombo(flight.combo);
            setBreath(null);
            void step();
          }}
        />
      ) : fold ? (
        <Fold
          deck={fold}
          shop={shop}
          flight={flight}
          hand={hand}
          onDone={() => {
            run.current.n = flight.combo;
            setCombo(flight.combo);
            setFold(null);
            void step();
          }}
        />
      ) : between || !ready ? null : (
        <>
          {card.k === "play" && (
            <Ask
              key={`${pos}${voice}`}
              id={String(pos)}
              card={card}
              run={combo}
              peek={peek}
              voice={voice}
              flight={flight}
              hand={hand}
              onResult={(r, k) => result(card, r, k)}
              onNext={next}
              onRedo={redo}
              onNoMic={() => { setVoice(false); setNote("麦克风没打开，先用手点"); }}
            />
          )}
          {card.k === "meet" && <Meet v={card.v} onNext={next} />}
          {card.k === "rule" && <Rule form={card.form} onNext={next} />}
        </>
      )}
    </>
  );
}

function Meet({ v, onNext }: { v: Verb; onNext: () => void }) {
  useEffect(() => {
    void sayText(v.src);
  }, [v]);
  return (
    <div className="fw-mid">
      <button className="fw-card meet" onClick={() => sayText(v.src)}>
        <Washi id={v.id} size={64} />
        <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
        <span className="fw-zh" lang="zh-Hans">{v.zh}</span>
      </button>
      <button className="fw-go" onClick={onNext}>继续</button>
    </div>
  );
}

function Rule({ form, onNext }: { form: FormId; onNext: () => void }) {
  const rows = samples(form).map((v) => ({ v, tail: plainTail(form) }));
  return (
    <div className="fw-mid">
      <div className="fw-card rule">
        <h2><FormName f={form} /> <small lang="zh-Hans">{FORMS[form].zh}</small></h2>
        <MiniTowers lit={keysOf(rows)} />
        <RuleRows rows={rows.length > 8 ? rows.filter((_, i) => [0, 2, 3, 5, 6, 7, 9, 10].includes(i)) : rows} onHear={sayText} />
      </div>
      <button className="fw-go" onClick={onNext}>继续</button>
    </div>
  );
}

// ---- After the sunrise ----
const WORTH: Record<Grade, number> = { fast: 1, fine: 0.85, ok: 0.7 };
export const starsOf = (flown: Flown[]) => {
  const x = flown.reduce((n, f) => n + (f.grade ? WORTH[f.grade] : 0.2), 0) / Math.max(1, flown.length);
  return x >= 0.86 ? 3 : x >= 0.66 ? 2 : 1;
};
function Done({ tally, p, flight, onHome, onRush }: { tally: Tally; p: VerbsProgress; flight: Flight; onHome: () => void; onRush: () => void }) {
  const { flown, ms, verb, dragons, lights } = tally;
  const avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const fast = flown.filter((f) => f.grade === "fast").length;
  const stars = starsOf(flown);
  useEffect(() => {
    flight.rest();
    const beats = [0, 1, 2].slice(0, stars).map((i) => setTimeout(() => flight.band?.fx("gold", 0.3 + i * 0.08, { rate: 1 + i * 0.122 }), 250 + i * 260));
    return () => beats.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fw-foot">
      <div className="fw-card done">
        <div className="fw-star3" aria-label={`${stars} 颗星`}>{[1, 2, 3].map((i) => <Star key={i} on={i <= stars} i={i} />)}</div>
        <dl>
          {!!avg && <div className={fast * 2 >= flown.length ? "fast" : ""}><dt>平均</dt><dd><b>{secs(avg)}</b> 秒</dd></div>}
          <div><dt>瞬</dt><dd><b>{fast}</b> / {flown.length}</dd></div>
          {lights[1] > 0 && <div><dt>光</dt><dd><b>{lights[0]}</b> / {lights[1]}</dd></div>}
          {!!dragons && <div><dt>龙</dt><dd><b>{dragons}</b></dd></div>}
        </dl>
        {verb && (
          <button className="fw-new" onClick={() => sayText(verb.src)}>
            <Washi id={verb.id} size={48} />
            <span className="kg-ja" lang="ja"><Tiles src={verb.src} /></span>
            <span className="fw-zh" lang="zh-Hans">{verb.zh}</span>
          </button>
        )}
      </div>
      <p className="fw-cranes"><Crane /><b>{cranes(p)}</b></p>
      <button className="fw-go" onClick={onHome}>完成</button>
      <button className="fw-text" onClick={onRush}>60 秒连发</button>
    </div>
  );
}
const Star = ({ on, i }: { on: boolean; i: number }) => (
  <svg viewBox="0 0 48 48" className={on ? "on" : ""} style={{ "--i": i } as React.CSSProperties} aria-hidden><path d="M24 4.500l6 12.600 13.600 1.900-9.900 9.600 2.400 13.700L24 35.800l-12.100 6.500 2.400-13.700L4.400 19 18 17.100z" /></svg>
);

// ---- 60 秒连发: down the long row of gates ----
function Rush({ shop, flight, hand, song, onClose, onAgain }: { shop: Shop; flight: Flight; hand: Hand; song: Song; onClose: () => void; onAgain: () => void }) {
  const [deck] = useState(() => quickDeck(shop.p));
  const [end, setEnd] = useState<{ score: number; missed: Quick[]; dragons: number } | null>(null);
  const [on, setOn] = useState(false);
  const best = useRef(shop.p.best ?? 0);
  useEffect(() => {
    flight.start("natsu");
    flight.prepare("natsu");
    void flight.play(song, 4);
    const t = setTimeout(() => setOn(true), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const top = !!end && end.score > best.current;
  return (
    <>
      <header className="fw-bar"><button className="fw-x" aria-label="结束" onClick={onClose}><Cross /></button><span /><span /></header>
      {!end ? (
        on && <Volley deck={deck} secs={60} parts={6} record shop={shop} flight={flight} hand={hand} onDone={(score, missed, dragons) => {
          if (score > best.current) shop.update((p) => ({ ...p, best: score }));
          flight.rest();
          setEnd({ score, missed, dragons });
        }} />
      ) : (
        <div className="fw-foot">
          <div className="fw-card done">
            <div className="fw-score"><b>{end.score}</b><span>{top ? "新纪录" : `最高 ${best.current}`}</span></div>
            {end.dragons > 0 && <p className="fw-tamed">{Array.from({ length: Math.min(8, end.dragons) }, (_, i) => <DragonSign key={i} />)}</p>}
            <Missed list={end.missed} />
          </div>
          <button className="fw-go" onClick={onAgain}>再来一次</button>
          <button className="fw-text" onClick={onClose}>完成</button>
        </div>
      )}
    </>
  );
}
