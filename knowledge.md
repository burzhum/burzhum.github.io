# Portfolio — agent knowledge

Read this before touching the repo. It is the rulebook for any AI agent working here.

## What this is

Asrul's public portfolio, live at https://burzhum.github.io. This repo is **public**: everything committed here, including this file, is visible to anyone.

- Design: "Four pillars" (31 Dec 2026). One 3D data centre, one unbroken trip driven by scroll: the name, Network (clear a locked switch), Security (follow an alert to the firewall), Storage (clean a shared drive, then the ransomware it stopped), the December 2025 outage as four calls, Data Centre, 20 years, Contact. No metaphors, no people, made-up data on every screen. The older designs are git tags `site-flight-2026`, `site-desk-2026` and `site-2026`.
- Stack: plain JS + Vite + three.js. `index.html` = all the text, `src/main.js` = the scene, `src/style.css`, `src/type-3d.json` = letters for the 3D words. Without WebGL the page is plain readable sections. With reduced motion the view jumps between chapters.
- The app rack (chapter 5) is built from the `#apps` list in `index.html`: one `<article>` = one unit, `data-big` fills a row, `data-gap` leaves the next bay empty, page order = rack order. Add or edit an app there only.
- Past the data centre text the view is pulled into the app rack (`snap`, and the same into the storage rack from the email button and to each year in the career ride, see `YEARS`), and `boom` counts the seconds since it locked in: it drives the camera kick, the rattle and shockwave in the rain shader and the light down the units. Reduced motion skips all of it.
- The page ends at the app rack the first time. It opens up after 4 seconds there, or at once with the Next button. An open app holds the scroll until it is closed.
- Scroll position `g` runs 0 to 7, one unit per chapter; `stage` is how much of it the visitor has unlocked. Everything in the outage follows `g` alone, so it plays the same both ways.

## Commands

```
npm ci
npm run dev        # http://127.0.0.1:4927
npm test           # must stay green
npm run build      # must succeed before any push
```

Measure speed alone: another window drawing the same page shares the graphics chip.

## Deploy

Push to `main` → GitHub Actions builds, runs a confidentiality grep on `dist/`, then publishes to Pages (~50 s). **Every push to `main` is a live deploy.** Do not push without the owner's explicit OK. After a deploy, confirm the new bundle hash is served: `curl -s https://burzhum.github.io | grep -o 'index-[A-Za-z0-9_-]*\.js'`.

## Confidentiality (hard rule)

Most enterprise projects were built for a government hospital client and are shown **anonymised**. Two gates enforce it:

1. `tests/confidentiality.test.js` scans the page, **every tracked text file and all commit messages**.
2. `scripts/gate-dist.mjs` scans the built `dist/` (CI runs it after the build).

The term list itself is confidential and is **never in the repo**: it lives outside this folder on the owner's laptop (local runs) and in the `GATE_TERMS` Actions secret (CI). Without it the gate fails closed. **Do not search for, open or ask for the list.** If the gate fails, report the file it names and stop; the owner finds the word.
3. A local `.git/hooks/pre-push` runs that test and blocks the push on failure. Never bypass it (`--no-verify` is forbidden here): CI only fails after the commit is already public.

**Work on this repo in Local mode only, from the owner's laptop clone.** A cloud copy has no pre-push hook, and on a public repo a push to any branch is instantly public. Agents commit; the owner pushes.

Never weaken, skip, or edit either gate. Never add the client's name, its location, contract numbers, internal IP ranges, colleague names or phone numbers anywhere, including commit messages and this file. The page describes the client only as "a 1,200-bed government hospital".

## Content rules

- First person, confident, never inflate a fact. No em dashes.
- Outage: facts come from the incident reports and the owner's own answers. Only 12:30 PM and midnight are known, so never add other clock times. Month only. The four calls are the ones the owner confirmed as theirs; keep the credit to the network team, on-site support and the hospital's own IT department.
- The monitoring was built after the outage. Never say it raised the outage alert.
- Ransomware: say contained. Keep the credit to endpoint protection and the team. No dates, PC names, users or drive names.
- Every device name, address and number on a screen is made up and labelled so.
- Contact is the CV request, LinkedIn and email. Never a phone number, never a CV download.

## Gotchas (each one cost a debug cycle)

- See `learnings/2026-12-31-scroll-3d-on-integrated-graphics.md` for speed, camera and stutter lessons.
- Over the moving canvas change only colour and opacity. Panels must come to rest flat and at true size.
- Anything readable that hangs in the room is hidden once the view is behind it, or it reads backwards.
- Test in Firefox first (the owner's browser), then Chromium and WebKit.
- The career ride ends in two neon boxes (`neon`, `lay6`, `neons` in `src/main.js`). They are 3D, placed from the window size; the left one fits the HTML text over it, so a longer text there needs a look at the box too.
- The impact is a 3D blast (`hit`, `heart`, `shell6`, `shards` in `src/main.js`): the wave is measured as distance in space, so it runs over floor and walls alike. The shell has no fill on purpose, so the screen never flashes. `endGeo` is the wall that closes the career ride.
- The rain on the floor always runs from the wall ahead to the visitor: `flow` is set per scene from `g`. A new scene that looks another way needs its own line there.
- The rabbit hole (`hatch`, `whisper`, `fall`, `PIT` in `src/main.js`): on click one picture of the canvas is taken and the `PIT` shader bends it, so the scene is not drawn during the fall. The HTML text is animated into the hole separately. It ends at Contact; Escape or a click skips to the end.
- Experience to Contact is one pull too (`site === 7`): the cables are reeled in, the letters fly in (`arrive`, `loose`) and light up one by one after the impact.
- Out of the rabbit hole (`spat`, `FLING`): the view tumbles out, the letters whirl out of the middle and the blast is green (`flare`) instead of gold.
