/* The room: path-traced pictures projected onto simple geometry, with the HTML windows floating in it.
   Units are metres. The eye is the point the pictures were rendered from. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, WebGLRenderer } from 'three'

const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const PX = .00184 // metres per CSS pixel: text is about life size on screen
const THUMBS = ['kodira', 'kilatos', 'zienz', 'aries', 'village', 'grotto'], ORDER = ['about', 'kestrel', 'ops', ...THUMBS]
const LAPTOP = { az: 0, el: -26, d: .82, s: .12, a: 0 }
/* where each window rests: azimuth and elevation in degrees, distance, scale, opacity */
const HOME = { kestrel: { az: 0, el: -.8, d: 1.5, s: .89, a: 1 }, about: { az: -30.5, el: -.8, d: 1.5, s: .84, a: 1 }, ops: { az: 30.5, el: -.8, d: 1.5, s: .84, a: 1 } }
THUMBS.forEach((k, i) => { HOME[k] = { az: (i - 2.5) * 7.2, el: 14.9, d: 1.75, s: .34, a: 1 } })

const ROOM_V = `uniform mat4 uBake; varying vec4 vB; void main(){ vB = uBake * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`
const ROOM_F = `uniform sampler2D uDay, uNight; uniform float uMix; varying vec4 vB;
void main(){ vec2 uv = vB.xy / vB.w * .5 + .5; gl_FragColor = vec4(mix(texture2D(uDay, uv).rgb, texture2D(uNight, uv).rgb, uMix), 1.); }`
const SCREEN_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const SCREEN_F = `uniform sampler2D uMap; uniform float uOn; varying vec2 vUv; void main(){ gl_FragColor = vec4(mix(vec3(.02), texture2D(uMap, vUv).rgb, uOn), 1.); }`
/* glass: the room behind, taken from an already blurred picture, plus tint, bright rim and soft shadow */
const GLASS_V = `varying vec2 vP; varying vec3 vW; uniform vec2 uSize; void main(){ vP = position.xy * (uSize + 120.); vec4 w = modelMatrix * vec4(vP, 0., 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const GLASS_F = `uniform mat4 uBake; uniform sampler2D uDay, uNight; uniform float uMix, uAlpha, uRadius; uniform vec2 uSize; uniform vec3 uTint; varying vec2 vP; varying vec3 vW;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 h = uSize * .5; float d = box(vP, h, uRadius), aa = max(fwidth(d), .5), inside = 1. - smoothstep(-aa, 0., d);
  vec3 dir = normalize(vW - cameraPosition); vec4 b = uBake * vec4(cameraPosition + dir * 2.6, 1.);
  float edge = smoothstep(-20., 0., d); vec2 uv = b.xy / b.w * .5 + .5 - normalize(vP / h + 1e-4) * edge * edge * .022;
  vec3 c = mix(texture2D(uDay, uv).rgb, texture2D(uNight, uv).rgb, uMix);
  float y = vP.y / uSize.y + .5; c = mix(c, uTint, .71 - .05 * y); c += .035 * smoothstep(.75, 1., y);
  float rim = 1. - smoothstep(.4, 1.8, abs(d + 1.2)); c += rim * (.10 + .30 * clamp(dot(normalize(vP / h), vec2(-.45, .9)), 0., 1.));
  float sh = .34 * exp(-max(box(vP + vec2(0., 14.), h, uRadius), 0.) / 17.) * smoothstep(60., 34., d);
  float al = max(inside, sh * (1. - inside)); gl_FragColor = vec4(c * inside / max(al, .001), al * uAlpha);
}`

export async function start({ calm, fail, landed }) {
  const root = document.documentElement, desk = document.getElementById('desk'), stage = document.getElementById('stage'), canvas = document.getElementById('room'), dock = document.getElementById('dock')
  const gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, .05, 30), toScreen = new Matrix4(), view = new Matrix4(), m = new Matrix4()

  const load = new TextureLoader(), small = innerWidth * devicePixelRatio < 900
  const tex = url => load.loadAsync(url).then(t => Object.assign(t, { colorSpace: NoColorSpace, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }))
  const [meta, bin, day, night, dayBlur, nightBlur, wall] = await Promise.all([
    fetch('/room/room.json').then(r => r.json()), fetch('/room/room.bin').then(r => r.arrayBuffer()),
    tex(`/room/day${small ? '-small' : ''}.webp`), tex(`/room/night${small ? '-small' : ''}.webp`), tex('/room/day-blur.webp'), tex('/room/night-blur.webp'), load.loadAsync('/room/wallpaper.webp'), document.fonts.ready,
  ])
  const eye = new Vector3(...meta.eye)

  /* the picture's own camera, used to project it back onto the geometry */
  const baker = new PerspectiveCamera(2 * Math.atan(Math.tan(rad(meta.hfov / 2)) / meta.aspect) * 180 / Math.PI, meta.aspect, .05, 60)
  baker.position.copy(eye); baker.rotation.x = rad(meta.pitch); baker.updateMatrixWorld(); baker.updateProjectionMatrix()
  const uBake = { value: new Matrix4().multiplyMatrices(baker.projectionMatrix, baker.matrixWorldInverse) }, uMix = { value: 0 }, uOn = { value: calm ? 1 : 0 }

  const geo = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(bin, 0, meta.vertices * 3), 3)).setIndex(new BufferAttribute(new Uint32Array(bin, meta.vertices * 12, meta.indices), 1))
  const roomMesh = new Mesh(geo, new ShaderMaterial({ vertexShader: ROOM_V, fragmentShader: ROOM_F, side: DoubleSide, uniforms: { uBake, uMix, uDay: { value: day }, uNight: { value: night } } }))
  roomMesh.frustumCulled = false; scene.add(roomMesh)

  /* laptop screen: which shift it is, and today's date at my desk */
  const pic = document.createElement('canvas'); pic.width = 924; pic.height = 600
  const map = Object.assign(new CanvasTexture(pic), { colorSpace: NoColorSpace, minFilter: LinearFilter, generateMipmaps: false })
  const paint = () => {
    const c = pic.getContext('2d')
    c.drawImage(wall.image, 0, 0, 924, 600); map.needsUpdate = true; if (focused && !phone) return // the dock sits here while a window is open
    c.textAlign = 'center'; c.fillStyle = '#3b2319'
    c.font = "640 112px 'Bricolage Grotesque Variable'"; c.fillText(mix.to ? 'Night shift' : 'Day shift', 462, 190)
    c.font = "560 32px 'Inter Variable'"; c.fillText(`${new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'long' })}, Putrajaya`, 462, 246)
  }
  const tilt = rad(20), up = (.012 + .2075) / 2, lid = new Mesh(new PlaneGeometry(.301, .1955), new ShaderMaterial({ vertexShader: SCREEN_V, fragmentShader: SCREEN_F, uniforms: { uMap: { value: map }, uOn } }))
  lid.position.set(0, .7515 + Math.cos(tilt) * up + .0042 * Math.sin(tilt), -(.7765 + Math.sin(tilt) * up - .0042 * Math.cos(tilt))); lid.rotation.x = -tilt; scene.add(lid)

  const mix = { to: 0 }

  /* windows */
  const CALM_TINT = new Color(.135, .105, .085), BAD_TINT = new Color(.42, .07, .04), quad = new PlaneGeometry(1, 1), items = []
  const place = it => { // position and facing from the pose; every window faces the chair
    const { az, el, d, s, a } = it.now, A = rad(az), E = rad(el)
    it.group.position.set(eye.x + d * Math.sin(A) * Math.cos(E), eye.y + d * Math.sin(E), eye.z - d * Math.cos(A) * Math.cos(E)); it.group.rotation.set(E, -A * .82, 0, 'YXZ')
    if (phone) { it.group.position.x = eye.x + d * Math.tan(A); it.group.position.z = eye.z - d * Math.cos(E); it.group.rotation.y = 0 } // phones: side by side on one flat plane
    it.group.scale.setScalar(PX * s)
    if (it.glass) { it.glass.visible = a > .01; it.u.uAlpha.value = Math.min(1, a * 1.7) }
  }
  const add = (key, node, glass) => {
    const it = { key, el: node, group: new Group(), now: { ...LAPTOP }, v: { az: 0, el: 0, d: 0, s: 0, a: 0 }, to: { ...LAPTOP }, wait: 0, size: [0, 0] }
    if (glass) {
      it.u = { uBake, uMix, uDay: { value: dayBlur }, uNight: { value: nightBlur }, uAlpha: { value: 0 }, uRadius: { value: 22 }, uSize: { value: new Vector2(10, 10) }, uTint: { value: CALM_TINT.clone() } }
      it.glass = new Mesh(quad, new ShaderMaterial({ vertexShader: GLASS_V, fragmentShader: GLASS_F, uniforms: it.u, transparent: true, depthTest: false, depthWrite: false })); it.glass.frustumCulled = false; it.group.add(it.glass)
    }
    scene.add(it.group); items.push(it); return it
  }
  const nodes = Object.fromEntries([...stage.querySelectorAll('.win')].map(n => [n.dataset.win, n]))
  for (const k of ORDER) add(k, nodes[k], true)
  const pocket = add('pocket', document.getElementById('pocket')), dockItem = add('dock', dock), by = Object.fromEntries(items.map(i => [i.key, i]))

  let W = 0, H = 0, phone = false, focused = null, focal = 1, dpr = Math.min(devicePixelRatio, 1.5), visible = true, frame = 0, prev = 0, maxYaw = 5
  const look = { x: 0, y: 0, tx: 0, ty: 0 }

  const fit = h => phone ? Math.min(W * .92 / 372, 1.35, (H - 176) / h) : Math.min(1, 450 / h) // never under the header or the dock
  function arrange() {
    items.forEach(it => {
      const k = it.key, i = ORDER.indexOf(k); let to
      if (phone) {
        const off = clamp(i - ORDER.indexOf(focused || 'kestrel'), -2, 2), s = fit(it.el.offsetHeight) // neighbours peek in by a few pixels
        to = i < 0 ? { ...LAPTOP } : { az: Math.atan(off * (W / 2 + 186 * s - 6) / focal) * 180 / Math.PI, el: Math.atan(22 / focal) * 180 / Math.PI - 2.5, d: focal * PX, s, a: [1, .55, 0][Math.abs(off)] }
      } else if (k === 'dock') to = { az: 0, el: focused ? -24 : -17.2, d: 1.0, s: .54, a: 1 }
      else if (k === 'pocket') to = !focused || focused === 'kestrel' ? { az: focused ? 21 : 16.2, el: focused ? -3.5 : -4.4, d: 1.22, s: focused ? .8 : .66, a: 1 } : { az: 12, el: -10, d: 1.6, s: .4, a: 0 }
      else if (!focused) to = HOME[k]
      else if (k === focused) to = { az: 0, el: -2, d: 1.32, s: 1, a: 1 }
      else if (k === 'kestrel') to = THUMBS.includes(focused) ? { az: 0, el: 4, d: 2.2, s: .6, a: 0 } : { ...HOME[focused], d: 1.75, s: .5, a: .32 } // takes the empty seat
      else to = { ...HOME[k], d: HOME[k].d + .3, a: THUMBS.includes(k) ? 0 : .5 }
      it.to = to; it.glass && (it.glass.renderOrder = k === focused ? 2 : 1)
      it.el.classList.toggle('is-focus', k === focused || (phone && k === 'kestrel' && !focused))
      if (i >= 0) it.el.inert = phone && to.a < 1
    })
    const active = focused || (phone ? 'kestrel' : null)
    dock.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === active))
    if (phone) { const b = dock.querySelector('[aria-pressed=true]'); b && dock.scrollTo({ left: b.offsetLeft - W / 2 + 38, behavior: calm ? 'auto' : 'smooth' }) }
    measure()
  }
  /* Each window gets one flat transform with the whole perspective worked out. Nested 3D layers (CSS3DRenderer) break drawing and touch in Safari. */
  function placeHtml() {
    view.multiplyMatrices(toScreen, camera.projectionMatrix).multiply(camera.matrixWorldInverse)
    for (const it of items) {
      const st = it.el.style, a = it.now.a; if (it === dockItem && phone) continue
      st.display = a > .01 ? '' : 'none'; if (a <= .01) continue
      const e = m.multiplyMatrices(view, it.group.matrixWorld).elements, n = v => (v / e[15]).toFixed(8), x = e[12] / e[15], y = e[13] / e[15]
      // phones: plain 2D, the same position and size without the slight keystone, so no browser can get drawing or touch wrong
      st.transform = phone ? `matrix(${n(e[0] - x * e[3])},${n(e[1] - y * e[3])},${n(x * e[7] - e[4])},${n(y * e[7] - e[5])},${x.toFixed(2)},${y.toFixed(2)}) translate(-50%,-50%)` : `matrix3d(${n(e[0])},${n(e[1])},0,${n(e[3])},${n(-e[4])},${n(-e[5])},0,${n(-e[7])},0,0,1,0,${n(e[12])},${n(e[13])},0,1) translate(-50%,-50%)`
      st.opacity = a < .995 ? a.toFixed(3) : ''; st.zIndex = Math.round(400 - it.now.d * 100) + (it.key === focused)
    }
  }
  function measure() {
    for (const it of items) if (it.glass) { const w = it.el.offsetWidth, h = it.el.offsetHeight; if (w) { it.size = [w, h]; if (it.key === focused) it.to.s = fit(h); it.u.uRadius.value = parseFloat(getComputedStyle(it.el).borderRadius) || 22; if (calm || !it.sized) { it.u.uSize.value.set(w, h); it.sized = true } } }
    wake()
  }
  function focus(key) { focused = key === focused && !phone ? null : key; arrange(); paint() }

  function resize() {
    const r = desk.getBoundingClientRect(), was = phone; W = r.width; H = r.height; phone = W < 760 || W / H < .9
    root.classList.toggle('phone-mode', phone)
    focal = phone ? H / 2 / Math.tan(rad(31)) : Math.min(W / 2 / Math.tan(rad(40)), H / 2 / Math.tan(rad(25)))
    camera.fov = 2 * Math.atan(H / 2 / focal) * 180 / Math.PI; camera.aspect = W / H; camera.updateProjectionMatrix()
    maxYaw = phone ? 1.2 : clamp(53 - Math.atan(W / 2 / focal) * 180 / Math.PI, 0, 3.2)
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); toScreen.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1)
    if (phone !== was || !dock.parentNode) { // on a phone the dock is an ordinary bar at the bottom
      if (phone) { dock.removeAttribute('style'); desk.append(dock); if (!focused) focused = 'kestrel' } else { stage.append(dock); if (was) focused = null }
    }
    arrange(); paint()
  }

  /* springs, run only while something moves */
  const K = { az: 52, el: 52, d: 46, s: 52, a: 60 }
  function step(dt) {
    let moving = false, flying = false
    for (const it of items) {
      if (it.wait > 0) { it.wait -= dt; moving = flying = true; continue }
      for (const k in it.now) {
        if (calm) { it.now[k] = it.to[k]; continue }
        it.v[k] += (K[k] * (it.to[k] - it.now[k]) - 2 * .92 * Math.sqrt(K[k]) * it.v[k]) * dt; it.now[k] += it.v[k] * dt
        if (Math.abs(it.to[k] - it.now[k]) > .002 || Math.abs(it.v[k]) > .01) moving = flying = true; else { it.now[k] = it.to[k]; it.v[k] = 0 }
      }
      it.now.a = clamp(it.now.a, 0, 1)
      if (it.glass) { const z = it.u.uSize.value, e = calm ? 1 : 1 - Math.exp(-dt * 13); z.x += (it.size[0] - z.x) * e; z.y += (it.size[1] - z.y) * e; if (Math.abs(it.size[0] - z.x) + Math.abs(it.size[1] - z.y) > .3) moving = true; else z.set(...it.size) }
    }
    const e = calm ? 1 : 1 - Math.exp(-dt * 5); look.x += (look.tx - look.x) * e; look.y += (look.ty - look.y) * e
    if (Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > .002) moving = true
    for (const [u, to, rate] of [[uMix, mix.to, 1.4], [uOn, 1, 2.4]]) if (u.value !== to) { u.value = calm ? to : u.value + clamp(to - u.value, -dt * rate, dt * rate); moving = true }
    const t = by.ops.u.uTint.value, goal = bad ? BAD_TINT : CALM_TINT; t.lerp(goal, calm ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(t.r - goal.r) > .003) moving = true
    if (flying !== wasFlying) root.classList.toggle('flying', wasFlying = flying)
    return moving
  }
  let bad = false, wasFlying = false

  /* frame-rate guard: measures real time between frames while animating, drops resolution, then gives up on 3D */
  const guard = { n: 0, sum: 0, skip: 12, tier: 0 }
  function watch(raw) {
    if (guard.skip-- > 0 || raw > .25) return // the first frames compile shaders; a huge gap is a hidden tab
    guard.sum += raw; if (++guard.n < 40) return
    const ms = guard.sum / guard.n * 1000; guard.n = guard.sum = 0; api.ms = ms
    if (ms < 24) return
    guard.skip = 12; if (++guard.tier === 1) dpr = Math.min(dpr, 1); else if (guard.tier === 2) dpr = .75; else if (ms > 40) return stop('too slow here')
    gl.setPixelRatio(dpr); gl.setSize(W, H, false)
  }
  function draw(now) {
    frame = 0; const raw = prev ? (now - prev) / 1000 : 0; if (raw) watch(raw); if (dead) return
    const moving = step(Math.min(raw || 1 / 60, 1 / 30)); items.forEach(place)
    const yaw = -look.x * maxYaw, pitch = look.y * (phone ? 1 : 1.4) // turn the head a little, and shift it: near things slide against far ones
    camera.position.set(eye.x + look.x * .015, eye.y + look.y * .008, eye.z); camera.rotation.set(rad((phone ? -2.5 : -3.6) + pitch), rad(yaw), 0, 'YXZ')
    gl.render(scene, camera); placeHtml(); api.frames++
    if (moving && visible) { prev = now; frame = requestAnimationFrame(draw) } else { prev = 0; landed() }
  }
  function wake() { if (!frame && visible && !dead) frame = requestAnimationFrame(draw) }
  let dead = false
  function stop(why) { // back to the plain page
    dead = true; cancelAnimationFrame(frame); ro.disconnect(); io.disconnect()
    for (const it of items) { it.el.removeAttribute('style'); it.el.inert = false; it.el.classList.remove('is-focus'); stage.append(it.el) }
    gl.dispose(); fail(why)
  }

  /* input */
  stage.addEventListener('click', e => {
    if (dead || swiped) return
    const win = e.target.closest('.win'); if (e.target.closest('.close')) return focus(null)
    if (win && win.dataset.win !== focused && !e.target.closest('a, #replay, #hold')) focus(win.dataset.win)
  })
  dock.addEventListener('click', e => { const b = e.target.closest('button'); if (b) focus(b.dataset.go) })
  addEventListener('keydown', e => {
    if (dead || phone || e.key !== 'Escape' || !focused) return
    const was = focused, inside = by[was].el.contains(document.activeElement); focus(null); if (inside) dock.querySelector(`[data-go=${was}]`).focus({ preventScroll: true })
  })
  if (!calm) {
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && visible && !phone) { look.tx = clamp(e.clientX / W * 2 - 1, -1, 1); look.ty = clamp(1 - e.clientY / H * 2, -1, 1); wake() } }, { passive: true })
    let zero = null // tilt works where the phone gives it without asking
    addEventListener('deviceorientation', e => { if (e.gamma == null || !phone || !visible) return; zero ??= [e.gamma, e.beta]; zero[0] += (e.gamma - zero[0]) * .01; zero[1] += (e.beta - zero[1]) * .01; look.tx = clamp((e.gamma - zero[0]) / 18, -1, 1); look.ty = clamp((e.beta - zero[1]) / 18, -1, 1); wake() })
  }
  let sx = null, sy = 0, swiped = false
  stage.addEventListener('pointerdown', e => { swiped = false; sx = phone && e.pointerType !== 'mouse' && !e.target.closest('#hold') ? e.clientX : null; sy = e.clientY })
  addEventListener('pointerup', e => {
    if (sx === null) return
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return
    swiped = true; const next = ORDER[ORDER.indexOf(focused) - Math.sign(dx)]; if (next) focus(next)
  })
  addEventListener('pointercancel', () => { sx = null })
  canvas.addEventListener('webglcontextlost', () => dead || stop('graphics context lost'))

  const api = { frames: 0, ms: 0, focus: k => { if (focused !== k) focus(k) }, measure, night: n => { mix.to = +n; paint(); wake() }, ops: s => { bad = s === 'outage'; measure() }, stop, state: () => ({ focused, phone, dpr, tier: guard.tier, ms: api.ms, frames: api.frames, calls: gl.info.render.calls, idle: !frame }) }
  root.classList.add('spatial')
  const ro = new ResizeObserver(resize), io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; prev = 0; wake() })
  resize()
  items.forEach((it, i) => { it.wait = calm ? 0 : .45 + (it.key === 'kestrel' ? 0 : .07 * (i + 1)); if (calm) it.now = { ...it.to } })
  for (const t of [day, night, dayBlur, nightBlur, map]) { gl.initTexture(t); await new Promise(requestAnimationFrame) } // upload before anything moves
  await gl.compileAsync(scene, camera); items.forEach(place); gl.render(scene, camera); placeHtml(); await new Promise(requestAnimationFrame)
  ro.observe(desk); io.observe(desk); wake()
  return api
}
