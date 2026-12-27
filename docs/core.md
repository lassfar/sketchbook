# The core, without React

`@lassfar/sketchbook` (the package's main entry) is the book as pure functions: no DOM, no
framework, no dependencies. The React and Angular components are built on it; you can build
another renderer the same way (Vue, Svelte, a canvas, plain DOM).

It does two jobs:

- **The book model:** where the book can be (positions), what shows there (faces), and the moves
  from one position to another.
- **The geometry:** the fold of a page pulled by its corner, as numbers to draw. The rest of the
  look (the boards' swing, the shading, the page block) is the components' own.

Timing, frames and input are yours. [How it works](how-it-works.md) explains the maths behind the
book, the component's drawing included.

> The core is experimental in 0.x: any minor version may change it. The React and Angular
> components are the stable way in (see the README's [Stability](../README.md#stability) section).

## The book model

```ts
import {
  createBook,
  facesAt,
  moveDuration,
  pageInfo,
  planGoTo,
  planStep,
  positionOfPage,
  withDefaults,
} from "@lassfar/sketchbook";
import type { Direction, Move } from "@lassfar/sketchbook";

const settings = withDefaults({ turnMs: 700 });
const book = createBook({ pageCount: 12, layout: "spread" });
let at = 0; // closed on the front

/** Plays one move; `ms` is how long it should take. Yours to draw. */
declare function play(move: Move, ms: number): Promise<void>;

async function step(dir: Direction) {
  for (const move of planStep(book, at, dir)) {
    await play(move, moveDuration(book, move, settings));
    at = move.to;
  }
  console.log(facesAt(book, at), pageInfo(book, at));
}

async function goToPage(index: number) {
  for (const move of planGoTo(book, at, positionOfPage(book, index))) {
    await play(move, moveDuration(book, move, settings));
    at = move.to;
  }
}
```

A position is a plain number:

| Layout     | Positions                                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `"spread"` | 0 closed on the front · 1…`book.lastOpen` the open spreads · `book.closedBack` closed on the back          |
| `"single"` | 0 closed · 1 the inside cover · 2…n + 1 the pages · n + 2 the inside back cover · n + 3 closed on the back |

Each move ends at its `to`, and has a `type`:

| `type`    | What plays                                                               | Its fields                                            |
| --------- | ------------------------------------------------------------------------ | ----------------------------------------------------- |
| `"board"` | A board swings on its hinge                                              | `board` (`"front"` / `"back"`), `open`                |
| `"turn"`  | A page turns                                                             | `dir`, `front`, `flap`, `under`, `reverse` (a `Turn`) |
| `"slide"` | One page at a time: the book slides across                               |                                                       |
| `"fade"`  | The whole book fades out and back in at `to` (far moves, reduced motion) |                                                       |

A turn names three faces: `front` (the side lifting), `flap` (its back, seen as it folds) and
`under` (what it uncovers). A face is a page (`{ kind: "page", index }`), a board's inside
(`{ kind: "board", board }`) or blank paper (`{ kind: "blank" }`). On one page at a time, a
`reverse` turn is the previous page coming back over the corner: play it from the turned corner
back to rest.

Pass `{ reduceMotion: true }` to a plan for reduced motion: every plan becomes one fade.

## Drawing a turn

A frame of a turn needs the pulled corner. For a turn by a click or a key, move the bottom corner
from rest to turned on a lifted arc:

```ts
import {
  clampCorner,
  cornerRest,
  cornerTurned,
  DEFAULTS,
  flapClip,
  flapMatrix,
  fold,
  frontClip,
} from "@lassfar/sketchbook";
import type { Move, Point } from "@lassfar/sketchbook";

const size = { width: 400, height: 560 }; // one page, in pixels
const spineX = size.width; // the spine's x in the book: one page width on two pages, 0 on one

const polygon = (points: readonly Point[]) =>
  `polygon(${points.map((p) => `${p.x}px ${p.y}px`).join(", ")})`;

/** One frame, `k` of the way through a key's turn (0…1). */
function turnFrame(
  move: Extract<Move, { type: "turn" }>,
  k: number,
  front: HTMLElement,
  back: HTMLElement,
) {
  // A reverse turn (one page at a time, going back) plays from turned back to rest.
  const [from, to] = move.reverse
    ? [cornerTurned("bottom", size), cornerRest("bottom", size)]
    : [cornerRest("bottom", size), cornerTurned("bottom", size)];
  const e = (1 - Math.cos(Math.PI * k)) / 2; // eased in and out
  const lift = DEFAULTS.turnLift * size.height * Math.sin(Math.PI * k); // up, into the page
  const corner = clampCorner(
    { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - lift },
    "bottom",
    size,
  );
  const f = fold(corner, "bottom", size);
  // The face lifting: the part that stays flat.
  front.style.clipPath = polygon(frontClip(f, move.dir, size));
  // Its back: mirrored, folded over. Placed at the book's top left, with transform-origin 0 0.
  back.style.clipPath = polygon(flapClip(f, move.dir, size));
  back.style.transform = `matrix(${flapMatrix(f, move.dir, size, spineX).join(", ")})`;
}
```

For a drag, pass the pointer (in page coordinates: `x` from the spine outward, mirrored on a left
page) through `clampCorner`, then `fold`. Shading is yours to draw: `turnAmount(f, size).lift` says
how far the page has lifted (it peaks mid-turn), to scale it by.

## Reference

Every function checks its position and throws a `RangeError` for one the book doesn't have.

**The book model:**

| Export                                | What it gives                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------- |
| `createBook({ pageCount, layout })`   | A `Book`: its faces in order, `lastOpen`, `closedBack`                             |
| `isPosition(book, at)`                | Whether `at` is a position of the book                                             |
| `closedSide(book, at)`                | The board showing if closed, else `null`                                           |
| `facesAt(book, at)`                   | The faces lying open: `{ left, right }`                                            |
| `pageInfo(book, at)`                  | What's readable, for a status line: `{ closed, pages, inside, total }`             |
| `positionOfPage(book, index)`         | The open position showing page `index`                                             |
| `convertPosition(from, at, to)`       | The same place in another layout                                                   |
| `turnAt(book, at, dir)`               | The page turn from `at` toward `dir`, or `null` (a board swings, or the book ends) |
| `planStep(book, at, dir, options)`    | The moves for one step                                                             |
| `planGoTo(book, at, target, options)` | The moves to any position (a fade, then one real step, when far)                   |
| `planClose(book, at, options)`        | The moves to close the book on its front                                           |
| `moveDuration(book, move, settings)`  | How long a move takes, in ms                                                       |

**The geometry** (page coordinates: `x` from the spine outward, `y` down):

| Export                                | What it gives                                                         |
| ------------------------------------- | --------------------------------------------------------------------- |
| `cornerRest(corner, size)`            | Where a corner rests, on the outer edge                               |
| `cornerTurned(corner, size)`          | Where a turned corner lands, a page's width past the spine            |
| `clampCorner(pointer, corner, size)`  | The pointer held within reach of the spine                            |
| `fold(pointer, corner, size)`         | The fold: its line (`mid`, `normal`, `distance`) and the two polygons |
| `reflect(fold, point)`                | A point mirrored across the fold line                                 |
| `frontClip(fold, dir, size)`          | The flat part, in the lifting face's coordinates                      |
| `flapClip(fold, dir, size)`           | The folded part, in the back face's (mirrored) coordinates            |
| `flapMatrix(fold, dir, size, spineX)` | The CSS `matrix()` that lays the back face over the page              |
| `turnAmount(fold, size)`              | `{ turned, lift, reach }`, for the shading                            |

**The feel:**

| Export                    | What it gives                                                              |
| ------------------------- | -------------------------------------------------------------------------- |
| `DEFAULTS`                | The default `Settings` (frozen): durations, thresholds, sizes              |
| `withDefaults(overrides)` | The defaults with some values changed, checked (see the README's Settings) |

The types (`Book`, `Move`, `Turn`, `Face`, `Point`, `Size`, `Layout`, `Corner`, `Board`,
`Direction`, `Fold`, `Settings`…) are exported too. Each export has its documentation in the
source, shown by your editor.
