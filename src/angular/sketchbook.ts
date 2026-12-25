import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  contentChildren,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  NgZone,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { fitBook, observeSize } from "../browser/fit";
import { attachGestures } from "../browser/gestures";
import { createPlayer } from "../browser/player";
import {
  createBrowserStage,
  defaultStatus,
  drawingOf,
  keepPosition,
  KEYS,
  navigation,
  startAt,
  stateOf,
  type SketchbookHandle,
  type SketchbookLabels,
  type SketchbookStart,
  type SketchbookState,
  type View,
} from "../browser/stage";
import { createBook, type Book } from "../core/book";
import { withDefaults, type Settings } from "../core/defaults";
import type { Direction, Layout, Size } from "../core/types";
import { SketchbookCover, SketchbookPage, type SketchbookCoverSide } from "./templates";

/**
 * A sketchbook: paper pages that fold from the corner you pull, between two boards that swing
 * on their hinge. Pull any corner (or tap, swipe, use ← → Home End on the focused book); the
 * project adds its own buttons with the component's methods (`#book` in a template).
 *
 * The player, the gestures and the frames are the same as the React component's; this class
 * holds the state in signals and commits each view.
 */
@Component({
  selector: "sketchbook",
  imports: [NgTemplateOutlet],
  templateUrl: "./sketchbook.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ":host { display: block }",
  host: {
    "[style.height]": "fit() === 'contain' ? '100%' : null",
    // The name goes on the book itself (its group), not on this wrapper too.
    "[attr.aria-label]": "null",
    "[attr.aria-labelledby]": "null",
  },
})
export class Sketchbook implements SketchbookHandle {
  /** Where the book opens: a page index, or closed on its `"front"` (default) or `"back"`. */
  readonly defaultPage = input<SketchbookStart>("front");
  /** Two pages side by side, one at a time, or `"auto"` (default): one below `singleBelow`. */
  readonly layout = input<Layout | "auto">("auto");
  /** With `layout="auto"`, one page at a time when the book's box is narrower (px). Default 720. */
  readonly singleBelow = input(720);
  /**
   * `"width"` (default): the book fits the width it's given, its height follows. `"contain"`:
   * it also fits the height of its box, which must have one (e.g. a full-screen dialog).
   */
  readonly fit = input<"width" | "contain">("width");
  /** A page's width over its height. Default 0.71. */
  readonly pageRatio = input(0.71);
  /** The widest a page grows, in pixels. Default 520. */
  readonly maxPageWidth = input(520);
  /**
   * The tallest the book grows (its outer height, boards and focus ring included), in pixels.
   * `"viewport"` (default): the window's height, so the book never scrolls out of view.
   * `"none"`: no cap.
   */
  readonly maxHeight = input<number | "viewport" | "none">("viewport");
  /**
   * Reduced motion: every move becomes a short fade, and nothing follows the pointer. Default:
   * the device's setting, followed live.
   */
  readonly reduceMotion = input<boolean>();
  /** The feel: durations, thresholds and sizes, any of the core's `Settings`. */
  readonly settings = input<Partial<Settings>>();
  /** The words read to assistive technology. */
  readonly labels = input<SketchbookLabels>();
  /**
   * The reading direction. `"rtl"`: a right-to-left book, as in Arabic or Hebrew. Its spine is on
   * the right, its pages turn from left to right and ← goes forward. It's the book's `dir` too,
   * so what's on the pages reads that way. Default: left to right.
   */
  readonly dir = input<"ltr" | "rtl">();
  /** Names the book (instead of `labels.book`). */
  readonly ariaLabel = input<string>(undefined, { alias: "aria-label" });
  /** Names the book by another element's id. */
  readonly ariaLabelledby = input<string>(undefined, { alias: "aria-labelledby" });
  /** After each call or drag lands, once the book is first laid out, and on a layout change. */
  readonly stateChange = output<SketchbookState>();

  private readonly changes = inject(ChangeDetectorRef);
  private readonly destroyed = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);

  protected readonly pages = contentChildren(SketchbookPage);
  private readonly covers = contentChildren(SketchbookCover);
  private readonly root = viewChild.required<ElementRef<HTMLElement>>("root");
  private readonly paperBook = viewChild.required<ElementRef<HTMLElement>>("paperBook");
  protected readonly keys = KEYS;

  // ---- measuring ----

  private readonly box = signal<Size>(
    { width: 0, height: 0 },
    { equal: (a, b) => a.width === b.width && a.height === b.height },
  );
  // The window's height for the viewport cap (none on the server, read before the first paint).
  private readonly viewportHeight = signal(Infinity);
  private readonly deviceReduced = signal(false);
  protected readonly reduced = computed(() => this.reduceMotion() ?? this.deviceReduced());
  /** -1 for a right-to-left book, drawn mirrored (see style.css), else 1. */
  protected readonly flip = computed<Direction>(() => (this.dir() === "rtl" ? -1 : 1));
  protected readonly feel = computed(() => withDefaults(this.settings()));
  private readonly fitted = computed(() => {
    const maxHeight = this.maxHeight();
    return fitBook(this.box(), {
      layout: this.layout(),
      singleBelow: this.singleBelow(),
      fit: this.fit(),
      pageRatio: this.pageRatio(),
      maxPageWidth: this.maxPageWidth(),
      maxHeight:
        maxHeight === "none"
          ? Infinity
          : maxHeight === "viewport"
            ? this.viewportHeight()
            : maxHeight,
      edges: this.feel(),
    });
  });
  protected readonly page = computed(() => this.fitted().page);
  protected readonly measured = computed(() => this.page().width > 0);

  // ---- what's on screen ----

  private readonly shownLayout = computed(() => this.fitted().layout);
  private readonly pageCount = computed(() => this.pages().length);
  protected readonly book = computed(() =>
    createBook({ pageCount: this.pageCount(), layout: this.shownLayout() }),
  );
  private readonly shown = signal<View | null>(null);
  /** The view on screen; before the first measure, the book at rest where it opens. */
  protected readonly view = computed<View>(
    () => this.shown() ?? { id: 0, at: startAt(this.book(), this.defaultPage()), move: null },
  );
  protected readonly drawing = computed(() =>
    drawingOf({ book: this.book(), page: this.page(), settings: this.feel() }, this.view()),
  );
  protected readonly status = signal("");

  // ---- the stage and the player ----

  private markReady!: () => void;
  private readonly ready = new Promise<void>((resolve) => (this.markReady = resolve));
  private readonly stage = createBrowserStage(
    () => ({
      book: this.book(),
      settings: this.feel(),
      page: this.page(),
      at: this.view().at,
      spineX: this.book().layout === "single" ? 0 : this.page().width,
    }),
    () => this.paperBook().nativeElement,
    this.ready,
    async (change) => {
      const view = this.view();
      this.shown.set({ ...change(view), id: view.id + 1 });
      // On screen at once: the player's next frame draws on what this view mounts.
      // In the zone, as the pages it creates are the project's: their timers and requests must
      // have the app checked.
      this.zone.run(() => this.changes.detectChanges());
      this.stage.bind(!this.view().move);
    },
  );
  private readonly player = createPlayer(
    {
      stage: this.stage,
      book: () => this.book(),
      settings: () => this.feel(),
      onSettle: (at) => this.settle(at, true),
    },
    0,
  );
  private readonly navigation = navigation(
    () => (this.destroyed.destroyed ? null : this.player),
    () => this.book(),
    () => this.reduced(),
    () => this.flip(),
  );

  constructor() {
    this.followBook();

    // Motion turned off while a corner peeks: it lies back down.
    effect(() => {
      if (this.reduced()) untracked(() => this.player.endPeek());
    });

    // The book may be easing to a new place at rest (a resize, a layout change, a stopped swing).
    afterRenderEffect({
      read: () => {
        this.drawing();
        if (this.measured()) this.stage.glide();
      },
    });

    // In the browser only. Frames, gestures and measures don't need the app checked each time:
    // the signals they set do that.
    afterNextRender(() => this.zone.runOutsideAngular(() => this.attach()));

    this.destroyed.onDestroy(() => {
      this.player.cancel();
      this.markReady(); // calls made before the first measure resolve `false`
    });
  }

  /** What the book shows now. Read in a template or a `computed`, it stays up to date. */
  get state(): SketchbookState {
    const book = this.book();
    return stateOf(book, Math.min(this.view().at, book.closedBack));
  }
  /** One step forward: the next page, or the board swinging. */
  next(): Promise<boolean> {
    return this.zone.runOutsideAngular(() => this.navigation.moves.next());
  }
  /** One step back. */
  prev(): Promise<boolean> {
    return this.zone.runOutsideAngular(() => this.navigation.moves.prev());
  }
  /** To the spread (or page) showing page `index` (0-based). Rejects a page it doesn't have. */
  goToPage(index: number): Promise<boolean> {
    return this.zone.runOutsideAngular(() => this.navigation.moves.goToPage(index));
  }
  /** Opens the book at its first open position (the first spread; on one page, the inside cover). */
  open(): Promise<boolean> {
    return this.zone.runOutsideAngular(() => this.navigation.moves.open());
  }
  /** Closes the book on its front cover, from wherever it is (the back included). */
  close(): Promise<boolean> {
    return this.zone.runOutsideAngular(() => this.navigation.moves.close());
  }

  protected cover(side: SketchbookCoverSide) {
    return this.covers().find((c) => c.side() === side)?.template ?? null;
  }

  protected onKeyDown(event: KeyboardEvent) {
    const root = this.root().nativeElement;
    this.zone.runOutsideAngular(() => this.navigation.keyDown(event, root));
  }

  /** Tells the project where the book is; `announce` reads it out too (after a move only). */
  private settle(at: number, announce: boolean) {
    const state = stateOf(this.book(), at);
    try {
      if (announce) this.status.set((this.labels()?.status ?? defaultStatus)(state));
    } finally {
      // The book has moved, even if the project's status threw.
      this.zone.run(() => this.stateChange.emit(state));
    }
  }

  /**
   * The first measure places the book: a call made before it still plays. A new layout (the box
   * crossed `singleBelow`) or page count then stops the move playing and keeps the place.
   */
  private followBook() {
    let before: Book | null = null;
    effect(() => {
      const book = this.book();
      if (!this.measured() || before === book) return;
      untracked(() => {
        const at = before
          ? keepPosition(before, this.player.at, book)
          : startAt(book, this.defaultPage());
        if (before) this.stop();
        before = book;
        this.player.place(at);
        this.shown.set({ id: this.view().id + 1, at, move: null });
        this.markReady();
        this.settle(at, false);
      });
    });
  }

  /** Stops what's playing and clears its frames. */
  private stop() {
    const root = this.root().nativeElement;
    this.player.cancel();
    this.stage.bind(true);
    root.removeAttribute("data-fading");
    this.paperBook().nativeElement.removeAttribute("data-fading");
    // A face holding focus may be about to go: focus stays in the book.
    if (root.contains(document.activeElement)) {
      const refocus = () => {
        if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });
      };
      afterNextRender(refocus, { injector: this.injector });
    }
  }

  /** Measures the book, follows the device's motion setting, and listens to the hand. */
  private attach() {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const followDevice = () => this.deviceReduced.set(media.matches);
    followDevice();
    media.addEventListener("change", followDevice);
    const stopMeasuring = observeSize(
      this.root().nativeElement,
      (box) => this.box.set(box),
      (height) => this.viewportHeight.set(height),
    );
    const detachGestures = attachGestures(this.paperBook().nativeElement, {
      player: () => this.player,
      stage: this.stage,
      book: () => this.book(),
      settings: () => this.feel(),
      reduced: () => this.reduced(),
      flip: () => this.flip(),
      step: (dir) => void (dir === 1 ? this.next() : this.prev()),
    });
    this.destroyed.onDestroy(() => {
      detachGestures();
      stopMeasuring();
      media.removeEventListener("change", followDevice);
    });
  }
}
