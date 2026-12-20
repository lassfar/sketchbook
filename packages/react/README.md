# @lassfar/sketchbook-react

[Sketchbook](https://sketchbook.lassfar.com) as a React component: paper pages that fold from the
corner you pull, between two boards that swing on their hinge. Keyboard, screen readers, touch
and reduced motion included. No dependencies; React 19 or later is a peer.

```sh
npm install @lassfar/sketchbook-react
```

```tsx
import { Sketchbook } from "@lassfar/sketchbook-react";
import "@lassfar/sketchbook-react/style.css";

export function Diary() {
  return (
    <Sketchbook
      aria-label="My diary"
      cover={<h1>My diary</h1>}
      pages={["Monday", "Tuesday", "Wednesday"].map((day) => (
        <article key={day}>{day}</article>
      ))}
    />
  );
}
```

Every prop, the handle, the CSS variables and the settings are in
[the guide](https://github.com/lassfar/sketchbook#readme), with live demos on
[sketchbook.lassfar.com](https://sketchbook.lassfar.com). MIT licensed.
