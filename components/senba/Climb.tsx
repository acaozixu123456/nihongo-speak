"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { askedAs, putIn, towersOf, whyLink, type Link } from "@/lib/verbs-chain";
import { isOther, type Key, type Pane } from "@/lib/verbs-model";
import { countCell, grewUp, sayText, warmSay, type Chain, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import type { Kana } from "@/lib/world/kites";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import Finger from "./Finger";
import { Tiles, Why } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// 登天: a word that grows. 書く, 書かない, 書かなければ, 書かなければならない: each time its last kana has to move for the next
// piece, and each piece is a level higher: on the river, on a mountain that comes up out of it, on the clouds. It flies
// along behind the crane on kites, a paper to each piece. At the top all of it is said, with what it has come to mean, and
// then it goes down, head first, to the river: by itself, or at a touch.
const TITLE = 1900;
type Phase = "title" | "ask" | "slip" | "right" | "over";
type Put = { hit: string; tail: string };
// The word after so many steps, each kana with the piece it came with.
const kanaOf = (c: Chain, k: number): Kana[] => {
  let w: Kana[] = [...plain(c.v.src)].map((ch) => ({ ch, part: 0 }));
  c.links.slice(0, k).forEach((l, i) => {
    const part = i + 1, had = [...plain(l.base)].length;
    while (w.length < had) w.push({ ch: [...plain(l.base)][w.length], part });
    w = [...w.slice(0, had), ...[...(l.hit + l.tail)].map((ch) => ({ ch, part }))];
  });
  return w;
};
export default function Climb({ chain, shop, flight, hand, onDone }: { chain: Chain; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const { v, links } = chain, of = links.length;
  const [k, setK] = useState(0);
  const [phase, setPhase] = useState<Phase>("title");
  const [made, setMade] = useState<Put | null>(null); // what was put in, right or wrong
  const [at, setAt] = useState<Key | null>(null); // the wrong window
  const [good, setGood] = useState<boolean[]>([]);
  const [fly, setFly] = useState<{ n: number; kana: string; tone: "ok" | "bad"; from: [number, number]; to: [number, number] } | null>(null);
  const now = useRef<Phase>("title");
  const [said, setSaid] = useState(-1); // which of them is being said, at the end
  const from = useRef(0); // since when it can be answered; at the end, since when it is over
  const missed = useRef(false);
  const box = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const l = links[k];
  const to = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  const pose = (i: number) => flight.ask(towersOf(links[i]).labels, { keys: towersOf(links[i]).keys, id: `climb${i}`, level: i });

  useEffect(() => {
    flight.climb(of);
    void warmSay(links.map((x) => x.ja));
    const t = timers.current;
    // Its towers come up while the name of it is read.
    later(350, () => pose(0));
    later(TITLE, () => to("ask"));
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current!;
    if (phase === "ask" || phase === "slip") flight.sheet = el.offsetTop + el.offsetHeight;
  });
  // The time runs from when the windows can be read.
  useEffect(() => {
    if (phase !== "ask") return;
    let raf = 0;
    from.current = performance.now();
    const look = () => (flight.legible ? void (from.current = performance.now()) : void (raf = requestAnimationFrame(look)));
    look();
    return () => cancelAnimationFrame(raf);
  }, [phase, k, flight]);
  // What was right stays there until the next windows can be read: nothing is asked that can't be answered yet.
  useEffect(() => {
    if (phase !== "right" || k === of - 1) return;
    let raf = 0;
    const t0 = performance.now(), look = () => {
      const t = performance.now() - t0;
      if (!(flight.posed === `climb${k + 1}` && flight.legible && t > 700) && t < 6000) return void (raf = requestAnimationFrame(look));
      missed.current = false;
      setAt(null);
      setMade(null);
      setK(k + 1);
      to("ask");
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, [phase, k, of, flight]);
  // All of it once more; and what slipped on the way, to have it heard twice. Then down.
  useEffect(() => {
    if (phase !== "over") return;
    let gone = false;
    from.current = performance.now();
    void (async () => {
      const least = wait(good.every(Boolean) ? 3600 : 1800);
      await wait(120 * of);
      for (const i of [of - 1, ...links.keys()].filter((i, n) => !n || (!good[i] && i < of - 1))) {
        if (gone) return;
        setSaid(i);
        await Promise.race([sayText(links[i].src), wait(3000)]);
        await wait(260);
      }
      await least;
      if (!gone) flight.dive();
    })();
    // Through the clouds the page goes on: what comes next is asked on the way down.
    const t = setInterval(() => {
      if (flight.climbing && !flight.landing && performance.now() - from.current < 20000) return;
      clearInterval(t);
      cb.current();
    }, 60);
    return () => {
      gone = true;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function send(at: Pane, hit: string, tone: "ok" | "bad") {
    const r = box.current?.getBoundingClientRect(), d = flight.spot(at);
    if (r && hit) setFly((f) => ({ n: (f?.n ?? 0) + 1, kana: hit, tone, from: [d.x, d.y], to: [r.x + r.width / 2, r.y + r.height / 2] }));
  }
  const keep = (took: number | null) => l.cell && shop.update((p) => countCell(p, l.cell!.form, l.cell!.fam, took));
  function slip(w: Key | null) {
    missed.current = true;
    to("slip");
    setAt(w);
    setMade(w ? putIn(l, w) : null);
    if (w && flight.hanging) flight.wrong(w, [l.key]);
    else {
      flight.wrong(null, [l.key]);
      if (w) flight.again(w);
    }
    verdict("wrong", true);
    buzz(2);
    keep(null);
  }
  function press(w: Pane | null) {
    if (now.current === "over") return void (performance.now() - from.current > 400 && flight.dive());
    if (!w || isOther(w) || (now.current !== "ask" && now.current !== "slip")) return;
    void flight.sound();
    const got = putIn(l, w);
    if (got.ja !== l.ja) {
      if (now.current === "slip") return flight.again(w);
      send(w, got.hit, "bad");
      return slip(w);
    }
    send(w, l.hit, "ok");
    const fixed = missed.current, took = performance.now() - from.current, last = k === of - 1, all = [...good, !fixed];
    flight.tow(kanaOf(chain, k + 1));
    const t = flight.right(w, { grade: fixed ? "ok" : took < 1500 ? "fast" : took < 3200 ? "fine" : "ok", fixed, secs: 2 }) * 1000;
    buzz();
    if (!fixed) {
      verdict("right", true);
      keep(Math.max(200, took));
    }
    to("right");
    setMade(l);
    setGood(all);
    if (last) {
      grewUp(chain, all.every(Boolean));
      return void later(t + 420, () => to("over"));
    }
    void sayText(l.src);
    // Out in the open the next stand ahead already.
    later(t + 260, () => pose(k + 1));
  }
  useEffect(() => {
    hand.current = press;
    return () => {
      hand.current = null;
    };
  });

  const clean = good.length === of && good.every(Boolean), done = phase === "right";
  // As large as all of it has room, before and after.
  const long = Math.max([...plain(l.base)].length + 1.9 + askedAs(l).length, [...l.ja].length + 0.6);
  return (
    <>
      {phase === "over" ? (
        <div className={`fw-heaven${clean ? "" : " brief"}`}>
          <h2 className="fw-shout">{clean ? "一气登天" : "登天"}</h2>
          <ol>
            {[v.id, ...links.map((x) => x.ja)].map((ja, i) => (
              <li key={i} className={`${i && !good[i - 1] ? "slipped" : ""}${said === i - 1 && i ? " said" : ""}`} style={{ "--fs": `${Math.min(i === of ? 40 : 19 + i * 2.5, (i === of ? 372 : 340) / [...ja].length)}px`, "--i": i } as React.CSSProperties}>
                <b className="kg-ja" lang="ja">{ja}</b>
              </li>
            ))}
          </ol>
          <p lang="zh-Hans" style={{ "--i": of + 1 } as React.CSSProperties}>{links[said >= 0 ? said : of - 1].zh}</p>
        </div>
      ) : (
        <div ref={sheet} className={`fw-card volley climb ${phase}`}>
          {phase === "title" ? (
            <>
              <h2 className="fw-shout">登天</h2>
              <p className="kg-ja fw-quick" lang="ja"><Tiles src={v.src} /><small className="fw-zh" lang="zh-Hans">{v.zh}</small></p>
            </>
          ) : (
            <>
              <p className="kg-ja fw-grow" lang="ja" style={{ "--fs": `${Math.min(33, 332 / long)}px` } as React.CSSProperties}>
                <Grow l={l} s={done ? l : phase === "slip" ? made ?? l : null} look={done ? "good" : phase === "slip" ? (made ? "bad" : "wait") : "ask"} late={!!fly && (done || (phase === "slip" && !!made))} box={box} />
              </p>
              <p className={phase === "slip" ? "fw-why" : "fw-zh"} lang="zh-Hans">{phase === "slip" ? <Why text={whyLink(l)} /> : l.zh}</p>
            </>
          )}
          <ol className="fw-steps" aria-label={`${good.length} / ${of}`}>
            {links.map((x, i) => (
              <li key={i} className={i < good.length ? (good[i] ? "done" : "done fixed") : i === k && phase !== "title" ? "now" : ""}>
                <span lang="ja">{x.add}</span>{i < good.length && <Tick />}
              </li>
            ))}
          </ol>
        </div>
      )}
      {fly && (
        <span key={fly.n} className={`fw-fly ${fly.tone}`} lang="ja" style={{ "--x": `${fly.from[0]}px`, "--y": `${fly.from[1]}px`, "--tx": `${fly.to[0]}px`, "--ty": `${fly.to[1]}px` } as React.CSSProperties} aria-hidden>{fly.kana}</span>
      )}
      {phase === "slip" && <Finger key={k} flight={flight} at={l.key} after={at ? 3 : 0.7} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}

// What stands there so far, its last kana in the box, and what is to be put on.
function Grow({ l, s, look, late, box }: { l: Link; s: Put | null; look: "ask" | "bad" | "wait" | "good"; late: boolean; box: React.Ref<HTMLSpanElement> }) {
  return (
    <span className={`fw-verb ${look}`}>
      <Tiles src={l.base} />
      <span className={`fw-box${late ? " late" : ""}${s && !s.hit ? " cut" : ""}`} ref={box}>
        {!s ? l.last : s.hit || <s>{l.last}</s>}
        {look === "bad" && <i><Cross /></i>}
      </span>
      <span className="fw-tail" key={l.ja}>{s ? s.tail : askedAs(l)}</span>
    </span>
  );
}
