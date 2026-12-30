// Built by Asrul H.
import * as T from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type3d from './type-3d.json' // Sofia Sans Extra Condensed 900, only the letters used in the scene

const $ = s => document.querySelector(s)
const ASK = 'The network is down. Scroll to fix it'
const { clamp, lerp, smoothstep } = T.MathUtils
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const portrait = innerWidth < innerHeight
// the look: neutral graphite, yellow fibre, blue for the half of the name that is down, red only for the fault
// the time card: its words, when each one lands, and how long it runs, in seconds
const HIT = [0.45, 0.95, 1.45], CARD = 3.5
const L = { bg: '#010302', ground: '#4a4e52', wall: '#1f2326', dark: '#1d2022', metal: '#4b4f52', face: '#9a9ea0', holes: '#8b929e', floor: '#050807', glass: '#e6e6e0', lamp: '#fffaf0',
  off: ['#5b5f62', '#44484a'], on: '#d9d5ca', fibre: '#ffd21f', edge: '#8a6a00', blue: '#2a7dff', blueEdge: '#0f3f9e', idle: '#2d5fb3', live: '#ffdc4a', tag: '#f2f0ea', lcd: '#ffd84a' }
const HUES = Array(4).fill(L.live).map(c => new T.Color(c))
const LIVE = HUES[0], BAD = new T.Color('#ff2a2a'), SAFE = new T.Color('#1fd66f')
const V = (x, y, z) => new T.Vector3(x, y, z)

let renderer
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch { /* the plain page stays readable */ }
if (renderer) start()
document.documentElement.classList.remove('wait')

function start() {
  document.body.classList.add('gl'); document.body.classList.toggle('still', still)
  document.body.prepend(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  $('#tool').append($('#case'))
  $('#port').hidden = false

  const scene = new T.Scene()
  scene.background = new T.Color(L.bg)
  scene.fog = new T.Fog(L.bg, 16, 60)
  const pm = new T.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.5
  scene.add(new T.HemisphereLight('#ffffff', L.ground, 1.8))
  const sky = scene.children[scene.children.length - 1]
  const camera = new T.PerspectiveCamera(40, 1, 0.05, 80)

  // ---------- one data centre: two cabinet rows face a cold aisle. Racks are built facing +z, then turned into the row
  const W = 1.9, H = 4, D = 1.3, A = 1.25, BAY = 2.1, N = 5, FRONT = 2, F = D / 2, LADDER = -A - 0.55
  const NAMES = ['Network', 'Data Centre', 'Storage', 'Security']
  const place = (side, bay) => new T.Matrix4().makeRotationY(side * -Math.PI / 2).setPosition(side * (A + F), 0, FRONT - 0.1 - (bay + 0.5) * BAY)
  const NET = place(-1, 1), net3 = (x, y, z) => V(x, y, z).applyMatrix4(NET)
  let at = new T.Matrix4()
  const time = { value: 0 }, calm = { value: 0 }, lit = { value: new T.Vector4() }
  // the outage: volts per cabinet kind (network, data centre, storage, security), storm on the network and on the rest
  const volts = new T.Vector4(1, 1, 1, 1), storm = { value: new T.Vector2() }
  let leg5, leg6, leg7, trail6

  // ---------- materials
  const metal = new T.MeshStandardMaterial({ color: L.metal, metalness: 0.85, roughness: 0.42 })
  const dark = new T.MeshLambertMaterial({ color: L.dark }), wall = new T.MeshLambertMaterial({ color: L.wall }) // large areas, kept cheap for integrated graphics
  const face = new T.MeshStandardMaterial({ color: L.face, metalness: 0.75, roughness: 0.36 })
  const holes = new T.MeshStandardMaterial({ map: meshTexture(), color: L.holes, metalness: 0.7, roughness: 0.5 })
  const parts = new Map([[metal, []], [dark, []], [wall, []], [face, []], [holes, []]])
  const leds = [], doors = []
  // cabled ports on each of the five firewalls. The middle one takes the four uplinks; port 8 on two of them is the failover link
  const FW = [[0, 1], [0, 1, 4], [0, 1, 2, 3, 4, 7], [0, 1, 7], [0, 4]]

  function box(mat, w, h, d, x, y, z, uv = 0) {
    const g = new T.BoxGeometry(w, h, d).translate(x, y, z)
    if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * (i < 8 ? d : w) * uv, a.getY(i) * (i > 7 && i < 16 ? d : h) * uv) }
    parts.get(mat).push(g.applyMatrix4(at))
  }
  // small lights: a negative height marks one that faces sideways, into the aisle
  const led = (rack, x, y, z, w, h, blink = 1) => { const q = V(x, y, z).applyMatrix4(at), side = Math.abs(at.elements[0]) < 0.5; leds.push({ rack, x: q.x, y: q.y, z: q.z, w, h: side ? -h : h, blink }) }

  // ---------- the two rows
  let badge
  const SLOT = s => 3.485 - s * 0.165
  function rack(build, id) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) box(metal, 0.09, H - 0.25, 0.09, sx * (W / 2 + 0.045), (H - 0.25) / 2, sz * (F - 0.045))
      box(dark, 0.03, H - 0.4, D - 0.18, sx * (W / 2 + 0.05), H / 2 - 0.1, 0)
      for (let i = 0; i < 25; i++) box(dark, 0.02, 0.05, 0.01, sx * (W / 2 + 0.045), 0.25 + i * 0.14, F + 0.001)
    }
    box(metal, W + 0.18, 0.1, D, 0, H - 0.25, 0)
    box(metal, W + 0.18, 0.12, D, 0, 0.06, 0)
    box(dark, W, H - 0.4, 0.04, 0, H / 2 - 0.1, 0.05 - F)
    if (build !== cooling && build !== power) { box(face, 0.05, 0.46, 0.05, W / 2 + 0.045, 1.95, F + 0.02); led(1, W / 2 + 0.045, 2.1, F + 0.047, 0.02, 0.05, 0) }
    build(0, F, id)
  }
  const ROWS = [[servers, network, cooling, firewalls, servers], [power, cooling, storage, servers, servers]]
  ROWS.forEach((row, s) => row.forEach((build, bay) => { at = place(s ? 1 : -1, bay); rack(build, 1) }))
  at = new T.Matrix4()
  function network(x, f) {
    for (let i = 0; i < 5; i++) {
      const y = 0.42 + i * 0.4
      box(face, W - 0.04, 0.25, 0.9, x, y, f - 0.5)
      box(dark, W - 0.12, 0.035, 0.012, x, y + 0.098, f - 0.047)
      for (const s of [-1, 1]) box(metal, 0.05, 0.29, 0.03, x + s * (W / 2 - 0.02), y, f - 0.04)
      box(dark, W - 0.04, 0.09, 0.7, x, y + 0.2, f - 0.45)
      for (let k = 0; k < 9; k++) box(metal, 0.02, 0.07, 0.06, x - 0.8 + k * 0.2, y + 0.2, f - 0.08)
      if (i === 4) for (let k = 0; k < 2; k++) box(dark, 0.034, 0.05, 0.012, x + 0.87, y - 0.04 + k * 0.075, f - 0.045)
    }
    core(x, f)
  }
  // the core: a six-slot Cisco chassis. Line cards in slots 1, 2, 5 and 6, two supervisors between them, fans below
  function core(x, f) {
    box(face, W - 0.02, 1.32, 0.9, x, 2.92, f - 0.5)
    for (let s = 0; s < 6; s++) {
      const y = SLOT(s), sup = s === 2 || s === 3
      box(dark, W - 0.1, 0.152, 0.006, x, y, f - 0.049)
      for (const e of [-1, 1]) { box(metal, 0.035, 0.14, 0.05, x + e * 0.872, y, f - 0.025); box(face, 0.02, 0.05, 0.07, x + e * 0.872, y, f - 0.01) }
      if (!sup) continue
      box(face, 0.5, 0.1, 0.012, x - 0.52, y, f - 0.042); box(holes, 0.44, 0.07, 0.008, x - 0.52, y, f - 0.034, 12)
      for (let k = 0; k < 8; k++) { box(metal, 0.104, 0.07, 0.03, x - 0.15 + k * 0.122, y - 0.012, f - 0.035); box(dark, 0.086, 0.05, 0.032, x - 0.15 + k * 0.122, y - 0.012, f - 0.033) }
      for (let k = 0; k < 3; k++) led(0, x - 0.235, y + 0.035 - k * 0.03, f - 0.03, 0.02, 0.012, k === 1 ? 1 : 0)
    }
    box(dark, W - 0.1, 0.24, 0.03, x, 2.41, f - 0.05); box(holes, 0.78, 0.19, 0.02, x + 0.47, 2.41, f - 0.035, 9)
    badge = new T.MeshBasicMaterial({ map: plate(), toneMapped: false }); const tag = new T.Mesh(new T.PlaneGeometry(0.88, 0.22), badge); tag.position.set(x - 0.42, 2.41, f - 0.03); tag.applyMatrix4(at); scene.add(tag)
  }
  function servers(x, f) {
    for (let i = 0; i < 8; i++) {
      const y = 0.42 + i * 0.4
      box(dark, W - 0.04, 0.36, 1, x, y, f - 0.56)
      box(holes, W - 0.36, 0.3, 0.04, x, y, f - 0.05, 9)
      for (const s of [-1, 1]) { box(face, 0.12, 0.34, 0.09, x + s * (W / 2 - 0.09), y, f - 0.03); box(dark, 0.03, 0.2, 0.05, x + s * (W / 2 - 0.09), y, f + 0.02) }
      box(face, W - 0.36, 0.018, 0.05, x, y - 0.16, f - 0.04)
      led(1, x - W / 2 + 0.09, y + 0.135, f + 0.018, 0.07, 0.012, 0)
      for (let k = 0; k < 3; k++) led(1, x + W / 2 - 0.09, y + 0.14 - k * 0.028, f + 0.018, 0.04, 0.012)
    }
  }
  function cooling(x, f) {
    box(metal, W, H - 0.5, 0.05, x, H / 2 - 0.1, f - 0.05)
    for (let i = 0; i < 16; i++) box(dark, W - 0.3, 0.11, 0.03, x, 0.4 + i * 0.175, f - 0.02)
    box(dark, 0.5, 0.3, 0.02, x, H - 0.62, f - 0.015)
    led(1, x, H - 0.56, f, 0.36, 0.05, 0); led(1, x - 0.09, H - 0.66, f, 0.18, 0.03, 0); led(1, x + 0.13, H - 0.66, f, 0.08, 0.03)
  }
  // UPS and power distribution: hot-swap modules below, breaker rows above
  function power(x, f) {
    box(dark, W, H - 0.5, 0.05, x, H / 2 - 0.1, f - 0.05)
    for (let i = 0; i < 5; i++) {
      const y = 0.42 + i * 0.36
      box(face, W - 0.24, 0.3, 0.06, x, y, f - 0.03); box(holes, W - 0.9, 0.2, 0.02, x + 0.16, y, f + 0.004, 7)
      box(metal, 0.05, 0.2, 0.09, x - W / 2 + 0.24, y, f + 0.02); led(1, x + W / 2 - 0.24, y + 0.07, f + 0.004, 0.08, 0.03, 0)
    }
    for (let i = 0; i < 3; i++) {
      const y = 2.42 + i * 0.32
      box(face, W - 0.24, 0.24, 0.04, x, y, f - 0.03)
      for (let k = 0; k < 16; k++) { box(dark, 0.07, 0.15, 0.03, x - 0.72 + k * 0.096, y, f - 0.005); box(metal, 0.03, 0.05, 0.03, x - 0.72 + k * 0.096, y + 0.03, f + 0.012); led(1, x - 0.72 + k * 0.096, y - 0.095, f - 0.008, 0.03, 0.012, 0) }
    }
  }
  // standard cold aisle containment around the rows: end panels, glass roof, sliding glass doors
  const camGeo = [], screens = [panel(false), panel(true)]
  for (const m of screens) m.ready.then(() => renderer.initTexture(m))
  let lcd
  function shell() {
    const len = N * BAY + 0.1, f = FRONT, top = H - 0.25
    for (const s of [-1, 1]) {
      const cx = s * (A + F)
      box(metal, D, top, 0.06, cx, top / 2, f - 0.03)
      box(wall, D - 0.16, top - 0.3, 0.02, cx, top / 2, f + 0.01)
      for (const e of [-1, 1]) box(face, 0.035, top, 0.07, cx + e * (F - 0.02), top / 2, f)
      led(1, cx, top - 0.22, f + 0.025, D - 0.3, 0.02, 0)
      // overhead busbar with a tap-off box for every cabinet
      if (s < 0) { for (const e of [-0.2, 0.2]) box(metal, 0.03, 0.12, len, LADDER + e, H + 0.24, f - len / 2); for (let i = 0; i < 26; i++) box(metal, 0.4, 0.03, 0.05, LADDER, H + 0.2, f - 0.15 - i * 0.4) }
      else box(metal, 0.16, 0.13, len, s * (A + 0.55), H + 0.2, f - len / 2)
      if (s > 0) for (let i = 0; i < N; i++) { const z = f - 0.1 - (i + 0.5) * BAY; box(face, 0.3, 0.24, 0.34, s * (A + 0.55), H + 0.1, z); box(dark, 0.06, 0.3, 0.06, s * (A + 0.55), H - 0.1, z); led(1, s * (A + 0.55), H + 0.1, z + 0.175, 0.06, 0.03, 0) }
      for (const z of [f - 0.6, f - len + 0.6]) { box(face, 0.12, 0.05, 0.12, s * (A - 0.2), H - 0.15, z); camGeo.push(new T.SphereGeometry(0.055, 12, 8).translate(s * (A - 0.2), H - 0.19, z)) }
      box(metal, 0.07, 0.2, len, s * (A + 0.03), H - 0.16, f - len / 2)
      leds.push({ rack: 1, x: s * (A - 0.01), y: H - 0.2, z: f - len / 2, w: len, h: -0.03, blink: 0 })
    }
    box(dark, A * 2 + 0.3, 0.62, 0.12, 0, H + 0.06, f + 0.03)
    for (const e of [-1, 1]) box(metal, A * 2 + 0.3, 0.025, 0.14, 0, H + 0.06 + e * 0.31, f + 0.03)
    // the far doors, shut
    box(wall, A * 2, H, 0.06, 0, H / 2, f - len - 0.05)
    for (const x of [-A + 0.05, -0.03, 0.03, A - 0.05]) box(face, 0.05, H - 0.3, 0.06, x, H / 2 - 0.1, f - len + 0.02)
    for (const x of [-0.12, 0.12]) box(metal, 0.03, 0.6, 0.06, x, 1.8, f - len + 0.05)
    led(1, 0, H - 0.34, f - len + 0.06, 0.5, 0.03, 0)
    // camera over the doors and the touchscreen on the left end panel
    box(face, 0.1, 0.1, 0.16, 1.12, H - 0.32, f + 0.14); camGeo.push(new T.CylinderGeometry(0.035, 0.035, 0.05, 12).rotateX(Math.PI / 2).translate(1.12, H - 0.32, f + 0.24))
    box(face, 0.86, 0.58, 0.05, -A - F, 2.15, f + 0.03)
    lcd = new T.Mesh(new T.PlaneGeometry(0.8, 0.52), new T.MeshBasicMaterial({ map: screens[0], toneMapped: false })); lcd.position.set(-A - F, 2.15, f + 0.058); scene.add(lcd)
    for (let i = 0; i <= N * 2; i++) { box(metal, A * 2, 0.05, 0.05, 0, H - 0.1, f - i * BAY / 2); if (i) box(holes, A * 1.9, 0.015, BAY / 2 - 0.03, 0, 0.01, f - (i - 0.5) * BAY / 2, 3) }
    const glass = new T.MeshStandardMaterial({ color: L.glass, transparent: true, opacity: 0.12, roughness: 0.08, metalness: 0.2, depthWrite: false, envMapIntensity: 3 })
    const roof = new T.Mesh(new T.PlaneGeometry(A * 2, len), glass); roof.rotation.x = Math.PI / 2; roof.position.set(0, H - 0.07, f - len / 2); scene.add(roof)
    for (const s of [-1, 1]) {
      const d = new T.Group()
      d.add(new T.Mesh(new T.PlaneGeometry(A - 0.05, H - 0.32), glass))
      for (const e of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(0.035, H - 0.3, 0.04), face); m.position.x = e * (A / 2 - 0.02); d.add(m) }
      const grip = new T.Mesh(new T.BoxGeometry(0.03, 0.6, 0.07), metal); grip.position.set(-s * (A / 2 - 0.09), -0.1, 0.04); d.add(grip)
      d.position.set(s * A / 2, (H - 0.28) / 2, f + 0.09); d.userData = { shut: s * A / 2, open: s * (A - 0.03) }
      scene.add(d); doors.push(d)
    }
  }
  function storage(x, f) {
    for (let i = 0; i < 2; i++) { // 4U shelf, 24 large drives
      const y = 0.52 + i * 0.76
      box(dark, W - 0.04, 0.72, 1, x, y, f - 0.58)
      for (const s of [-1, 1]) box(face, 0.09, 0.7, 0.1, x + s * (W / 2 - 0.06), y, f - 0.03)
      for (let c = 0; c < 4; c++) for (let k = 0; k < 6; k++) {
        const dx = x - 0.6 + c * 0.4, dy = y - 0.285 + k * 0.114
        box(face, 0.38, 0.1, 0.08, dx, dy, f - 0.06); box(holes, 0.24, 0.06, 0.02, dx - 0.04, dy, f - 0.015, 9); box(metal, 0.05, 0.075, 0.05, dx + 0.145, dy, f - 0.01)
        led(2, dx + 0.1, dy, f - 0.012, 0.016, 0.05, k % 3 ? 1 : 0)
      }
    }
    for (let i = 0; i < 2; i++) { // controllers with 24 small drives
      const y = 1.88 + i * 0.44
      box(dark, W - 0.04, 0.4, 1, x, y, f - 0.58)
      for (const s of [-1, 1]) box(face, 0.09, 0.38, 0.1, x + s * (W / 2 - 0.06), y, f - 0.03)
      for (let k = 0; k < 24; k++) { const dx = x - 0.782 + k * 0.068; box(face, 0.058, 0.34, 0.08, dx, y, f - 0.06); box(holes, 0.04, 0.2, 0.02, dx, y + 0.04, f - 0.015, 9); led(2, dx, y - 0.13, f - 0.016, 0.03, 0.014, k % 4 ? 1 : 0) }
    }
    for (let i = 0; i < 4; i++) box(metal, W - 0.06, 0.24, 0.03, x, 2.68 + i * 0.26, f - 0.04)
  }
  function firewalls(x, f) {
    for (let i = 0; i < 5; i++) {
      const y = 0.5 + i * 0.68
      box(face, W - 0.04, 0.5, 1, x, y, f - 0.55)
      box(holes, 0.9, 0.36, 0.02, x + 0.38, y, f - 0.045, 9)
      box(dark, 0.62, 0.36, 0.02, x - 0.5, y, f - 0.045)
      for (let k = 0; k < 8; k++) {
        const px = x - 0.71 + (k % 4) * 0.14, py = y + (k > 3 ? -0.1 : 0.02)
        box(metal, 0.11, 0.08, 0.03, px, py, f - 0.03); box(dark, 0.085, 0.055, 0.032, px, py, f - 0.027)
        if (FW[i].includes(k)) led(3, px, py + 0.055, f - 0.03, 0.05, 0.01)
      }
      led(3, x - 0.5, y + 0.135, f - 0.03, 0.5, 0.028, 0)
      for (const s of [-1, 1]) box(metal, 0.04, 0.34, 0.1, x + s * (W / 2 - 0.05), y, f - 0.01)
    }
  }
  shell()
  scene.add(new T.Mesh(mergeGeometries(camGeo), new T.MeshStandardMaterial({ color: '#0a0d0c', roughness: 0.1, metalness: 0.6, envMapIntensity: 4 })))
  for (const [mat, list] of parts) scene.add(new T.Mesh(mergeGeometries(list), mat))

  // ---------- switch ports: 24 x 2 on every switch
  const HERO = 4, LOCK = 6 // ports 13 to 22: five columns, both rows, two for each letter of HASNI
  const ports = []
  for (let i = 0; i < 5; i++) for (let c = 0; c < 24; c++) for (let r = 0; r < 2; r++) {
    ports.push({ hero: i === HERO, dead: i === HERO && c >= LOCK && c < LOCK + 5, col: c - LOCK, p: V(-0.79 + c * 0.066 + Math.floor(c / 6) * 0.02, 0.42 + i * 0.4 + 0.032 - r * 0.082, F - 0.045) })
  }
  // core line cards: ports 45 to 48 of slot 1 go to the firewall, two in slot 6 come up from SW-03
  for (const s of [0, 1, 4, 5]) for (let c = 0; c < 24; c++) for (let r = 0; r < 2; r++) {
    ports.push({ core: s, link: s ? s === 5 && (c === 20 || c === 21) && !r : c > 21, wire: s % 4 && c > 8 && (c + s) % 3 === 0 && r, p: V(-0.79 + c * 0.066 + Math.floor(c / 6) * 0.02, SLOT(s) + 0.037 - r * 0.074, F - 0.045) })
  }
  const links = ports.filter(o => o.link)
  const shape = new T.Shape([[-.03, -.036], [.03, -.036], [.03, .036], [-.03, .036]].map(a => new T.Vector2(...a)))
  shape.holes.push(new T.Path([[-.023, -.027], [-.023, .016], [-.011, .016], [-.011, .027], [.011, .027], [.011, .016], [.023, .016], [.023, -.027]].map(a => new T.Vector2(...a))))
  const housing = new T.InstancedMesh(new T.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }), dark, ports.length)
  at = NET
  const wired = i => ports[i].core === undefined ? (i * 7919) % 11 > 2 && i % 4 < 2 : ports[i].link || ports[i].wire
  ports.forEach((o, i) => {
    housing.setMatrixAt(i, NET.clone().multiply(new T.Matrix4().makeTranslation(o.p)))
    const on = o.hero ? !o.dead : wired(i)
    led(0, o.p.x, o.p.y - 0.005, o.p.z + 0.003, 0.046, 0.044, o.dead ? 3 : on ? 2 : 4)
    if (on && !o.dead) led(0, o.p.x + 0.018, o.p.y + 0.031, o.p.z + 0.0235, 0.012, 0.005)
  })
  housing.computeBoundingSphere()
  scene.add(housing)
  const locked = ports.filter(o => o.dead), spot = locked[0].p.clone().add(locked[9].p).multiplyScalar(0.5).add(V(0, 0, 0.02)), port = spot.clone().applyMatrix4(NET)

  // ---------- every small light in one draw. blink: 0 steady, 1 activity, 2 port, 3 the locked port, 4 empty
  const fix = { value: 0 }
  const ledGeo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  ledGeo.instanceCount = leds.length
  ledGeo.setAttribute('aPos', new T.InstancedBufferAttribute(new Float32Array(leds.flatMap(l => [l.x, l.y, l.z])), 3))
  ledGeo.setAttribute('aSize', new T.InstancedBufferAttribute(new Float32Array(leds.flatMap(l => [l.w, l.h])), 2))
  ledGeo.setAttribute('aKind', new T.InstancedBufferAttribute(new Float32Array(leds.flatMap((l, i) => [l.rack, l.blink, (i * 0.618) % 1])), 3))
  const ledMesh = new T.Mesh(ledGeo, new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, lit, storm, fix, calm, heroY: { value: 0.42 + 4 * 0.4 }, hues: { value: HUES }, bad: { value: BAD }, back: { value: new T.Color(L.blue) } },
    vertexShader: `attribute vec3 aPos,aKind; attribute vec2 aSize; varying vec2 vUv; varying vec3 k; varying float d,off; uniform float heroY,calm;
      void main(){ off=1.-calm*.86*step(.15,abs(aPos.y-heroY)); vUv=uv; k=aKind; vec2 q=position.xy*aSize; vec4 m=modelViewMatrix*vec4(aPos+(aSize.y<0.?vec3(0.,q.y,q.x):vec3(q,0.)),1.); d=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float time,fix; uniform vec4 lit; uniform vec2 storm; uniform vec3 hues[4],bad,back; varying vec2 vUv; varying vec3 k; varying float d,off;
      void main(){
        float on = k.x<.5?lit.x:k.x<1.5?lit.y:k.x<2.5?lit.z:lit.w, a=1.; vec3 live=hues[int(k.x+.5)], c=live;
        float hole=.35+.65*smoothstep(.75,.0,length(vUv-vec2(.5,.35)));
        if(k.y>3.5) a=.03;
        else if(k.y>2.5){ c=mix(bad*(1.1+.7*sin(time*4.2)),back*1.5,fix); a=hole; }
        else if(k.y>1.5) a=hole*(.55+.45*step(.35,fract(sin(floor(time*(3.+k.z*5.))+k.z*91.)*43758.)));
        else if(k.y>.5) a=.25+.75*step(.4,fract(sin(floor(time*(2.+k.z*6.))+k.z*77.)*43758.));
        float wild=k.y>3.5?0.:k.x<.5?storm.x:storm.y; c=mix(c,bad,step(.02,wild)); a=mix(a,step(.5,fract(sin(floor(time*(5.+k.z*5.))+k.z*63.)*43758.)),wild); on=max(on,wild);
        if(k.y>1.5) a*=1.-.7*step(.62,vUv.y)*step(.45,fract(vUv.x*9.));
        gl_FragColor=vec4(c*a*on*off*1.15*smoothstep(34.,9.,d),1.);
        #include <colorspace_fragment>
      }` }))
  ledMesh.frustumCulled = false
  scene.add(ledMesh)

  // ---------- cables. Every port of the main switch feeds a letter of the name: along the cable manager, up the
  // side of the rack, over the roof on the ladder, over the visitor's head and down into the top of each letter. The ten locked ports feed HASNI
  const heroPorts = ports.filter(o => o.hero)
  const TONES = Array.from({ length: 10 }, (_, k) => new T.Color(k < 5 ? L.fibre : L.blue)) // ASRUL yellow, HASNI blue
  const EDGE = TONES.map((_, k) => new T.Color(k < 5 ? L.edge : L.blueEdge)), send = { value: 0 }
  const plugs = new T.InstancedMesh(new T.BoxGeometry(0.028, 0.02, 0.045), new T.MeshLambertMaterial({ color: '#7d8783' }), heroPorts.length)
  heroPorts.forEach((o, i) => plugs.setMatrixAt(i, NET.clone().multiply(new T.Matrix4().makeTranslation(o.p.x, o.p.y - 0.004, o.p.z + 0.03))))
  scene.add(plugs)
  const move = { value: V() }, shift = { value: Array.from({ length: 10 }, () => V()) }, wake = { value: 0 }
  const cableMat = new T.ShaderMaterial({
    uniforms: { time, send, calm, move, shift, wake, volts: { value: volts }, tones: { value: TONES }, idle: { value: new T.Color(L.idle) } },
    vertexShader: `attribute vec4 aC; attribute vec2 aW; uniform vec3 move,shift[10]; varying vec4 k; varying float u; varying vec3 n;
      void main(){ k=aC; u=uv.x; n=normalize(normalMatrix*normal); vec3 c=position-normal*.01+move*aW.x+shift[int(aC.z)]*aW.y;
        float d=-(modelViewMatrix*vec4(c,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(c+normal*max(d*.0015,.0085),1.); }`,
    fragmentShader: `uniform float time,send,calm,wake; uniform vec4 volts; uniform vec3 tones[10],idle; varying vec4 k; varying float u; varying vec3 n;
      void main(){
        vec3 live=tones[int(k.z+.5)], sheath=live*(.95+.2*k.x);
        float shade=(.3+.7*clamp(dot(n,normalize(vec3(-.3,.8,.55))),0.,1.))*(.12+.88*volts.x);
        float on=k.y>.5?send:wake, head=on*1.15, w=fract(u*3.-time*(.22+k.x*.16)+k.x*7.);
        float run=pow(w,14.)*smoothstep(1.,.985,w)*smoothstep(head,head-.1,u)*step(.01,on);
        run+=2.4*smoothstep(.06,.0,abs(u-on*1.05))*step(.01,on)*step(on,.99);
        vec3 c=mix(idle*(.8+.2*k.x),sheath,k.y>.5?smoothstep(on*1.1,on*1.1-.1,u)*step(.001,on):1.)*shade;
        if(k.w>.5){ c*=1.-.72*calm; run*=.5*(1.-calm); }
        gl_FragColor=vec4(c+mix(live,vec3(1.),.35)*run*1.1,1.);
        #include <colorspace_fragment>
      }` })
  let cables, route, pos2, look2, pace
  // act two: a red light runs along the route, always a little ahead of the view. How far it is at each camera key
  const HEAD = [0, 1.6, 2.8, 4, 5.6, 7.6, 10.5, 16.5, 23, 29.5, 35], head = { value: 0 }, calmed = { value: 0 }
  const trail = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { head, calmed, bad: { value: BAD }, good: { value: SAFE } },
    vertexShader: 'varying float u; void main(){ u=uv.x; vec3 c=position-normal*.017; float d=-(modelViewMatrix*vec4(c,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(c+normal*max(d*.0032,.017),1.); }',
    fragmentShader: `uniform float head,calmed; uniform vec3 bad,good; varying float u; void main(){ float r=head-u; if(r<0.) discard; gl_FragColor=vec4(mix(bad,good,calmed)*(1.3*exp(-r*16.)+.22),1.); 
      #include <colorspace_fragment>
    }` }))
  trail.frustumCulled = false; trail.visible = false; scene.add(trail)
  // seed, dead, letter, other switch | how far each ring follows the name, and its own letter
  function tube(curve, segs, info, follow) {
    curve.getUtoTmapping = t => t // same detail in every bend, so the short bends at the ports stay round
    const g = new T.TubeGeometry(curve, segs, 0.01, 5), n = g.attributes.position.count, c = new Float32Array(n * 4), f = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { c.set(info, i * 4); f.set(follow ? follow(g.attributes.uv.getX(i)) : [0, 0], i * 2) }
    g.setAttribute('aC', new T.BufferAttribute(c, 4)); g.setAttribute('aW', new T.BufferAttribute(f, 2)); return g
  }
  const line3 = pts => { const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); c.getUtoTmapping = t => t; return c }
  let toDisk
  const toYears = line3([V(0, 0.12, -6), V(0, 0.12, 0), V(0.2, 0.12, 3), V(3.5, 0.12, 4.6), V(9.5, 0.12, 4.4), V(15, 0.12, 4.9), V(20.5, 0.12, 4.4), V(28.3, 0.12, 4.6)])
  function wire() {
    const list = [], S = name.scale.x, z = name.position.z, sky = name.position.y + (CAP + 0.5) * S
    let feed = 0, path
    heroPorts.forEach((o, i) => {
      const j = (i * 0.618) % 1 - 0.5, h = (i * 0.754) % 1 - 0.5, up = i % 2 ? -1 : 1, my = o.p.y + (up > 0 ? 0.165 : -0.12) + j * 0.05
      const k = o.dead ? 5 + o.col : Math.floor(feed++ * 5 / 38), m = letters[k], lx = name.position.x + (m.userData.x + m.userData.top + j * 0.16) * S, ly = name.position.y + (m.userData.y + CAP) * S
      const pts = [o.p.clone(), V(o.p.x, o.p.y - 0.004, o.p.z + 0.08), V(o.p.x - 0.03, my, F + 0.06 + h * 0.03), V(lerp(o.p.x, -0.95, 0.6), my, F + 0.07 + h * 0.04), V(-0.95, my + 0.05, F + 0.07 + h * 0.05),
        V(-1.0 + j * 0.08, 2.9, F + 0.07 + h * 0.06), V(-1.0 + j * 0.08, H - 0.1, F + 0.07 + h * 0.06)].map(p => p.applyMatrix4(NET))
      pts.push(V(-A - 0.1 + j * 0.1, H + 0.3, 0.05 + h * 0.1), V(LADDER + j * 0.3, H + 0.25 + (h + .5) * 0.08, 0.7), V(LADDER + j * 0.3, H + 0.25 + (h + .5) * 0.08, FRONT - 0.2),
        V(lerp(lx, LADDER, 0.8) + j * 0.12, lerp(sky, H, 0.6) + h * 0.08, lerp(z, FRONT, 0.76)), V(lerp(lx, LADDER, 0.32), sky + h * 0.08, lerp(z, FRONT, 0.36)),
        ...m.userData.y ? [V(lx, ly + 0.1, z - 0.4), V(lx, ly - 0.14 * S, z - 0.16), V(lx, ly - 0.16 * S, z + 0.04)] : [V(lx, ly + 0.34 * S, z - 0.12), V(lx, ly + 0.14 * S, z + 0.13), V(lx, ly - 0.05, z + 0.14)])
      const N1 = pts.length - 1
      if (o === locked[0]) path = pts.map(q => q.clone())
      list.push(tube(new T.CatmullRomCurve3(pts, false, 'centripetal'), 150, [j + 0.5, +o.dead, k, 0], u => [smoothstep(u * N1, N1 - 3.4, N1 - 1.8), smoothstep(u * N1, N1 - 3.2, N1 - 1.6)]))
    })
    // the other switches are patched down into the raised floor
    ports.forEach((o, i) => {
      if (o.hero || o.link || !wired(i)) return
      const j = (i * 0.618) % 1 - 0.5, h = (i * 0.754) % 1 - 0.5, my = o.core ? o.p.y - 0.045 + h * 0.02 : o.p.y + (i % 2 ? -0.12 : 0.165) + j * 0.05
      list.push(tube(new T.CatmullRomCurve3([o.p.clone(), V(o.p.x, o.p.y, o.p.z + 0.07), V(o.p.x + 0.03, my, F + 0.05 + h * 0.03), V(0.93, my - 0.03, F + 0.06 + h * 0.05), V(1 + j * 0.09, my - 0.25, F + 0.06 + h * 0.06), V(1 + j * 0.09, 0, F + 0.06 + h * 0.06)].map(p => p.applyMatrix4(NET)), false, 'centripetal'), 26, [j + 0.5, 0, 0, 1]))
    })
    // SW-03 goes up into slot 6 of the core, and the core goes out of slot 1 along the top of the row to the firewall
    const run = (pts, seed) => list.push(tube(new T.CatmullRomCurve3(pts.map(q => q.clone().applyMatrix4(NET)), false, 'centripetal'), 90, [seed, 0, 0, 0]))
    const inn = links.filter(o => o.core === 5).map(o => o.p), out = links.filter(o => o.core === 0).map(o => o.p).reverse()
    const climb = (q, n) => [V(0.87, hy - 0.04 + n * 0.075, F - 0.04), V(0.88, hy - 0.03 + n * 0.075, F + 0.07), V(1.0 + n * 0.03, hy + 0.3, F + 0.1), V(0.97 + n * 0.03, q.y - 0.09, F + 0.1), V(q.x + 0.1, q.y - 0.08, F + 0.09), V(q.x, q.y - 0.01, F + 0.06), q]
    inn.forEach((q, n) => run(climb(q, n), 0.3 + n * 0.4))
    const top = (q, d, b) => [q, V(q.x, q.y, F + 0.06), V(1.0 + d, q.y - 0.02, F + 0.1 + b), V(1.5, 3.3 + d, F + 0.1 + b)]
    const hop = [...top(out[0], 0, 0), V(2.9, 3.3, F + 0.1), V(3.22, 3.05, F + 0.1), V(3.3, 2.4, F + 0.1), V(3.36, 1.98, F + 0.1), V(3.49, 1.9, F + 0.07), V(3.49, 1.88, F - 0.02)]
    const jack = (fw, k) => V(2 * BAY - 0.71 + (k % 4) * 0.14, 0.5 + fw * 0.68 + (k > 3 ? -0.1 : 0.02), F - 0.02)
    let n = 0
    FW.forEach((set, fw) => set.forEach(k => {
      const e = jack(fw, k); if (k === 7 || (fw === 2 && k === 4)) return // port 5 of the middle one is the storage link
      const d = (n % 5 - 2) * 0.026, b = (n % 3) * 0.028, side = 3.3 + d, main = fw === 2; n++
      const start = main ? top(out[k], d, b) : [V(1.04 + d, 0, F + 0.08 + b), V(1.04 + d, 1.5, F + 0.08 + b), V(1.05 + d, 3.08, F + 0.1 + b), V(1.5, 3.3 + d, F + 0.1 + b)]
      run([...start, V(2.9, 3.3 + d, F + 0.1 + b), V(3.2 + d, 3.08, F + 0.1 + b), ...e.y < 2.3 ? [V(side, 2.5, F + 0.1 + b)] : [], V(side + 0.02, e.y + 0.14, F + 0.09 + b), V((side + e.x) / 2, e.y + 0.05, F + 0.1 + b), V(e.x, e.y + 0.01, F + 0.07), e], 0.15 + (n * 0.618) % 0.8)
    }))
    const a = jack(2, 7), z2 = jack(3, 7)
    run([a, V(a.x, a.y, F + 0.07), V(a.x + 0.1, lerp(a.y, z2.y, 0.5), F + 0.12), V(z2.x, z2.y, F + 0.07), z2], 0.5)
    if (!toDisk) {
      const q = jack(2, 4), n3 = (x, y, z) => net3(x, y, z)
      toDisk = line3([n3(q.x, q.y, q.z), n3(q.x, q.y, F + 0.07), n3(3.3, 1.84, F + 0.12), n3(3.2, 3.1, F + 0.12), n3(3.2, H - 0.1, F + 0.08), V(-A - 0.1, H + 0.3, -4.45), V(-0.6, H + 0.42, -4.3), V(0.6, H + 0.42, -4.1), V(1.5, H + 0.3, -3.7), V(1.6, H + 0.02, -3.4), V(1.6, H - 0.3, -3.35)])
    }
    list.push(tube(toDisk, 130, [0.5, 0, 0, 0]))
    route = new T.CatmullRomCurve3([...path.reverse(), ...[V(0.1, hy - 0.11, F - 0.02), V(0.8, hy - 0.11, F - 0.02), ...climb(inn[0], 0), V(0.7, 2.8, F + 0.01), V(0.77, 3.3, F + 0.01), ...hop].map(q => q.clone().applyMatrix4(NET))], false, 'centripetal')
    route.getUtoTmapping = t => t
    trail.geometry.dispose(); trail.geometry = new T.TubeGeometry(route, 500, 0.017, 5)
    // beside the cable all the way: up over the name, along to the roof ladder, down through the roof with it,
    // past SW-03, square in front of the core, then along the top of the row to the firewall
    const on = n => route.getPoint(n / (route.points.length - 1)), by = (n, x, y, z) => on(n).add(V(x, y, z)), hx = on(0).x
    pos2 = new T.CatmullRomCurve3([pos.points[0], V(lerp(x0, hx, 0.5), sky - 0.6, z + 5.4), V(hx + 0.5, sky + 0.9, z + 2.9), by(3.6, 0.9, 0.75, 2.3), by(5.2, 1.1, 0.95, 2.1), V(-0.1, H + 1.05, 0.5),
      V(0.45, 3.1, -0.75), net3(o ? 0.5 : 0.05, hy + 0.35, F + 1.75), net3(o ? 0.3 : 0.1, 2.93, F + (o ? 2.3 : 1.95)), net3(2.1, 2.85, F + 1.7), net3(o ? 3.9 : 4.05, o ? 1.75 : 1.95, F + (o ? 1.75 : 1.6))])
    look2 = new T.CatmullRomCurve3([look.points[0], V(lerp(x0, hx, 0.6), sky - 0.9, z - 1), on(HEAD[2]), on(HEAD[3]), on(HEAD[4]), on(HEAD[5]), on(HEAD[6]), net3(o ? 0.7 : 0.25, hy + 0.15, F), net3(o ? 0.3 : 0, 2.9, F), net3(2.3, 2.9, F), net3(o ? 3.95 : 4.0, o ? 1.6 : 1.88, F)])
    // act two spends the scroll evenly over distance and turning, and lingers in front of the core
    const was = V(), dir = V(), wasDir = V(), mode = act; let sum = 0; act = 2; pace = null
    const cost = Array.from({ length: 241 }, (_, i) => {
      const u = i / 240; pose(u, 0); dir.copy(aim).sub(eye).normalize()
      if (i) sum += was.distanceTo(eye) * 0.32 + 1.5 * wasDir.angleTo(dir) + 0.012 + 0.03 * Math.exp(-(((u - 0.795) / 0.035) ** 2))
      was.copy(eye); wasDir.copy(dir); return sum
    })
    pace = cost.map(c => c / sum); act = mode
    if (!leg3) {
      const on3 = n => toDisk.getPoint(n / 10), on4 = n => toHome.getPoint(n / 11), S = V(-1.02, 1.6, -3.35), D = V(1.25, 1.22, -3.35)
      leg3 = leg([pos2.points[10], V(0.55, 2.1, -5.5), V(0.45, 1.9, -5.75), V(-0.1, 1.75, -5.55), V(-0.75, 1.7, -4.4), S], [look2.points[10], on3(2.5), on3(5), on3(7.5), V(1.25, 2, -3.4), D], toDisk, [0, 2.5, 5, 7.6, 10, 10], 0.08, 0.78)
      leg4 = leg([S, V(-0.35, 3, -2.72), V(-0.5, 4.9, -2.55), V(-2.7, 4.3, -3.2), V(-4.5, 1.6, -5.3), V(-4.2, 2.6, -4.9), V(-3, 5.3, -3.1), V(-0.5, 5.1, -2.5), V(-0.35, 3.2, -2.72), S],
        [D, V(-0.2, 4.4, -4.3), V(-3.4, 3.4, -5.6), V(-5.5, 1.7, -6.6), V(-5.95, 1.3, -6.95), on4(2), on4(4.7), on4(7.6), on4(10.2), D], toHome, [0, 0, 0, 0, 0, 2, 4.7, 7.6, 10.4, 11], 0.485, 0.98, 0.415)
      trail3 = streak(toDisk); trail3.material.uniforms.calmed.value = 1; trail4 = streak(toHome); trail4.material.blending = T.NormalBlending; trail4.material.fragmentShader = trail4.material.fragmentShader.replace('.22', '.6') // solid red: added onto a blue cable it turns pink
    }
    if (!leg5) {
      const X = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      // back from the storage rack to the far end, under the loop, then slowly down the aisle while the calls are made
      leg5 = leg([V(-1.02, 1.6, -3.35), V(-0.75, 1.75, -4.7), V(-0.1, 1.9, -6.6), V(0.3, 2, -8), V(0.35, 2, -7.9), V(0.1, 1.95, -7.3), V(-0.15, 1.9, -6.4), V(-0.1, 1.85, -5.3), V(0, 1.75, -4.2)],
        [V(1.25, 1.22, -3.35), V(1.2, 1.6, -2.6), V(0.6, 2.2, -0.5), V(0, 2.3, 0), V(0, 2.25, 0), V(0, 2.1, 0), V(0, 1.95, 0.5), V(0, 1.8, 1), V(0, 1.6, 2)], toHome, X, 2, 3, 2, 0.5)
      leg6 = leg([V(0, 1.75, -4.2), V(0, 1.8, -1), V(0.15, 1.9, 2.2), V(3, 2, 4.7), V(8.2, 2, 4.4), V(13.6, 2, 4.8), V(19, 2, 4.5), V(22.3, 2.1, 4.6)],
        [V(0, 1.6, 2), V(0, 1.9, 5), V(4.2, 2, 4.2), V(9.5, 1.9, o ? 3.2 : 2.6), V(15, 1.9, o ? 5.8 : 6.6), V(20.5, 1.9, o ? 3.2 : 2.6), V(28.5, 2, 4.6), V(28.5, o ? 1.35 : 1.95, 4.6)], toYears, X, 2, 3)
      const home0 = pos.points[0], seen0 = look.points[0]
      leg7 = leg([V(22.3, 2.1, 4.6), V(20.5, 3.6, 8), V(15, 5.6, 14), V(7, 4.4, home0.z + 1.5), home0], [V(28.5, o ? 1.35 : 1.95, 4.6), V(24, 2.2, -4), V(6, 3, 1), V(0, 3.6, 3), seen0], toYears, X, 2, 3)
      trail6 = streak(toYears); trail6.material.uniforms.good.value = new T.Color(L.fibre); trail6.material.uniforms.calmed.value = 1; trail6.material.fragmentShader = trail6.material.fragmentShader.replace('.22', '.5')
    }
    if (cables) { cables.geometry.dispose(); cables.geometry = mergeGeometries(list) } else { cables = new T.Mesh(mergeGeometries(list), cableMat); cables.frustumCulled = false; scene.add(cables) }
  }


  // ---------- acts three and four: the storage rack, and a PC somewhere else in the building
  const STO = place(1, 2), DRIVES = 48
  const bars = new T.InstancedMesh(new T.PlaneGeometry(1, 1).translate(0.5, 0, 0), new T.MeshBasicMaterial({ toneMapped: false }), DRIVES), barM = new T.Matrix4(), barC = new T.Color(), FULL = new T.Color(L.fibre), TIDY = new T.Color('#25c06a')
  bars.frustumCulled = false; scene.add(bars)
  // how full each drive is. tidy and hit run 0 to 1 and sweep over the drives
  function fillBars(tidy, hit) {
    for (let i = 0; i < DRIVES; i++) {
      const s = i / 24 | 0, c = (i % 24) / 6 | 0, k = i % 6, order = (5 - k + (1 - s) * 6) / 12, t = smoothstep(tidy * 1.4, order, order + 0.4), r = hit * (s && k > 3 ? 1 : 0)
      const x = -0.76 + c * 0.4, y = 0.52 + s * 0.76 - 0.285 + k * 0.114
      bars.setMatrixAt(i, barM.makeScale(0.24 * lerp(0.86 + 0.14 * ((i * 0.618) % 1), 0.26 + 0.24 * ((i * 0.618) % 1), t), 0.05, 1).setPosition(x, y, F + 0.004).premultiply(STO))
      bars.setColorAt(i, barC.copy(FULL).lerp(TIDY, t).lerp(BAD, r))
    }
    bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true
  }
  fillBars(0, 0)
  const pc = new T.Group(), pcAt = V(-6, 0, -7), slab = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z)
  pc.add(new T.Mesh(mergeGeometries([slab(1.7, 0.05, 0.8, 0, 0.8, 0), slab(0.05, 0.8, 0.7, -0.8, 0.4, 0), slab(0.05, 0.8, 0.7, 0.8, 0.4, 0)]), face))
  pc.add(new T.Mesh(mergeGeometries([slab(1.16, 0.7, 0.05, 0, 1.36, -0.1), slab(0.1, 0.3, 0.05, 0, 0.95, -0.14), slab(0.4, 0.02, 0.24, 0, 0.835, -0.1), slab(0.7, 0.025, 0.22, 0, 0.84, 0.2), slab(0.2, 0.44, 0.44, 0.66, 1.045, -0.1)]), dark))
  const pcFaces = [0, 2, 4, 7, -1].map(pcScreen); for (const m of pcFaces) m.ready.then(() => renderer.initTexture(m))
  const pcGlass = new T.Mesh(new T.PlaneGeometry(1.08, 0.62), new T.MeshBasicMaterial({ map: pcFaces[0], toneMapped: false })); pcGlass.position.set(0, 1.36, -0.072); pc.add(pcGlass)
  pc.position.copy(pcAt); pc.rotation.y = Math.PI / 4; pc.visible = false; scene.add(pc)
  const toHome = line3([V(-6.2, 1.1, -7.25), V(-6.4, 1.7, -7.45), V(-6.3, 3.4, -7.2), V(-5.2, 4.7, -6.5), V(-3.4, 4.75, -5.4), V(LADDER, H + 0.32, -4.9), V(LADDER + 0.35, H + 0.36, -4.4), V(-0.6, H + 0.5, -4.15), V(0.6, H + 0.5, -3.95), V(1.5, H + 0.34, -3.55), V(1.64, H + 0.04, -3.28), V(1.64, H - 0.3, -3.25)])
  const pcCable = new T.Mesh(tube(toHome, 130, [0.3, 0, 7, 0]), cableMat); pcCable.frustumCulled = false; pcCable.visible = false; scene.add(pcCable)
  const streak = path => { const m = new T.Mesh(new T.TubeGeometry(path, 320, 0.017, 5), trail.material.clone()); m.frustumCulled = false; m.visible = false; scene.add(m); return m }
  let trail3, trail4, leg3, leg4
  // one stretch of camera path beside a cable. Like act two: scroll is spent evenly over distance and turning, and the view holds on the light
  function leg(E, A2, path, heads, from, to, stay = 2, slow = 2) { // stay: where the view lingers; slow: from where it takes its time
    const n = E.length - 1, ce = new T.CatmullRomCurve3(E), ca = new T.CatmullRomCurve3(A2), top = path.points.length - 1
    const light = u => { const k = clamp(u * n, 0, n - 1e-4), i = Math.floor(k); return lerp(heads[i], heads[i + 1], k - i) / top }
    const at = u => {
      ce.getPoint(u, eye); ca.getPoint(u, aim)
      const hold = smoothstep(u, from, from + 0.1) * (1 - smoothstep(u, to - 0.14, to))
      if (hold) { tmp2.set(0, 0, 0); for (let i = -3; i < 4; i++) tmp2.add(path.getPoint(light(clamp(u + i * 0.016, 0, 1)), tmp)); aim.lerp(tmp2.divideScalar(7), hold) }
    }
    const was = V(), dir = V(), wasDir = V(); let sum = 0
    const table = Array.from({ length: 241 }, (_, i) => { at(i / 240); dir.copy(aim).sub(eye).normalize(); if (i) sum += (1 + 3 * smoothstep(i / 240, slow - 0.08, slow + 0.08)) * was.distanceTo(eye) * 0.32 + 1.5 * wasDir.angleTo(dir) + 0.012 + (Math.abs(i / 240 - stay) < 0.055 ? 0.1 : 0); was.copy(eye); wasDir.copy(dir); return sum }).map(c => c / sum)
    const warp = t => { if (t <= 0 || t >= 1) return clamp(t, 0, 1); let i = 1; while (table[i] < t) i++; return (i - 1 + (t - table[i - 1]) / (table[i] - table[i - 1])) / 240 }
    return { at: t => at(warp(t)), light: t => light(warp(t)), key: warp }
  }

  // ---------- floor, back glow, dust
  const glowTex = radial()
  const glow = (x, y, z, w, h, color, o, flat) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: glowTex, color, opacity: o, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }))
    m.position.set(x, y, z); if (flat) m.rotation.x = -Math.PI / 2
    scene.add(m); return m
  }
  const floor = new T.Mesh(new T.PlaneGeometry(90, 70), new T.MeshLambertMaterial({ color: L.floor }))
  floor.rotation.x = -Math.PI / 2; scene.add(floor)
  // matrix rain: down the back wall, then out across the floor towards the visitor. Same signs and green as his first site.
  // It runs weak while the network is down and at full strength once the ports are back
  const rush = { value: 0 }, up = { value: 0 }, view = { value: V(1, 1, 1) } // canvas size, and how much of the intro text is showing
  const wallGeo = new T.PlaneGeometry(110, 44).translate(0, 22, -14.6), floorGeo = new T.PlaneGeometry(110, 44).rotateX(-Math.PI / 2).translate(0, 0.006, 7.4)
  for (const g of [wallGeo, floorGeo]) { const q = g.attributes.position, a = g.attributes.uv; for (let i = 0; i < q.count; i++) a.setXY(i, q.getX(i), g === wallGeo ? 44 - q.getY(i) : 44 + q.getZ(i) + 14.6) }
  const rain = new T.Mesh(mergeGeometries([wallGeo, floorGeo]), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: rush, up, view, signs: { value: signs() }, green: { value: new T.Color('#23d18b') } },
    vertexShader: 'varying vec2 c; varying float d; void main(){ c=uv; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform float time,up; uniform vec3 view; uniform sampler2D signs; uniform vec3 green; varying vec2 c; varying float d;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){
        vec2 g=c/vec2(.36,.44), id=floor(g), f=fract(g);
        float a=h(vec2(id.x,1.)), b=h(vec2(id.x,2.)), gap=26.+b*34., r=mod(floor(time*(5.+a*8.))+a*400.-id.y,gap);
        float glow=exp(-r*(.13+b*.1))*step(.12,h(vec2(id.x,3.)));
        float n=floor(h(id+floor(time*(.4+b)+a*9.))*64.);
        vec2 cell=vec2(mod(n,8.),floor(n/8.)), dx=dFdx(g)/8., dy=dFdy(g)/8.;
        float ink=textureGrad(signs,(cell+vec2(f.x,1.-f.y))/8.,dx*vec2(1.,-1.),dy*vec2(1.,-1.)).r;
        // thin out behind the intro text
        vec2 s=gl_FragCoord.xy/view.xy; float text=view.x>view.y?smoothstep(.4,.3,s.x)*smoothstep(.56,.48,s.y):smoothstep(.3,.24,s.y);
        vec3 col=mix(green,vec3(.8,1.,.9),step(r,.5)*.7);
        gl_FragColor=vec4(col*ink*glow*mix(.5,1.,up)*(1.-.85*text*view.z)*smoothstep(44.,16.,d)*smoothstep(1.5,5.,d)*RAIN,1.);
        #include <colorspace_fragment>
      }`.replace('RAIN', '1.3') }))
  rain.frustumCulled = false; scene.add(rain)
  const haze0 = glow(0, 5, -14, 64, 34, '#0b3323', 0.6)
  const pool = glow(0, 0.03, FRONT + 1.6, 7, 5, L.fibre, 0, true)
  const spark = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: BAD, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); spark.visible = false; scene.add(spark)
  const alarm = glow(0, 0, 0, 1.3, 0.8, BAD, 0); alarm.position.copy(net3(3.9, 1.95, F + 0.02)); alarm.rotation.y = Math.PI / 2
  const halo = glow(port.x + 0.07, port.y, port.z, 0.72, 0.42, BAD, 1); halo.rotation.y = Math.PI / 2
  const dustGeo = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(Array.from({ length: 500 }, (_, i) => [((i * 0.7548) % 1 - .5) * 20, ((i * 0.5698) % 1) * 5.5, ((i * 0.3819) % 1) * 17 - 3]).flat()), 3))
  const dust = new T.Points(dustGeo, new T.PointsMaterial({ map: glowTex, color: L.live, size: 0.035, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending }))
  scene.add(dust)

  // ---------- lights: Network, the front of the room, Storage, Security
  const lamps = [[0.7, 3.3, -1], [-1.6, 4.9, 6.2], [-0.7, 3.4, -3.4], [0.3, 3.2, -5]].map(([x, y, z], i) => { const l = new T.PointLight(L.lamp, 0, i === 1 ? 11 : 6, 1.5); l.position.set(x, y, z); scene.add(l); return l })
  const key = new T.DirectionalLight(L.lamp, 1.3); key.position.set(-4, 7, 12); scene.add(key)

  // ---------- type in the world
  const font = new Font(type3d)
  function word(text, size, depth, mat, make) {
    const k = size / font.data.resolution; let x = 0
    const out = [...text].map(ch => {
      const adv = font.data.glyphs[ch].ha * k, at = x; x += adv
      return ch === ' ' ? null : { ch, at, adv, g: new T.ExtrudeGeometry(font.generateShapes(ch, size), { depth, curveSegments: 6, bevelEnabled: depth > 0.05, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 2 }) }
    }).filter(Boolean)
    out.forEach(o => make(o, x)); return x
  }
  const OFF = L.off.map(c => new T.Color(c)), FACE = new T.Color(L.on)
  const name = new T.Group(), letters = []
  const CAP = 1.36
  let nameW = 0
  ;(portrait ? ['ASRUL', 'HASNI'] : ['ASRUL HASNI']).forEach((line, n) => {
    word(line, 2, 0.3, 0, (o, total) => {
      const m = new T.Mesh(o.g.translate(-o.adv / 2, 0, 0), OFF.map(color => new T.MeshLambertMaterial({ color, fog: false })))
      const gland = new T.Mesh(new T.BoxGeometry(0.19, 0.07, 0.2), dark); const top = 'ULHNR'.includes(o.ch) ? 0.17 - o.adv / 2 : 0 // these letters have no solid middle at the top
      if (n) gland.position.set(top, CAP - 0.16, -0.03); else gland.position.set(top, CAP + 0.03, 0.12)
      m.add(gland)
      m.userData = { x: o.at + o.adv / 2 - total / 2, y: -n * 1.5, top }
      nameW = Math.max(nameW, total); letters.push(m); name.add(m)
    })
  })
  scene.add(name)
  const tags = [], tagMats = NAMES.map(() => new T.MeshBasicMaterial({ color: L.tag, transparent: true }))
  NAMES.forEach((t, i) => {
    if (i === 1) return
    const gs = [], w = word(t, 0.4, 0.02, 0, o => gs.push(o.g.translate(o.at, 0, 0)))
    const m = new T.Mesh(mergeGeometries(gs), tagMats[i])
    // these hang in the aisle at their own rack
    const [x, y, z] = [[-A + 0.12, 3.3, -0.1], 0, [A - 0.12 - w, 3.3, -2.2], [-A + 0.12, 3.3, -4.3]][i]
    m.position.set(x, y, z); scene.add(m); tags.push(m)
  })

  // Data Centre in neon over the middle of the doors: one bent glass tube per stroke, plain capitals
  const arc = (x, y, rx, ry, a, b) => Array.from({ length: 11 }, (_, i) => { const t = (a + (b - a) * i / 10) * Math.PI; return [x + rx * Math.cos(t), y + ry * Math.sin(t)] })
  const TUBES = { D: [[[0, 0], [0, 1], ...arc(0.22, 0.5, 0.36, 0.5, 0.5, -0.5), [0, 0]]], A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.34], [0.49, 0.34]]], T: [[[0, 1], [0.58, 1]], [[0.29, 1], [0.29, 0]]],
    C: [arc(0.32, 0.5, 0.32, 0.5, 0.28, 1.72)], E: [[[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.52], [0.42, 0.52]]], N: [[[0, 0], [0, 1], [0.54, 0], [0.54, 1]]], R: [[[0, 0], [0, 1], ...arc(0.28, 0.75, 0.26, 0.25, 0.5, -0.5), [0, 0.5]], [[0.26, 0.5], [0.54, 0]]] }
  const TALL = 0.32, bent = []
  let wide = 0
  for (const ch of 'DATA CENTRE') { if (ch === ' ') { wide += 0.42; continue } for (const l of TUBES[ch]) bent.push(l.map(([x, y]) => [(wide + x) * TALL, (y - 0.5) * TALL])); wide += (ch === 'E' ? 0.5 : 0.58) + 0.2 }
  const half = (wide - 0.2) * TALL / 2, glass = []
  for (const l of bent) l.forEach(([x, y], i) => {
    glass.push(new T.SphereGeometry(0.0125, 8, 6).translate(x - half, y, 0))
    if (i) { const [a, b] = l[i - 1], d = Math.hypot(x - a, y - b); if (d > 1e-4) glass.push(new T.CylinderGeometry(0.0125, 0.0125, d, 8, 1, true).rotateZ(Math.atan2(y - b, x - a) - Math.PI / 2).translate((x + a) / 2 - half, (y + b) / 2, 0)) }
  })
  const neon = new T.Mesh(mergeGeometries(glass), new T.MeshBasicMaterial({ toneMapped: false, fog: false })), GAS = new T.Color('#d9ecff'), COLD = new T.Color('#33424f')
  neon.position.set(0, H + 0.06, FRONT + 0.13); scene.add(neon)
  const haze = new T.Mesh(new T.PlaneGeometry(4, 1.6), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: L.blue, fog: false, map: canvas(1024, (c, n) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.setTransform(n / 4, 0, 0, -n / 1.6, n / 2, n / 2); c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter'
    for (let k = 1; k < 15; k++) { c.strokeStyle = `rgba(255,255,255,${0.03 + 0.045 * (1 - k / 15)})`; c.lineWidth = 0.028 * k; c.beginPath(); for (const l of bent) l.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x - half, y)); c.stroke() }
  }) })); haze.position.set(0, H + 0.06, FRONT + 0.115); scene.add(haze)

  // ---------- one path. Evenly spaced keys, no key repeats, so every bit of scroll moves the camera
  const o = portrait, hy = spot.y, x0 = o ? 0 : -1.7
  const pos = new T.CatmullRomCurve3([V(x0, 2.5, o ? 16 : 15), V(x0 * 0.9, 2.55, 12.2), V(x0 * 0.55, 2.45, 9.3), V(x0 * 0.2, 2.25, 6.3), V(0, 2.1, 3.7), V(0.2, 2.05, 1.5),
    V(0.75, 2.08, -0.25), net3(-0.42, hy + 0.14, F + 2.05), net3(o ? -0.1 : 0.1, hy + (o ? -0.05 : 0.1), F + (o ? 1.6 : 1.72))])
  const look = new T.CatmullRomCurve3([V(x0, o ? 5.5 : 3.75, 0), V(x0 * 0.7, 3.0, 0), V(x0 * 0.25, 2.2, -1), V(0, 1.9, -2.5), V(0, 1.85, -4.5), V(-0.35, 1.9, -4.2),
    V(-1.5, 2, -2.6), net3(0.05, hy, F), net3(-0.08, hy - (o ? 0.1 : 0), F)])
  const eye = V(), aim = V(), eye2 = V(), aim2 = V(), tmp = V(), tmp2 = V()

  // ---------- state
  let p = 0, focus = 0, open = false, fixT = 0, fixed = false, touring = false, refocus = null, busy = false, mx = 0, my = 0, sx = 0, sy = 0, w = 0, h = 0
  // the page grows by one stretch of scroll each time a problem is solved: 1 the first two acts, 2 the shared drive, 3 seven weeks later
  let g = 0, stage = 1, span = 1
  const ends = () => Math.max(1, (document.documentElement.scrollHeight - innerHeight) / span)
  const scrollP = () => clamp(scrollY / ends(), 0, span)
  function fit() { const n = act > 1 ? stage : 1; if (n !== span) { span = n; $('#track').style.height = 360 * n + 100 + 'vh' } }
  const fly = n => { scrollTo(0, (still ? Math.ceil(n) : n) * ends()); touring = true }
  g = p = still ? Math.round(scrollP()) : scrollP()

  const steps = [1.5, 1.2, 1, 0.8, 0.65].filter((s, i) => s <= devicePixelRatio || i > 1)
  let q = 0, slow = 0, count = 0, later
  function size() {
    const changed = w !== document.documentElement.clientWidth || h !== innerHeight
    w = document.documentElement.clientWidth; h = innerHeight
    renderer.setPixelRatio(steps[q]); renderer.setSize(w, h, false)
    camera.aspect = w / h
    // hold the horizontal view on narrow screens
    camera.fov = Math.min(78, 2 * Math.atan(Math.max(Math.tan(20 * Math.PI / 180), (o ? 0.385 : 0.62) / camera.aspect)) * 180 / Math.PI)
    camera.updateProjectionMatrix()
    // the name fills the width at the start of the path, and the role sits right under it
    const from = pos.points[0], to = look.points[0], z = o ? 8 : 7, dist = from.z - z
    const halfH = Math.tan(camera.fov * Math.PI / 360) * dist, mid = from.y + (to.y - from.y) * dist / from.z
    const s = halfH * camera.aspect * 2 * (o ? 0.86 : 0.83) / nameW, base = halfH * (o ? 0.8 : 0.76) - CAP * s
    name.scale.setScalar(s); name.position.set(from.x, mid + base, z); name.userData.far = dist
    if (changed) { clearTimeout(later); if (cables) later = setTimeout(wire, 200); else wire() }
    if (!o) $('.intro').style.top = (0.5 - (base - (o ? 1.5 * s : 0)) / halfH / 2) * h + h * 0.1 + 'px'
  }
  addEventListener('resize', () => (innerWidth < innerHeight) !== portrait ? location.reload() : size())
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5 } })
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, ev => { if (touring) { touring = false; scrollTo(0, g * ends()) } // stop here, the visitor carries on from this spot
    if (!open && ev.key !== 'Escape') ride = null }, { passive: true })

  // ---------- jumps and the tool
  const veil = $('#veil')
  function cut(fn) { veil.classList.add('on'); setTimeout(() => { fn(); requestAnimationFrame(() => veil.classList.remove('on')) }, 300) }
  document.querySelectorAll('[data-jump]').forEach(a => a.onclick = e => { e.preventDefault(); cut(() => { const n = still ? Math.ceil(+a.dataset.jump) : +a.dataset.jump; ride = null; touring = false; if (n) act = +a.dataset.act || 1; stage = Math.max(stage, n > 3 ? 6 : n); fit(); scrollTo(0, n * ends()); g = n; p = Math.min(1, n) }) })
  // the prompt and the alert on the phone both fly there on their own; any scroll or key takes over
  for (const el of [$('.go'), $('.msg.bad')]) el.onclick = e => { e.preventDefault(); fly(1) }
  $('#next').onclick = () => fly(2)

  const dlg = $('#tool'), btn = $('#port'), run = $('#run'), log = $('#log'), status = $('#status')
  btn.onclick = () => {
    if (open) return
    open = true; history.pushState({ tool: 1 }, '')
    document.documentElement.style.overflow = 'hidden'
    if (still) focus = 1
    setTimeout(() => { if (open) { dlg.showModal(); run.focus({ preventScroll: true }); requestAnimationFrame(() => dlg.classList.add('in')) } }, still ? 0 : 520)
  }
  function shut() {
    if (!open) return
    open = false; dlg.classList.remove('in'); if (still) focus = 0
    const leave = fixed && !relit; document.documentElement.style.overflow = ''; if (leave && !still) home()
    setTimeout(() => { dlg.close(); if (!leave) refocus = btn; else if (still) home() }, still ? 0 : 260)
  }
  addEventListener('popstate', shut)
  if (history.state?.tool) history.replaceState(null, '')
  const back = () => open && history.back()
  $('#close').onclick = back
  dlg.oncancel = e => { e.preventDefault(); back() }
  dlg.onclick = e => { if (e.target === dlg && (e.clientX < dlg.getBoundingClientRect().left || e.clientY < dlg.getBoundingClientRect().top)) back() }

  const more = $('#network .more'), moreText = more.textContent
  const wait = ms => new Promise(r => setTimeout(r, ms))
  function show(ok) {
    fixed = ok; if (!ok) { sent = relit = 0; rewind() }
    $('.go').firstChild.textContent = ok ? 'Scroll to go in' : ASK
    dlg.classList.toggle('ok', ok); btn.classList.toggle('ok', ok)
    more.textContent = ok ? 'The network is back up, and so is my name.' : moreText
    status.textContent = ok ? 'All ports open' : '10 ports locked'
    btn.querySelector('span').textContent = ok ? 'All 10 ports are back' : '10 ports locked. Click to recover'
  }
  run.onclick = async () => {
    if (busy) return
    busy = true; run.disabled = true; log.className = ''; [...log.children].forEach(li => { li.className = '' })
    if (fixed) { show(false); await wait(700) }
    run.textContent = 'Clearing'
    for (const li of log.children) {
      await wait(still ? 60 : 480); li.className = 'on'
    }
    show(true); run.textContent = 'Lock them and run again'; run.disabled = false; busy = false
    if (open) run.focus({ preventScroll: true })
  }

  // HASNI: two weak blinks every few seconds while its ports are locked, then on for good, one letter after another
  let sent = 0, relit = 0, ride = null, hush = 1
  // act two begins at the name once the ports are back: the phone reports it, then buzzes with a security alert
  let act = 1, far = 0
  // what the phone types on the way. When: up to 1 is how far the view has come, above 1 is seconds at the firewall.
  // Made-up hosts and documentation addresses. The commands and replies are real Linux, IOS and ASA forms
  const DEVICE = { nix: ['[asrul@noc-log log]$ ', 'NOC-LOG', 'Linux server'], sw: ['CORE-SW#', 'CORE-SW', 'Core switch'], fw: ['FW-01#', 'FW-01', 'Firewall'], cfg: ['FW-01(config)#', 'FW-01', 'Firewall'] }
  // Real Linux, IOS and ASA commands on made-up hosts. The first number is how far along the trip the step may start
  const LOG = 'fw-01.log', CMDS = [
    [0.05, 'nix', 'grep -c 605004 ' + LOG, '214', 'Counting the failed logins'],
    [0.05, 'nix', `grep 605004 ${LOG} | tail -n 1`, 'Dec 31 02:13:33 fw-01 %ASA-6-605004: Login denied from 203.0.113.24/51513 to outside:198.51.100.1/ssh for user "admin"', 'Reading the latest one'],
    [0.05, 'nix', `grep 605004 ${LOG} | grep -oP 'from \\K[\\d.]+' | sort | uniq -c`, '    214 203.0.113.24', 'Finding who is behind it'],
    [0.05, 'nix', `grep 605005 ${LOG} | grep -c 203.0.113.24`, '0', 'Checking if any login worked'],
    [0.64, 'nix', 'ssh core-sw', '', 'Tracing the path'],
    [0.64, 'sw', 'show ip cef 203.0.113.24', '0.0.0.0/0\n  nexthop 192.0.2.1 TenGigabitEthernet1/0/48', 'Tracing the path'],
    [0.64, 'sw', 'show interfaces te1/0/48 description | include Te', 'Te1/0/48   up   up   FW-01', 'It leads to the firewall'],
    [0.64, 'sw', 'exit', 'Connection to core-sw closed.', 'It leads to the firewall'],
    [0.92, 'nix', 'ssh fw-01', '', 'Opening the firewall'],
    [0.92, 'fw', 'shun 203.0.113.24', 'Shun 203.0.113.24 added in context: single_vf\nShun 203.0.113.24 successful', 'Blocking the address'],
    [0.92, 'fw', 'clear conn all address 203.0.113.24', '1 connection(s) deleted.', 'Cutting its open connection'],
    [0.92, 'fw', 'show run ssh', 'ssh 0.0.0.0 0.0.0.0 outside\nssh 192.0.2.0 255.255.255.0 inside', 'Cause: login was open to the internet'],
    [0.92, 'fw', 'conf t', '', 'Closing that door'],
    [0.92, 'cfg', 'no ssh 0.0.0.0 0.0.0.0 outside', '', 'Closing that door'],
    [0.92, 'cfg', 'end', '', 'Closing that door'],
    [0.92, 'fw', 'show run ssh', 'ssh 192.0.2.0 255.255.255.0 inside', 'Only the inside network can log in'],
    [0.92, 'fw', 'write memory', 'Building configuration...\n[OK]', 'Saving the fix'],
    [0.92, 'fw', 'exit', 'Logoff\nConnection to fw-01 closed.', 'Saving the fix'],
    [0.92, 'nix', 'grep -c 605004 ' + LOG, '214', 'Still 214. Attempts stopped'],
  ]
  const term = $('#term'), now = $('#now'), where = $('#where'), done = $('#done')
  let line = 0, typed = 0, rest = 0, row = null
  function type(dt) {
    const due = CMDS.filter(c => c[0] <= far).length
    rest -= dt
    if (line === CMDS.length || rest > 0) return
    if (line >= due) { const wait = touring ? 'Following the cable' : far < 0.64 ? 'Scroll to the core switch' : 'Scroll to the firewall'; if (line && rest < -1 && now.textContent !== wait) now.textContent = wait; return }
    const [, who, cmd, out, plain] = CMDS[line], [prompt, name, kind] = DEVICE[who]
    if (!row) {
      row = document.createElement('div'); row.className = who + ' run'; row.innerHTML = '<b></b><i></i>'
      row.firstChild.textContent = prompt; term.append(row); typed = 0; now.textContent = plain
      where.className = who; where.children[0].textContent = name; where.children[1].textContent = kind
    }
    // steps left over from an earlier stop type faster, so the phone catches up with the view
    const behind = CMDS.slice(line, due).filter(c => c[0] < CMDS[due - 1][0]).length
    const was = Math.floor(typed); typed = still ? 999 : typed + dt * (46 + 40 * behind)
    if (Math.floor(typed) !== was) row.lastChild.textContent = cmd.slice(0, typed)
    if (typed < cmd.length) return
    row.classList.remove('run'); if (out) row.append('\n' + out)
    row = null; line++; rest = still ? 0 : (out ? 0.6 : 0.2) / (1 + behind)
    if (line === CMDS.length) { phone.classList.add('ok'); $('.msg.bad').innerHTML = '<b>Security alert resolved</b>203.0.113.24 is blocked. Nobody got in.<u>See it again</u>' }
  }
  const ALERT = $('.msg.bad').innerHTML
  function rewind() { stage = 1; fit(); redesk(); far = line = rest = 0; row = null; term.textContent = now.textContent = ''; phone.classList.remove('ok'); $('.msg.bad').innerHTML = ALERT }
  const phone = $('#phone'), msg = phone.querySelectorAll('.msg'), say = (el, on) => el.classList.toggle('on', on)
  phone.hidden = false
  const ahead = p => { const k = clamp(p * 10, 0, 9.999), i = Math.floor(k); return lerp(HEAD[i], HEAD[i + 1], k - i) / 35 }
  function story(dt, p) {
    if (p < 0.0004 && !ride && !open) { act = fixed && relit ? 2 : 1; fit() }
    const two = act > 1, rung = relit > 5.2 || p > 0.05
    if (two) far = Math.max(far, p)
    phone.classList.toggle('dock', two && p > 0.05 && g < 1.05); phone.classList.toggle('up', two && p <= 0.05 && relit > 2.7)
    say(msg[0], relit > 3.4); say(msg[1], two && rung); phone.classList.toggle('buzz', two && rung && relit < 5.9)
    if (two && rung) type(dt)
    const over = two && p > 0.9 && line === CMDS.length && rest < -0.9 // the very last thing to appear
    if (over && stage < 2) { stage = 2; fit() }
    say(done, over); say($('#next'), over) // the email drops in a moment after, by its own delay
    if (two && rung && !solved() && fixed) $('.go').firstChild.textContent = 'New security alert. Scroll to follow it'
    else if (two && fixed) $('.go').firstChild.textContent = solved() ? 'Everything is up. Scroll to go in' : 'Scroll to go in'
    // the light
    head.value = two && rung ? ahead(p) + (p < 0.05 ? 0.02 * (0.5 + 0.5 * Math.sin(time.value * 5)) : 0) : 0
    calmed.value += ((solved() ? 1 : 0) - calmed.value) * Math.min(1, dt * 4)
    trail.visible = spark.visible = two && rung
    if (trail.visible) { spark.position.copy(route.getPoint(Math.min(1, head.value))); spark.scale.setScalar(0.25 + 0.035 * eye.distanceTo(spark.position)); spark.material.color.copy(BAD).lerp(SAFE, calmed.value) }
    alarm.material.color.copy(spark.material.color); alarm.material.opacity = two && g < 3 ? smoothstep(p, 0.9, 0.98) * (0.55 + 0.35 * Math.sin(time.value * 4.2) * (1 - calmed.value)) : 0
  }
  // ---------- the laptop: tidy the shared drive and set the rule, then watch the rule hold
  const RAIN = new T.Color('#23d18b'), EMBER = new T.Color('#2c0505'), lampC = new T.Color(), lap = $('#laptop'), lnow = $('#lnow'), lterm = $('#lterm'), clean = $('#clean'), ldone = $('#ldone'), after = $('#after'), told = after.previousElementSibling, files = $('#files ul'), PS = 'PS D:\\> '
  lap.hidden = false
  const NAMES2 = ['Duty roster.xlsx', 'Holiday video.mp4', 'Monthly report.docx', 'IMG_2041.jpg', 'Budget.xlsx', 'Team photo.png', 'Meeting notes.pdf', 'Movie night.avi'], junk = f => /mp4|jpg|png|avi/.test(f)
  // real FSRM and Windows commands on a made-up server; replies are shortened
  const TIDYUP = [
    ['robocopy D:\\Shared \\\\BACKUP-01\\Shared /E /COPYALL', '           Total  Copied  FAILED\n Files :  48210   48210       0', 'Backing everything up first'],
    ['$junk = Get-ChildItem Shared -Recurse -File -Include *.mp4,*.avi,*.jpg,*.png', '', 'Finding what does not belong'],
    ['$junk.Count', '9412', 'Finding what does not belong'],
    ['$junk | Remove-Item', '', 'Clearing the junk', () => { swept = true; lap.classList.add('tidy'); $('#fill').textContent = '41% full'; files.querySelectorAll('.junk').forEach(li => li.classList.add('gone')) }],
    ['New-FsrmAutoQuota D:\\Shared -Template "Department limit"', '', 'Giving every department a limit'],
    ['New-FsrmFileGroup "Not for work" -IncludePattern *.mp4,*.avi,*.jpg,*.png', '', 'Writing the rule'],
    ['$log = New-FsrmAction Event -EventType Warning -Body "[Source Io Owner] tried to save [Source File Path]"', '', 'Writing the rule'],
    ['New-FsrmFileScreen D:\\Shared -IncludeGroup "Not for work" -Notification $log -Active', 'Active : True', 'Switching the rule on'],
  ], BLOCK = [
    ["Get-WinEvent -FilterHashtable @{LogName='Application';ProviderName='SRMSVC';Id=8215} -MaxEvents 1 | Format-List Message", 'Message : WARD\\pc-07 tried to save D:\\Shared\\!!!kQ7xVfb2.jpg', 'My rule is blocking it at the server'],
  ]
  let job = null, swept = false, ruled = false, sweep = 0, panic = 0, drawn = false, stops = 0, blockT = 0, safe = false, held1 = 0, ill = -1
  function redesk() {
    alarmed(false)
    job = null; swept = ruled = safe = false; sweep = blockT = stops = held1 = 0; lap.className = ''; lterm.innerHTML = '<div><b>PS D:\\&gt; </b><i>Get-Volume D</i>\nDriveLetter  SizeRemaining  Size\nD                 40.96 GB  1 TB</div>'; lnow.textContent = 'Shared drive is almost full'; clean.textContent = 'Clean it up'; clean.disabled = clean.hidden = told.hidden = false; after.hidden = true; $('#fill').textContent = '96% full'
    files.replaceChildren(...NAMES2.map(f => { const li = document.createElement('li'); li.textContent = f; if (junk(f)) li.className = 'junk'; return li })); fillBars(0, 0)
  }
  const start2 = (list, end) => { job = { list, end, i: 0, n: 0, rest: 0, row: null } }
  function work(dt) {
    if (!job || (job.rest -= dt) > 0) return
    if (job.i === job.list.length) { const end = job.end; job = null; return end() }
    const [cmd, out, plain, then] = job.list[job.i]
    if (!job.row) { const r = job.row = document.createElement('div'); r.className = 'run'; r.innerHTML = '<b></b><i></i>'; r.firstChild.textContent = PS; lterm.append(r); job.n = 0; lnow.textContent = plain }
    const was = Math.floor(job.n); job.n = still ? 999 : job.n + dt * 62
    if (Math.floor(job.n) !== was) job.row.lastChild.textContent = cmd.slice(0, job.n)
    if (job.n < cmd.length) return
    job.row.className = ''; if (out) job.row.append('\n' + out); if (then) then()
    job.row = null; job.i++; job.rest = still ? 0 : out ? 0.7 : 0.3
  }
  clean.onclick = () => {
    clean.disabled = true; clean.textContent = 'Working'
    start2(TIDYUP, () => { ruled = true; stage = Math.max(stage, 3); fit(); lap.classList.add('ok'); lnow.textContent = 'Done. Only work files are allowed'; clean.hidden = true; told.hidden = true; after.hidden = false; if (lap.classList.contains('on')) after.focus({ preventScroll: true }) })
  }
  after.onclick = () => fly(3)
  const seen = document.querySelectorAll('.watch'); let watched = 0
  const raid = $('.raid'), from = $('#phone .who span')
  raid.onclick = () => fly(3)
  // the second alert comes from endpoint protection: that is what caught the real one
  function alarmed(over) {
    raid.classList.toggle('ok', over); raid.disabled = over
    raid.innerHTML = over ? '<b>Ransomware contained</b>PC-07 is off the network. The server is safe.' : '<b>Ransomware on PC-07</b>Files are being scrambled. It is heading for the shared drive.<u>Follow it</u>'
  }
  // a cutscene: the view all but stops, the rain races ahead, and each word lands with a jolt.
  // It plays when the view passes `go` on the way in, and is ready again once the view is back before `from`
  const scenes = [{ words: ['SEVEN', 'WEEKS', 'LATER'], from: 0.34, go: 0.375, to: 0.6, near: () => g > 2 ? leg4.key(g - 2) : 0 }, { words: ['12:30', 'PM'], from: 0.2, go: 0.235, to: 0.5, near: () => g > 3 ? Math.min(1, g - 3) : 0 }]
  for (const c of scenes) { c.card = timeCard(c.words); c.t = c.card.material.uniforms.t; scene.add(c.card); c.card.ready.then(m => renderer.initTexture(m)) }
  let jolt = 0, cine = 0
  function cutscene(dt) {
    jolt = cine = 0
    for (const c of scenes) {
      const near = still ? 0 : c.near(), T1 = c.t
      if (near < c.from || near > c.to) { c.armed = near > 0 && near < c.from; T1.value = 0 } else if (c.armed && near > c.go) { c.armed = false; T1.value = 0.001 }
      if (T1.value) T1.value = T1.value + dt < CARD ? T1.value + dt : 0
      const t = T1.value; c.card.visible = t > 0; c.card.material.uniforms.a.value = w / h; if (!t) continue
      cine = t; c.words.forEach((_, i) => { const at = HIT[i] + 0.12; if (t > at) jolt += Math.exp((at - t) * 9) * Math.sin((t - at + 0.12) * 55) })
    }
    document.body.classList.toggle('cine', cine > 0 && cine < 3)
    rush.value += dt * (g > 3 ? 0.05 + 0.95 * volts.x : 1 + 13 * smoothstep(cine, 0.2, 0.8) * (1 - smoothstep(cine, 2.4, 3)))
  }

  // ---------- the outage. Everything here follows the scroll position alone, so it plays the same way in both directions.
  // STOP: where each of the four calls has been made
  const STOP = [0.3, 0.46, 0.62, 0.78, 0.94]
  const STEPS = [...document.querySelectorAll('#calls li')], calls = $('#calls'), callBtn = $('#call'), board = $('#board')
  const SYSTEMS = [['Patient records', 'xxooo'], ['Emergency', 'xccco'], ['Pathology', 'xccco'], ['Imaging', 'xccwo'], ['Critical care', 'xccwo']], STATE = { x: 'Down', c: 'Cut off', w: 'Held back', o: 'Back' }
  const NEXT = ['Call 1: contain it', 'Call 2: break the loop', 'Call 3: hold two back', 'Call 4: reconnect', 'See what I built after it']
  board.append(...SYSTEMS.map(([n]) => { const li = document.createElement('li'); li.append(n, document.createElement('b')); return li }))
  let onto = false // the last call hides its own button, so keyboard focus moves on to the next link
  callBtn.onclick = () => { onto = step === 4; fly(3 + (STOP[step + 1] || 1)) }
  $('#onward').onclick = () => fly(3.3); $('#toyears').onclick = () => fly(5)
  // the loop itself: red light chasing its own tail round the aisle
  const ring = new T.CatmullRomCurve3([[-0.9, 1.2], [0, 1.45], [0.9, 1.2], [1.0, -1], [1.0, -5], [0.9, -7.4], [0, -7.7], [-0.9, -7.4], [-1.0, -5], [-1.0, -1]].map(([x, z], i) => V(x, 3.02 + 0.07 * Math.sin(i * 2.3), z)), true)
  const loop = new T.Mesh(new T.TubeGeometry(ring, 400, 0.03, 6, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { run: { value: 0 }, amt: { value: 0 }, cut: { value: 0 }, bad: { value: BAD } },
    vertexShader: 'varying float u; void main(){ u=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float run,amt,cut; uniform vec3 bad; varying float u; void main(){ if(u<cut) discard; float w=fract(run-u*5.); w=1.-w; float a=pow(1.-w,3.); gl_FragColor=vec4(bad*(.35+1.5*a)+vec3(.9,.5,.4)*pow(1.-w,24.),amt*(.3+.7*a));
      #include <colorspace_fragment>
    }` }))
  loop.frustumCulled = false; loop.visible = false; scene.add(loop)
  let step = 0, stepWas = -1
  // a lamp that fails or strikes: it stutters while the view passes, whichever way
  const strike = (r, a, b) => { const k = clamp((r - a) / (b - a), 0, 1); return k <= 0 || k >= 1 ? k : k * (Math.sin(r * 1900) + Math.sin(r * 1130) > 0 ? 1 : 0.25) }
  function outage(dt) {
    const r = still ? +(g > 3) : clamp(g - 3, 0, 1), held = strike(r, 0.655, 0.685) * (1 - smoothstep(r, 0.7, 0.72)) * 0.7, dip = 1 - 0.75 * smoothstep(r, 0.665, 0.69) * (1 - smoothstep(r, 0.7, 0.725))
    volts.set((1 - strike(r, 0.15, 0.19) + strike(r, 0.565, 0.6)) * dip, (1 - strike(r, 0.12, 0.16) + strike(r, 0.585, 0.615)) * dip, Math.max(1 - strike(r, 0.09, 0.13), held) + strike(r, 0.87, 0.9), 1 - strike(r, 0.06, 0.1) + strike(r, 0.83, 0.86))
    const flood = smoothstep(r, 0.05, 0.14), cut1 = smoothstep(r, 0.36, 0.42), cut2 = smoothstep(r, 0.52, 0.56)
    storm.value.set(flood * (1 - cut2), flood * (1 - cut1))
    loop.visible = r > 0.04 && r < 0.575
    if (loop.visible) { const m = loop.material.uniforms; m.run.value += dt * lerp(0.25, 1.1, flood) * (1 - 0.6 * cut1); m.amt.value = smoothstep(r, 0.04, 0.1) * (1 - 0.35 * cut1); m.cut.value = smoothstep(r, 0.5, 0.575) }
    if (onto && g > 3.995) { onto = false; $('#toyears').focus({ preventScroll: true }) }
    // the words and the state of each system
    step = r < 0.39 ? 0 : r < 0.55 ? 1 : r < 0.7 ? 2 : r < 0.86 ? 3 : 4
    if (step !== stepWas) { stepWas = step; STEPS.forEach((li, i) => li.classList.toggle('on', i === step)); callBtn.textContent = NEXT[step]; SYSTEMS.forEach(([, s], i) => { board.children[i].className = s[step]; board.children[i].lastChild.textContent = STATE[s[step]] }) }
    const a = still ? +(g === 4) : cine ? 0 : smoothstep(r, 0.24, 0.27) * (1 - smoothstep(r, 0.945, 0.965))
    calls.classList.toggle('all', still); fade(calls, a); if (!still) fade(board, a)
  }

  // ---------- 20 years: each job stands in the rain, and one line of light runs past them all
  const gates = [['2006', 'XYBASE', 'Airport systems, running 24/7'], ['2008', 'HEWLETT-PACKARD', 'Enterprise support, Europe and Asia'], ['2010', 'POS DIGICERT', 'Planned downtime cut by 40%'], ['2025', 'A 1,200-BED HOSPITAL', 'RM32M contract, team of 4']].map((t, i) => {
    const k = (portrait ? 0.8 : 1) * (i === 3 ? 1.15 : 1), m = new T.Mesh(new T.PlaneGeometry(4.2, 2.95), new T.MeshBasicMaterial({ map: sign(t), transparent: true, depthWrite: false, toneMapped: false }))
    m.scale.setScalar(k); m.position.set([9.5, 15, 20.5, 28.5][i], 0.35 + 1.475 * k, i === 3 ? 4.6 : 4.6 + (i % 2 ? 1 : -1) * (2.1 * k + 0.65)); m.rotation.y = -Math.PI / 2 + (i === 3 ? 0 : (i % 2 ? -1 : 1) * -0.22)
    m.visible = false; m.material.map.ready.then(() => renderer.initTexture(m.material.map)); scene.add(m); return m
  })
  function desk(dt) {
    const r = g - 2, near = g > 2 ? leg4.key(r) : 0, here = g > 2.9 && g < 3.05
    lap.classList.toggle('on', (g > 1.84 && g < 2.05) || here)
    pc.visible = pcCable.visible = g > 2.03 && g < 3.2; trail.visible = trail.visible && g < 1.4
    trail3.visible = g > 1 && g < 2.05; trail4.visible = near > 0.44 && g < 3.05
    if (trail3.visible) trail3.material.uniforms.head.value = leg3.light(g - 1)
    // the phone buzzes once the files are gone, and tucks away before the light reaches the rack
    const watch = g > 3.972 && g < 4.03 && !still, ring = near > 0.445 && near < 0.74, sender = g > 1.5 && g < 3.5 ? 'Endpoint protection' : safe && g < 1 ? 'Alerts' : 'Vantage'
    if (from.textContent !== sender) { phone.classList.toggle('second', g > 1.5 && g < 3.5); from.textContent = sender }
    phone.classList.toggle('third', watch)
    watched = watch ? watched + dt : 0; say(seen[0], watched > 0.5); say(seen[1], watched > 2.8)
    phone.classList.toggle('ring', ring || watch); say(raid, ring || (safe && g < 1))
    // the PC falls ill as the view gets there, file by file
    const turn = near < 0.4 ? 0 : safe && near > 0.6 ? 4 : Math.min(3, Math.floor((near - 0.4) / 0.018))
    if (turn !== ill) { ill = turn; pcGlass.material.map = pcFaces[ill] }
    const bad = near > 0.4 && !safe && g < 3.05; panic += ((bad ? 1 : 0) - panic) * (still ? 1 : Math.min(1, dt * 2.4))
    if (trail4.visible) { const m = trail4.material.uniforms; m.head.value = leg4.light(r); m.calmed.value += ((safe ? 1 : 0) - m.calmed.value) * (still ? 1 : Math.min(1, dt * 3)) }
    const path = g > 2 ? toHome : toDisk
    spark.visible = g > 1 ? (g < 2 ? g < 1.9 : near > 0.44 && r < 0.97) : spark.visible
    if (g > 1 && spark.visible) { path.getPoint(g > 2 ? leg4.light(r) : leg3.light(g - 1), spark.position); spark.scale.setScalar(0.25 + 0.035 * eye.distanceTo(spark.position)); spark.material.color.copy(g > 2 ? BAD : SAFE) }
    // at the rack: three encrypted files knock, the rule turns each one away
    if (here && !safe && !job) {
      if (!lap.classList.contains('bad')) { lap.className = 'on tidy bad hit'; lnow.textContent = 'Ransomware is trying to write here'; files.replaceChildren(); clean.hidden = true; lterm.textContent = '' }
      blockT += still ? 9 : dt
      while (stops < 3 && blockT > 1.1 + stops * 0.55) { const li = document.createElement('li'); li.className = 'stop'; li.textContent = ['!!!kQ7xVfb2.jpg', '!!!Zt9LmR4c.jpg', '!!!p3HwYe8N.jpg'][stops++]; li.append(Object.assign(document.createElement('span'), { textContent: 'Blocked' })); files.append(li) }
      if (stops === 3 && blockT > 3) start2(BLOCK, () => { safe = true; stage = 6; fit(); alarmed(true); lap.classList.replace('bad', 'ok'); lnow.textContent = 'Endpoint protection stopped it. My team isolated the PC' })
    }
    if (safe && here) held1 += still ? 9 : dt
    ldone.classList.toggle('on', safe && here && held1 > 1.6)
    bars.material.color.setScalar(volts.z)
    if (g > 1.5 && g < 3.05) { const to = swept ? 1 : 0; if (sweep !== to || panic > 0.01 || drawn) { drawn = panic > 0.01; sweep = still ? to : clamp(sweep + dt / 2.2, 0, to); fillBars(sweep, here ? panic * (0.55 + 0.45 * Math.sin(time.value * 9)) : 0) } }
    work(dt)
  }
  redesk()
  // draw it once unseen while the page loads: the first drawing costs a visible pause in Firefox
  document.fonts.ready.then(() => { lap.classList.add('warm'); setTimeout(() => lap.classList.remove('warm'), 700) })
  const solved = () => line === CMDS.length && rest <= 0
  // the click moves the view in, then hands it back to exactly where scroll left it
  // where along the act two keys a scroll position lands
  function along(p) {
    if (act < 2 || !pace || p <= 0 || p >= 1) return p
    let i = 1; while (pace[i] < p) i++
    return (i - 1 + (p - pace[i - 1]) / (pace[i] - pace[i - 1])) / 240
  }
  function pose(p, f) {
    (act > 1 ? pos2 : pos).getPoint(p, eye); (act > 1 ? look2 : look).getPoint(p, aim)
    if (act > 1) { // over the name and the roof the view simply watches the light, smoothed over a short stretch of cable
      const hold = Math.max(smoothstep(p, 0.08, 0.2) * (1 - smoothstep(p, 0.56, 0.68)), 0.85 * smoothstep(p, 0.81, 0.87) * (1 - smoothstep(p, 0.92, 0.99)))
      if (hold) { tmp2.set(0, 0, 0); for (let i = -3; i < 4; i++) tmp2.add(route.getPoint(ahead(p + i * 0.014), tmp)); aim.lerp(tmp2.divideScalar(7), hold) }
    }
    const e = f * f * f * (f * (f * 6 - 15) + 10)
    if (e) {
      const near = o ? 0.62 : 0.6, side = o ? 0 : 0.17, up = o ? -0.17 : 0
      eye2.set(spot.x + side - 0.1, spot.y + up + 0.07, spot.z + near).applyMatrix4(NET); aim2.set(spot.x + side, spot.y + up, spot.z).applyMatrix4(NET)
      eye.lerp(eye2, e); aim.lerp(aim2, e)
    }
    return e
  }
  const blink = (t, at, w) => Math.max(0, 1 - Math.abs(t - at) / w)
  function down(n) {
    const t = relit - n * 0.32
    if (t > 0) return t > 1.1 || still ? 1 : Math.min(1, blink(t, 0.08, 0.09) * 0.7 + blink(t, 0.42, 0.12) * 0.9 + smoothstep(t, 0.6, 0.85))
    if (still) return 0.12
    const c = (time.value * 0.42 + [0, 0.05, 0.02, 0.09, 0.04][n]) % 1
    return smoothstep((now0 - born) / 1000, 1.6, 2) * (0.1 + 0.75 * blink(c, 0.12, 0.05) + 0.5 * blink(c, 0.27, 0.07))
  }
  function home() {
    rewind() // the alert plays from the start, even for someone who jumped to Security first
    if (still) return cut(() => { scrollTo(0, 0); g = p = 0; refocus = $('.go') })
    // one move from the close-up to the name: sample the whole way first, then spend the time evenly over it,
    // so the view never slows down half way and never whips round the corner
    const way = [], was = V(), dir = V(), wasDir = V(); let sum = 0
    for (let i = 0; i <= 240; i++) {
      const u = i / 240, x = Math.max(0, u - 0.08) / 0.92, f = focus * Math.max(0, 1 - u / 0.5), q = p * (1 - x * x)
      pose(q, f); dir.copy(aim).sub(eye); const far = dir.length(); dir.normalize()
      if (i) sum += was.distanceTo(eye) * Math.max(1, 2.4 / far) + 7 * wasDir.angleTo(dir)
      way.push([sum, q, f]); was.copy(eye); wasDir.copy(dir)
    }
    ride = { t: 0, i: 0, way, sum }
  }

  // ---------- frame
  const header = $('header a'), role = $('#top'), net = $('#network'), h2 = net.querySelector('h2'), lead = net.querySelector('.lead'), sec = $('#security'), disk = $('#storage'), held = $('#contained'), centre = $('#centre'), years = $('#years'), contact = $('#contact'), secs = [...sec.children]
  const fade = (el, a, y = 0) => { el.style.opacity = a; el.style.visibility = a < 0.01 ? 'hidden' : 'visible'; if (el !== role) el.style.transform = `translateY(${y}px)` }
  let last = 0, born = 0, now0 = 0
  $('.go').firstChild.textContent = ASK
  function frame(now) {
    requestAnimationFrame(frame)
    if (!born) { born = last = now }
    now0 = now
    const raw = now - last, dt = Math.min(raw / 1000, 0.05); last = now
    // quality steps down when the machine is slow
    if (now - born > 2500 && raw < 200) { slow += raw; if (++count === 50) { if (slow / 50 > 21 && q < steps.length - 1) { q++; size() } slow = count = 0 } }

    if (ride) {
      const t = ride.t = Math.min(1, ride.t + dt / 4), at = t * t * (3 - 2 * t) * ride.sum
      while (ride.i < 239 && ride.way[ride.i + 1][0] < at) ride.i++
      const a = ride.way[ride.i], b = ride.way[ride.i + 1], k = clamp((at - a[0]) / (b[0] - a[0] || 1), 0, 1)
      p = a[1] + (b[1] - a[1]) * k; focus = a[2] + (b[2] - a[2]) * k; scrollTo(0, p * ends()); g = p
      if (t === 1) { ride = null; $('.go').focus({ preventScroll: true }) }
    }
    const goal = ride ? p : scrollP()
    if (still) { const G = Math.round(goal); if (G !== g && !veil.classList.contains('on')) cut(() => { g = Math.round(scrollP()); p = Math.min(1, g) }) }
    else { const cap = (touring ? act < 2 ? 0.2 : g < 1 ? 0.075 : g < 2 ? 0.11 : g < 4 ? 0.07 : g < 5 ? 0.075 : 0.17 : 0.5) * dt * (cine && cine < 2.9 && goal > g ? touring ? 0.09 : 0.012 : 1); g += clamp((goal - g) * (1 - Math.exp(-dt * 6.5)), -cap, cap); p = Math.min(1, g) }
    if (!still) { time.value += dt; if (!ride) focus = clamp(focus + (open ? dt : -dt) / 1.15, 0, 1); hush += ((ride ? 0 : 1) - hush) * Math.min(1, dt * 7); fixT = fixed ? Math.min(1, fixT + dt / 1.3) : 0 } else fixT = +fixed
    fix.value = fixT
    const intro = still ? 9 : (now - born) / 1000
    ;['w', 'z', 'y', 'x'].forEach((k, i) => { const n = [3, 2, 0, 1][i]; lit.value[k] = smoothstep(intro, 0.15 + n * 0.3, 0.8 + n * 0.3) })
    { const v = lit.value, all = (volts.x + volts.y + volts.z + volts.w) / 4; v.multiply(volts); scene.environmentIntensity = 0.5 * (0.1 + 0.9 * all); sky.intensity = 1.8 * (0.1 + 0.9 * all); key.intensity = 1.3 * (0.05 + 0.95 * all); lcd.material.color.setScalar(volts.y) }
    rain.material.uniforms.green.value.copy(RAIN).lerp(BAD, panic); lampC.set(L.lamp).lerp(BAD, Math.max(panic * 0.85, storm.value.x * (1 - volts.x))); haze0.material.color.set('#0b3323').lerp(EMBER, panic)
    lamps.forEach((l, i) => { l.color.copy(lampC); const v = lit.value.getComponent(i); l.intensity = (i === 1 ? 46 : 13) * (v * (i ? 1 : 1 - 0.45 * calm.value) + (i === 1 ? 0 : 0.3 * (i ? storm.value.y : storm.value.x) * (0.75 + 0.25 * Math.sin(time.value * 5 + i)))) }); pool.material.opacity = 0.12 * lit.value.y

    calm.value = act > 1 ? 0 : smoothstep(p, 0.7, 0.92)
    tagMats[0].opacity = 1 - (act > 1 ? smoothstep(p, 0.28, 0.4) : smoothstep(p, 0.6, 0.76)); badge.color.setScalar((1 - 0.88 * calm.value) * (0.1 + 0.9 * volts.x)); tagMats[2].opacity = tagMats[3].opacity = act > 1 ? 0 : smoothstep(p, 0.34, 0.46)
    // the sign strikes like a real tube, and keeps stuttering now and then while the network is down
    const hum = still ? 1 : intro < 1.6 ? +(Math.sin(intro * 41) * Math.sin(intro * 17) > 0.1 && intro > 0.6) : fixed ? 1 : 1 - 0.75 * Math.max(blink(time.value % 5.3, 0.3, 0.05), blink(time.value % 5.3, 0.46, 0.04))
    neon.material.color.copy(COLD).lerp(GAS, hum * volts.y); haze.material.opacity = hum * volts.y
    const u = along(p); story(dt, u)
    const e = pose(u, focus)
    if (g > 5) leg7.at(g - 5); else if (g > 4) leg6.at(g - 4); else if (g > 3) leg5.at(g - 3); else if (g > 2) leg4.at(g - 2); else if (g > 1) leg3.at(g - 1)
    desk(dt); cutscene(dt); outage(dt)
    for (const m of tags) m.visible = g < 3 || g > 5.1 // backwards from inside
    for (const m of gates) { const a = g > 4.1 ? 1 - smoothstep(eye.distanceTo(m.position), 7, 10) : 0; m.visible = a > 0; m.material.opacity = a }
    trail6.visible = g > 4 && g < 5.6 && !still; if (trail6.visible) trail6.material.uniforms.head.value = clamp((g - 4) * 1.12, 0, 1)
    if (!still) { sx += (mx - sx) * dt * 3; sy += (my - sy) * dt * 3 }
    const reach = eye.distanceTo(aim) * 0.035
    eye.x += sx * reach; eye.y -= sy * reach
    camera.position.copy(eye); camera.lookAt(aim)
    camera.rotateZ(Math.sin(u * Math.PI) * -0.035)
    if (jolt) { camera.rotateX(jolt * 0.007); camera.rotateZ(jolt * 0.004) }
    // the phone covers one side, so the subject moves over to the free side
    const over = act > 1 ? smoothstep(u, 0.08, 0.2) * (1 - smoothstep(u, 0.9, 1)) : 0
    const beside = smoothstep(g, 1.72, 1.94) * (1 - smoothstep(g, 2.01, 2.1)) + smoothstep(g, 2.84, 2.96) * (1 - smoothstep(g, 3.01, 3.1)), aside = smoothstep(g, 4.8, 4.97) * (1 - smoothstep(g, 5.02, 5.2)), ox = o ? 0 : over * 0.11 + beside * 0.2 - aside * 0.17, oy = o ? over * 0.17 + beside * 0.2 - aside * 0.12 : 0
    if (over || beside || aside || camera.view?.enabled) { if (over || beside || aside) camera.setViewOffset(w, h, ox * w, oy * h, w, h); else camera.clearViewOffset() }

    const slide = smoothstep(p, 0.2, 0.44)
    for (const d of doors) d.position.x = d.userData.shut + d.userData.open * slide
    lcd.material.map = screens[+(slide > 0.02)]

    // letters open around the camera as it goes through
    const gap = act > 1 ? name.userData.far : eye.z - name.position.z, part = 1 - smoothstep(gap, 0.1, 4.6)
    // the name comes down to eye level first, so the view goes between the words and not under them
    const drop = (1 - smoothstep(gap, 2.2, name.userData.far)) * ((eye.y - name.position.y) / name.scale.x - (portrait ? -0.1 : CAP / 2))
    // closing the tool after the fix sends the light home along the cables and takes the view with it
    if (fixed && !open) sent = still ? 1 : Math.min(1, sent + dt / 3)
    if (sent === 1 && p < 0.12) relit += still ? 9 : dt
    send.value = g > 5 ? smoothstep(g, 5.35, 5.55) : g > 3 ? volts.x : sent; up.value = g > 5 ? smoothstep(g, 5.45, 5.6) : g > 3 ? volts.x : still ? +fixed : smoothstep(sent, 0.5, 1)
    wake.value = (still ? 1 : smoothstep(intro, 0.3, 2.1)) * volts.x
    const S = name.scale.x, drift = (1 - smoothstep(gap, 1.5, name.userData.far)) * (eye.x - name.position.x) / name.scale.x
    // once the view is through, the name rises and takes its cables clear of the doors
    move.value.set(drift * S, drop * S + 7 * smoothstep(-gap, -0.6, 2.6), 0)
    letters.forEach((m, k) => {
      const u = m.userData, s = Math.sign(u.x || 1)
      m.position.set(u.x + drift + part * part * (s * 1.9 + u.x * 0.5), u.y + drop + part * part * (portrait ? (u.y ? -1.2 : 1.2) : 0), part * Math.abs(u.x) * 0.25)
      m.rotation.y = -s * part * 0.55
      shift.value[k].copy(m.position).sub(tmp.set(u.x + drift, u.y + drop, 0)).multiplyScalar(S)
      const v = g > 5 ? strike(g, 5.52 + k * 0.034, 5.58 + k * 0.034) : g > 3 ? volts.x : k > 4 ? down(k - 5) : still ? 1 : smoothstep(intro, 1.5 + k * 0.09, 1.9 + k * 0.09)
      if (v !== u.v) { u.v = v; m.material.forEach((mat, i) => { mat.color.copy(OFF[i]).lerp(i ? EDGE[k] : FACE, v); mat.emissive.copy(TONES[k]).multiplyScalar(v * (i ? 0.42 : 0)) }) }
    })
    name.visible = (act > 1 || eye.z > name.position.z - 0.3) && !(g > 3 && g < 5.1) // from inside the room it would read backwards
    dust.position.y = Math.sin(time.value * 0.2) * 0.12

    halo.material.color.copy(BAD).lerp(TONES[9], fixT)
    const pulse = 0.5 + 0.5 * Math.sin(time.value * 4.2)
    halo.material.opacity = fixT ? 0.45 + 0.9 * Math.sin(fixT * Math.PI) : (0.5 + 0.5 * pulse)
    halo.scale.setScalar((fixT ? 0.7 + Math.sin(fixT * Math.PI) * 1.6 : 0.85 + 0.35 * pulse) * (1 - e * 0.35))

    fade(role, 1 - smoothstep(p, 0.03, 0.11)); view.value.set(renderer.domElement.width, renderer.domElement.height, 1 - smoothstep(p, 0.03, 0.11) + smoothstep(g, 5.8, 6))
    const pt = act > 1 ? 0.76 + (u - 0.9) * 2.4 : p, land = still ? p : smoothstep(pt, 0.76, 0.88), land2 = still ? p : smoothstep(pt, 0.82, 0.93), land3 = still ? p : smoothstep(pt, 0.87, 0.97), one = act > 1 ? 0 : 1, clear = (1 - smoothstep(e, 0, 0.35)) * hush * one
    net.style.visibility = land * one ? 'visible' : 'hidden'; net.style.setProperty('--land', land * clear)
    fade(h2, land * clear, (1 - land) * 120); fade(lead, land2 * clear, (1 - land2) * 60); fade(more, land3 * clear, (1 - land3) * 40)
    const two = (1 - one) * (1 - smoothstep(g, 1.02, 1.14)); sec.style.visibility = land * two ? 'visible' : 'hidden'; sec.style.setProperty('--land', land * two * 0.85)
    fade(secs[0], land * two, (1 - land) * 120); fade(secs[1], land2 * two, (1 - land2) * 60); fade(secs[2], land3 * two, (1 - land3) * 40)
    const show = (el, a) => { el.style.visibility = a ? 'visible' : 'hidden'; el.style.setProperty('--land', a * 0.85); [...el.children].forEach((c, i) => { const b = smoothstep(a, i * 0.2, 0.6 + i * 0.2); fade(c, b, (1 - b) * (120 - i * 40)) }) }
    show(disk, smoothstep(g, 1.84, 1.97) * (1 - smoothstep(g, 2.01, 2.08))); show(held, still ? +(held1 > 0 && g > 2.9) : smoothstep(held1, 0, 1.2) * smoothstep(g, 2.86, 2.95) * (1 - smoothstep(g, 3.01, 3.06)))
    show(centre, smoothstep(g, 3.965, 3.998) * (1 - smoothstep(g, 4.01, 4.05))); show(years, smoothstep(g, 4.93, 4.99) * (1 - smoothstep(g, 5.01, 5.06))); fade(contact, smoothstep(g, 5.93, 5.995), (1 - smoothstep(g, 5.93, 5.995)) * 40)
    camera.updateMatrixWorld(); tmp.copy(port).project(camera)
    const edge = tmp2.copy(locked[0].p).add(V(-0.045, 0.05, 0.02)).applyMatrix4(NET).project(camera), bw = Math.abs(tmp.x - edge.x) * w, bh = Math.abs(tmp.y - edge.y) * h
    btn.style.width = bw + 'px'; btn.style.height = bh + 'px'; btn.style.margin = `${-bh / 2}px 0 0 ${-bw / 2}px`
    btn.style.transform = `translate(${(tmp.x + 1) / 2 * w}px,${(1 - tmp.y) / 2 * h}px)`
    btn.style.opacity = land3 * clear; btn.style.visibility = land3 * clear < 0.3 ? 'hidden' : 'visible'

    if (refocus && getComputedStyle(refocus).visibility === 'visible') { refocus.focus({ preventScroll: true }); refocus = null }
    header.style.opacity = still ? p : smoothstep(p, 0.1, 0.18)
    renderer.render(scene, camera)
  }
  size()
  renderer.compile(scene, camera)
  requestAnimationFrame(frame)
}

function canvas(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t }
// touchscreen by the doors. Made-up readings. Both faces are drawn up front: redrawing one mid-flight costs a visible pause
function panel(open) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 416
  const map = new T.CanvasTexture(c), x = c.getContext('2d', { willReadFrequently: true }); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
  const t = (s, px, py, size, color, w = 600) => { x.fillStyle = color; x.font = `${w} ${size}px S, sans-serif`; x.fillText(s, px, py) }
  const draw = () => {
    x.fillStyle = '#0b0e10'; x.fillRect(0, 0, 640, 416)
    t('Aisle 1', 36, 66, 44, '#eef6f0'); t('Normal', 470, 66, 40, L.lcd)
    t('22.4 °C', 36, 180, 76, '#eef6f0'); t('46% RH', 336, 180, 76, '#eef6f0')
    x.fillStyle = '#22282b'; x.fillRect(36, 216, 568, 78); x.fillStyle = L.lcd; x.fillRect(36, 282, 568, 5)
    for (let i = 0; i < 48; i++) x.fillRect(38 + i * 11.9, 276 - 26 - 18 * Math.sin(i * 0.5) * Math.sin(i * 0.17), 6, 4)
    t('Doors', 36, 366, 46, '#a9b8af'); t(open ? 'Open' : 'Closed', 190, 366, 46, open ? L.lcd : '#eef6f0'); t('UPS', 390, 366, 46, '#a9b8af'); t('OK', 490, 366, 46, L.lcd)
    map.needsUpdate = true
  }
  draw(); map.ready = document.fonts.load('600 44px S').then(draw); return map
}
// the time card. Drawn by the graphics chip as one sheet over the scene: large moving page text makes Firefox pause
function timeCard(words) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1320
  const map = new T.CanvasTexture(c), x = c.getContext('2d'); map.generateMipmaps = false; map.minFilter = T.LinearFilter
  const wide = V(0, 0, 0)
  const draw = () => {
    x.clearRect(0, 0, 1024, 1320); x.font = '900 420px X, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'
    words.forEach((word, i) => { wide.setComponent(i, Math.min(1000, x.measureText(word).width) / 440); x.fillText(word, 512, i * 440 + 370, 1000) }); map.needsUpdate = true
  }
  draw()
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map }, wide: { value: wide }, t: { value: 0 }, a: { value: 1 } },
    vertexShader: 'varying vec2 c; void main(){ c=position.xy*.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 wide; uniform float t,a; varying vec2 c;
      float word(vec2 p,float i,vec2 at,float s,float w,float hit){
        float k=clamp((t-hit)/.17,0.,1.), z=s*(1.+1.1*pow(1.-k,3.)); vec2 q=(p-at)/z; if(k<=0.||abs(q.x)>w*.5||abs(q.y)>.5) return 0.;
        return texture2D(map,vec2(.5+q.x*440./1024.,(2.5-i+q.y)/3.)).a*k; }
      void main(){
        float bars=smoothstep(0.,.45,t)*(1.-smoothstep(3.,3.45,t)), out_=clamp((t-2.75)/.55,0.,1.);
        vec2 p=c*vec2(a,1.)/((1.+.018*t)*exp(out_*out_*2.7)); float ink=0.;
        if(a>1.){ float gap=.24, L=wide.x+wide.y+wide.z+gap*(1.+step(.01,wide.z)), s=min(.9*a/L,.62), l=-L*s*.5;
          ink=word(p,0.,vec2(l+wide.x*s*.5,0.),s,wide.x,${HIT[0]}); ink=max(ink,word(p,1.,vec2(l+(wide.x+gap+wide.y*.5)*s,0.),s,wide.y,${HIT[1]})); ink=max(ink,word(p,2.,vec2(-l-wide.z*s*.5,0.),s,wide.z,${HIT[2]}));
        } else { float s=.86*a/max(wide.x,max(wide.y,wide.z)), d=s*.8; if(wide.z<.01) p.y+=d*.5;
          ink=word(p,0.,vec2(0.,d),s,wide.x,${HIT[0]}); ink=max(ink,word(p,1.,vec2(0.),s,wide.y,${HIT[1]})); ink=max(ink,word(p,2.,vec2(0.,-d),s,wide.z,${HIT[2]})); }
        ink*=1.-smoothstep(.45,1.,out_);
        float dark=max(.5*bars*(1.-out_),step(.5-.115*bars,abs(c.y)));
        gl_FragColor=vec4(vec3(.91,.89,.84)*ink,max(ink,dark));
        #include <colorspace_fragment>
      }` }))
  mesh.frustumCulled = false; mesh.renderOrder = 99; mesh.visible = false; mesh.ready = document.fonts.load('900 180px X').then(draw).then(() => map)
  return mesh
}
// one job: the year, where, and what
function sign([year, where, what]) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 843
  const map = new T.CanvasTexture(c), x = c.getContext('2d'); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
  const draw = () => {
    x.clearRect(0, 0, 1200, 843); x.textBaseline = 'alphabetic'; x.fillStyle = '#f4f2ec'; x.font = '900 640px X, Impact, sans-serif'; x.fillText(year, 0, 470, 1200)
    x.fillStyle = L.fibre; x.font = '900 170px X, Impact, sans-serif'; x.fillText(where, 0, 640, 1200); x.fillStyle = '#f4f2ec'; x.font = '600 74px S, sans-serif'; x.fillText(what, 0, 750, 1200); map.needsUpdate = true
  }
  draw(); map.ready = Promise.all([document.fonts.load('900 180px X'), document.fonts.load('600 44px S')]).then(draw); return map
}
// the PC's own screen. n files are already scrambled; -1 is off the network
function pcScreen(n) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 368
  const map = new T.CanvasTexture(c), x = c.getContext('2d'); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
  const list = [['Clinic list.xlsx', '!!!kQ7xVfb2'], ['Letters.docx', '!!!Zt9LmR4c'], ['Scan 14.jpg', '!!!p3HwYe8N'], ['Stock count.xlsx', '!!!aW6uTd1K'], ['Photos.jpg', '!!!Jm2sQx7B'], ['Training.pptx', '!!!e8RvNh5L'], ['Report.pdf', '!!!Yc4gPz9D']]
  const draw = () => {
    x.fillStyle = n < 0 ? '#07090a' : n > 6 ? '#3a0909' : '#10151a'; x.fillRect(0, 0, 640, 368); x.textBaseline = 'middle'; x.font = '600 34px S, sans-serif'
    if (n < 0) { x.fillStyle = '#c9c9c4'; x.fillText('Off the network', 200, 184); map.needsUpdate = true; return }
    list.forEach((f, i) => { const hit = (i * 3) % 7 < n; x.fillStyle = hit ? '#ff5a5a' : '#e8efe9'; x.fillText(f[+hit], 36, 40 + i * 48) }); map.needsUpdate = true
  }
  draw(); map.ready = document.fonts.load('600 44px S').then(draw); return map
}
// name plate on the core switch
function plate() {
  const c = document.createElement('canvas'); c.width = 704; c.height = 176
  const map = new T.CanvasTexture(c), x = c.getContext('2d'); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8
  const draw = () => { x.fillStyle = '#121517'; x.fillRect(0, 0, 704, 176); x.textBaseline = 'middle'; x.fillStyle = '#f4f2ec'; x.font = '600 80px S, sans-serif'; x.fillText('CISCO', 24, 92); x.fillStyle = L.fibre; x.textAlign = 'right'; x.fillText('CORE-SW', 684, 92); x.textAlign = 'left'; map.needsUpdate = true }
  draw(); map.ready = document.fonts.load('600 44px S').then(draw); return map
}
// 64 signs in one texture
function signs() {
  const t = canvas(1024, (c, n) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.fillStyle = '#fff'; c.font = '600 104px "MS Gothic", "Hiragino Sans", "Noto Sans Mono CJK JP", Consolas, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'
    ;[...'アィウェオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨ0123456789$#*+<>:/\\|=アカサタナ'].slice(0, 64).forEach((s, i) => c.fillText(s, (i % 8 + 0.5) * n / 8, n - (Math.floor(i / 8) + 0.5) * n / 8, n / 8))
  })
  t.colorSpace = T.NoColorSpace; t.anisotropy = 8; return t
}
function radial() {
  return canvas(128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#777'); g.addColorStop(.6, '#1a1a1a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, n, n) })
}
function meshTexture() {
  const t = canvas(128, (c, n) => { c.fillStyle = '#8a948f'; c.fillRect(0, 0, n, n); c.fillStyle = '#050706'; for (let y = 0; y < 5; y++) for (let x = -1; x < 5; x++) { c.beginPath(); c.arc((x + (y % 2 ? 1 : .5)) * n / 4, (y + .5) * n / 4, n / 10, 0, 7); c.fill() } })
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t
}
