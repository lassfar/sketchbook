# @lassfar/sketchbook: CLAUDE.md

Context for AI coding agents working in this repository. People: start with the
[README](README.md) and [CONTRIBUTING](CONTRIBUTING.md); this file sums them up.

## What it is

A sketchbook whose paper pages fold from the corner you pull. A pnpm workspace (`packages/*`);
three packages go to npm, released together with one version:

- `packages/core`, `@lassfar/sketchbook`: the framework-free core (the book model and the fold's
  geometry, pure functions, no DOM; experimental in 0.x) and `src/style.css`.
- `packages/react`, `@lassfar/sketchbook-react`: the `<Sketchbook>` component, `"use client"` at
  the top of its build.
- `packages/angular`, `@lassfar/sketchbook-angular`: the `<sketchbook>` component, compiled by
  `ngc` (partial mode), then bundled.
- `packages/browser` (private): what the two components share (player, gestures, measures,
  frames), no framework. Each component bundles it and the core, and ships the core's styles as
  its own `style.css`: each installs alone.

The tooling lives at the root. Beside the workspace, `site/` is the website (Astro + Starlight,
deployed by Netlify): a private package of its own, installed with npm, that installs the latest
release from npm. It never ships in a tarball.

The source is TypeScript; tsdown builds each package's `dist/` (ESM only, with `.d.ts`).
`exports` points at `dist/`, so run `pnpm build` (or `pnpm check`) before testing an install.

## Commands

```sh
pnpm storybook         # the stories, on :6007
pnpm test              # unit tests (Node): every package, docs, boundaries
pnpm test:stories      # every story in Chromium (play + axe); CI runs it
pnpm test:visual       # the Angular book drawn as React's, pixel by pixel; CI runs it
pnpm lint              # ESLint, no warnings
pnpm format            # Prettier
pnpm typecheck         # every file, then what ships
pnpm build             # every package's dist/
pnpm check             # types, builds, "use client", the tarballs, publint, attw, size budget
pnpm run ci            # all of it, as CI runs it
cd site && npm run dev # the website, on :4321 (`npm ci` there first)
```

## Rules

Most are enforced by a test or a check; don't work around them.

- **No runtime dependencies.** The core imports nothing; the React component imports React only,
  the Angular one Angular only (peers). A package reaches only the ones below it (components →
  browser → core). `tests/boundary.test.ts` fails on anything else. Never add a dependency,
  runtime or dev, without the maintainer's OK.
- **No framework in the core**, no DOM in `packages/core/`.
- **Plain CSS**: no preprocessor, no `@import`, no `url()`. Textures come in as variables.
- **Size budget** (`.size-limit.json`, brotli): core 5 kB, React 12.1 kB, Angular 14 kB,
  CSS 3.5 kB.
- **Nothing instant**: every visible change eases or fades. **Reduced motion** (`reduceMotion`):
  a move is a short fade; nothing turns, swings, slides or follows the pointer.
- **Accessible**: keyboard, focus never lost, names, the live line, `inert` on what can't be seen.
  Every story runs an axe check.
- **A story per state**, never one per usage; a behaviour gets a play test.
- **Two components, one book**: their markup must match (`packages/react/src/Sketchbook.tsx`,
  `packages/angular/src/sketchbook.component.html`); a prop added to one goes in the other.
- **Documented**: a new prop, setting or CSS variable goes in the README (`tests/docs.test.ts`
  checks it); every export has JSDoc. Relative links in the docs must resolve (same test).
- **Public API** = what the README's Stability section lists. Anything else in `packages/core/` is
  internal: don't export it from its `src/index.ts` without a reason.
- **No lifecycle scripts** in any package's `package.json` (`prepare`, `prepack`…): `npm pack`
  would run them.
- **The website stays apart.** Its dependencies live in `site/package.json` only (a new one needs
  the maintainer's OK too), it imports the package by its public names, and its pages describe
  released behaviour only. Root lint and Prettier cover it, except `.astro` files (`astro check`
  types those). Its Content Security Policy is generated at build (no `'unsafe-inline'`):
  no inline handlers, no `javascript:` links, no `setAttribute("style")`.
- Prettier owns the formatting (`printWidth` 100). Don't hand-format.

## Commits, versions, releases

- Commit messages: [Conventional Commits](https://www.conventionalcommits.org) with a scope,
  then a body in plain prose.
  - Subject: `type(scope): what changed`, lowercase after the colon, no full stop, about 72
    characters at most. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci`,
    `build`, `release`. Scope: the area (`core`, `react`, `styles`, `docs`, `readme`,
    `release`, `ci`, `deps`…). A squash-merged pull request ends with its number: `(#12)`.
  - Body, after a blank line, wrapped at about 76 characters: what changed and why, in full
    sentences. What was wrong before, what it does now, who reported it (`#12`). Several
    changes: one bullet each, `- area: what changed`.
  - Last line: `Co-Authored-By: Claude <model> <noreply@anthropic.com>` when Claude wrote or
    co-wrote the change.
- A change users would notice gets a changeset (`pnpm changeset`), naming the packages it touches (they're versioned together). **While in 0.x, a breaking
  change is a `minor`, anything else a `patch`. Never `major`.**
- Changelog style: a short summary, then bullets opening with a bold word (**Book:**, **React:**,
  **Styles:**, **Accessibility:**). No settings or CSS-variable lists (the README has them).
  `pnpm changeset:version` writes it: each bullet ends with its pull request's link (its commit's
  without one)
  (`scripts/changelog.mjs`), and "closes #N" when the changeset's last line is `Closes #N`; the
  type headings go and the summary comes from `.changeset/release.txt`, then deleted
  (`scripts/changelog-section.mjs`). Commit that file to `main` before merging the version pull
  request: the push rebuilds it.
- Release routine (`.github/workflows/release.yml`, `scripts/release.mjs`): merged changesets →
  the `version` job opens "release: version packages" → merging it runs `gate` (the whole CI
  gate, keeps each package's built `dist/`) → `publish` (environment `release`, the only job with
  an OIDC token; it installs no dependency: tarball checks, a `v<version>` tag, `npm stage
publish` of each package through trusted publishing (the tag goes again if the first fails), a
  draft GitHub Release) → a maintainer approves the staged versions on npmjs.com with 2FA, then
  publishes the draft. There
  is no npm token anywhere; never add one.
- The tag is the "already released" marker. If a staged version is rejected, delete its tag and
  draft release before releasing again. `node scripts/release.mjs publish --dry-run` checks a
  release locally without staging anything.
- Never commit, push, publish or approve a release without the maintainer's explicit word.
