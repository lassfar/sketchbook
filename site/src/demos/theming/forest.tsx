import type { ReactNode } from "react";
import type { BookTemplate } from "./Book.tsx";
import { line, Page, PAINT, serif, T, wash } from "./drawing.tsx";

const ginkgoVeins = [
  [24, 44],
  [30, 40],
  [37, 38],
  [44, 41],
  [56, 41],
  [63, 38],
  [70, 40],
  [76, 44],
];

function fern(): ReactNode[] {
  const leaflets: ReactNode[] = [];
  for (let k = 0; k < 13; k++) {
    const t = k / 12;
    const y = 122 - t * 94;
    const x = 50 + 4 * t;
    const length = 16 * (1 - t) + 3.5;
    for (const angle of [-150, -30]) {
      leaflets.push(
        <g key={`${k}${angle}`} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <ellipse cx={length / 2} cy="0" rx={length / 2} ry={length / 6} />
        </g>,
      );
    }
  }
  return leaflets;
}

const pages = [
  // A ginkgo leaf, taped in, with its label.
  <Page
    key="1"
    label="Herbarium, page 12: a ginkgo leaf taped in, labelled Ginkgo biloba, number 12, city park"
  >
    <T x={12} y={16} size={3.4} font={serif} opacity={0.7}>
      Herbarium · p. 12
    </T>
    <path d="M50 112C50 96 50 86 50 78" {...line} strokeWidth="0.7" />
    <path
      d="M50 78C30 74 18 56 20 40C34 34 44 36 48 42L50 46L52 42C56 36 66 34 80 40C82 56 70 74 50 78Z"
      fill="#c9b34a"
      opacity="0.6"
      filter={wash}
    />
    <path
      d="M50 78C30 74 18 56 20 40C34 34 44 36 48 42L50 46L52 42C56 36 66 34 80 40C82 56 70 74 50 78Z"
      {...line}
      strokeWidth="0.4"
      opacity="0.6"
    />
    <g {...line} strokeWidth="0.25" opacity="0.35">
      {ginkgoVeins.map(([x, y]) => (
        <path key={x} d={`M50 78L${x} ${y}`} />
      ))}
    </g>
    <rect
      x="43"
      y="94"
      width="14"
      height="4.5"
      fill="#e7e1cc"
      opacity="0.85"
      transform="rotate(-18 50 96)"
    />
    <rect
      x="26"
      y="114"
      width="48"
      height="16"
      fill="#fbf8ee"
      stroke="currentColor"
      strokeWidth="0.3"
    />
    <T x={50} y={122} size={4.6} font={{ ...serif, fontStyle: "italic" }} anchor="middle">
      Ginkgo biloba
    </T>
    <T x={50} y={127.5} size={3} font={serif} anchor="middle" opacity={0.7}>
      No. 12 · city park
    </T>
  </Page>,
  // A fern frond.
  <Page key="2" label="A fern frond: Polypodium vulgare, 12 October">
    <path d="M50 130C50 100 49 70 54 24" fill="none" stroke="#4d6b3c" strokeWidth="0.8" />
    <g fill={PAINT.leaf} opacity="0.65" filter={wash}>
      {fern()}
    </g>
    <T x={12} y={136} size={3.8} font={{ ...serif, fontStyle: "italic" }}>
      Polypodium vulgare · 12 Oct
    </T>
  </Page>,
  // An oak leaf and two acorns.
  <Page key="3" label="Page 13: an oak leaf and two acorns. Quercus robur, oak, found by the path">
    <T x={12} y={16} size={3.4} font={serif} opacity={0.7}>
      p. 13
    </T>
    <path
      d="M50 104C46 96 38 98 36 90C30 90 28 84 32 80C26 78 26 70 32 68C28 62 32 56 38 58C38 50 44 46 48 50C48 44 52 40 54 46C58 42 62 46 60 52C66 50 70 56 64 60C70 62 70 70 64 72C70 76 68 84 62 82C64 90 58 94 54 90C54 96 52 100 50 104Z"
      fill="#a3743f"
      opacity="0.6"
      filter={wash}
    />
    <path d="M49 112L50 104L52 46" {...line} strokeWidth="0.5" opacity="0.7" />
    <g filter={wash}>
      <ellipse cx="74" cy="112" rx="5" ry="6.5" fill="#b88a4e" opacity="0.8" />
      <path d="M68.5 109.5Q74 101 79.5 109.5Z" fill="#6b5133" opacity="0.8" />
      <g transform="rotate(25 84 120)">
        <ellipse cx="84" cy="120" rx="4" ry="5.2" fill="#b88a4e" opacity="0.8" />
        <path d="M79.6 118Q84 111 88.4 118Z" fill="#6b5133" opacity="0.8" />
      </g>
    </g>
    <T x={12} y={126} size={4.6} font={{ ...serif, fontStyle: "italic" }}>
      Quercus robur
    </T>
    <T x={12} y={133} size={4}>
      oak, found by the path
    </T>
  </Page>,
  // Where they were found: the lake under the mountains.
  <Page
    key="4"
    label="Collected near the lake: a lake under the mountains, and a list: ginkgo, city park; fern, north slope; oak, by the path"
  >
    <g filter={wash}>
      <path d="M10 70L28 40L38 52L52 30L68 54L78 44L90 60V84H10Z" fill="#8fa3a8" opacity="0.6" />
      <path d="M10 74Q30 64 50 72T90 70V84H10Z" fill={PAINT.leaf} opacity="0.7" />
      <path d="M28 80Q50 75 74 80Q50 85 28 80Z" fill={PAINT.blue} opacity="0.75" />
    </g>
    <path d="M48.6 35.5L52 30L55.6 35.8L53.2 34.6L51 36.4Z" fill="#fbfaf4" />
    {[16, 22, 80, 86].map((x, i) => (
      <path
        key={x}
        d={`M${x} ${78 - (i % 2) * 3}l-3.5 0l3.5-9l3.5 9Z`}
        fill={PAINT.pine}
        opacity="0.9"
      />
    ))}
    <rect x="10" y="20" width="80" height="64" {...line} strokeWidth="0.3" opacity="0.3" />
    <T x={12} y={97} size={5}>
      Collected near the lake
    </T>
    {["· ginkgo, city park", "· fern, north slope", "· oak, by the path"].map((text, i) => (
      <T key={text} x={14} y={108 + i * 7} size={4}>
        {text}
      </T>
    ))}
  </Page>,
];

/** Forest, a herbarium: its colours (CSS variables), its cover and its pages. */
export const forest: BookTemplate = {
  name: "forest",
  label: "Forest",
  vars: {
    "--sb-board": "#3e5641",
    "--sb-board-inside": "#e4e0cf",
    "--sb-paper": "#f1eee2",
    "--sb-blank": "#e9e5d7",
    "--sb-edge-light": "#efebdf",
    "--sb-edge-dark": "#dcd7c6",
    "--demo-ink": "#24301f",
  },
  cover: <span className="cover-frame">Herbarium</span>,
  pages,
};
