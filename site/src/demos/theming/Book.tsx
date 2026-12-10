"use client";

import { useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";
import { Filters } from "./drawing.tsx";

/**
 * A template: a few of the book's CSS variables (set on its root with the `style` prop), its own
 * cover (classes in demo.css) and its pages. `--demo-ink` is the pages' ink. On the website, a
 * class per template (`template--<name>`) also picks the textures: textures are images, so they
 * stay out of these files.
 */
export interface BookTemplate {
  /** Names its classes: `template--<name>` on the book, `cover--<name>` on the cover. */
  name: string;
  label: string;
  vars: Record<string, string>;
  cover: ReactNode;
  pages: ReactNode[];
}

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

/**
 * One sketchbook in one template. Under it: Front cover (back to the cover from anywhere),
 * Previous, where the book is, and Next.
 */
export default function Book({
  template,
  label = `${template.label} sketchbook`,
  className,
}: {
  template: BookTemplate;
  /** The book's name for screen readers. */
  label?: string;
  /** More classes on the book's root. */
  className?: string;
}): ReactElement {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  // The focus ring: 3:1 or more on light and dark pages, whatever the template.
  const style = { "--sb-focus": "#d9530f", ...template.vars } as CSSProperties;

  return (
    <div className="demo-stack">
      <Filters />
      <Sketchbook
        ref={book}
        pages={template.pages}
        // A new template mounts the cover again, and it fades in (.cover in demo.css).
        cover={
          <div key={template.name} className={`cover cover--${template.name}`}>
            {template.cover}
          </div>
        }
        className={`template--${template.name}${className ? ` ${className}` : ""}`}
        style={style}
        singleBelow={480}
        maxHeight={410} // the tabs, the book and its bar fit on a laptop screen
        aria-label={label}
        onChange={setState}
      />
      <div className="demo-bar">
        {/* aria-disabled, not disabled: on the cover the button stays focusable, so the focus
            isn't lost when it closes the book. */}
        <button
          type="button"
          className="demo-button--secondary"
          aria-disabled={!state || state.closed === "front"}
          onClick={() => void (state && state.closed !== "front" && book.current?.close())}
        >
          Front cover
        </button>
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
    </div>
  );
}
