"use client";

import { useEffect, useId, useRef, useState } from "react";
import Book, { type BookTemplate } from "./Book.tsx";
import { black } from "./black.tsx";
import { blueprint } from "./blueprint.tsx";
import { forest } from "./forest.tsx";
import { kraft } from "./kraft.tsx";
import { ledger } from "./ledger.tsx";
import { nocturne } from "./nocturne.tsx";
import { riso } from "./riso.tsx";
import { watercolour } from "./watercolour.tsx";

export type Template =
  "kraft" | "forest" | "watercolour" | "riso" | "blueprint" | "ledger" | "black" | "nocturne";

// Eight templates, one file each: its colours, its cover and its pages. The home page's shelf of
// closed books reads this record too.
export const templates: Record<Template, BookTemplate> = {
  kraft,
  forest,
  watercolour,
  riso,
  blueprint,
  ledger,
  black,
  nocturne,
};

/** The template the demo opens on. */
const FIRST: Template = "kraft";

/** One book and eight templates to pick from: the colours ease, the book fades back in. */
export default function Templates() {
  const [template, setTemplate] = useState<Template>(FIRST);
  const [switches, setSwitches] = useState(0);
  const group = useId();
  const tabs = useRef<HTMLFieldSetElement>(null);
  // A tab picked before this island hydrated (or restored by the browser on Back) is kept in the
  // page but not in the state: adopt it once, so the book and the tab agree.
  useEffect(() => {
    const picked = tabs.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (picked && picked !== FIRST && Object.hasOwn(templates, picked)) {
      setTemplate(picked as Template);
      setSwitches((n) => n + 1); // it fades in, as a switch does
    }
  }, []);
  // On each switch the whole book fades back in: textures are images and can't ease, so this
  // softens their swap. Two classes in turn restart the fade (demo.css), with no timer.
  const fade = switches === 0 ? undefined : `demo-refresh-${switches % 2}`;

  return (
    <div className="demo-stack">
      <fieldset ref={tabs} className="demo-options demo-options--many">
        <legend>Template</legend>
        {(Object.keys(templates) as Template[]).map((t) => (
          <label key={t}>
            <input
              type="radio"
              name={group}
              value={t}
              checked={template === t}
              onChange={() => {
                setTemplate(t);
                setSwitches((n) => n + 1);
              }}
            />
            {templates[t].label}
          </label>
        ))}
      </fieldset>
      <Book template={templates[template]} label="Sketchbook templates" className={fade} />
    </div>
  );
}
