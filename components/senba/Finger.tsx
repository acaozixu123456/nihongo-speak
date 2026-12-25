"use client";

import { useEffect, useRef } from "react";
import type { Flight } from "@/lib/world/flight";
import type { Key } from "@/lib/verbs-model";

export const FingerSign = () => (
  <svg viewBox="-3 -1 50 58" width="58" height="67" aria-hidden>
    <path d="M18 2c-3 0-5 2.200-5 5v22l-4.200-4.400c-2-2-5-2.100-6.600-.4-1.600 1.700-1.300 4.200.2 6.200l10.500 14c3 4.200 6.700 6.600 12 6.600h6c8 0 13-5.600 13-13.400V26c0-2.800-1.900-4.800-4.400-4.800-1.300 0-2.500.5-3.300 1.400-.6-2.200-2.400-3.600-4.600-3.600-1.400 0-2.700.6-3.500 1.600-.8-1.700-2.300-2.700-4.100-2.700h-1V7c0-2.800-2-5-5-5z" fill="#fffdf6" stroke="#28211f" strokeWidth="2.600" strokeLinejoin="round" />
    <path d="M23 18v9M31.500 21v7M39.500 23.500v6" stroke="#28211f" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// A hand that taps on a window until somebody does: how the game is played, without a word. It follows the window, and
// only comes once the towers stand still; after: seconds from then. onLead: what is shown before it; how long that takes.
export default function Finger({ flight, at, after, onLead }: { flight: Flight; at: Key; after: number; onLead?: () => number }) {
  const el = useRef<HTMLDivElement>(null);
  const cb = useRef(onLead);
  cb.current = onLead;
  useEffect(() => {
    let raf = 0, since = 0, on = false, due = Infinity;
    const step = () => {
      raf = requestAnimationFrame(step);
      const d = el.current;
      if (!d) return;
      if (!flight.hanging) return void (on || (since = 0));
      const now = performance.now();
      since ||= now;
      if (due === Infinity && now - since > after * 1000) due = now + (cb.current?.() ?? 0) * 1000;
      if (!on && now >= due) {
        on = true;
        d.classList.add("on");
      }
      const { x, y, r, w } = flight.spot(at);
      d.style.transform = `translate(${x + w * 0.5}px, ${y + r * 0.4}px)`;
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [flight, at, after]);
  return <div ref={el} className="fw-finger" aria-hidden><i /><span><FingerSign /></span></div>;
}

// The same hand, drawn across the string of the kites where it is to be cut.
export function CutHand({ flight, at }: { flight: Flight; at: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      const [x, y] = flight.gapAt(at);
      if (el.current) el.current.style.transform = `translate(${x}px, ${y}px)`;
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [flight, at]);
  return <div ref={el} className="fw-finger cuts on" aria-hidden><i /><span><FingerSign /></span></div>;
}
