// The app's icon: a few piano keys, one of them gold. Drawn for next/og, which takes plain SVG in an <img>.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e2a0"/><stop offset=".5" stop-color="#d6a53a"/><stop offset="1" stop-color="#b8831f"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efeae0"/><stop offset=".25" stop-color="#ffffff"/></linearGradient></defs>
<rect width="180" height="180" fill="#23201e"/>
<rect x="0" y="34" width="180" height="7" fill="#9d2f2b"/>
<g stroke="#23201e" stroke-width="3"><path d="M-10 41H56V160a10 10 0 01-10 10H-10z" fill="url(#w)"/><path d="M58 41H122V160a10 10 0 01-10 10H68a10 10 0 01-10-10z" fill="url(#g)"/><path d="M124 41H190V170H134a10 10 0 01-10-10z" fill="url(#w)"/></g>
<path d="M36 41H76V112a7 7 0 01-7 7H43a7 7 0 01-7-7z" fill="#23201e"/><path d="M104 41H144V112a7 7 0 01-7 7H111a7 7 0 01-7-7z" fill="#23201e"/>
<path d="M41 41H71V104a4 4 0 01-4 4H45a4 4 0 01-4-4z" fill="#3b3633"/><path d="M109 41H139V104a4 4 0 01-4 4H113a4 4 0 01-4-4z" fill="#3b3633"/>
</svg>`;

export const iconArt = (size: number) => (
  <div style={{ width: "100%", height: "100%", display: "flex" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" width={size} height={size} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
  </div>
);
