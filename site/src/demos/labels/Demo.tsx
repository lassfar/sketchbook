"use client";

import { useRef, useState } from "react";
import {
  Sketchbook,
  type SketchbookHandle,
  type SketchbookLabels,
  type SketchbookState,
} from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const jours = ["Lundi", "Mardi", "Mercredi", "Jeudi"];

const pages = jours.map((jour) => (
  <article key={jour} style={{ position: "absolute", inset: 0, padding: "14%", color: "#2a2622" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{jour}</p>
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
      fontSize: "1.6em",
      color: "#2a2622",
    }}
  >
    Mon carnet
  </p>
);

/** Where the book is, in French: read after each move, and shown under the book. */
function ligne(s: SketchbookState): string {
  if (s.closed) return s.closed === "front" ? "Couverture" : "Quatrième de couverture";
  const [first, last] = [s.pages[0], s.pages[s.pages.length - 1]];
  if (first === undefined || last === undefined) {
    return s.inside === "back" ? "Intérieur de la quatrième" : "Intérieur de la couverture";
  }
  return first === last
    ? `Page ${first + 1} sur ${s.total}`
    : `Pages ${first + 1} et ${last + 1} sur ${s.total}`;
}

// The words read to assistive technology: the book's name, its kind, and the live line.
const labels: SketchbookLabels = { book: "Mon carnet", roledescription: "carnet", status: ligne };

export default function Carnet() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  // lang="fr": screen readers read the book, its line and the buttons in French.
  return (
    <div lang="fr" style={{ display: "grid", gap: "1.25rem" }}>
      <Sketchbook
        ref={book}
        pages={pages}
        cover={cover}
        labels={labels}
        singleBelow={480}
        maxHeight={440}
        onChange={setState}
      />
      <div className="demo-bar">
        <button
          type="button"
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Précédente
        </button>
        <span className="demo-line">{state ? ligne(state) : ""}</span>
        <button
          type="button"
          aria-disabled={!state?.canNext}
          onClick={() => void (state?.canNext && book.current?.next())}
        >
          Suivante
        </button>
      </div>
    </div>
  );
}
