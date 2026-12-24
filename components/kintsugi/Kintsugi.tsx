"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ROOT, ROOT_LIST } from "@/content/kintsugi-roots";
import { GOLD, answerOf, levelOf, type Item, type Progress, type RootId } from "@/lib/kintsugi-model";
import {
  askAdd, countDay, countMet, countProduced, countRoot, flashDeck, goldIn, inRoot, isDue, sitting, todaysRoot, useShop,
  type Card, type Flash, type Shop,
} from "@/lib/client/kintsugi";
import { confetti, sfx, verdict } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import { readSilent, writeSilent } from "@/lib/client/silent";
import { Catch, Core, Heard, Own, PairCard, Same, SayCard, Teach, hear, warm, type Outcome, type Piece } from "./Cards";
import Ja from "./Ja";
import { Cross, Ring, Tick } from "./Signs";
import Vessel from "./Vessel";

type View = { v: "home" } | { v: "root"; root: RootId } | { v: "sit"; root: RootId; cards: Card[]; from: Record<string, number> } | { v: "done"; root: RootId; from: Record<string, number>; ids: string[] } | { v: "flash" } | { v: "add" };

const levels = (items: Item[], p: Progress) => items.map((i) => levelOf(p.m[i.id]));

// 错题本: every mistake is a crack in a piece of pottery, every piece one cause. A sitting works on one
// cause; what was said right in a new sentence is mended, and after three such days the crack is gold.
export default function Kintsugi() {
  const shop = useShop();
  const { items, progress, ready, error } = shop;
  const [view, setView] = useState<View>({ v: "home" });

  // The phone's back button goes home from any of the inner screens instead of leaving.
  const go = (v: View) => {
    if (view.v === "home" && v.v !== "home") history.pushState({ kg: 1 }, "");
    stopAudio();
    setView(v);
    window.scrollTo(0, 0);
  };
  const home = () => (view.v === "home" ? undefined : history.back());
  useEffect(() => {
    const back = () => {
      stopAudio();
      setView({ v: "home" });
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      stopAudio();
    };
  }, []);

  const start = (root: RootId) => {
    unlock();
    const cards = sitting(items, progress, root);
    go({ v: "sit", root, cards, from: Object.fromEntries(items.map((i) => [i.id, levelOf(progress.m[i.id])])) });
  };

  if (!ready) return <main className="kg"><div className="kg-load"><Vessel kind="teabowl" glaze={10} levels={[0, 0, 0]} size={120} /></div></main>;
  if (!items.length)
    return (
      <main className="kg">
        <div className="kg-load">
          <Vessel kind="teabowl" glaze={10} levels={[]} size={150} />
          <button className="kg-go" onClick={error ? shop.reload : () => go({ v: "add" })}>{error || "加一句说错的话"}</button>
        </div>
      </main>
    );

  if (view.v === "sit") return <Sit key={view.root + view.cards.length} view={view} shop={shop} onClose={home} onDone={(ids) => setView({ v: "done", root: view.root, from: view.from, ids })} />;
  if (view.v === "done") return <Done view={view} shop={shop} onHome={home} onFlash={() => setView({ v: "flash" })} />;
  if (view.v === "flash") return <FlashRound shop={shop} onClose={home} />;
  if (view.v === "add") return <Add shop={shop} onClose={home} onRoot={(root) => setView({ v: "root", root })} />;
  if (view.v === "root") return <RootPage root={view.root} shop={shop} onClose={home} onStart={() => start(view.root)} />;

  const today = todaysRoot(items, progress)!;
  const r = ROOT[today];
  const mine = inRoot(items, today);
  return (
    <main className="kg kg-home">
      <header className="kg-head">
        <Link href="/speak" className="kg-back" aria-label="日语练习">←</Link>
        <h1>错题本</h1>
        <button className="kg-plus" aria-label="加一句说错的话" onClick={() => go({ v: "add" })}>＋</button>
      </header>
      <section className="kg-hero">
        <button className="kg-piece" onClick={() => go({ v: "root", root: today })} aria-label={`${r.name}，${mine.length} 处错`}>
          <Vessel kind={r.vessel} glaze={r.glaze} levels={levels(mine, progress)} size={248} />
          <b lang={/[ぁ-ん動]/.test(r.name) ? "ja" : "zh-Hans"}>{r.name}</b>
          <Count items={mine} p={progress} />
        </button>
        <button className="kg-go" onClick={() => start(today)}>开始</button>
      </section>
      <section className="kg-shelf">
        {ROOT_LIST.filter((x) => x.id !== today && items.some((i) => i.root === x.id)).map((x) => {
          const its = inRoot(items, x.id);
          const due = its.some((i) => isDue(progress, i.id));
          return (
            <button key={x.id} onClick={() => go({ v: "root", root: x.id })}>
              <Vessel kind={x.vessel} glaze={x.glaze} levels={levels(its, progress)} size={96} />
              <b>{x.name}{due && <i className="kg-due" aria-label="该复习了" />}</b>
              <Count items={its} p={progress} />
            </button>
          );
        })}
      </section>
      <div className="kg-more">
        <button className="kg-flashin" onClick={() => { unlock(); go({ v: "flash" }); }}>
          <b>⚡ 快闪 45 秒</b>
          {!!progress.rush && <span>最高 {progress.rush}</span>}
        </button>
        <Link className="kg-flashin" href="/verbs?from=kintsugi"><b>🎹 动词琴</b></Link>
      </div>
    </main>
  );
}

// How many of its cracks are gold.
const Count = ({ items, p }: { items: Item[]; p: Progress }) => (
  <span className="kg-count" aria-label={`补好 ${goldIn(items, p)}，共 ${items.length}`}>
    <i className={goldIn(items, p) ? "on" : ""} />
    {goldIn(items, p)} / {items.length}
  </span>
);

// Lacquer once, twice, gold: one step for each day it was said right.
const Coats = ({ level }: { level: number }) => (
  <span className="kg-coats" aria-label={level >= GOLD ? "补好了" : `${level} / ${GOLD}`}>
    {[1, 2, 3].map((k) => <i key={k} className={level >= GOLD ? "gold" : level >= k ? "on" : ""} />)}
  </span>
);

// ---- One cause: its image, its mistakes ----
function RootPage({ root, shop, onClose, onStart }: { root: RootId; shop: Shop; onClose: () => void; onStart: () => void }) {
  const { items, progress } = shop;
  const r = ROOT[root];
  const mine = inRoot(items, root);
  const met = !!progress.roots[root]?.met;
  const [open, setOpen] = useState("");
  return (
    <main className="kg kg-rootpage">
      <header className="kg-head">
        <button className="kg-back" aria-label="返回" onClick={onClose}>←</button>
        <h1>{r.name}</h1>
      </header>
      {met ? <div className="kg-imgcard"><Core root={root} /></div> : <div className="kg-center"><Vessel kind={r.vessel} glaze={r.glaze} levels={levels(mine, progress)} size={190} /></div>}
      <div className="kg-list">
        {mine.map((i) => (
          <button key={i.id} className={open === i.id ? "open" : ""} onClick={() => { unlock(); setOpen(open === i.id ? "" : i.id); if (open !== i.id) hear(i.right); }}>
            <Ja src={answerOf(i.said)} tone="bad" />
            <Ja src={answerOf(i.right)} tone="ok" />
            {open === i.id && <><p className="kg-zh" lang="zh-Hans">{i.zh}</p><p className="kg-why" lang="zh-Hans">{i.why}</p></>}
            <Coats level={levelOf(progress.m[i.id])} />
          </button>
        ))}
      </div>
      <div className="kg-dock stick"><button className="kg-go" onClick={onStart}>练这个</button></div>
    </main>
  );
}

// ---- A sitting ----
function Sit({ view, shop, onClose, onDone }: { view: Extract<View, { v: "sit" }>; shop: Shop; onClose: () => void; onDone: (ids: string[]) => void }) {
  const { items, update } = shop;
  const [cards, setCards] = useState(view.cards);
  const [pos, setPos] = useState(0);
  const [silent, setSilent] = useState(false);
  const made = useRef<string[]>([]); // produced this sitting, first go counted
  const counted = useRef(-1);
  const [was, setWas] = useState<{ pos: number; level: number } | null>(null); // the crack before this card
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const card = cards[pos];

  useEffect(() => setSilent(readSilent()), []);
  // With the keyboard up, the card fits in what's left above it, so the sentence to say stays in sight.
  const [room, setRoom] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      const keys = window.innerHeight - vv.height > 120;
      setRoom(keys ? vv.height : null);
      if (keys) window.scrollTo(0, 0);
    };
    vv.addEventListener("resize", fit);
    return () => vv.removeEventListener("resize", fit);
  }, []);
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

  function done(o: Outcome) {
    if (counted.current === pos) return;
    counted.current = pos;
    if ("id" in card) setWas({ pos, level: levelOf(shop.progress.m[card.id]) });
    update((p) => {
      let q = countDay(p, { cards: 1, right: o.right ? 1 : 0 });
      if (card.k === "catch") q = countMet(q, card.id);
      if (card.k === "same") q = countRoot(q, card.root);
      if (o.produced && "id" in card) {
        const before = levelOf(q.m[card.id]);
        q = countProduced(q, card.id, o.right, !made.current.includes(card.id));
        if (levelOf(q.m[card.id]) >= GOLD && before < GOLD) q = countDay(q, { gold: 1 });
      }
      return q;
    });
    if (o.produced && "id" in card) {
      const id = card.id;
      const it = byId.get(id)!;
      if (!made.current.includes(id)) made.current.push(id);
      // Missed: the same point comes back at the end in another sentence, so the sitting ends on a right one.
      if (!o.right && it.says.length > 1 && !cards.some((c) => c.k === "say" && c.id === id && c.again)) {
        const i = card.k === "say" ? (card.i + 1) % it.says.length : 0;
        setCards((cs) => [...cs, { k: "say", id, i, again: true }]);
      }
    }
  }
  function next() {
    stopAudio();
    window.scrollTo(0, 0);
    if (pos + 1 < cards.length) return setPos(pos + 1);
    update((p) => countRoot(p, view.root));
    onDone(made.current);
  }

  const common = { silent, done, next };
  const item = "id" in card ? byId.get(card.id)! : undefined;
  const near = item ? inRoot(items, item.root) : [];
  const now = levels(near, shop.progress);
  const focus = near.findIndex((i) => i.id === item?.id);
  const piece: Piece | undefined = item && { root: item.root, focus, levels: now, from: now.map((l, k) => (k === focus && was?.pos === pos ? was.level : l)) };
  return (
    <main className={`kg kg-sit${room ? " tight" : ""}`} style={room ? { height: room, minHeight: 0 } : undefined}>
      <header className="kg-bar">
        <button className="kg-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <CrackBar at={(pos + (counted.current === pos ? 1 : 0)) / cards.length} />
        <button className={`kg-silent${silent ? " on" : ""}`} aria-pressed={silent} onClick={() => { writeSilent(!silent); setSilent(!silent); }}>
          {silent ? "不出声" : "出声"}
        </button>
      </header>
      <div className={`kg-card k-${card.k}`} key={pos}>
        {card.k === "heard" && <Heard card={card} item={item!} {...common} />}
        {card.k === "catch" && <Catch card={card} item={item!} {...common} />}
        {card.k === "same" && <Same card={card} items={card.ids.map((i) => byId.get(i)!)} {...common} />}
        {card.k === "pair" && <PairCard card={card} {...common} />}
        {card.k === "say" && <SayCard card={card} item={item!} piece={piece} {...common} />}
        {card.k === "own" && <Own card={card} item={item!} piece={piece} {...common} />}
        {card.k === "teach" && <Teach card={card} item={item!} {...common} />}
      </div>
    </main>
  );
}

// How far along, as one crack filling with gold.
function CrackBar({ at }: { at: number }) {
  const d = "M2 13L24 8L41 15L66 9L84 14L103 6L126 15L149 10L170 16L193 8L214 14L238 9L258 15L282 8L298 12";
  return (
    <svg className="kg-crackbar" viewBox="0 0 300 22" preserveAspectRatio="none" role="progressbar" aria-valuenow={Math.round(at * 100)} aria-label="进度">
      <path d={d} fill="none" stroke="#c3ccd4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <path d={d} pathLength={1} fill="none" stroke="#c48f22" strokeWidth="4" strokeLinejoin="round" strokeDasharray="1 1" style={{ strokeDashoffset: 1 - at }} />
    </svg>
  );
}

// ---- The end: today's cracks being filled ----
function Done({ view, shop, onHome, onFlash }: { view: Extract<View, { v: "done" }>; shop: Shop; onHome: () => void; onFlash: () => void }) {
  const { items, progress } = shop;
  const r = ROOT[view.root];
  const mine = inRoot(items, view.root);
  const made = view.ids.map((id) => items.find((i) => i.id === id)!).filter(Boolean);
  const up = made.filter((i) => levelOf(progress.m[i.id]) > (view.from[i.id] ?? 0));
  const gold = up.filter((i) => levelOf(progress.m[i.id]) >= GOLD).length;
  useEffect(() => {
    if (up.length) setTimeout(() => sfx("win"), 500);
    if (gold) setTimeout(() => confetti(70), 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main className="kg kg-done">
      <div className="kg-center">
        <Vessel kind={r.vessel} glaze={r.glaze} levels={levels(mine, progress)} from={mine.map((i) => view.from[i.id] ?? 0)} size={250} />
        <h1>{gold ? `金缮 ${gold} 处` : up.length ? `今天补了 ${up.length} 处` : "明天再补"}</h1>
      </div>
      <div className="kg-list">
        {made.map((i) => (
          <button key={i.id} onClick={() => hear(i.right)}>
            <Ja src={answerOf(i.right)} tone="ok" />
            <Coats level={levelOf(progress.m[i.id])} />
          </button>
        ))}
      </div>
      <div className="kg-dock stick">
        <button className="kg-go" onClick={onHome}>完成</button>
        <div className="kg-alt"><button onClick={onFlash}>⚡ 快闪 45 秒</button></div>
      </div>
    </main>
  );
}

// ---- 快闪: right or not? ----
const FLASH_MS = 45_000;
function FlashRound({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const [deck, setDeck] = useState<Flash[]>(() => flashDeck(shop.items, shop.progress));
  const [k, setK] = useState(0);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(FLASH_MS);
  const [slip, setSlip] = useState<Flash | null>(null);
  const [missed, setMissed] = useState<Flash[]>([]);
  const [dx, setDx] = useState(0);
  const from = useRef<number | null>(null);
  const over = left <= 0 || k >= deck.length;
  const best = useRef(shop.progress.rush ?? 0);

  // The clock stops while a slip is being looked at.
  useEffect(() => {
    if (over || slip) return;
    const t = setInterval(() => setLeft((l) => l - 100), 100);
    return () => clearInterval(t);
  }, [over, slip]);
  useEffect(() => {
    if (!over) return;
    if (score > best.current) {
      sfx("win");
      confetti(60);
      shop.update((p) => ({ ...p, rush: score }));
    } else sfx("stamp");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  function answer(ok: boolean) {
    if (over || slip) return;
    setDx(0);
    const f = deck[k];
    if (ok === f.ok) {
      verdict("right", true, false);
      sfx("tick");
      setScore((s) => s + 1);
      setK(k + 1);
    } else {
      verdict("wrong", false, false);
      setMissed((m) => [...m, f]);
      setSlip(f);
    }
  }
  function again() {
    best.current = Math.max(best.current, score);
    setDeck(flashDeck(shop.items, shop.progress));
    setK(0);
    setScore(0);
    setMissed([]);
    setSlip(null);
    setLeft(FLASH_MS);
  }

  if (over)
    return (
      <main className="kg kg-done">
        <div className="kg-center kg-score">
          <b>{score}</b>
          <span>最高 {Math.max(best.current, score)}</span>
        </div>
        <div className="kg-list">
          {missed.map((f, i) => (
            <button key={i} onClick={() => hear(f.right)}>
              {!f.ok && <Ja src={answerOf(f.src)} tone="bad" />}
              <Ja src={answerOf(f.right)} tone="ok" />
            </button>
          ))}
        </div>
        <div className="kg-dock stick">
          <button className="kg-go" onClick={again}>再来一次</button>
          <div className="kg-alt"><button onClick={onClose}>完成</button></div>
        </div>
      </main>
    );
  const f = deck[k];
  return (
    <main className="kg kg-sit kg-flash">
      <header className="kg-bar">
        <button className="kg-x" aria-label="结束" onClick={onClose}><Cross /></button>
        <div className="kg-time" role="timer"><i style={{ width: `${(left / FLASH_MS) * 100}%` }} /></div>
        <b className="kg-pts">{score}</b>
      </header>
      <div className="kg-card">
        <div className="kg-mid">
          <h2 className="kg-q">这句对吗？</h2>
          <div
            key={k}
            className={`kg-flip${slip ? " slip" : ""}`}
            style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 22}deg)`, transition: "none" } : undefined}
            onPointerDown={(e) => { if (!slip) { from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }}
            onPointerMove={(e) => from.current !== null && setDx(e.clientX - from.current)}
            onPointerUp={() => { if (from.current !== null) { from.current = null; if (Math.abs(dx) > 70) answer(dx > 0); else setDx(0); } }}
            onPointerCancel={() => { from.current = null; setDx(0); }}
          >
            {dx > 30 && <em className="o"><Ring /></em>}
            {dx < -30 && <em className="x"><Cross /></em>}
            {slip && !slip.ok ? (
              <>
                <Ja src={answerOf(slip.src)} tone="bad" className="was" />
                <Ja src={answerOf(slip.right)} tone="ok" className="big center" />
              </>
            ) : (
              <Ja src={answerOf(f.src)} tone={slip ? "ok" : undefined} className="big center" />
            )}
            <p className="kg-zh" lang="zh-Hans">{f.zh}</p>
          </div>
        </div>
        <div className="kg-dock">
          {slip ? (
            <button className="kg-go" onClick={() => { setSlip(null); setK(k + 1); }}>继续</button>
          ) : (
            <div className="kg-ox">
              <button className="x" aria-label="不对" onClick={() => answer(false)}><Cross /></button>
              <button className="o" aria-label="对" onClick={() => answer(true)}><Ring /></button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

// ---- ＋ ----
function Add({ shop, onClose, onRoot }: { shop: Shop; onClose: () => void; onRoot: (r: RootId) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [made, setMade] = useState<Item[]>([]);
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
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      setBusy(false);
    }
  }
  const first = made[0];
  if (first) {
    const r = ROOT[first.root];
    const its = inRoot(shop.items, first.root);
    return (
      <main className="kg kg-done">
        <div className="kg-center">
          <Vessel kind={r.vessel} glaze={r.glaze} levels={levels(its, shop.progress)} size={210} />
          <h1>{r.name}</h1>
        </div>
        <div className="kg-list">
          {made.map((i) => (
            <button key={i.id} className="open" onClick={() => hear(i.right)}>
              <Ja src={answerOf(i.said)} tone="bad" />
              <Ja src={answerOf(i.right)} tone="ok" />
              <p className="kg-why" lang="zh-Hans">{i.why}</p>
            </button>
          ))}
        </div>
        <div className="kg-dock stick">
          <button className="kg-go" onClick={() => onRoot(first.root)}>去练</button>
          <div className="kg-alt"><button onClick={onClose}>完成</button></div>
        </div>
      </main>
    );
  }
  return (
    <main className="kg">
      <header className="kg-head">
        <button className="kg-back" aria-label="返回" onClick={onClose}>←</button>
        <h1>加一句</h1>
      </header>
      <textarea className="kg-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="说错的那句日语" aria-label="说错的那句日语" maxLength={400} rows={4} disabled={busy} />
      {error && <p className="kg-err">{error}</p>}
      {ok && <p className="kg-okline" lang="zh-Hans"><Tick /> {ok}</p>}
      <div className="kg-dock stick">
        {busy ? (
          <div className="kg-wait" role="status" aria-label="正在看"><i /><i /><i /></div>
        ) : (
          <button className="kg-go" disabled={!text.trim()} onClick={add}>加入</button>
        )}
      </div>
    </main>
  );
}
