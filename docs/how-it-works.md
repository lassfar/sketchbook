# How it works

The book is drawn with plain DOM and CSS: no canvas, no WebGL. A page turn is a flat page cut in
two by a fold line, with one part reflected over the other. This page walks through the maths,
the shading, the boards and the book model. The formulas live in `src/core/`: the geometry in
`geometry.ts`, the book model in `book.ts`, the hand in `gesture.ts`, the easing and the arc in
`tween.ts`. All of them are unit-tested.

## Page coordinates

Every page is measured from the spine: `x` runs from the spine outward (0 at the spine, the page's
width `w` at its outer edge), `y` runs down (0 at the top, the page's height `h` at the bottom).
A left page uses the same coordinates, mirrored, so the same maths serves both pages.

The corner being pulled is `C`, on the outer edge: `(w, 0)` at the top or `(w, h)` at the bottom
(`cornerRest`).

![The fold: the corner C pulled to the pointer P, folding along the perpendicular bisector of C–P](fold.svg)

## 1. The clamp: the paper stays on the spine

The corner follows the pointer `P`, but real paper is held at the spine. Two limits keep it there
(`clampCorner`):

- `P` stays within `w` of `N`, the spine's end on the corner's edge (the bottom end for the
  bottom corner).
- `P` stays within the page's diagonal `√(w² + h²)` of `F`, the spine's other end.

Each limit pulls the point back onto its circle. The two are applied in turn, three times, which
settles both together.

## 2. The fold line

The paper folds along the line that sends `C` onto `P`: the perpendicular bisector of `C` and `P`
(`fold`).

- `M = (C + P) / 2` is a point on it.
- `n = (C − P) / |C − P|` is its unit normal, pointing toward the corner's side.
- `side(p) = (p − M) · n` is how far a point `p` lies from the line: positive on the corner's side.

## 3. Cutting the page in two

The page rectangle is cut by the line (Sutherland–Hodgman clipping against one edge):

- **The front:** the points with `side(p) ≤ 0`. This part stays flat.
- **The flap:** the points with `side(p) > 0`. This part folds over.

Below half a pixel of travel, the page lies flat: no flap.

## 4. Folding the flap over

A point of the flap lands at its mirror image across the line (`reflect`):

```
p′ = p − 2 · side(p) · n
```

`C` lands on `P`; the points on the line stay where they are. What shows on the flap is the
other side of the paper: the page's back (the next page, or blank paper on one page at a time).

## 5. Drawing it with CSS

Each frame writes a few styles, and nothing else moves:

- **The front** face gets `clip-path: polygon(…)` with the front's points (`frontClip`).
- **The back** face is drawn mirrored, as it's the other side of the paper. It gets the flap's
  polygon in its own coordinates (`flapClip`), and one `transform: matrix(a, b, c, d, e, f)` that
  lays it over the page, folded (`flapMatrix`). The matrix is found by mapping three points of the
  face (its origin and one step along each axis) through the mirror and the reflection.
- **The page beneath** is uncovered where the front was cut away.

## 6. Shading

The shading follows how far the page has turned (`turnAmount`):

- `turned = min(1, |C − P| / 2w)`: 0 at rest, 1 once the fold reaches the spine.
- `lift = sin(π · min(1, 1.05 · turned))`: 0 flat, 1 standing up. It peaks a touch before
  half-way, as a page stands up mid-turn.
- `reach = min(0.45 w, 0.5 |C − P|)`: how far the shading reaches from the fold.

The component places five bands, each starting on the fold line and running away from it:

| Band       | Where                                   | Width                      |
| ---------- | --------------------------------------- | -------------------------- |
| `castWide` | The lifted paper's soft shadow, beneath | `1.4 × reach`              |
| `castNear` | A tight dark line beneath, at the fold  | `max(8, 0.18 × reach)`     |
| `front`    | The front curling up toward the fold    | `0.9 × reach`              |
| `flap`     | The flap's rolled surface               | `max(24, 0.9 × \|C − P\|)` |
| `flapEdge` | The flap's thin dark edge at the fold   | 3 px                       |

The core gives the places; the component gives the colours, from one warm light at the top left
(`--sb-shade`, `--sb-light`), scaled by `lift`. The flap's shadow on the page grows as it lifts.

## 7. A turn over time

- **A key, a tap near the spine or a handle call:** the bottom corner travels from `cornerRest` to `cornerTurned` (a page's
  width past the spine), on an arc lifted `turnLift × h` into the page, eased in and out, in
  `turnMs`. (A click on the outer part of a page is a drag that didn't move: it turns from the
  corner it grabbed, top or bottom, as a release does.)
- **A drag:** the corner follows the hand, `weight` of the way on each move, so the paper has a
  little weight. On release it turns if the corner came within `turnThreshold × w` of the spine,
  or on a flick faster than `flick` toward it. A turn takes `releaseMinMs`, plus up to
  `releaseSpanMs` the farther it has to go; a fall back takes `fallBackMs`. Both ease out.
- **A swipe up or down (touch):** the corner moves along the same lifted arc as the finger
  travels, complete after `swipeSpan × h`. Past half-way, or on a flick, it turns.

Every point is clamped (step 1) on every frame.

## 8. The boards

A board swings on its hinge at the spine: the front from 0° (closed) to −180°
(open), the back from −180° (closed) to 0° (open, under the last page). A swing is eased in and
out, in `boardMs` (`boardSingleMs` on one page).

As it turns:

- it darkens edge-on: `tint = 0.2 × |sin θ|`;
- it casts a shadow on the pages it hangs over: `0.55 × |sin 2θ|`. The front board's falls on the
  right, while it is between 0° and −90°; the back board's on the left, between −90° and −180°.
  On the other side there is no page to take one;
- the shadow under the book is cast by the book's own outline (one `drop-shadow` filter on the
  root), so it follows the board through the air and lands where the board lands. Only one: Safari
  draws no shadow at all for two around 3D parts, and on iOS it can miss changes inside them.

A closed book centres its one board: on two pages it slides half a page, and its
shadow goes with it.

## 9. The page block

The edges of the pages under the ones showing stand out at each side, thicker on the side with
more pages:

```
thickness = edgeBase + max(edgeMin, w × edgeRatio) × share
```

`share` is the part of the pages on that side (0 to 1); with none (0), there's no edge at all. One line is drawn per leaf. The boards
stand past the thickest block (their "square"), the same all through the book, like real boards.
The thickness eases as you read (through the registered `--sb-thick` property).

## 10. The book model

The book is a list of positions (`createBook`):

| Layout     | Positions                                                                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"spread"` | 0 closed on the front · 1…`lastOpen` the open spreads (the first beside the inside cover, the last beside the inside back cover) · `lastOpen + 1` closed on the back |
| `"single"` | 0 closed · 1 the inside cover · 2…n + 1 the pages · n + 2 the inside back cover · n + 3 closed on the back                                                           |

Moving is planned as a list of moves, played in order: a board swings, a page turns, the book
slides (one page at a time, between the inside cover and page 1), or it fades.

- **One step** (`planStep`): from closed, the front board opens; at the first position it closes;
  at the last, the back board closes; otherwise a page turns.
- **A far move** (`planGoTo`): closed on the front, the board opens first. A target more than one
  step away is reached by a short fade to the position before it, then one real step, so a jump
  across a long book still ends with something moving: a page turning, or a board swinging.
- **Closing** (`planClose`): from deep in the book, a fade back to the first position, then the
  front board closes. On one page: a fade to page 1, the slide back to the inside cover, then the
  swing.
- **Reduced motion:** every plan is a single fade.
- **A layout change** (a phone turned) keeps the place: `convertPosition` maps a spread to its
  right page (else its left), and closed stays closed on its side.

The core is pure: positions in, moves out. The React component plays the moves with
`requestAnimationFrame`, one call at a time. See [core.md](core.md) to play them yourself.
