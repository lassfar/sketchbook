"use client";

import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

export type Template =
  "kraft" | "forest" | "watercolour" | "riso" | "blueprint" | "ledger" | "black" | "nocturne";

// The watercolour pad's cover: paint washes and three cute stickers, plain SVG and CSS (demo.css).
const watercolour = (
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

// The night book's cover: a crescent moon (a disc with a bite masked out) and a constellation.
const nocturne = (
  <>
    <svg className="night-sky" viewBox="0 0 100 140" aria-hidden="true">
      <mask id="crescent">
        <rect width="100" height="140" fill="#fff" />
        <circle cx="80" cy="22" r="11" fill="#000" />
      </mask>
      <circle cx="74" cy="26" r="12" fill="#f1e6c8" mask="url(#crescent)" />
      <g stroke="#ece8df" strokeOpacity="0.5" strokeWidth="0.75">
        <path d="M18 58L31 50L44 62L37 78L54 84M44 62L58 56" fill="none" />
      </g>
      <g fill="#ece8df">
        <circle cx="18" cy="58" r="1.6" />
        <circle cx="31" cy="50" r="1.6" />
        <circle cx="44" cy="62" r="1.6" />
        <circle cx="37" cy="78" r="1.6" />
        <circle cx="54" cy="84" r="1.6" />
        <circle cx="58" cy="56" r="1.6" />
      </g>
    </svg>
    <span className="night-title">Nocturne</span>
  </>
);

// The architect's book's cover: a drawing in thin lines over the grid, and a title block.
const blueprint = (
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
const ruled =
  "linear-gradient(90deg, transparent 16%, rgb(192 80 77 / 0.6) 16% 16.6%, transparent 16.6% 17.6%, rgb(192 80 77 / 0.6) 17.6% 18.2%, transparent 18.2%), repeating-linear-gradient(transparent 0 6%, rgb(70 110 160 / 0.35) 6% calc(6% + 1px))";
const grid =
  "linear-gradient(rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%, linear-gradient(90deg, rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%";

// A template is a few of the book's CSS variables, set on its root with the `style` prop, and its
// own cover (classes in demo.css). --demo-ink is the pages' ink. On this site, a class per template
// also picks the textures (site.css): textures are images, so they stay out of this file.
// The home page's shelf of closed books reads this record too.
export const templates: Record<
  Template,
  { label: string; vars: Record<string, string>; cover: ReactNode }
> = {
  kraft: {
    label: "Kraft",
    vars: { "--sb-board": "#a07c55", "--demo-ink": "#2a2622" }, // the book's own colours
    cover: <span className="paper-label">Sketchbook</span>,
  },
  forest: {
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
  },
  watercolour: {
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
    cover: watercolour,
  },
  riso: {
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
  },
  blueprint: {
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
    cover: blueprint,
  },
  ledger: {
    label: "Ledger",
    vars: {
      "--sb-board": "#6b2a2a",
      "--sb-board-inside": "#e6dfcc",
      "--sb-paper": "#eef0df",
      "--sb-blank": "#e6e8d6",
      "--sb-edge-light": "#ecedde",
      "--sb-edge-dark": "#d6d8c4",
      "--demo-ink": "#2b2a3a",
      "--demo-page-lines": ruled,
    },
    cover: (
      <>
        <span className="ledger-corner ledger-corner--top" />
        <span className="ledger-corner ledger-corner--bottom" />
        <span className="ledger-label">
          <span className="ledger-title">Ledger</span>
          <span className="ledger-sub">Accounts · 1926</span>
        </span>
      </>
    ),
  },
  black: {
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
  },
  nocturne: {
    label: "Nocturne",
    vars: {
      "--sb-board": "#2b2d42",
      "--sb-board-inside": "#2a2a30",
      "--sb-paper": "#1e1e22", // black paper, white ink
      "--sb-blank": "#19191c",
      "--sb-edge-light": "#34343a",
      "--sb-edge-dark": "#121215",
      "--sb-shade": "0 0 0", // a warm shadow would show brown in the gutter of black paper
      "--demo-ink": "#ece8df",
    },
    cover: nocturne,
  },
};

const times = ["Morning", "Noon", "Evening", "Night"];

export default function Templates() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  const [template, setTemplate] = useState<Template>("kraft");
  const [switches, setSwitches] = useState(0);
  const group = useId();
  const chosen = templates[template];
  // The focus ring: 3:1 or more on light and dark pages, whatever the template.
  const style = { "--sb-focus": "#d9530f", ...chosen.vars } as CSSProperties;
  // On each switch the whole book fades back in: textures are images and can't ease, so this
  // softens their swap. Two classes in turn restart the fade (demo.css), with no timer.
  const fade = switches === 0 ? "" : ` demo-refresh-${switches % 2}`;
  const pages = times.map((time) => (
    <article key={time} className="demo-page">
      <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{time}</p>
    </article>
  ));

  return (
    <div className="demo-stack">
      <fieldset className="demo-options">
        <legend>Template</legend>
        {(Object.keys(templates) as Template[]).map((t) => (
          <label key={t}>
            <input
              type="radio"
              name={group}
              value={t}
              checked={template === t}
              onChange={() => {
                setTemplate(t);
                setSwitches((n) => n + 1);
              }}
            />
            {templates[t].label}
          </label>
        ))}
      </fieldset>
      <Sketchbook
        ref={book}
        pages={pages}
        // The cover mounts again too, and fades in (.cover in demo.css).
        cover={
          <div key={template} className={`cover cover--${template}`}>
            {chosen.cover}
          </div>
        }
        className={`template--${template}${fade}`}
        style={style}
        singleBelow={480}
        maxHeight={440}
        aria-label="Sketchbook templates"
        onChange={setState}
      />
      <div className="demo-bar">
        <button
          type="button"
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Previous
        </button>
        <button
          type="button"
          aria-disabled={!state?.canNext}
          onClick={() => void (state?.canNext && book.current?.next())}
        >
          Next
        </button>
      </div>
    </div>
  );
}
