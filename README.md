<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lassfar/sketchbook/HEAD/docs/logo-lockup-dark.svg">
    <img src="https://raw.githubusercontent.com/lassfar/sketchbook/HEAD/docs/logo-lockup-light.svg" alt="Sketchbook" width="390" height="80">
  </picture>
</p>

# @lassfar/sketchbook

[![Docs](https://img.shields.io/badge/docs-sketchbook.lassfar.com-8a4b14)](https://sketchbook.lassfar.com)
[![npm](https://img.shields.io/npm/v/@lassfar/sketchbook)](https://www.npmjs.com/package/@lassfar/sketchbook)
[![CI](https://github.com/lassfar/sketchbook/actions/workflows/ci.yml/badge.svg)](https://github.com/lassfar/sketchbook/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-Storybook-ff4785)](https://lassfar.github.io/sketchbook)

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/lassfar/sketchbook/HEAD/docs/preview-2-still.webp">
    <img src="https://raw.githubusercontent.com/lassfar/sketchbook/HEAD/docs/preview-2.webp" alt="Open sketchbooks in eight styles, four at a time, each turning a page from the corner: from a watercolour pad and a travel journal to a blueprint and a ledger.">
  </picture>
</p>

<p align="center">The eight looks are in the <a href="https://sketchbook.lassfar.com/demos/theming/">Templates demo</a>.</p>

Page turns that feel like paper. Pull any corner of a page: it folds along a true line, follows
your hand, and turns. A sketchbook for the web: a React component and an Angular one, built on a
framework-free core.

- **A real page turn.** All four corners work, the paper has a little weight, and a page you let
  go of turns or falls back.
- **Boards, front and back.** The covers swing open and closed on their hinge, with their insides
  as part of the book.
- **Two pages or one.** Side by side on a wide screen, one at a time on a phone, switched on its
  own.
- **For everyone.** Keyboard, screen readers, touch, and reduced motion (every move becomes a
  short fade).
- **Small and free-standing.** No dependencies, about 12 kB with the React component (brotli). A
  framework-free core, and a React and an [Angular](#angular) component built on it. Plain CSS,
  tuned with variables. Works with server rendering.

Guides, live demos and the reference are on [sketchbook.lassfar.com](https://sketchbook.lassfar.com).
Every state of the book is in [the Storybook](https://lassfar.github.io/sketchbook).

**Contents:** [Install](#install) · [Quick start](#quick-start) ·
[Pages and covers](#pages-and-covers) · [Props](#props) · [Handle](#handle) · [State](#state) ·
[Your own controls](#your-own-controls) · [Sizing](#sizing) · [Styling](#styling) ·
[Settings](#settings) · [Interaction](#interaction) · [Accessibility](#accessibility) ·
[Reduced motion](#reduced-motion) · [Server rendering](#server-rendering) ·
[Browser support](#browser-support) · [Known limits](#known-limits) ·
[How it works](#how-it-works) · [Without React](#without-react) · [Angular](#angular) ·
[Stability](#stability) · [Contributing](#contributing) · [License](#license)

## Install

```sh
npm install @lassfar/sketchbook
```

The React component needs React 19 or later. React is an optional peer: the core works without
it. With Angular, start from [Angular](#angular).

## Quick start

```tsx
"use client";

import { useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

const pages = ["Monday", "Tuesday", "Wednesday", "Thursday"].map((day) => (
  <article key={day} style={{ position: "absolute", inset: 0, padding: "12%" }}>
    <h2>{day}</h2>
  </article>
));

// The covers are yours to lay out too: their content starts at the board's top-left corner.
const cover = (
  <h1 style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", margin: 0 }}>
    My diary
  </h1>
);

export function Diary() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);

  return (
    <>
      <Sketchbook
        ref={book}
        pages={pages}
        cover={cover}
        aria-label="My diary"
        onChange={setState}
      />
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
    </>
  );
}
```

Import the styles once, anywhere in your app. The book fills the width it's given; give it a box
of the size you want.

## Pages and covers

A book is made of your pages and four board faces:

| Prop              | What it is                                     |
| ----------------- | ---------------------------------------------- |
| `cover`           | The front board, outside                       |
| `insideCover`     | The front board, inside: beside the first page |
| `pages`           | Your pages, in order                           |
| `insideBackCover` | The back board, inside: beside the last page   |
| `backCover`       | The back board, outside                        |

Reading from the front, the book goes:

1. Closed, showing `cover`.
2. `insideCover` beside page 1.
3. The pages, two by two (or one at a time).
4. The last page beside `insideBackCover`.
5. Closed, showing `backCover`.

**Two pages side by side** (`"spread"`): with an odd number of pages, a blank page is added
before the back board, as each leaf of paper has two sides.

**One page at a time** (`"single"`): each page turns over toward the spine, and its back is blank
paper. The insides of both boards get a stop of their own. Between `insideCover` and page 1 the
book slides across: they face each other, so no paper turns.

**Only what's on screen is mounted:** the pages showing and the ones turning. A page's own React
state is lost when it leaves the screen. Keep state that must last in your app.

**Page content** fills a box the size of the page, clipped at its edges (`overflow: hidden`).
Place it with `position: absolute; inset: 0` (as above) or `height: 100%`. The board faces work
the same way; the insides are already inset by the board's turn-in (`--sb-turn-in`).

## Props

| Prop              | Type                               | Default        | What it does                                                                                                                              |
| ----------------- | ---------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `pages`           | `ReactNode[]`                      | (required)     | One node per page, in order                                                                                                               |
| `cover`           | `ReactNode`                        |                | The front board's outside                                                                                                                 |
| `insideCover`     | `ReactNode`                        |                | The front board's inside                                                                                                                  |
| `insideBackCover` | `ReactNode`                        |                | The back board's inside                                                                                                                   |
| `backCover`       | `ReactNode`                        |                | The back board's outside                                                                                                                  |
| `defaultPage`     | `number \| "front" \| "back"`      | `"front"`      | Where the book opens: a page index (0-based), or closed on its front or back                                                              |
| `layout`          | `"auto" \| "spread" \| "single"`   | `"auto"`       | Two pages side by side, one at a time, or `"auto"`: one when the book's box is narrower than `singleBelow`                                |
| `singleBelow`     | `number`                           | `720`          | With `layout="auto"`, the box width (px) below which the book shows one page                                                              |
| `fit`             | `"width" \| "contain"`             | `"width"`      | `"width"`: fit the width given, the height follows. `"contain"`: also fit the box's height, which must be set (a full-screen dialog, say) |
| `pageRatio`       | `number`                           | `0.71`         | A page's width over its height                                                                                                            |
| `maxPageWidth`    | `number`                           | `520`          | The widest a page grows (px)                                                                                                              |
| `maxHeight`       | `number \| "viewport" \| "none"`   | `"viewport"`   | The tallest the book grows (px), boards and focus ring included. `"viewport"`: the window's height, so the book never scrolls out of view |
| `reduceMotion`    | `boolean`                          | device setting | Every move becomes a short fade, and nothing follows the pointer. Unset: the device's setting, followed live                              |
| `settings`        | `Partial<Settings>`                |                | The feel: durations, thresholds and sizes (see [Settings](#settings))                                                                     |
| `labels`          | `SketchbookLabels`                 |                | The words read to assistive technology (see [Accessibility](#accessibility))                                                              |
| `dir`             | `"ltr" \| "rtl"`                   |                | `"rtl"`: a [right-to-left book](#right-to-left-books). It's the root's `dir` too                                                          |
| `aria-label`      | `string`                           |                | Names the book (default "Book")                                                                                                           |
| `aria-labelledby` | `string`                           |                | Names the book by another element's id                                                                                                    |
| `onChange`        | `(state: SketchbookState) => void` |                | Called once the book is first laid out, after each move or drag lands, and when the layout or the number of pages changes                 |
| `className`       | `string`                           |                | Added to the book's root (which has the class `sb`)                                                                                       |
| `style`           | `CSSProperties`                    |                | The root's style: the place to set [CSS variables](#styling)                                                                              |
| `ref`             | `Ref<SketchbookHandle>`            |                | The book's moves (see [Handle](#handle))                                                                                                  |

### Right-to-left books

For a book in Arabic, Hebrew or another language read from right to left, pass `dir="rtl"`:

```tsx
<Sketchbook dir="rtl" pages={pages} cover={cover} />
```

The spine is on the right of the front cover, page 1 is on the left of the inside cover, and the
pages turn from left to right. Everything given by side in [Interaction](#interaction) swaps with
it: ← and the left page go forward, → and the right page go back. `pages`, the handle and the
state stay in reading order.

The book is drawn mirrored, its light from the top right, and what you put on its pages and boards
is mirrored back, so your text and pictures read as usual. They sit in a box of their own that
fills the page or the board. The book doesn't read `dir` from the page around it: pass it yourself.

## Handle

The `ref` gives you the book's moves. Each returns a promise.

| Member        | What it does                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `next()`      | One step forward: the next page, or a board swinging                                                             |
| `prev()`      | One step back                                                                                                    |
| `goToPage(i)` | To the spread (or page) showing page `i` (0-based). Rejects with a `RangeError` for a page the book doesn't have |
| `open()`      | To the first open position: the first spread, or on one page the inside cover                                    |
| `close()`     | Closes the book on its front cover, from wherever it is (the back included)                                      |
| `state`       | What the book shows now (see [State](#state))                                                                    |

- A promise resolves `true` once the move has played, and `false` if there was nothing to do, or
  if the call was replaced or cancelled. It rejects if your `onChange` or `labels.status` throws on
  the way: the book has moved, and the next call plays.
- A call made during a move waits for it to end. Only the latest waiting call is kept: three quick
  `next()` calls play two steps (the first, then the last).
- A far move fades to the position just before the target, then plays one real step: a page
  turn, or for `close()` the front board's swing (on one page, after the slide back from page 1).
  Closed on the front, the board opens first.
- Calls made before the book is laid out wait for it.
- A layout change (crossing `singleBelow`) or a new number of pages cancels the move playing and
  keeps the place.

## State

`onChange` and `handle.state` give a `SketchbookState`:

| Field     | Type                        | What it says                                                                              |
| --------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| `closed`  | `"front" \| "back" \| null` | The board showing while the book is closed, or `null` when it's open                      |
| `pages`   | `number[]`                  | The pages showing (0-based), in reading order. A board's inside or a blank page isn't one |
| `inside`  | `"front" \| "back" \| null` | The board whose inside is read when no page is, else `null`                               |
| `total`   | `number`                    | How many pages the book has                                                               |
| `layout`  | `"spread" \| "single"`      | Two pages side by side, or one at a time                                                  |
| `canPrev` | `boolean`                   | Whether `prev()` has somewhere to go (false closed on the front)                          |
| `canNext` | `boolean`                   | Whether `next()` has somewhere to go (false closed on the back)                           |

## Your own controls

The book draws only itself: the paper, the boards, and a hidden line read to screen readers. The
buttons, a visible "page 3 of 12" line, chapter tabs: those are yours, built on the handle and
`onChange`, styled like the rest of your page.

- At the ends, mark a button `aria-disabled="true"` rather than `disabled`: a disabled button
  drops the keyboard's focus.
- Give the buttons a visible label and a target of at least 24 × 24 px (44 is kinder).
- A screen reader keeps the arrow keys for itself, so buttons are its users' way to turn pages.
  Always provide them.

## Sizing

The book measures its box and fits inside it, keeping room for the boards, the focus ring and a
lifted page.

- **`fit="width"`** (the default): like an image, it takes the width given and its height follows.
- **`fit="contain"`**: it also fits the box's height. Use it in a box with a set height, such as a
  full-screen dialog.
- **`maxHeight`** caps the book's outer height, `"viewport"` by default: the page width shrinks so
  the whole book stays in view. `"none"` lets a tall book run past the window.
- **`maxPageWidth`** and **`pageRatio`** set the page's size and shape.
- **`singleBelow`** decides when `layout="auto"` shows one page.

If the book's height brings up a scrollbar in its container, the box narrows, the book shrinks,
the scrollbar goes, and so on. The book catches that loop and keeps the narrower size. You can
also give the scrolling container `scrollbar-gutter: stable`.

## Styling

The styles are plain CSS (`@lassfar/sketchbook/style.css`), tuned with CSS variables. The book
declares its defaults on its own root (`.sb`), so set yours there: through the `style` prop, or
with a selector more specific than `.sb`. A plain class on a parent doesn't reach it, and a class
of the same weight (`className="my-book"` with `.my-book { … }`) wins only if your CSS loads after
the package's.

```tsx
<Sketchbook pages={pages} style={{ "--sb-board": "#2f4858" } as React.CSSProperties} />
```

```css
/* With className="my-book", or on any parent: `.theme .sb { … }` */
.my-book.sb {
  --sb-board: #2f4858;
  --sb-paper-image: url("/textures/paper.jpg");
  --sb-paper-size: 400px;
}
```

| Variable            | Default                         | What it sets                                                                                 |
| ------------------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| `--sb-paper`        | `#ece4d4`                       | The paper's colour                                                                           |
| `--sb-paper-image`  | `none`                          | A texture over the paper, blended in `overlay` mode (a grey-centred image keeps the colour)  |
| `--sb-paper-size`   | `512px`                         | The texture's tile size                                                                      |
| `--sb-blank`        | `#e6dece`                       | A blank page (the back of a page on one page, the page added to an odd count)                |
| `--sb-board`        | `#a07c55`                       | The boards' covering                                                                         |
| `--sb-board-image`  | `none`                          | A texture on the boards' covering, blended in `overlay` mode (a grey-centred image keeps it) |
| `--sb-board-size`   | `512px`                         | The boards' texture tile size                                                                |
| `--sb-board-inside` | `#e2d9c6`                       | The boards' insides (with the paper's texture)                                               |
| `--sb-edge-light`   | `#eee6d6`                       | The page block's edges, between the leaves                                                   |
| `--sb-edge-dark`    | `#ddd3c1`                       | The lines between the leaves                                                                 |
| `--sb-turn-in`      | `5px`                           | The covering folded over the insides, on three sides                                         |
| `--sb-shade`        | `52 36 20`                      | The ink of every shadow, as RGB channels (no commas): one warm light from the top left       |
| `--sb-light`        | `255 248 236`                   | The light of every highlight, as RGB channels                                                |
| `--sb-ground`       | `rgb(var(--sb-shade) / 0.36)`   | The shadow under the book. On a dark page, try `rgb(0 0 0 / 0.5)`                            |
| `--sb-perspective`  | `2600px`                        | The depth of the boards' swing                                                               |
| `--sb-ease`         | `cubic-bezier(0.33, 0, 0.2, 1)` | The easing of what glides at rest (the book centring, the page edges, the focus ring)        |
| `--sb-focus`        | `currentColor`                  | The focus ring's colour (no default on `.sb`: a parent can set it too)                       |

The component writes these itself, frame by frame; don't set them: `--sb-pw`, `--sb-ph`,
`--sb-pages`, `--sb-fade`, `--sb-shift`, `--sb-square`, `--sb-square-y`, `--sb-rl`, `--sb-rr`,
`--sb-ring-l`, `--sb-ring-r`, `--sb-thick`, `--sb-leaf`, `--sb-edge-o`.

The shadow under the book is a `filter` on `.sb`: a `filter` of your own there replaces it, so
set yours on a wrapper.

Inside the book, only the root class `.sb` (for your variables) and `data-sb-no-drag` (see
[Interaction](#interaction)) are part of the API; the other class names and data attributes may
change in any release. Style your pages' content, and the book through its variables.

## Settings

The `settings` prop changes the feel. Durations are in milliseconds; a share is a part of the
page's width (or height), from 0 to 1.

```tsx
<Sketchbook pages={pages} settings={{ turnMs: 650, boardMs: 900 }} />
```

| Setting         | Default | What it sets                                                                            |
| --------------- | ------- | --------------------------------------------------------------------------------------- |
| `turnMs`        | `800`   | A page turned by a click or a key                                                       |
| `turnLift`      | `0.2`   | How high a clicked turn lifts the corner (share of the page's height)                   |
| `reverseTurnMs` | `800`   | On one page, the previous page coming back                                              |
| `releaseMinMs`  | `320`   | A released page that turns: at least this long…                                         |
| `releaseSpanMs` | `300`   | …plus up to this much, the farther it still has to go                                   |
| `fallBackMs`    | `360`   | A released page falling back                                                            |
| `boardMs`       | `1150`  | A board swinging on its hinge                                                           |
| `boardSingleMs` | `800`   | A board swinging, or the book sliding, on one page                                      |
| `fadeMs`        | `230`   | A fade (far moves, reduced motion)                                                      |
| `peekInMs`      | `260`   | A corner lifting under the pointer                                                      |
| `peekOutMs`     | `220`   | A peeked corner lying back down                                                         |
| `turnThreshold` | `0.2`   | A released page turns once its corner comes within this share of the width of the spine |
| `flick`         | `0.45`  | …or when flicked toward the spine faster than this (px per ms)                          |
| `weight`        | `0.55`  | How closely the paper follows the hand (1 = exactly, lower = heavier)                   |
| `grabZone`      | `0.35`  | A press nearer the spine than this share is a tap, not a grab                           |
| `grabNudge`     | `8`     | How far a grabbed corner lifts at once (px)                                             |
| `moveThreshold` | `4`     | A pointer that moved less than this (px) didn't drag: its release turns the page        |
| `peekZone`      | `0.16`  | A corner peeks when the pointer is within this share of it                              |
| `peekSlop`      | `4`     | …and up to this many pixels past the page's edge                                        |
| `peekIn`        | `0.1`   | A peeked corner moves in by this share of the width…                                    |
| `peekDown`      | `0.08`  | …and away from its edge by this share                                                   |
| `swipe`         | `40`    | A swipe longer than this (px) turns the page (closed, or with reduced motion)           |
| `swipeSpan`     | `0.6`   | A swipe up or down completes its turn after this share of the page's height             |
| `tapMs`         | `500`   | A press shorter than this is a tap                                                      |
| `singleTapZone` | `0.3`   | On one page, a tap this near the left edge (share of the width) goes back               |
| `edgeMin`       | `3`     | The page block's edge at its thickest: at least this many pixels…                       |
| `edgeRatio`     | `0.022` | …or this share of the page's width, if more…                                            |
| `edgeBase`      | `1.5`   | …on top of this base (px)                                                               |

An unknown name throws a `TypeError`. A value that isn't a finite number ≥ 0, a share above 1, or
a `weight` or `swipeSpan` of 0 throws a `RangeError`. The core exports the defaults as `DEFAULTS`,
and `withDefaults(overrides)` merges and checks them.

## Interaction

**With a mouse:**

- Press on the outer part of a page (past `grabZone` from the spine) to grab its nearer corner,
  top or bottom, and pull. On two pages, any of the four corners: the left page's turn back.
- Let go with the corner within `turnThreshold` of the spine (a fifth of the width), or flick it
  toward the spine, and the page turns; short of it, it falls back.
- A press that doesn't move (less than `moveThreshold`) turns the page.
- Hover near a corner and it lifts a little (a peek).

**With touch or a pen:** the first move decides. Mostly sideways, it's a corner drag, as with a
mouse. Mostly up or down, the page turns with the finger: up goes forward, down goes back. A turn
completes past half its way, or on a flick. The page doesn't scroll under a finger on the book;
pinch-zoom still works.

**Taps and short swipes:** a tap nearer the spine, on a closed book, or with reduced motion turns
the page by where it landed (the right page forward, the left page back; on one page, the left
`singleTapZone` back). A swipe longer than `swipe` turns it too: left or up forward, right or down
back.

**With the keyboard,** on the focused book: ← and → step back and forward (the other way round in
a [right-to-left book](#right-to-left-books)); Home goes to the first
open position, End to the last. Keys with a modifier are left alone. So are keys pressed in a field
or a widget with its own arrow keys (a slider, tabs, a listbox…) inside a page.

**Controls inside a page** keep their presses: links, buttons, form fields, labels, `<summary>`,
media, and anything with a `role`, a `tabindex`, `contenteditable` or `draggable="true"`. Mark any
other element with `data-sb-no-drag` to keep its presses too. Don't put a `role` or a `tabindex` on
a page's own wrapper: every press on that page would then be its own, and the page couldn't be
pulled.

## Accessibility

- The book is a group (`role="group"`) described as a "book" (`aria-roledescription`), named by
  `aria-label`, `aria-labelledby` or `labels.book`, and focusable. It lists its keys in
  `aria-keyshortcuts`.
- Only the faces open on screen can be reached: the hidden pages and board sides are `inert`, and
  everything is while a move plays.
- After each move, a polite live line reads where the book is: "Front cover", "Inside front cover",
  "Pages 3–4 of 12", "Page 7 of 12", "Inside back cover", "Back cover". It stays silent on load and
  on a layout change.
- When a move starts, focus inside a page or a board moves onto the book, so it's never lost with
  a face that goes away.
- In forced-colours mode, the pages and boards keep a border.

For a book in another language, pass `labels`:

```tsx
<Sketchbook
  pages={pages}
  labels={{
    book: "Carnet",
    roledescription: "carnet",
    status: (s) =>
      s.closed ? "Couverture" : s.pages.length ? `Page ${s.pages[0]! + 1} sur ${s.total}` : "",
  }}
/>
```

**What's left to you:**

- Visible buttons to turn the pages (see [Your own controls](#your-own-controls)).
- Page content that fits at 200 % text size: the pages clip what overflows (WCAG 1.4.4).
- A focus ring that contrasts with your page: set `--sb-focus` (it follows the text colour by
  default).
- Enough contrast between your text and the paper.

## Reduced motion

By default the book follows the device's "reduce motion" setting, live. The `reduceMotion` prop
overrides it, for a site with its own switch.

With reduced motion, every move is a single short fade (`fadeMs`): no page turns, no board
swings, no slide. Nothing follows the pointer and no corner peeks; taps, swipes, keys and the
handle still step through the book.

## Server rendering

The React entry starts with `"use client"`, so a Next.js (or any React Server Components) app can
import it from a server file. On the server the book renders hidden; it shows once it has measured
its box in the browser. The server assumes motion until the page hydrates.

## Browser support

Chrome and Edge 102+, Firefox 112+, Safari 16+ (macOS and iOS). The features it relies on, and
since when they work:

| Feature                                                | Chrome / Edge | Firefox | Safari / iOS | Without it                                                                      |
| ------------------------------------------------------ | ------------- | ------- | ------------ | ------------------------------------------------------------------------------- |
| `inert`                                                | 102           | 112     | 15.5         | Hidden pages can be reached with Tab                                            |
| `overflow: clip`                                       | 90            | 81      | 16           | A turning page, or a two-page book closed on its back, can bring up a scrollbar |
| `scale` (right-to-left books only)                     | 104           | 72      | 14.1         | A right-to-left book is drawn left to right, but turned the other way           |
| `@property` (the edges' easing)                        | 85            | 128     | 16.4         | The page block's edges change thickness without easing                          |
| `Object.hasOwn`, `:is()`, `inset`                      | 93            | 92      | 15.4         | The book doesn't work                                                           |
| `clip-path: polygon()`, Pointer Events, ResizeObserver | 64            | 69      | 13.1         | The book doesn't work                                                           |

## Known limits

- **Uncontrolled.** There's no `page` prop: start with `defaultPage`, move with the handle, listen
  with `onChange`.
- **Flat text on the fold.** The page's content stays flat on the rolled band and the flap; only the
  paper's shading curves.
- **A tall book mid-swing.** A swinging board's outer edge stands up toward you, and perspective
  draws it taller than the book: a book as tall as the window can pass its top and bottom for a
  moment.
- **A wide book moving at the page's edge.** While a board swings or the book glides to a new place,
  the two-page book isn't clipped at its sides, so nothing is cut: in a frame against the page's
  edge, the page can scroll sideways for that moment.
- **Dark Reader** (the browser extension) rewrites `rgb(var(--sb-shade) / …)` into an invalid
  colour, so the warm shadows disappear for its users. A site can opt out with
  `<meta name="darkreader-lock">`.
- **Unmounted pages lose their state** (see [Pages and covers](#pages-and-covers)).

## How it works

![The fold: the corner C pulled to the pointer P, folding along the perpendicular bisector of C–P](docs/fold.svg)

A page's pulled corner follows the pointer, held within reach of the spine so the paper stays
attached. The fold line is the perpendicular bisector of the corner and the pointer. The part on
the corner's side folds over: it's reflected across that line, and shows the page's back. Each
frame draws it with two `clip-path` polygons and one `matrix()`. The shading grows with the lift,
which peaks mid-turn.

The full walk-through, with the formulas: [docs/how-it-works.md](docs/how-it-works.md).

## Without React

The core (`@lassfar/sketchbook`) is the book model and the fold's geometry as pure functions,
with no DOM: positions, the moves between them, the fold of a page pulled by its corner. Draw the
book with Vue, Svelte, a canvas or plain DOM: [docs/core.md](docs/core.md). It is experimental
while the package is 0.x (see [Stability](#stability)).

## Angular

`@lassfar/sketchbook/angular` is the same book as a native Angular component, for Angular 22 (22.3.3
or later). Angular is an optional peer, and React isn't needed. It is experimental while the package
is 0.x (see [Stability](#stability)).

Import the styles once, in the app's global stylesheet:

```css
@import "@lassfar/sketchbook/style.css";
```

```ts
import { Component, signal } from "@angular/core";
import {
  Sketchbook,
  SketchbookCover,
  SketchbookPage,
  type SketchbookState,
} from "@lassfar/sketchbook/angular";

@Component({
  selector: "app-diary",
  imports: [Sketchbook, SketchbookCover, SketchbookPage],
  template: `
    <sketchbook #book aria-label="My diary" (stateChange)="state.set($event)">
      <ng-template sketchbookCover><h1 style="padding: 12%">My diary</h1></ng-template>
      @for (day of days; track day) {
        <ng-template sketchbookPage>
          <article style="padding: 12%">
            <h2>{{ day }}</h2>
          </article>
        </ng-template>
      }
    </sketchbook>
    <button type="button" [attr.aria-disabled]="!state()?.canPrev" (click)="book.prev()">
      Previous
    </button>
    <button type="button" [attr.aria-disabled]="!state()?.canNext" (click)="book.next()">
      Next
    </button>
  `,
})
export class Diary {
  readonly days = ["Monday", "Tuesday", "Wednesday", "Thursday"];
  readonly state = signal<SketchbookState | null>(null);
}
```

The rest of this page holds for Angular too, with these names:

| In React                         | In Angular                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| `pages`                          | One `<ng-template sketchbookPage>` per page, in order                                        |
| `cover`                          | `<ng-template sketchbookCover>` (or `sketchbookCover="front-outside"`)                       |
| `insideCover`, `insideBackCover` | `sketchbookCover="front-inside"`, `sketchbookCover="back-inside"`                            |
| `backCover`                      | `sketchbookCover="back-outside"`                                                             |
| `onChange`                       | `(stateChange)`                                                                              |
| `ref`                            | The component itself: `#book` in a template, or `viewChild(Sketchbook)`                      |
| `className`, `style`             | None: set the [CSS variables](#styling) in a global stylesheet, on `.sb` inside your wrapper |
| Every other prop                 | The input of the same name                                                                   |

- The component's `state` is made of signals: read in a template or a `computed`, it stays up to
  date.
- A page is rendered while it's on screen or turning, and destroyed when it leaves: keep what must
  last, such as a form's values, in your own component.
- The book renders on the server like React's (see [Server rendering](#server-rendering)), and
  hydrates in place.
- An error thrown by a `(stateChange)` handler goes to Angular's `ErrorHandler`, as from any
  output: the move's promise still resolves `true`. One thrown by `labels.status` rejects it, as
  in React.

## Stability

The package follows [semantic versioning](https://semver.org). While it is 0.x, a minor version
(0.2.0) may change the API and a patch (0.1.1) never does; every change is in the
[CHANGELOG](CHANGELOG.md).

| Part                                                                 | Status                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------ |
| The React component: its props, handle, state and labels             | Public: changes only in a minor version, with a note   |
| The CSS variables in [Styling](#styling), the `.sb` class            | Public (not the variables the component writes itself) |
| `data-sb-no-drag`                                                    | Public                                                 |
| The Angular component and directives (`@lassfar/sketchbook/angular`) | Experimental: any minor version may change it          |
| The core (`@lassfar/sketchbook`)                                     | Experimental: any minor version may change it          |
| Other class names, data attributes, the shape of the book's DOM      | Private: may change in any release                     |

The package is ESM only. TypeScript needs `"moduleResolution": "bundler"` (or `node16`,
`nodenext`). Jest needs the package in its `transformIgnorePatterns` exceptions, or use Vitest.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
