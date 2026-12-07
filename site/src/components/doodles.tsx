import type { ReactElement, ReactNode } from "react";

/**
 * The tour's doodles: small line drawings in the page's ink, decoration only (hidden from
 * assistive technology; the page's words say it all).
 */
function Doodle({ children }: { children: ReactNode }): ReactElement {
  return (
    <svg
      className="tour-doodle"
      viewBox="0 0 120 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** A page with its corner folded over. */
export const Fold = () => (
  <Doodle>
    <path d="M30 8h64v42L72 72H30z" />
    <path d="M94 50 72 72l3-25z" />
    <path d="M40 22h34M40 32h24" />
  </Doodle>
);

/** A page turning over, with the hand's arc. */
export const Weight = () => (
  <Doodle>
    <path d="M20 70h80" />
    <path d="M60 70V22c10 4 22 16 30 40" />
    <path d="M60 22c-8 6-16 22-18 48" />
    <path d="M86 14c-8-6-20-6-28 0" />
    <path d="m58 9 0 6 6 1" />
  </Doodle>
);

/** A closed book on its board, the hinge on the left. */
export const Boards = () => (
  <Doodle>
    <path d="M28 12h62a4 4 0 0 1 4 4v52a4 4 0 0 1-4 4H28z" />
    <path d="M28 12c-6 0-8 3-8 6v50c0 3 2 4 8 4" />
    <path d="M44 30h34M44 40h24" />
  </Doodle>
);

/** Two pages side by side, and one alone. */
export const Layouts = () => (
  <Doodle>
    <path d="M8 18h30v44H8zM38 18h30v44H38z" />
    <path d="M86 24h22v38H86z" />
    <path d="M14 30h18M44 30h18M14 38h12M44 38h12M91 34h12M91 42h8" />
  </Doodle>
);

/** The arrow keys. */
export const Keys = () => (
  <Doodle>
    <rect x="14" y="30" width="26" height="26" rx="4" />
    <rect x="80" y="30" width="26" height="26" rx="4" />
    <path d="m31 37-7 6 7 6M89 37l7 6-7 6" />
    <path d="M50 43h20" strokeDasharray="2 5" />
  </Doodle>
);

/** A wave that fades away: motion, softened. */
export const Calm = () => (
  <Doodle>
    <path d="M10 40c10-20 20-20 30 0s20 20 30 0" />
    <path d="M76 40c6-8 12-8 18 0" opacity="0.6" />
    <path d="M100 40c3-3 6-3 9 0" opacity="0.3" />
  </Doodle>
);

/** A brush, for colours and textures. */
export const Brush = () => (
  <Doodle>
    <path d="M86 10 52 50" />
    <path d="M52 50c-8-2-16 4-16 12 0 6-4 9-10 10 14 4 30-2 32-14z" />
    <path d="M18 24c8 2 14-2 18-6M20 36c4 0 8-2 10-4" />
  </Doodle>
);

/** A small parcel: free-standing, nothing else inside. */
export const Parcel = () => (
  <Doodle>
    <path d="m60 10 36 14v34L60 72 24 58V24z" />
    <path d="M24 24l36 14 36-14M60 38v34" />
    <path d="m42 17 36 14" />
  </Doodle>
);
