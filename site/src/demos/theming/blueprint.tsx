import type { BookTemplate } from "./Book.tsx";
import { type Font, line, Page, sans, T } from "./drawing.tsx";

// The architect's book's cover: a drawing in thin lines over the grid, and a title block.
const cover = (
  <>
    <svg className="plan-drawing" viewBox="0 0 100 70" aria-hidden="true">
      <g fill="none" stroke="#f2f6fa" strokeWidth="1.2">
        <circle cx="34" cy="30" r="16" />
        <path d="M12 30h44M34 8v44M12 62h44M12 58v8M56 58v8" />
      </g>
    </svg>
    <span className="plan-block">
      <span className="plan-title">Plan</span>
      <span className="plan-sheet">Sheet A-01 · 1:50</span>
    </span>
  </>
);

// The pages' own lines, drawn under the text (.demo-page in demo.css reads --demo-page-lines).
const grid =
  "linear-gradient(rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%, linear-gradient(90deg, rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%";

const blue: Font = { ...sans, letterSpacing: "0.04em" };

/** A dimension line from (x1, y) to (x2, y), with ticks and its value above. */
function Dim({ x1, x2, y, value }: { x1: number; x2: number; y: number; value: string }) {
  return (
    <g>
      <path
        d={`M${x1} ${y}H${x2}M${x1} ${y - 2}V${y + 2}M${x2} ${y - 2}V${y + 2}`}
        {...line}
        strokeWidth="0.3"
      />
      <T x={(x1 + x2) / 2} y={y - 1.6} size={3} font={blue} anchor="middle">
        {value}
      </T>
    </g>
  );
}

const stairs = (() => {
  let d = "M18 112";
  for (let i = 0; i < 7; i++) d += "h8v-6";
  return d + "h8";
})();

const pages = [
  // A ground floor plan.
  <Page
    key="1"
    label="Ground floor plan, scale 1:100, sheet A-01: living room, kitchen, bedroom and bathroom, 8.40 m wide"
  >
    <Dim x1={14} x2={86} y={17} value="8.40" />
    <rect x="14" y="24" width="72" height="60" {...line} strokeWidth="1.6" />
    <path d="M50 24V44M50 54V64M14 64H26M36 64H50M50 52H66M76 52H86" {...line} strokeWidth="1" />
    <g {...line} strokeWidth="0.3">
      <path d="M50 54a10 10 0 0 0-10-10" strokeDasharray="1 0.8" />
      <path d="M26 64a10 10 0 0 1 10-10" strokeDasharray="1 0.8" />
      <path d="M40 84V76" />
    </g>
    <g fill="#eef3f7" stroke="currentColor" strokeWidth="0.35">
      <rect x="24" y="23" width="16" height="2" />
      <rect x="62" y="23" width="14" height="2" />
      <rect x="85" y="64" width="2" height="12" />
    </g>
    <T x={24} y={46} size={3.4} font={blue}>
      LIVING
    </T>
    <T x={58} y={40} size={3.4} font={blue}>
      KITCHEN
    </T>
    <T x={62} y={70} size={3.4} font={blue}>
      BED
    </T>
    <T x={22} y={76} size={3.4} font={blue}>
      BATH
    </T>
    <rect x="14" y="98" width="72" height="24" {...line} strokeWidth="0.5" />
    <path d="M14 104H86M68 104V122" {...line} strokeWidth="0.3" />
    <T x={17} y={102.6} size={3.2} font={blue} weight={700}>
      GROUND FLOOR PLAN
    </T>
    <T x={17} y={111} size={3} font={blue}>
      Scale 1:100
    </T>
    <T x={17} y={117} size={3} font={blue}>
      Sheet A-01 · 12.11
    </T>
    <path d="M77 120L77 108L80 116L74 116Z" fill="currentColor" opacity="0.8" />
  </Page>,
  // A dome in section.
  <Page
    key="2"
    label="Section A–A, 1:200: a dome 12 metres across and 9.5 metres high, on two walls with arched doors"
  >
    <T x={14} y={20} size={4} font={blue} weight={700}>
      SECTION A–A
    </T>
    <T x={14} y={26} size={3} font={blue}>
      1:200
    </T>
    <path
      d="M50 28V118"
      stroke="currentColor"
      strokeWidth="0.3"
      strokeDasharray="4 1 1 1"
      opacity="0.6"
    />
    <g fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="0.6">
      <rect x="22" y="70" width="8" height="42" />
      <rect x="70" y="70" width="8" height="42" />
    </g>
    <path d="M22 70A28 28 0 0 1 78 70" {...line} strokeWidth="1.2" />
    <path d="M30 70A20 20 0 0 1 70 70" {...line} strokeWidth="0.6" />
    <rect x="46" y="36" width="8" height="6" {...line} strokeWidth="0.6" />
    <path d="M50 36V29" {...line} strokeWidth="0.6" />
    <path
      d="M36 112V96a6 6 0 0 1 12 0V112M52 112V96a6 6 0 0 1 12 0V112"
      {...line}
      strokeWidth="0.4"
    />
    <path d="M10 112H90" {...line} strokeWidth="1" />
    <Dim x1={22} x2={78} y={122} value="Ø 12.0 m" />
    <path d="M86 112V42M84 112H88M84 42H88" {...line} strokeWidth="0.3" />
    <T x={88} y={80} size={3} font={blue}>
      h 9.5
    </T>
  </Page>,
  // An entrance with a horseshoe arch.
  <Page
    key="3"
    label="Entry elevation, 1:50: a facade with a horseshoe arch door 2.40 m wide, a band of diamonds and two small arched windows"
  >
    <T x={14} y={20} size={4} font={blue} weight={700}>
      ENTRY ELEVATION
    </T>
    <T x={14} y={26} size={3} font={blue}>
      1:50
    </T>
    <path
      d="M16 40l4-4l4 4l4-4l4 4l4-4l4 4l4-4l4 4l4-4l4 4l4-4l4 4l4-4l4 4l4-4l4 4"
      {...line}
      strokeWidth="0.5"
    />
    <rect x="18" y="40" width="64" height="72" {...line} strokeWidth="1" />
    <g fill="none" stroke="currentColor" strokeWidth="0.35">
      {Array.from({ length: 15 }, (_, i) => (
        <path key={i} d={`M${22 + i * 4} 64l2-2l2 2l-2 2Z`} />
      ))}
    </g>
    <rect x="36" y="70" width="28" height="42" {...line} strokeWidth="0.6" />
    <path d="M42 112V88A10 10 0 1 1 58 88V112" {...line} strokeWidth="0.9" />
    <path d="M24 56V50a4 4 0 1 1 8 0V56ZM68 56V50a4 4 0 1 1 8 0V56Z" {...line} strokeWidth="0.6" />
    <path d="M14 112H86M12 116H88M10 120H90" {...line} strokeWidth="0.5" />
    <Dim x1={42} x2={58} y={128} value="2.40" />
  </Page>,
  // A stair in detail.
  <Page key="4" label="Detail 3, stair, sheet A-04, 1:20: risers of 17 cm and treads of 28 cm">
    <T x={14} y={20} size={4} font={blue} weight={700}>
      DETAIL 3 · STAIR
    </T>
    <path d={stairs} {...line} strokeWidth="0.9" />
    <path d="M18 118L82 76" {...line} strokeWidth="0.6" />
    <path d="M18 112V118M82 70V76" {...line} strokeWidth="0.6" />
    <path d="M22 100L84 58" {...line} strokeWidth="0.6" />
    {[0, 2, 4, 6].map((i) => (
      <path
        key={i}
        d={`M${22 + i * 8} ${112 - i * 6}V${100 - i * 5.4}`}
        {...line}
        strokeWidth="0.3"
      />
    ))}
    <path d="M42 94L58 104" {...line} strokeWidth="0.3" />
    <T x={59} y={106} size={3} font={blue}>
      RISER 17 cm
    </T>
    <path d="M30 104L22 82" {...line} strokeWidth="0.3" />
    <T x={12} y={80} size={3} font={blue}>
      TREAD 28 cm
    </T>
    <rect x="14" y="124" width="72" height="10" {...line} strokeWidth="0.5" />
    <T x={17} y={130.4} size={3} font={blue}>
      Sheet A-04 · 1:20
    </T>
  </Page>,
];

/** Blueprint, an architect's notebook: its colours (CSS variables), its cover and its pages. */
export const blueprint: BookTemplate = {
  name: "blueprint",
  label: "Blueprint",
  vars: {
    "--sb-board": "#1f4e79",
    "--sb-board-inside": "#dfe7ee",
    "--sb-paper": "#eef3f7",
    "--sb-blank": "#e6edf3",
    "--sb-edge-light": "#edf2f6",
    "--sb-edge-dark": "#cfdae4",
    "--demo-ink": "#16324f",
    "--demo-page-lines": grid,
  },
  cover: cover,
  pages,
};
