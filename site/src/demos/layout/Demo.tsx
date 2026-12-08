"use client";

import { useId, useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

type Layout = "auto" | "spread" | "single";

const pages = ["One", "Two", "Three", "Four", "Five"].map((word, i) => (
  <article key={word} style={{ position: "absolute", inset: 0, padding: "14%", color: "#2a2622" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>Page {i + 1}</p>
    <p>{word}</p>
  </article>
));

const insideCover = (
  <p
    style={{
      position: "absolute",
      inset: 0,
      display: "grid",
      placeItems: "center",
      margin: 0,
      color: "#2a2622",
    }}
  >
    Inside the cover
  </p>
);

const choices: { value: Layout; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "spread", label: "Two pages" },
  { value: "single", label: "One page" },
];

export default function Layouts() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  const [layout, setLayout] = useState<Layout>("auto");
  const group = useId(); // one radio group per demo, even with two on a page

  return (
    <>
      <fieldset className="demo-options">
        <legend>Layout</legend>
        {choices.map((c) => (
          <label key={c.value}>
            <input
              type="radio"
              name={group}
              value={c.value}
              checked={layout === c.value}
              onChange={() => setLayout(c.value)}
            />
            {c.label}
          </label>
        ))}
      </fieldset>
      <Sketchbook
        ref={book}
        pages={pages}
        insideCover={insideCover}
        defaultPage={0}
        layout={layout} // a change keeps the place
        singleBelow={480} // with "auto": one page under 480 px of width
        maxHeight={440}
        aria-label="Five pages"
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
        <span className="demo-line">
          {state ? `Showing: ${state.layout === "spread" ? "two pages" : "one page"}` : ""}
        </span>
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
