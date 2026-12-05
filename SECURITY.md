# Security

## Supported versions

Only the latest published version gets fixes. While the version starts with 0, a fix ships as a
new patch or minor version, never as a change to an old one.

## Reporting a vulnerability

Please don't open a public issue. Report it privately through GitHub instead:
[Report a vulnerability](https://github.com/lassfar/sketchbook/security/advisories/new) (the
repository's **Security** tab, then **Report a vulnerability**).

Say what an attacker could do, and how to reproduce it. You'll get an answer within a week. Once a
fix is released, the advisory is published, with your name if you'd like.

## What the package does

It's useful to know what's in scope:

- It has no runtime dependencies: the core imports nothing, the React entry imports React only.
- It makes no network requests, stores nothing and reads no cookies.
- It renders the pages you give it as React children: what's inside them is your code. It never
  sets HTML from a string.
- Its CSS takes textures through variables (`--sb-paper-image`, `--sb-board-image`): the URLs in them are yours.
