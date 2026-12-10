import type { BookTemplate } from "./Book.tsx";
import { calligraphy, line, Page, PAINT, pencil, serif, T } from "./drawing.tsx";

/** An eight-pointed star: sixteen points, outer radius r. */
function star(cx: number, cy: number, r: number): string {
  const inner = r * 0.765;
  const points: string[] = [];
  for (let k = 0; k < 16; k++) {
    const radius = k % 2 === 0 ? r : inner;
    const angle = (Math.PI / 8) * k - Math.PI / 2;
    points.push(
      `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return points.join(" ");
}

const pages = [
  // A pattern of eight-pointed stars.
  <Page key="1" label="A pattern of twelve eight-pointed stars, the khatam, half of them filled">
    {Array.from({ length: 12 }, (_, i) => {
      const cx = 24 + (i % 3) * 26;
      const cy = 26 + Math.floor(i / 3) * 26;
      const filled = (i + Math.floor(i / 3)) % 2 === 0;
      return (
        <g key={i}>
          <circle cx={cx} cy={cy} r="11" {...line} strokeWidth="0.2" opacity="0.25" />
          <polygon
            points={star(cx, cy, 11)}
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="0.5"
          />
          {i % 3 < 2 && <path d={`M${cx + 11} ${cy}H${cx + 15}`} {...line} strokeWidth="0.5" />}
          {i < 9 && <path d={`M${cx} ${cy + 11}V${cy + 15}`} {...line} strokeWidth="0.5" />}
          <circle cx={cx} cy={cy} r="1.2" fill={filled ? PAINT.red : "currentColor"} />
        </g>
      );
    })}
    <T x={12} y={130} size={4.2} font={{ ...serif, fontStyle: "italic" }}>
      Khatam: the eight-fold star
    </T>
  </Page>,
  // Calligraphy practice: salām, "peace".
  <Page
    key="2"
    label="Calligraphy practice in Naskh script: the word salām, peace, in Arabic, with rows of the letters bā and sīn, and a small red seal reading khaṭṭ, calligraphy"
  >
    <path d="M10 46H82M10 66H82" stroke="currentColor" strokeWidth="0.2" opacity="0.3" />
    {[0, 1, 2, 3, 4].map((k) => (
      <rect
        key={k}
        x="86"
        y={42 + k * 4.4}
        width="3"
        height="3"
        fill="currentColor"
        transform={`rotate(45 87.5 ${43.5 + k * 4.4})`}
      />
    ))}
    <T x={46} y={66} size={30} font={calligraphy} anchor="middle">
      سلام
    </T>
    <T x={88} y={96} size={14} font={calligraphy} anchor="end" opacity={0.5}>
      ب ب ب ب ب
    </T>
    <T x={88} y={116} size={14} font={calligraphy} anchor="end" opacity={0.35}>
      س س س س
    </T>
    <rect x="12" y="123" width="10" height="10" fill="none" stroke={PAINT.red} strokeWidth="0.8" />
    <T x={17} y={130.5} size={6} font={calligraphy} anchor="middle" fill={PAINT.red}>
      خط
    </T>
    <T x={27} y={130} size={3.8} font={{ ...serif, fontStyle: "italic" }}>
      Naskh · salām, peace
    </T>
  </Page>,
  // How the star is drawn: one circle, two squares.
  <Page
    key="3"
    label="One circle, two squares: how the star is drawn. 1, a circle; 2, eight points on it; 3, two squares through them"
  >
    <g filter={pencil}>
      <circle cx="50" cy="56" r="30" {...line} strokeWidth="0.4" opacity="0.5" />
      <g stroke="currentColor" strokeWidth="0.25" strokeDasharray="1 1" opacity="0.4">
        {Array.from({ length: 4 }, (_, k) => {
          const a = (Math.PI / 4) * k;
          return (
            <path
              key={k}
              d={`M${50 - 34 * Math.cos(a)} ${56 - 34 * Math.sin(a)}L${50 + 34 * Math.cos(a)} ${56 + 34 * Math.sin(a)}`}
            />
          );
        })}
      </g>
      <rect x="28.8" y="34.8" width="42.4" height="42.4" {...line} strokeWidth="0.6" />
      <rect
        x="28.8"
        y="34.8"
        width="42.4"
        height="42.4"
        {...line}
        strokeWidth="0.6"
        transform="rotate(45 50 56)"
      />
      <polygon points={star(50, 56, 30)} fill={PAINT.red} opacity="0.12" />
    </g>
    <circle cx="50" cy="56" r="0.9" fill="currentColor" />
    <T x={12} y={104} size={4} font={{ ...serif, fontStyle: "italic" }}>
      One circle, two squares
    </T>
    {["1. a circle", "2. eight points on it", "3. two squares through them"].map((text, i) => (
      <T key={text} x={14} y={114 + i * 6.5} size={3.6} font={serif} opacity={0.8}>
        {text}
      </T>
    ))}
  </Page>,
  // Calligraphy: nūr, "light", and the reed pen.
  <Page
    key="4"
    label="Calligraphy in Thuluth script: the word nūr, light, in Arabic, with a reed pen whose nib is cut at 45 degrees and an ink pot"
  >
    <path d="M10 48H90M10 70H90" stroke="currentColor" strokeWidth="0.2" opacity="0.3" />
    <T x={50} y={70} size={34} font={calligraphy} anchor="middle">
      نور
    </T>
    <T x={12} y={88} size={4}>
      nib cut at 45°
    </T>
    <path
      d="M18 120L74 97L79 95.6L76 99.4L20 122.4Z"
      fill="#c8a46a"
      stroke="currentColor"
      strokeWidth="0.3"
    />
    <rect x="80" y="104" width="10" height="11" rx="1.5" fill="currentColor" />
    <ellipse cx="85" cy="104" rx="5" ry="1.4" fill="#444" />
    <T x={12} y={134} size={3.8} font={{ ...serif, fontStyle: "italic" }}>
      Thuluth · nūr, light
    </T>
  </Page>,
];

/**
 * Black, a book of patterns and calligraphy: its colours (CSS variables), its cover and its
 * pages.
 */
export const black: BookTemplate = {
  name: "black",
  label: "Black",
  vars: {
    "--sb-board": "#262626",
    "--sb-board-inside": "#e6e0d4",
    "--sb-paper": "#f4f0e8",
    "--sb-blank": "#ece7dd",
    "--sb-edge-light": "#f2ede4",
    "--sb-edge-dark": "#ddd6c9",
    "--demo-ink": "#1f1f1f",
  },
  cover: (
    <>
      <span className="cover-title cover-title--blind">No. 7</span>
      <span className="cover-band cover-band--red" />
    </>
  ),
  pages,
};
