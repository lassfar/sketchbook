import type { CSSProperties, ReactElement } from "react";
import { templates, type Template } from "../demos/theming/Demo.tsx";

/**
 * The template shelf's books: each template's closed front cover, drawn from the Templates demo's
 * own data and cover classes (demo.css), so the two never drift. Server-rendered decoration: the
 * names under the books say what they are.
 */
export default function ShelfBooks(): ReactElement {
  return (
    <ul className="shelf" role="list">
      {(Object.keys(templates) as Template[]).map((key) => {
        const { label, vars, cover } = templates[key];
        return (
          <li key={key}>
            <div
              className={`shelf-book template--${key}`}
              style={vars as CSSProperties}
              aria-hidden="true"
            >
              <div className={`cover cover--${key}`}>{cover}</div>
            </div>
            <span className="shelf-name">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
