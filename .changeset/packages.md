---
"@lassfar/sketchbook": minor
"@lassfar/sketchbook-react": minor
---

**Packages:** the React component moves to its own package, `@lassfar/sketchbook-react`, with its own `style.css`: install it instead of `@lassfar/sketchbook`, and import from `@lassfar/sketchbook-react` and `@lassfar/sketchbook-react/style.css`. `@lassfar/sketchbook` is now the framework-free core and the styles alone, and no longer has a `/react` entry. The component, its props and its styles are unchanged.

Closes #81
