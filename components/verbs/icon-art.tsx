// The app's icon: a firework over the river at night. Drawn for next/og, which takes plain SVG in an <img>.
const rays = (n: number, r0: number, r1: number, w: number, c: string, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * 2 * Math.PI;
    const at = (r: number) => `${(90 + Math.cos(a) * r).toFixed(1)} ${(74 + Math.sin(a) * r).toFixed(1)}`;
    return `<path d="M${at(r0)}L${at(r1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/><circle cx="${at(r1).split(" ")[0]}" cy="${at(r1).split(" ")[1]}" r="${w * 0.95}" fill="#fff3cf"/>`;
  }).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1d46"/><stop offset=".74" stop-color="#2a5a9c"/><stop offset=".76" stop-color="#142c5c"/><stop offset="1" stop-color="#0a1838"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
<rect width="180" height="180" fill="url(#s)"/>
<path d="M52 134L88 104q3-2 6 0t6 0 6 0L142 134z" fill="#dfe9f7" opacity=".9"/>
<circle cx="90" cy="74" r="72" fill="url(#g)"/>
${rays(16, 24, 58, 4.6, "#ffc24a")}${rays(8, 8, 27, 4.6, "#ff6a4d", 0.5)}
<rect y="134" width="180" height="3" fill="#ffcf7a"/>
<g stroke="#ffcf7a" stroke-width="3" stroke-linecap="round" opacity=".6"><path d="M62 148H118M74 158H106M82 168H98"/></g>
</svg>`;

export const iconArt = (size: number) => (
  <div style={{ width: "100%", height: "100%", display: "flex" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" width={size} height={size} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
  </div>
);
