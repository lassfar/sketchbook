import { Sketchbook } from "../src/react";
import { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import {
  mount,
  type DemoOptions,
} from "../node_modules/.cache/sketchbook-stories/angular/stories/demo.js";

function Preview({ layout, start, reduced, editable, count, dynamic, dir }: DemoOptions) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const slot = document.createElement("div");
    ref.current!.append(slot);
    const mounted = mount(slot, { layout, start, reduced, editable, count, dynamic, dir });
    return () => {
      slot.remove();
      void mounted.then((destroy) => destroy?.());
    };
  }, [layout, start, reduced, editable, count, dynamic, dir]);
  return <div ref={ref} />;
}
const meta = {
  title: "Angular/Sketchbook",
  component: Preview,
  args: {
    layout: "spread",
    start: 0,
    reduced: false,
    editable: false,
    count: 6,
    dynamic: false,
    dir: "ltr",
  },
  argTypes: {
    layout: { control: "radio", options: ["auto", "spread", "single"] },
    dir: { control: "radio", options: ["ltr", "rtl"] },
    count: { control: { type: "range", min: 1, max: 12 } },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector(".sb[data-ready]")).toBeTruthy());
  },
} satisfies Meta<DemoOptions>;
export default meta;
type Story = StoryObj<DemoOptions>;
export const Cover: Story = { args: { start: "front" } };
export const Open: Story = {};
export const Single: Story = { args: { layout: "single" } };
export const Responsive: Story = { args: { layout: "auto" } };
export const ReducedMotion: Story = {
  args: { reduced: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Next" }));
    await canvas.findByRole("heading", { name: "Day 2" }, { timeout: 3000 });
  },
};
export const EditablePages: Story = {
  args: { editable: true },
  play: async ({ canvas, userEvent }) => {
    const field = await canvas.findByRole("textbox", { name: "Notes for day 1" });
    await userEvent.type(field, "Arrived by train");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(field).toHaveFocus();
    await expect(field).toHaveValue("Arrived by train");
  },
};
export const DynamicPages: Story = {
  args: { dynamic: true, count: 1 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Add page" }));
    await canvas.findByText("2 pages");
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await canvas.findByRole("heading", { name: "Day 2" }, { timeout: 3000 });
    await userEvent.click(canvas.getByRole("button", { name: "Remove page" }));
    await canvas.findByText("1 page");
    await waitFor(() => expect(canvas.queryByRole("heading", { name: "Day 2" })).toBeNull());
  },
};
/** Pages removed while the book is closed on its back: it stays closed, and the state follows. */
export const RemovedPages: Story = {
  args: { dynamic: true, count: 4 },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const book = await canvas.findByRole("group", { name: "Travel notes" });
    book.focus();
    await userEvent.keyboard("{End}");
    await canvas.findByText("Page 4 of 4", {}, { timeout: 4000 });
    await userEvent.keyboard("{ArrowRight}");
    await canvas.findByText("Back cover", {}, { timeout: 4000 });
    const remove = canvas.getByRole("button", { name: "Remove page" });
    for (const left of ["3 pages", "2 pages", "1 page"]) {
      await userEvent.click(remove);
      await canvas.findByText(left);
    }
    await expect(canvasElement.querySelector(".sb-book")).toHaveAttribute("data-back", "closed");
  },
};
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    const book = await canvas.findByRole("group", { name: "Travel notes" });
    book.focus();
    await userEvent.keyboard("{ArrowRight}");
    await canvas.findByRole("heading", { name: "Day 2" }, { timeout: 3000 });
  },
};

/** Right to left: page 1 on the left, upright content, and ← or the left page going forward. */
export const RightToLeft: Story = {
  args: { dir: "rtl", start: 1 },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const settled = { timeout: 4000 };
    const book = await canvas.findByRole("group", { name: "Travel notes" });
    await waitFor(() => expect(book).toHaveAttribute("data-ready"));
    const [first, second] = await Promise.all(
      ["Day 2", "Day 3"].map((name) => canvas.findByRole("heading", { name })),
    );
    const left = (el: Element) => el.closest(".sb-paper")!.getBoundingClientRect().left;
    await expect(left(second!)).toBeLessThan(left(first!));
    // Mirrored twice: the content is upright, and reads from the right.
    await expect(first!.closest(".sb-upright")).toBeTruthy();
    await expect(getComputedStyle(first!).direction).toBe("rtl");

    const status = canvasElement.querySelector(".sb-status")!;
    book.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 6"), settled);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(status).toHaveTextContent("Pages 2–3 of 6"), settled);

    // A tap on the left page turns forward.
    const paper = canvasElement.querySelector<HTMLElement>(".sb-book")!;
    const { left: x, top, width, height } = paper.getBoundingClientRect();
    for (const type of ["pointerdown", "pointerup"]) {
      paper.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          clientX: x + width * 0.2,
          clientY: top + height / 2,
        }),
      );
    }
    await waitFor(() => expect(status).toHaveTextContent("Pages 4–5 of 6"), settled);
  },
};

/** A corner lifted under the mouse: what it hides can't take the focus, the pages in view can. */
export const Peek: Story = {
  args: { editable: true, start: 2 },
  play: async ({ canvasElement }) => {
    const settled = { timeout: 4000 };
    await waitFor(() => expect(canvasElement.querySelector(".sb[data-ready]")).toBeTruthy());
    const book = canvasElement.querySelector<HTMLElement>(".sb-book")!;
    const field = (place: string) =>
      book.querySelector<HTMLElement>(`.sb-face[data-place="${place}"] textarea`)!;
    await waitFor(() => {
      const { right, bottom } = book.getBoundingClientRect();
      book.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          clientX: right - 6,
          clientY: bottom - 6,
        }),
      );
      expect(book).toHaveAttribute("data-peek");
      expect(field("flap")).toBeTruthy();
    }, settled);
    for (const place of ["right", "flap"]) {
      field(place).focus();
      await expect(document.activeElement).not.toBe(field(place));
    }
    for (const place of ["front", "left"]) {
      field(place).focus();
      await expect(document.activeElement).toBe(field(place));
    }
    book.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    await waitFor(() => expect(book).not.toHaveAttribute("data-peek"), settled);
    await expect(document.activeElement).toBe(field("left"));
  },
};

/** Identical content for pixel comparisons, with the Angular book first. */
export const Compare: Story = {
  render: (options) => (
    <>
      <section aria-label="Angular">
        <Preview {...options} />
      </section>
      <section aria-label="React">
        <Sketchbook
          layout={options.layout}
          dir={options.dir}
          defaultPage={options.start}
          maxPageWidth={300}
          aria-label="Travel notes"
          reduceMotion={options.reduced}
          cover={<h2 style={{ padding: "12%", color: "#15120f" }}>Travel notes</h2>}
          insideCover={<p style={{ padding: "12%", color: "#15120f" }}>Autumn journal</p>}
          pages={Array.from({ length: options.count }, (_, i) => (
            <article key={i} style={{ padding: "12%", color: "#15120f" }}>
              <h2>Day {i + 1}</h2>
            </article>
          ))}
        />
      </section>
    </>
  ),
  parameters: { controls: { exclude: ["editable"] } },
};
