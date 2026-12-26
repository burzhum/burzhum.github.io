// Built by Asrul H.
import { projects } from './data/projects.js'
import { experience } from './data/experience.js'
import { drawings } from './drawings.js'
import { skills } from './data/skills.js'
const { publicTrack, clientTrack, enterpriseTrack } = projects

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let room = null // set once the 3D room is running
let land; const landed = new Promise(r => { land = r }) // videos wait until the windows have landed: decoding during the flight costs frames

/* videos: load and play only while visible; with reduced motion they wait for the visitor to press play. Never the browser's own player controls. */
const start = v => v.aside || v.play().catch(() => { if (v.pill && v.seen && v.paused) v.pill.hidden = false }) // refused, e.g. low power mode
const seen = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  v.seen = isIntersecting; if (isIntersecting && !v.src) landed.then(() => { v.src ||= v.dataset.src })
  if (!isIntersecting) v.pause()
  else if (v.want) landed.then(() => v.seen && start(v))
}), { rootMargin: '10%' })
$$('video').forEach(v => { v.style.background = `url(${v.poster}) center / cover`; v.want = !calm; seen.observe(v)
  for (const t of ['pause', 'ended']) v.addEventListener(t, () => { if (v.want && v.seen) start(v); else if (v.pill) v.pill.hidden = false }) // Safari can stop at the end in spite of loop
}) // never an empty box if a phone refuses to play

/* case study clips: tap, Enter or Space pauses and plays; a small button shows only while stopped */
for (const v of $$('#surface video')) {
  const box = document.createElement('div'), pill = v.pill = document.createElement('button')
  const toggle = () => { v.want = v.paused; v.aside = false; if (!v.want) return v.pause(); v.src ||= v.dataset.src; start(v) }
  box.className = 'clip'; pill.className = 'btn'; pill.type = 'button'; pill.textContent = 'Play clip'; pill.hidden = !calm
  v.before(box); box.append(v, pill); v.tabIndex = 0; v.setAttribute('role', 'button'); v.setAttribute('aria-label', `${v.getAttribute('aria-label')}. Press to pause or play`)
  for (const b of [v, pill]) b.addEventListener('click', toggle)
  v.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } })
  v.addEventListener('play', () => { if (document.activeElement === pill) v.focus({ preventScroll: true }); pill.hidden = true })
}

/* one job crosses the desk: scrolling moves the phone, the screen and the report. Each stop is [x, y, scale, lean], x and y as a share of the window */
const job = $('.job'), steps = $$('.step', job), roomy = matchMedia('(min-width: 1000px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)')
const PATHS = [
  ['.phone', [[0, 0, 1, -3], [-.17, .16, .7, -7], [-.15, .2, .62, -9], [-.15, .2, .62, -7]]],
  ['.wide', [[.75, .1, 1, 9], [.02, -.03, 1, 0], [-.02, -.12, .8, -2], [-.01, -.13, .8, -2]]],
  ['.report', [[.1, 1.1, 1, 16], [.1, 1.1, 1, 16], [.13, .01, 1, 3], [.14, .06, .84, 5]]],
].map(([s, stops]) => [$(s, job), stops])
let due = 0, shown = -1
/* two clips decoding at once drops the scroll to 36 fps, so only the clip being talked about plays */
const rest = out => PATHS.forEach(([prop], n) => { const v = $('video', prop); if (!v) return; v.aside = out(n); if (v.aside) v.pause(); else if (v.want && v.seen) landed.then(() => v.seen && start(v)) })
function moveJob() {
  due = 0
  if (!roomy.matches) return
  const p = Math.max(0, Math.min(2.999, -job.getBoundingClientRect().top / (job.offsetHeight - innerHeight) * 3)), i = Math.floor(p)
  const t = Math.max(0, Math.min(1, (p - i - .3) / .6)), e = t * t * (3 - 2 * t) // rest at each stop, then glide
  for (const [prop, stops] of PATHS) {
    const [x, y, s, r] = stops[i].map((a, k) => a + (stops[i + 1][k] - a) * e)
    prop.style.transform = `translate(-50%, -50%) translate(${x * Math.min(innerWidth, 2000)}px, ${y * innerHeight}px) rotate(${r}deg) scale(${s})`
  }
  const at = Math.round(i + e)
  if (at !== shown) { shown = at; steps.forEach((step, n) => step.classList.toggle('now', n === at)); rest(n => n !== at) }
}
const queueJob = () => { due ||= requestAnimationFrame(moveJob) }
function layJob() { job.classList.toggle('pinned', roomy.matches); if (!roomy.matches) for (const [prop] of PATHS) prop.style.transform = ''; shown = -1; rest(() => false); queueJob() }
addEventListener('scroll', queueJob, { passive: true }); addEventListener('resize', queueJob); roomy.addEventListener('change', layJob); layJob()
/* Tab to a clip that is still off the desk: go to the stop where it lies in the middle */
job.addEventListener('focusin', e => { const n = PATHS.findIndex(([prop]) => prop.contains(e.target)); if (roomy.matches && e.target.matches(':focus-visible') && !steps[n].classList.contains('now')) scrollTo({ top: job.getBoundingClientRect().top + scrollY + n / 3 * (job.offsetHeight - innerHeight) + 2 }) })

/* the outage: the map shows the step being read. One letter per step: weak or unsteady, down (x), cut off, back (ok), gone, hidden */
const FAULTS = { records: 'wxxooo', emergency: 'wxccco', pathology: 'wxccco', imaging: 'wxccwo', critical: 'wxccwo', loop: 'hxxggg' }
const SAYS = { w: 'unsteady', x: 'down', c: 'cut off', o: 'working', g: 'removed', h: '' }
const stages = $$('.stages li')
function showStage(n) {
  stages.forEach((li, i) => li.classList.toggle('now', i === n))
  for (const [k, s] of Object.entries(FAULTS)) { const g = $(`[data-n=${k}]`); g.dataset.s = s[n]; $('.state', g).textContent = k === 'loop' && s[n] === 'x' ? 'looping' : SAYS[s[n]] }
}
const reading = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) showStage(stages.indexOf(e.target)) }), { rootMargin: matchMedia('(max-width: 860px)').matches ? '-74% 0px -25%' : '-55% 0px -44%' }) // lower on phones, where the map covers the top half
stages.forEach(li => reading.observe(li)); showStage(0)

/* work, career and skills, from the same data as the live portfolio */
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text.replace(/\s*[—–]\s*/g, ', '); e.className = cls; return e }
const SHOTS = { Kestrel: 'kestrel-desk', KilatOS: 'site-kilatos', 'E46 BCOM': 'site-bcom', 'Kancil Kira': 'site-kancil', 'hiddengrotto.org': 'site-grotto', 'Village Community Platform': 'site-kampungku', 'Aries Engineering': 'site-aries', 'Zienz Tech': 'site-zienz', 'Kodira Works': 'site-kodira' }
const TEASE = {
  Kestrel: 'Every asset, maintenance round and loan in one place, with jobs signed off on a phone.',
  KilatOS: 'Booking, dispatch and field work for a mobile car wash, in three connected apps.',
  'E46 BCOM': 'A car club’s home as one 3D night drive, with the member platform behind it.',
  'Kancil Kira': 'Maths practice for Years 1 to 6, where every right answer hops Sang Kancil across a crocodile.',
  'Quran Reading Tracker': 'Progress rings, recitations reviewed online, and a video certificate at the end.',
  'Village Community Platform': 'Announcements, complaints, hall bookings and local jobs in one place.',
  Kapsyen: 'One product in, ready-to-post captions out for three platforms.',
  'AI Office': 'A live pixel office where each AI agent walks to its own desk.',
  'Aries Engineering': 'An industrial-automation site with a robot arm that follows your cursor.',
  'Zienz Tech': 'A 3D home page, and a page for each of 36 products.',
  'Kodira Works': 'A public site you scroll through in 3D, with a private business portal behind it.',
}
const sheet = $('#sheet')
const picture = name => {
  const box = el('div', '', 'pic')
  if (SHOTS[name]) box.append(Object.assign(new Image(), { alt: '', loading: 'lazy', src: `/media/${SHOTS[name]}.webp` }))
  else box.innerHTML = `<svg viewBox="0 0 320 200" aria-hidden="true">${drawings[name]}</svg>`
  return box
}
const play = e => { e.classList.remove('play'); void e.offsetWidth; e.classList.add('play') }
const arrive = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(e.target); arrive.unobserve(e.target) } }), { threshold: .4 })
function openApp(p, name) {
  const link = p.links?.[0], body = el('div', '', 'body'), foot = el('p', '', 'go')
  body.append(el('h3', name), ...(p.desc ? [el('p', p.desc)] : [['Problem', p.problem], ['What I built', p.solution], ['Result', p.impact]].map(([k, t]) => { const e = el('p', t); e.prepend(el('b', k)); return e })), el('span', `Built with ${p.stack.join(', ')}`))
  if (name === 'Kestrel') foot.append(Object.assign(el('a', 'Read the case study', 'btn'), { href: '#kestrel-case', onclick: () => sheet.close() }))
  if (link) foot.append(Object.assign(el('a', link.label, name === 'Kestrel' ? '' : 'btn'), { href: link.href, target: '_blank', rel: 'noopener' }))
  else foot.append(el('span', p.private ? 'Private. Demo on request.' : 'Runs on a private network, so this is a drawing, not a screenshot.'))
  body.append(foot); const pic = picture(name); $('#sheet-in').replaceChildren(pic, body); sheet.setAttribute('aria-label', name); sheet.showModal(); sheet.scrollTop = 0; play(pic)
}
sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.shut')) sheet.close() })
for (const [title, note, list, cls] of [
  ['My own', 'Products and side projects. Open any of them.', publicTrack, 'own'],
  ['For clients', 'Sites built for other businesses, live on their own domains.', clientTrack, 'client'],
  ['For a government hospital', 'Ten systems on a private network. The screens stay private, so these are drawings. Open one for the problem, what I built and the result.', enterpriseTrack, 'ward'],
]) {
  const box = el('section', '', cls), ul = el('ul')
  for (const p of list) {
    const li = el('li'), b = el('button', '', 'tile'), name = p.name.split(' — ')[0], pic = picture(name)
    b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.append(pic, el('strong', name), el('span', p.impact || TEASE[name] || p.desc.match(/^.*?\.(?= |$)/)[0]))
    b.addEventListener('click', () => openApp(p, name)); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(pic) })
    arrive.observe(pic); li.append(b); ul.append(li)
  }
  box.append(el('h3', title), el('p', note), ul); $('#index').append(box)
}
for (const j of experience) {
  const li = el('li'), text = el('div'), ul = el('ul')
  ul.append(...j.points.map(t => el('li', t))); text.append(el('h3', j.title), el('p', j.company), ul)
  li.append(el('time', j.years.replace(' — ', ' to ')), text); $('#career').append(li)
}
for (const s of skills) {
  const row = el('div'), name = s.group[0] + s.group.slice(1).toLowerCase().replace('ai-', 'AI-').replace('+', 'and')
  row.append(el('dt', name), el('dd', s.items.join(', '))); $('#skills').append(row)
}

/* operations panel */
const ops = $('[data-win=ops]'), log = $('#ops-log'), hold = $('#hold'), replay = $('#replay'), say = $('#say')
const CALM = [['Threat', 'Ransomware on shared drives. Source isolated, no server compromised.'], ['Loop', 'Core switch loop contained the same day.'], ['Backup', '18+ TB, done.']]
const STEPS = [['12:30', 'Continuity plan running.'], ['Then', 'Loop found and removed.'], ['Then', 'Patient records back.'], ['00:00', 'Imaging and critical care back. All clear.']] // from the incident report, which gives only the first and last time
const line = ([t, s], cls) => { const li = el('li'); li.append(el('time', t), el('span', s, cls)); return li }
const TEXT = {
  calm: ['99.90%', 'availability target', '', 'Replay the day it all went down'],
  outage: ['DOWN', 'whole network, 12:30', 'Network outage. Hold the restore button to bring it back.', ''],
  restored: ['11.5 h', 'to full service', 'Restored in 11.5 hours.', 'Play it again'],
}
function setOps(state) {
  const [num, label, spoken, again] = TEXT[state]
  ops.dataset.state = state; hold.hidden = state !== 'outage'; replay.hidden = state === 'outage'; hold.style.setProperty('--p', 0)
  $('#ops-num').textContent = num; $('#ops-label').textContent = label; say.textContent = spoken; replay.textContent = again
  if (state === 'calm') log.replaceChildren(...CALM.map(l => line(l)))
  if (state === 'outage') log.replaceChildren(line(['12:30', 'Hospital-wide network outage.'], 'bad'))
  room?.ops(state)
}
let p = 0, holding = false, running = false, last = 0
function tick(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now
  p = Math.max(0, Math.min(1, p + (holding ? dt / 2.4 : -dt / .7))); hold.style.setProperty('--p', p)
  const done = Math.floor(p * STEPS.length + .001), shown = log.children.length - 1 // log lines follow the bar, forwards and back
  for (let i = shown; i > done; i--) log.lastChild.remove()
  for (let i = shown; i < done; i++) log.append(line(STEPS[i]))
  if (shown !== done) room?.measure()
  if (p >= 1) { const had = document.activeElement === hold; holding = running = false; p = 0; setOps('restored'); if (had) replay.focus() }
  else if (holding || p > 0) requestAnimationFrame(tick)
  else running = false
}
const press = () => { if (ops.dataset.state !== 'outage') return; holding = true; if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick) } }
hold.addEventListener('pointerdown', e => { if (e.button === 0 && e.pointerType !== 'touch') press() })
/* Fingers: go by where the touch is, not by what the browser says was touched. preventDefault stops the long-press menu and text selection.
   Listens on the desk because Chrome ignores it on a transformed element. touchcancel is the phone taking the touch, not the visitor letting go. */
$('#desk').addEventListener('touchstart', e => {
  const r = hold.getBoundingClientRect(), t = e.changedTouches[0]
  if (t.clientX < r.left || t.clientX > r.right || t.clientY < r.top || t.clientY > r.bottom || hold.closest('[inert]')) return
  if (e.cancelable) e.preventDefault(); press()
}, { passive: false })
for (const t of ['pointerup', 'touchend']) addEventListener(t, () => { holding = false })
for (const t of ['blur', 'keyup']) hold.addEventListener(t, () => { holding = false })
hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press() } })
hold.addEventListener('contextmenu', e => e.preventDefault())

/* day and night */
const shift = $('#shift')
function setShift(night) {
  root.dataset.theme = night ? 'night' : 'day'; shift.setAttribute('aria-pressed', night); $('.txt', shift).textContent = night ? 'Day shift' : 'Night shift'
  holding = false; p = 0; setOps(night ? 'outage' : 'calm'); room?.night(night)
}
shift.addEventListener('click', () => setShift(root.dataset.theme === 'day'))
replay.addEventListener('click', () => { const had = document.activeElement === replay; setShift(true); room?.focus('ops'); if (had) hold.focus({ preventScroll: true }) })
setOps('calm')

/* dock: the phone menu */
const ICONS = {
  about: ['About', '#8a5a3c', '<circle cx="25" cy="19" r="6"/><path d="M13 38c2-8 6-11 12-11s10 3 12 11"/>'],
  kestrel: ['Kestrel', '#17324f', '<path d="M18 13v24M34 14 19 26l15 11"/>'],
  ops: ['Operations', '#2f6b4b', '<path d="M10 26h7l4-11 7 21 4-10h8"/>'],
  kodira: ['Kodira', '#a3660f', '<path d="m19 17-8 8 8 8M31 17l8 8-8 8M28 14l-6 22"/>'],
  kilatos: ['KilatOS', '#1c6f9c', '<path d="M27 11 15 28h9l-2 11 13-17h-9z"/>'],
  zienz: ['Zienz', '#39518f', '<path d="m25 11 12 7v14l-12 7-12-7V18zM19 20h12L19 31h12"/>'],
  aries: ['Aries', '#a3352b', '<path d="M14 38h22M20 38v-9M23 24l6-4"/><circle cx="20" cy="26" r="3"/><circle cx="32" cy="18" r="3"/>'],
  village: ['Village', '#2a6f68', '<path d="m11 25 14-12 14 12M15 23v14h20V23M22 37v-8h6v8"/>'],
  grotto: ['Grotto', '#5c4a7d', '<path d="M11 37c0-16 6-24 14-24s14 8 14 24M20 37c0-7 2-10 5-10s5 3 5 10"/>'],
}
Object.entries(ICONS).forEach(([key, [label, bg, art]]) => {
  const b = el('button')
  b.type = 'button'; b.dataset.go = key; b.setAttribute('aria-pressed', 'false')
  b.innerHTML = `<svg viewBox="0 0 50 50" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="50" height="50" fill="${bg}" stroke="none"/>${art}</svg>${label}`
  $('#dock').append(b)
})

/* the room. Any failure leaves the plain page, which has everything. */
const flat = why => { room = null; land(); root.classList.remove('spatial', 'phone-mode'); console.info('Plain view:', why) }
if (new URLSearchParams(location.search).has('flat')) land()
else {
  import('./room.js').then(m => m.start({ calm, fail: flat, landed: land }))
    .then(r => { room = window.__room = r; r.night(root.dataset.theme === 'night'); r.ops(ops.dataset.state) })
    .catch(e => flat(e.message))
}
