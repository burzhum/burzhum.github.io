# The site felt heavy on first scroll

**Problem:** the first scroll after loading ran at 42 to 53 fps on a laptop with integrated graphics, while the main thread was nearly idle.

**Approach**
1. A single ablation run blamed several effects at once and showed 14 fps. Four warm repeats showed 60 fps everywhere, so that run could not be trusted.
2. Measured again with a fresh browser profile each time, alternating old and new builds, and recorded GPU-process load. The difference was then consistent.
3. Cause: `backdrop-filter` on 21 cards, plus a full-screen blur and blend layers, all composited over a moving canvas.
4. Removed the filters that add almost nothing visually: card backdrop blur (panel made more opaque instead), aurora blur, grain blend mode, cursor-glow blur.
5. Result: 59 to 60 fps in 5 of 6 cold runs, and GPU-process load while scrolling down from about 63% to 43%.

**Reusable rule:** measure "feels heavy" from a cold start, alternate old and new builds, and repeat at least three times. Do not put `backdrop-filter` over an animated background.
