"use client";

import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

type Style = "debossed" | "band" | "stickers" | "plate";

// A cover is your own markup in the `cover` slot (classes in demo.css). Some styles also change
// the boards through the book's CSS variables.
const styles: Record<Style, { label: string; vars?: CSSProperties; art: ReactNode }> = {
  debossed: {
    label: "Debossed title",
    vars: { "--sb-board": "var(--demo-leather-dark)" } as CSSProperties, // a darker leather
    art: (
      <>
        <span className="cover-title cover-title--pressed">Sketchbook</span>
        <span className="cover-sub cover-sub--pressed">No. 1</span>
      </>
    ),
  },
  band: {
    label: "Elastic band",
    art: (
      <>
        <span className="paper-label">Sketchbook</span>
        <span className="cover-band" />
      </>
    ),
  },
  stickers: {
    label: "Stickers",
    vars: { "--sb-board": "var(--demo-kraft)", "--sb-board-image": "none" } as CSSProperties, // kraft
    art: (
      <>
        <span className="sticker sticker--round">hello!</span>
        <span className="sticker sticker--star" aria-hidden="true">
          ★
        </span>
        <span className="sticker sticker--tag">2026</span>
        <span className="sticker sticker--note">draw every day</span>
      </>
    ),
  },
  plate: {
    label: "Title plate",
    art: (
      <span className="cover-plate">
        <span className="cover-title">Sketchbook</span>
        <span className="cover-sub">Drawings · 2026</span>
      </span>
    ),
  },
};

// The back cover stays the same for every style.
const backCover = (
  <div className="cover cover--back">
    <span className="paper-label paper-label--small">Back cover</span>
  </div>
);

const pages = ["First", "Second", "Third", "Fourth"].map((word) => (
  <article key={word} className="demo-page">
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{word} page</p>
  </article>
));

export default function Covers() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  const [style, setStyle] = useState<Style>("debossed");
  const group = useId();
  const chosen = styles[style];

  return (
    <div className="demo-stack">
      <fieldset className="demo-options">
        <legend>Front cover</legend>
        {(Object.keys(styles) as Style[]).map((s) => (
          <label key={s}>
            <input
              type="radio"
              name={group}
              value={s}
              checked={style === s}
              onChange={() => setStyle(s)}
            />
            {styles[s].label}
          </label>
        ))}
      </fieldset>
      <Sketchbook
        ref={book}
        pages={pages}
        // A new key per style: the cover's content mounts again and fades in (demo.css).
        cover={
          <div key={style} className={`cover cover--${style}`}>
            {chosen.art}
          </div>
        }
        backCover={backCover}
        style={chosen.vars}
        singleBelow={480}
        maxHeight={440}
        aria-label="Sketchbook covers"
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
