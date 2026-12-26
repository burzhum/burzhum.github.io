// Checks the built page in real Chrome. npm run preview, then node tools/qa.mjs [url]
import { open, wait } from './cdp.mjs'
const URL_ = process.argv[2] || 'http://127.0.0.1:4927/', args = ['--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required']
let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'PASS' : 'FAIL', name, info) }
const SIZES = { desktop: [1366, 680], wide: [1920, 950], ultrawide: [2560, 1000], tablet: [820, 1100, 1], phone: [390, 664, 1], small: [360, 560, 1], sideways: [740, 340, 1] }
const to = (p, sel, f) => p.ev(`(()=>{document.documentElement.style.scrollBehavior='auto';const r=document.querySelector('${sel}').getBoundingClientRect();scrollTo(0,r.top+scrollY+(r.height-innerHeight)*${f})})()`)
const clear = `(()=>{const b=[...document.querySelectorAll('.riders li')].map(e=>e.getBoundingClientRect());return b.every(r=>r.right<=innerWidth)&&b.every((r,i)=>b.every((q,j)=>i===j||Math.abs(r.top-q.top)>=15))})()`

const check = async ([name, [width, height, mobile]], n) => {
  const p = await open({ port: 9431 + n, width, height, dpr: mobile ? 2 : 1, mobile: !!mobile, args }); await p.go(URL_, 600)
  if (name === 'desktop' || name === 'phone') { await wait(2500); const kb = await p.ev(`Math.round([...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].reduce((a,e)=>a+e.encodedBodySize,0)/1024)`); ok(`${name}: weight before the first scroll`, kb < 700, `${kb} KB`) }
  ok(`${name}: no sideways scroll`, await p.ev('document.documentElement.scrollWidth <= innerWidth'))
  ok(`${name}: font loaded`, await p.ev(`Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,5000))]).then(()=>document.fonts.check('700 40px Bricolage')&&[...document.fonts].some(f=>f.status==='loaded'))`))
  const moving = await p.ev(`document.documentElement.classList.contains('moving')`); ok(`${name}: pinned stages ${height < 480 ? 'off' : 'on'}`, moving === height >= 480)
  if (moving) {
    await to(p, '#top', .98); await wait(200)
    ok(`${name}: world covers the window`, await p.ev(`(()=>{const r=document.querySelector('#world').getBoundingClientRect();return r.left<=0&&r.top<=1&&r.right>=innerWidth&&r.bottom>=innerHeight})()`))
    ok(`${name}: intro readable, above the hills`, await p.ev(`(()=>{const i=document.querySelector('.intro'),d=document.querySelector('.intro dl').getBoundingClientRect();return +i.style.opacity===1&&d.bottom<innerHeight*.56})()`), await p.ev(`Math.round(document.querySelector('.intro dl').getBoundingClientRect().bottom/innerHeight*100)+'%'`))
    for (const [n, f] of [.08, .25, .42, .55, .794, .98].entries()) {
      await to(p, '.run', f); await wait(800)
      const s = await p.ev(`(()=>{const l=[...document.querySelectorAll('.stages li')],e=l[${n}],r=e.getBoundingClientRect();return [l.findIndex(x=>x.classList.contains('now')),r.bottom<=innerHeight&&r.right<=innerWidth,${clear}]})()`)
      ok(`${name}: outage step ${n + 1}`, s[0] === n && s[1] && s[2], s.join(' '))
    }
    await to(p, '.ward-run', 1); await wait(900)
    ok(`${name}: ten floors lit, all names in view`, await p.ev(`(()=>{const l=[...document.querySelectorAll('.floors li')];return l.length===10&&l.every(e=>{const r=e.getBoundingClientRect();return e.classList.contains('on')&&r.top>=0&&r.bottom<=innerHeight})})()`))
    for (const n of [0, 4, 8]) {
      await to(p, '.tour', n / 8); await wait(900)
      ok(`${name}: screen ${n + 1} has its words in view`, await p.ev(`(()=>{const l=[...document.querySelectorAll('.stops li')],r=l[${n}].getBoundingClientRect();return l.findIndex(x=>x.classList.contains('now'))===${n}&&r.bottom<=innerHeight&&r.right<=innerWidth})()`))
    }
  }
  if (name === 'desktop' || name === 'phone') {
    const n = await p.ev(`(async()=>{const d=[...document.querySelectorAll('details')];d.forEach(x=>x.open=true);await new Promise(r=>setTimeout(r,700));return [d.length,document.querySelectorAll('.draw-in svg').length,document.documentElement.scrollWidth<=innerWidth]})()`)
    ok(`${name}: every app opens, drawings arrive`, n[0] === 24 && n[1] === 15 && n[2], n.join(' '))
    await p.ev(`document.querySelectorAll('img').forEach(i=>i.loading='eager')`); await wait(600)
    ok(`${name}: pictures load`, await p.ev(`[...document.images].every(i=>i.complete&&i.naturalWidth)`))
    await p.ev(`document.querySelector('video.phone').scrollIntoView({block:'center'})`); await wait(1500)
    ok(`${name}: one clip plays`, await p.ev(`[...document.querySelectorAll('video')].filter(v=>!v.paused).length`) === 1)
    await p.ev(`document.querySelector('#clips').click()`); ok(`${name}: clips pause`, await p.ev(`[...document.querySelectorAll('video')].every(v=>v.paused)`))
  }
  if (name === 'desktop') ok('in-page links have targets', await p.ev(`[...document.querySelectorAll('a[href^="#"]')].every(a=>document.querySelector(a.getAttribute('href')))`))
  ok(`${name}: no errors`, !p.errors.length && !p.failed.length, [...p.errors, ...p.failed].join(' | '))
  await p.close()
}
const all = Object.entries(SIZES); for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map(check)) // more at once and Chrome drops connections
{ // speed, alone, because it shares the graphics chip; processor slowed 4x, top to bottom
  const p = await open({ port: 9440, width: 1366, height: 680, args }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.go(URL_, 3000)
  const r = await p.ev(`(async()=>{document.documentElement.style.scrollBehavior='auto';const h=document.documentElement.scrollHeight-innerHeight,T=14000,d=[],t0=performance.now();let l=t0;while(performance.now()-t0<T){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();d.push(n-l);l=n;scrollTo(0,h*(n-t0)/T)}d.sort((a,b)=>a-b);return [Math.round(1000*d.length/(l-t0)),Math.round(d[Math.floor(d.length*.95)]),Math.round(d.at(-1))]})()`)
  ok('speed, processor slowed 4x', r[0] >= 55, `${r[0]} fps, 95% of frames within ${r[1]} ms, worst ${r[2]} ms`); await p.close()
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0)
