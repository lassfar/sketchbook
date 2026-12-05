# @lassfar/sketchbook

## 0.1.0

### Minor Changes

- [`1c88425`](https://github.com/lassfar/sketchbook/commit/1c88425ef10f579980143f7ce88728161b51ee33) Thanks [@lassfar](https://github.com/lassfar)! - The first release: a sketchbook whose paper pages fold from the corner you pull, with a framework-free core, an optional React component and no dependencies.

  - **Book:** pages fold from any of the four corners, with a true fold line, rolled-paper shading that peaks mid-turn and a deep gutter.
  - **Book:** two boards swing on their hinge, their insides part of the book; the page block's edges thicken on the side with more pages.
  - **Book:** two pages side by side, or one at a time on narrow screens. Every change eases: turns, swings, slides, and far jumps (a fade, then one real step).
  - **Book:** the book model and the fold's geometry also come alone, as pure functions for any renderer (`@lassfar/sketchbook`, experimental in 0.x).
  - **React:** `<Sketchbook>`, with a `ref` handle to turn, jump, open and close from your own controls, and `onChange` to follow the reader.
  - **React:** mouse, touch and pen: drags, flicks, peeks at a corner, taps and swipes. Server rendering works: the entry starts with `"use client"`.
  - **Styles:** plain CSS, tuned with `--sb-*` variables: colours, paper and board textures, the light, the ground shadow, the focus ring.
  - **Accessibility:** the keyboard turns pages (← → Home End); screen readers hear a named book, a polite line after each move, and labels in any language; hidden pages are `inert`.
  - **Accessibility:** with reduced motion, every move is a short fade, following the device setting live or the `reduceMotion` prop.
