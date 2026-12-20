import { Directive, inject, input, TemplateRef } from "@angular/core";

/** A side of one of the boards: the front cover's or the back cover's, outside or inside. */
export type SketchbookCoverSide = "front-outside" | "front-inside" | "back-inside" | "back-outside";

/**
 * One page, in reading order: `<ng-template sketchbookPage>…</ng-template>`. Only the pages on
 * screen (and those turning) are rendered.
 */
@Directive({ selector: "ng-template[sketchbookPage]" })
export class SketchbookPage {
  /** The page's content. */
  readonly template: TemplateRef<unknown> = inject<TemplateRef<unknown>>(TemplateRef);
}

/**
 * What covers one side of a board: `<ng-template sketchbookCover="front-inside">…</ng-template>`.
 * Without a side, the front board's outside.
 */
@Directive({ selector: "ng-template[sketchbookCover]" })
export class SketchbookCover {
  /** The cover's content. */
  readonly template: TemplateRef<unknown> = inject<TemplateRef<unknown>>(TemplateRef);
  /** The side it covers. Default `"front-outside"`. */
  readonly side = input("front-outside", {
    alias: "sketchbookCover",
    transform: (side: SketchbookCoverSide | ""): SketchbookCoverSide => side || "front-outside",
  });
}
