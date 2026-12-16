# A grey bar beside the project cards

**Problem:** a grey vertical bar sat at the right edge of the content in both themes. It had shipped unnoticed because the deploy check ran with reduced motion on, which hides it.

**Approach**
1. Looked at a screenshot with animations on, in both themes, instead of only counting cards.
2. Sampled pixels: the bar was the same grey in both themes, so it was browser UI and not our palette. The card grid was also 15px narrower, the width of a Windows scrollbar.
3. `overflow-x: hidden` makes the browser compute `overflow-y: auto`. Cards waiting to animate in sit 28px lower, so `<main>` overflowed and grew its own scrollbar.
4. Swapped it for `overflow-x: clip`, which leaves `overflow-y` alone.
5. Wrote `scripts/qa-live.mjs`, confirmed it failed on the broken live site, then passed on the fixed build.

**Reusable rule:** use `overflow-x: clip` on page wrappers, and test with animations on as well as reduced. A new check must fail on the broken version before its pass counts.
