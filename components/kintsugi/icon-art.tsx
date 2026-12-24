// The app's icon: a white vase over the lake at night, one of its seams gold. Drawn for next/og, which takes plain SVG
// in an <img>.
const seam = "M104 62L93 80L106 93L91 107M93 80L70 88M106 93L128 90";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
<defs><linearGradient id="s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#33297a"/><stop offset=".5" stop-color="#8a4f9c"/><stop offset=".74" stop-color="#f0a08c"/></linearGradient>
<linearGradient id="w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d98a92"/><stop offset="1" stop-color="#4a357f"/></linearGradient>
<radialGradient id="b" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f3e6e6"/><stop offset="1" stop-color="#c3a3c4"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b4"/><stop offset=".5" stop-color="#e2a62e"/><stop offset="1" stop-color="#ffd970"/></linearGradient></defs>
<rect width="180" height="180" fill="url(#s)"/><circle cx="136" cy="42" r="19" fill="#fff6dc"/><circle cx="136" cy="42" r="27" fill="#fff6dc" opacity=".22"/>
<rect y="136" width="180" height="44" fill="url(#w)"/><ellipse cx="90" cy="156" rx="46" ry="10" fill="#f6e3e6" opacity=".45"/><ellipse cx="90" cy="156" rx="66" ry="15" fill="none" stroke="#ffd98a" stroke-width="2" opacity=".7"/>
<path d="M72 26H108C104 36 101 42 106 50C130 60 142 80 138 102C135 120 122 132 114 142H66C58 132 45 120 42 102C38 80 50 60 74 50C79 42 76 36 72 26Z" fill="url(#b)" stroke="#2a1c3e" stroke-width="3.4" stroke-linejoin="round"/>
<path d="M73 27H107L104 35H76Z" fill="#2c5197"/><path d="M58 60C76 53 104 53 122 60L126 65C104 57 76 57 54 65Z" fill="#2c5197"/>
<path d="${seam}" fill="none" stroke="#9a6414" stroke-width="7.6" stroke-linejoin="round" stroke-linecap="round"/>
<path d="${seam}" fill="none" stroke="url(#g)" stroke-width="5.6" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="70" cy="101" r="7.4" fill="#2a1c2e"/><circle cx="112" cy="105" r="7.4" fill="#2a1c2e"/><circle cx="67.500" cy="98" r="2.500" fill="#fff"/><circle cx="109.500" cy="102" r="2.500" fill="#fff"/>
<path d="M82 116Q86.500 121 91 116.500Q95 121.500 99.500 117" fill="none" stroke="#2a1c2e" stroke-width="3" stroke-linecap="round"/>
<circle cx="59" cy="112" r="6" fill="#ff8f8a" opacity=".5"/><circle cx="122" cy="116" r="6" fill="#ff8f8a" opacity=".5"/>
</svg>`;

export const iconArt = (size: number) => (
  <div style={{ width: "100%", height: "100%", display: "flex" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" width={size} height={size} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
  </div>
);
