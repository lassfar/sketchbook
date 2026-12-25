import { Component, input, NgZone, signal } from "@angular/core";
import {
  Sketchbook,
  SketchbookCover,
  SketchbookPage,
  type SketchbookHandle,
} from "@lassfar/sketchbook/angular";

@Component({
  selector: "test-page",
  template:
    '<label>Page {{index()}}<input [attr.data-page]="index()" [attr.data-in-zone]="inZone"/></label><span class="sb-paper" style="color:red">Ink</span>',
})
class EditablePage {
  readonly index = input.required<number>();
  /** Whether the book created the page in the zone, so its timers have the app checked. */
  readonly inZone = NgZone.isInAngularZone();
}

@Component({
  selector: "app-root",
  imports: [EditablePage, Sketchbook, SketchbookCover, SketchbookPage],
  template: ` @if (visible()) {
      <sketchbook
        #book
        defaultPage="front"
        aria-label="Diary"
        (stateChange)="events.set(events() + 1)"
      >
        <ng-template sketchbookCover>Cover</ng-template>
        @for (n of [0, 1, 2, 3]; track n) {
          <ng-template sketchbookPage><test-page [index]="n" /></ng-template>
        }
      </sketchbook>
      <button id="next" (click)="run(book.next())">Next</button>
      <button id="prev" (click)="run(book.prev())">Previous</button>
      <button id="jump" (click)="run(book.goToPage(3))">Last page</button>
      <button id="close" (click)="run(book.close())">Close</button>
      <button id="open" (click)="run(book.open())">Open</button>
      <button id="queue" (click)="queue(book)">Queue</button>
      <button id="destroy" (click)="visible.set(false)">Remove</button>
    }
    <p id="result" [attr.data-completions]="completions()">{{ result() }}</p>
    <p id="events">{{ events() }}</p>`,
})
export class App {
  visible = signal(true);
  result = signal("");
  events = signal(0);
  completions = signal(0);
  async queue(book: SketchbookHandle) {
    this.result.set("pending");
    this.result.set((await Promise.all([book.next(), book.next(), book.prev()])).join(","));
  }
  async run(move: Promise<boolean>) {
    this.result.set("pending");
    this.result.set(String(await move));
    this.completions.update((n) => n + 1);
  }
}
