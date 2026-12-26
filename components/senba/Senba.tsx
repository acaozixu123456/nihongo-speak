"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { jstToday, plain } from "@/lib/kintsugi-model";
import { FORMS, VERB_LIST, cellKey, rankOf, shape, speedOf, type FormId, type Key, type Pane, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import {
  anew, breathDeck, chainDeck, count, cranes, drilled, dueVerbs, foldDeck, gateRun, formSitting, metVerb, openForms, plainTail, pool, quickDeck, readFolded, readTaught, sayText, scaleForm, shapeOf, sitting, useVerbs, warmSay, verbSitting, volleyDeck, warmDeck, writeFolded,
  type Card, type Chain, type GateRun, type Play, type Quick, type Result, type Verbs as Shop,
  countCell, countLit, countSaid, countTrip,
} from "@/lib/client/verbs";
import { renewAudio } from "@/lib/client/audio";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import type { Flight, Grade } from "@/lib/world/flight";
import type { Country } from "@/lib/world/land";
import { musicOn } from "@/lib/world/music";
import { songFor, type Song } from "@/lib/world/songs";
import { Cross } from "@/components/kintsugi/Signs";
import Album, { FormPage, samples } from "./Album";
import Sea, { Grew } from "./Sea";
import { IslePage } from "./Isle";
import Watari from "./Watari";
import Breath from "./Breath";
import Climb from "./Climb";
import Fold from "./Fold";
import Gates from "./Gates";
import Ask, { gradeOf, type Hand } from "./Ask";
import Volley, { DragonSign, Missed } from "./Volley";
import HowTo from "./HowTo";
import { ashore, skyNow, touched, Words } from "./Niwa";
import { plotsOf } from "@/lib/verbs-isles";
import type { Plot } from "@/lib/world/gunto";
import { Drop, Form, FormName, MiniTowers, RuleRows, Tiles, Washi, keysOf, secs } from "./bits";

type Flown = { key: Key; grade: Grade | null; mended?: boolean }; // grade null: not right the first time; mended: but later
type Took = { v: Verb; form: FormId; ms: number | null; was: number; right: boolean }; // was: how long forms like this took before
type Tally = { flown: Flown[]; verb: Verb | null; took: Took[] };
type View =
  | { v: "home" }
  | { v: "sit"; cards: Card[]; song: Song }
  | { v: "done"; tally: Tally }
  | { v: "rush"; n: number }
  | { v: "sea" }
  | { v: "trip"; n: number }
  | { v: "album" }
  | { v: "verb"; verb: Verb }
  | { v: "form"; form: FormId };

const played = (cards: Card[]) => cards.filter((c) => c.k === "play").length;

// Which country each card is flown in. A whole sitting goes once round the year and up above the clouds, one part of it
// in each season; a short one sees two seasons, and the next one the other two.
const PART: Record<Play["part"], Country> = { warm: "haru", story: "natsu", scale: "aki", mix: "fuyu", retell: "ten" };
function route(cards: Card[], tour: number): Country[] {
  const parts = new Set(cards.map((c) => (c.k === "play" ? c.part : c.k)));
  if (parts.has("meet") && parts.size > 3) return cards.map((c) => (c.k === "meet" ? "natsu" : c.k === "rule" ? "aki" : PART[c.part]));
  const from = [0, 2, 1, 3][tour % 4], four: Country[] = ["haru", "natsu", "aki", "fuyu"], n = cards.length;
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
  const [show, setShow] = useState(false); // the first flower of the day opens, and nothing is to stand before it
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

  const tune = (salt = 0) => songFor(p.tune ?? 0, jstToday(), salt);
  const wake = () => {
    unlock();
    renewAudio();
  };
  const begin = (cards: Card[], keep = false) => {
    wake();
    before.current = p;
    go({ v: "sit", cards, song: tune() }, keep);
  };
  const rush = (keep = false) => {
    wake();
    go({ v: "rush", n: Date.now() }, keep);
  };

  const setOut = (keep = false) => {
    wake();
    go({ v: "trip", n: Date.now() }, keep);
  };

  // At home the cranes of the verbs learned fly along.
  const flock = useRef<{ id: string; text: string }[]>([]);
  flock.current = pool(p).slice(-9).map((v) => ({ id: v.id, text: v.id }));
  const dragons = useRef(0);
  dragons.current = p.dragons ?? 0;
  // The pages that lie over the islands.
  const trip = view.v === "trip", sea = ["sea", "album", "form", "verb"].includes(view.v), quiet = sea || trip || view.v === "home";
  const now = useRef(p);
  now.current = p;
  const isles = useRef<Plot[]>([]);
  isles.current = plotsOf(p, jstToday());
  useEffect(() => {
    if (!flight || !quiet) return;
    flight.quietDown();
    if (sea) (flight.sail(isles.current), flight.recall());
    else if (!trip) flight.home(flock.current, dragons.current, ready ? ashore(now.current) : undefined);
  }, [flight, quiet, sea, trip, ready]);
  // Left open until the light is another one, or the next day has come: home is looked at anew.
  useEffect(() => {
    if (!flight || !ready || view.v !== "home") return;
    let was = skyNow();
    const look = () => {
      if (document.hidden || skyNow() === was) return;
      was = skyNow();
      flight.home(flock.current, dragons.current, ashore(now.current));
    };
    const id = setInterval(look, 60_000);
    document.addEventListener("visibilitychange", look);
    return () => (clearInterval(id), document.removeEventListener("visibilitychange", look));
  }, [flight, ready, view.v]);
  // As it was when the flight began: what is new since then grows before one's eyes.
  const before = useRef<VerbsProgress>(p);

  const last = useRef<{ id: number; x: number; y: number; from: [number, number, number] } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (!flight) return;
    const k = flight.pick(e.clientX, e.clientY);
    if (k && hand.current) return hand.current(k);
    last.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY, performance.now()] };
    if ((view.v === "home" && !flight.niwa) || view.v === "done") {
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
    if (!l || Math.hypot(e.clientX - l.from[0], e.clientY - l.from[1]) > 9 || performance.now() - l.from[2] > 300) return;
    const n = flight?.niwa;
    if (view.v !== "home" || !n) return hand.current?.(null);
    // At home a flower says its word, whoever sits there looks up, and an island is gone to.
    const x = e.clientX / innerWidth, y = e.clientY / innerHeight, on = n.hit(x, y);
    wake();
    void flight.sound();
    if (typeof on === "string") return n.pat(on);
    if (on !== null) {
      const b = n.touch(on);
      touched();
      return void sayText(shapeOf(VERB_LIST.find((v) => v.id === b.id)!, b.form).src);
    }
    const isle = n.done ? n.gunto.hit(x, y) : null, verb = isle === null ? null : VERB_LIST.find((v) => v.id === n.gunto.list[isle].p.id);
    if (verb) go({ v: "verb", verb });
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
    <main className={`fw at-${view.v}${show ? " show" : ""}`}>
      <div ref={host} className={`fw-scene${flight ? " on" : ""}`} />
      <div className="fw-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => void (last.current = null)} />
      {view.v === "home" && <Home p={p} ready={ready && !!flight} from={from} flight={flight} onStart={() => begin(sitting(p))} onRush={() => rush()} onSea={() => go({ v: "sea" })} onTrip={() => setOut()} />}
      {view.v === "home" && flight && <Words flight={flight} onShow={setShow} />}
      {view.v === "trip" && flight && ready && <Watari key={view.n} p={p} flight={flight} onBack={back} onAgain={() => setOut(true)} onSaid={(v, f, clean) => void shop.update((q) => countSaid(q, v, f, clean))} onMiss={(v, f) => void shop.update((q) => countCell(q, f, v, null))} onEnd={(ms, by) => void shop.update((q) => countTrip(q, ms, by))} />}
      {fail && <p className="fw-err">画面没能打开，请刷新一次</p>}
      {view.v === "sit" && flight && <Sit key={view.song.id + view.cards.length} view={view} shop={shop} flight={flight} hand={hand} onClose={back} onDone={(tally) => setView({ v: "done", tally })} />}
      {view.v === "done" && flight && <Done tally={view.tally} p={p} before={before.current} flight={flight} onHome={back} onRush={() => rush(true)} />}
      {view.v === "rush" && flight && <Rush key={view.n} shop={shop} flight={flight} hand={hand} song={tune(view.n)} onClose={back} onAgain={() => rush(true)} />}
      {view.v === "sea" && <Sea p={p} flight={flight} onBack={back} onList={() => go({ v: "album" })} onVerb={(verb) => go({ v: "verb", verb })} onStart={() => begin(sitting(p))} onTrip={() => setOut()} />}
      {view.v === "album" && <Album p={p} tab={tab} onTab={setTab} onBack={back} onVerb={(verb) => go({ v: "verb", verb })} onForm={(form) => go({ v: "form", form })} />}
      {view.v === "verb" && <IslePage verb={view.verb} p={p} flight={flight} onBack={back} onStart={() => begin(verbSitting(p, view.verb))} onSaid={(f, clean) => void shop.update((q) => countSaid(q, view.verb, f, clean))} onLit={(ms, clean) => void shop.update((q) => countLit(q, view.verb, ms, clean))} />}
      {view.v === "form" && <FormPage form={view.form} p={p} onBack={back} onStart={() => begin(formSitting(p, view.form))} />}
    </main>
  );
}

function Home({ p, ready, from, flight, onStart, onRush, onSea, onTrip }: { onTrip: () => void; p: VerbsProgress; ready: boolean; from: string; flight: Flight | null; onStart: () => void; onRush: () => void; onSea: () => void }) {
  const [music, setMusic] = useState(true);
  const [how, setHow] = useState(false);
  useEffect(() => setMusic(musicOn()), []);
  const n = cranes(p), dry = dueVerbs(p).length;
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
        <div className="fw-two three">
          <button onClick={onTrip} disabled={!ready}><b>出海</b>{!!p.sail && <span>最快 {Math.round(p.sail / 1000)} 秒</span>}</button>
          <button onClick={onRush} disabled={!ready}><b>60 秒连发</b>{!!p.best && <span>最高 {p.best}</span>}</button>
          <button onClick={onSea} disabled={!ready}><b>我的群岛</b><span>{pool(p).length} / {VERB_LIST.length}{dry > 0 && <em><Drop />{dry}</em>}</span></button>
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
// Stages in a flight, and at its very end the dragon. One of the usual length has room for two of the four: never one of
// those that the last flight had, and which of the two comes first changes too.
type Stage = "fold" | "gates" | "climb" | "breath"; // 一指成词, 千门, 登天, 一气呵成
const TURNS: Stage[][] = [["fold", "gates", "climb", "breath"], ["climb", "breath", "gates", "fold"], ["gates", "fold", "breath", "climb"], ["breath", "climb", "fold", "gates"]];
const STAGE_AT = [0.16, 0.4, 0.62]; // how far on the way
const VOLLEY_AT = 5; // where there is nothing else yet, so many right in a row bring it earlier, or
const VOLLEY_BY = 8; // so many right in all: whoever slips now and then sees it too
// For one answer against the dragon: near twice as long as such things take one by now, and never too little to read it.
const volleySecs = (p: VerbsProgress) => Math.min(6, Math.max(3.4, ((speedOf(p) ?? 3000) * 1.8) / 1000));
const SHEETS: Country[] = ["haru", "ten", "aki", "asa", "fuyu", "natsu"]; // the countries 一指成词 is folded out of
// The first dragons are soon done; those after them take more.
const partsOf = (dragons: number) => (dragons < 2 ? 5 : dragons < 6 ? 6 : 8);

function Sit({ view, shop, flight, hand, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; flight: Flight; hand: Hand; onClose: () => void; onDone: (t: Tally) => void }) {
  const [tour] = useState(() => readFolded().tour);
  const way = useMemo(() => new Map(route(view.cards, tour).map((c, i) => [view.cards[i], c])), [view.cards, tour]);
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
  const [gates, setGates] = useState<GateRun | null>(null);
  const [turn] = useState(() => {
    // 一气呵成 is flown with ways that were climbed before, be it in the same flight.
    const climb = !!chainDeck(shop.p), has = { fold: foldDeck(shop.p).length > 1, gates: !!gateRun(shop.p), climb, breath: climb || breathDeck(shop.p).length > 1 }, go = readFolded().gated ? readFolded().go % TURNS.length : 2; // what is new comes first
    return { go, stages: cranes(shop.p) < 8 ? [] /* the first flight of all has enough that is new */ : TURNS[go].filter((x) => has[x]) };
  });
  const [between, setBetween] = useState(false); // on the way through the great doors, or home: nothing to read
  const [last, setLast] = useState(false);
  const run = useRef({ n: 0, run: 0, good: 0, volleys: 0, due: false, dragons: 0, apart: 0, been: [] as Stage[] });
  const parts = useRef(5);
  const took = useRef<Took[]>([]);
  const before = useRef<{ p: VerbsProgress; cards: Card[]; flown: (Flown | null)[]; took: Took[] } | null>(null);
  const alive = useRef(true);
  const card = cards[pos];
  const fresh = useMemo(() => view.cards.find((c) => c.k === "meet")?.v ?? null, [view.cards]);

  useEffect(() => {
    alive.current = true;
    // The first few by touch, whatever was chosen elsewhere: one new thing at a time.
    setVoice(!readSilent() && readTaught().n >= 3);
    const here = way.get(view.cards[0]) ?? "haru";
    flight.start(here);
    flight.prepare(here);
    void flight.play(view.song, slots + 1);
    writeFolded({ tour: tour + 1 });
    const a = setTimeout(() => setReady(true), 700), t = setTimeout(() => {
      setName(false);
      if (turn.stages.includes("fold")) flight.foresee(...SHEETS);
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
    flight.prepare(...(next ? [next] : (["asa", "umi"] as const)));
  }, [pos, cards, flight, way]);

  const mark = (slot: number, f: Flown) => {
    now.current = now.current.map((x, i) => (i === slot ? f : x));
    setFlown(now.current);
  };
  function result(c: Play, r: Result, key: Key) {
    const cs = deck.current;
    const s = run.current;
    before.current = { p: shop.p, cards: cs, flown: now.current, took: took.current };
    if (!c.again && !r.wrongWord) took.current = [...took.current, { v: c.ask.v, form: c.ask.form, ms: r.ms, was: shop.p.c[cellKey(c.ask.form, c.ask.v.fam)]?.ms ?? 0, right: r.right }];
    // The second time round it was just seen: it is right, but its time says nothing.
    if (c.again) r = { ...r, ms: null };
    shop.update((p) => count(p, c, r));
    if (r.right) {
      if (c.again) mark(c.slot, { key, grade: null, mended: true });
      else mark(c.slot, { key, grade: r.gaveWord ? "ok" : gradeOf(r.ms === null ? null : (r.whole ?? r.ms)) });
      s.n++;
      s.run++;
      s.good++;
      s.apart++;
      setCombo(s.n);
      const early = turn.stages.length < 2 && !s.volleys && pos < cs.length * 0.6 && (s.run >= VOLLEY_AT || s.good >= VOLLEY_BY);
      if (early) s.due = true;
      // Above the clouds, every line told again brings the whale up, unless a dragon is to come.
      if (flight.here === "ten" && !s.due) setTimeout(() => alive.current && flight.whaleUp(s.n % 2 ? 1 : 0, s.n % 2 ? 1 : -1), 900);
      return;
    }
    s.n = s.run = 0;
    setCombo(0);
    mark(c.slot, { key, grade: null });
    // What it was comes round again a few cards on, as another question, so the flight doesn't end on a miss.
    if ((c.again ?? 0) < 2) setCards([...cs.slice(0, pos + 1 + COUNT_IN), anew(shop.p, c, cs, !!r.wrongWord), ...cs.slice(pos + 1 + COUNT_IN)]);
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
    took.current = b.took;
    setFlown(b.flown);
    setCards(b.cards);
  }
  function next(on = false) {
    if (!on) stopAudio();
    setNote("");
    if (card.k === "meet") shop.update((p) => metVerb(p, card.v.id));
    const s = run.current;
    // With the last of the questions done there is the dragon, and from it one flies straight into the sunrise.
    if (s.due || (pos + 1 >= deck.current.length && s.volleys < 2 && view.cards.length > 7)) {
      s.due = false;
      const scale = view.cards.find((c): c is Play => c.k === "play" && c.part === "scale")?.ask.form ?? scaleForm(shop.p);
      const open = openForms(shop.p).filter((f) => f !== "dic");
      const items = volleyDeck(shop.p, s.volleys ? open[Math.floor(Math.random() * open.length)] : scale);
      // Where there are none it isn't asked for again.
      if (items.length <= 5) s.volleys = 2;
      else {
        s.volleys++;
        parts.current = partsOf(shop.p.dragons ?? 0);
        s.run = s.good = 0;
        flight.stow();
        return setRush(items);
      }
    }
    const stage = stageNext();
    if (stage) {
      const fold = stage === "fold" ? foldDeck(shop.p) : [], gates = stage === "gates" ? gateRun(shop.p) : null, chain = stage === "climb" ? chainDeck(shop.p) : null, breath = stage === "breath" ? breathDeck(shop.p) : [];
      if (!s.been.length) writeFolded({ go: (turn.go + 1) % TURNS.length });
      s.been.push(stage);
      if (chain || fold.length > 1 || gates || breath.length > 1) {
        s.run = s.good = s.apart = 0;
        flight.stow();
        if (chain) return setClimb(chain);
        if (gates) return setGates(gates);
        return stage === "fold" ? setFold(fold) : setBreath(breath);
      }
    }
    void step();
  }
  // The next of the stages that can be flown here and now. 一指成词 needs what lies under the first sheet; 一气呵成 a lake; 登天 a
  // mountain with more of the country behind it.
  const stageNext = () => {
    const s = run.current, cs = deck.current, on = cs[pos + 1], to = on && way.get(on), at = s.been.length < Math.floor(view.cards.length / 7) ? STAGE_AT[s.been.length] : undefined; // so many have room in it
    if (!on || s.due || s.apart < 2 || at === undefined || pos < cs.length * at || pos > cs.length - 4) return null;
    const can = { fold: () => flight.foldable, climb: () => (!to || to === flight.here) && flight.climbable, gates: () => flight.lakeside, breath: () => flight.lakeside && breathDeck(shop.p).length > 1 };
    return turn.stages.find((x) => !s.been.includes(x) && can[x]()) ?? null;
  };
  // What is asked next, if one flies straight on to it.
  const peek = () => {
    const n = deck.current[pos + 1], to = n && way.get(n);
    return n?.k === "play" && !run.current.due && !stageNext() && (!to || to === flight.here) ? { id: String(pos + 1), card: n } : null;
  };
  async function step() {
    if (pos + 1 < deck.current.length) {
      const to = way.get(deck.current[pos + 1]);
      if (to && to !== flight.here) {
        setBetween(true);
        // The next question is asked through the opening doors, but not where one comes out above the clouds.
        await flight.door(to, to !== "ten");
        if (to === "ten") {
          // Out above the clouds: something is swimming in them.
          flight.whaleUp(3, 1);
          await new Promise((r) => setTimeout(r, 400));
        }
        if (!alive.current) return;
        setBetween(false);
      }
      return setPos(pos + 1);
    }
    shop.update((p) => drilled(p, view.cards));
    setLast(true);
    // The thousand cranes write the new word, or else what was hardest tonight, as it should be.
    const hard = hardest(took.current), said = fresh?.src ?? (hard ? made(hard).src : "言葉");
    const done = () => alive.current && onDone({ flown: now.current.map((f) => f ?? { key: "i", grade: null }), verb: fresh, took: took.current });
    // On the way to it each word is told once more as one comes to its island, and then the one that is written.
    warmSay([...flight.words, said].map(plain));
    flight.told = (src) => alive.current && void sayText(src ?? said);
    await flight.door(flight.morning);
    if (!alive.current) return;
    timer.current = setTimeout(done, flight.finale(plain(said)) * 1000);
    skip.current = done;
    setOver(true);
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skip = useRef<(() => void) | null>(null);
  const [over, setOver] = useState(false); // the ending is on its way, and may be cut short
  useEffect(() => () => (clearTimeout(timer.current), void (flight.told = null)), [flight]);

  function toggle() {
    const v = !voice;
    renewAudio();
    void flight.sound();
    writeSilent(!v);
    setNote("");
    setVoice(v);
  }

  // How far one has come never goes back: what comes round again is the red one, which waits to be mended.
  const asking = card.k === "play" && !rush && !climb && !breath && !fold && !gates, ahead = card.k === "play" ? card.slot : -1;
  if (last) return (
    <>
      <div className="fw-skip" onClick={(e) => {
        // One of the banners tells its word again.
        const src = flight.heed(e.clientX, e.clientY);
        if (src) void sayText(src);
      }} />
      {over && <button className="fw-text fw-over" onClick={() => (clearTimeout(timer.current), skip.current?.())}>跳过</button>}
    </>
  );
  return (
    <>
      <header className="fw-bar">
        <button className="fw-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className={`fw-dots9${gates ? " out" : ""}`} aria-label={`${flown.filter(Boolean).length} / ${slots}`}>
          {flown.map((f, i) => <i key={i} className={`${f ? f.grade ?? (f.mended ? "mended" : "miss") : ""}${asking && (card.again ? card.slot === i : i === ahead) ? " at" : ""}`} />)}
        </div>
        {/* Going up, and against the dragon, there are only the windows. */}
        <div className={`fw-seg${rush || climb || breath || fold || gates ? " out" : ""}`} role="group" aria-label="怎么回答">
          <button aria-pressed={!voice} onClick={() => voice && toggle()}>点</button>
          <button aria-pressed={voice} onClick={() => !voice && toggle()}>说</button>
        </div>
      </header>
      {name && <p className="fw-song" lang="ja">♪ {view.song.name}</p>}
      {note && <p className="fw-err">{note}</p>}
      {combo >= 2 && !rush && !climb && !breath && !fold && !gates && !between && ready && card.k === "play" && <div className="fw-combo" data-rank={rankOf(combo)} key={combo}><b>{combo}</b><span>连</span></div>}
      {rush ? (
        <Volley
          deck={rush}
          secs={Math.round(volleySecs(shop.p) * parts.current)}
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
      ) : gates ? (
        <Gates
          run={gates}
          shop={shop}
          flight={flight}
          hand={hand}
          onDone={() => {
            run.current.n = flight.combo;
            setCombo(flight.combo);
            setGates(null);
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
          {card.k === "meet" && <Meet v={card.v} onNext={() => next()} />}
          {card.k === "rule" && <Rule form={card.form} onNext={() => next()} />}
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
        <h2><FormName f={form} /> <small lang="zh-Hans">{{ te: "接", ta: "了" }[form as string] ?? FORMS[form].zh}</small></h2>
        <MiniTowers lit={keysOf(rows)} />
        <RuleRows rows={rows.length > 8 ? rows.filter((_, i) => [0, 2, 3, 5, 6, 7, 9, 10].includes(i)) : rows} onHear={sayText} />
      </div>
      <button className="fw-go" onClick={onNext}>继续</button>
    </div>
  );
}

// ---- After the sunrise ----
const WORTH: Record<Grade, number> = { fast: 1, fine: 0.85, ok: 0.7 }, MENDED = 0.5;
export const starsOf = (flown: Flown[]) => {
  const x = flown.reduce((n, f) => n + (f.grade ? WORTH[f.grade] : f.mended ? MENDED : 0.2), 0) / Math.max(1, flown.length);
  return x >= 0.86 ? 3 : x >= 0.66 ? 2 : 1;
};
const made = (t: { v: Verb; form: FormId }) => shape(t.v, plainTail(t.form));
// What went wrong most often, and if nothing did, what took longest.
const hardest = (took: Took[]) => {
  const n = (t: Took) => took.filter((x) => !x.right && x.v === t.v && x.form === t.form).length;
  return [...took].sort((a, b) => n(b) - n(a) || (b.ms ?? 0) - (a.ms ?? 0))[0] ?? null;
};
// Up to two that came faster than such forms used to, one for each ending; the quickest one if there are none.
function quicker(took: Took[], not: Took | null, of: number) {
  const right = took.filter((t) => t.right && t.ms !== null && !(t.v === not?.v && t.form === not.form));
  const gain = right.filter((t) => t.was && t.ms! <= t.was * 0.8).sort((a, b) => b.was - b.ms! - (a.was - a.ms!));
  const out = gain.filter((t, i) => gain.findIndex((x) => x.form === t.form) === i).slice(0, of);
  return out.length ? out : right.sort((a, b) => a.ms! - b.ms!).slice(0, 1).map((t) => ({ ...t, was: 0 }));
}
function Done({ tally, p, before, flight, onHome, onRush }: { tally: Tally; p: VerbsProgress; before: VerbsProgress; flight: Flight; onHome: () => void; onRush: () => void }) {
  const { flown, took, verb } = tally;
  const stars = starsOf(flown), hard = hardest(took), quick = quicker(took, hard, verb ? 1 : 2);
  const [seen, setSeen] = useState(false); // the islands
  useEffect(() => {
    flight.rest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!seen) return;
    const beats = [0, 1, 2].slice(0, stars).map((i) => setTimeout(() => flight.band?.fx("gold", 0.3 + i * 0.08, { rate: 1 + i * 0.122 }), 250 + i * 260));
    return () => beats.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen]);
  return (
    <>
      <Grew flight={flight} before={before} now={p} onEnd={() => setSeen(true)} />
      <p className="fw-cranes high"><Crane /><b>{cranes(p)}</b></p>
      {seen && <div className="fw-foot">
        <div className="fw-card done">
          <div className="fw-star3" aria-label={`${stars} 颗星`}>{[1, 2, 3].map((i) => <Star key={i} on={i <= stars} i={i} />)}</div>
          {verb && (
            <button className="fw-took new" onClick={() => sayText(verb.src)}>
              <i>新词</i><span className="kg-ja" lang="ja"><Tiles src={verb.src} /></span><small lang="zh-Hans">{verb.zh}</small>
            </button>
          )}
          {quick.map((t) => <TookRow key={t.v.id + t.form} t={t} as={t.was ? "变快" : "最快"} />)}
          {hard && <TookRow t={hard} as={hard.right ? "最慢" : "易错"} />}
        </div>
        <button className="fw-go" onClick={onHome}>完成</button>
        <button className="fw-text" onClick={onRush}>60 秒连发</button>
      </div>}
    </>
  );
}
function TookRow({ t, as }: { t: Took; as: "变快" | "最快" | "最慢" | "易错" }) {
  const s = made(t);
  return (
    <button className={`fw-took ${as === "易错" ? "bad" : as === "最慢" ? "slow" : "good"}`} onClick={() => sayText(s.src)}>
      <i>{as}</i>
      <span className="kg-ja" lang="ja"><Form s={s} tone="ok" /></span>
      <small>{as === "易错" || t.ms === null ? <span lang="zh-Hans">{t.v.zh.replace(/\(.*?\)/, "")}</span> : <>{as === "变快" && <>{secs(t.was)} <u>→</u> </>}<b>{secs(t.ms)}</b> 秒</>}</small>
    </button>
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
