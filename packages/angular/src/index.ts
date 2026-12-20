/**
 * `@lassfar/sketchbook-angular`: the `<sketchbook>` component, the directives marking its pages
 * and covers, and its types, built on the core.
 * Import its styles once, in the app's global stylesheet:
 * `@import "@lassfar/sketchbook-angular/style.css"`.
 */
export { Sketchbook } from "./sketchbook";
export { SketchbookCover, SketchbookPage, type SketchbookCoverSide } from "./templates";
export type {
  SketchbookHandle,
  SketchbookLabels,
  SketchbookStart,
  SketchbookState,
} from "../../browser/src/stage";
