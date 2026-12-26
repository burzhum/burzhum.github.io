// Built by Asrul H.
// Scroll moves one camera through one world (world.js). This file decides where it stands, and handles the smaller effects below. The page is complete without any of it.
import { world, laneY, STEP, ROAD, HOSPITAL, TAN } from './world.js'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const root = document.documentElement
const clamp = v => Math.min(1, Math.max(0, v)), range = (v, a, b) => clamp((v - a) / (b - a)), smooth = v => v * v * (3 - 2 * v), mix = (a, b, v) => a + (b - a) * v
const away = v => v * (.8 + v * (1.4 - 1.2 * v)) // moves with the very first pixel, comes to rest softly

/* the outage: height is the only scale, up is working and down is not. Left to right is order, not clock time. One letter per step: weak or unsteady, down (x), cut off, back (o) */
const LANES = [['Patient records', 'wxxooo', 3.5], ['Emergency', 'wxccco', 5.12], ['Pathology', 'wxccco', 5.27], ['Imaging', 'wxccwo', 5.45], ['Critical care', 'wxccwo', 5.6]]
const SAYS = { w: 'unsteady', x: 'down', c: 'cut off', o: 'working' }
function level(n, u) {
  const [, faults, back] = LANES[n], v = Math.min(u, 1), shaky = 1 - range(v, .1, 1) * .14 * (1 + Math.sin(v * 31 + n * .1) * Math.sin(v * 17))
  if (u < 1) return shaky
  const fall = shaky * (1 - smooth(range(u, 1, 1.14)))
  const tries = faults[4] === 'w' ? [4.1, 4.55].reduce((a, t) => a + .75 * (smooth(range(u, t, t + .14)) - smooth(range(u, t + .3, t + .38))), 0) : 0
  return Math.max(fall, tries, smooth(range(u, back, back + .2)))
}
const riders = LANES.map(([name]) => { const li = document.createElement('li'), b = document.createElement('b'), i = document.createElement('span'); b.textContent = name; li.append(b, i); $('.riders').append(li); return { li, i } })

const top = $('#top'), run = $('.run'), ward = $('.ward-run'), tour = $('.tour'), tourHead = $('.tour-head div'), wardWords = $('.ward-run .words'), journey = $('#journey'), h1 = $('h1'), intro = $('.intro'), roomBox = $('.room'), canvas = $('#world')
const stages = $$('.stages li'), floors = $$('.floors li'), stops = $$('.stops li')
/* show one item of a list; touches the page only when the step changes */
const pick = (list, n) => { if (list.n !== n) { list.n = n; list.forEach((li, i) => { li.classList.toggle('now', i === n); li.inert = list === stops && i !== n }) } }
const upTo = (list, n) => { if (list.n !== n) { list.n = n; list.forEach((li, i) => li.classList.toggle('on', i < n)) } }

const moves = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 480px)'), touch = matchMedia('(pointer: coarse)').matches
let G, L, catching = false, rest = 0, y = 0, kept = -1, due = 0, seenW = 0, then = 0, slow = 0, fine = 0, coarse = false, dpr = Math.min(devicePixelRatio, 2)
const screens = stops.map(() => ({ at: [0, 0, 0, 0] }))

/* everything measured once per layout: where the page is when each part starts and ends, and where the camera stands for it */
function measure() {
  const vw = root.clientWidth, vh = top.firstElementChild.clientHeight, H = canvas.clientHeight, slim = vw < 760, a = vw / H, at = e => e.getBoundingClientRect().top + scrollY
  const span = e => [at(e), at(e) + e.offsetHeight - vh]
  const r = roomBox.getBoundingClientRect(), base = at(top), roof = r.top + scrollY - base, side = r.left
  const s0 = Math.max((vw - 2 * side) / 2592, (H - roof) / 1584), s1 = Math.max(vw / 312, H / 214), cy0 = roof + (H - roof - 1584 * s0) * .83 + 1057 * s0 // exactly where the page's own picture sits, so the swap cannot be seen
  const wide = slim ? .9 : .48, d = Math.max(9.6 / wide / (2 * TAN * a), 6 / .5 / (2 * TAN)), h = Math.max(46, 30 / .9 / (2 * TAN * a))
  L = { vw, vh, H, slim, a, roof, side, s0, s1, cy0, d, gap: GAP, top: span(top), run: span(run), ward: span(ward), tour: [span(tour)[0] + vh * .45, span(tour)[1]], end: at(journey) + journey.offsetHeight - vh }
  const cam = (x, y, z, yaw, sx, sy) => ({ x, y, z, yaw, sx, sy }), drop = (H - vh) / H // the canvas is taller than the smallest phone window; keep things centred in what is always visible
  L.vista = cam(-86, 5.2, 0, 0, 0, slim ? -.2 : -.08)
  L.across = u => cam(u * STEP, 3.8, 22.6, -Math.PI / 2, slim ? 1 - 416 / vw : .4, .4 + drop)
  L.ward0 = cam(HOSPITAL - h, 5, 2, Math.atan2(-22, h), slim ? 0 : .34, slim ? .5 : .06); L.ward1 = cam(HOSPITAL - h * .86, 6, 2, Math.atan2(-22, h * .86), slim ? 0 : .36, slim ? .5 : .04)
  L.stop = screens.map(({ at: [x, y, z, w] }) => cam(x - Math.cos(w) * d, y, z - Math.sin(w) * d, w, slim ? 0 : .32, (slim ? .34 : .2) + drop))
  L.dawn = cam(LAST + 34, 9, 0, 0, 0, -.05)
}
/* the row of screens: left, right, left, each turned towards the road. Spaced for the widest camera distance so no screen hides the next */
const GAP = innerWidth < 760 ? 34 : 22, LAST = HOSPITAL + 62 + GAP * (stops.length - 1)
screens.forEach((q, i) => { const s = i % 2 ? -1 : 1; q.at = [HOSPITAL + 62 + i * GAP, 4.6, s * 6.4, s * .35] })
const blend = (a, b, t, z = t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, z), yaw: mix(a.yaw, b.yaw, z), sx: mix(a.sx, b.sx, t), sy: mix(a.sy, b.sy, t) })

function draw(time) {
  const { vw, vh, H, slim, roof, side, s0, s1, cy0 } = L, s = { time, day: 1, head: 1e4, lit: 0, glow: 0, sink: 0, thin: 1, room: null }
  const p = range(y, ...L.top), between = range(y, L.top[1], L.run[0]), r = range(y, ...L.run), w = range(y, ...L.ward), t = range(y, ...L.tour), out = range(y, L.tour[1], L.end)
  /* the room: the laptop comes forward faster than the wall, and its screen grows into the window */
  if (p < .74) {
    const open = away(range(p, 0, .4)), e = away(range(p, 0, .7)), settle = smooth(range(p, .5, .74)), edge = side * (1 - open), lid = roof * (1 - open)
    const near = s0 * (s1 / s0) ** e, back = s0 * (s1 / s0) ** (e * .8)
    const cy = mix(cy0, H / 2, (back - s0) / (s0 * (s1 / s0) ** .8 - s0)), bw = 326 * near, bh = 217 * near
    s.room = { cx: vw / 2, cy, near, back, frame: [edge, lid, vw - edge, H + 60], round: 28 * (1 - open) + 1.5, box: [mix(vw / 2 - bw / 2, 0, settle), mix(cy - bh / 2, 0, settle), mix(bw, vw, settle), mix(bh, H, settle)] }
    h1.style.transform = `translate3d(0, ${-open * roof * .5}px, 0)`
  }
  const words = range(p, .72, .84) * (1 - range(y, L.top[1] + vh * .12, L.top[1] + vh * .4)); intro.style.opacity = words; intro.style.transform = `translate3d(0, ${(1 - smooth(range(p, .7, .86))) * 40}px, 0)`
  /* where the camera stands */
  const u = mix(.12, 5.98, r)
  if (y < L.run[0]) { const v = { ...L.vista, x: L.vista.x + p * 10 }, k = smooth(range(between, .1, 1)); s.cam = blend(v, L.across(.12), k); s.day = 1 - smooth(range(between, .04, .5)); s.sink = 60 * smooth(range(between, .2, .62)); s.head = .12 * STEP; s.glow = smooth(range(between, .3, .8)) }
  else if (y < L.run[1]) { s.cam = L.across(u); s.day = 0; s.sink = 60; s.head = u * STEP; s.glow = 1 }
  else if (y < L.ward[0]) { const k = range(y, L.run[1], L.ward[0]); const go = range(k, 0, .5); s.sink = 60 * (1 - smooth(range(k, .34, .6))); s.cam = blend(L.across(u), L.ward0, smooth(go), smooth(range(go, 0, .8))); s.day = 0; s.glow = 1 - .8 * smooth(range(k, .03, .16)) * (1 - smooth(range(k, .84, .97))); s.head = mix(u * STEP, 420, k ** 2) }
  else if (y < L.tour[0]) { const k = range(y, L.ward[1], L.tour[0]); s.cam = k ? blend(L.ward1, L.stop[0], smooth(k ** .7)) : blend(L.ward0, L.ward1, w); s.day = 0; s.glow = 1 }
  else if (y < L.tour[1]) { const f = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f)), k = f - i; s.cam = blend(L.stop[i], L.stop[i + 1], mix(k, smooth(range(k, .22, .78)), .86)); s.day = 0; s.glow = 1 }
  else { const k = smooth(range(out, 0, .9)); s.cam = blend(L.stop.at(-1), L.dawn, k, smooth(range(out, 0, .5))); s.day = smooth(range(out, .15, .75)); s.glow = 1 - .75 * s.day }
  if (slim && y > L.run[1]) s.glow *= 1 - .8 * range(y, L.ward[0] - vh, L.ward[0]) + .25 * range(y, L.ward[1], L.tour[0]) // on a phone the road runs under the words
  s.lit = range(w, .04, .9) * 10.2 + (y > L.ward[1] ? 1 : 0)
  G.draw(s)
  /* words that follow the picture */
  const on = y > L.run[0] - 2 && y < L.run[1] + 2; $('.riders').style.opacity = on ? 1 : 0
  if (on) {
    const at = Math.min(5, Math.floor(u)), x = Math.min(s.head, ROAD)
    riders.forEach(({ li, i }, n) => {
      const l = level(n, u), f = LANES[n][1][at], say = f === 'o' && l < .9 ? 'waiting' : SAYS[f], q = G.at(x, laneY(n, l), (n - 2) * .5)
      li.style.transform = `translate3d(${q[0]}px, ${q[1]}px, 0)`; if (i.textContent !== say) { i.textContent = say; li.dataset.s = say }
    }); pick(stages, at)
  }
  const leave = range(y, L.ward[1], L.tour[0]); wardWords.style.opacity = 1 - range(leave, ...slim ? [.02, .12] : [.16, .3]) // the building passes behind these words, so they hand over before it does
  tourHead.style.opacity = range(leave, ...slim ? [.02, .1] : [.16, .28]) - range(y, L.tour[0] - vh * .5, L.tour[0] - vh * .42)
  upTo(floors, Math.floor(s.lit)); pick(stops, y > L.tour[0] - vh * .47 && out < .25 ? Math.round(t * (stops.length - 1)) : -1)
  return p > .5 // the world is alive once you are in it; the still room sleeps
}

/* the screens' pictures: fetched when the page has settled, decoded off the main thread, handed over with a pause between, so none of it lands on the first scroll */
async function fetchScreens() {
  for (const [i, li] of stops.entries()) {
    try { const b = await createImageBitmap(await (await fetch($('img', li).dataset.src)).blob()); do await new Promise(r => setTimeout(r, 60)); while (G && performance.now() - rest < 250 && scrollY < L.run[0]); if (!G) return; // never during the opening move
      G.screen(i, b); b.close(); kept = -1; queue() } catch { /* the panel stays plain, its words are there */ }
  }
}

/* ---------- smaller effects under the world: transforms only ---------- */
const shots = $('.shots'), desk = $('.desk'), phone = $('.phone'), paper = $('.report'), pulse = $('.pulse'), pulseIn = $('.pulse svg'), dot = $('.pulse i'), career = $('#career'), foot = $('footer'), shelf = $('#skills'), books = [...shelf.children], hills = $$('footer > svg')
let drawn = false
function below() {
  if (G && L && scrollY < L.end - L.vh * .8) return // nothing here is near yet, and asking would lay it all out
  if (!drawn) { drawn = true; drawPulse() }
  const vh = innerHeight, a = shots.getBoundingClientRect(), c = career.getBoundingClientRect(), f = foot.getBoundingClientRect(), s = shelf.getBoundingClientRect() // read all, then write
  if (a.top < vh * 1.3 && a.bottom > -vh) {
    const k = smooth(range(a.top, vh, vh * .22)), m = smooth(range(a.top, vh * .7, vh * .08)), n = 1 - k
    desk.style.transform = n ? `perspective(1400px) translate3d(0, ${n * 60}px, 0) rotateX(${n * 48}deg) scale(${.82 + k * .18})` : ''
    phone.style.transform = m < 1 ? `translate3d(${(1 - m) * -40}px, ${(1 - m) * 70}%, 0) rotate(${(1 - m) * -14}deg)` : ''
    paper.style.transform = m < 1 ? `translate3d(${(m - 1) * 70}%, ${(1 - m) * 12}%, 0) rotate(${(m - 1) * 9}deg)` : ''
  }
  if (c.top < vh && c.bottom > -vh) { const at = clamp((vh * .62 - c.top) / c.height) * c.height; pulse.style.transform = `translate3d(0, ${at - c.height}px, 0)`; pulseIn.style.transform = `translate3d(0, ${c.height - at}px, 0)`; for (const li of career.children) li.classList.toggle('lit', li.offsetTop < at) }
  /* books drop onto the stack, bottom one first; each speeds up as it falls and straightens as it lands */
  if (s.top < vh * 1.2 && s.bottom > -vh) { const done = Math.max(vh * .42, vh - s.height + 8), p = range(s.top, done + vh * .56, done); books.forEach((b, i) => { const k = range(p, i * .13, i * .13 + .35) ** 2, up = 1 - k; b.style.opacity = Math.min(1, k * 5); b.style.transform = up ? `translate3d(0, ${-up * 110}px, 0) rotate(${up * (i % 2 ? 5 : -5)}deg)` : '' }) }
  if (f.top < vh) { const k = clamp((vh - f.top) / Math.min(vh, f.height)); hills.forEach((s, i) => { s.style.transform = `translate3d(0, ${(1 - k) * (18 + i * 26)}%, 0)` }) }
}
/* the career line: straight down, with a heartbeat at every job */
function drawPulse() {
  const h = career.offsetHeight; let d = 'M20 0'
  for (const li of career.children) { const y = li.offsetTop + 34; d += `V${y - 14}l-6 5 24 7-34 8 20 6-4 4V${y + 18}` }
  pulse.style.height = `${h}px`; pulseIn.setAttribute('height', h); pulseIn.innerHTML = `<path d="${d}V${h}"/>`
}

/* ---------- one loop. Runs while the world is in view and alive, sleeps otherwise ---------- */
function frame(now) {
  due = 0; if (!moves.matches) return
  const dt = now - then, step = Math.min(dt, 34); then = now // after a sleep the gap is long; that must not become a jump
  if (G && L) {
    const goal = scrollY, inside = goal < L.end + L.vh
    if (Math.abs(goal - y) < .4) catching = false
    y = touch && !catching || Math.abs(goal - y) > L.vh * 3 || Math.abs(goal - y) < .4 ? goal : mix(y, goal, 1 - Math.exp(-step / 70)) // a mouse wheel moves in jumps, a finger does not
    if (inside) {
      let alive = true; if (y !== kept || alive) alive = draw(now / 1000); kept = y
      if (alive || y !== goal) queue()
      /* slow graphics: draw fewer pixels, once or twice, never more */
      if (dt < 100 && alive) { slow = dt > 21 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && fine < 2) { fine++; slow = 0; coarse = true } }
      if (coarse && now - rest > 250) { coarse = false; dpr *= .72; G.size(L.vw, L.H, dpr); draw(now / 1000) } // only between scrolls: changing size mid-move is itself a stutter
    }
  }
  below()
}
const queue = () => { due ||= requestAnimationFrame(frame) }
function plain() { G = null; root.classList.remove('moving') }
async function start() {
  if (!moves.matches) return plain()
  const img = $('.room img')
  try {
    canvas.style.opacity = 0; const w = await world(canvas, { level, screens, last: LAST }); if (!w) return plain()
    w.lost(e => { e.preventDefault(); plain() }); await img.decode(); await w.room(img); await document.fonts.ready; G = w
    root.classList.add('moving'); measure(); G.size(L.vw, L.H, dpr)
    G.draw({ cam: L.stop[0], day: .5, head: 1e4, lit: 5, time: 0, glow: 1, sink: 0, thin: 1 }); await new Promise(requestAnimationFrame) // unseen: uses every shader once, so none is prepared mid-scroll
  } catch (e) { console.info('Plain page:', e.message); return plain() }
  layout(); if (scrollY < L.vh * 3) { y = 0; catching = true; draw(0); queue() } // someone already scrolling glides to where they are
  canvas.style.opacity = ''; roomBox.style.visibility = 'hidden'
  setTimeout(fetchScreens, 700)
}
function layout() {
  seenW = innerWidth; drawn = false
  if (G) { root.classList.toggle('moving', moves.matches); measure(); G.size(L.vw, L.H, dpr); y = scrollY; kept = -1; if (moves.matches) draw(performance.now() / 1000) }
  queue()
}
addEventListener('scroll', () => { rest = performance.now(); queue() }, { passive: true })
addEventListener('resize', () => { if (innerWidth !== seenW || !touch) layout() }) // phones resize when their address bar hides; that must not move anything
new ResizeObserver(() => { if (G && L && Math.abs(journey.getBoundingClientRect().bottom + scrollY - L.vh - L.end) > 2) layout() }).observe(journey)
moves.addEventListener('change', () => location.reload())
/* the far sections were skipped while loading (style.css). Lay them out one at a time in quiet moments, or all at once for a menu link, which has to know where to land */
const far = $$('#kestrel-case, #work, #me'), layOut = e => { e.style.contentVisibility = 'visible' }
$$('a[href^="#"]').forEach(a => a.addEventListener('click', () => far.forEach(layOut)))
start().finally(async () => { for (const e of far) { do await new Promise(r => setTimeout(r, 200)); while (performance.now() - rest < 250 && scrollY < innerHeight * 3); layOut(e) } })

/* ---------- clips: one at a time, phone first, then the manager's screen. Loaded only when seen ---------- */
const clips = [phone, desk], pause = $('#clips'), inView = new Set()
let on = null, want = matchMedia('(prefers-reduced-motion: no-preference)').matches && !navigator.connection?.saveData
const name = () => { pause.textContent = want ? 'Pause the clips' : 'Play the clips' }
function playNext(after) {
  const list = clips.filter(v => inView.has(v)); on?.pause(); on = null
  if (!want || !list.length) return
  on = list[(list.indexOf(after) + 1) % list.length]; on.src ||= on.dataset.src; if (on.ended) on.currentTime = 0
  on.play().catch(e => { if (e.name === 'NotAllowedError') { want = false; name() } })
}
const watch = new IntersectionObserver(es => { es.forEach(e => inView[e.isIntersecting ? 'add' : 'delete'](e.target)); if (!on || !inView.has(on)) playNext(on) }, { threshold: .35 })
clips.forEach(v => { watch.observe(v); v.addEventListener('ended', () => playNext(v)) })
pause.hidden = false; name(); pause.addEventListener('click', () => { want = !want; name(); if (want) playNext(clips[1]); else on?.pause() })

/* headings and blocks rise once as they arrive */
const arrive = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); arrive.unobserve(e.target) } }), { rootMargin: '0px 0px -8%' })
if (moves.matches) $$('.rise').forEach(e => { e.classList.add('wait'); arrive.observe(e) })

/* all the work on one stage: the list below becomes a set of names, and the stage plays through them until the visitor picks one. Without script the plain list stays */
const work = $('#work'), rows = $$('details.row', work), stage = document.createElement('div'), deck = document.createElement('div'), names = document.createElement('div'), hold = document.createElement('button')
let shown = -1, timer = 0, playing = matchMedia('(prefers-reduced-motion: no-preference)').matches, near = false, over = false
deck.className = 'deck'; names.className = 'names'; stage.className = 'stage'; hold.className = 'plain'; hold.type = 'button'
const tabs = []
for (const group of $$('section', work)) {
  const box = document.createElement('div'), list = document.createElement('ul'); box.append($('h3', group), list); names.append(box)
  for (const d of $$('details', group)) { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = $('h4', d).textContent; b.addEventListener('click', () => { stop(); show(rows.indexOf(d)) }); li.append(b); list.append(li); tabs.push(b) }
  group.hidden = true
}
async function show(n) {
  if (n === shown) return
  shown = n; tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === n))
  const d = rows[n], open = $('.open', d).cloneNode(true), [picture, story] = open.children, card = document.createElement('div'), h = document.createElement('h4'), tease = document.createElement('p'), more = document.createElement('details'), label = document.createElement('summary')
  card.className = 'card'; h.textContent = tabs[n].textContent; tease.textContent = $('summary span', d).textContent; label.textContent = 'What it does'; $('img', picture)?.setAttribute('loading', 'eager')
  const go = $('p:last-child:has(a)', story); more.append(label, story); more.addEventListener('toggle', () => { if (more.open) stop() }); card.append(picture, h, tease, more); if (go) card.insertBefore(go, more)
  if (d.dataset.app) { const { drawings } = await import('./drawings.js'); if (shown !== n) return; picture.innerHTML = `<svg viewBox="0 0 320 200" aria-hidden="true">${drawings[d.dataset.app]}</svg>`; picture.classList.add('play') }
  stage.replaceChildren(card); const next = $('img', rows[(n + 1) % rows.length]); if (next) new Image().src = next.src
}
function tick() { clearTimeout(timer); const run = playing && near && !over; deck.classList.toggle('playing', run); if (run) timer = setTimeout(() => { show((shown + 1) % rows.length); tick() }, 3200) }
function label() { hold.textContent = playing ? 'Pause' : 'Play them all' }
function stop() { playing = false; label(); tick() }
hold.addEventListener('click', () => { playing = !playing; label(); tick() })
stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = true; tick() } }); stage.addEventListener('pointerleave', () => { over = false; tick() })
names.append(hold); deck.append(names, stage); work.append(deck); label(); show(0)
new IntersectionObserver(([e]) => { near = e.isIntersecting; tick() }, { threshold: .3 }).observe(deck)
const early = new IntersectionObserver(([e]) => { if (e.isIntersecting) { early.disconnect(); import('./drawings.js') } }, { rootMargin: '150% 0px' }); early.observe(deck) // so the first drawing is there when its turn comes
