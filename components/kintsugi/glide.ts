// What moves on a card because something else on it grew or went, slides to its new place instead of jumping there.
// A strip that lands in another row is a new element, so strips are known by their number.
type At = { x: number; y: number; el: HTMLElement };
const slip = (el: HTMLElement) => (getComputedStyle(el).translate.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);

export function glide(stage: HTMLElement | null) {
  if (!stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let was = new Map<string | HTMLElement, At>();
  const look = () => {
    const now: typeof was = new Map(), shift = new Map<HTMLElement, number>();
    for (const el of stage.querySelectorAll<HTMLElement>(".kt-low > *, .kt-cord [data-strip]")) {
      let x = 0, y = 0;
      for (let q: HTMLElement | null = el; q && q !== stage; q = q.offsetParent as HTMLElement | null) (x += q.offsetLeft), (y += q.offsetTop);
      const id = el.dataset.strip ?? el, old = was.get(id), cord = el.dataset.strip ? el.closest<HTMLElement>(".kt-low > *") : null;
      now.set(id, { x, y, el });
      if (!old) continue;
      if (!cord) shift.set(el, old.y - y);
      // A strip goes along with its cord, so only its own part of the way counts.
      let dx = old.x - x, dy = old.y - y - ((cord && shift.get(cord)) || 0);
      if (old.el !== el) for (const a of el.getAnimations()) (a as CSSAnimation).animationName === "kt-hang" && a.finish();
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      if (old.el === el) {
        const [sx = 0, sy = 0] = slip(el);
        dx += sx;
        dy += sy;
      }
      el.getAnimations().find((a) => a.id === "glide")?.cancel();
      el.animate({ translate: [`${dx}px ${dy}px`, "0px 0px"] }, { id: "glide", duration: 320, easing: "cubic-bezier(0.22, 0.9, 0.3, 1)" });
    }
    was = now;
  };
  look();
  const eye = new MutationObserver(look);
  eye.observe(stage, { childList: true, subtree: true });
  return () => eye.disconnect();
}
