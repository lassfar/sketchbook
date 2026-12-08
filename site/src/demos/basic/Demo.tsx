"use client";

import { useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const pages = ["Monday", "Tuesday", "Wednesday", "Thursday"].map((day) => (
  <article key={day} style={{ position: "absolute", inset: 0, padding: "12%", color: "#2a2622" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{day}</p>
  </article>
));

// The pages and covers are yours to lay out and colour: the book sets no text colour, so a page
// would take your site's (light text, in a dark theme). The cover's content starts at the board's
// top-left corner.
const cover = (
  <p
    style={{
      position: "absolute",
      inset: 0,
      display: "grid",
      placeItems: "center",
      margin: 0,
      fontSize: "2em",
      color: "#2a2622",
    }}
  >
    My diary
  </p>
);

export default function Diary() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  return (
    <>
      <Sketchbook
        ref={book}
        pages={pages}
        cover={cover}
        aria-label="My diary"
        onChange={setState}
        maxHeight={480} // the tallest it grows, in px (by default: the window's height)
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
