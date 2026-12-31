# @lassfar/sketchbook

## 0.1.5

- **React:** the book no longer crashes where `matchMedia` or `ResizeObserver` is missing, as in tests with jsdom ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Book:** going from one page to two in the middle of a turn no longer leaves an old page on the book, and in the middle of the back board's swing it no longer crashes. The page shown keeps its own state when one page becomes two. If the page shown is taken away, the book shows its last page, not the inside of its back cover. With `fit="contain"`, it no longer stays small after its box narrows a lot for a moment ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Book:** with `turnLift: 0`, a turn starts and ends softly again ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Accessibility:** a new number of pages or a layout change no longer takes the focus from a field outside the book, and in a shadow root the focus is no longer lost when a page turns. Inside a page, a media player, a field in a web component or a dialog opened elsewhere keeps its arrow, Home and End keys, and a scrolling area keeps those that scroll it. The book now answers the keyboard inside a grid, a toolbar or a tab list. After a layout change or a new number of pages, the line read to assistive technology no longer names a place the book has left ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **React:** the book no longer stays invisible or frozen when a page that loads late (`React.lazy`, `use`) shows the fallback of a `<Suspense>` around the book, or when an `<Activity>` hides the book during a move. Shown again, it takes back the focus it had, and calls `onChange` if it had reached a place you weren't told about ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Book:** a page that is a picture can be pulled by its corner in Firefox too. The browser dragged the picture away instead ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Book:** presses and pulls land where the pointer is, even when your page scales or zooms the book. A corner pulled straight up or down no longer turns the page as a press does, and a pause before letting go is no longer taken for a flick. A field, a button or a link in a web component (with an open shadow root) keeps its clicks ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).
- **Book:** a press on a page's scrollbar no longer turns the page. Where scrollbars take no room (as on macOS), a mouse can't pull or turn the page from the 16 px kept for them. A click on the empty space beside the book no longer opens it or turns it back ([#92](https://github.com/lassfar/sketchbook/pull/92), closes [#91](https://github.com/lassfar/sketchbook/issues/91)).

## 0.1.4

Five fixes: an error in your `onChange` or `labels.status` no longer stops the book, your own elements keep their inline styles, and a lifted corner no longer disturbs the focus or the reading order.

- **Book:** an error thrown by your `onChange` or `labels.status` no longer leaves the book stuck: the call that met it rejects with the error, and the next one plays ([#59](https://github.com/lassfar/sketchbook/pull/59), closes [#55](https://github.com/lassfar/sketchbook/issues/55)).
- **Book:** the book no longer draws on, or clears the inline styles of, an element on your pages or covers that shares one of its class names (`sb-paper`, say, or another book inside a page) ([#61](https://github.com/lassfar/sketchbook/pull/61), closes [#57](https://github.com/lassfar/sketchbook/issues/57)).
- **Book:** a corner lying back down under the mouse no longer takes the focus from a field or a button on the page, and it lies down at once when reduced motion turns on. While a corner is lifted, the keyboard and screen readers no longer reach the pages hidden behind it ([#60](https://github.com/lassfar/sketchbook/pull/60), closes [#56](https://github.com/lassfar/sketchbook/issues/56)).
- **Accessibility:** while the left page's corner is lifted, Tab and screen readers still go from the left page to the right one ([#75](https://github.com/lassfar/sketchbook/pull/75), closes [#74](https://github.com/lassfar/sketchbook/issues/74)).
- **React:** when your `labels.status` throws after a move, `onChange` is still called, so your own controls keep showing where the book is ([#77](https://github.com/lassfar/sketchbook/pull/77), closes [#76](https://github.com/lassfar/sketchbook/issues/76)).

## 0.1.3

A docs release: the npm page gets the logo and the animated preview.

- **Docs:** the README, on npm too, now opens with the logo and an animated preview of the book in
  eight styles, and the homepage link points to the documentation site. The code is unchanged ([#51](https://github.com/lassfar/sketchbook/pull/51), closes [#50](https://github.com/lassfar/sketchbook/issues/50)).

## 0.1.2

Two fixes: the shadow under the book falls from what is drawn, and a closed book no longer makes the page scroll sideways.

- **Styles:** a two-page book closed on its back cover no longer makes the page scroll sideways, and the empty half beside a closed book (front or back) no longer catches clicks meant for what sits next to it. At rest, `.sb` on two pages now clips sideways as on one page, over an `overflow` you set on it with a plain class ([#19](https://github.com/lassfar/sketchbook/pull/19), closes [#18](https://github.com/lassfar/sketchbook/issues/18)).
- **Book:** the shadow under the book now falls from exactly what is drawn, so no empty shadowed box slides under it on load or when one page slides to the inside cover; on load the book fades in where it stands, with nothing sliding into place (the layout shift that slide caused is gone); on one page, the strip down the left edge is gone and the focus ring hugs the spine. The shadow is now a `filter` on `.sb`, still coloured by `--sb-ground`: a `filter` you set on `.sb` replaces it (set yours on a wrapper to keep both), and on one page `.sb` cuts what is drawn past its left and right edges, such as a border or a box-shadow you give it ([#15](https://github.com/lassfar/sketchbook/pull/15), closes [#12](https://github.com/lassfar/sketchbook/issues/12)).

## 0.1.1

A fix: a page lifted or turning at its corner no longer makes the page around the book scroll longer.

- **Styles:** a lifted or turning page (a peek, a hold, a click, a key or a swipe) no longer makes the page around the book scroll longer, and no longer brings up a scrollbar that could shrink the book mid-turn and drop the turn. Paper that really shows below the book still counts, as it's still drawn: a corner pulled past the book's edge, or a tap on a top corner ([#5](https://github.com/lassfar/sketchbook/pull/5), closes [#4](https://github.com/lassfar/sketchbook/issues/4)).

## 0.1.0

The first release: a sketchbook whose paper pages fold from the corner you pull, with a framework-free core, an optional React component and no dependencies.

- **Book:** pages fold from any of the four corners, with a true fold line, rolled-paper shading that peaks mid-turn and a deep gutter.
- **Book:** two boards swing on their hinge, their insides part of the book; the page block's edges thicken on the side with more pages.
- **Book:** two pages side by side, or one at a time on narrow screens. Every change eases: turns, swings, slides, and far jumps (a fade, then one real step).
- **Book:** the book model and the fold's geometry also come alone, as pure functions for any renderer (`@lassfar/sketchbook`, experimental in 0.x).
- **React:** `<Sketchbook>`, with a `ref` handle to turn, jump, open and close from your own controls, and `onChange` to follow the reader.
- **React:** mouse, touch and pen: drags, flicks, peeks at a corner, taps and swipes. Server rendering works: the entry starts with `"use client"`.
- **Styles:** plain CSS, tuned with `--sb-*` variables: colours, paper and board textures, the light, the ground shadow, the focus ring.
- **Accessibility:** the keyboard turns pages (← → Home End); screen readers hear a named book, a polite line after each move, and labels in any language; hidden pages are `inert`.
- **Accessibility:** with reduced motion, every move is a short fade, following the device setting live or the `reduceMotion` prop.
