# A camera move without a 3D engine

**Problem.** The 3D desk felt heavy. Measured live: 2,258 KB before the first scroll, 4 MB by the end, and on a processor slowed 4x the scroll ran at 51 fps with a worst frame of 211 ms.

**What worked.** One room picture shown twice. The second copy is cut to the laptop outline and scales faster than the wall behind it, which reads as real depth. It always covers its own original, so nothing has to be painted in behind it. The laptop screen is a crisp SVG sized for the end of the move and scaled down at the start, so it is sharp when it fills the window. Zoom is interpolated as a power (`s0 * (s1 / s0) ** e`), which looks like steady forward travel; a straight blend looks like it slows down.

**Outage chart.** Draw the whole path once and slide it behind a fixed window. The line appears to draw itself, at the cost of one transform per frame.

**Traps.**
- `margin: auto` on a child inside a centred flex column eats all the free space and pins the rest to the top.
- Moving labels that can share a height need their size and right edge checked at 360 px, not only 390.
- Seven headless Chromes at once dropped a DevTools connection and Node ended the run early. A QA run without its last line did not pass. Three at a time is stable.
