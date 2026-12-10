"use client";

import { useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const seasons = ["Spring", "Summer", "Autumn", "Winter"];

// Twelve pages, three per season. Their ink comes from .demo-page (demo.css).
const pages = seasons.flatMap((season) =>
  [1, 2, 3].map((n) => (
    <article key={`${season}-${n}`} className="demo-page">
      <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{season}</p>
      <p>Sketch {n}</p>
    </article>
  )),
);

// Chapters: the first page of each season (0-based).
const chapters = seasons.map((title, i) => ({ title, page: i * 3 }));

/** Where the book is, in words: the visible twin of the book's own live line. */
function line(s: SketchbookState | null): string {
  if (!s) return "";
  if (s.closed) return s.closed === "front" ? "Front cover" : "Back cover";
  const [first, last] = [s.pages[0], s.pages[s.pages.length - 1]];
  if (first === undefined || last === undefined) {
    return s.inside === "back" ? "Inside back cover" : "Inside front cover";
  }
  return first === last
    ? `Page ${first + 1} of ${s.total}`
    : `Pages ${first + 1}–${last + 1} of ${s.total}`;
}

export default function Seasons() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  // The season of the last page showing: a spread can end one season and open the next, and the
  // chapter you went to is then the page on the right.
  const last = state?.pages[state.pages.length - 1];
  const current = last === undefined ? -1 : Math.floor(last / 3);

  return (
    <>
      <div className="demo-bar demo-bar--choices" role="group" aria-label="Chapters">
        {chapters.map((c) => (
          <button
            key={c.title}
            type="button"
            aria-current={current === c.page / 3 ? "true" : undefined}
            onClick={() => void book.current?.goToPage(c.page)}
          >
            {c.title}
          </button>
        ))}
      </div>
      <Sketchbook
        ref={book}
        pages={pages}
        aria-label="Four seasons"
        onChange={setState}
        singleBelow={480} // two pages from 480 px of width (default 720)
        maxHeight={440}
      />
      <div className="demo-bar">
        <button
          type="button"
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Previous
        </button>
        {/* Plain text: the book already announces each move, so this isn't a live region. */}
        <span className="demo-line">{line(state)}</span>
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
