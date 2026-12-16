---
"@lassfar/sketchbook": patch
---

**Book:** an error thrown by your `onChange` or `labels.status` no longer leaves the book stuck: the call that met it rejects with the error, and the next one plays.

Closes #55
