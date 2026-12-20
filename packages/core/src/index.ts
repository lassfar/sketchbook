/**
 * `@lassfar/sketchbook`: the framework-free core.
 *
 * The book model (positions, faces, the moves between them) and the fold's geometry, as pure
 * functions with no DOM: draw the book with any renderer. The React and Angular components built
 * on it come in `@lassfar/sketchbook-react` and `@lassfar/sketchbook-angular`.
 *
 * Experimental in 0.x: any minor version may change it (see the README's Stability section).
 */
export type * from "./types";
export { DEFAULTS, withDefaults, type Settings } from "./defaults";
export {
  clampCorner,
  cornerRest,
  cornerTurned,
  flapClip,
  flapMatrix,
  fold,
  frontClip,
  reflect,
  turnAmount,
  type Fold,
  type TurnAmount,
} from "./geometry";
export {
  closedSide,
  convertPosition,
  createBook,
  facesAt,
  isPosition,
  moveDuration,
  pageInfo,
  planClose,
  planGoTo,
  planStep,
  positionOfPage,
  turnAt,
  type Book,
  type MoveOptions,
  type OpenFaces,
  type PageInfo,
} from "./book";
