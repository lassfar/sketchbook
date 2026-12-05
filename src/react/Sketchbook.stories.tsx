import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import type { SketchbookProps } from "./types";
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

const key = (root: HTMLElement, name: string) =>
  root.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

/** A pointer event on the book at (x, y) from its top-left corner. */
const pointer = (book: HTMLElement, type: string, x: number, y: number, pointerType = "mouse") => {
  const r = book.getBoundingClientRect();
  book.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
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
  play: async (context) => {
    const { root, book, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Closed on the front"), SETTLED);
    await expect(status).toBeEmptyDOMElement();
    await expect(pages).toHaveAttribute("inert");
    // Never taller than the viewport: the book with its margins (boards and focus ring).
    const { marginTop, marginBottom } = getComputedStyle(book);
    await expect(
      book.offsetHeight + parseFloat(marginTop) + parseFloat(marginBottom),
    ).toBeLessThanOrEqual(document.documentElement.clientHeight);
    root.focus();
    key(root, "ArrowRight");
    await waitFor(() => expect(status).toHaveTextContent("Page 1 of 12"), SETTLED);
    await expect(pages).not.toHaveAttribute("inert");
  },
};

/** Open on a spread: only its two pages are mounted. Home and End reach the first and last spreads. */
export const Open: Story = {
  args: { defaultPage: 4 },
  play: async (context) => {
    const { root, line, status, pages } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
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
  args: { defaultPage: 4 },
  play: async (context) => {
    const { line, status } = parts(context);
    const next = context.canvas.getByRole("button", { name: "Next" });
    await waitFor(() => expect(line).toHaveTextContent("Page 4–5 of 12"), SETTLED);
    next.click();
    next.click();
    next.click();
    await waitFor(() => expect(status).toHaveTextContent("Pages 8–9 of 12"), SETTLED);
    await wait(1500);
    await expect(status).toHaveTextContent("Pages 8–9 of 12");
  },
};

/** One page at a time, as on a phone: a page turns over toward the spine, the previous one comes back. Swipe up or down to turn with the finger. */
export const Single: Story = {
  args: { layout: "single", defaultPage: 2 },
  play: async (context) => {
    const { root, book, line, status } = parts(context);
    await waitFor(() => expect(line).toHaveTextContent("Page 3 of 12"), SETTLED);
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

    // A short, slow pull from the bottom-right corner (no flick) falls back.
    pointer(book, "pointerdown", width - 4, height - 4);
    for (let i = 1; i <= 6; i++) {
      await wait(50);
      pointer(book, "pointermove", width - 4 - i * 6, height - 4 - i * 2);
    }
    pointer(book, "pointerup", width - 40, height - 16);
    await wait(900);
    await expect(line).toHaveTextContent("Page 4–5 of 12");
    await expect(status).toBeEmptyDOMElement();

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
