// The app's icon: an indigo bowl with one gold seam. Drawn for next/og, which takes plain SVG in an <img>.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<defs><linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#3f6aa3"/><stop offset=".35" stop-color="#5a84bb"/><stop offset="1" stop-color="#1c3d6b"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9ad"/><stop offset=".5" stop-color="#d9a93c"/><stop offset="1" stop-color="#eccb6b"/></linearGradient></defs>
<rect width="180" height="180" fill="#f5f7f7"/>
<path d="M26 68C28 108 52 136 74 140L72 154H108L106 140C128 136 152 108 154 68Z" fill="url(#b)"/>
<ellipse cx="90" cy="68" rx="64" ry="12" fill="#1c3d6b"/><ellipse cx="90" cy="68" rx="64" ry="12" fill="none" stroke="#8fb0d8" stroke-width="2.4"/>
<path d="M104 80L96 96L108 108L92 122L96 140M96 96L72 100L58 116M108 108L132 106" fill="none" stroke="#7d5410" stroke-width="7.5" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M104 80L96 96L108 108L92 122L96 140M96 96L72 100L58 116M108 108L132 106" fill="none" stroke="url(#g)" stroke-width="5.4" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;

export const iconArt = (size: number) => (
  <div style={{ width: "100%", height: "100%", display: "flex" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" width={size} height={size} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
  </div>
);
