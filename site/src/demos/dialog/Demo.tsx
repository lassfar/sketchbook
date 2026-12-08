"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const pages = ["Harbour", "Market", "Old town", "Lighthouse"].map((place) => (
  <article key={place} className="demo-page">
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{place}</p>
  </article>
));

/** The book and its buttons, mounted while the dialog is open or fading (it measures its box). */
function FullBook() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  return (
    <>
      <div className="demo-dialog-book">
        <Sketchbook
          ref={book}
          pages={pages}
          defaultPage={0}
          fit="contain" // fit the box's height too: the dialog sets it
          maxHeight="none" // the dialog decides the height, not the window
          singleBelow={480}
          aria-label="Travel sketches"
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

export default function FullScreen() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const closing = useRef<number | undefined>(undefined);
  const title = useId();
  useEffect(() => () => window.clearTimeout(closing.current), []);

  return (
    <div className="demo-bar">
      <button
        type="button"
        onClick={() => {
          window.clearTimeout(closing.current); // opened again during the fade-out
          setOpen(true);
          dialog.current?.showModal(); // focus moves in; Esc closes; focus comes back here
        }}
      >
        Open the book full screen
      </button>
      <dialog
        ref={dialog}
        className="demo-dialog"
        aria-labelledby={title}
        // The book goes once the dialog has faded out (0.15s, --demo-fast in demo.css).
        onClose={() => {
          closing.current = window.setTimeout(() => setOpen(false), 150);
        }}
      >
        <div className="demo-dialog-bar">
          <h2 id={title} className="demo-dialog-title">
            Travel sketches
          </h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        {open && <FullBook />}
      </dialog>
    </div>
  );
}
