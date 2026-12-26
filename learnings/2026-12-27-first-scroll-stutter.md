# The stutter on the first scroll

Two faults, both invisible to the tests that said 60 fps.

1. **Load blocked the page.** The speed test waited 3 seconds before scrolling, so preparation was always over. A finger scroll 0.3 to 1.2 s after load, processor slowed 4x, showed freezes of 330 to 500 ms: waiting on shader compilation and sending the whole room picture to the graphics chip at once. Now shaders compile in parallel and are only asked for when done, the picture is decoded once off the main thread and sent in eight strips, app screens wait for a pause in scrolling, and a visitor who scrolled early glides to their place.
2. **The camera path had a kink on iPhones.** Its height was a stack of `min` and `max` limits. When the window is taller than its smallest size (Safari with the address bar hidden) one limit held it still for 30 px, sped it up, then handed over with a sudden drop in speed. Now it is one curve tied to the zoom, starting with the first pixel, from exactly where the page's own picture sits.

- Test what a visitor does: scroll the moment the page appears.
- Emulated phones have no address bar, so `svh` equals `lvh`. To test that case, serve a copy of the build with `svh` scaled to 89% of the window.
- `createImageBitmap(img, crop)` on an image element decoded the whole picture for every strip. Make one bitmap first, then crop that.
- Open: a single stall near 190 ms in about one scroll in four with the processor slowed 4x, also in 3.1.0. Not caught in six profiled runs.

Later the same day, a third cause: the first layout of the whole long page came in one block, 300 to 540 ms with the processor slowed 4x. Far sections now use `content-visibility: auto` while loading and are laid out one at a time in quiet moments. Left on for good, it made the Work link land 366 px off on phones. One clean run proves little here: it took ten repeated loads to see the spread.
