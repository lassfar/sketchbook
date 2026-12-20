# Contributing

Thank you for helping. Issues, ideas and pull requests are all welcome. Everyone taking part
follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting a bug

Open an issue with:

- what you did, what you expected, and what happened;
- the browser and device (a turn on an iPhone and one on a desktop can differ);
- a reproduction: a small project (a StackBlitz link is ideal) or a story from this repo's
  Storybook, changed to show it.

A bug that only shows with reduced motion, a screen reader or the keyboard is just as much a bug:
say which.

## Suggesting a change

Open an issue first for anything larger than a fix, so we can agree on the shape before you write
it. The README's [known limits](README.md#known-limits) (right-to-left books, a controlled
mode…) are good places to start.

## Setting up

You need Node 24 (`.nvmrc`) and pnpm. Corepack, which comes with Node 24, gives you the pnpm
version the workspace names (`packageManager` in `package.json`):

```sh
corepack enable
pnpm install
pnpm storybook   # the stories, on http://localhost:6007
```

Every command runs from the repository's root:

| Command             | What it does                                                                       |
| ------------------- | ---------------------------------------------------------------------------------- |
| `pnpm storybook`    | The stories: every state of the book, to try by hand                               |
| `pnpm test`         | The unit tests, in Node: every package's, the docs and the boundaries              |
| `pnpm test:stories` | Every story as a test in Chromium: its play function and an axe check (see below)  |
| `pnpm lint`         | ESLint, with no warnings allowed                                                   |
| `pnpm format`       | Prettier: formats every file (`pnpm format:check` only lists what it would change) |
| `pnpm typecheck`    | The types: every file, then what ships (explicit types on every export)            |
| `pnpm build`        | Builds every package into its `dist/`                                              |
| `pnpm check`        | Everything a release needs: types, the builds, publint, attw and the size budget   |
| `pnpm run ci`       | All of the above, in the order CI runs them                                        |

`pnpm test:stories` needs Chromium once: `pnpm exec playwright install chromium`. CI runs it on
every pull request, so you can leave it to CI.

### The Angular component

It shares the player, the gestures and the drawing with the React one (`packages/browser/`); only the
markup and the state are its own. Its stories sit beside React's in the Storybook, compiled first by
Angular's compiler: restart Storybook after changing them or the component. Two more checks, which
CI runs:

- `pnpm test:visual` builds the Storybook and compares the two components, pixel by pixel, at
  rest. On a difference, both screenshots are in `storybook-static/`.
- `sh tests/angular/verify.sh` (Linux) packs `@lassfar/sketchbook-angular`, installs it in a new
  Angular app with no React, builds it with server rendering, then plays the book in Chromium. It
  downloads the Angular CLI.

A change to the markup in `packages/react/src/Sketchbook.tsx` goes in
`packages/angular/src/sketchbook.component.html` too.

## How the code is laid out

The repository is a pnpm workspace. Three packages are published, with one version; the fourth
is the code the two components share, bundled into each of them.

| Folder / file             | What lives there                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `packages/core/`          | `@lassfar/sketchbook`: the book model and the geometry, pure functions with no DOM, and `src/style.css`    |
| `packages/browser/`       | What the components share: the player, the gestures, the measures, the frames drawn. No framework, private |
| `packages/react/`         | `@lassfar/sketchbook-react`: the React `<Sketchbook>` component                                            |
| `packages/angular/`       | `@lassfar/sketchbook-angular`: the Angular `<sketchbook>` component and its directives                     |
| `packages/*/src/stories/` | The stories' demo books (never shipped)                                                                    |
| `tests/`                  | The docs and boundary tests, and the Angular app checks                                                    |
| `docs/`                   | [How it works](docs/how-it-works.md) and [the core without React](docs/core.md)                            |
| `site/`                   | The website: not part of the workspace, never published (see [The website](#the-website))                  |

The tooling (TypeScript, ESLint, Prettier, Vitest, Storybook, Changesets) lives at the root.
Each package builds itself (`tsdown`, after `ngc` for Angular) and carries its own README, LICENSE
and CHANGELOG. The components bundle the core and `packages/browser/`, so each installs alone.

## The rules

These keep the package small and safe to install anywhere. A test or a check enforces most of
them.

- **No runtime dependencies.** The core imports nothing; the React component imports React only,
  the Angular one Angular only (peers). A package reaches only the ones below it: the components
  the shared code and the core, the shared code the core. `tests/boundary.test.ts` fails on
  anything else.
- **No framework in the core.** It must stay usable from Vue, Svelte or plain DOM.
- **Plain CSS.** No preprocessor, no `@import`, no `url()`: textures come in as variables.
- **The size budget** (`.size-limit.json`, brotli): core 5 kB, React 12.1 kB, Angular 14 kB, CSS
  3.5 kB. `pnpm check` fails past it.
- **Nothing instant.** Every visible change eases or fades.
- **Reduced motion in every change.** With `reduceMotion`, a move is a short fade, and nothing
  follows the pointer. Check a new feature there too.
- **Accessible in every change.** Keyboard, focus (never lost), names, the live line, `inert` on
  what can't be seen. Every story runs an axe check, which fails its test.
- **A story per state.** A new state or behaviour gets a story; a behaviour gets a play test.
- **Documented.** A new prop, setting or CSS variable goes in the README (a test checks it), and
  every export has its JSDoc.

## The website

`site/` is the website, [sketchbook.lassfar.com](https://sketchbook.lassfar.com), built with Astro
and Starlight and deployed by Netlify. It is a package of its own (`"private": true`): its
dependencies stay in `site/`, and nothing in it ships to npm. It isn't part of the pnpm workspace:
it installs with npm, as Netlify builds it.

```sh
cd site
npm ci
npm run dev       # the site, on http://localhost:4321
npm test          # the generator's and the security headers' tests
npm run build     # generate, test, astro check, build, check every link, write the headers
npm run preview   # serves site/dist/
```

- **It shows the latest release.** The site installs `@lassfar/sketchbook` from npm, pinned to an
  exact version, and imports it by its public names only. Dependabot bumps it after each release.
- **Its pages describe released behaviour.** A change merged on `main` reaches the site's pages
  after its release, with that bump.
- **The reference is generated, not written.** `npm run generate` (part of `dev` and `build`)
  writes the reference pages from the installed release's README, the changelog from its
  `CHANGELOG.md`, and the core and "How it works" pages from `docs/` at the release's git tag.
  The output is git-ignored. The generator fails on a missing README section, a link the site
  has no page for, or a core export without a row in `docs/core.md`; after the build, every
  internal link and `#anchor` must resolve. A README heading or link that moves needs its entry
  in `site/scripts/lib.ts` (`README_ANCHORS`).
- **Guides are hand-written** (`site/src/content/docs/guides/`), task by task, and link to the
  reference rather than repeat it.
- The root's `pnpm lint` and `pnpm format:check` cover `site/` too, except its `.astro`
  files: `npm run build` type-checks those (`astro check`).
- **Its security headers are written at build** (`scripts/headers.ts`) into `dist/_headers`: a
  Content Security Policy that allows each inline script and style by its hash. Don't add a
  `public/_headers`, inline event handlers (`onclick=`) or `javascript:` links; the build fails
  on them. Styles set from script go through the style object (`el.style`), never
  `setAttribute("style")`, which the policy would block.

## Pull requests

- One change per pull request, with tests.
- `pnpm run ci` passes (CI runs it too).
- The README says what changed for users, and a **changeset** describes it for the changelog
  (below).
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) with a
  scope, then a short body saying what changed and why:

  ```text
  fix(react): keep focus on the book when a turning page held it

  Focus was lost to the page body when the focused page turned away. It now
  moves to the book itself, and the live line still announces the page.
  ```

## Changesets and versions

Every change a user would notice comes with a changeset: a small file in `.changeset/` that names
the version bump and says, in a sentence or two, what changed.

```sh
pnpm changeset
```

Pick the bump with the rule for 0.x versions:

| The change                                                                         | Bump    |
| ---------------------------------------------------------------------------------- | ------- |
| Breaks code that works today (a renamed prop, a removed export, a changed default) | `minor` |
| Anything else: a fix, a new prop, a new setting                                    | `patch` |

Never `major` while the version starts with 0: 1.0.0 will be its own decision. Name the packages
the change touches; the three are versioned together (`fixed` in `.changeset/config.json`), so
a bump of one bumps them all. A change users
won't notice (tests, docs, tooling) needs no changeset.

Write the summary for the people who install the package: what they can do now, or what they must
change. Start a line with a bold word when it helps to group it: **Book:**, **React:**,
**Styles:**, **Accessibility:**. When the change fixes an issue, end the changeset with a line of
its own, `Closes #12`: the changelog links the issue after the pull request.

```md
---
"@lassfar/sketchbook": patch
---

**React:** a page turned by the keyboard no longer loses focus.

Closes #12
```

Each release opens with a one-line summary of the whole version, written by the maintainer in
`.changeset/release.txt` on `main` (for example `A fix: pages turned by the keyboard keep focus.`).
The version pull request puts it at the top of the version's notes and deletes the file. Without it,
the notes are the bullets alone.

Releases are cut from `main`: the merged changesets open a "release: version packages" pull
request, and merging it stages the new version of each package on npm, with provenance, for a
maintainer to approve.

## License

By contributing, you agree that your work is released under the [MIT license](LICENSE).
