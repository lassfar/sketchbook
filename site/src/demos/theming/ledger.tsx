import type { BookTemplate } from "./Book.tsx";
import { placeholderPages } from "./drawing.tsx";

// The pages' own lines, drawn under the text (.demo-page in demo.css reads --demo-page-lines).
const ruled =
  "linear-gradient(90deg, transparent 16%, rgb(192 80 77 / 0.6) 16% 16.6%, transparent 16.6% 17.6%, rgb(192 80 77 / 0.6) 17.6% 18.2%, transparent 18.2%), repeating-linear-gradient(transparent 0 6%, rgb(70 110 160 / 0.35) 6% calc(6% + 1px))";

/** Ledger, a planner: its colours, its cover and (until its drawings) four plain pages. */
export const ledger: BookTemplate = {
  name: "ledger",
  label: "Ledger",
  vars: {
    "--sb-board": "#6b2a2a",
    "--sb-board-inside": "#e6dfcc",
    "--sb-paper": "#eef0df",
    "--sb-blank": "#e6e8d6",
    "--sb-edge-light": "#ecedde",
    "--sb-edge-dark": "#d6d8c4",
    "--demo-ink": "#2b2a3a",
    "--demo-page-lines": ruled,
  },
  cover: (
    <>
      <span className="ledger-corner ledger-corner--top" />
      <span className="ledger-corner ledger-corner--bottom" />
      <span className="ledger-label">
        <span className="ledger-title">Ledger</span>
        <span className="ledger-sub">Accounts · 1926</span>
      </span>
    </>
  ),
  pages: placeholderPages(),
};
