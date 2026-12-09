---
"@lassfar/sketchbook": patch
---

**Book:** the shadow under the book now falls from exactly what is drawn, so no empty shadowed box slides under it on load or when one page slides to the inside cover; on load the book fades in where it stands, with nothing sliding into place (the layout shift that slide caused is gone); on one page, the strip down the left edge is gone and the focus ring hugs the spine. The shadow is now a `filter` on `.sb`, still coloured by `--sb-ground`: a `filter` you set on `.sb` replaces it (set yours on a wrapper to keep both), and on one page `.sb` cuts what is drawn past its left and right edges, such as a border or a box-shadow you give it.

Closes #12
