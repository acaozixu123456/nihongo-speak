"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ROOT, type Pair } from "@/content/kintsugi-roots";
import { answerOf, bareJa, kanaOf, marksOf, plain, promptOf, rich, type Item, type RootId, type Say, type Tile } from "@/lib/kintsugi-model";
import { askJudge, askStudent, builtRight, quick, shuffle, type Card, type Judged, type Student } from "@/lib/client/kintsugi";
import { renewAudio } from "@/lib/client/audio";
import { buzz, verdict } from "@/lib/client/fx";
import { play, preload, ttsUrl, unlock } from "@/lib/client/player";
import { recordSpeech, wavSeconds } from "@/lib/client/progress";
import { transcribe } from "@/lib/client/recorder";
import { Ear } from "@/lib/client/verbs-ear";
import Info from "@/components/Info";
import type { Mending } from "@/lib/world/mending";
import { Blade, Cord, type Cut, type P2, type Strip } from "./Cord";
import Fig from "./Fig";
import Ja, { Bits } from "./Ja";
import { Cross, Ring, Tick } from "./Signs";

const VOICE = "ja-JP-Nanami:DragonHDLatestNeural|ja-JP-NanamiNeural";
const voiceOf = (text: string) => play(ttsUrl(text, VOICE)).catch(() => {});
export const hear = (src: string) => voiceOf(plain(answerOf(src)));
export const warm = (srcs: string[]) => preload(srcs.map((s) => ttsUrl(plain(answerOf(s)), VOICE)));
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// right: how the card went. produced: a sentence was made, which is what mends. show: what the lake does about it,
// if not what goes with right and wrong.
export type Outcome = { right: boolean; produced?: boolean; show?: "nod" | "none" };
type P<K extends Card["k"]> = {
  card: Extract<Card, { k: K }>;
  item: Item;
  flight: Mending;
  silent: boolean;
  done: (o: Outcome) => number; // the seconds the lake takes over it
  redo: () => void; // the ear had it wrong: as if this card hadn't been counted
  next: () => void;
};

// Whether the card is still there when something slow comes back.
function useLive() {
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => void (live.current = false);
  }, []);
  return live;
}
// The spirit speaks: its mouth moves while the voice is heard.
async function spoken(flight: Mending, voice: Promise<void>) {
  let on = true;
  const move = () => {
    const t = performance.now();
    flight.speak(on ? 0.2 + 0.8 * Math.abs(Math.sin(t / 88) * Math.sin(t / 231)) : 0);
    if (on) requestAnimationFrame(move);
  };
  move();
  await Promise.race([voice, wait(9000)]);
  on = false;
}

const Next = ({ onClick, label = "继续" }: { onClick: () => void; label?: string }) => <button className="kt-go" onClick={onClick}>{label}</button>;
export const Mark = ({ ok, half }: { ok: boolean; half?: boolean }) => (
  <span className={`kt-mark ${ok ? (half ? "half" : "ok") : "bad"}`} role="img" aria-label={ok ? "对" : "错"}>{ok ? <Tick /> : <Cross />}</span>
);
// What someone else said just before, small, above the learner's.
const Before = ({ src }: { src: string }) => {
  const p = promptOf(src);
  return p ? <Ja src={p} className="kt-before" /> : null;
};
const Dots = ({ label }: { label: string }) => <span className="kt-dots" role="status" aria-label={label}><i /><i /><i /></span>;

// For a real "no idea": better than being made to guess. It counts as a miss and shows the right one.
const UNSURE = "?";
const Unsure = ({ onPick }: { onPick: (s: string) => void }) => <button className="kt-text" onClick={() => onPick(UNSURE)}>不确定</button>;

// Choices on paper, one of them right. The right one is always shown in green once something is picked.
function Choices({ list, right, picked, onPick }: { list: string[]; right: string; picked: string | null; onPick: (s: string) => void }) {
  return (
    <div className="kt-choices">
      {list.map((s, i) => (
        <button key={s} style={{ "--i": i } as React.CSSProperties} className={picked ? (s === right ? "ok" : s === picked ? "bad" : "off") : ""} disabled={!!picked} onClick={() => onPick(s)}>
          <span lang="zh-Hans">{s}</span>
          {picked && s === right && <i><Tick /></i>}
          {picked && s === picked && s !== right && <i><Cross /></i>}
        </button>
      ))}
    </div>
  );
}

// ---- What the listener took it for ----
export function Heard({ item, flight, done, next }: P<"heard">) {
  const list = useMemo(() => shuffle(item.heard!), [item]);
  const [picked, setPicked] = useState<string | null>(null);
  const live = useLive();
  useEffect(() => {
    flight.view(2);
    flight.mood("wow", 0.2);
    void hear(item.said);
    return () => flight.view(1);
  }, [flight, item]);
  async function pick(s: string) {
    unlock();
    const right = s === item.heard![0];
    verdict(right ? "right" : "wrong", true);
    buzz(right ? 1 : 2);
    setPicked(s);
    flight.mood(right ? "happy" : "hurt");
    const t = done({ right });
    if (!right) return;
    await wait(t * 1000 + 1700);
    if (live.current) next();
  }
  return (
    <div className="kt-low">
      <div className="kt-card talk">
        <Before src={item.said} />
        <Ja src={answerOf(item.said)} className="big" onClick={() => hear(item.said)} />
      </div>
      <h2 className="kt-q">对方听成了什么？</h2>
      <Choices list={list} right={item.heard![0]} picked={picked} onPick={pick} />
      <div className="kt-foot">{!picked ? <Unsure onPick={pick} /> : picked !== item.heard![0] && <Next onClick={next} />}</div>
    </div>
  );
}

// ---- 斩: the wrong strip is cut out, the right one put in ----
// Finding the wrong part of a sentence with the blade. Shared with 小林's.
function useSlash(src: string, flight: Mending, onHit: () => void) {
  const tiles = useMemo(() => rich(src), [src]);
  const [cuts, setCuts] = useState<Record<number, Cut>>({});
  const [ok, setOk] = useState<number[]>([]); // cut at though nothing was wrong with it
  const hit = Object.keys(cuts).length > 0;
  function slash(id: number, c: Cut, at: P2, el: HTMLElement) {
    if (hit) return;
    unlock();
    void flight.sound();
    if (tiles[id].on) {
      // Its fellow, in a sentence with two wrong parts, goes the same way.
      setCuts(Object.fromEntries(tiles.flatMap((t, i) => (t.on ? [[i, c]] : []))));
      flight.fx("slash", 0.9);
      flight.fx("shard", 0.4, 1.3);
      flight.scatter(...at);
      buzz();
      onHit();
    } else {
      flight.fx("slash", 0.5);
      flight.fx("clang", 0.8, 0.94 + Math.random() * 0.12);
      flight.no({ soft: true });
      el.animate([{ transform: "rotate(0)" }, { transform: "rotate(-9deg)" }, { transform: "rotate(7deg)" }, { transform: "rotate(-4deg)" }, { transform: "rotate(0)" }], { duration: 480, easing: "ease-out" });
      buzz(2);
      setOk((m) => (m.includes(id) ? m : [...m, id]));
    }
  }
  const strips: Strip[] = useMemo(() => tiles.map((tile, id) => ({ id, tile, mark: ok.includes(id) ? "ok" : undefined, hint: ok.length > 1 && tile.on && !hit })), [tiles, ok, hit]);
  return { cuts, slash, hit, strips, clean: !ok.length };
}

export function Catch({ item, flight, done, next }: P<"catch">) {
  const [phase, setPhase] = useState<"cut" | "pick" | "done">("cut");
  const [no, setNo] = useState<string[]>([]);
  const opts = useMemo(() => shuffle(item.opts), [item]);
  const s = useSlash(answerOf(item.said), flight, () => setTimeout(() => setPhase("pick"), 620));
  // A strip that was right all along stays the same strip.
  const fixed = useMemo(() => {
    const old = rich(answerOf(item.said)), taken = new Set<number>();
    return rich(answerOf(item.right)).map((tile, i): Strip => {
      const same = tile.on ? -1 : old.findIndex((o, k) => !o.on && o.ja === tile.ja && !taken.has(k));
      taken.add(same);
      return { id: same < 0 ? 100 + i : same, tile, tone: "ok", fresh: tile.on };
    });
  }, [item]);
  const holed = useMemo(() => s.strips.map((x): Strip => (x.tile.on ? { ...x, gap: true } : { ...x, mark: undefined })), [s.strips]);
  function choose(o: string, el: HTMLElement) {
    const r = el.getBoundingClientRect();
    if (bareJa(o) === bareJa(item.opts[0])) {
      const clean = s.clean && !no.length;
      verdict("right", true);
      buzz();
      flight.clear();
      flight.fx("wood", 0.7);
      flight.scatter(r.left + r.width / 2, r.top + r.height / 2, [1, 0.8, 0.4], 12);
      setPhase("done");
      done({ right: clean, show: "nod" });
      setTimeout(() => hear(item.right), 380);
    } else {
      flight.no({ soft: true });
      buzz(2);
      setNo((t) => [...t, o]);
    }
  }
  return (
    <>
      <div className="kt-low">
        {phase !== "done" && <h2 className="kt-q">{phase === "cut" ? "斩掉错的那张" : "换成哪张？"}</h2>}
        {promptOf(item.said) && <div className="kt-card thin"><Before src={item.said} /></div>}
        <Cord flight={flight} strips={phase === "cut" ? s.strips : phase === "pick" ? holed : fixed} cuts={phase === "cut" ? s.cuts : undefined} onTap={phase === "done" ? () => hear(item.right) : undefined} />
        {phase === "cut" && <p className="kt-zh over" lang="zh-Hans">{item.zh}</p>}
        {phase === "pick" && (
          <div className="kt-opts">
            {opts.map((o, i) => (
              <button key={o} className={`kt-strip opt${no.includes(o) ? " bad" : ""}`} style={{ "--i": i } as React.CSSProperties} disabled={no.includes(o)} onClick={(e) => choose(o, e.currentTarget)}>
                <span className="kg-ja" lang="ja">{o}</span>
                {no.includes(o) && <i className="kt-tag"><Cross /></i>}
              </button>
            ))}
          </div>
        )}
        {phase === "done" && (
          <>
            <div className="kt-card">
              <p className="kt-zh" lang="zh-Hans">{item.zh}</p>
              <p className="kt-why" lang="zh-Hans">{item.why}</p>
            </div>
            <Next onClick={next} />
          </>
        )}
      </div>
      <Blade on={phase === "cut" && !s.hit} onCut={s.slash} />
    </>
  );
}

// ---- What they have in common, then the image behind it ----
export function Same({ card, items, flight, done, next }: Omit<P<"same">, "item"> & { items: Item[] }) {
  const root = ROOT[card.root];
  const list = useMemo(() => shuffle([root.cause, ...root.not]), [root]);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const live = useLive();
  async function pick(s: string) {
    unlock();
    const right = s === root.cause;
    verdict(right ? "right" : "wrong", true);
    buzz(right ? 1 : 2);
    setPicked(s);
    done({ right });
    await wait(right ? 1500 : 2600);
    if (!live.current) return;
    flight.fx("unfold", 0.5);
    setOpen(true);
  }
  if (open)
    return (
      <div className="kt-low">
        <Core root={card.root} />
        <Next onClick={next} />
      </div>
    );
  return (
    <div className="kt-low">
      <div className="kt-card lines">
        {items.map((it) => (
          <div key={it.id}>
            <Ja src={answerOf(it.said)} tone="bad" />
            <Ja src={answerOf(it.right)} tone="ok" />
          </div>
        ))}
      </div>
      <h2 className="kt-q">{items.length > 1 ? "共同的原因是？" : "错的原因是？"}</h2>
      <Choices list={list} right={root.cause} picked={picked} onPick={pick} />
      <div className="kt-foot">{!picked && <Unsure onPick={pick} />}</div>
    </div>
  );
}
export function Core({ root }: { root: RootId }) {
  const r = ROOT[root];
  return (
    <div className="kt-card core">
      <Fig kind={r.fig} />
      <p lang="zh-Hans">{r.core}<Info>{r.more}</Info></p>
    </div>
  );
}

// ---- Two scrolls: both sentences are right, one fits ----
export function PairCard({ card, flight, done, next }: Omit<P<"pair">, "item">) {
  const p: Pair = ROOT[card.root].pairs[card.i];
  const [want, wantZh] = card.b ? [p.b, p.bZh] : [p.a, p.aZh];
  const [picked, setPicked] = useState<string | null>(null);
  const list = useMemo(() => shuffle([{ ja: p.a, zh: p.aZh }, { ja: p.b, zh: p.bZh }]), [p]);
  const toZh = card.ear || card.flip;
  const live = useLive();
  useEffect(() => {
    if (toZh) void hear(want);
  }, [toZh, want]);
  async function pick(s: string) {
    if (picked) return;
    unlock();
    const right = s === want;
    verdict(right ? "right" : "wrong", true);
    buzz(right ? 1 : 2);
    setPicked(s);
    const t = done({ right });
    await wait(right ? 200 : 700);
    if (!live.current) return;
    const voice = hear(want);
    if (!right) return;
    await Promise.all([wait(Math.max(2300, t * 1000 + 900)), Promise.race([voice, wait(8000)])]);
    if (live.current) next();
  }
  return (
    <div className="kt-low pair" onClick={(e) => picked === want && e.target === e.currentTarget && next()}>
      {toZh ? (
        card.ear && !picked ? (
          <button className="kt-ear" aria-label="再听一次" onClick={() => hear(want)}><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden><path d="M7 4.500v15l12-7.500z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>
        ) : (
          <div className="kt-card thin"><Ja src={want} tone={picked ? "ok" : undefined} className="mid" onClick={() => hear(want)} /></div>
        )
      ) : (
        <div className="kt-card thin"><p className="kt-want" lang="zh-Hans">{wantZh}</p></div>
      )}
      <div className="kt-scrolls">
        {list.map((s, i) => {
          const st = !picked ? "" : s.ja === want ? " ok" : s.ja === picked ? " bad" : " off";
          return (
            <button key={s.ja} className={`kt-scroll${st}`} style={{ "--i": i } as React.CSSProperties} disabled={!!picked && picked === want} onClick={() => (picked ? hear(s.ja) : pick(s.ja))} aria-label={toZh ? s.zh : plain(s.ja)}>
              <span className="rod" />
              <span className="paper">
                <span className={`v${toZh ? " zh" : ""}`}>
                  {toZh ? <span lang="zh-Hans">{s.zh}</span> : <Ja src={s.ja} tone={picked ? "ok" : undefined} />}
                </span>
                {picked && <span className="v also">{toZh ? <Ja src={s.ja} tone="ok" /> : <span lang="zh-Hans">{s.zh}</span>}</span>}
              </span>
              <span className="rod" />
              {picked && s.ja === want && <Mark ok />}
              {picked === s.ja && s.ja !== want && <Mark ok={false} />}
            </button>
          );
        })}
      </div>
      <div className="kt-foot">{!picked ? <Unsure onPick={pick} /> : picked !== want && <Next onClick={next} />}</div>
    </div>
  );
}

// ---- Saying it: voice, keys, or strips on the cord where nothing can be said aloud ----
type Mic = "idle" | "opening" | "live" | "voice";
function Speak({ flight, silent, say, secs, busy, onText, onGiveUp, onBuilt, placeholder }: {
  flight: Mending;
  silent: boolean;
  say?: Say;
  secs: number; // about how long the answer takes to say
  busy: boolean;
  onText: (text: string, kana?: string, aloud?: boolean) => void;
  onGiveUp: () => void;
  onBuilt?: (tiles: string[]) => void;
  placeholder?: string;
}) {
  const [keys, setKeys] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [mic, setMic] = useState<Mic>("idle");
  const [hearing, setHearing] = useState(false);
  const [built, setBuilt] = useState<number[]>([]);
  const orb = useRef<HTMLButtonElement>(null);
  const ear = useRef<Ear | null>(null);
  const live = useLive();
  const pool = useMemo(() => {
    if (!say) return [];
    const real = rich(answerOf(say.ja)), at = real.find((t) => t.on)!, mark = marksOf(answerOf(say.ja))[0];
    const bare = (t: Tile): Tile => ({ ...t, bits: t.bits.map((b) => ({ ...b, t: b.t.replace(/[、。]/g, "") })), ja: t.ja.replace(/[、。]/g, "") });
    // A lure stands in for the practised part, with whatever else its strip holds (the です after it).
    const lures = (say.lure ?? []).slice(0, 2).map((l): Tile => {
      const i = at.bits.findIndex((b) => b.on), rest = at.bits.filter((b) => !b.on || at.bits.indexOf(b) === i);
      return { on: false, ja: at.ja.replace(mark, l), kana: at.kana, bits: rest.map((b) => (b.on ? { t: l } : b)) };
    });
    return shuffle([...real, ...lures].map(bare));
  }, [say]);
  const need = say ? rich(answerOf(say.ja)).length : 0;
  const strips = useMemo((): Strip[] => [...built.map((k) => ({ id: k, tile: pool[k] })), ...(built.length < need ? [{ id: -1, tile: { bits: [], ja: "", kana: "", on: false }, gap: true }] : [])], [built, pool, need]);

  const shut = () => {
    ear.current?.close();
    ear.current = null;
    flight.hush(false);
    flight.loud = 0;
    setMic("idle");
  };
  useEffect(() => {
    // Away from the page the mic goes dead without a word: it waits for a tap again.
    const hide = () => document.hidden && ear.current && shut();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      ear.current?.close();
      flight.hush(false);
      flight.weigh(false);
      flight.loud = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);

  function listen() {
    if (mic === "voice") return void ear.current?.end();
    if (mic !== "idle") return shut();
    unlock();
    renewAudio();
    void flight.sound();
    setNote("");
    setMic("opening");
    flight.hush(true);
    // People stop to think in the middle of a sentence: a short silence isn't the end.
    const e = new Ear(secs, {
      live: () => setMic("live"),
      start: () => setMic("voice"),
      level: (x) => {
        orb.current?.style.setProperty("--lv", String(x));
        flight.loud = x;
      },
      end: (wav) => {
        ear.current = null;
        setMic("idle");
        flight.hush(false);
        flight.loud = 0;
        void onWav(wav);
      },
      fail: () => {
        shut();
        setNote("麦克风没打开");
      },
    }, [0.95, 2.2], 24);
    ear.current = e;
    void e.open();
  }
  async function onWav(wav: Blob) {
    setHearing(true);
    flight.weigh(true);
    try {
      const r = await transcribe(wav);
      recordSpeech(wavSeconds(wav), r.scores?.pron);
      if (!live.current) return;
      if (!r.text) setNote("没听清");
      else onText(r.text, r.kana, true);
    } catch {
      if (live.current) setNote("没听清");
    } finally {
      if (live.current) setHearing(false);
      flight.weigh(false);
    }
  }

  const waiting = busy || hearing, typing = keys || (silent && !say);
  return (
    <>
      {note && !waiting && mic === "idle" && <p className="kt-note" role="alert">{note}</p>}
      {waiting ? (
        <div className="kt-orbit"><Dots label="正在看" /></div>
      ) : typing ? (
        <form className="kt-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) (unlock(), onText(text.trim())); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? "日语"} aria-label="日语" lang="ja" maxLength={120} enterKeyHint="done" autoFocus={keys} autoComplete="off" />
          <button type="submit" disabled={!text.trim()} aria-label="完成">↑</button>
        </form>
      ) : silent ? (
        <>
          <Cord flight={flight} strips={strips} onTap={(id) => { flight.fx("wood", 0.35, 0.8); setBuilt((b) => b.filter((x) => x !== id)); }} />
          <div className="kt-pool">
            {pool.map((t, k) => (
              <button key={k} className="kt-strip opt" style={{ "--i": k } as React.CSSProperties} disabled={built.includes(k)} onClick={() => { unlock(); flight.fx("wood", 0.5, 1 + built.length * 0.06); setBuilt((b) => [...b, k]); }}>
                <span className="kg-ja" lang="ja"><Bits tile={t} /></span>
              </button>
            ))}
          </div>
          <button className="kt-go" disabled={built.length < need} onClick={() => onBuilt?.(built.map((k) => pool[k].ja))}>好了</button>
        </>
      ) : (
        <div className="kt-orbit">
          <button ref={orb} className={`kt-orb ${mic}`} aria-label={mic === "idle" ? "开口说" : mic === "voice" ? "说完了" : "关上麦克风"} onClick={listen}><i /><i /><MicIcon /></button>
        </div>
      )}
      {!waiting && (mic === "idle" || mic === "live") && (
        <div className="kt-foot two">
          <button className="kt-text" onClick={() => { shut(); onGiveUp(); }}>想不出</button>
          {!(silent && !say) && <button className="kt-text" onClick={() => { shut(); setKeys((k) => !k); }}>{keys ? (silent ? "拼一拼" : "用说的") : "打字"}</button>}
        </div>
      )}
    </>
  );
}
const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3" />
  </svg>
);

type Shown = { ok: boolean; half?: boolean; said?: string; zh?: string; better?: string; aloud?: boolean };
const shown = (r: Judged, said: string, aloud?: boolean): Shown => ({ ok: r.point, half: r.point && !r.ok, said, zh: r.zh, better: r.better, aloud });
const secsOf = (src: string) => [...kanaOf(answerOf(src))].length / 7;
// Along the foot of the picture while the shards fly home.
const Sub = ({ children }: { children: React.ReactNode }) => <div className="kt-sub"><Mark ok />{children}</div>;

// ---- 说出来: said right in a new sentence, the shards come home ----
export function SayCard({ card, item, flight, silent, done, redo, next }: P<"say">) {
  const say = item.says[card.i] ?? item.says[0];
  const [res, setRes] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useLive();
  const model = plain(answerOf(say.ja));
  // Only worth showing when it says something the model answer doesn't.
  const better = (r: Shown) => (r.better && bareJa(r.better) !== bareJa(model) && bareJa(r.better) !== bareJa(r.said ?? "") ? r.better : "");
  const said = (r: Shown) => (r.said && bareJa(r.said) !== bareJa(model) ? r.said : "");
  const plainly = (r: Shown) => r.ok && !r.half && !better(r) && !r.zh;

  async function settle(r: Shown) {
    verdict(r.ok ? (r.half ? "close" : "right") : "wrong", true);
    buzz(r.ok ? 1 : 2);
    setRes(r);
    const t = done({ right: r.ok, produced: true });
    await wait(r.ok ? 420 : 800);
    if (!live.current) return;
    const voice = hear(say.ja);
    if (!plainly(r)) return;
    await Promise.all([wait(t * 1000 - 420), Promise.race([voice, wait(9000)])]);
    if (live.current) next();
  }
  async function onText(text: string, kana?: string, aloud?: boolean) {
    if (quick(text, kana, say)) return settle({ ok: true, said: text });
    setBusy(true);
    setError("");
    flight.weigh(true);
    try {
      const r = await askJudge(item.id, text, item.says.indexOf(say));
      if (live.current) void settle(shown(r, text, aloud));
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      flight.weigh(false);
      if (live.current) setBusy(false);
    }
  }
  if (res && plainly(res)) return <Sub><Before src={say.ja} /><Ja src={answerOf(say.ja)} tone="ok" className="mid" /></Sub>;
  return (
    <div className="kt-low">
      <div className="kt-card ask">
        {!res && <Before src={say.ja} />}
        <p className={res ? "kt-zh" : "kt-want"} lang="zh-Hans">{say.zh}</p>
        {res && (
          <>
            <div className="kt-model"><Mark ok={res.ok} half={res.half} /><Ja src={answerOf(say.ja)} tone="ok" className="mid" onClick={() => hear(say.ja)} /></div>
            {said(res) && <p className={`kt-said${res.ok ? "" : " bad"}`}><small>你说的</small><span lang="ja">{said(res)}</span></p>}
            {better(res) && <p className="kt-said ok"><small>改成</small><span lang="ja">{better(res)}</span></p>}
            {(res.zh || !res.ok) && <p className="kt-why" lang="zh-Hans">{res.zh || item.why}</p>}
          </>
        )}
      </div>
      {error && <p className="kt-note" role="alert">{error}</p>}
      {res ? (
        <>
          <Next onClick={next} />
          {!res.ok && res.aloud && <div className="kt-foot"><button className="kt-text" onClick={() => { redo(); void settle({ ok: true }); }}>我说对了</button></div>}
        </>
      ) : (
        <Speak
          flight={flight}
          silent={silent}
          say={say}
          secs={secsOf(say.ja)}
          busy={busy}
          onText={onText}
          onGiveUp={() => settle({ ok: false })}
          onBuilt={(b) => {
            const ok = builtRight(b, say);
            void settle({ ok, said: ok ? undefined : b.join("") });
          }}
        />
      )}
    </div>
  );
}

// ---- 自己的事: the spirit asks ----
export function Own({ item, flight, silent, done, next }: P<"own">) {
  const [res, setRes] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useLive();
  const ask = () => void spoken(flight, hear(item.ask.ja));
  useEffect(() => {
    flight.view(2);
    flight.mood("calm");
    const t = setTimeout(ask, 500);
    return () => {
      clearTimeout(t);
      flight.view(1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, item]);
  async function onText(text: string, _kana?: string, aloud?: boolean) {
    setBusy(true);
    setError("");
    flight.weigh(true);
    try {
      const r = await askJudge(item.id, text);
      if (!live.current) return;
      verdict(r.point ? (r.ok ? "right" : "close") : "wrong", true);
      flight.view(1);
      setRes(shown(r, text, aloud));
      done({ right: r.point, produced: true });
      setTimeout(() => live.current && voiceOf(r.better), 700);
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      flight.weigh(false);
      if (live.current) setBusy(false);
    }
  }
  const changed = res?.better && bareJa(res.better) !== bareJa(res.said ?? "");
  return (
    <div className="kt-low">
      <div className="kt-card talk">
        <Ja src={item.ask.ja} className="mid" onClick={ask} />
        <p className="kt-zh" lang="zh-Hans">{item.ask.zh}</p>
      </div>
      {res ? (
        <>
          <div className="kt-card ask">
            <div className="kt-model"><Mark ok={res.ok} half={res.half} /><button className="kg-ja mid" lang="ja" onClick={() => voiceOf(res.better!)}><span className={res.ok ? "kg-ok" : ""}>{changed ? res.better : res.said}</span></button></div>
            {changed && <p className={`kt-said${res.ok ? "" : " bad"}`}><small>你说的</small><span lang="ja">{res.said}</span></p>}
            {res.zh && <p className="kt-why" lang="zh-Hans">{res.zh}</p>}
          </div>
          <Next onClick={next} />
        </>
      ) : (
        <>
          {error && <p className="kt-note" role="alert">{error}</p>}
          <Speak flight={flight} silent={silent} secs={2} busy={busy} onText={onText} onGiveUp={next} placeholder="用日语回答" />
        </>
      )}
    </div>
  );
}

// ---- 教小林 ----
export function Teach({ card, item, flight, done, next }: P<"teach">) {
  const t = item.teach;
  const [found, setFound] = useState(false);
  const s = useSlash(answerOf(t.said), flight, () => setTimeout(() => { flight.clear(); setFound(true); }, 700));
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const [r, setR] = useState<Student | null>(null);
  const [error, setError] = useState("");
  const [call, setCall] = useState<boolean | null>(null);
  const live = useLive();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The card scrolls by itself on a phone held upright, the whole lower part on one held sideways.
    for (let el = end.current?.parentElement; el && !el.classList.contains("kt-stage"); el = el.parentElement) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [found, sent, r, call]);

  async function explain(words: string) {
    setSent(words);
    setError("");
    try {
      const a = await askStudent(item.id, words, card.ok);
      if (live.current) setR(a);
    } catch (e) {
      if (!live.current) return;
      setError(e instanceof Error ? e.message : "没连上，再试一次");
      setSent("");
    }
  }
  function judge(ok: boolean) {
    const right = ok === r!.ok;
    verdict(right ? "right" : "wrong", true);
    buzz(right ? 1 : 2);
    setCall(ok);
    done({ right: right && r!.got, show: right ? "nod" : undefined });
    setTimeout(() => hear(r!.right), 600);
  }
  if (!found)
    return (
      <>
        <div className="kt-low">
          <div className="kt-kob"><Chick /><div className="kt-card talk" lang="zh-Hans">前辈，这句哪里怪怪的？</div></div>
          <Cord flight={flight} strips={s.strips} cuts={s.cuts} />
          <p className="kt-zh over" lang="zh-Hans">{t.zh}</p>
        </div>
        <Blade on={!s.hit} onCut={s.slash} />
      </>
    );
  return (
    <div className="kt-low">
      <div className="kt-card taught">
        <Line><Ja src={answerOf(t.right)} tone="ok" onClick={() => hear(t.right)} /></Line>
        <Line who><span lang="zh-Hans">为什么呢？</span></Line>
        {sent && <Line><span lang="zh-Hans">{sent}</span></Line>}
        {sent && !r && <Line who><Dots label="小林在想" /></Line>}
        {r && (
          <Line who>
            <span lang="zh-Hans">{r.reply}</span>
            <Ja src={r.ja} tone={call === null ? undefined : r.ok ? "ok" : "bad"} onClick={() => hear(r.ja)} />
            <span lang="zh-Hans">这样说对吗？</span>
          </Line>
        )}
        {r && call !== null && (
          <div className="kt-res">
            <Mark ok={call === r.ok} />
            <div>
              {!r.ok && <Ja src={r.right} tone="ok" onClick={() => hear(r.right)} />}
              <p className="kt-zh" lang="zh-Hans">{r.zh}</p>
              <p className="kt-why" lang="zh-Hans">{r.why}</p>
            </div>
          </div>
        )}
        <div ref={end} />
      </div>
      {error && <p className="kt-note" role="alert">{error}</p>}
      {call !== null ? (
        <Next onClick={next} />
      ) : r ? (
        <div className="kt-ox">
          <button className="x" aria-label="不对" onClick={() => judge(false)}><Cross /></button>
          <button className="o" aria-label="对" onClick={() => judge(true)}><Ring /></button>
        </div>
      ) : (
        !sent && (
          <>
            <form className="kt-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void explain(text.trim()); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="因为…" aria-label="用中文讲给小林听" maxLength={120} enterKeyHint="send" autoComplete="off" />
              <button type="submit" disabled={!text.trim()} aria-label="发送">↑</button>
            </form>
            <div className="kt-foot"><button className="kt-text" onClick={next}>跳过</button></div>
          </>
        )
      )}
    </div>
  );
}
const Line = ({ who, children }: { who?: boolean; children: React.ReactNode }) => (
  <div className={`kt-line ${who ? "kob" : "mine"}`}>
    {who && <Chick />}
    <div>{children}</div>
  </div>
);
// 小林, a crane folded only the other day.
const Chick = () => (
  <svg className="kt-chick" viewBox="0 0 48 48" role="img" aria-label="小林">
    <path d="M24 38L5 17l15 7z" fill="#ffe9a8" /><path d="M24 38l19-21-15 7z" fill="#ffd873" />
    <path d="M24 12l11 13-11 17-11-17z" fill="#fff3c9" /><path d="M24 12l11 13-11 17z" fill="#ffe08d" />
    <path d="M24 12l-4-7 6 2z" fill="#ff9d5c" />
    <circle cx="19.500" cy="23.500" r="1.900" fill="#2b2230" /><circle cx="28.500" cy="23.500" r="1.900" fill="#2b2230" />
    <path d="M22 27.500l2 2 2-2z" fill="#f0803c" /><circle cx="16.800" cy="27" r="1.800" fill="#ff9d8a" opacity=".7" /><circle cx="31.200" cy="27" r="1.800" fill="#ff9d8a" opacity=".7" />
  </svg>
);
