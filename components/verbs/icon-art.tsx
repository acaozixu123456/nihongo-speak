// The app's icon: a folded crane over a river at the blue hour. Drawn for next/og, which takes plain SVG in an <img>.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3f78"/><stop offset=".42" stop-color="#7d86b8"/><stop offset=".7" stop-color="#ffc79c"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3a889"/><stop offset="1" stop-color="#2c3f78"/></linearGradient></defs>
<rect width="180" height="180" fill="url(#s)"/>
<circle cx="90" cy="112" r="25" fill="#fff0c4"/>
<path d="M0 130L22 106 40 122 62 98 78 130z" fill="#6f7bb0"/><path d="M180 130L160 100 142 120 124 104 108 130z" fill="#6f7bb0"/>
<rect y="130" width="180" height="50" fill="url(#w)"/>
<g stroke="#fff0c4" stroke-width="3.4" stroke-linecap="round" opacity=".85"><path d="M68 137H112M76 147H104M83 157H97"/></g>
<path d="M88 104L14 30l50 20z" fill="#ffffff"/><path d="M88 104L64 50l18 22z" fill="#dfe4f4"/>
<path d="M92 104L166 24l-52 24z" fill="#fff6e6"/><path d="M92 104L114 48l-18 24z" fill="#f3cda4"/>
<path d="M90 70L74 88l16 34 16-34z" fill="#ffffff"/><path d="M90 70l16 18-16 34z" fill="#f6dcb8"/>
<path d="M90 70l-6-26 8-14 4 4-5 12 5 28z" fill="#ffffff"/><path d="M92 30l4 4-1.500 4-7-1z" fill="#d8402c"/><path d="M92 30l12-3-8 7z" fill="#3a3348"/>
</svg>`;

export const iconArt = (size: number) => (
  <div style={{ width: "100%", height: "100%", display: "flex" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" width={size} height={size} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
  </div>
);
