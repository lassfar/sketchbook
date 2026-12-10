import type { BookTemplate } from "./Book.tsx";
import { line, Page, PAINT, pencil, T, wash } from "./drawing.tsx";

// The watercolour pad's cover: paint washes and three cute stickers, plain SVG and CSS (demo.css).
const cover = (
  <>
    <span className="blot blot--blue" />
    <span className="blot blot--pink" />
    <span className="blot blot--yellow" />
    <svg className="cute cute--cloud" viewBox="0 0 64 44" aria-hidden="true">
      <path
        d="M16 40h32a12 12 0 0 0 1-24A16 16 0 0 0 19 15a12.5 12.5 0 0 0-3 25z"
        fill="#dcebf7"
        stroke="#fff"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="27" r="2" fill="#2b2b33" />
      <circle cx="38" cy="27" r="2" fill="#2b2b33" />
      <circle cx="21" cy="32" r="2.5" fill="#f2a7b4" />
      <circle cx="43" cy="32" r="2.5" fill="#f2a7b4" />
      <path
        d="M29 31q3 3 6 0"
        fill="none"
        stroke="#2b2b33"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
    <svg className="cute cute--heart" viewBox="0 0 64 60" aria-hidden="true">
      <path
        d="M32 54C12 40 4 28 10 18c6-10 18-8 22 2c4-10 16-12 22-2c6 10-2 22-22 36z"
        fill="#ef8fa0"
        stroke="#fff"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
    <svg className="cute cute--sparkle" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M24 3l5 16 16 5-16 5-5 16-5-16-16-5 16-5z"
        fill="#f5cd5b"
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
    <span className="tape">watercolour</span>
  </>
);

const pages = [
  // Hills in the morning, with three small value studies.
  <Page
    key="1"
    label="Hills at seven, on cold press paper, 300 g: a watercolour of hills under the morning sun, and three value studies: light, mid, dark"
  >
    <g filter={wash}>
      <rect x="10" y="14" width="80" height="44" fill={PAINT.blue} opacity="0.45" />
      <circle cx="68" cy="28" r="7" fill={PAINT.yellow} opacity="0.9" />
      <path d="M10 52Q28 38 44 48T76 42T90 46V70H10Z" fill="#8fa7bf" opacity="0.6" />
      <path d="M10 60Q30 50 50 58T90 56V78H10Z" fill={PAINT.green} opacity="0.7" />
      <path d="M10 70Q40 62 90 70V80H10Z" fill={PAINT.ochre} opacity="0.5" />
    </g>
    {[26, 31, 72].map((x) => (
      <path key={x} d={`M${x} 68q-2.4-8 0-15q2.4 7 0 15Z`} fill={PAINT.pine} opacity="0.8" />
    ))}
    <rect x="10" y="14" width="80" height="66" {...line} strokeWidth="0.3" opacity="0.3" />
    <T x={10} y={92} size={6}>
      Hills at seven
    </T>
    <T x={10} y={99} size={3.4} opacity={0.7}>
      cold press, 300 g
    </T>
    {[0.25, 0.5, 0.8].map((o, i) => (
      <rect
        key={o}
        x={10 + i * 28}
        y="108"
        width="22"
        height="16"
        fill="#5f6f88"
        opacity={o}
        filter={wash}
      />
    ))}
    <T x={10} y={132} size={3.4} opacity={0.7}>
      values: light, mid, dark
    </T>
  </Page>,
  // A still life: tulips in a vase, an orange and a pear.
  <Page key="2" label="Still life, study 4: tulips in a vase, an orange and a pear">
    <ellipse cx="50" cy="105" rx="38" ry="3" fill="currentColor" opacity="0.08" />
    <g stroke="#6f8f55" strokeWidth="0.8" fill="none">
      <path d="M48 62Q44 46 40 32" />
      <path d="M48 62Q50 44 50 27" />
      <path d="M49 62Q54 48 59 35" />
    </g>
    <g filter={wash}>
      <path d="M37 32q3-9 6 0q-3 3-6 0Z" fill={PAINT.pink} />
      <path d="M47 27q3-9 6 0q-3 3-6 0Z" fill={PAINT.yellow} />
      <path d="M56 35q3-9 6 0q-3 3-6 0Z" fill={PAINT.pink} />
      <path
        d="M40 104Q34 92 38 80Q42 70 40 62H56Q54 70 58 80Q62 92 56 104Z"
        fill={PAINT.blue}
        opacity="0.6"
      />
      <circle cx="26" cy="98" r="6.5" fill="#e8a35a" opacity="0.85" />
      <path
        d="M72 104q-8 0-8-8q0-6 4-9q1-6 4-6q3 0 4 6q4 3 4 9q0 8-8 8Z"
        fill={PAINT.yellow}
        opacity="0.9"
      />
    </g>
    <g {...line} strokeWidth="0.35" opacity="0.5" filter={pencil}>
      <path d="M40 104Q34 92 38 80Q42 70 40 62H56Q54 70 58 80Q62 92 56 104Z" />
      <circle cx="26" cy="98" r="6.5" />
      <path d="M72 104q-8 0-8-8q0-6 4-9q1-6 4-6q3 0 4 6q4 3 4 9q0 8-8 8Z" />
      <path d="M8 106H92" />
    </g>
    <T x={10} y={120} size={5.5}>
      Still life, study 4
    </T>
    <T x={10} y={127} size={3.4} opacity={0.7}>
      tulips, an orange, a pear
    </T>
  </Page>,
  // An old mosque at dusk.
  <Page
    key="3"
    label="Old mosque at dusk, its dome in ultramarine and white, and four colour swatches"
  >
    <g filter={wash}>
      <rect x="10" y="14" width="80" height="40" fill={PAINT.pink} opacity="0.4" />
      <rect x="10" y="48" width="80" height="40" fill={PAINT.yellow} opacity="0.4" />
      <rect x="10" y="84" width="80" height="6" fill={PAINT.ochre} opacity="0.55" />
    </g>
    <g stroke="currentColor" strokeWidth="0.35" strokeOpacity="0.6">
      <rect x="24" y="60" width="44" height="26" fill="#efe4d0" />
      <path d="M30 60Q30 38 46 36Q62 38 62 60Z" fill={PAINT.blue} fillOpacity="0.7" />
      <rect x="70" y="34" width="8" height="52" fill="#efe4d0" />
      <rect x="68.5" y="42" width="11" height="2" fill="#efe4d0" />
      <path d="M70 34L74 25L78 34Z" fill={PAINT.blue} fillOpacity="0.7" />
    </g>
    <path d="M46 36V30" {...line} strokeWidth="0.5" />
    <circle cx="46" cy="29" r="1" fill={PAINT.gold} />
    <path d="M41 86V76a5 5 0 1 1 10 0V86Z" fill="currentColor" opacity="0.55" />
    {[29, 59].map((x) => (
      <path key={x} d={`M${x} 76V71a2 2 0 1 1 4 0V76Z`} fill="currentColor" opacity="0.45" />
    ))}
    <T x={10} y={101} size={5.5}>
      Old mosque at dusk
    </T>
    <T x={10} y={108} size={3.4} opacity={0.7}>
      dome: ultramarine and white
    </T>
    {[PAINT.pink, PAINT.yellow, PAINT.blue, PAINT.ochre].map((c, i) => (
      <circle key={c} cx={14 + i * 10} cy="120" r="3.6" fill={c} opacity="0.75" filter={wash} />
    ))}
  </Page>,
  // A page of colour tests.
  <Page
    key="4"
    label="Palette tests: twelve colour swatches, from ultramarine to gold. More water next time"
  >
    <T x={10} y={18} size={6}>
      Palette tests
    </T>
    {[
      ["#4a76a8", "Ultramarine"],
      ["#d9786b", "Rose"],
      ["#d9ae4a", "Ochre"],
      ["#9c88b8", "Violet"],
      ["#e8b07e", "Peach"],
      ["#9fbe92", "Sage"],
      ["#4a76a8", "light"],
      ["#d9786b", "light"],
      ["#d9ae4a", "light"],
      ["#2f4a6e", "Indigo"],
      ["#9e4a3e", "Brick"],
      ["#a8822e", "Gold"],
    ].map(([colour, name], i) => {
      const x = 12 + (i % 3) * 27;
      const y = 26 + Math.floor(i / 3) * 25;
      return (
        <g key={i}>
          <rect
            x={x}
            y={y}
            width="22"
            height="15"
            fill={colour}
            opacity={i >= 6 && i < 9 ? 0.35 : 0.75}
            filter={wash}
          />
          <T x={x} y={y + 20} size={3.2} opacity={0.75}>
            {name}
          </T>
        </g>
      );
    })}
    <T x={12} y={133} size={4.5}>
      more water next time
    </T>
  </Page>,
];

/** Watercolour, an artist's sketchbook: its colours (CSS variables), its cover and its pages. */
export const watercolour: BookTemplate = {
  name: "watercolour",
  label: "Watercolour",
  vars: {
    "--sb-board": "#d9cfbd",
    "--sb-board-inside": "#ede7da",
    "--sb-paper": "#fbf8f1",
    "--sb-blank": "#f3efe6",
    "--sb-edge-light": "#f8f4ec",
    "--sb-edge-dark": "#e6e0d3",
    "--demo-ink": "#2b2b33",
  },
  cover: cover,
  pages,
};
