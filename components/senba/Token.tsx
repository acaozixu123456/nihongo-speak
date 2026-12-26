import type { FormId } from "@/lib/verbs-model";

// The thing an ending puts on the island, as small as a stamp: grey as long as it is still to be had.
const crane = (x: number, y: number, s: number, body: string, wing: string) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 9 L5 6.4 L8 9.4 L14 9.4 L20 4 L15.6 13 L9 14 Z" fill={body} />
    <path d="M8 10 L6.4 0 L13 9.8 Z" fill={wing} />
    <path d="M10 10 L14.6 1.6 L14.6 10.4 Z" fill={body} opacity={0.82} />
  </g>
);
const RED = "#d8452f", WOOD = "#8a5a3c";
const DRAWN: Record<FormId, React.ReactNode> = {
  dic: <>
    <path d="M4 11h16v10H4z" fill="#f3dfba" /><path d="M1.5 11.6 6 4.5h12l4.5 7.1z" fill={WOOD} />
    <path d="M6 13.6h5.4V21H6z" fill={RED} /><path d="M14 14h4v3.6h-4z" fill="#f2b63c" />
  </>,
  nai: <>
    <path d="M1.5 4.2C8 6 16 6 22.5 4.2L22 7.6C16 9 8 9 2 7.6z" fill="#6d2a24" />
    <path d="M4.6 7.6h3.1L7.2 22H3.8zM16.3 7.6h3.1L20.2 22h-3.4z" fill={RED} /><path d="M3 11.2h18v2.5H3z" fill={RED} />
  </>,
  masu: <>
    <path d="M12 .5v3" stroke="#d9a634" strokeWidth={1.4} /><path d="M9 6h6v4H9zM8 12h8v4H8zM7 18h10v4H7z" fill={RED} />
    <path d="M12 2.6 17.6 7H6.4zM12 8 19 13H5zM12 14l8.6 5H3.4z" fill="#46579a" />
  </>,
  te: <>
    <path d="M1 18.5C6 9.6 18 9.6 23 18.5l-3.3 1.6C16 14.4 8 14.4 4.3 20.1z" fill={RED} />
    <path d="M3.2 9.6v7M8 5.8v6.6M16 5.8v6.6M20.8 9.6v7" stroke={RED} strokeWidth={1.7} strokeLinecap="round" />
    <path d="M2.5 11.5C8 5.6 16 5.6 21.5 11.5" stroke={RED} strokeWidth={1.5} fill="none" />
    <path d="M1 22h22" stroke="#5a9ac8" strokeWidth={1.6} strokeLinecap="round" />
  </>,
  ta: <g transform="rotate(-7 12 12)">
    <path d="M3 2h18v20H3z" fill="#fffdf6" stroke="#b7a272" strokeWidth={1.2} /><path d="M5.2 4.4h13.6v12H5.2z" fill="#8cc4e2" />
    <path d="M7.3 16.4c0-4 2-5.6 4.7-5.6s4.7 1.6 4.7 5.6z" fill="#d8452f" /><circle cx={12} cy={8.8} r={2.7} fill="#4a3036" />
  </g>,
  ba: <>
    <path d="M10.7 17h2.6v5h-2.6z" fill={WOOD} /><path d="M12 1.5 16.8 8H7.2zM12 5.5l6.2 7H5.8zM12 10l7.6 8.2H4.4z" fill="#3f8a63" />
    <path d="M12 1.5 14.8 5.3 12 6.2 9.2 5.3zM12 5.5l3 3.4L12 10l-3-1.1zM12 10l3.4 3.7L12 15l-3.4-1.3z" fill="#f6fbff" />
  </>,
  // The bamboo with wishes on it.
  tai: <>
    <path d="M7.5 23C7.5 14 8.5 7 14 2.5" stroke="#4f9a56" strokeWidth={2} strokeLinecap="round" fill="none" />
    <path d="M9 11C12 8.5 16 8.5 20 10M8 15.5C5.5 13.5 4 13.5 2 14.5M11.5 5.5C8.5 4 6 4.5 4 6.5" stroke="#4f9a56" strokeWidth={1.3} strokeLinecap="round" fill="none" />
    <path d="M13 9.5h3.6v8H13z" fill={RED} /><path d="M18.4 10h3.6v8h-3.6z" fill="#f2b63c" /><path d="M2.2 6.5h3.4v7H2.2z" fill="#3f7fd0" /><path d="M1 15h3.4v6.5H1z" fill="#e884a8" />
  </>,
  pot: crane(0.6, 2.8, 1.14, "#e7a92c", "#f6cd62"),
  vol: <>{crane(0, 0.5, 0.55, "#d8452f", "#ef8a72")}{crane(12, 5.5, 0.55, "#3d5fb0", "#8aa6e2")}{crane(2.5, 13, 0.55, "#d99a26", "#f4c864")}</>,
  ren: <>{crane(0, 1, 0.72, "#d8452f", "#ef8a72")}<g transform="translate(24 24) rotate(180)">{crane(0, 1, 0.72, "#3d5fb0", "#8aa6e2")}</g></>,
  pass: <>
    <path d="M6.5 14.5a4.6 4.6 0 0 1-.4-9.1A6 6 0 0 1 17.3 6a4.3 4.3 0 0 1 .4 8.5z" fill="#5d6a9e" />
    <path d="m7.5 17-1.3 4M12.5 17l-1.3 4M17.5 17l-1.3 4" stroke="#5a9ac8" strokeWidth={1.8} strokeLinecap="round" />
  </>,
  caus: <>
    <path d="M3.5 21.5C2 11 9 3 18 3.5c3 .2 4.5 2.3 3.8 4.6C19.5 7.5 11 9.5 8.5 18l4 1.5z" fill="#fbf4ea" stroke="#d9b9a2" strokeWidth={0.8} />
    <path d="M9 7.6c2.4-2.5 5-3.7 7.6-4.1l-.8 5.1c-2.2.7-4 1.9-5.3 3.6zM4.2 14.5l5.5 1C9 17 8.7 17.5 8.5 18l-4.7.2z" fill={RED} /><circle cx={19.4} cy={5.6} r={0.9} fill="#3a2c26" />
  </>,
  imp: <path d="M14.5 1 4.5 13.2h6L8.5 23 19.5 9.8h-6.3z" fill="#f2b22c" stroke="#d98f12" strokeWidth={0.8} strokeLinejoin="round" />,
};
// 出海: what each of them goes by, where that is another thing than the one on the island.
const RIDDEN: Partial<Record<FormId, React.ReactNode>> = {
  dic: <>
    <path d="M11 3v11" stroke={WOOD} strokeWidth={1.4} /><path d="M11.6 3 18 5.6l-6.4 2.8z" fill={RED} />
    <path d="M1 11.5 12 15l11-3.5L18.5 21h-13z" fill="#fffdf4" stroke="#b7a272" strokeWidth={1} strokeLinejoin="round" /><path d="M12 15 18.5 21h-13z" fill="#eadfbe" /><path d="M4.2 18.3h15.6L18.5 21h-13z" fill={RED} />
  </>,
  ta: <g transform="rotate(-14 12 12)">
    <path d="M0 4.5h24v15H0z" fill="#33272b" /><path d="M1.3 6h2v1.8h-2zM5.3 6h2v1.8h-2zM9.3 6h2v1.8h-2zM13.3 6h2v1.8h-2zM17.3 6h2v1.8h-2zM21 6h2v1.8h-2zM1.3 16.2h2V18h-2zM5.3 16.2h2V18h-2zM9.3 16.2h2V18h-2zM13.3 16.2h2V18h-2zM17.3 16.2h2V18h-2zM21 16.2h2V18h-2z" fill="#fff0d0" />
    <path d="M1.5 9h9.5v6H1.5zM12.7 9h9.8v6h-9.8z" fill="#f6d9a4" /><path d="M2.5 15 6 10.5 9.5 15zM15 15l3-3.5 3 3.5z" fill="#b07a4c" />
  </g>,
  masu: <>
    <path d="M1 16h22l-3 6H4z" fill={RED} /><path d="M4.5 9h15v7h-15z" fill="#fff0c8" /><path d="M8 9v7M12 9v7M16 9v7" stroke={WOOD} strokeWidth={1} />
    <path d="M1.5 9.6 6 3.5h12l4.5 6.1z" fill="#46579a" /><circle cx={3.2} cy={12.4} r={1.9} fill="#f7a93a" /><circle cx={20.8} cy={12.4} r={1.9} fill="#f7a93a" />
  </>,
  ba: <>
    <ellipse cx={12} cy={18} rx={11.4} ry={4.6} fill="#3f8a63" /><path d="M12 18 22 14.6M12 18 2.5 15M12 18v4.5" stroke="#6fb58c" strokeWidth={1} />
    <path d="M12 17C3.6 16.6 2.6 11 2.8 8.4 6.5 9 9 11 12 17zM12 17c8.4-.4 9.4-6 9.2-8.6C17.5 9 15 11 12 17z" fill="#f3a3bd" /><path d="M12 17C6.8 13 6.6 7.5 7.8 4.5 10.5 6.5 12 10 12 17zM12 17c5.2-4 5.4-9.5 4.2-12.500C13.5 6.5 12 10 12 17z" fill="#f8c4d4" /><path d="M12 17c-3.4-4.5-3.2-10.5 0-14.5 3.2 4 3.4 10 0 14.500z" fill="#fde4ea" />
  </>,
  vol: <>
    {crane(-0.5, 0, 0.5, "#d8452f", "#ef8a72")}{crane(12.5, 0, 0.5, "#3d5fb0", "#8aa6e2")}
    <path d="M5 7 3.5 19M18.5 7 20.5 19" stroke="#8a7660" strokeWidth={1} /><path d="M2 18.500h20v2.800H2z" fill={RED} /><circle cx={12} cy={11.5} r={2.6} fill="#4a3036" /><path d="M8.8 18.500c0-3.2 1.3-4.4 3.2-4.400s3.2 1.2 3.2 4.400z" fill="#f2a53c" />
  </>,
  ren: <>
    <circle cx={12} cy={12} r={10.6} fill={RED} /><path d="M2 8.500c6 4 14 4 20 0M2 15.500c6-4 14-4 20 0" stroke="#f6cd62" strokeWidth={1.7} fill="none" /><path d="M8.5 2c4 6 4 14 0 20M15.5 2c-4 6-4 14 0 20" stroke="#fff6e4" strokeWidth={1.7} fill="none" />
    <path d="M12 7.2 13.5 10.5 16.8 12 13.5 13.5 12 16.8 10.5 13.5 7.2 12 10.5 10.500z" fill="#46579a" />
  </>,
  pass: <>
    <path d="M12 3v17.500c0 2-3 2-3 0" stroke={WOOD} strokeWidth={1.6} fill="none" strokeLinecap="round" /><path d="M1 13C2 6 7 3 12 3s10 3 11 10z" fill={RED} /><path d="M8 13c0-6 2-9 4-10 2 1 4 4 4 10z" fill="#fffdf4" />
  </>,
  imp: <>
    <path d="M9.5 9.500 1.500 12v3l8 2.500z" fill="#fffdf4" stroke="#b7a272" strokeWidth={0.9} strokeLinejoin="round" /><path d="M5 16l1.200 5h2.800l-1-4z" fill={WOOD} />
    <path d="M8 9.800 17 4v19l-9-5.300z" fill={RED} /><path d="M17 4c2.300 2.500 2.300 16.500 0 19-2.300-2.500-2.300-16.500 0-19z" fill="#ffe9dc" />
    <path d="M20.600 8.500 23.400 6M21.300 13.500h2.500M20.600 18.500l2.800 2.500" stroke="#f0a626" strokeWidth={1.900} strokeLinecap="round" />
  </>,
  caus: <>
    <path d="M10.500 12.500C11 6 16 2.500 20.500 3.500 23 6.500 21.500 13 16 15.500c-1 .5-2.600 2-3 4.500-1.400-1.500-3.300-1.800-4.500-1.500 1.500-1.200 2.300-3.500 2-6z" fill="#fff6ec" stroke="#cbb08e" strokeWidth={0.7} /><path d="M13.500 6.800c2 .5 3.700 2.200 4.300 4.200-1.200 1.800-3 3-4.800 3.500-1.200-2.300-1-5.500.5-7.700zM18.600 3.300c1.600 0 2.800.5 2.800 1.700.4 1-.2 2.600-.9 3.300-1.200-.8-2.100-3-1.900-5z" fill={RED} /><circle cx={19.200} cy={6.500} r={0.900} fill="#33262a" />
    <path d="M9 17.500 12 14" stroke={RED} strokeWidth={1.300} /><path d="M0.800 15h9.400l-1.300 6.500H2.100z" fill="#d79c58" stroke="#a36c34" strokeWidth={0.800} strokeLinejoin="round" /><path d="M1.200 17.200h8.600" stroke={RED} strokeWidth={1.300} /><circle cx={5.500} cy={11.800} r={2.500} fill="#5d3526" />
  </>,
};
export const Ticket = ({ f }: { f: FormId }) => <svg className="fw-token" viewBox="0 0 24 24" aria-hidden>{RIDDEN[f] ?? DRAWN[f]}</svg>;
// sign: what the verb itself is written with; its own thing goes by that, since it is another one on every island.
export const Token = ({ f, sign }: { f: FormId; sign?: string }) => (
  <svg className="fw-token" viewBox="0 0 24 24" aria-hidden>
    {f === "dic" && sign ? <><circle cx={12} cy={12} r={11.3} fill={RED} /><circle cx={12} cy={12} r={9.7} fill="none" stroke="#ffe9c8" strokeWidth={0.9} /><text x={12} y={17} textAnchor="middle" fontSize={13.5} fontWeight={800} fill="#fff6e4">{sign}</text></> : DRAWN[f]}
  </svg>
);
