import type { ReactElement, ReactNode } from "react";

/*
 * What the templates' pages are drawn with. Each template's file draws what that sketchbook would
 * really hold: only places, plants, objects, patterns and writing. A page is one SVG, 100 × 141
 * (the page's 0.71 ratio), in the template's ink (currentColor), with a short text for screen
 * readers: the drawing itself is hidden from them. Nothing in a page has a `role`, so the whole
 * page can still be pulled. Fonts are SVG attributes and the blend mode is a class (demo.css): no
 * inline styles.
 */

/** A font, as SVG attributes. */
export interface Font {
  fontFamily: string;
  fontStyle?: "italic";
  letterSpacing?: string;
}

export const hand: Font = { fontFamily: '"Bradley Hand", "Noteworthy", "Segoe Print", cursive' };
export const serif: Font = { fontFamily: '"Iowan Old Style", "Palatino Linotype", serif' };
export const sans: Font = { fontFamily: '"Helvetica Neue", Arial, sans-serif' };
export const arabic: Font = {
  fontFamily: '"Geeza Pro", "Noto Naskh Arabic", "Segoe UI", Tahoma, sans-serif',
};

/** The paints and inks the pages share. */
export const PAINT = {
  blue: "#7fa7c9",
  pink: "#e39b8f",
  yellow: "#f2d27a",
  green: "#8fb07c",
  leaf: "#6f8f55",
  pine: "#3e5641",
  ochre: "#c9a24a",
  red: "#b33a2c",
  gold: "#d9b871",
  riso: "#ff48b0",
  risoBlue: "#005a9c",
};

/**
 * The wash and pencil filters, once beside the book: the pages refer to them by id, and the book
 * mounts only the pages on screen.
 */
export function Filters(): ReactElement {
  return (
    <svg className="demo-filters" aria-hidden="true">
      <filter id="demo-wash" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="4" />
      </filter>
      <filter id="demo-pencil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" />
        <feDisplacementMap in="SourceGraphic" scale="0.8" />
      </filter>
    </svg>
  );
}

/** A watercolour wash: soft, uneven edges (an SVG `filter` value). */
export const wash = "url(#demo-wash)";
/** A pencil line: a slight wobble. */
export const pencil = "url(#demo-pencil)";

/** A drawn page: the drawing, hidden from screen readers, and `label`, read in its place. */
export function Page({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="demo-page demo-page--drawn">
      <svg viewBox="0 0 100 141" aria-hidden="true">
        {children}
      </svg>
      <p className="demo-visually-hidden">{label}</p>
    </div>
  );
}

/** A line of text in the page's ink. */
export function T({
  x,
  y,
  size = 4,
  font = hand,
  anchor,
  fill = "currentColor",
  opacity,
  weight,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  font?: Font;
  anchor?: "start" | "middle" | "end";
  fill?: string;
  opacity?: number;
  weight?: number;
  children: ReactNode;
}): ReactElement {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      textAnchor={anchor}
      fill={fill}
      opacity={opacity}
      fontWeight={weight}
      {...font}
    >
      {children}
    </text>
  );
}

/** A drawn line in the page's ink: spread it on a path or a shape. */
export const line = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/**
 * Four plain pages, the time of day, for the templates whose drawings come later. Temporary: each
 * template gets its own drawn pages.
 */
export function placeholderPages(): ReactElement[] {
  return ["Morning", "Noon", "Evening", "Night"].map((time) => (
    <article key={time} className="demo-page">
      <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{time}</p>
    </article>
  ));
}
