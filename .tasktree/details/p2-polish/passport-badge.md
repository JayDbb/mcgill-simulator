# UX-205 Passport count sits on the book icon

Status: [x]
Updated: 2026-12-02
Tasktree path: phases/p2-polish/TASKTREE.md

Owner: Justin's lane.

## What the owner sees

The gear button shows `14/88`. That count is the passport (`decorateIconButton(this.openButton, "book", n/total)` in `src/ui/passport/passport.ts`). The badge is `position: absolute`, and `#passport-open` is forced to `position: static` in `src/ui/style.css` (the rule with `#hud-tools .icon-btn`). The badge then anchors to `#hud-tools`, which is fixed, and lands on the settings button at the right end of that strip.

## Done when

The count is on the book button. The gear has no count. The book button is `position: relative` so the badge stays on it.
