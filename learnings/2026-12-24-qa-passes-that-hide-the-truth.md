# Browser checks: false failures from parallel runs, false passes from click tests

## Problem
After the desktop menu moved to the row of small screens, 27 window checks failed in Chrome, while the Safari engine run passed with window text visibly slanted off its glass.

## Approach
1. Read the failure data before the layout code. Every failing desktop size reported `focused: "kestrel"` and `row: 0`, and windows sat in a plain grid. That is the page without 3D, not a broken layout.
2. Ask what turns 3D off. The frame-rate guard in `src/room.js` (`watch`) calls `stop('too slow here')` when frames stay above 40 ms. Three copies of the QA were sharing one graphics chip.
3. Rerun the same sizes one at a time. All passed with no code change, so the failures came from the test setup.
4. The speed target was also missed. Build the previous commit beside the new one and alternate old and new runs under the same load. Old 44 to 53 fps, new 49 to 54: the load was the cause, not the change.
5. Open the engine screenshots even though `all.mjs` reported nothing unreachable. The Safari picture showed slanted content. Click tests only ask whether a control's centre can be hit, so they cannot see this.
6. Take the same view of the live site in the same engine. It slants there too, so the fault is older than the change. The cause is still unknown, and it has not been checked on a real Mac.

## Reusable rule
Run graphics checks one at a time, look at the screenshots even when every check passes, and compare with the previous version under the same conditions before blaming or clearing a change.
