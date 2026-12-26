// Built by Asrul H. The world behind the page, in plain WebGL2: the room, the hills, five lines, a hospital, a row of screens. No library on purpose.
// Axes: x runs along the road, y is up, z is to the right when looking down the road. One unit is about a metre.
const V = `#version 300 es
precision highp float;`, F = V + `
out vec4 o;`
const VIEW = `
uniform mat4 vp; uniform vec3 cam; uniform float day;`
const FOG = `
vec3 night(float d){return mix(vec3(.082,.068,.118),vec3(.205,.165,.29),smoothstep(10.,190.,d));}
vec3 dawn(float d){vec3 c=mix(vec3(.114,.098,.157),vec3(.435,.184,.176),smoothstep(14.,34.,d));c=mix(c,vec3(.75,.29,.173),smoothstep(36.,62.,d));return mix(c,vec3(.93,.62,.42),smoothstep(70.,170.,d));}`
const SHADERS = {
  sky: [V + `
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,1.,1.);}`, F + `
uniform vec3 f,r; uniform vec2 lens,shift; uniform vec4 box; uniform float day,time;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
void main(){vec2 q=((gl_FragCoord.xy-box.xy)/box.zw*2.-1.-shift)*lens;vec3 u=cross(r,f),d=normalize(f+r*q.x+u*q.y);
float e=max(d.y,0.);vec3 n=mix(vec3(.2,.155,.285),vec3(.07,.058,.105),smoothstep(0.,.42,e));
vec2 a=vec2(atan(d.z,d.x),d.y)*46.,c=floor(a);float s=h(c);vec2 w=a-c-.5-(vec2(h(c+3.),h(c+7.))-.5)*.7;
n=mix(n,vec3(.09,.075,.125),smoothstep(0.,-.2,d.y));
n+=vec3(1.,.92,.84)*step(.86,s)*smoothstep(.075,.0,length(w))*(.45+.55*sin(time*1.4+s*90.))*smoothstep(.02,.2,e);
vec3 m=mix(vec3(.95,.68,.48),vec3(.957,.88,.75),smoothstep(0.,.38,e));float sun=length(vec2(atan(d.z,d.x)-.13,d.y-.085+(1.-day)*.3));
m+=vec3(.12,.1,.05)*exp(-sun*7.);vec3 z=mix(n,m,day)+vec3(.3,.04,-.02)*day*(1.-day)*(1.-e);
o=vec4(mix(z,vec3(1.,.95,.84),smoothstep(.062,.059,sun)*smoothstep(.1,.5,day)),1.);}`],
  hill: [V + VIEW + FOG + `
in vec3 p; uniform float sink; flat out vec3 c;
void main(){float d=p.x-cam.x;c=mix(night(d),dawn(d),day);gl_Position=vp*vec4(p.x,p.y-sink,p.z,1.);}`, F + `
flat in vec3 c; void main(){o=vec4(c,1.);}`],
  line: [V + VIEW + `
in vec3 p,n; in vec2 s; uniform float thin; out vec2 k; out float x,far;
void main(){float d=distance(p,cam),w=max(.34,d*.011)*thin;k=s;x=p.x;far=d;gl_Position=vp*vec4(p+n*s.x*w,1.);}`, F + `
in vec2 k; in float x,far; uniform float head,time,glow;
void main(){if(x>head)discard;float a=abs(k.x);vec3 c=mix(vec3(.95,.45,.27),vec3(.98,.9,.8),smoothstep(.4,.6,k.y));
float beat=exp(-24.*fract(time*.32-x*.016))*step(.5,k.y);float v=smoothstep(.2,.1,a)+exp(-a*4.5)*(.2+beat*.75)-.003;
o=vec4(c*max(v,0.)*smoothstep(1.,.86,a)*glow*exp(-far*.006),0.);}`],
  screen: [V + VIEW + `
in vec2 q; uniform vec4 at; uniform vec2 size; uniform float push; out vec2 u; out float far;
void main(){u=q;vec2 l=(q-.5)*size;vec3 p=at.xyz+vec3(-sin(at.w)*l.x,-l.y,cos(at.w)*l.x)+vec3(cos(at.w),0.,sin(at.w))*push;far=distance(p,cam);gl_Position=vp*vec4(p,1.);}`, F + `
in vec2 u; in float far; uniform sampler2D t; uniform float has,halo; uniform vec2 size;
void main(){vec2 d=abs(u-.5)*size;if(halo>0.){vec2 e=max(d-(size*.5-3.2),0.);o=vec4(vec3(.62,.36,.3)*halo*exp(-length(e)*1.7)*smoothstep(3.2,2.4,length(e)),0.);return;}
vec2 e=max(d-size*.5+.3,0.);float a=1.-smoothstep(.3-fwidth(length(e)),.3,length(e));if(a<.01)discard;
vec3 c=mix(vec3(.16,.13,.22),texture(t,u).rgb,has);o=vec4(mix(c,vec3(.2,.16,.28),smoothstep(35.,150.,far)),1.)*a;}`],
  block: [V + VIEW + `
in vec3 p; in vec4 w; out vec4 k; out float far; void main(){k=w;far=distance(p,cam);gl_Position=vp*vec4(p,1.);}`, F + `
in vec4 k; in float far; uniform float lit,day; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 c=floor(k.xy),q=fract(k.xy);vec3 b=mix(vec3(.13,.105,.18),vec3(.2,.16,.27),k.z);
float on=k.w>.5?clamp(lit-c.y,0.,1.):step(.8,h(c+k.w*9.))*.35;
vec2 g=smoothstep(vec2(.16,.24),vec2(.2,.29),q)*smoothstep(vec2(.84,.8),vec2(.8,.75),q);float r=h(c);
vec3 y=mix(vec3(1.,.72,.42),vec3(1.,.93,.78),r)*(.55+.45*r);
b=mix(b,mix(vec3(.085,.07,.125),y,on),g.x*g.y*step(0.,k.x)*step(0.,k.y));o=vec4(b+vec3(.2,.11,.05)*on*.35*step(0.,k.x),1.);}`],
  room: [V + `
in vec2 q; uniform vec4 put; uniform vec2 size,pic; out vec2 u;
void main(){u=q/pic;vec2 p=(q*put.z+put.xy)/size*2.-1.;gl_Position=vec4(p.x,-p.y,0.,1.);}`, F + `
in vec2 u; uniform sampler2D t; uniform vec4 frame; uniform vec2 size; uniform float round_,ratio;
void main(){vec2 p=vec2(gl_FragCoord.x,size.y*ratio-gl_FragCoord.y)/ratio,c=(frame.xy+frame.zw)*.5,d=abs(p-c)-(frame.zw-frame.xy)*.5+round_;
float a=1.-smoothstep(round_-1.,round_,length(max(d,0.)));if(a<.01)discard;o=vec4(texture(t,u).rgb,1.)*a;}`],
}
const PIC = [2592, 1584], SCREEN = [1296, 1057] // the laptop screen in the room picture: its centre, and its corners below
const LAPTOP = [[1296, 1150], [1132, 941], [1460, 941], [1469, 1179], [1526, 1351], [1526, 1373], [1518, 1376], [1072, 1376], [1066, 1370], [1066, 1351], [1121, 1180], [1132, 941]]
const GLASS = [[1139, 949], [1453, 949], [1133, 1166], [1459, 1166]]
export const STEP = 14, ROAD = 84, HOSPITAL = 235, TAN = Math.tan(Math.PI / 8)
export const laneY = (n, l) => (4 - n) * .65 + l * 5
const mix = (a, b, v) => a + (b - a) * v, smooth = (v, a, b) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v) }

/* a breath between two pieces of preparation, so a finger that is already scrolling is never blocked for long */
const breath = () => new Promise(r => setTimeout(r, 0)), nextFrame = () => new Promise(requestAnimationFrame)

export async function world(canvas, { level, screens, last }) {
  const gl = canvas.getContext('webgl2', { alpha: true, stencil: true, antialias: true, powerPreference: 'high-performance' })
  if (!gl) return null
  const together = gl.getExtension('KHR_parallel_shader_compile')
  const ask = ([v, f]) => {
    const p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x) }
    gl.linkProgram(p); return p
  }
  const ready = async p => {
    for (let n = 0; together && n < 300 && !gl.getProgramParameter(p, together.COMPLETION_STATUS_KHR); n++) await nextFrame()
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader')
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n) }
    return { p, u }
  }
  const asked = Object.entries(SHADERS).map(([k, s]) => [k, ask(s)]), P = {}
  for (const [k, p] of asked) { await breath(); P[k] = await ready(p) }
  const mesh = (prog, data, sizes) => {
    const a = gl.createVertexArray(), stride = Object.values(sizes).reduce((x, y) => x + y) * 4; let at = 0
    gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    for (const [k, n] of Object.entries(sizes)) { const l = gl.getAttribLocation(prog.p, k); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, at) } at += n * 4 }
    return { a, n: data.length / (stride / 4) }
  }

  /* hills: paper cut-outs across the road, nearest first. Low in the middle where the road runs, high at the sides */
  const hills = []
  const ridge = (x, base, amp, valley, seed) => {
    const y = z => base + amp * (Math.sin(z * .045 + seed * 2.1) + .5 * Math.sin(z * .11 + seed * 4.7)) + valley * Math.max(0, Math.abs(z) - 9) ** .8
    const zs = Array.from({ length: 91 }, (_, i) => (i / 90 * 2 - 1) * (170 + Math.abs(i / 45 - 1) * 60)), out = []
    zs.forEach((z, i) => { if (i) { const w = zs[i - 1]; out.push(x, y(w), w, x, y(z), z, x, -60, w, x, -60, w, x, y(z), z, x, -60, z) } })
    hills.push(...out)
  }
  for (let i = 0; i < 7; i++) ridge(-52 + i * 11, -2.6 + i * 1.05, 1.5 + i * .35, 0, i + .4)
  for (let x = ROAD + 24, i = 0; x < last + 20; x += 13, i++) ridge(x, -5.5, .8, x > HOSPITAL - 90 && x < HOSPITAL + 4 ? .2 : .62, i * 1.3)
  for (let i = 0; i < 8; i++) ridge(last + 66 + i * 13, -2.5 + i * 1.5, 1.4 + i * .4, 0, i * 1.7 + 2)
  const HILLS = mesh(P.hill, hills, { p: 3 }); await breath()

  /* the five lines: side by side in height for the outage, then they come down and lie flat as the road */
  const lines = []
  for (let n = 0; n < 5; n++) {
    await breath()
    const at = x => { const d = smooth(x, ROAD + 4, ROAD + 40); return [x, mix(laneY(n, level(n, Math.min(6, Math.max(0, x / STEP)))), -2.4, d), (n - 2) * mix(.5, 1.7, d)] }
    const pts = []; for (let x = -90; x < 0; x += 6) pts.push(x); for (let x = 0; x < ROAD; x += .1) pts.push(x); for (let x = ROAD; x < last + 60; x += 2) pts.push(x)
    let was
    for (const x of pts) {
      const a = at(x), b = at(x + .05), l = Math.hypot(b[0] - a[0], b[1] - a[1]), flat = smooth(x, ROAD, ROAD + 24), c = level(n, Math.min(6, Math.max(0, x / STEP))) < .5 ? 0 : 1
      const nor = [-(b[1] - a[1]) / l * (1 - flat), (b[0] - a[0]) / l * (1 - flat), flat], v = s => [...a, ...nor, s, c], now = [v(-1), v(1)]
      if (was) lines.push(...was[0], ...was[1], ...now[0], ...now[0], ...was[1], ...now[1]); was = now
    }
  }
  const LINES = mesh(P.line, lines, { p: 3, n: 3, s: 2 }); await breath()

  /* the hospital: ten floors, one for each system, and dim neighbours. w = window x and y, shade, 1 for the hospital */
  const blocks = [], face = (a, b, c, d, w, h, shade, id) => { for (const [p, u, v] of [[a, 0, 0], [b, w, 0], [c, 0, h], [c, 0, h], [b, w, 0], [d, w, h]]) blocks.push(...p, w < 0 ? -1 : u, v, shade, id) }
  const tower = (x, z0, z1, deep, floors, fh, id) => {
    const h = floors * fh - 3, x1 = x + deep, z = z0 > -1 ? z0 : z1, dir = z0 > -1 ? 1 : 0 // the side wall that faces the road
    face([x, -3, z0], [x, -3, z1], [x, h, z0], [x, h, z1], Math.round((z1 - z0) / 2), floors, .25, id)
    face([x, -3, z], [x1, -3, z], [x, h, z], [x1, h, z], Math.round(deep / 2), floors, dir ? .1 : 1, id)
    face([x, h, z0], [x, h, z1], [x1, h, z0], [x1, h, z1], -1, 1, 1, 0)
  }
  tower(HOSPITAL, -33, -9, 14, 10, 1.9, 1)
  for (const b of [[-6, 12, 22, 9, 4], [10, 14, 26, 10, 6], [22, -30, -14, 10, 5], [2, -52, -38, 10, 6], [-14, 26, 36, 8, 3], [16, -64, -50, 10, 8]]) tower(HOSPITAL + b[0], b[1], b[2], b[3], b[4], 1.7, .1 + Math.abs(b[1] % 7) / 20)
  const BLOCKS = mesh(P.block, blocks, { p: 3, w: 4 })

  const QUAD = mesh(P.screen, [0, 0, 1, 0, 0, 1, 1, 1], { q: 2 })
  const FAR = mesh(P.room, [0, 0, PIC[0], 0, 0, PIC[1], ...PIC], { q: 2 }), NEAR = mesh(P.room, LAPTOP.flat(), { q: 2 }), HOLE = mesh(P.room, GLASS.flat(), { q: 2 })
  const smoothly = () => {
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  const texture = src => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); smoothly(); return t }
  let roomTex, W = 1, H = 1, ratio = 1
  const use = (p, set) => { gl.useProgram(p.p); for (const [k, v] of Object.entries(set)) { const l = p.u[k]; if (l) Array.isArray(v) || v.length ? gl[v.length === 16 ? 'uniformMatrix4fv' : `uniform${v.length}fv`](...(v.length === 16 ? [l, false, v] : [l, v])) : gl.uniform1f(l, v) } }
  const draw = (m, how = gl.TRIANGLES) => { gl.bindVertexArray(m.a); gl.drawArrays(how, 0, m.n) }

  /* camera: place, turn (0 looks down the road, -90 degrees looks across it), and a lens shift that moves the picture without tilting it */
  function matrix(c, aspect) {
    const f = [Math.cos(c.yaw), 0, Math.sin(c.yaw)], r = [-f[2], 0, f[0]], e = [c.x, c.y, c.z], dot = a => a[0] * e[0] + a[1] * e[1] + a[2] * e[2]
    const X = 1 / (TAN * aspect), Y = 1 / TAN, n = .3, fr = 900, A = -(fr + n) / (fr - n), B = -2 * fr * n / (fr - n)
    // clip = projection x view, with w = distance along f; the shift is added times w
    const row = [[r, X, c.sx], [[0, 1, 0], Y, c.sy]].map(([a, k, s]) => [0, 1, 2].map(i => a[i] * k + f[i] * s).concat(-dot(a) * k - dot(f) * s))
    const z = [-A * f[0], 0, -A * f[2], A * dot(f) + B], w = [f[0], 0, f[2], -dot(f)], R = [row[0], row[1], z, w]
    return { vp: new Float32Array([0, 1, 2, 3].flatMap(i => R.map(q => q[i]))), f, r, lens: [TAN * aspect, TAN] }
  }
  let M
  return {
    lost: fn => canvas.addEventListener('webglcontextlost', fn),
    size(w, h, k) { W = w; H = h; ratio = k; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k) },
    /* the big picture goes over in strips, one per frame */
    async room(img) {
      const whole = await createImageBitmap(await (await fetch(img.currentSrc)).blob()), w = whole.width, h = whole.height, n = 8, t = gl.createTexture() // decoded once, off the main thread
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGB8, w, h)
      for (let i = 0; i < n; i++) {
        const a = Math.round(h * i / n), b = await createImageBitmap(whole, 0, a, w, Math.round(h * (i + 1) / n) - a); await nextFrame()
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, gl.RGB, gl.UNSIGNED_BYTE, b); b.close()
      }
      whole.close(); await nextFrame(); gl.bindTexture(gl.TEXTURE_2D, t); smoothly(); roomTex = t
    },
    screen(i, bmp) { screens[i].tex = texture(bmp) },
    /* world point to page pixels */
    at(x, y, z) { const v = M.vp, q = i => v[i] * x + v[i + 4] * y + v[i + 8] * z + v[i + 12], w = q(3); return [(q(0) / w + 1) / 2 * W, (1 - q(1) / w) / 2 * H] },
    draw(s) { // s: cam, day, head, lit, time, glow, sink (metres the hills have dropped), room (or null)
      const k = ratio, cw = canvas.width, ch = canvas.height; let box = [0, 0, W, H]
      gl.viewport(0, 0, cw, ch); gl.disable(gl.STENCIL_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const r = s.room
      if (r) {
        gl.disable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, roomTex)
        const set = { size: [W, H], pic: PIC, frame: r.frame, round_: r.round, ratio: k }, put = z => [r.cx - SCREEN[0] * z, r.cy - SCREEN[1] * z, z, 0]
        use(P.room, { ...set, put: put(r.back) }); draw(FAR, gl.TRIANGLE_STRIP)
        use(P.room, { put: put(r.near) }); draw(NEAR, gl.TRIANGLE_FAN)
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); draw(HOLE, gl.TRIANGLE_STRIP)
        gl.colorMask(true, true, true, true); gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); box = r.box
      }
      const port = [Math.round(box[0] * k), Math.round((H - box[1] - box[3]) * k), Math.round(box[2] * k), Math.round(box[3] * k)]
      gl.viewport(...port); gl.enable(gl.DEPTH_TEST)
      M = matrix(s.cam, box[2] / box[3]); const view = { vp: M.vp, cam: [s.cam.x, s.cam.y, s.cam.z], day: s.day, time: s.time }
      if (s.sink < 60) { use(P.hill, { ...view, sink: s.sink }); draw(HILLS) }
      if (s.cam.x > 40) { use(P.block, { ...view, lit: s.lit }); draw(BLOCKS) }
      const near = screens.filter(q => q.at[0] > s.cam.x - 2 && q.at[0] < s.cam.x + 130)
      for (const q of near) { use(P.screen, { ...view, at: q.at, size: [9.6, 6], has: q.tex ? 1 : 0, halo: 0, push: 0 }); if (q.tex) gl.bindTexture(gl.TEXTURE_2D, q.tex); draw(QUAD, gl.TRIANGLE_STRIP) }
      gl.depthFunc(gl.LEQUAL); use(P.sky, { f: M.f, r: M.r, lens: M.lens, shift: [s.cam.sx, s.cam.sy], box: port, day: s.day, time: s.time }); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE)
      if (s.day < 1) for (const q of near) { use(P.screen, { ...view, at: q.at, size: [16, 12.4], halo: .42 * (1 - s.day), push: .6 }); draw(QUAD, gl.TRIANGLE_STRIP) }
      if (s.glow > 0) { use(P.line, { ...view, head: s.head, glow: s.glow, thin: s.thin }); draw(LINES) }
      gl.depthMask(true)
    },
  }
}
