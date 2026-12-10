import type { ReactNode } from "react";
import type { BookTemplate } from "./Book.tsx";
import { Page, PAINT, sans, T } from "./drawing.tsx";

const risoDots: ReactNode[] = [];
for (let row = 0; row < 14; row++) {
  for (let col = 0; col < 12; col++) {
    const r = 2.7 * (1 - row / 14) * (0.55 + 0.45 * (col / 11));
    if (r > 0.15) {
      risoDots.push(<circle key={`${row}-${col}`} cx={14 + col * 6.6} cy={16 + row * 6.6} r={r} />);
    }
  }
}

const pages = [
  // A poster: two circles overprinted, three bold words.
  <Page
    key="1"
    label="Page 12: a riso poster, two overprinted circles in pink and blue, and the words Make more things"
  >
    <T x={88} y={12} size={3} font={sans} anchor="end" fill={PAINT.risoBlue}>
      p. 12
    </T>
    <circle cx="40" cy="46" r="24" fill={PAINT.riso} opacity="0.9" className="demo-multiply" />
    <circle cx="60" cy="62" r="24" fill={PAINT.risoBlue} opacity="0.85" className="demo-multiply" />
    {/* Each word twice: pink, then blue on top (the readable layer, about 7:1); the pink is only
        the riso print's offset, so it may stay pale. */}
    {["MAKE", "MORE", "THINGS"].map((word, i) => (
      <g key={word}>
        <T x={10.8} y={104.6 + i * 13} size={13} font={sans} weight={800} fill={PAINT.riso}>
          {word}
        </T>
        <text
          x={10}
          y={104 + i * 13}
          fontSize={13}
          fontWeight={800}
          fill={PAINT.risoBlue}
          {...sans}
          className="demo-multiply"
        >
          {word}
        </text>
      </g>
    ))}
  </Page>,
  // A type specimen.
  <Page
    key="2"
    label="A type specimen: Aa in Grotesk Bold, the alphabet and the figures. Specimen, issue 03"
  >
    <T x={10} y={60} size={46} font={sans} weight={800} fill={PAINT.riso}>
      Aa
    </T>
    <text
      x={12.5}
      y={62}
      fontSize={46}
      fontWeight={800}
      fill={PAINT.risoBlue}
      opacity="0.85"
      {...sans}
      className="demo-multiply"
    >
      Aa
    </text>
    <T x={10} y={74} size={5} font={sans} weight={700} fill={PAINT.risoBlue}>
      Grotesk Bold
    </T>
    {["ABCDEFGHIJKLM", "NOPQRSTUVWXYZ", "abcdefghijklm", "nopqrstuvwxyz", "0123456789 &?!"].map(
      (text, i) => (
        <T key={text} x={10} y={86 + i * 6.5} size={4} font={sans}>
          {text}
        </T>
      ),
    )}
    {/* White on the blue ink: about 7:1 (on the pink it was 3.1:1). */}
    <rect x="10" y="122" width="80" height="7" fill={PAINT.risoBlue} />
    <T x={13} y={127.2} size={3.4} font={sans} weight={700} fill="#fff">
      SPECIMEN · ISSUE 03
    </T>
  </Page>,
  // Halftone dots and a triangle.
  <Page key="3" label="Page 14: halftone dots and a blue triangle, 45 lines per inch">
    <g fill={PAINT.riso} className="demo-multiply">
      {risoDots}
    </g>
    <path d="M18 120H82L50 66Z" fill={PAINT.risoBlue} opacity="0.85" className="demo-multiply" />
    <T x={12} y={134} size={3.4} font={sans} fill={PAINT.risoBlue}>
      p. 14 · halftone, 45 lpi
    </T>
  </Page>,
  // A pattern of half circles.
  <Page key="4" label="Shapes: a pattern of pink and blue half circles. Issue 03, autumn">
    {Array.from({ length: 20 }, (_, i) => {
      const x = 14 + (i % 4) * 18;
      const y = 16 + Math.floor(i / 4) * 18;
      const flip = (i + Math.floor(i / 4)) % 2 === 1;
      return (
        <path
          key={i}
          d={`M${x} ${y + 18}a9 9 0 0 1 18 0Z`}
          transform={flip ? `rotate(180 ${x + 9} ${y + 13.5})` : undefined}
          fill={flip ? PAINT.risoBlue : PAINT.riso}
          opacity="0.88"
          className="demo-multiply"
        />
      );
    })}
    <T x={12} y={126} size={11} font={sans} weight={800} fill={PAINT.risoBlue}>
      SHAPES
    </T>
    <T x={12} y={134} size={3.6} font={sans} fill={PAINT.risoBlue}>
      Issue 03 · Autumn
    </T>
  </Page>,
];

/** Riso, a zine in two inks: its colours (CSS variables), its cover and its pages. */
export const riso: BookTemplate = {
  name: "riso",
  label: "Riso",
  vars: {
    "--sb-board": "#f1ebe0",
    "--sb-board-inside": "#e9e2d4",
    "--sb-paper": "#f6f2ea",
    "--sb-blank": "#efeae0",
    "--sb-edge-light": "#f4efe6",
    "--sb-edge-dark": "#ddd6c8",
    "--demo-ink": "#1b2f5c",
  },
  cover: (
    <>
      <span className="riso-sun" />
      <span className="riso-title">Zine</span>
      <span className="riso-issue">Issue 03</span>
    </>
  ),
  pages,
};
