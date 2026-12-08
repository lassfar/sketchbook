import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";
import { Boards, Brush, Calm, Fold, Keys, Layouts, Parcel, Weight } from "./doodles.tsx";

/**
 * The home page's book: a tour of the package, one feature per page, with the buttons and the
 * visible page line a project adds around it. The book reads its own place to screen readers
 * (its live line), so the visible line is plain text.
 */

interface Stop {
  title: string;
  text: ReactNode;
  doodle: () => ReactElement;
}

const stops: Stop[] = [
  {
    title: "Pull a corner",
    text: "Press on the outer part of a page and pull its corner. The paper folds along a true fold line.",
    doodle: Fold,
  },
  {
    title: "A little weight",
    text: "Let go and the page turns, or falls back if it didn't go far enough. A flick turns it too.",
    doodle: Weight,
  },
  {
    title: "Two boards",
    text: "The covers swing open and closed on their hinge, and their insides are part of the book.",
    doodle: Boards,
  },
  {
    title: "Two pages or one",
    text: "Side by side on a wide screen, one at a time on a narrow one. It switches on its own.",
    doodle: Layouts,
  },
  {
    title: "Keys and buttons",
    text: (
      <>
        Focus the book and press <kbd>←</kbd> or <kbd>→</kbd>. A screen reader hears where you are.
      </>
    ),
    doodle: Keys,
  },
  {
    title: "Calm when asked",
    text: "With reduced motion on, every move is a short fade, and nothing follows the pointer.",
    doodle: Calm,
  },
  {
    title: "Yours to style",
    text: "Colours and textures come from CSS variables. What's on the pages is your own React.",
    doodle: Brush,
  },
  {
    title: "Small",
    text: "No dependencies: a framework-free core, a React component on it, and plain CSS.",
    doodle: Parcel,
  },
];

const pages = stops.map(({ title, text, doodle: Doodle }, i) => (
  <article key={title} className="tour-page">
    <div className="tour-body">
      <span className="tour-number">{i + 1}</span>
      <Doodle />
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
    {i === 0 && (
      // The first page shows where to pull. The text already says it, so screen readers skip it.
      <span className="tour-hint" aria-hidden="true">
        pull here
        <svg viewBox="0 0 60 40">
          <path d="M4 6c14 0 30 6 40 24" />
          <path d="m36 29 8 3 2-9" />
        </svg>
      </span>
    )}
  </article>
));

const cover = (
  <div className="tour-cover">
    <span className="paper-label">Sketchbook</span>
  </div>
);
const insideCover = (
  <div className="tour-inside">
    <div className="tour-body">
      <p>A tour in eight pages.</p>
      <p>Turn the page.</p>
    </div>
  </div>
);
const insideBackCover = (
  <div className="tour-inside">
    <div className="tour-body">
      <p>That's the tour.</p>
      <p>
        <code>npm install @lassfar/sketchbook</code>
      </p>
    </div>
  </div>
);
const backCover = (
  <div className="tour-cover">
    <span className="paper-label paper-label--small">MIT licence</span>
  </div>
);

/** Where the book is, in words: the visible twin of the book's live line. */
function where(state: SketchbookState | null): string {
  if (!state) return "";
  if (state.closed) return state.closed === "front" ? "Front cover" : "Back cover";
  const [first, last] = [state.pages[0], state.pages[state.pages.length - 1]];
  if (first === undefined || last === undefined) {
    return state.inside === "back" ? "Inside back cover" : "Inside front cover";
  }
  return first === last
    ? `Page ${first + 1} of ${state.total}`
    : `Pages ${first + 1}–${last + 1} of ${state.total}`;
}

export default function HeroBook(): ReactElement {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  return (
    <div className="tour">
      <div className="tour-box">
        <Sketchbook
          ref={book}
          pages={pages}
          cover={cover}
          insideCover={insideCover}
          insideBackCover={insideBackCover}
          backCover={backCover}
          defaultPage={0} // open on the first page: the fold shows at once
          fit="contain"
          maxHeight="none"
          aria-label="A tour of Sketchbook"
          onChange={setState}
        />
      </div>
      <div className="demo-bar">
        <button
          type="button"
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Previous
        </button>
        <span className="demo-line">{where(state)}</span>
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
