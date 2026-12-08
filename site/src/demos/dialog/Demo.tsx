"use client";

import { useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const pages = ["Harbour", "Market", "Old town", "Lighthouse"].map((place) => (
  <article key={place} style={{ position: "absolute", inset: 0, padding: "12%", color: "#2a2622" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{place}</p>
  </article>
));

/** The book and its buttons, mounted only while the dialog is open: it measures its box then. */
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

  return (
    <div className="demo-bar">
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal(); // focus moves in; Esc closes; focus comes back here
        }}
      >
        Open the book full screen
      </button>
      <dialog
        ref={dialog}
        className="demo-dialog"
        aria-label="Travel sketches, full screen"
        onClose={() => setOpen(false)}
      >
        <div className="demo-bar">
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        {open && <FullBook />}
      </dialog>
    </div>
  );
}
