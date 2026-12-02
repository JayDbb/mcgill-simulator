# UX-203 Left arrow does not strafe

Status: [x]
Updated: 2026-12-02
Tasktree path: phases/p2-polish/TASKTREE.md

Owner: Justin's lane.

## What the owner sees

During play, the left arrow key does nothing. Strafing left with A still works. The default binding in `src/player/input.ts` already lists `left` as `KeyA` and `ArrowLeft`, and `stepPlayer` already reads `input.axis("right", "left")`. The key is not arriving as a held `left` action.

## Where to look

`Input` returns before recording the key when `event.defaultPrevented` is set, or when the event target is a `button` or a link. After Enter Campus, focus can remain on a button, and a capture-phase listener can stop the key first. Listeners that already call `preventDefault` on `ArrowLeft` include the full map (`src/ui/fullMap.ts`, only while it is open), the character preview canvas, and the quick menu (`src/features/menu.ts`, capture phase, only while it is open).

## Verification

2026-12-02: Input no longer ignores focused buttons/links; title blurs on Enter Campus; full map pans in capture phase. `npx vitest run tests/input-arrow-left.test.ts` passed. Marked [x].

## Done when

With the title dismissed and no panel open, holding Left Arrow strafes left the same way A does. Right, up, and down arrows still move. The full map can still pan while it is open. A test covers a Left Arrow keydown during play and asserts the `left` action is down. Mark `[x]` when that test passes.
