// What is said goes up as a spark: it hangs over the stage until it is known what it was, then flies to its lantern, or falls
// into the water.
type At = readonly [number, number]; // in points on the page
type Spark = { el: HTMLElement; x: number; y: number; t: number; from: At; home: At; way: "up" | "wait" | "go" | "down" | "fade"; to?: () => At | null; end?: () => void; seed: number; trail: At[] };
const TAIL = 7;

export class Sparks {
  private all = new Map<number, Spark>();
  private raf = 0;
  private last = 0;
  constructor(private box: HTMLElement) {}
  get n() {
    return this.all.size;
  }
  rise(id: number, from: At, home: At) {
    const el = document.createElement("div");
    el.className = "fw-spark";
    for (let i = 0; i <= TAIL; i++) el.appendChild(document.createElement("i"));
    this.box.appendChild(el);
    this.all.set(id, { el, x: from[0], y: from[1], t: 0, from, home, way: "up", seed: (id * 2.399) % 6.283, trail: [] });
    if (!this.raf) (this.last = performance.now()), this.loop();
  }
  // It was two at once.
  split(id: number, as: number) {
    const s = this.all.get(id);
    if (s) this.rise(as, [s.x, s.y], [s.x + 18, s.y - 22]);
  }
  // To where that is by then. end: it is there.
  go(id: number, to: () => At | null, end: () => void) {
    const s = this.all.get(id);
    if (!s) return end();
    Object.assign(s, { way: "go", t: 0, from: [s.x, s.y], to, end });
  }
  down(id: number, floor: number) {
    const s = this.all.get(id);
    if (!s) return;
    s.el.classList.add("cold");
    Object.assign(s, { way: "down", t: 0, from: [s.x, s.y], home: [s.x + (s.x > innerWidth / 2 ? 26 : -26), floor] });
  }
  fade(id: number) {
    const s = this.all.get(id);
    if (s) Object.assign(s, { way: "fade", t: 0, from: [s.x, s.y] });
  }
  // Nobody waits for them any more.
  idle() {
    this.all.forEach((s, id) => s.way === "go" || s.way === "down" || this.fade(id));
  }
  clear() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.all.forEach((s) => s.el.remove());
    this.all.clear();
  }
  private drop(id: number) {
    this.all.get(id)?.el.remove();
    this.all.delete(id);
  }
  private loop = () => {
    const now = performance.now(), dt = Math.min(0.06, (now - this.last) / 1000);
    this.last = now;
    this.raf = this.all.size ? requestAnimationFrame(this.loop) : 0;
    for (const [id, s] of [...this.all]) {
      s.t += dt;
      let size = 1, on = 1;
      const bob: At = [s.home[0] + 9 * Math.sin(s.t * 2.1 + s.seed), s.home[1] + 7 * Math.sin(s.t * 3.3 + s.seed * 2)];
      if (s.way === "up") {
        const k = Math.min(1, s.t / 0.42), e = 1 - (1 - k) ** 3;
        [s.x, s.y] = [s.from[0] + (bob[0] - s.from[0]) * e + 26 * Math.sin(k * Math.PI) * Math.cos(s.seed), s.from[1] + (bob[1] - s.from[1]) * e];
        size = 0.5 + 0.5 * e;
        if (k >= 1) (s.way = "wait");
      } else if (s.way === "wait") {
        [s.x, s.y] = [s.x + (bob[0] - s.x) * 0.2, s.y + (bob[1] - s.y) * 0.2];
        size = 1 + 0.12 * Math.sin(s.t * 9);
      } else if (s.way === "go") {
        const to = s.to!() ?? s.home, k = Math.min(1, s.t / 0.36), e = k * k * (2.2 - 1.2 * k), u = 1 - e, mid: At = [(s.from[0] + to[0]) / 2 + (to[0] > s.from[0] ? -46 : 46), Math.min(s.from[1], to[1]) + Math.abs(s.from[1] - to[1]) * 0.35];
        s.x = u * u * s.from[0] + 2 * u * e * mid[0] + e * e * to[0];
        s.y = u * u * s.from[1] + 2 * u * e * mid[1] + e * e * to[1];
        size = 1 + 0.5 * e;
        if (k >= 1) {
          this.drop(id);
          s.end?.();
          continue;
        }
      } else if (s.way === "down") {
        const k = Math.min(1, s.t / 0.62);
        s.x = s.from[0] + (s.home[0] - s.from[0]) * k;
        s.y = s.from[1] - 34 * k + (s.home[1] - s.from[1] + 34) * k * k;
        on = 1 - Math.max(0, k - 0.6) / 0.4;
        if (k >= 1) this.drop(id);
      } else {
        const k = Math.min(1, s.t / 0.3);
        size = 1 + k;
        on = 1 - k;
        if (k >= 1) this.drop(id);
      }
      s.trail.unshift([s.x, s.y]);
      s.trail.length = Math.min(s.trail.length, TAIL * 2 + 1);
      [...s.el.children].forEach((c, i) => {
        const [x, y] = s.trail[Math.min(s.trail.length - 1, i * 2)], q = size * (1 - i / (TAIL + 2)), h = c as HTMLElement;
        h.style.transform = `translate(${x}px, ${y}px) scale(${i ? q * 0.62 : q})`;
        h.style.opacity = String(on * (i ? 0.5 * (1 - i / (TAIL + 1)) : 1));
      });
    }
  };
}
