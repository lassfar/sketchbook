---
"@lassfar/sketchbook": patch
---

**Book:** going from one page to two in the middle of a turn no longer leaves an old page on the book, and in the middle of the back board's swing it no longer crashes. The page shown keeps its own state when one page becomes two. If the page shown is taken away, the book shows its last page, not the inside of its back cover. With `fit="contain"`, it no longer stays small after its box narrows a lot for a moment.

Closes #91
