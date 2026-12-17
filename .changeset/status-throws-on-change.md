---
"@lassfar/sketchbook": patch
---

**React:** when your `labels.status` throws after a move, `onChange` is still called, so your own controls keep showing where the book is.

Closes #76
