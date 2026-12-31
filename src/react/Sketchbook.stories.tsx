import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import {
  Activity,
  lazy,
  startTransition,
  Suspense,
  use,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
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

/** Presses a key on an element; true if the book left it alone. */
const key = (el: Element, name: string) =>
  el.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, composed: true }),
  );

/** A pointer event on the book, or on something in it, at (x, y) from its top-left corner. */
const pointer = (el: HTMLElement, type: string, x: number, y: number, pointerType = "mouse") => {
  const r = el.getBoundingClientRect();
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      pointerId: 1,
      pointerType,
      isPrimary: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: r.left + x,
      clientY: r.top + y,
    }),
  );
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
    // The empty half beside it isn't the book's: a click there reaches the page around.
    const { left, top, width } = book.getBoundingClientRect();
    const under = (x: number) => document.elementFromPoint(left + width * x, top + 60)!;
    await expect(book.contains(under(0.75))).toBe(true);
    await expect(book.contains(under(0.25))).toBe(false);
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
  args: { layout: "single", defaultPage: 2, maxPageWidth: 240 },
  beforeEach: watchLoad,
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 3 of 12"), SETTLED);
    await expectNoLoadMove(context.canvasElement);
    // The back board lies under the page, its edge around it, as on two pages.
    const backInside = book.querySelector<HTMLElement>(".sb-board--back .sb-side--inside")!;
    await expect(getComputedStyle(backInside).visibility).toBe("visible");
    // The open front board, out of view beside the page, isn't there for the pointer either.
    const page = book.getBoundingClientRect();
    const under = (x: number) => document.elementFromPoint(x, page.top + 60)!;
    await expect(book.contains(under(page.left + 30))).toBe(true);
    await expect(under(page.left - 30)).toBe(root);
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

    // A swinging board's shadow falls on the page it hangs over, and nowhere else.
    const swing = async (name: string, board: string, over: string, none: string) => {
      key(root, name);
      await waitFor(() => expect(book).toHaveAttribute("data-swinging", board), SETTLED);
      const shadow = book.querySelector(`.sb-cast--${over}`)!.getBoundingClientRect();
      const paper = book.querySelector(`.sb-face[data-side="${over}"] .sb-paper`)!;
      await expect(shadow.width).toBeGreaterThan(0);
      await expect(Math.abs(shadow.left - paper.getBoundingClientRect().left)).toBeLessThan(1);
      const other = book.querySelector(`.sb-cast--${none}`)!;
      await expect(getComputedStyle(other).display).toBe("none");
    };
    await swing("ArrowLeft", "front", "right", "left");
    await waitFor(() => expect(status).toHaveTextContent("Front cover"), SETTLED);

    // Beside the back board's inside, the last page shows: a press on it goes back to it.
    key(root, "End");
    await waitFor(() => expect(status).toHaveTextContent("Inside back cover"), SETTLED);
    const last = under(page.left - 30) as HTMLElement;
    await expect(book.contains(last)).toBe(true);
    const box = last.getBoundingClientRect();
    pointer(last, "pointerdown", page.left - 30 - box.left, 60);
    pointer(last, "pointerup", page.left - 30 - box.left, 60);
    await waitFor(() => expect(status).toHaveTextContent("Page 12 of 12"), SETTLED);

    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Inside back cover"), SETTLED);
    await swing("ArrowRight", "back", "left", "right");
    await waitFor(() => expect(status).toHaveTextContent("Back cover"), SETTLED);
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

    // Pulled straight up, it's a pull too, not a press: it falls back.
    pointer(book, "pointerdown", width - 20, height - 20);
    for (let i = 1; i <= 6; i++) {
      await wait(30);
      pointer(book, "pointermove", width - 20, height - 20 - i * 20);
    }
    pointer(book, "pointerup", width - 20, height - 140);
    await wait(900);
    await expect(line).toHaveTextContent("Page 4–5 of 12");

    // A quick move, then a pause before letting go short of the spine: not a flick, it falls back.
    // Nor when the hand twitches as it lets go.
    for (const twitch of [0, 1]) {
      pointer(book, "pointerdown", width - 4, height - 4);
      for (let i = 1; i <= 4; i++) {
        await wait(16);
        pointer(book, "pointermove", width - 4 - (i * width * 0.25) / 4, height - 10);
      }
      await wait(300);
      const x = width * 0.75 - 4 - twitch;
      if (twitch) pointer(book, "pointermove", x, height - 10);
      pointer(book, "pointerup", x, height - 10);
      await wait(900);
      await expect(line).toHaveTextContent("Page 4–5 of 12");
    }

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
    // The pointer is still on the book where the corner lifted, so it stays up.
    await wait(400);
    const { left, top } = book.getBoundingClientRect();
    const under = document.elementFromPoint(left + width - 6, top + height - 6);
    await expect(book.contains(under)).toBe(true);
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

/** Scaled down by the project (a preview): presses and pulls land where the pointer is. */
export const Scaled: Story = {
  args: { defaultPage: 4 },
  decorators: [
    (Story) => (
      <div style={{ transform: "scale(0.5)", transformOrigin: "0 0" }}>
        <Story />
      </div>
    ),
  ],
  play: async (context) => {
    const { book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    const { width, height } = book.getBoundingClientRect();
    // A press on the right page.
    pointer(book, "pointerdown", width * 0.95, height * 0.5);
    pointer(book, "pointerup", width * 0.95, height * 0.5);
    await waitFor(() => expect(status).toHaveTextContent("Pages 6–7 of 12"), SETTLED);
    // The left page's corner pulled across.
    pointer(book, "pointerdown", 4, height - 4);
    for (let i = 1; i <= 20; i++)
      pointer(book, "pointermove", 4 + (i * width * 0.7) / 20, height - 6);
    pointer(book, "pointerup", 4 + width * 0.7, height - 6);
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 12"), SETTLED);
  },
};

/** Four plain pictures, each the size of its page. */
const photos = ["teal", "gold", "coral", "plum"].map((colour, i) => (
  <img
    key={colour}
    alt={`Photo ${i + 1}`}
    src={`data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="6"><rect width="4" height="6" fill="${colour}"/></svg>`}
    style={{ width: "100%", height: "100%", objectFit: "cover" }}
  />
));

/** Pages that are pictures: pulled as any page, the browser doesn't drag the picture away instead. */
export const Photos: Story = {
  args: { pageCount: 4, defaultPage: 2 },
  render: ({ pageCount, ...props }) => <DemoBook {...props} pages={photos.slice(0, pageCount)} />,
  play: async (context) => {
    const { book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 2–3 of 4"), SETTLED);
    const photo = context.canvas.getByAltText("Photo 3");
    const { width, height } = photo.getBoundingClientRect();
    /** What the browser asks before it drags a picture; true if it may. */
    const mayDrag = () =>
      photo.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true }));
    // No press on the book: not its business.
    await expect(mayDrag()).toBe(true);
    pointer(photo, "pointerdown", width - 4, height - 4);
    await expect(mayDrag()).toBe(false);
    for (let i = 1; i <= 20; i++)
      pointer(book, "pointermove", width * 2 - 4 - (i * width * 1.4) / 20, height - 10);
    pointer(book, "pointerup", width * 0.6, height - 10);
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 4"), SETTLED);
  },
};

/** Two pages with a long text to scroll, in a border. */
const longTexts = ["left", "right"].map((name) => (
  <div
    key={name}
    data-testid={name}
    style={{
      boxSizing: "border-box",
      height: "100%",
      overflowY: "auto",
      border: "12px solid transparent",
    }}
  >
    <p style={{ height: 3000, margin: 24, color: "#2a2622" }}>
      A long text, with <a href="#note">a note</a>.
    </p>
  </div>
));

/** Pages that scroll: a press on a scrollbar scrolls, and never turns the page; a press on the text does. */
export const Scrolling: Story = {
  args: { pageCount: 4, defaultPage: 2 },
  render: ({ pageCount, ...props }) => {
    const pages = demoPages(pageCount);
    return <DemoBook {...props} pages={[pages[0], ...longTexts, ...pages.slice(3)]} />;
  },
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 2–3 of 4"), SETTLED);
    const left = context.canvas.getByTestId("left");
    const right = context.canvas.getByTestId("right");
    const { width } = right.getBoundingClientRect();

    // On a scrollbar at the page's outer edge: one that takes room, 15 px wide, then one that lies on
    // the text and takes none; on the right, then on the left. The tests' browser draws none: the box
    // is made to say so.
    for (const bar of [15, 0])
      for (const box of [right, left]) {
        const onLeft = box === left;
        // Measured each time: the page may still change size as the story starts.
        const from = (edge: number) => (onLeft ? edge : box.offsetWidth - edge);
        box.style.direction = onLeft ? "rtl" : "";
        Object.defineProperties(box, {
          clientLeft: { configurable: true, value: 12 + (onLeft ? bar : 0) },
          clientWidth: { configurable: true, get: () => box.offsetWidth - 24 - bar },
        });
        // Its corner doesn't lift under the mouse: it would cover the bar.
        hover(box, from(20), 20);
        await wait(100);
        await expect(book).not.toHaveAttribute("data-peek");
        if (!bar) {
          // The text is what the mouse finds under this one: the corner stays down there too.
          const text = box.querySelector("p")!;
          for (const sideways of [false, true]) {
            // The same for a text that scrolls sideways by itself.
            Object.assign(
              text.style,
              sideways && { overflowX: "auto", whiteSpace: "nowrap", width: "90px" },
            );
            const [a, b] = [box.getBoundingClientRect(), text.getBoundingClientRect()];
            const x = a.left - b.left + from(20);
            const y = a.top - b.top + 20;
            hover(text, x, y);
            await wait(100);
            await expect(book).not.toHaveAttribute("data-peek");
            pointer(text, "pointerdown", x, y);
            pointer(text, "pointermove", x + (onLeft ? 60 : -60), y + 10);
            await expect(book).not.toHaveAttribute("data-dragging");
            pointer(text, "pointerup", x, y);
          }
          text.style.overflowX = text.style.whiteSpace = text.style.width = "";
        }
        pointer(box, "pointerdown", from(20), 20);
        await expect(book).not.toHaveAttribute("data-dragging");
        pointer(box, "pointermove", from(20), 120);
        pointer(box, "pointerup", from(20), 120);
        await wait(100);
        await expect(book).not.toHaveAttribute("data-turning");
        // Nor does a corner lifted from beside the bar keep it covered: what's under the pointer
        // there is the book, no more the box.
        hover(box, from(6), 20);
        await waitFor(() => expect(book).toHaveAttribute("data-peek"), SETTLED);
        const x = box.getBoundingClientRect().left - book.getBoundingClientRect().left + from(20);
        for (const again of [false, true]) {
          // Again: back beside the bar as the corner lies down, before the box shows there.
          if (again) hover(book, x - from(20) + from(6), 20);
          pointer(book, "pointerdown", x, 20);
          await expect(book).not.toHaveAttribute("data-dragging");
          pointer(book, "pointerup", x, 20);
          hover(book, x, 20);
        }
        await waitFor(() => expect(book).not.toHaveAttribute("data-turning"), SETTLED);
        await wait(50); // the book is free a moment later
        // Just beside it, the page is the book's. Let go elsewhere with no move told: not a press.
        pointer(box, "pointerdown", from(32), 40);
        await expect(book).toHaveAttribute("data-dragging");
        await waitFor(() => expect(book).toHaveAttribute("data-turning"), SETTLED);
        pointer(box, "pointerup", from(32), 100);
        await waitFor(() => expect(book).not.toHaveAttribute("data-turning"), SETTLED);
      }
    await wait(900);
    await expect(line).toHaveTextContent("Page 2–3 of 4");
    await expect(status).toBeEmptyDOMElement();
    // A finger has no such bar to hold: a tap there turns the page.
    pointer(right, "pointerdown", width - 20, 40, "touch");
    pointer(right, "pointerup", width - 20, 40, "touch");
    for (const box of [right, left]) {
      Reflect.deleteProperty(box, "clientLeft");
      Reflect.deleteProperty(box, "clientWidth");
      box.style.direction = "";
    }
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 4"), SETTLED);
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Pages 2–3 of 4"), SETTLED);

    // On the box's border: the book's. Then back, and on the text itself.
    const again = context.canvas.getByTestId("right");
    pointer(again, "pointerdown", width - 6, 40);
    pointer(again, "pointerup", width - 6, 40);
    await waitFor(() => expect(status).toHaveTextContent("Page 4 of 4"), SETTLED);
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Pages 2–3 of 4"), SETTLED);
    const text = context.canvas.getByTestId("left").querySelector("p")!;
    pointer(text, "pointerdown", 4, 100);
    pointer(text, "pointerup", 4, 100);
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 4"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Pages 2–3 of 4"), SETTLED);
  },
};

/**
 * A book whose project changes its pages and layout, with a field of its own beside it. A button's
 * `click()` leaves the focus where it is, as a change from the network would.
 */
function ChangingBook({ pageCount, layout: _, ...props }: Args) {
  const [count, setCount] = useState(pageCount);
  const [single, setSingle] = useState(true);
  const [loading, setLoading] = useState(false);
  const [endless, setEndless] = useState(false);
  const pages = demoPages(count);
  if (count === 4) {
    // The last page loads the others: its button is out of use meanwhile.
    const load = () => {
      setLoading(true);
      setTimeout(() => {
        setCount(12);
        setLoading(false);
      }, 200);
    };
    pages[3] = (
      <button key="load" type="button" disabled={loading} onClick={load}>
        Load the rest
      </button>
    );
  }
  return (
    <>
      <DemoBook
        {...props}
        layout={single ? "single" : "spread"}
        pages={pages}
        // Endless: more pages, as soon as the last one shows.
        onChange={(s) => endless && s.pages.includes(count - 1) && setCount(count + 4)}
      />
      <input aria-label="Notes" />
      {[0, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => setCount(n)}>
          {n} pages
        </button>
      ))}
      <button type="button" onClick={() => setSingle(!single)}>
        Other layout
      </button>
      <button type="button" aria-pressed={endless} onClick={() => setEndless(!endless)}>
        Endless
      </button>
    </>
  );
}

/** The project takes pages away, adds some, or changes the layout: the book keeps the place (its last page, if the one shown is gone). The focus stays in a field outside, and never goes to nothing when its page is gone: the book has it. */
export const PagesChange: Story = {
  args: { defaultPage: 8 },
  render: (args) => <ChangingBook {...args} />,
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    const button = (name: string) => context.canvas.getByRole("button", { name });
    const shows = (text: string) =>
      waitFor(() => expect(line).toHaveTextContent(new RegExp(`^${text}$`)), SETTLED);
    const focused = () => document.activeElement;
    await shows("Page 9 of 12");

    // From the book to nothing, then to a field of the project's: the focus stays there.
    const field = context.canvas.getByRole("textbox", { name: "Notes" });
    root.focus();
    root.blur();
    field.focus();
    button("5 pages").click();
    await shows("Page 5 of 5");
    await expect(focused()).toBe(field);

    // On the page taken away: the book has it.
    button("Bookmark").focus();
    button("4 pages").click();
    await shows("Page 4 of 4");
    await expect(focused()).toBe(root);

    // On a button that goes out of use while the pages it asked for load: the book again.
    button("Load the rest").focus();
    button("Load the rest").click();
    await shows("Page 4 of 12");
    await expect(focused()).toBe(root);

    // No page left, then some: from page 1.
    button("0 pages").click();
    await shows("Inside back cover");
    button("5 pages").click();
    await shows("Page 1 of 5");

    // From one page to two and back, page 1 stays: so does the focus on it.
    const layout = async (name: string) => {
      button("Other layout").click();
      await waitFor(() => expect(root).toHaveAttribute("data-layout", name), SETTLED);
      await frame();
      await frame();
    };
    const bookmark = button("Bookmark");
    bookmark.focus();
    await layout("spread");
    await expect(focused()).toBe(bookmark);
    await layout("single");
    await expect(focused()).toBe(bookmark);

    // Two pages, an odd count: the last page too, not the back cover's inside.
    await layout("spread");
    key(root, "ArrowRight");
    await shows("Page 2–3 of 5");
    key(root, "ArrowRight");
    await shows("Page 4–5 of 5");
    button("3 pages").click();
    await shows("Page 2–3 of 3");

    // In the middle of a turn: it is dropped, and no page is left behind.
    key(root, "ArrowLeft");
    await waitFor(() => expect(book).toHaveAttribute("data-turning"), SETTLED);
    button("5 pages").click();
    await waitFor(() => expect(book).not.toHaveAttribute("data-turning"), SETTLED);
    await shows("Page 2–3 of 5");
    await expect(faces(pages)).toEqual(["Page 2", "Page 3"]);

    // Pages added as the last one shows: the live line still says the move, for it to be read out.
    button("Endless").click();
    key(root, "ArrowRight");
    await shows("Page 4–5 of 9");
    await expect(status).toHaveTextContent("Pages 4–5 of 5");
    // One of the two taken away, or the back cover's inside now a page: it no longer says them.
    button("Endless").click();
    button("4 pages").click();
    await shows("Page 4 of 4");
    await expect(status).toBeEmptyDOMElement();
    await layout("single");
    key(root, "End");
    await waitFor(() => expect(status).toHaveTextContent("Inside back cover"), SETTLED);
    button("5 pages").click();
    await shows("Page 5 of 5");
    await expect(status).toBeEmptyDOMElement();
    // Nor the cover, once a move that opened the book is cut short.
    button("3 pages").click();
    await shows("Page 3 of 3");
    key(root, "Home");
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Front cover"), SETTLED);
    key(root, "End");
    await waitFor(() => expect(root).toHaveAttribute("data-fading"), SETTLED);
    button("4 pages").click();
    await shows("Inside front cover");
    await expect(status).toBeEmptyDOMElement();
  },
};

/** Waits for `until`, when there is one. */
function Gate({ until }: { readonly until: Promise<void> | null }) {
  if (until) use(until);
  return null;
}

/** A book whose project takes pages away in a transition, which waits for something else. */
function ChangingLater({ pageCount, ...props }: Args) {
  const [count, setCount] = useState(pageCount);
  const [until, setUntil] = useState<Promise<void> | null>(null);
  const release = useRef(() => {});
  const change = (to: number) =>
    startTransition(() => {
      setCount(to);
      setUntil(new Promise((resolve) => (release.current = resolve)));
    });
  return (
    <>
      <DemoBook {...props} pages={demoPages(count)} />
      <Suspense>
        <Gate until={until} />
      </Suspense>
      <button type="button" onClick={() => change(5)}>
        5 pages, later
      </button>
      <button type="button" onClick={() => release.current()}>
        Now
      </button>
    </>
  );
}

/** Pages taken away in a transition that takes its time: until it ends, the book still turns the pages on screen. */
export const PagesChangeLater: Story = {
  args: { defaultPage: 7, layout: "single" },
  render: (args) => <ChangingLater {...args} />,
  play: async (context) => {
    const { root, book, line, pages } = parts(context);
    const button = (name: string) => context.canvas.getByRole("button", { name });
    const shows = (text: string) =>
      waitFor(() => expect(line).toHaveTextContent(new RegExp(`^${text}$`)), SETTLED);
    await shows("Page 8 of 12");
    button("5 pages, later").click();
    await wait(200);
    // Two turns, begun and landed meanwhile.
    for (const text of ["Page 9 of 12", "Page 10 of 12"]) {
      key(root, "ArrowRight");
      await waitFor(() => expect(book).toHaveAttribute("data-turning"), SETTLED);
      await shows(text);
    }
    button("Now").click();
    await shows("Page 5 of 5");
    await expect(faces(pages)).toEqual(["Page 5"]);
    key(root, "ArrowLeft");
    await shows("Page 4 of 5");
  },
};

/** A web component with a field, a line of text and a box that scrolls: React only sees its host. */
const webField = (host: HTMLDivElement | null) => {
  if (host && !host.shadowRoot) {
    host.attachShadow({ mode: "open" }).innerHTML =
      '<input aria-label="In a web component"><p>A line of text.</p>' +
      '<div style="height: 60px; overflow-y: auto"><p style="height: 200px">With <a href="#more">more</a>.</p></div>';
  }
};

/** Two pages with keys and presses of their own: a player, a wide box, a web component and a dialog, then a long text. */
const busyPages: ReactNode[] = [
  <div key="keys" style={{ padding: 24, color: "#2a2622" }}>
    <audio controls aria-label="Player" style={{ width: "100%" }} />
    <div style={{ overflowX: "auto" }}>
      <p style={{ width: 2000 }}>
        A wide box, with <a href="#wide">a link</a>.
      </p>
    </div>
    <div ref={webField} data-testid="field" />
    {createPortal(
      <div role="dialog" aria-label="A page's dialog">
        <button type="button">In the dialog</button>
      </div>,
      document.body,
    )}
  </div>,
  <div key="text" style={{ height: "100%", overflowY: "auto" }}>
    <p style={{ height: 3000, margin: 24, color: "#2a2622" }}>
      A long text, with <a href="#note">a note</a>.
    </p>
  </div>,
];

/** Pages with keys and presses of their own: a player, a box that scrolls, a web component's field and a dialog opened elsewhere keep theirs. The book, itself in a toolbar, takes the rest. */
export const BusyPages: Story = {
  args: { pageCount: 5, defaultPage: 2 },
  render: ({ pageCount, ...props }) => (
    <div role="toolbar" aria-label="Around the book">
      <DemoBook
        {...props}
        pages={[demoPages(1)[0], ...busyPages, ...demoPages(pageCount).slice(3)]}
      />
    </div>
  ),
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    const { canvas } = context;
    await waitFor(() => expect(line).toHaveTextContent("Page 2–3 of 5"), SETTLED);
    const note = canvas.getByRole("link", { name: "a note" });
    const theirs: [Element, string][] = [
      [root.querySelector("audio")!, "ArrowRight"],
      [canvas.getByRole("link", { name: "a link" }), "ArrowRight"],
      [canvas.getByTestId("field").shadowRoot!.querySelector("input")!, "ArrowRight"],
      [document.querySelector('[aria-label="A page\'s dialog"] button')!, "ArrowRight"],
      [note, "End"],
    ];
    for (const [el, name] of theirs) await expect(key(el, name)).toBe(true);
    await wait(200);
    await expect(status).toBeEmptyDOMElement();

    // The long text doesn't scroll sideways: → is the book's.
    await expect(key(note, "ArrowRight")).toBe(false);
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 5"), SETTLED);
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Pages 2–3 of 5"), SETTLED);

    // In the web component, a press on the field or on a scrollbar is theirs; on the text, the book's.
    const inside = canvas.getByTestId("field").shadowRoot!;
    const press = (el: HTMLElement, x: number) => {
      pointer(el, "pointerdown", x, 8);
      pointer(el, "pointerup", x, 8);
    };
    const scroller = inside.querySelector("div")!;
    for (const [el, x] of [
      [inside.querySelector("input")!, 8],
      [scroller, scroller.offsetWidth - 8],
    ] as const) {
      press(el, x);
      await wait(200);
      await expect(book).not.toHaveAttribute("data-turning");
      await expect(status).toHaveTextContent("Pages 2–3 of 5");
    }
    press(inside.querySelector("p")!, 8);
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 5"), SETTLED);
  },
};

/** Its children in a shadow root, with the page's styles. */
function InShadow({ children }: { readonly children: ReactNode }) {
  const [shadow, setShadow] = useState<ShadowRoot | null>(null);
  const attach = (host: HTMLDivElement | null) => {
    if (!host || shadow) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const styles = document.querySelectorAll('style, link[rel="stylesheet"]');
    root.replaceChildren(...[...styles].map((style) => style.cloneNode(true)));
    setShadow(root);
  };
  return (
    <div ref={attach} data-testid="host">
      {shadow && createPortal(children, shadow)}
    </div>
  );
}

/** In a shadow root (a web component): the focus goes from a page that turns, or is taken away, to the book, never to nothing. */
export const InAShadowRoot: Story = {
  args: { defaultPage: 8 },
  render: (args) => (
    <InShadow>
      <ChangingBook {...args} />
    </InShadow>
  ),
  play: async (context) => {
    const shadow = context.canvas.getByTestId("host").shadowRoot!;
    const root = await waitFor(() => {
      const el = shadow.querySelector<HTMLElement>(".sb[data-ready]");
      if (!el) throw new Error("not laid out yet");
      return el;
    }, SETTLED);
    const status = root.querySelector(".sb-status")!;
    const bookmark = () => root.querySelector<HTMLButtonElement>("article button")!;
    bookmark().focus();
    await expect(shadow.activeElement).toBe(bookmark());
    key(bookmark(), "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Page 10 of 12"), SETTLED);
    await expect(shadow.activeElement).toBe(root);

    bookmark().focus();
    [...shadow.querySelectorAll("button")].find((b) => b.textContent === "5 pages")!.click();
    await waitFor(
      () => expect(shadow.querySelector("[data-testid=line]")).toHaveTextContent("Page 5 of 5"),
      SETTLED,
    );
    await expect(shadow.activeElement).toBe(root);
  },
};

/** The faces of paper mounted, and what each shows. */
const faces = (pages: HTMLElement) =>
  [...pages.querySelectorAll(":scope > .sb-face")].map(
    (face) => face.querySelector("article")?.getAttribute("aria-label") ?? "blank",
  );

/** A book whose pages load once mounted, with one loading line around all of it. */
function LatePages({ pageCount, ...props }: Args) {
  const [pages] = useState(() =>
    demoPages(pageCount).map((page, i) => {
      const Late = lazy(async () => {
        await wait(200);
        return { default: () => page };
      });
      return <Late key={i} />;
    }),
  );
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <DemoBook {...props} pages={pages} />
    </Suspense>
  );
}

/** Pages that load late, under a `<Suspense>` around the book: a move waits for its page, then plays, and the book is there again. */
export const Loading: Story = {
  args: { defaultPage: 2 },
  render: (args) => <LatePages {...args} />,
  play: async (context) => {
    await waitFor(
      () => expect(context.canvas.getByTestId("line")).toHaveTextContent("Page 2–3 of 12"),
      SETTLED,
    );
    const { root, status, pages } = parts(context);
    root.focus();
    // A page turn, then a far move (a fade, then a turn).
    for (const [name, landed] of [
      ["ArrowRight", "Pages 4–5 of 12"],
      ["End", "Page 12 of 12"],
    ] as const) {
      key(root, name);
      await waitFor(() => expect(status).toHaveTextContent(landed), SETTLED);
      await waitFor(() => expect(getComputedStyle(root).opacity).toBe("1"), SETTLED);
      await expect(pages).not.toHaveAttribute("inert");
      // The fallback hid the book, and its focus with it: it's back.
      await expect(document.activeElement).toBe(root);
    }
  },
};

/** A book a project puts away in an `<Activity>`, as a tab would. */
function InATab({ pageCount, ...props }: Args) {
  const [away, setAway] = useState(false);
  const [more, setMore] = useState(0);
  return (
    <>
      <Activity mode={away ? "hidden" : "visible"}>
        <DemoBook {...props} pages={demoPages(pageCount + more)} />
      </Activity>
      <button type="button" aria-pressed={away} onClick={() => setAway(!away)}>
        Put away
      </button>
      <button type="button" onClick={() => setMore(more + 4)}>
        Add pages
      </button>
    </>
  );
}

/** Put away by an `<Activity>` in the middle of a move, then brought back: the move is dropped, and the book lies at rest, ready for the next one. */
export const PutAway: Story = {
  args: { defaultPage: 2 },
  render: (args) => <InATab {...args} />,
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    const toggle = context.canvas.getByRole("button", { name: "Put away" });
    await waitFor(() => expect(line).toHaveTextContent("Page 2–3 of 12"), SETTLED);
    // In a page's turn, then in a far move's fade.
    for (const [name, during] of [
      ["ArrowRight", "data-turning"],
      ["End", "data-fading"],
    ] as const) {
      key(root, name);
      await waitFor(() => expect(book).toHaveAttribute(during), SETTLED);
      toggle.click();
      await waitFor(() => expect(root).not.toBeVisible(), SETTLED);
      await wait(50);
      toggle.click();
      await waitFor(() => expect(root).toBeVisible(), SETTLED);
      await waitFor(() => expect(getComputedStyle(root).opacity).toBe("1"), SETTLED);
      await expect(book).not.toHaveAttribute(during);
      await expect(pages).not.toHaveAttribute("inert");
      await expect(faces(pages)).toEqual(["Page 2", "Page 3"]);
    }
    // Pulled by its corner meanwhile: let go too.
    const { width, height } = book.getBoundingClientRect();
    pointer(book, "pointerdown", width - 4, height - 4);
    pointer(book, "pointermove", width - 60, height - 20);
    await waitFor(() => expect(book).toHaveAttribute("data-dragging"), SETTLED);
    toggle.click();
    await waitFor(() => expect(root).not.toBeVisible(), SETTLED);
    toggle.click();
    await waitFor(() => expect(root).toBeVisible(), SETTLED);
    await expect(book).not.toHaveAttribute("data-dragging");
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 12"), SETTLED);

    // In the turn that ends a far move: the project hears of the place the book reached.
    key(root, "End");
    await waitFor(() => expect(book).toHaveAttribute("data-turning"), SETTLED);
    toggle.click();
    await waitFor(() => expect(root).not.toBeVisible(), SETTLED);
    await expect(line).toHaveTextContent("Page 4–5 of 12");
    toggle.click();
    await waitFor(() => expect(line).toHaveTextContent("Page 10–11 of 12"), SETTLED);
    // Not a move to read out: the live line no longer keeps the place before.
    await expect(status).toBeEmptyDOMElement();
    await expect(faces(pages)).toEqual(["Page 10", "Page 11"]);

    // Closed on its back, and given more pages meanwhile: closed still, on the new last one.
    for (let i = 0; i < 2; i++) key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Back cover"), SETTLED);
    toggle.click();
    await waitFor(() => expect(root).not.toBeVisible(), SETTLED);
    context.canvas.getByRole("button", { name: "Add pages" }).click();
    await wait(50);
    toggle.click();
    await waitFor(() => expect(root).toBeVisible(), SETTLED);
    await expect(line).toHaveTextContent("Closed on the back");
    key(root, "ArrowLeft");
    await waitFor(() => expect(status).toHaveTextContent("Page 16 of 16"), SETTLED);
  },
};

/** In a box that changes width, fitted to its height: from one page to two in the middle of a turn, no page is left behind; a box narrowed for a moment is measured again; a board swinging meanwhile stops. */
export const Resized: Story = {
  args: { pageCount: 5, defaultPage: 4, layout: "auto", fit: "contain" },
  render: ({ pageCount, ...props }) => (
    <DemoBook
      {...props}
      singleBelow={300}
      style={{ height: 260, minWidth: 0 }}
      pages={demoPages(pageCount)}
    />
  ),
  decorators: [
    (Story) => (
      <div data-testid="box" style={{ width: 250 }}>
        <Story />
      </div>
    ),
  ],
  play: async (context) => {
    const { root, book, line, pages } = parts(context);
    const box = context.canvas.getByTestId("box");
    await waitFor(() => expect(line).toHaveTextContent("Page 5 of 5"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(book).toHaveAttribute("data-turning"), SETTLED);
    await wait(100);
    box.style.width = "360px";
    await waitFor(() => expect(root).toHaveAttribute("data-layout", "spread"), SETTLED);
    key(root, "Home");
    await waitFor(() => expect(line).toHaveTextContent("Page 1 of 5"), SETTLED);
    await expect(faces(pages)).toEqual(["Page 1"]);

    box.style.width = "340px";
    await frame();
    await frame();
    box.style.width = "250px";
    await waitFor(() => expect(root).toHaveAttribute("data-layout", "single"), SETTLED);
    box.style.width = "340px";
    await wait(400);
    await expect(root).toHaveAttribute("data-layout", "spread");

    // One page has more positions than two: a board swinging from the last one doesn't break it.
    box.style.width = "250px";
    await waitFor(() => expect(root).toHaveAttribute("data-layout", "single"), SETTLED);
    key(root, "End");
    await waitFor(() => expect(line).toHaveTextContent("Inside back cover"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(line).toHaveTextContent("Closed on the back"), SETTLED);
    key(root, "ArrowLeft");
    await waitFor(() => expect(book).toHaveAttribute("data-swinging"), SETTLED);
    box.style.width = "340px";
    await waitFor(() => expect(root).toHaveAttribute("data-layout", "spread"), SETTLED);
    await expect(root).toBeVisible();
  },
};

/** Takes `ResizeObserver` away, or gives it back, as it mounts. */
function Observer({ value }: { readonly value: typeof ResizeObserver | undefined }) {
  useLayoutEffect(() => {
    Object.assign(window, { ResizeObserver: value });
  }, [value]);
  return null;
}

/** Without `matchMedia` or `ResizeObserver`, as in a project's tests (jsdom). */
export const BareWindow: Story = {
  args: { defaultPage: 2 },
  beforeEach: () => {
    const { matchMedia } = window;
    Object.assign(window, { matchMedia: undefined });
    return () => void Object.assign(window, { matchMedia });
  },
  // Only while the book mounts: Storybook needs its own.
  render: ({ pageCount, ...props }) => (
    <>
      <Observer value={undefined} />
      <DemoBook {...props} pages={demoPages(pageCount)} />
      <Observer value={window.ResizeObserver} />
    </>
  ),
  play: async (context) => {
    const { root, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 2–3 of 12"), SETTLED);
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 12"), SETTLED);
  },
};
