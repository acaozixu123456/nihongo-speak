"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Tile } from "@/lib/kintsugi-model";
import type { Mending } from "@/lib/world/mending";
import { Bits } from "./Ja";
import { Cross, Tick } from "./Signs";

// Strips of paper on a cord that two cranes hold over the lake, and the blade that goes through them.
export type P2 = [number, number];
export type Cut = { p: P2; q: P2 }; // the way of the blade, in the strip's own pixels
export type Strip = { id: number; tile: Tile; tone?: "ok" | "bad"; mark?: "ok" | "bad"; hint?: boolean; gap?: boolean; fresh?: boolean };

const side = (poly: P2[], { p, q }: Cut, s: 1 | -1): P2[] => {
  const f = (v: P2) => s * ((q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0])), out: P2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], x = f(a), y = f(b);
    if (x >= 0) out.push(a);
    if (x * y < 0) out.push([a[0] + ((b[0] - a[0]) * x) / (x - y), a[1] + ((b[1] - a[1]) * x) / (x - y)]);
  });
  return out;
};
const area = (p: P2[]) => Math.abs(p.reduce((n, a, i) => n + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;

// Something of paper, cut in two: both halves come apart and fall.
export function Halves({ cut, w, h, children }: { cut: Cut; w: number; h: number; children: React.ReactNode }) {
  const parts = useMemo(() => {
    const box: P2[] = [[-14, -14], [w + 14, -14], [w + 14, h + 14], [-14, h + 14]];
    let c = cut;
    // A blade that only caught a corner is taken through the middle.
    if (Math.min(area(side(box, c, 1)), area(side(box, c, -1))) < w * h * 0.24) {
      const mx = w / 2 - (c.p[0] + c.q[0]) / 2, my = h / 2 - (c.p[1] + c.q[1]) / 2;
      c = { p: [c.p[0] + mx, c.p[1] + my], q: [c.q[0] + mx, c.q[1] + my] };
    }
    const dx = c.q[0] - c.p[0], dy = c.q[1] - c.p[1], l = Math.hypot(dx, dy) || 1;
    return ([1, -1] as const).map((s) => ({ s, poly: side(box, c, s), n: [(-dy / l) * s, (dx / l) * s] }));
  }, [cut, w, h]);
  return (
    <>
      {parts.map(({ s, poly, n }) => (
        <span key={s} className="kt-half" aria-hidden style={{ clipPath: `polygon(${poly.map((v) => `${v[0].toFixed(1)}px ${v[1].toFixed(1)}px`).join(",")})`, "--nx": n[0].toFixed(3), "--ny": n[1].toFixed(3) } as React.CSSProperties}>
          {children}
        </span>
      ))}
    </>
  );
}

const PART = /^[ぁ-ん]$/;
// Cut into as few rows as fit, as even as they can be, a particle never first in its row.
function rowsOf(strips: Strip[], fs: number, max: number): Strip[][] {
  const w = strips.map((s) => (s.gap ? 2.4 : [...s.tile.ja].length) * fs + 28);
  let best: Strip[][] = [strips], cost = Infinity;
  for (let mask = 0; mask < 1 << (strips.length - 1); mask++) {
    const rows: Strip[][] = [[strips[0]]], wide = [w[0]];
    let bad = 0;
    for (let i = 1; i < strips.length; i++) {
      if (mask & (1 << (i - 1))) {
        if (PART.test(strips[i].tile.ja)) bad += 1;
        rows.push([strips[i]]);
        wide.push(w[i]);
      } else {
        rows[rows.length - 1].push(strips[i]);
        wide[wide.length - 1] += w[i];
      }
    }
    const most = Math.max(...wide), c = rows.length * 1000 + most + bad * 700 + Math.max(0, most - max) * 100;
    if (c < cost) ((cost = c), (best = rows));
  }
  return best;
}

export function Cord({ flight, strips, cuts, onTap, big }: { flight: Mending; strips: Strip[]; cuts?: Record<number, Cut>; onTap?: (id: number, el: HTMLElement) => void; big?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [max, setMax] = useState(330);
  const n = strips.reduce((k, s) => k + [...s.tile.ja].length, 0), low = typeof window !== "undefined" && innerHeight < 640;
  const fs = (n > 22 || low ? 20 : n > 15 ? 22.5 : 25) * (big ? 1.06 : 1);
  const rows = useMemo(() => (strips.length ? rowsOf(strips, fs, max) : []), [strips, fs, max]);
  const hold = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setMax(el.clientWidth - 30);
    const row = el.querySelector<HTMLElement>(".kt-row");
    if (!row) return flight.bear(null);
    let x = 0, y = 0;
    for (let q: HTMLElement | null = row; q; q = q.offsetParent as HTMLElement | null) (x += q.offsetLeft), (y += q.offsetTop);
    flight.bear([{ x: x - 15, y: y - 2 }, { x: x + row.offsetWidth + 15, y: y - 2 }]);
  }, [flight]);
  useLayoutEffect(hold);
  useEffect(() => {
    addEventListener("resize", hold);
    return () => {
      removeEventListener("resize", hold);
      flight.bear(null);
    };
  }, [flight, hold]);
  return (
    <div ref={box} className="kt-cord" style={{ "--fs": `${fs}px` } as React.CSSProperties}>
      {rows.map((row, r) => (
        <div key={r} className="kt-row">
          <svg className="kt-rope" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden><path d="M0 .6Q50 12 100 .6" /></svg>
          {row.map((s, i) => {
            const x = (i + 0.5) / row.length, sag = 4 * x * (1 - x) * 5.2, body = <span className="kg-ja" lang="ja"><Bits tile={s.tile} tone={s.tone} /></span>;
            const cut = cuts?.[s.id];
            const st = { "--sag": `${sag.toFixed(1)}px`, "--i": strips.indexOf(s) } as React.CSSProperties;
            if (s.gap) return <span key={`g${s.id}`} className="kt-strip gap" style={st} aria-hidden>？</span>;
            if (cut) return <CutStrip key={`c${s.id}`} cut={cut} st={st}>{body}</CutStrip>;
            return (
              <button key={s.id} data-strip={s.id} className={`kt-strip${s.mark ? ` ${s.mark}` : ""}${s.hint ? " hint" : ""}${s.fresh ? " fresh" : ""}`} style={st} onClick={(e) => onTap?.(s.id, e.currentTarget)}>
                {body}
                {s.mark && <i className="kt-tag">{s.mark === "ok" ? <Tick /> : <Cross />}</i>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
function CutStrip({ cut, st, children }: { cut: Cut; st: React.CSSProperties; children: React.ReactNode }) {
  const el = useRef<HTMLSpanElement>(null);
  const [wh, setWh] = useState<P2 | null>(null);
  useLayoutEffect(() => setWh([el.current!.offsetWidth, el.current!.offsetHeight]), []);
  return (
    <span ref={el} className="kt-strip cut" style={st}>
      {wh ? <Halves cut={cut} w={wh[0]} h={wh[1]}><span className="kt-strip bad">{children}</span></Halves> : null}
      <span style={{ visibility: "hidden" }}>{children}</span>
    </span>
  );
}

// ---- The blade ----
type Mark = { x: number; y: number; t: number };
const within = (r: DOMRect, x: number, y: number) => x > r.left && x < r.right && y > r.top && y < r.bottom;
// The part of a to b that lies in r.
function through(r: DOMRect, a: Mark, b: Mark): [P2, P2] | null {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - r.left], [dx, r.right - a.x], [-dy, a.y - r.top], [dy, r.bottom - a.y]]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const k = q / p;
    if (p < 0) t0 = Math.max(t0, k);
    else t1 = Math.min(t1, k);
    if (t0 > t1) return null;
  }
  return [[a.x + dx * t0, a.y + dy * t0], [a.x + dx * t1, a.y + dy * t1]];
}

// Over the whole page: a finger drawn across a strip cuts it, a tap does too. One cut for each stroke.
export function Blade({ on, onCut, onFling }: { on: boolean; onCut: (id: number, c: Cut, at: P2, el: HTMLElement) => void; onFling?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pts = useRef<Mark[]>([]);
  const raf = useRef(0);
  const stroke = useRef<{ id: number; path: Mark[]; spent: boolean; in_: { el: HTMLElement; r: DOMRect; p: P2; q: P2 } | null } | null>(null);
  const cb = useRef(onCut);
  cb.current = onCut;
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  function draw() {
    const c = canvas.current;
    if (!c) return void (raf.current = 0);
    const k = Math.min(2, devicePixelRatio || 1), now = performance.now(), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== W * k || c.height !== H * k) ((c.width = W * k), (c.height = H * k));
    const g = c.getContext("2d")!;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    pts.current = pts.current.filter((p) => now - p.t < 170);
    const P = pts.current.filter((p) => p.t <= now);
    if (P.length > 1) {
      const L: P2[] = [], R: P2[] = [];
      P.forEach((p, i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const w = 5.2 * (1 - (now - p.t) / 170) * Math.min(1, i / 2.2) * (i === P.length - 1 ? 0.15 : 1), nx = (-(b.y - a.y) / l) * w, ny = ((b.x - a.x) / l) * w;
        L.push([p.x + nx, p.y + ny]);
        R.push([p.x - nx, p.y - ny]);
      });
      g.beginPath();
      [...L, ...R.reverse()].forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
      g.closePath();
      g.shadowColor = "rgba(255,190,90,.95)";
      g.shadowBlur = 16 * k;
      g.fillStyle = "#fffdf4";
      g.fill();
      g.fill();
      g.shadowBlur = 0;
    }
    raf.current = pts.current.length ? requestAnimationFrame(draw) : 0;
  }
  const light = () => (raf.current ||= requestAnimationFrame(draw));
  const strips = () => [...document.querySelectorAll<HTMLElement>("[data-strip]")];

  function commit(el: HTMLElement, r: DOMRect, p: P2, q: P2) {
    stroke.current!.spent = true;
    // Rects are taken with the strip as it hangs; its own pixels are close enough to these.
    cb.current(Number(el.dataset.strip), { p: [p[0] - r.left, p[1] - r.top], q: [q[0] - r.left, q[1] - r.top] }, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], el);
  }
  function down(e: React.PointerEvent) {
    if (!on || stroke.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const m = { x: e.clientX, y: e.clientY, t: performance.now() };
    stroke.current = { id: e.pointerId, path: [m], spent: false, in_: null };
    pts.current.push(m);
  }
  function move(e: React.PointerEvent) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const a = s.path[s.path.length - 1], b = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (Math.hypot(b.x - a.x, b.y - a.y) < 3) return;
    s.path.push(b);
    pts.current.push(b);
    light();
    if (s.spent || !on) return;
    if (s.in_) {
      const got = through(s.in_.r, a, b);
      if (got) s.in_.q = got[1];
      if (!within(s.in_.r, b.x, b.y)) {
        const i = s.in_, far = Math.hypot(i.q[0] - i.p[0], i.q[1] - i.p[1]);
        s.in_ = null;
        // Only brushed a corner: not meant.
        if (far > Math.min(26, i.r.height * 0.5)) return commit(i.el, i.r, i.p, i.q);
      }
      return;
    }
    for (const el of strips()) {
      const r = el.getBoundingClientRect(), got = through(r, a, b);
      if (!got) continue;
      if (within(r, b.x, b.y)) return void (s.in_ = { el, r, p: got[0], q: got[1] });
      if (Math.hypot(got[1][0] - got[0][0], got[1][1] - got[0][1]) > Math.min(26, r.height * 0.5)) return commit(el, r, ...got);
    }
  }
  function up(e: React.PointerEvent) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const a = s.path[0], b = s.path[s.path.length - 1], len = Math.hypot(b.x - a.x, b.y - a.y);
    if (!s.spent && on) {
      if (len < 12) {
        const el = strips().find((q) => within(q.getBoundingClientRect(), a.x, a.y));
        if (el) {
          // A tap: the blade goes through by itself, on the slant.
          const r = el.getBoundingClientRect(), hw = Math.max(46, r.width * 0.62), hh = r.height * 0.42, cx = a.x * 0.35 + (r.left + r.width / 2) * 0.65, cy = r.top + r.height / 2, t = performance.now();
          for (let i = 0; i <= 9; i++) pts.current.push({ x: cx - hw + (2 * hw * i) / 9, y: cy + hh - (2 * hh * i) / 9, t: t + i * 9 });
          light();
          commit(el, r, [cx - hw, cy + hh], [cx + hw, cy - hh]);
        }
      } else if (s.in_) commit(s.in_.el, s.in_.r, s.in_.p, s.in_.q);
      else if (onFling && a.y - b.y > 60 && Math.abs(a.x - b.x) < (a.y - b.y) * 0.8) onFling();
    }
    stroke.current = null;
  }
  return <canvas ref={canvas} className={`kt-blade${on ? " on" : ""}`} aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (stroke.current = null)} />;
}
