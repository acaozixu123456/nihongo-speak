// ✓ ✕ ○ as drawings: as characters they come out of whatever font the phone falls back to.
const s = { viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "none", stroke: "currentColor", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "kg-sign" } as const;

export const Tick = () => <svg {...s}><path d="M4.5 12.8l5 5L19.5 7" /></svg>;
export const Cross = () => <svg {...s}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const Ring = () => <svg {...s}><circle cx="12" cy="12" r="8" /></svg>;
