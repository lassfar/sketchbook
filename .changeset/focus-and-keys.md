---
"@lassfar/sketchbook": patch
---

**Accessibility:** a new number of pages or a layout change no longer takes the focus from a field outside the book, and in a shadow root the focus is no longer lost when a page turns. Inside a page, a media player, a field in a web component or a dialog opened elsewhere keeps its arrow, Home and End keys, and a scrolling area keeps those that scroll it. The book now answers the keyboard inside a grid, a toolbar or a tab list. After a layout change or a new number of pages, the line read to assistive technology no longer names a place the book has left.

Closes #91
