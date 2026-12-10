import type { BookTemplate } from "./Book.tsx";
import { placeholderPages } from "./drawing.tsx";

// The night book's cover: a crescent moon (a disc with a bite masked out) and a constellation.
const cover = (
  <>
    <svg className="night-sky" viewBox="0 0 100 140" aria-hidden="true">
      <mask id="crescent">
        <rect width="100" height="140" fill="#fff" />
        <circle cx="80" cy="22" r="11" fill="#000" />
      </mask>
      <circle cx="74" cy="26" r="12" fill="#f1e6c8" mask="url(#crescent)" />
      <g stroke="#ece8df" strokeOpacity="0.5" strokeWidth="0.75">
        <path d="M18 58L31 50L44 62L37 78L54 84M44 62L58 56" fill="none" />
      </g>
      <g fill="#ece8df">
        <circle cx="18" cy="58" r="1.6" />
        <circle cx="31" cy="50" r="1.6" />
        <circle cx="44" cy="62" r="1.6" />
        <circle cx="37" cy="78" r="1.6" />
        <circle cx="54" cy="84" r="1.6" />
        <circle cx="58" cy="56" r="1.6" />
      </g>
    </svg>
    <span className="night-title">Nocturne</span>
  </>
);

/**
 * Nocturne, a night-sky notebook: its colours, its cover and (until its drawings) four plain
 * pages.
 */
export const nocturne: BookTemplate = {
  name: "nocturne",
  label: "Nocturne",
  vars: {
    "--sb-board": "#2b2d42",
    "--sb-board-inside": "#2a2a30",
    "--sb-paper": "#1e1e22", // black paper, white ink
    "--sb-blank": "#19191c",
    "--sb-edge-light": "#34343a",
    "--sb-edge-dark": "#121215",
    "--sb-shade": "0 0 0", // a warm shadow would show brown in the gutter of black paper
    "--demo-ink": "#ece8df",
  },
  cover: cover,
  pages: placeholderPages(),
};
