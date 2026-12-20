# @lassfar/sketchbook-angular

[Sketchbook](https://sketchbook.lassfar.com) as an Angular component: paper pages that fold from
the corner you pull, between two boards that swing on their hinge. Keyboard, screen readers,
touch and reduced motion included, with server rendering and hydration. No dependencies; Angular
22 (22.3.3 or later) is a peer.

```sh
npm install @lassfar/sketchbook-angular
```

Import the styles once, in the app's global stylesheet:

```css
@import "@lassfar/sketchbook-angular/style.css";
```

```ts
import { Component } from "@angular/core";
import { Sketchbook, SketchbookCover, SketchbookPage } from "@lassfar/sketchbook-angular";

@Component({
  selector: "app-diary",
  imports: [Sketchbook, SketchbookCover, SketchbookPage],
  template: `
    <sketchbook aria-label="My diary">
      <ng-template sketchbookCover><h1>My diary</h1></ng-template>
      @for (day of days; track day) {
        <ng-template sketchbookPage
          ><article>{{ day }}</article></ng-template
        >
      }
    </sketchbook>
  `,
})
export class Diary {
  readonly days = ["Monday", "Tuesday", "Wednesday"];
}
```

Every input, the methods, the CSS variables and the settings are in
[the guide's Angular section](https://github.com/lassfar/sketchbook#angular). MIT licensed.
