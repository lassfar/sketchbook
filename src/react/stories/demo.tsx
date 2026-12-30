import { useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Sketchbook } from "../Sketchbook";
import type { SketchbookHandle, SketchbookProps, SketchbookState } from "../types";

/**
 * The stories' demo book: plain numbered pages, simple covers, and the bar a project would
 * add around it (previous, next, close, the visible line), built on the handle. Not shipped.
 */

const ink = "#2a2622";
const page: CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  gap: "0.6em",
  padding: "10% 12%",
  color: ink,
  font: "16px/1.5 Georgia, serif",
};

/** `count` numbered pages, each with a bookmark button (a control inside a page). */
export function demoPages(count: number): ReactNode[] {
  return Array.from({ length: count }, (_, i) => (
    <article key={i} style={page} aria-label={`Page ${i + 1}`}>
      <strong style={{ fontSize: "2.4em", lineHeight: 1 }}>{i + 1}</strong>
      <p style={{ margin: 0 }}>A page of the sketchbook. Pull its corner to turn it.</p>
      <Bookmark />
    </article>
  ));
}

function Bookmark(): ReactElement {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setOn(!on)}
      style={{
        alignSelf: "start",
        font: "inherit",
        fontSize: "0.8em",
        color: ink,
        background: "none",
        border: `1px solid ${ink}`,
        borderRadius: 4,
        padding: "0.2em 0.6em",
        cursor: "pointer",
      }}
    >
      Bookmark
    </button>
  );
}

const label: CSSProperties = {
  position: "absolute",
  left: "50%",
  top: "42%",
  transform: "translate(-50%, -50%) rotate(-1.6deg)",
  padding: "1em 1.6em",
  background: "#f3ecdd",
  color: ink,
  font: "italic 22px Georgia, serif",
  borderRadius: 2,
  boxShadow: "0 1px 1px rgb(0 0 0 / 0.25), 0 3px 8px -2px rgb(0 0 0 / 0.25)",
};

export const demoCovers = {
  cover: <span style={label}>Sketchbook</span>,
  insideCover: <p style={{ ...page, textAlign: "center" }}>This book belongs to…</p>,
  insideBackCover: <p style={{ ...page, textAlign: "center" }}>The end.</p>,
  backCover: <span style={{ ...label, top: "auto", bottom: "10%", fontSize: 14 }}>sketchbook</span>,
} as const;

/**
 * Opt-in textures, as inline SVG noise: the kraft boards' fibres, grey around 50% (the package
 * blends them in `overlay`, so the board keeps its colour; worked out in sRGB, as filters default
 * to linear light, where 50% shows as ~73% and lightens; stitched, so the tiles join), and the
 * paper's grain as v5 drew it (warm, a little darker). A project passes its own the same way
 * (`--sb-board-image`, `--sb-paper-image`, and their sizes).
 */
const svg = (body: string, size: number) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`,
  )}")`;
export const demoTextures = {
  "--sb-board-image": svg(
    '<filter id="f" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="4" seed="7" stitchTiles="stitch"/><feColorMatrix values="0.6 0 0 0 0.2  0.6 0 0 0 0.2  0.6 0 0 0 0.2  0 0 0 0 1"/></filter><rect width="100%" height="100%" filter="url(#f)"/>',
    260,
  ),
  "--sb-board-size": "260px",
  "--sb-paper-image": svg(
    '<filter id="p"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0.7 0"/></filter><rect width="100%" height="100%" filter="url(#p)"/>',
    256,
  ),
  "--sb-paper-size": "256px",
} as CSSProperties;

const button: CSSProperties = {
  font: "14px system-ui, sans-serif",
  minWidth: 44,
  minHeight: 44,
  padding: "0 14px",
  borderRadius: 999,
  border: "1px solid #888",
  background: "#fff",
  color: "#19191c",
  cursor: "pointer",
};
/** Unavailable: dimmed, and the pointer says so. */
const unavailable: CSSProperties = { opacity: 0.45, cursor: "default" };

/**
 * The book with a project's bar around it. Props go to `<Sketchbook>`. The buttons say they're
 * unavailable (`aria-disabled`) rather than `disabled`, which would drop the keyboard's focus.
 */
export function DemoBook(props: SketchbookProps): ReactElement {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  const line = !state
    ? ""
    : state.closed
      ? `Closed on the ${state.closed}`
      : state.inside
        ? `Inside ${state.inside} cover`
        : state.pages.length
          ? `Page ${state.pages.map((p) => p + 1).join("–")} of ${state.total}`
          : "Blank page";
  return (
    <div style={{ display: "grid", gap: 40, width: "100%" }}>
      <Sketchbook
        {...props}
        ref={book}
        onChange={(s) => {
          setState(book.current!.state); // the same: the handle is there whenever the book tells
          props.onChange?.(s);
        }}
      />
      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "center",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          style={state?.canPrev ? button : { ...button, ...unavailable }}
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Previous
        </button>
        <span
          data-testid="line"
          style={{ minWidth: "12ch", textAlign: "center", font: "14px system-ui, sans-serif" }}
        >
          {line}
        </span>
        <button
          type="button"
          style={state?.canNext ? button : { ...button, ...unavailable }}
          aria-disabled={!state?.canNext}
          onClick={() => void (state?.canNext && book.current?.next())}
        >
          Next
        </button>
        <button type="button" style={button} onClick={() => void book.current?.close()}>
          Close
        </button>
      </div>
    </div>
  );
}
