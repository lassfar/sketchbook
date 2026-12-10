import type { BookTemplate } from "./Book.tsx";
import { placeholderPages } from "./drawing.tsx";

/**
 * Black, a book of patterns and calligraphy: its colours, its cover and (until its drawings) four
 * plain pages.
 */
export const black: BookTemplate = {
  name: "black",
  label: "Black",
  vars: {
    "--sb-board": "#262626",
    "--sb-board-inside": "#e6e0d4",
    "--sb-paper": "#f4f0e8",
    "--sb-blank": "#ece7dd",
    "--sb-edge-light": "#f2ede4",
    "--sb-edge-dark": "#ddd6c9",
    "--demo-ink": "#1f1f1f",
  },
  cover: (
    <>
      <span className="cover-title cover-title--blind">No. 7</span>
      <span className="cover-band cover-band--red" />
    </>
  ),
  pages: placeholderPages(),
};
