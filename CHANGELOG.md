# @lassfar/sketchbook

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
