"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ROOT, ROOT_LIST } from "@/content/kintsugi-roots";
import { GOLD, answerOf, jstToday, levelOf, type Item, type Progress, type RootId } from "@/lib/kintsugi-model";
import {
  askAdd, countDay, countMet, countProduced, countRoot, flashDeck, goldIn, inRoot, isDue, sitting, todaysRoot, useShop,
  type Card, type Flash, type Shop,
} from "@/lib/client/kintsugi";
import { renewAudio } from "@/lib/client/audio";
import { sfx, verdict } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import type { Season } from "@/lib/world/light";
import type { Mending, Shelf } from "@/lib/world/mending";
import { musicOn } from "@/lib/world/music";
import { songFor, type Song } from "@/lib/world/songs";
import { Catch, Core, Heard, Own, PairCard, Same, SayCard, Teach, hear, wait, warm, type Outcome } from "./Cards";
import CutRun from "./CutRun";
import { glide } from "./glide";
import Ja from "./Ja";
import { Cross, Tick } from "./Signs";

type View =
  | { v: "home" }
  | { v: "root"; root: RootId }
  | { v: "sit"; root: RootId; cards: Card[]; from: Record<string, number>; song: Song }
  | { v: "done"; root: RootId; from: Record<string, number>; ids: string[] }
  | { v: "flash"; n: number }
  | { v: "add" };

// The hour each cause has its lake in.
const LIGHT: Record<RootId, Season> = { nide: "haru", gawo: "aki", hawa: "natsu", mod: "fuyu", clause: "yoi", form: "haru", mada: "ten", view: "aki", tone: "fuyu", word: "natsu", sound: "ten" };
const levels = (items: Item[], p: Progress) => items.map((i) => levelOf(p.m[i.id]));

// A song a sitting, one after the other.
const TUNE = "kintsugi:tune";
function nextSong(): Song {
  let n = 1;
  try {
    n = Number(localStorage.getItem(TUNE) ?? 1);
    localStorage.setItem(TUNE, String(n + 1));
  } catch {}
  return songFor(n, jstToday());
}

// 言灵金缮: every cause of mistakes is one great broken vessel over a lake at night, every mistake some of its
// shards. Said right in a new sentence the shards fly home; after three such days the cracks are gold.
export default function Kintsugi() {
  const shop = useShop();
  const { items, progress, ready, error } = shop;
  const [view, setView] = useState<View>({ v: "home" });
  const [flight, setFlight] = useState<Mending | null>(null);
  const [fail, setFail] = useState(false);
  const [front, setFront] = useState<RootId | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);

  useEffect(() => {
    let f: Mending | null = null, off = false;
    void import("@/lib/world/mending")
      .then(({ Mending }) => {
        if (off || !host.current) return;
        f = new Mending(host.current);
        (window as unknown as { __flight?: Mending }).__flight = f;
        setFlight(f);
      })
      .catch(() => setFail(true));
    return () => {
      off = true;
      f?.destroy();
    };
  }, []);

  // With the keyboard up, the page ends where it begins.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      const kb = innerHeight - vv.height > 120 ? innerHeight - vv.height : 0;
      page.current?.style.setProperty("--kb", `${kb}px`);
      page.current?.classList.toggle("typing", kb > 0);
      if (kb) window.scrollTo(0, 0);
    };
    vv.addEventListener("resize", fit);
    return () => vv.removeEventListener("resize", fit);
  }, []);

  // The phone's back button goes home from any of the inner screens instead of leaving.
  const go = (v: View) => {
    if (view.v === "home" && v.v !== "home") history.pushState({ kg: 1 }, "");
    stopAudio();
    setView(v);
  };
  const home = () => (view.v === "home" ? undefined : history.back());
  const now = useRef({ items, progress, view });
  now.current = { items, progress, view };
  useEffect(() => {
    const back = () => {
      stopAudio();
      // After a sitting the next cause comes to the front.
      const { items, progress, view } = now.current;
      if (view.v === "done" || view.v === "sit") setFront(todaysRoot(items, progress));
      setView({ v: "home" });
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      stopAudio();
    };
  }, []);

  const here = useMemo(() => ROOT_LIST.filter((r) => items.some((i) => i.root === r.id)), [items]);
  const at = front && here.some((r) => r.id === front) ? front : ready ? todaysRoot(items, progress) : null;
  const quiet = view.v === "home" || view.v === "root" || view.v === "add";
  useEffect(() => {
    if (!flight || !quiet || !at) return;
    flight.shelf(here.map((r): Shelf => ({ id: r.id, kind: r.vessel, levels: levels(inRoot(items, r.id), progress), light: LIGHT[r.id] })), at);
    flight.face(at);
  }, [flight, quiet, here, items, progress, at]);
  useEffect(() => {
    if (!flight || !quiet) return;
    flight.quietDown();
    flight.homeward();
  }, [flight, quiet]);
  useEffect(() => {
    if (flight && (view.v === "root" || view.v === "home")) flight.view(view.v === "root" ? 1 : 0);
  }, [flight, view.v]);

  useEffect(() => {
    if (!flight) return;
    const fit = () => flight.above(page.current?.querySelector(".kt-dock .it")?.getBoundingClientRect().top ?? null);
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [flight, view.v, at]);

  const wake = () => {
    unlock();
    renewAudio();
  };
  const start = (root: RootId) => {
    wake();
    setFront(root);
    go({ v: "sit", root, cards: sitting(items, progress, root), from: Object.fromEntries(items.map((i) => [i.id, levelOf(progress.m[i.id])])), song: nextSong() });
  };
  const flash = () => {
    wake();
    go({ v: "flash", n: Date.now() });
  };

  // At home the ring turns under the finger, and a vessel touched comes to the front or opens.
  const drag = useRef<{ id: number; x: number; x0: number; y0: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (view.v === "home") drag.current = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !flight) return;
    flight.swing(e.clientX - d.x);
    d.x = e.clientX;
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !flight || view.v !== "home") return;
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 9) return setFront(flight.swung() as RootId);
    flight.swung();
    const id = flight.touchPot(e.clientX, e.clientY) as RootId | null;
    if (!id) return;
    if (id === at) go({ v: "root", root: id });
    else setFront(id);
  };
  const step = (d: 1 | -1) => at && setFront(here[(here.findIndex((r) => r.id === at) + d + here.length) % here.length].id);

  return (
    <main ref={page} className={`kt at-${view.v}`}>
      <div ref={host} className={`kt-scene${flight && (!ready || at || !items.length) ? " on" : ""}`} />
      <div className="kt-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { flight?.swung(); drag.current = null; }} />
      {fail && <p className="kt-err">画面没能打开，请刷新一次</p>}
      {view.v === "home" && (
        <Home
          flight={flight} at={at} n={here.length} items={items} p={progress} ready={ready && !!flight} error={error}
          onReload={shop.reload} onStep={step} onOpen={() => at && go({ v: "root", root: at })} onStart={() => at && start(at)} onFlash={flash} onAdd={() => go({ v: "add" })}
        />
      )}
      {view.v === "root" && <RootPage root={view.root} shop={shop} onClose={home} onStart={() => start(view.root)} />}
      {view.v === "add" && <Add shop={shop} onClose={home} onRoot={(root) => { setFront(root); setView({ v: "root", root }); }} />}
      {view.v === "sit" && flight && <Sit key={view.song.id + view.root + view.cards.length} view={view} shop={shop} flight={flight} onClose={home} onDone={(ids) => setView({ v: "done", root: view.root, from: view.from, ids })} />}
      {view.v === "done" && <Done view={view} shop={shop} onHome={home} onFlash={() => { wake(); setView({ v: "flash", n: Date.now() }); }} />}
      {view.v === "flash" && flight && <FlashRound key={view.n} shop={shop} flight={flight} onClose={home} onAgain={() => { wake(); setView({ v: "flash", n: Date.now() }); }} />}
    </main>
  );
}

// How many of its cracks are gold.
const Count = ({ items, p }: { items: Item[]; p: Progress }) => (
  <span className="kt-count" aria-label={`补好 ${goldIn(items, p)}，共 ${items.length}`}><i />{goldIn(items, p)} / {items.length}</span>
);
// Lacquer once, twice, gold: one step for each day it was said right.
const Coats = ({ level, was = level }: { level: number; was?: number }) => (
  <span className="kt-coats" aria-label={level >= GOLD ? "补好了" : `${level} / ${GOLD}`}>
    {[1, 2, 3].map((k) => <i key={k} className={`${level >= GOLD ? "gold" : level >= k ? "on" : ""}${level >= k && was < k ? " new" : ""}`} />)}
  </span>
);
const Name = ({ root }: { root: RootId }) => <b lang={/[ぁ-ん]/.test(ROOT[root].name) ? "ja" : "zh-Hans"}>{ROOT[root].name}</b>;

function Home({ flight, at, n, items, p, ready, error, onReload, onStep, onOpen, onStart, onFlash, onAdd }: {
  flight: Mending | null; at: RootId | null; n: number; items: Item[]; p: Progress; ready: boolean; error: string;
  onReload: () => void; onStep: (d: 1 | -1) => void; onOpen: () => void; onStart: () => void; onFlash: () => void; onAdd: () => void;
}) {
  const [music, setMusic] = useState(true);
  useEffect(() => setMusic(musicOn()), []);
  const mine = at ? inRoot(items, at) : [], due = mine.some((i) => isDue(p, i.id));
  return (
    <>
      <header className="kt-bar">
        <Link href="/speak" className="kt-ico" aria-label="返回">←</Link>
        <h1 className="kt-title">言灵金缮</h1>
        <button className={`kt-ico tune${music ? "" : " off"}`} aria-pressed={music} aria-label="音乐" onClick={() => { renewAudio(); void flight?.sound(); flight?.setMusic(!music); setMusic(!music); }}>♪</button>
      </header>
      <div className="kt-dock">
        {at && (
          <div className="kt-name">
            {n > 1 && <button aria-label="前一件" onClick={() => onStep(-1)}>‹</button>}
            <button className="it" onClick={onOpen}><Name root={at} />{due && <i className="due" aria-label="该复习了" />}<Count items={mine} p={p} /></button>
            {n > 1 && <button aria-label="后一件" onClick={() => onStep(1)}>›</button>}
          </div>
        )}
        {items.length || !ready ? <button className="kt-go" disabled={!ready || !at} onClick={onStart}>开始</button> : <button className="kt-go" onClick={error ? onReload : onAdd}>{error || "加一句说错的话"}</button>}
        <div className="kt-three">
          <button onClick={onFlash} disabled={!ready || !items.length}><b>连斩 45 秒</b>{!!p.rush && <span>最高 {p.rush}</span>}</button>
          <Link href="/verbs?from=kintsugi"><b>言灵千羽</b></Link>
          <button onClick={onAdd} disabled={!ready} aria-label="加一句说错的话"><b className="plus">＋</b></button>
        </div>
      </div>
    </>
  );
}

// ---- One cause: its image, its mistakes ----
function RootPage({ root, shop, onClose, onStart }: { root: RootId; shop: Shop; onClose: () => void; onStart: () => void }) {
  const { items, progress } = shop;
  const mine = inRoot(items, root);
  const [open, setOpen] = useState("");
  return (
    <div className="kt-page half">
      <button className="kt-ico away" aria-label="返回" onClick={onClose}>←</button>
      <div className="kt-gap" onClick={onClose} />
      <div className="kt-leaf">
        <h2><Name root={root} /><Count items={mine} p={progress} /></h2>
        {!!progress.roots[root]?.met && <Core root={root} />}
        <Mistakes list={mine.map((i) => ({ i, level: levelOf(progress.m[i.id]) }))} open={open} onOpen={setOpen} />
        <div className="kt-stick"><button className="kt-go" onClick={onStart}>开始</button></div>
      </div>
    </div>
  );
}
function Mistakes({ list, open, onOpen, all }: { list: { i: Item; level: number; was?: number }[]; open: string; onOpen: (id: string) => void; all?: boolean }) {
  return (
    <div className="kt-list">
      {list.map(({ i, level, was }) => (
        <button key={i.id} aria-expanded={open === i.id} onClick={() => { unlock(); onOpen(open === i.id ? "" : i.id); if (open !== i.id) void hear(i.right); }}>
          <span>
            {!all && <Ja src={answerOf(i.said)} tone="bad" />}
            <Ja src={answerOf(i.right)} tone="ok" />
            {open === i.id && <><span className="kt-zh" lang="zh-Hans">{i.zh}</span><span className="kt-why" lang="zh-Hans">{i.why}</span></>}
          </span>
          <Coats level={level} was={was} />
        </button>
      ))}
    </div>
  );
}

// ---- A sitting ----
const RUN_AT = 4; // right in a row before the vessel throws a few at us
function Sit({ view, shop, flight, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; flight: Mending; onClose: () => void; onDone: (ids: string[]) => void }) {
  const { items, update } = shop;
  const [cards, setCards] = useState(view.cards);
  const [pos, setPos] = useState(0);
  const [ready, setReady] = useState(false);
  const [last, setLast] = useState(false);
  const [silent, setSilent] = useState(false);
  const [combo, setCombo] = useState(0);
  const [burst, setBurst] = useState<Flash[] | null>(null);
  const burstBy = useRef(false);
  const made = useRef<string[]>([]); // produced this sitting, first go counted
  const counted = useRef(-1);
  const before = useRef<{ p: Progress; cards: Card[]; made: string[] } | null>(null);
  const alive = useRef(true);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const card = cards[pos], item = "id" in card ? byId.get(card.id)! : undefined;

  useEffect(() => {
    alive.current = true;
    setSilent(readSilent());
    flight.begin(view.root);
    void flight.play(view.song, view.cards.length + 1);
    const t = setTimeout(() => setReady(true), 1500);
    return () => {
      alive.current = false;
      clearTimeout(t);
      flight.bear(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  // The next cards' voices, fetched while this one is being thought about.
  useEffect(() => {
    warm(
      cards.slice(pos, pos + 3).flatMap((c) => {
        const it = "id" in c ? byId.get(c.id) : undefined;
        if (c.k === "say" && it) return [it.says[c.i]?.ja ?? it.right];
        if (c.k === "own" && it) return [it.ask.ja];
        if (c.k === "pair") return [ROOT[c.root].pairs[c.i][c.b ? "b" : "a"]];
        return it ? [...(c.k === "heard" ? [it.said] : []), it.right] : [];
      }),
    );
  }, [pos, cards, byId]);

  function done(o: Outcome): number {
    if (counted.current === pos) return 0;
    counted.current = pos;
    before.current = { p: shop.progress, cards, made: [...made.current] };
    const was = item ? levelOf(shop.progress.m[item.id]) : 0;
    const p = update((p) => {
      let q = countDay(p, { cards: 1, right: o.right ? 1 : 0 });
      if (card.k === "catch") q = countMet(q, card.id);
      if (card.k === "same") q = countRoot(q, card.root);
      if (o.produced && item) {
        q = countProduced(q, item.id, o.right, !made.current.includes(item.id));
        if (levelOf(q.m[item.id]) >= GOLD && was < GOLD) q = countDay(q, { gold: 1 });
      }
      return q;
    });
    setCombo((c) => (o.right ? c + 1 : 0));
    if (o.produced && item) {
      if (!made.current.includes(item.id)) made.current.push(item.id);
      const m = inRoot(items, item.root).findIndex((i) => i.id === item.id), now = levelOf(p.m[item.id]);
      if (o.right) return flight.mend(m, now);
      flight.no();
      if (now < was) flight.loosen(m, now);
      // Missed: the same point comes back at the end in another sentence, so the sitting ends on a right one.
      if (item.says.length > 1 && !cards.some((c) => c.k === "say" && c.id === item.id && c.again)) {
        const i = card.k === "say" ? (card.i + 1) % item.says.length : 0;
        setCards((cs) => [...cs, { k: "say", id: item.id, i, again: true }]);
      }
      return 0;
    }
    if (o.show === "nod" || (o.right && !o.show)) return flight.nod();
    if (!o.show) flight.no();
    return 0;
  }
  function redo() {
    const b = before.current;
    if (!b) return;
    update(() => b.p);
    setCards(b.cards);
    made.current = b.made;
    counted.current = -1;
    flight.clear();
  }

  function next() {
    stopAudio();
    flight.clear();
    // On a good run, once in a sitting: a handful to cut in the air.
    if (!burstBy.current && combo >= RUN_AT && pos + 1 < cards.length) {
      const known = items.filter((i) => shop.progress.roots[i.root]?.met || shop.progress.m[i.id]?.met);
      if (known.length >= 3) {
        burstBy.current = true;
        return setBurst(flashDeck(known, shop.progress).slice(0, 6));
      }
    }
    onward();
  }
  function onward() {
    setBurst(null);
    if (pos + 1 < cards.length) {
      const c = cards[pos + 1];
      flight.turnTowards("id" in c ? byId.get(c.id)!.root : view.root);
      return setPos(pos + 1);
    }
    const p = update((p) => countRoot(p, view.root));
    setLast(true);
    flight.turnTowards(view.root);
    const secs = flight.dawn(made.current.some((id) => levelOf(p.m[id]) >= GOLD && (view.from[id] ?? 0) < GOLD));
    void wait(secs * 1000).then(() => alive.current && onDone(made.current));
  }

  const common = { flight, silent, done, redo, next };
  return (
    <>
      <header className={`kt-bar${last ? " off" : ""}`}>
        <button className="kt-ico" aria-label="结束" onClick={onClose}><Cross /></button>
        <Crack at={(pos + (counted.current === pos ? 1 : 0)) / cards.length} />
        <button className={`kt-voice${silent ? "" : " on"}`} aria-pressed={!silent} onClick={() => { writeSilent(!silent); setSilent(!silent); }}>{silent ? "不出声" : "出声"}</button>
      </header>
      {combo > 1 && !last && !burst && <p className="kt-combo" key={combo}><b>{combo}</b><span>连对</span></p>}
      {burst && <CutRun flight={flight} deck={burst} onEnd={onward} onAnswer={(ok) => !ok && setCombo(0)} />}
      {ready && !last && !burst && (
        <div key={`${pos}${card.k}`} ref={glide} className={`kt-stage k-${card.k}`}>
          {card.k === "heard" && <Heard card={card} item={item!} {...common} />}
          {card.k === "catch" && <Catch card={card} item={item!} {...common} />}
          {card.k === "same" && <Same card={card} items={card.ids.map((i) => byId.get(i)!)} {...common} />}
          {card.k === "pair" && <PairCard card={card} {...common} />}
          {card.k === "say" && <SayCard card={card} item={item!} {...common} />}
          {card.k === "own" && <Own card={card} item={item!} {...common} />}
          {card.k === "teach" && <Teach card={card} item={item!} {...common} />}
        </div>
      )}
    </>
  );
}

// How far along, as one crack filling with gold.
function Crack({ at }: { at: number }) {
  const d = "M2 13L24 8L41 15L66 9L84 14L103 6L126 15L149 10L170 16L193 8L214 14L238 9L258 15L282 8L298 12";
  return (
    <svg className="kt-crack" viewBox="0 0 300 22" preserveAspectRatio="none" role="progressbar" aria-valuenow={Math.round(at * 100)} aria-label="进度">
      <path d={d} vectorEffect="non-scaling-stroke" />
      <path className="on" d={d} pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: 1 - at }} />
    </svg>
  );
}

// ---- The end: morning, and what was mended ----
function Done({ view, shop, onHome, onFlash }: { view: Extract<View, { v: "done" }>; shop: Shop; onHome: () => void; onFlash: () => void }) {
  const { items, progress } = shop;
  const [open, setOpen] = useState("");
  const made = view.ids.map((id) => items.find((i) => i.id === id)!).filter(Boolean);
  const list = made.map((i) => ({ i, level: levelOf(progress.m[i.id]), was: view.from[i.id] ?? 0 }));
  const up = list.filter((x) => x.level > x.was).length, gold = list.filter((x) => x.level >= GOLD && x.was < GOLD).length;
  return (
    <div className="kt-low done">
      <div className="kt-card end">
        <h2>{gold ? <>金缮 <b>{gold}</b> 处</> : up ? <>今天补了 <b>{up}</b> 处</> : "明天再补"}</h2>
        <Mistakes list={list} open={open} onOpen={setOpen} all />
      </div>
      <button className="kt-go" onClick={onHome}>完成</button>
      <button className="kt-text" onClick={onFlash}>连斩 45 秒</button>
    </div>
  );
}

// ---- 连斩, 45 seconds of it ----
const FLASH_MS = 45_000;
function FlashRound({ shop, flight, onClose, onAgain }: { shop: Shop; flight: Mending; onClose: () => void; onAgain: () => void }) {
  const [deck] = useState<Flash[]>(() => flashDeck(shop.items, shop.progress));
  const [left, setLeft] = useState(FLASH_MS + 1100);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Flash[]>([]);
  const [stop, setStop] = useState(false); // while a slip is looked at
  const [over, setOver] = useState(false);
  const best = useRef(shop.progress.rush ?? 0);
  const end = useCallback(() => setOver(true), []);
  useEffect(() => {
    flight.begin(flight.facing);
    void flight.play(nextSong(), 12);
  }, [flight]);
  useEffect(() => {
    if (over || stop) return;
    const t = setInterval(() => setLeft((l) => l - 100), 100);
    return () => clearInterval(t);
  }, [over, stop]);
  useEffect(() => {
    if (left <= 0) setOver(true);
  }, [left]);
  useEffect(() => {
    if (!over) return;
    flight.mood("happy");
    flight.fx(score > best.current ? "gold" : "wood", 0.7);
    if (score > best.current) shop.update((p) => ({ ...p, rush: score }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const [open, setOpen] = useState(-1);
  if (over)
    return (
      <div className="kt-low done">
        <div className="kt-card end">
          <p className="kt-score"><b>{score}</b><span>最高 {Math.max(best.current, score)}</span></p>
          {missed.length > 0 && (
            <div className="kt-list">
              {missed.map((f, i) => (
                <button key={i} aria-expanded={open === i} onClick={() => { setOpen(open === i ? -1 : i); void hear(f.right); }}>
                  <span>
                    {!f.ok && <Ja src={answerOf(f.src)} tone="bad" />}
                    <Ja src={answerOf(f.right)} tone="ok" />
                    {open === i && <span className="kt-zh" lang="zh-Hans">{f.zh}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="kt-go" onClick={onAgain}>再来一次</button>
        <button className="kt-text" onClick={onClose}>完成</button>
      </div>
    );
  return (
    <>
      <header className="kt-bar">
        <button className="kt-ico" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className="kt-time" role="timer"><i style={{ width: `${Math.min(100, (left / FLASH_MS) * 100)}%` }} /></div>
        <b className="kt-pts" key={score}>{score}</b>
      </header>
      <CutRun flight={flight} deck={deck} running={!stop} onPause={setStop} onEnd={end} onAnswer={(ok, f) => (ok ? setScore((s) => s + 1) : setMissed((m) => [...m, f]))} />
    </>
  );
}

// ---- ＋ ----
function Add({ shop, onClose, onRoot }: { shop: Shop; onClose: () => void; onRoot: (r: RootId) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [made, setMade] = useState<Item[]>([]);
  const [open, setOpen] = useState("");
  async function add() {
    setBusy(true);
    setError("");
    setOk("");
    try {
      const r = await askAdd(text.trim());
      if (r.ok) {
        verdict("right", false, false);
        setOk(r.ok);
      } else {
        sfx("stamp");
        shop.addItems(r.items);
        setMade(r.items);
        setOpen(r.items[0]?.id ?? "");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="kt-page">
      <header className="kt-top"><button className="kt-ico" aria-label="返回" onClick={onClose}>←</button><h2>{made[0] ? <Name root={made[0].root} /> : "加一句"}</h2></header>
      {made[0] ? (
        <>
          <Mistakes list={made.map((i) => ({ i, level: 0 }))} open={open} onOpen={setOpen} />
          <div className="kt-stick"><button className="kt-go" onClick={() => onRoot(made[0].root)}>去练</button></div>
        </>
      ) : (
        <>
          <textarea className="kt-write" value={text} onChange={(e) => setText(e.target.value)} placeholder="说错的那句日语" aria-label="说错的那句日语" maxLength={400} rows={4} disabled={busy} />
          {error && <p className="kt-bad" role="alert">{error}</p>}
          {ok && <p className="kt-good" lang="zh-Hans"><Tick /> {ok}</p>}
          <div className="kt-stick">{busy ? <span className="kt-dots" role="status" aria-label="正在看"><i /><i /><i /></span> : <button className="kt-go" disabled={!text.trim()} onClick={add}>加入</button>}</div>
        </>
      )}
    </div>
  );
}
