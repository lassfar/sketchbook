---
"@lassfar/sketchbook": patch
---

**React:** the book no longer stays invisible or frozen when a page that loads late (`React.lazy`, `use`) shows the fallback of a `<Suspense>` around the book, or when an `<Activity>` hides the book during a move. Shown again, it takes back the focus it had, and calls `onChange` if it had reached a place you weren't told about.

Closes #91
