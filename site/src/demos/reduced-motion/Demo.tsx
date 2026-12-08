"use client";

import { useId, useRef, useState } from "react";
import { Sketchbook, type SketchbookHandle, type SketchbookState } from "@lassfar/sketchbook/react";
import "@lassfar/sketchbook/style.css";

type Motion = "device" | "calm" | "full";

// A site's own motion switch: "device" leaves `reduceMotion` unset (the device's setting, followed
// live); "calm" and "full" override it.
const choices: { value: Motion; label: string; reduceMotion: boolean | undefined }[] = [
  { value: "device", label: "Device setting", reduceMotion: undefined },
  { value: "calm", label: "Calm", reduceMotion: true },
  { value: "full", label: "Full motion", reduceMotion: false },
];

const pages = ["Morning", "Noon", "Evening", "Night"].map((time) => (
  <article key={time} style={{ position: "absolute", inset: 0, padding: "14%", color: "#2a2622" }}>
    <p style={{ margin: 0, fontSize: "1.25em", fontWeight: 600 }}>{time}</p>
  </article>
));

export default function Motion() {
  const book = useRef<SketchbookHandle>(null);
  const [state, setState] = useState<SketchbookState | null>(null);
  const [motion, setMotion] = useState<Motion>("device");
  const group = useId();

  return (
    <>
      <fieldset className="demo-options">
        <legend>Motion</legend>
        {choices.map((c) => (
          <label key={c.value}>
            <input
              type="radio"
              name={group}
              value={c.value}
              checked={motion === c.value}
              onChange={() => setMotion(c.value)}
            />
            {c.label}
          </label>
        ))}
      </fieldset>
      <Sketchbook
        ref={book}
        pages={pages}
        defaultPage={0}
        reduceMotion={choices.find((c) => c.value === motion)?.reduceMotion}
        singleBelow={480}
        maxHeight={440}
        aria-label="A day in four pages"
        onChange={setState}
      />
      <div className="demo-bar">
        <button
          type="button"
          aria-disabled={!state?.canPrev}
          onClick={() => void (state?.canPrev && book.current?.prev())}
        >
          Previous
        </button>
        <button
          type="button"
          aria-disabled={!state?.canNext}
          onClick={() => void (state?.canNext && book.current?.next())}
        >
          Next
        </button>
      </div>
    </>
  );
}
