# A scroll scene that passed every check and still stuttered

**Problem:** the new pinned case study passed the full browser check, but scrolling through it ran at 36 fps. The speed check only measured the desk at the top of the page.

**Approach**
1. Measured scroll speed over the new section itself, not the page as a whole.
2. Slowed the processor 4x: the number did not move, so the page's own code was not the cause.
3. Switched off one suspect at a time: wood picture, shadows, videos. Only removing the videos brought back 60 fps.
4. The pinned scene kept two clips on screen, so both decoded at once. Now only the clip being talked about plays: 59 fps.

**Reusable rule:** measure speed on the part you changed, and do it before the long test run. When slowing the processor changes nothing, suspect video and graphics work, and remove one thing at a time.
