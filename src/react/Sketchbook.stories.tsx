import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, waitFor } from "storybook/test";
import { Sketchbook } from "./Sketchbook";
import type { SketchbookHandle, SketchbookProps, SketchbookState } from "./types";
import { DemoBook, demoCovers, demoPages, demoTextures } from "./stories/demo";

/** The stories' props: the component's, with a page count instead of the pages themselves. */
type Args = Omit<SketchbookProps, "pages"> & { pageCount: number };

const meta = {
  title: "Sketchbook",
  tags: ["autodocs"],
  args: { pageCount: 12, layout: "spread", ...demoCovers },
  argTypes: {
    pageCount: { control: { type: "range", min: 0, max: 24 } },
    layout: { control: "inline-radio", options: ["auto", "spread", "single"] },
    fit: { control: "inline-radio", options: ["width", "contain"] },
    reduceMotion: { control: "boolean" },
    dir: { control: "inline-radio", options: ["ltr", "rtl"] },
    defaultPage: { control: "text" },
    cover: { control: false },
    insideCover: { control: false },
    insideBackCover: { control: false },
    backCover: { control: false },
  },
  render: ({ pageCount, ...props }) => <DemoBook {...props} pages={demoPages(pageCount)} />,
} satisfies Meta<Args>;

export default meta;

type Story = StoryObj<Args>;

/** Long enough for any move at its own pace (a board swings in 1.15 s). */
const SETTLED = { timeout: 4000 };

/**
 * The book, its live line (silent on load, read after each move) and the project's visible
 * line (from `onChange`, there from the first measure).
 */
const parts = ({ canvasElement, canvas }: StoryContext<Args>) => {
  const root = canvasElement.querySelector<HTMLElement>(".sb")!;
  return {
    root,
    line: canvas.getByTestId("line"),
    book: root.querySelector<HTMLElement>(".sb-book")!,
    status: root.querySelector<HTMLElement>(".sb-status")!,
    pages: root.querySelector<HTMLElement>(".sb-pages")!,
  };
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** The transitions each story's load ran (`class:property`), by canvas. */
const loads = new WeakMap<HTMLElement, string[]>();

/**
 * A story's `beforeEach`: lists the transitions that run as the book loads. Before the render,
 * without `mount` in the play function, so the docs pages still show the story.
 */
const watchLoad = ({ canvasElement }: StoryContext<Args>) => {
  const seen: string[] = [];
  loads.set(canvasElement, seen);
  const listen = (e: TransitionEvent) => {
    const el = e.target as Element;
    seen.push(`${el.classList[0] ?? el.tagName}${e.pseudoElement}:${e.propertyName}`);
  };
  canvasElement.addEventListener("transitionrun", listen, true);
  return () => canvasElement.removeEventListener("transitionrun", listen, true);
};

/**
 * On load the book shows in place: only the root fades in, nothing in it moves. Read once the
 * first state shows, three frames on (its transitions start at the next style recalc; their
 * events follow a frame later, and one more frame is the margin).
 */
const expectNoLoadMove = async (canvasElement: HTMLElement) => {
  await frame();
  await frame();
  await frame();
  const seen = [...(loads.get(canvasElement) ?? ["no beforeEach"])];
  await expect(seen.filter((t) => t !== "sb:opacity")).toEqual([]);
};

const key = (root: HTMLElement, name: string) =>
  root.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

/**
 * A pointer event on the book at (x, y) from its top-left corner. `time`: when it happened, in
 * milliseconds, for a speed that doesn't depend on the machine's (default: now).
 */
const pointer = (
  book: HTMLElement,
  type: string,
  x: number,
  y: number,
  pointerType = "mouse",
  time?: number,
) => {
  const r = book.getBoundingClientRect();
  const event = new PointerEvent(type, {
    bubbles: true,
    pointerId: 1,
    pointerType,
    isPrimary: true,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: r.left + x,
    clientY: r.top + y,
  });
  if (time !== undefined) Object.defineProperty(event, "timeStamp", { value: time });
  book.dispatchEvent(event);
};

/** Closed on its front cover: the pages wait under the board, out of reach. → or a tap opens it. */
export const Default: Story = {
  beforeEach: watchLoad,
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Closed on the front"), SETTLED);
    await expectNoLoadMove(context.canvasElement);
    // After the load, the book still glides to its place (a resize, a layout or fit change).
    await expect(getComputedStyle(book).transitionProperty).toBe("transform");
    await expect(status).toBeEmptyDOMElement();
    await expect(pages).toHaveAttribute("inert");
    // Never taller than the viewport: the book with its margins (boards and focus ring).
    const { marginTop, marginBottom } = getComputedStyle(book);
    await expect(
      book.offsetHeight + parseFloat(marginTop) + parseFloat(marginBottom),
    ).toBeLessThanOrEqual(document.documentElement.clientHeight);
    // Things a project's code appends to the cover, after the book's shading, and to its board:
    // not the book's.
    const added = [".sb-board--front .sb-side--outside", ".sb-board--front"].map((place) => {
      const el = document.createElement("div");
      el.style.color = "red";
      root.querySelector(place)!.append(el);
      return el;
    });
    root.focus();
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 12"), SETTLED);
    await expect(pages).not.toHaveAttribute("inert");
    for (const el of added) {
      await expect(el.getAttribute("style")).toBe("color: red;");
      el.remove();
    }
  },
};

/** Open on a spread: only its two pages are mounted. Home and End reach the first and last spreads. */
export const Open: Story = {
  args: { defaultPage: 4 },
  beforeEach: watchLoad,
  play: async (context) => {
    const { root, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    await expectNoLoadMove(context.canvasElement);
    await expect(pages.querySelectorAll("article")).toHaveLength(2);
    root.focus();
    key(root, "Home");
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 12"), SETTLED);
    key(root, "End");
    await waitFor(() => expect(status).toHaveTextContent("Page 12 of 12"), SETTLED);
  },
};

/** On a light page: the same book, its shadows in the same warm ink. */
export const Light: Story = {
  args: { defaultPage: 4 },
  globals: { backgrounds: { value: "light" } },
};

/** With textures (opt-in): kraft boards and paper grain, passed in as CSS variables. */
export const Textured: Story = {
  args: { defaultPage: 4, style: demoTextures },
};

/** Calls made during a move wait; only the latest is kept: three quick Nexts play two steps. */
export const Queued: Story = {
  // `auto`, as most projects use it: the unmeasured first render is one page, every real width a
  // spread.
  args: { defaultPage: 4, layout: "auto", singleBelow: 1 },
  beforeEach: watchLoad,
  play: async (context) => {
    const { line, status } = parts(context);
    const next = context.canvas.getByRole("button", { name: "Next" });
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    // The first measure turns the book from one page into a spread: it still shows in place.
    await expectNoLoadMove(context.canvasElement);
    next.click();
    next.click();
    next.click();
    await waitFor(() => expect(status).toHaveTextContent("Pages 8–9 of 12"), SETTLED);
    await wait(1500);
    await expect(status).toHaveTextContent("Pages 8–9 of 12");
  },
};

/** The book of a project whose status line fails on one spread, with its own line and error. */
function FailingStatus({ pageCount, ...props }: Args) {
  const book = useRef<SketchbookHandle>(null);
  const [line, setLine] = useState("");
  const [error, setError] = useState("");
  const status = ({ pages }: SketchbookState) => {
    if (pages[0] === 5) throw new Error("No title for page 6");
    return `Pages ${pages.map((p) => p + 1).join("–")}`;
  };
  return (
    <>
      <Sketchbook
        {...props}
        ref={book}
        pages={demoPages(pageCount)}
        labels={{ status }}
        onChange={({ pages }) => setLine(pages.map((p) => p + 1).join("–"))}
      />
      <button
        type="button"
        onClick={() => void book.current!.next().catch((e: Error) => setError(e.message))}
      >
        Next
      </button>
      <p data-testid="line">{line}</p>
      <p data-testid="error">{error}</p>
    </>
  );
}

/** A `labels.status` that throws: the call rejects, `onChange` still says where the book is, and the next call plays. */
export const StatusThrows: Story = {
  args: { defaultPage: 4 },
  render: (args) => <FailingStatus {...args} />,
  play: async (context) => {
    const { line, status } = parts(context);
    const next = context.canvas.getByRole("button", { name: "Next" });
    await waitFor(() => expect(line).toHaveTextContent("4–5"), SETTLED);
    next.click();
    const error = context.canvas.getByTestId("error");
    await waitFor(() => expect(error).toHaveTextContent("No title for page 6"), SETTLED);
    await expect(line).toHaveTextContent("6–7");
    next.click();
    await waitFor(() => expect(status).toHaveTextContent("Pages 8–9"), SETTLED);
    await expect(line).toHaveTextContent("8–9");
  },
};

/** One page at a time, as on a phone: a page turns over toward the spine, the previous one comes back. Swipe up or down to turn with the finger. */
export const Single: Story = {
  args: { layout: "single", defaultPage: 2 },
  beforeEach: watchLoad,
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 3 of 12"), SETTLED);
    await expectNoLoadMove(context.canvasElement);
    // The back board lies under the page, its edge around it, as on two pages.
    const backInside = book.querySelector<HTMLElement>(".sb-board--back .sb-side--inside")!;
    await expect(getComputedStyle(backInside).visibility).toBe("visible");
    root.focus();
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 12"), SETTLED);
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Page 3 of 12"), SETTLED);

    // A swipe up past half its way turns the page with the finger.
    const { width, height } = book.getBoundingClientRect();
    pointer(book, "pointerdown", width / 2, height * 0.8, "touch");
    for (let i = 1; i <= 10; i++)
      pointer(book, "pointermove", width / 2, height * (0.8 - i * 0.05), "touch");
    pointer(book, "pointerup", width / 2, height * 0.3, "touch");
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 12"), SETTLED);

    // A short, slow one (no flick) falls back.
    await wait(100);
    pointer(book, "pointerdown", width / 2, height * 0.8, "touch");
    for (let i = 1; i <= 4; i++) {
      await wait(60);
      pointer(book, "pointermove", width / 2, height * (0.8 - i * 0.02), "touch");
    }
    pointer(book, "pointerup", width / 2, height * 0.72, "touch");
    await wait(1000);
    await expect(status).toHaveTextContent("Page 4 of 12");

    // The book slides back to the front board's inside: what a project's code put there stays as it is.
    const added = document.createElement("div");
    added.style.color = "red";
    book.querySelector(".sb-board--front")!.append(added);
    key(root, "Home");
    await waitFor(() => expect(status).toHaveTextContent("Inside front cover"), SETTLED);
    await expect(added.getAttribute("style")).toBe("color: red;");
    added.remove();
  },
};

/** A mark at the left edge of a page's content, and how far from the page's left edge it's drawn. */
const leftMark = (page: HTMLElement) => {
  const mark = document.createElement("span");
  mark.style.cssText = "position: absolute; top: 0; left: 0; width: 10px; height: 10px";
  page.append(mark);
  const gap = mark.getBoundingClientRect().left - page.getBoundingClientRect().left;
  mark.remove();
  return gap;
};

/** A right-to-left book: page 4 on the right, page 5 on the left, its spine on the right when closed. ← or the left page goes forward. */
export const RightToLeft: Story = {
  args: { defaultPage: 4, dir: "rtl" },
  beforeEach: watchLoad,
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    await expectNoLoadMove(context.canvasElement);
    const [four, five] = pages.querySelectorAll<HTMLElement>("article");
    await expect(four).toHaveAccessibleName("Page 4");
    await expect(four!.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      five!.getBoundingClientRect().right - 1,
    );
    // What's on the pages isn't mirrored, and reads from the right.
    await expect(Math.abs(leftMark(four!))).toBeLessThan(1);
    await expect(getComputedStyle(four!).direction).toBe("rtl");

    root.focus();
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 12"), SETTLED);

    // The left page's corner, pulled across to the right page: forward.
    const { width, height } = book.getBoundingClientRect();
    pointer(book, "pointerdown", 4, height - 4);
    for (let i = 1; i <= 20; i++)
      pointer(book, "pointermove", 4 + (i * width * 0.7) / 20, height - 10);
    pointer(book, "pointerup", width * 0.7, height - 10);
    await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);

    // The corner under the mouse is the one that lifts.
    hover(book, 6, height - 6);
    await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
    const lifted = pages.querySelector('.sb-face[data-place="front"] article');
    await expect(lifted).toHaveAccessibleName("Page 7");
    book.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await waitFor(() => expect(book).not.toHaveAttribute("data-peek"), SETTLED);

    // A finger flicked the short way, toward the spine: forward from the left, back from the right.
    for (const [from, to, landed] of [
      [0.1, 0.25, "Pages 8–9 of 12"],
      [0.9, 0.75, "Pages 6–7 of 12"],
    ] as const) {
      const start = performance.now();
      pointer(book, "pointerdown", width * from, height * 0.8, "touch", start);
      for (let i = 1; i <= 6; i++) {
        await frame();
        const x = width * (from + ((to - from) * i) / 6);
        pointer(book, "pointermove", x, height * 0.8, "touch", start + i * 16);
      }
      pointer(book, "pointerup", width * to, height * 0.8, "touch", start + 7 * 16);
      await waitFor(() => expect(status).toHaveTextContent(landed), SETTLED);
    }

    // A tap near the spine turns by the page it lands on: the right one, back.
    pointer(book, "pointerdown", width * 0.52, height / 2);
    pointer(book, "pointerup", width * 0.52, height / 2);
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 12"), SETTLED);

    // Closed on the front, the board lies left of the spine.
    context.canvas.getByRole("button", { name: "Close" }).click();
    await waitFor(() => expect(status).toHaveTextContent("Front cover"), SETTLED);
    await waitFor(() => expect(root).not.toHaveAttribute("data-gliding"), SETTLED);
    const board = book.querySelector(".sb-board--front")!.getBoundingClientRect();
    const box = book.getBoundingClientRect();
    await expect(Math.abs(board.right - (box.left + box.width / 2))).toBeLessThan(2);
    const html = document.documentElement;
    await expect(html.scrollWidth).toBe(html.clientWidth);
  },
};

/** One page at a time, right to left: the spine is on the right, and the page is pulled from the left. */
export const RightToLeftSingle: Story = {
  args: { layout: "single", defaultPage: 2, dir: "rtl" },
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 3 of 12"), SETTLED);
    await expect(Math.abs(leftMark(pages.querySelector("article")!))).toBeLessThan(1);
    root.focus();
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 12"), SETTLED);

    const { width, height } = book.getBoundingClientRect();
    pointer(book, "pointerdown", 4, height - 4);
    for (let i = 1; i <= 20; i++)
      pointer(book, "pointermove", 4 + (i * width * 0.9) / 20, height - 10);
    pointer(book, "pointerup", width * 0.9, height - 10);
    await waitFor(() => expect(status).toHaveTextContent("Page 5 of 12"), SETTLED);

    // A tap near the spine goes back.
    pointer(book, "pointerdown", width - 6, height / 2, "touch");
    pointer(book, "pointerup", width - 6, height / 2, "touch");
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 12"), SETTLED);
  },
};

/** Reduced motion: every move is a short fade. Nothing turns, swings or slides. */
export const ReducedMotion: Story = {
  args: { reduceMotion: true },
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Closed on the front"), SETTLED);
    // The CSS gates every movement on this attribute: the story fails if its name drifts.
    await expect(root).toHaveAttribute("data-reduce-motion");
    const seen = new Set<string>();
    // The whole book fades as one: the root, never a part on its own.
    const pagesOpacity = new Set<string>();
    let rootFaded = false;
    const pages = book.querySelector<HTMLElement>(".sb-pages")!;
    const watch = new MutationObserver(() => {
      for (const name of ["data-turning", "data-swinging", "data-fading"]) {
        if (book.hasAttribute(name)) seen.add(name);
      }
      if (root.hasAttribute("data-fading")) rootFaded = true;
      if (book.hasAttribute("data-fading")) pagesOpacity.add(getComputedStyle(pages).opacity);
    });
    watch.observe(book, { attributes: true });
    watch.observe(root, { attributes: true });
    root.focus();
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 12"), SETTLED);
    key(root, "End");
    await waitFor(() => expect(status).toHaveTextContent("Page 12 of 12"), SETTLED);
    watch.disconnect();
    await expect([...seen]).toEqual(["data-fading"]);
    await expect(rootFaded).toBe(true);
    await expect([...pagesOpacity]).toEqual(["1"]);
  },
};

/** Closed on its back cover: ← swings the back board open; Close returns to the front cover. */
export const BackClosed: Story = {
  args: { defaultPage: "back" },
  play: async (context) => {
    const { root, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Closed on the back"), SETTLED);
    // The empty half beside the board neither widens the page nor catches its clicks.
    const html = document.documentElement;
    await expect(html.scrollWidth).toBe(html.clientWidth);
    const r = root.getBoundingClientRect();
    const beside = document.elementFromPoint(r.right + 8, r.top + r.height / 2);
    await expect(beside).not.toBeNull();
    await expect(root.contains(beside)).toBe(false);
    root.focus();
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Page 12 of 12"), SETTLED);
    context.canvas.getByRole("button", { name: "Close" }).click();
    await waitFor(() => expect(status).toHaveTextContent("Front cover"), SETTLED);
  },
};

/** Pull a page by its corner: let go within a fifth of the width of the spine (or flick it) and it turns; short of it, it falls back. Focus inside a turning page moves to the book. */
export const Drag: Story = {
  args: { defaultPage: 4 },
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    const { width, height } = book.getBoundingClientRect();
    // A page's own element, with a class name the book uses too: its styles are the page's.
    const ink = document.createElement("span");
    ink.className = "sb-paper";
    ink.style.color = "red";
    pages.querySelector("article")!.append(ink);

    // A short, slow pull from the bottom-right corner (no flick) falls back.
    // And something appended to the page as it lifts, after the book's shading.
    const added = document.createElement("div");
    added.style.color = "red";
    pointer(book, "pointerdown", width - 4, height - 4);
    for (let i = 1; i <= 6; i++) {
      await wait(50);
      if (i === 3) pages.querySelector('[data-place="front"] > .sb-paper')!.append(added);
      pointer(book, "pointermove", width - 4 - i * 6, height - 4 - i * 2);
    }
    pointer(book, "pointerup", width - 40, height - 16);
    await wait(900);
    await expect(line).toHaveTextContent("Page 4–5 of 12");
    await expect(status).toBeEmptyDOMElement();
    await expect(ink.style.color).toBe("red");
    await expect(added.getAttribute("style")).toBe("color: red;");
    ink.remove();
    added.remove();

    // Pulled across to the left page: it turns.
    pointer(book, "pointerdown", width - 4, height - 4);
    for (let i = 1; i <= 20; i++)
      pointer(book, "pointermove", width - 4 - (i * width * 0.7) / 20, height - 10);
    pointer(book, "pointerup", width * 0.3, height - 10);
    await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);

    // Focus on a page's button: a key turn moves it to the book, never to the page's body.
    const bookmark = pages.querySelectorAll<HTMLButtonElement>("article button")[1]!;
    bookmark.focus();
    key(bookmark, "ArrowRight");
    await waitFor(() => expect(document.activeElement).toBe(root));
    await waitFor(() => expect(status).toHaveTextContent("Pages 8–9 of 12"), SETTLED);
  },
};

/** A mouse moving over the book at (x, y) from its top-left corner, no button pressed. */
const hover = (book: HTMLElement, x: number, y: number) => {
  const r = book.getBoundingClientRect();
  book.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      buttons: 0,
      clientX: r.left + x,
      clientY: r.top + y,
    }),
  );
};

/** The book with its site's own motion switch, as a project would pass it. */
function MotionSwitch({ pageCount, ...props }: Args) {
  const [reduced, setReduced] = useState(props.reduceMotion ?? false);
  return (
    <>
      <DemoBook {...props} pages={demoPages(pageCount)} reduceMotion={reduced} />
      <button type="button" aria-pressed={reduced} onClick={() => setReduced(!reduced)}>
        Reduce motion
      </button>
    </>
  );
}

/** A corner lifts under the mouse and lies back down: focus on the page stays there. Reduced motion turned on meanwhile lays it down. */
export const Peek: Story = {
  args: { defaultPage: 4 },
  render: (args) => <MotionSwitch {...args} />,
  play: async (context) => {
    const { book, line, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    const { width, height } = book.getBoundingClientRect();
    const bookmark = pages.querySelector<HTMLButtonElement>("article button")!;
    bookmark.focus();

    hover(book, width - 6, height - 6);
    await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
    // The page underneath and the flap can't be seen, so they can't take the focus.
    const button = (place: string) =>
      pages.querySelector<HTMLButtonElement>(`.sb-face[data-place="${place}"] button`)!;
    for (const place of ["right", "flap"]) {
      button(place).focus();
      await expect(document.activeElement).toBe(bookmark);
    }
    // The page being lifted and the one beside it stay usable.
    for (const place of ["front", "left"]) {
      button(place).focus();
      await expect(document.activeElement).toBe(button(place));
    }
    book.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await waitFor(() => expect(book).not.toHaveAttribute("data-peek"), SETTLED);
    await expect(document.activeElement).toBe(bookmark);

    // The left corner: the focused page is the one lifted, and the page underneath is on the left.
    hover(book, 6, height - 6);
    await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
    await expect(button("front")).toBe(bookmark);
    // Tab still goes from the left page to the right one.
    await expect(
      button("front").compareDocumentPosition(button("right")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const place of ["left", "flap"]) {
      button(place).focus();
      await expect(document.activeElement).toBe(bookmark);
    }
    book.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await waitFor(() => expect(book).not.toHaveAttribute("data-peek"), SETTLED);
    await expect(document.activeElement).toBe(bookmark);

    hover(book, width - 6, height - 6);
    await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
    context.canvas.getByRole("button", { name: "Reduce motion" }).click();
    await waitFor(() => expect(book).not.toHaveAttribute("data-peek"), SETTLED);
    await expect(document.activeElement).toBe(bookmark);
  },
};

/** The tallest the box scrolls while `act` runs, read every frame. */
const tallestDuring = async (box: HTMLElement, act: () => Promise<unknown>) => {
  let tallest = box.scrollHeight;
  let reading = true;
  const read = () => {
    tallest = Math.max(tallest, box.scrollHeight);
    if (reading) requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
  await act();
  reading = false;
  return Math.max(tallest, box.scrollHeight);
};

/** In a scrolling box as tall as the book: a page peeking, held or turning by its corner never makes it scroll. */
export const InAScrollingBox: Story = {
  args: { defaultPage: 4 },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div data-testid="scroller" style={{ overflow: "auto" }}>
        <Story />
      </div>
    ),
  ],
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    const box = context.canvas.getByTestId("scroller");
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    const { width, height } = book.getBoundingClientRect();
    // Its own height, nothing to scroll: any paper box hanging below the book would show at once.
    const still = box.scrollHeight;
    await expect(still).toBe(box.clientHeight);

    // A peek at the bottom corner, then a hold: the page lifts, the box stays as it was.
    const peeked = await tallestDuring(box, async () => {
      hover(book, width - 6, height - 6);
      await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
      await wait(400);
    });
    await expect(peeked).toBe(still);
    // The flap's box starts a page width above its paper, which still lands on the page.
    const face = book.querySelector<HTMLElement>('.sb-face[data-place="flap"]')!;
    const paper = face.querySelector<HTMLElement>(".sb-paper")!;
    const pageWidth = parseFloat(getComputedStyle(face).getPropertyValue("--sb-pw"));
    await expect(paper.offsetTop).toBe(pageWidth);
    await expect(face.offsetTop + paper.offsetTop).toBe(0);

    // Pressed and let go where it was: a tap, the page turns over.
    const turned = await tallestDuring(box, async () => {
      pointer(book, "pointerdown", width - 6, height - 6);
      await wait(300);
      pointer(book, "pointerup", width - 6, height - 6);
      await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);
    });
    await expect(turned).toBe(still);

    // A key turns it from the bottom corner too.
    const keyed = await tallestDuring(box, async () => {
      root.focus();
      key(root, "ArrowRight");
      await waitFor(() => expect(status).toHaveTextContent("Pages 8–9 of 12"), SETTLED);
    });
    await expect(keyed).toBe(still);

    // And back: the left page turns, mirrored (the spine on its other side).
    const back = await tallestDuring(box, async () => {
      key(root, "ArrowLeft");
      await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);
    });
    await expect(back).toBe(still);

    // Closed on the back, the box moves half a page right: its empty half never widens the box at
    // rest. While the board swings, or the book glides to a new place, nothing is clipped (the
    // root says so), so nothing drawn is cut.
    const flags = new Set<string>();
    const watch = new MutationObserver(() => {
      for (const name of ["data-swinging", "data-gliding"]) {
        const value = root.getAttribute(name);
        if (value !== null) flags.add(`${name}=${value}`);
      }
    });
    watch.observe(root, { attributes: true });
    key(root, "End");
    await waitFor(() => expect(status).toHaveTextContent("Page 12 of 12"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Back cover"), SETTLED);
    await expect(flags).toContain("data-swinging=back");
    await expect(root).not.toHaveAttribute("data-swinging");
    await waitFor(() => expect(box.scrollWidth).toBe(box.clientWidth), SETTLED);
    // A narrower box: the book glides to its new centre, then rests clipped again.
    box.style.width = `${Math.round(box.clientWidth * 0.8)}px`;
    await waitFor(() => expect(flags).toContain("data-gliding="), SETTLED);
    await waitFor(() => expect(root).not.toHaveAttribute("data-gliding"), SETTLED);
    await expect(box.scrollWidth).toBe(box.clientWidth);
    watch.disconnect();
  },
};
