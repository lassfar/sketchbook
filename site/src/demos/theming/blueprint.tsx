import type { BookTemplate } from "./Book.tsx";
import { placeholderPages } from "./drawing.tsx";

// The architect's book's cover: a drawing in thin lines over the grid, and a title block.
const cover = (
  <>
    <svg className="plan-drawing" viewBox="0 0 100 70" aria-hidden="true">
      <g fill="none" stroke="#f2f6fa" strokeWidth="1.2">
        <circle cx="34" cy="30" r="16" />
        <path d="M12 30h44M34 8v44M12 62h44M12 58v8M56 58v8" />
      </g>
    </svg>
    <span className="plan-block">
      <span className="plan-title">Plan</span>
      <span className="plan-sheet">Sheet A-01 · 1:50</span>
    </span>
  </>
);

// The pages' own lines, drawn under the text (.demo-page in demo.css reads --demo-page-lines).
const grid =
  "linear-gradient(rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%, linear-gradient(90deg, rgb(31 78 121 / 0.12) 1px, transparent 1px) 0 0 / 8% 8%";

/**
 * Blueprint, an architect's notebook: its colours, its cover and (until its drawings) four plain
 * pages.
 */
export const blueprint: BookTemplate = {
  name: "blueprint",
  label: "Blueprint",
  vars: {
    "--sb-board": "#1f4e79",
    "--sb-board-inside": "#dfe7ee",
    "--sb-paper": "#eef3f7",
    "--sb-blank": "#e6edf3",
    "--sb-edge-light": "#edf2f6",
    "--sb-edge-dark": "#cfdae4",
    "--demo-ink": "#16324f",
    "--demo-page-lines": grid,
  },
  cover: cover,
  pages: placeholderPages(),
};
