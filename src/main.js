// Built by Asrul H.
// Three jobs: fly into the laptop, run the outage lines, play one clip at a time. The page is complete without any of it.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const root = document.documentElement
const clamp = v => Math.min(1, Math.max(0, v)), range = (v, a, b) => clamp((v - a) / (b - a)), smooth = v => v * v * (3 - 2 * v), mix = (a, b, v) => a + (b - a) * v

/* ---------- the room: one picture, shown twice so the laptop can come forward faster than the wall ---------- */
const top = $('#top'), h1 = $('h1'), roomBox = $('.room'), far = $('.far'), near = $('.near'), dawn = $('.dawn'), intro = $('.intro')
const PIC = { w: 2592, cx: 1296, cy: 1057, below: 527, sw: 326, sh: 216 } // laptop screen inside day.webp: centre, picture left under it, size
let R
function measureRoom() {
  const vw = root.clientWidth, vh = $('.pin', top).clientHeight, side = Math.max(12, vw * .024)
  const y = h1.offsetTop + h1.offsetHeight + Math.max(20, vh * .045)
  const s0 = Math.max((vw - 2 * side) / PIC.w, (vh - y) / 1457), s1 = Math.max(vw / 312, vh / 214)
  R = { vw, vh, side, y, s0, s1 }
  dawn.style.width = `${PIC.sw * s1}px`; dawn.style.height = `${vh * 1.08}px`
}
function drawRoom(p) {
  const { vw, vh, side, y, s0, s1 } = R
  const open = smooth(range(p, 0, .3)), e = smooth(range(p, .04, .66)), settle = smooth(range(p, .58, .78))
  const edge = side * (1 - open), roof = y * (1 - open)
  const s = s0 * (s1 / s0) ** e, back = Math.max(s0 * (s1 / s0) ** (e * .8), (vw - 2 * edge) / PIC.w)
  const cy = Math.max(vh - PIC.below * back, Math.min(roof + PIC.cy * back, mix(vh - 400 * s0, vh / 2, smooth(range(p, 0, .5)))))
  const place = k => `translate3d(${vw / 2 - PIC.cx * k}px, ${cy - PIC.cy * k}px, 0) scale(${k})`
  roomBox.style.clipPath = `inset(${roof}px ${edge}px 0 round ${28 * (1 - open)}px ${28 * (1 - open)}px 0 0)`
  far.style.transform = place(back); near.style.transform = place(s)
  h1.style.transform = `translate3d(0, ${-open * y * .5}px, 0)`
  // the screen itself: locked to the laptop, then eased to fit the window once its frame has left the view
  const w = PIC.sw * s1, h = vh * 1.08, tall = mix(PIC.sh * s, h, settle), mid = mix(cy, h / 2, settle)
  dawn.style.transform = `translate3d(${vw / 2 - w / 2}px, ${mid - h / 2}px, 0) scale(${s / s1}, ${tall / h})`
  dawn.style.clipPath = p < .6 ? 'polygon(1.9% 0, 98.1% 0, 100% 100%, 0 100%)' : ''
  roomBox.style.visibility = p > .74 ? 'hidden' : ''
  const words = range(p, .68, .84); intro.style.opacity = words; intro.style.transform = `translate3d(0, ${(1 - smooth(words)) * 40}px, 0)`
}

/* ---------- the outage: five services as five lines. Height is the only scale: up is working, down is not. Left to right is order, not clock time ---------- */
const run = $('.run'), glass = $('.window'), svg = $('svg', glass), stages = $$('.stages li')
const LANES = [['records', 'Patient records'], ['emergency', 'Emergency'], ['pathology', 'Pathology'], ['imaging', 'Imaging'], ['critical', 'Critical care']]
/* one letter per step: weak or unsteady, down (x), cut off, back (o) */
const FAULTS = { records: 'wxxooo', emergency: 'wxccco', pathology: 'wxccco', imaging: 'wxccwo', critical: 'wxccwo' }
const SAYS = { w: 'unsteady', x: 'down', c: 'cut off', o: 'working' }
const BACK = { records: 3.5, emergency: 5.12, pathology: 5.27, imaging: 5.45, critical: 5.6 }
function level(k, u) {
  const v = Math.min(u, 1), shaky = 1 - range(v, .1, 1) * .14 * (1 + Math.sin(v * 31 + k.length * .03) * Math.sin(v * 17))
  if (u < 1) return shaky
  const fall = shaky * (1 - smooth(range(u, 1, 1.14)))
  const tries = FAULTS[k][4] === 'w' ? [4.1, 4.55].reduce((a, t) => a + .75 * (smooth(range(u, t, t + .14)) - smooth(range(u, t + .3, t + .38))), 0) : 0
  return Math.max(fall, tries, smooth(range(u, BACK[k], BACK[k] + .2)))
}
const riders = LANES.map(([k, name]) => { const li = document.createElement('li'), b = document.createElement('b'), i = document.createElement('span'); b.textContent = name; li.append(b, i); $('.riders').append(li); return { k, li, i } })
let T, shown = -1
const laneY = (n, l) => mix(T.h - 16 - (4 - n) * T.gap, 16 + n * T.gap, l)
function measureTrace() {
  const w = glass.clientWidth, h = glass.clientHeight, step = Math.max(300, w * .72); T = { w, h, step, gap: Math.min(34, h / 10.5) }
  svg.setAttribute('width', w + step * 6); svg.setAttribute('height', h)
  svg.innerHTML = LANES.map(([k], n) => {
    let d = { up: '', low: '' }, was = '', from = `M0 ${laneY(n, 1).toFixed(1)}`
    for (let u = 0; u <= 6; u += .01) { const l = level(k, u), c = l < .5 ? 'low' : 'up', at = `${(w + u * step).toFixed(1)} ${laneY(n, l).toFixed(1)}`; d[c] += `${c === was ? '' : from}L${at}`; was = c; from = `M${at}` }
    return `<path class="low" d="${d.low}"/><path d="${d.up}"/>`
  }).join('')
  shown = -1
}
function drawTrace(p) {
  const u = mix(.12, 5.98, p), at = Math.floor(u)
  svg.style.transform = `translate3d(${-u * T.step}px, 0, 0)`
  riders.forEach(({ k, li, i }, n) => {
    const l = level(k, u), s = FAULTS[k][at], say = s === 'o' && l < .9 ? 'waiting' : SAYS[s]
    li.style.transform = `translate3d(0, ${laneY(n, l)}px, 0)`
    if (i.textContent !== say) { i.textContent = say; li.dataset.s = say }
  })
  if (at !== shown) { shown = at; stages.forEach((li, n) => li.classList.toggle('now', n === at)) }
}

/* ---------- one loop, asleep unless the page moves ---------- */
const moves = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 480px)')
const ACTS = [[top, drawRoom], [run, drawTrace]].map(([el, draw]) => ({ el, draw, last: -1 }))
let due = 0, seenW = 0
function frame() {
  due = 0
  if (!moves.matches) return
  const vh = innerHeight, boxes = ACTS.map(a => a.el.getBoundingClientRect())
  ACTS.forEach((a, n) => {
    const r = boxes[n], pinned = a.el.firstElementChild.clientHeight, p = clamp(-r.top / Math.max(1, r.height - pinned))
    if (p === a.last || (a.last >= 0 && (r.bottom < -vh || r.top > 2 * vh))) return
    a.last = p; a.draw(p)
  })
}
const queue = () => { due ||= requestAnimationFrame(frame) }
function layout() {
  root.classList.toggle('moving', moves.matches)
  for (const e of [h1, roomBox, far, near, dawn, intro, svg]) e.removeAttribute('style')
  if (moves.matches) { measureRoom(); measureTrace() }
  ACTS.forEach(a => { a.last = -1 }); seenW = innerWidth; due ||= 1; frame()
}
addEventListener('scroll', queue, { passive: true })
addEventListener('resize', () => { if (innerWidth !== seenW || matchMedia('(pointer: fine)').matches) layout() }) // phones resize when their address bar hides; that must not move anything
moves.addEventListener('change', layout); layout(); document.fonts.ready.then(layout)

/* ---------- clips: one at a time, phone first, then the manager's screen. Loaded only when seen ---------- */
const clips = [$('video.phone'), $('video.desk')], pause = $('#clips'), inView = new Set()
let on = null, want = matchMedia('(prefers-reduced-motion: no-preference)').matches && !navigator.connection?.saveData
const name = () => { pause.textContent = want ? 'Pause the clips' : 'Play the clips' }
function playNext(after) {
  const list = clips.filter(v => inView.has(v)); on?.pause(); on = null
  if (!want || !list.length) return
  on = list[(list.indexOf(after) + 1) % list.length]; on.src ||= on.dataset.src; if (on.ended) on.currentTime = 0
  const v = on; v.play().catch(e => { if (e.name === 'NotAllowedError') { want = false; name() } })
}
const watch = new IntersectionObserver(es => { es.forEach(e => inView[e.isIntersecting ? 'add' : 'delete'](e.target)); if (!on || !inView.has(on)) playNext(on) }, { threshold: .35 })
clips.forEach(v => { watch.observe(v); v.addEventListener('ended', () => playNext(v)) })
pause.hidden = false; name(); pause.addEventListener('click', () => { want = !want; name(); if (want) playNext(clips[1]); else on?.pause() })

/* drawings for private apps: fetched when the first row is opened */
$$('details.row').forEach(d => d.addEventListener('toggle', async () => {
  const box = $('.draw-in', d); if (!d.open) return
  const { drawings } = await import('./drawings.js')
  box.innerHTML = `<svg viewBox="0 0 320 200" aria-hidden="true">${drawings[d.dataset.app]}</svg>`; box.classList.add('play')
}))
