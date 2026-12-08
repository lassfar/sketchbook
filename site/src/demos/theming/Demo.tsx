"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

// The book's look, through its CSS variables, set on its root with the `style` prop.
const navy = {
  "--sb-board": "#2f4858", // the boards' covering
  "--sb-board-inside": "#e9e3d6", // the boards' insides
  "--sb-paper": "#f3eee3", // the paper
  "--sb-edge-light": "#f1ebdf", // the page block's edges
  "--sb-focus": "#d9530f", // the focus ring: 3.7:1 or more on light and dark pages
} as CSSProperties;

const pages = ["Blue hour", "Ink", "Salt"].map((title) => (
  <article key={title} style={{ position: "absolute", inset: 0, padding: "14%", color: "#22303a" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{title}</p>
  </article>
));

const cover = (
  <p
    style={{
      position: "absolute",
      inset: 0,
      display: "grid",
      placeItems: "center",
      margin: 0,
      color: "#f3eee3",
      fontSize: "1.6em",
      letterSpacing: "0.08em",
    }}
  >
    NAVY
  </p>
);

export default function Navy() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  return (
    <>
      <Sketchbook
        ref={book}
        pages={pages}
        cover={cover}
        style={navy}
        singleBelow={480}
        maxHeight={440}
        aria-label="A navy sketchbook"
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
    </>
  );
}
