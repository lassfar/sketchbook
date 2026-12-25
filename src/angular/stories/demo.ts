import "@angular/compiler";
import { Component, inject, InjectionToken, signal } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { Sketchbook, SketchbookCover, SketchbookPage } from "../index";

export interface DemoOptions {
  layout: "auto" | "spread" | "single";
  start: number | "front";
  reduced: boolean;
  editable: boolean;
  count: number;
  dynamic: boolean;
  dir: "ltr" | "rtl";
}
const OPTIONS = new InjectionToken<DemoOptions>("journal options");
@Component({
  selector: "journal-demo",
  imports: [Sketchbook, SketchbookCover, SketchbookPage],
  styles: [":host {display:block}"],
  template: `
    <sketchbook
      #book
      aria-label="Travel notes"
      [defaultPage]="options.start"
      [reduceMotion]="options.reduced"
      [layout]="options.layout"
      [dir]="options.dir"
      [maxPageWidth]="300"
    >
      <ng-template sketchbookCover
        ><h2 style="padding:12%;color:#15120f">Travel notes</h2></ng-template
      >
      <ng-template sketchbookCover="front-inside"
        ><p style="padding:12%;color:#15120f">Autumn journal</p></ng-template
      >
      @for (n of entries.slice(0, count()); track n) {
        <ng-template sketchbookPage>
          <article style="padding:12%;color:#15120f">
            <h2>Day {{ n }}</h2>
            @if (options.editable) {
              <label
                >Notes for day {{ n
                }}<textarea
                  style="display:block;width:100%"
                  [value]="notes()[n] ?? ''"
                  (input)="save(n, $event)"
                ></textarea>
              </label>
            }
          </article>
        </ng-template>
      }
    </sketchbook>
    <div style="text-align:center;margin-top:32px">
      <button (click)="book.prev()">Previous</button> <button (click)="book.next()">Next</button>
      @if (options.dynamic) {
        <button (click)="count.set(count() + 1)" [disabled]="count() === entries.length">
          Add page
        </button>
        <button (click)="count.set(count() - 1)" [disabled]="!count()">Remove page</button
        ><output style="margin-left:12px"
          >{{ book.state.total }} {{ book.state.total === 1 ? "page" : "pages" }}</output
        >
      }
    </div>
  `,
})
class Journal {
  readonly options = inject(OPTIONS);
  readonly count = signal(this.options.count);
  readonly entries = Array.from({ length: 12 }, (_, i) => i + 1);
  readonly notes = signal<Record<number, string>>({});
  save(n: number, event: Event) {
    this.notes.update((notes) => ({ ...notes, [n]: (event.target as HTMLTextAreaElement).value }));
  }
}

/** Use Angular's renderer and injector inside the existing Storybook preview. */
export async function mount(host: HTMLElement, options: DemoOptions) {
  const app = await createApplication({ providers: [{ provide: OPTIONS, useValue: options }] });
  if (!host.isConnected) {
    app.destroy();
    return;
  }
  try {
    app.bootstrap(Journal, host);
    return () => app.destroy();
  } catch (error) {
    app.destroy();
    throw error;
  }
}
