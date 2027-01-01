# Real buttons over 3D units

## Problem
30 small units in a 3D rack had to be clickable, keyboard reachable and readable by a screen reader, without moving 30 page elements every frame.

## Approach
1. Draw all the labels into one canvas texture, laid out exactly like the rack front. Each unit is one instance that shows its own part of that texture.
2. Put one HTML container over the canvas, 1000 px wide, with a plain `<button aria-label>` for each unit at the same layout position.
3. Give the container a single `matrix3d`: screen scale x projection x inverse camera x rack matrix x pixels-to-metres. CSS does the perspective divide, so all 30 buttons line up with one style change.
4. Use `camera.projectionMatrix` after `setViewOffset` and `camera.zoom`, and keep the clip-space z row, because a matrix that cannot be inverted is not clickable.
5. Prove it: click the centre of every button's rectangle with a real mouse event and compare the opened story with the button's label.

## Reusable rule
When many flat things in a 3D scene need to be real controls, overlay one container with the plane's full matrix instead of projecting each control.
