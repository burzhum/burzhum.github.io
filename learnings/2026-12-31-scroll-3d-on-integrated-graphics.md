# Scroll-driven three.js scene at 60 fps on integrated graphics

## Problem
A scroll-driven 3D page had to stay smooth and readable in Firefox on Intel Iris Xe at 1843 x 876, open from `file://`, and match its own written promise ("the camera flies through the name").

## Approach
1. Study references as frame sheets, not stills: record a wheel-scrolled Playwright Firefox video, then `ffmpeg -vf "fps=N,scale=560:-1,tile=4x5"`. Do the same for every build. The sheets showed faults stills hid: the camera passed under the name, and the light on the floor left the frame mid-trip.
2. Measure frame times in a run WITHOUT video recording. Recording alone pushed p95 to 50-66 ms and made the quality stepper drop to 0.65, which looked like a scene problem. Without it, p95 was 16.7 ms.
3. When p95 really rose to 33 ms after adding geometry, the cost was per-pixel lighting, not triangles: 6 lights on `MeshStandardMaterial` over large surfaces. Moving the big dark panels, floor and letters to opaque `MeshLambertMaterial` restored 16.7 ms.
4. Keep camera keys evenly spaced and never repeat one, so no scroll distance is dead. Express close-up keys in the rack's local space and apply its matrix; moving the rack then moves the shot with it.
5. Light strands looked angular at the ports because `TubeGeometry` samples by arc length. `curve.getUtoTmapping = t => t` gives each bend equal segments, and `'centripetal'` removes the overshoot hooks.
6. `TTFLoader` in this three.js version loads opentype.js from a CDN, which breaks an offline bundle. Bake the needed letters to typeface JSON with fontTools instead.
7. `MathUtils.smoothstep(x, min, max)` needs min < max. Reversed arguments do not invert it; use `1 - smoothstep(...)`.

## Reusable rule
Judge motion from frame sheets and speed from a separate run with no recorder; when an integrated GPU slows down, cut per-pixel lighting on large surfaces before cutting geometry or resolution.

## Addendum: "stutter" with perfect frame times
A user reported stutter on a camera move that ran at 60 fps with no late frames. Steps that found it:
1. Log the camera position and rotation on every frame, in the user's own browser build, and print speed per 0.15 s.
2. The speed fell from 1.87 to 0.73 m/s and rose again: two eased moves played back to back, each with its own slow end and slow start.
3. Replace them with one move: sample the whole path, add up distance plus turning, and ease once over that total.

Rule: when frames are on time but it still looks like stutter, plot speed, not frame time. Never chain two eased camera moves.

## Addendum: single 80 to 150 ms pauses in Firefox
Two separate pauses came from small CSS effects over the 3D canvas, not from the 3D: a blurred `text-shadow` switched on mid-trip, and a `scale` hover on a label the camera brought under a resting mouse.
Method: log every frame over 20 ms with the scroll position, then rerun with one CSS rule disabled at a time, with a control run at each end. Park the mouse where the target lands, or the hover case never shows.

Rule: over a moving canvas, change only colour and opacity. Set anything that needs blur or a new layer from the first frame.

A third pause of the same kind: an element that comes to rest on a CSS `rotate` or `scale` is redrawn the moment its transition ends (100 to 130 ms for a phone-sized panel). `will-change: transform` did not help. Animate through any angle or size, but finish upright and at true size; for a smaller version use `zoom` or real dimensions.

## Addendum: a camera that must follow something
Hand-placed look-at points drifted off the light on the cable. What worked: aim at the moving light itself, averaged over a short stretch of its path, and place the camera as an offset from the cable. Then rebuild the scroll mapping from a table of distance plus turning, so sharp corners get more scroll. Check it with numbers, not only frames: project the light to the screen at 200 scroll steps and list where it leaves the free area, and print degrees turned per step to find whips.

## Addendum: stutter that moves is not in the scene
1. Late frames appeared in a different stage on every run, and hiding part of the page made it worse. A second Firefox window was drawing the same page on the same graphics chip.
2. Repeat the run and keep only what is late at the same moment each time. That left one real pause: about 0.1 s when a large HTML panel opened for the first time. Later openings were clean.
3. Fix: show the panel once at opacity .004 while the page loads (class `warm`), so its first drawing is not in the middle of a flight.

Rule: never fix a stutter seen once. Fix the one that repeats in the same place.
