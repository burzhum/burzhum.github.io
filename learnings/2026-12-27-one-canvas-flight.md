# One canvas instead of enlarged page layers

- Symptom: stutter on an iPhone when the scroll starts. Chrome with a slowed processor showed 60 fps, so that test did not predict the phone.
- Suspected cause (reasoned from layer sizes, not measured on the phone): two room pictures at 2592x1584 CSS px, 7776x4752 at 3x, plus a moving clip path.
- Change: the room is a texture in one WebGL2 canvas, sized to the window. All shaders are drawn once at start and the app screens upload one at a time before the scroll reaches them.
- Trap: the room drew nothing, with no WebGL error. A uniform was `NaN`. Logging uniform values found it in one run.
- Trap: a sticky canvas with a negative margin overran its container. An absolute wrapper with the sticky canvas inside ends where the journey ends.
