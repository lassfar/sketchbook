---
"@lassfar/sketchbook": patch
---

**Book:** the shadow under the book now follows what you see, so no light box slides under it on
load or when one page slides to the inside cover, the coloured strip down the left edge on one page
is gone, and the book appears in place on load, with no layout shift. A `filter` set on the book's
root now replaces its shadow.

Closes #12
