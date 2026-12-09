---
"@lassfar/sketchbook": patch
---

**Styles:** a two-page book closed on its back cover no longer makes the page scroll sideways, and the empty half beside a closed book (front or back) no longer catches clicks meant for what sits next to it. At rest, `.sb` on two pages now clips sideways as on one page, over an `overflow` you set on it with a plain class.

Closes #18
