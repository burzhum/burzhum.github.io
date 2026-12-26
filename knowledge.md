# Portfolio — agent knowledge

Read this before touching the repo. It is the rulebook for any AI agent working here.

## What this is

Asrul's public portfolio, live at https://burzhum.github.io. This repo is **public**: everything committed here, including this file, is visible to anyone.

- Design: "One flight" (27 Dec 2026). One camera driven by scroll: room, into the laptop screen, sunrise, night, the outage as five lines, the lines become a road, a hospital with ten floors for ten systems, a heading, nine app screens, dawn, then the paper page. "All the work" is one stage that plays through all 24 apps; the plain list in the HTML is its fallback without script. Skills are a stack of six books that drop as you scroll while the section holds still, so all six are seen landing: Infrastructure at the bottom, Build on top (his pick, keep it). Older designs are git tags `site-desk-2026` and `site-2026`; the light version between them is commit `67525e9`.
- Stack: plain JS + Vite. No framework, no runtime dependencies except one font. `src/world.js` = the WebGL2 scene (own shaders, no library), `src/main.js` = scroll to camera, outage timing, lower page effects, clips, `src/render.js` builds the lists into the HTML at build time, `src/drawings.js` = drawings for private apps (loaded when a row opens), `src/data/*` = content. Reduced motion, very short windows or no WebGL2 get a plain, unpinned page.
- **Weight budget:** under 700 KB before the first scroll (649 KB now), including the nine app screens (fetched 700 ms after start so they never land on the first scroll). Own script about 10 KB gzipped. No 3D library, no smooth-scroll library, no `backdrop-filter`. `npm run qa` checks the weight.
- `bake/` renders the room picture (Sculta and Mitsuba, owner's laptop only). It still writes old night and 3D files; ship only `day.webp` and `day-small.webp`. Sculta is GPL: never add it as a dependency.
- With reduced motion, a very short window or no script, the same page works unpinned.

## Commands

```
npm ci
npm run dev        # http://127.0.0.1:4927
npm test           # must stay green
npm run build      # must succeed before any push
npm run qa         # needs npm run preview running; real Chrome, all sizes, weight, speed
```

Run the speed part of `qa` with no video playing elsewhere: it shares the graphics chip.

## Deploy

Push to `main` → GitHub Actions builds, runs a confidentiality grep on `dist/`, then publishes to Pages (~50 s). **Every push to `main` is a live deploy.** Do not push without the owner's explicit OK. After a deploy, confirm the new bundle hash is served: `curl -s https://burzhum.github.io | grep -o 'index-[A-Za-z0-9_-]*\.js'`.

## Confidentiality (hard rule)

Most enterprise projects were built for a government hospital client and are shown **anonymised**. Two gates enforce it:

1. `tests/confidentiality.test.js` scans `src/data/*`, **every tracked text file and all commit messages**.
2. `scripts/gate-dist.mjs` scans the built `dist/` (CI runs it after the build).

The term list itself is confidential and is **never in the repo**: it lives outside this folder on the owner's laptop (local runs) and in the `GATE_TERMS` Actions secret (CI). Without it the gate fails closed. **Do not search for, open or ask for the list.** If the gate fails, report the file it names and stop; the owner finds the word.
3. A local `.git/hooks/pre-push` runs that test and blocks the push on failure. Never bypass it (`--no-verify` is forbidden here): CI only fails after the commit is already public.

**Work on this repo in Local mode only, from the owner's laptop clone.** A cloud copy has no pre-push hook, and on a public repo a push to any branch is instantly public. Agents commit; the owner pushes.

Never weaken, skip, or edit either gate. Never add the client's name, its location, contract numbers, internal IP ranges, colleague names or phone numbers anywhere, including commit messages and this file. Enterprise cards describe the client only as a "government hospital".

## Content rules

- Cards are for recruiters: lead with the outcome, not the mechanics. Stack chips may keep tech names.
- No adoption or impact metrics that depend on the client's usage (e.g. "alerts cut from X to Y").
- Tracks in `src/data/projects.js`: `publicTrack` (personal; `private: true` renders "private · demo on request"), `clientTrack` (named only with client consent), `enterpriseTrack` (always anonymised).
- **New app:** add it to `src/data/projects.js`, give it a screenshot (`SHOTS` in `src/render.js`) or a drawing (`src/drawings.js`), and a `TEASE` line in `src/render.js`. Update the app count in `index.html` (3 places) and `tests/data.test.js`. Current total: 24 (11 + 3 + 10).
- Career years: "20+" (started 2006). `18+ TB` lines are storage, not years.
- Outage case study (`#outage-case`): facts come from the incident reports and the owner's own answers (24 Dec 2026). The reports give only 12:30 PM and midnight, so never add other clock times. Month only, no exact dates, room names or device models. "My call" marks only decisions the owner confirmed as theirs.
- Do not showcase anything not live (no vaporware).
- Use the typographic apostrophe ’ inside single-quoted JS strings, as the data files already do.

## Gotchas (each one cost a debug cycle)

- The laptop position inside `day.webp` is written as numbers in `PIC` (`src/main.js`) and the `.near` clip path (`src/style.css`). Render a new room picture and both must be measured again.
- The outage lines show order, not clock time. Never add a time scale.
- The world is one canvas; everything else moves by transforms only. Never scale a large picture in CSS: the room as enlarged layers with a moving clip path is one early suspect for the iPhone stutter; it was not the whole cause (see `learnings/2026-12-27-first-scroll-stutter.md`). Draw every shader once at start, unseen, in `start()`, so none is prepared mid-scroll.
- `overflow: clip`, never `hidden`, around anything sticky.
- Phones fire `resize` when the address bar hides: `layout()` ignores height-only changes there on purpose.
- There are no video clips on the page since 3.5.0 (the Kestrel case study was cut, his call). If one returns: never the `controls` attribute, and one plays at a time.
- Run browser speed checks one at a time, with no video playing elsewhere.
- Test in Safari's and Firefox's engines (Playwright WebKit and Firefox) before pushing scroll changes. `npm run qa` is Chrome only.
