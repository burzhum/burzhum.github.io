# Spatial desk page: four traps that looked like something else

Problem: HTML windows floating in a projected 3D room looked right, but taps fell through, text slid off its glass, and animation ran at 30 to 44 fps.

1. **Clicks fall through 3D-placed HTML.** Cause: `overflow: hidden` together with `border-radius` on an element inside a `preserve-3d` scene; Chrome drops it from hit-testing. My first theory (tiny numbers losing precision) was wrong. Found by switching off one style at a time and asking `document.elementsFromPoint`. Fix: round the image or video itself.
2. **Text drifts off its glass.** Cause: focusing a button scrolls an `overflow: hidden` container, even though it has no scrollbar. Position checks still passed; only a screenshot showed it. Fix: `overflow: clip`.
3. **Whole page at 30 fps while a video plays.** Cause: Chrome slows to 30 Hz when only a low-rate video updates and there is no mouse input. Fix: store the 12 fps clip at 60 fps (`fps=60` in ffmpeg, duplicates are nearly free) and start videos after the opening animation.
4. **Speed test failing at random.** Cause: the laptop was busy just after builds. Fix: alternate variants over several cold starts and judge the median, before changing any code.

Rule: turn off one thing at a time and measure before fixing, and look at the screenshots even when every check passes.

5. **Speed test failing after an unrelated change.** Cause: a video playing in another browser shared the graphics chip. Fix: build the last passing commit in a second folder, alternate both versions, and read `\GPU Engine` counters. If the old version is slow too, it is the machine.

6. **Press-and-hold worked in tests, failed on a real phone.** Likely cause, reproduced with a simulated cancel: on a long press the phone takes the touch for its own menu or text selection and sends `pointercancel`, which the code treated as letting go. Chrome also ignores `preventDefault` on a `touchstart` listener attached to an element placed in 3D (`cancelable` is false); attach it to a flat ancestor. The test missed it because it pressed with a mouse on the phone sizes. Rule: test phone sizes with touch events, including a `touchCancel` halfway.

7. **Fix 6 did not help on the real iPhone.** All testing had been in Chrome. In Playwright's WebKit the nested CSS 3D layers (three.js `CSS3DRenderer`) drew empty windows with zero-size buttons. Caveat: WebKit on Windows has no real CSS perspective, so it overstates the problem and the exact iPhone cause was not proven. What changed: no nested 3D. Each window gets one flat transform with the perspective worked out; phones get a plain 2D `matrix()` on one flat plane; the hold button goes by finger position, not by event target. Rule: before launch, open the site in WebKit and Firefox as well as Chrome (`npx playwright install webkit firefox`), and press every button there.

8. **Clips showed the browser's player buttons on the iPhone.** Cause: the case study videos kept a `controls` attribute, and with reduced motion the code switched controls on by design. Then, with `loop` set, Safari's engine still stopped at the end. Fix: no `controls` anywhere; a tap pauses or plays, a small "Play clip" button shows only while stopped, and `main.js` restarts a clip on `pause`/`ended` unless the visitor paused it. Check: jump to the last second twice in WebKit and confirm it keeps playing. Rule: never trust `loop` alone in Safari; test it.
