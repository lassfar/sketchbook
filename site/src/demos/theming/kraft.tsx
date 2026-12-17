import type { BookTemplate } from "./Book.tsx";
import { arabic, line, Page, PAINT, pencil, sans, serif, T, wash } from "./drawing.tsx";

const pages = [
  // Marrakech on foot, drawn as a city map: the walls and the garden, then the walk between them.
  <Page
    key="1"
    label="Day 3, Marrakech: a hand-drawn city map with north to the right. The Koutoubia stands inside the medina walls, west of Jemaa el-Fna; a dotted route runs north from the square to the Majorelle garden, outside the walls. A compass and a 1 km scale"
  >
    <T x={10} y={18} size={6.5}>
      Day 3 · Marrakech
    </T>
    <path d="M12 48L48 42L54 70L50 108L14 112Z" fill="#d9a07a" opacity="0.35" filter={wash} />
    <path
      d="M12 48L48 42L54 70L50 108L14 112Z"
      fill="none"
      stroke="#b5562f"
      strokeWidth="0.6"
      opacity="0.7"
    />
    <path
      d="M74 62C82 58 92 64 90 74C88 84 76 86 72 78C68 72 70 64 74 62Z"
      fill={PAINT.green}
      opacity="0.55"
      filter={wash}
    />
    <path
      d="M28 90C36 84 48 86 58 82C66 80 74 84 84 80"
      fill="none"
      stroke={PAINT.red}
      strokeWidth="0.7"
      strokeDasharray="1.6 1.4"
    />
    <circle cx="28" cy="90" r="1.7" fill={PAINT.red} />
    <circle cx="84" cy="80" r="1.7" fill={PAINT.red} />
    <path d="M30 62h4v-6l-2-3-2 3Z" fill="currentColor" opacity="0.7" />
    <T x={18} y={98} size={3.8}>
      Jemaa el-Fna
    </T>
    <T x={70} y={89} size={3.8}>
      Majorelle
    </T>
    <T x={32} y={67} size={3.8} anchor="middle">
      Koutoubia
    </T>
    {/* North is to the right: the Koutoubia is west of the square, Majorelle north of it. */}
    <g transform="translate(80 40)">
      <circle r="6" {...line} strokeWidth="0.4" opacity="0.6" />
      <path d="M7.5 0L0 1.8L1.6 0L0-1.8Z" fill="currentColor" />
      <T x={10.5} y={1} size={3} anchor="middle" font={serif}>
        N
      </T>
    </g>
    <path d="M14 126H34M14 124.5V127.5M24 125V127M34 124.5V127.5" {...line} strokeWidth="0.4" />
    <T x={37} y={127.5} size={3}>
      1 km
    </T>
  </Page>,
  // A train ticket, a stamp and a few lines.
  <Page
    key="2"
    label="A train ticket, second class, from Casablanca to Marrakech, number 0427, 12 November; a round Marrakech stamp in Latin and Arabic letters, 2026, and a note: three hours south, fields, then red earth, the red city at the end of the line"
  >
    <g transform="rotate(-6 45 36)">
      <rect
        x="12"
        y="22"
        width="66"
        height="27"
        rx="1"
        fill="#f3e2b8"
        stroke="currentColor"
        strokeWidth="0.3"
      />
      <path d="M64 22V49" stroke="currentColor" strokeWidth="0.4" strokeDasharray="1 1" />
      <T x={16} y={30} size={3.6} font={sans} weight={700}>
        TRAIN · 2nd class
      </T>
      <T x={16} y={37} size={3.4} font={sans}>
        Casablanca → Marrakech
      </T>
      <T x={16} y={44} size={3} font={sans} opacity={0.7}>
        No. 0427 · 12.11
      </T>
      <T x={71} y={37} size={3} font={sans} anchor="middle" weight={700}>
        1×
      </T>
    </g>
    <rect
      x="58"
      y="16"
      width="16"
      height="5"
      fill="#e8dcc0"
      opacity="0.85"
      transform="rotate(28 66 18)"
    />
    <g transform="translate(72 68) rotate(12)" opacity="0.75" fill="none">
      <circle r="12.5" stroke="#9e3b2c" strokeWidth="0.7" filter={pencil} />
      <circle r="10" stroke="#9e3b2c" strokeWidth="0.4" filter={pencil} />
      <T x={0} y={-3} size={2.7} anchor="middle" font={sans} fill="#9e3b2c" weight={700}>
        MARRAKECH
      </T>
      <T x={0} y={2.6} size={3.6} anchor="middle" font={arabic} fill="#9e3b2c">
        مراكش
      </T>
      <T x={0} y={7.2} size={2.5} anchor="middle" font={sans} fill="#9e3b2c">
        2026
      </T>
    </g>
    {[
      "Three hours south,",
      "fields, then red earth.",
      "The red city at the",
      "end of the line.",
    ].map((text, i) => (
      <T key={text} x={12} y={94 + i * 9} size={4.8}>
        {text}
      </T>
    ))}
  </Page>,
  // Mint tea: a small decorated glass and a silver teapot on a brass tray.
  <Page
    key="3"
    label="Atay, again, with the word also written in Arabic: a small decorated glass of mint tea and a silver Moroccan teapot on a brass tray. 12 November, Jemaa el-Fna, the fourth today"
  >
    <ellipse cx="54" cy="96" rx="40" ry="5" fill={PAINT.gold} opacity="0.4" filter={wash} />
    <ellipse cx="54" cy="96" rx="40" ry="5" {...line} strokeWidth="0.35" opacity="0.5" />
    {/* The glass: the tea, its gold band, two sprigs of mint, the steam. */}
    <g {...line} strokeWidth="0.4" opacity="0.45">
      <path d="M28 54q-2-3 0-6q2-3 0-6" />
      <path d="M33 54q-2-3 0-6q2-3 0-6" />
    </g>
    <path
      d="M23.4 68L25.6 92Q30.5 95 35.4 92L37.6 68Z"
      fill="#b7862e"
      opacity="0.6"
      filter={wash}
    />
    <g fill={PAINT.leaf} opacity="0.85">
      <ellipse cx="27" cy="60" rx="1.6" ry="3.6" transform="rotate(-24 27 60)" />
      <ellipse cx="31.5" cy="58.5" rx="1.6" ry="3.8" transform="rotate(10 31.5 58.5)" />
      <ellipse cx="35" cy="61" rx="1.5" ry="3.2" transform="rotate(32 35 61)" />
    </g>
    <path d="M22.6 65.5H38.4" stroke={PAINT.gold} strokeWidth="2.2" opacity="0.9" />
    <path
      d="M23.2 69.5q1.2 2 2.4 0q1.2 2 2.4 0q1.2 2 2.4 0q1.2 2 2.4 0q1.2 2 2.4 0q1.2 2 2.4 0"
      fill="none"
      stroke={PAINT.gold}
      strokeWidth="0.5"
    />
    <g {...line} strokeWidth="0.55" filter={pencil}>
      <path d="M22.4 63L25.6 92Q30.5 95.4 35.4 92L38.6 63" />
      <ellipse cx="30.5" cy="63" rx="8.1" ry="1.2" />
    </g>
    {/* The teapot: a round body on a small foot, a domed lid and its finial, a long spout that
        starts low, the handle. */}
    <path d="M63 89C52 87 52 74 62 71H74C84 74 84 87 73 89Z" fill="#c3c7cc" opacity="0.75" />
    <path d="M63 89H73L75 92.6H61Z" fill="#c3c7cc" opacity="0.75" />
    <path d="M62.6 71C62.6 64.6 73.4 64.6 73.4 71Z" fill="#d3d6da" opacity="0.8" />
    <g {...line} strokeWidth="0.55" filter={pencil}>
      <path d="M63 89C52 87 52 74 62 71H74C84 74 84 87 73 89Z" />
      <path d="M63 89H73L75 92.6H61Z" />
      <path d="M62.6 71C62.6 64.6 73.4 64.6 73.4 71" />
      <path d="M68 66.2V62.6" />
      <path d="M80.6 84.6C87 85 89.6 78 94.6 67.4" strokeWidth="1.1" />
      <path d="M55.4 75.4C47.4 74.6 47.4 86.4 56 85" strokeWidth="1.1" />
    </g>
    <circle cx="68" cy="61.6" r="1.3" fill={PAINT.gold} />
    <g {...line} strokeWidth="0.3" opacity="0.35">
      <path d="M56.4 80q11.6 4 23.2 0" />
      <path d="M58.6 75.4q9.4 3 18.8 0" />
    </g>
    <path d="M60 77q2-3.4 5-3.8" {...line} strokeWidth="0.8" stroke="#fbfaf4" opacity="0.8" />
    <T x={12} y={113} size={5.5}>
      Atay, again
    </T>
    <T x={12} y={121} size={4.6} font={arabic}>
      أتاي
    </T>
    <T x={12} y={129} size={3.6} opacity={0.7}>
      12 Nov · Jemaa el-Fna · the fourth today
    </T>
  </Page>,
  // A list of places, and a photo of the minaret.
  <Page
    key="4"
    label="To see: the Koutoubia and Jemaa el-Fna, ticked; the Bahia Palace and the Jardin Majorelle. Beside it, a photo of the Koutoubia minaret"
  >
    <T x={12} y={20} size={6.5}>
      To see
    </T>
    {["Koutoubia", "Jemaa el-Fna", "Bahia Palace", "Jardin Majorelle"].map((text, i) => (
      <g key={text}>
        <rect x="13" y={27 + i * 10} width="4" height="4" {...line} strokeWidth="0.4" />
        {i < 2 && (
          <path
            d={`M13.6 ${29.2 + i * 10}l1.5 1.7l3.2-3.8`}
            fill="none"
            stroke={PAINT.red}
            strokeWidth="0.7"
          />
        )}
        <T x={21} y={31 + i * 10} size={4.5}>
          {text}
        </T>
      </g>
    ))}
    <g transform="rotate(4 60 100)">
      <rect
        x="40"
        y="72"
        width="42"
        height="52"
        fill="#fbf7ee"
        stroke="currentColor"
        strokeWidth="0.2"
      />
      <rect x="43" y="75" width="36" height="38" fill="#9fb8cc" opacity="0.6" />
      {/* The Koutoubia: a square tower, its lantern, a small dome and three gold balls. */}
      <rect
        x="56"
        y="88"
        width="10"
        height="25"
        fill="#c98a5e"
        stroke="currentColor"
        strokeWidth="0.3"
      />
      <path d="M55.4 88.6H66.6" stroke="currentColor" strokeWidth="0.5" />
      <rect
        x="58.4"
        y="82"
        width="5.2"
        height="6"
        fill="#c98a5e"
        stroke="currentColor"
        strokeWidth="0.3"
      />
      <path d="M58.6 82a2.4 2.4 0 0 1 4.8 0Z" fill="#7f9a6b" />
      <path d="M61 79.6V77" stroke="currentColor" strokeWidth="0.3" />
      {[78.6, 77.3, 76.1].map((y, i) => (
        <circle key={y} cx="61" cy={y} r={0.75 - i * 0.12} fill={PAINT.gold} />
      ))}
      <path
        d="M59 93v3.4M63 93v3.4M59 100v3.4M63 100v3.4"
        stroke="currentColor"
        strokeWidth="0.6"
      />
      <path d="M58.6 106.6a2.4 2.4 0 0 1 4.8 0V110h-4.8Z" fill="currentColor" opacity="0.5" />
      {/* A palm beside it. */}
      <path d="M48.5 113C48.2 106 48.8 100 49.6 95" {...line} strokeWidth="0.7" opacity="0.8" />
      <g fill={PAINT.leaf} opacity="0.9">
        <ellipse cx="46.6" cy="95" rx="3.6" ry="1" transform="rotate(20 46.6 95)" />
        <ellipse cx="52.4" cy="94.6" rx="3.6" ry="1" transform="rotate(-20 52.4 94.6)" />
        <ellipse cx="49.6" cy="93" rx="1" ry="3" />
      </g>
      <rect x="43" y="108" width="36" height="5" fill="#d2a679" opacity="0.6" />
      <T x={61} y={120} size={4} anchor="middle">
        Koutoubia
      </T>
    </g>
    <rect
      x="52"
      y="68"
      width="16"
      height="5"
      fill="#e8dcc0"
      opacity="0.85"
      transform="rotate(-8 60 70)"
    />
  </Page>,
];

/** Kraft, a travel journal (Marrakech): its colours (CSS variables), its cover and its pages. */
export const kraft: BookTemplate = {
  name: "kraft",
  label: "Kraft",
  vars: { "--sb-board": "#a07c55", "--demo-ink": "#2a2622" }, // the book's own colours
  // A paper label and a thin black elastic band (demo.css).
  cover: (
    <>
      <span className="paper-label">Sketchbook</span>
      <span className="cover-band cover-band--thin" />
    </>
  ),
  pages,
};
