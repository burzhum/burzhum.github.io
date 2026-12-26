# Portfolio — agent knowledge

Read this before touching the repo. It is the rulebook for any AI agent working here.

## What this is

Asrul's public portfolio, live at https://burzhum.github.io. This repo is **public**: everything committed here, including this file, is visible to anyone.

- Design: "Sit at my desk" (Dec 2026). A rendered room with glass windows floating around a laptop, then the same desk carries on below it (`#surface`): one Kestrel job crosses the wood as you scroll, the apps lie on it as photo prints, and the career is an open notebook. The previous design is git tag `site-2026`.
- Stack: plain JS + Vite + three.js. No framework. `src/room.js` = the 3D room and windows, `src/main.js` = page behaviour, `src/drawings.js` = the small drawings for apps without a public screen, `src/data/*` = career, skills and projects.
- `bake/` models and renders the room picture (Sculta and Mitsuba, owner's laptop only, set `SCULTA` to the program path). Ship only the exported files in `public/room`. Sculta is GPL: never add it as a dependency.
- `bake/desk.py` makes the seamless wood for `#surface` (`public/room/desk.webp`) from the room's walnut texture; the command is at the top of the file.
- Without 3D graphics, or with `?flat`, the same page works as plain panels.

## Commands

```
npm ci
npm run dev        # http://127.0.0.1:4927
npm test           # must stay green
npm run build      # must succeed before any push
npm run qa         # needs npm run preview running; real Chrome, all sizes, keyboard, links, speed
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
- **New app:** add it to `src/data/projects.js`, give it a screenshot (`SHOTS` in `src/main.js`) or a drawing (`src/drawings.js`), and a `TEASE` line. Update the app count in `index.html` (3 places) and `tests/data.test.js`. Current total: 24 (11 + 3 + 10).
- Career years: "20+" (started 2006). `18+ TB` lines are storage, not years.
- Outage case study (`#outage-case`) and the desk replay: facts come from the incident reports and the owner's own answers (24 Dec 2026). The reports give only 12:30 PM and midnight, so never add other clock times. Month only, no exact dates, room names or device models. "My call" marks only decisions the owner confirmed as theirs.
- Do not showcase anything not live (no vaporware).
- Use the typographic apostrophe ’ inside single-quoted JS strings, as the data files already do.

## Gotchas (each one cost a debug cycle)

- `overflow: hidden` plus rounded corners on an element placed in 3D makes clicks fall through it. Round the image or video itself.
- Use `overflow: clip`, not `hidden`, on the stage: focus can scroll a hidden container and slide the text off its glass.
- Never nest CSS 3D layers (no `CSS3DRenderer`): it breaks in Safari. Each window gets one worked-out transform in `placeHtml()`, plain 2D on phones.
- Desktop menu = the row of small screens, always visible; Kestrel takes the open project's place in it. The icon dock is for phones only.
- Run browser checks that use the graphics chip one at a time: in parallel the page thinks the machine is slow and drops to the plain view.
- Test in Safari's and Firefox's engines (Playwright WebKit and Firefox) before every push that touches the desk. `npm run qa` is Chrome only.
- Clips: never use the `controls` attribute. `loop` alone is not enough: Safari's engine can stop at the end, so `main.js` restarts them (`v.want`).
- Desk clips (`*-s.mp4`) are 12 fps footage stored at 60 fps on purpose. A low-rate video slows the whole page to 30 fps.
- The Kestrel job (`.job`) is pinned and moved by scroll only on windows at least 1000 x 560 with motion allowed; everywhere else it is a plain stack. Its stops are `PATHS` in `src/main.js`. After moving one, check short, wide and 1000 px windows: positions follow the width, sizes follow the height.
- Only the clip being talked about plays while the job is pinned (`v.aside`). Two clips decoding at once dropped the scroll to 36 fps.
- `#surface` is dark; anything on paper needs the `.paper` colours or its text disappears into the wood.
- Details: `learnings/2026-12-17-spatial-desk-traps.md`.
