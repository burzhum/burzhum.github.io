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
    for (let k = 0; k < 40 && await p.ev(`document.querySelector('.room').style.visibility!=='hidden'`); k++) await wait(100)
    await to(p, '#top', .98); await wait(900); for (let k = 0; k < 20 && await p.ev(`+document.querySelector('.intro').style.opacity!==1`); k++) await wait(100)
    ok(`${name}: world covers the window`, await p.ev(`(()=>{const r=document.querySelector('#world').getBoundingClientRect();return r.left<=0&&r.top<=1&&r.right>=innerWidth&&r.bottom>=innerHeight})()`))
    ok(`${name}: intro readable, above the hills`, await p.ev(`(()=>{const i=document.querySelector('.intro'),d=document.querySelector('.intro dl').getBoundingClientRect();return +i.style.opacity===1&&d.bottom<innerHeight*.56})()`), await p.ev(`Math.round(document.querySelector('.intro dl').getBoundingClientRect().bottom/innerHeight*100)+'%'`))
    for (const [n, f] of [.08, .25, .42, .55, .794, .98].entries()) {
      await to(p, '.run', f); await wait(800)
      let s = await p.ev(`(()=>{const l=[...document.querySelectorAll('.stages li')],e=l[${n}],r=e.getBoundingClientRect();return [l.findIndex(x=>x.classList.contains('now')),r.bottom<=innerHeight&&r.right<=innerWidth,${clear}]})()`)
      if (!s[2]) { await wait(900); s = await p.ev(`(()=>{const l=[...document.querySelectorAll('.stages li')],e=l[${n}],r=e.getBoundingClientRect();return [l.findIndex(x=>x.classList.contains('now')),r.bottom<=innerHeight&&r.right<=innerWidth,${clear}]})()`) } // lines may still be gliding to their place
      ok(`${name}: outage step ${n + 1}`, s[0] === n && s[1] && s[2], s.join(' '))
    }
    await to(p, '.ward-run', 1); await wait(900)
    ok(`${name}: ten floors lit, all names in view`, await p.ev(`(()=>{const l=[...document.querySelectorAll('.floors li')];return l.length===10&&l.every(e=>{const r=e.getBoundingClientRect();return e.classList.contains('on')&&r.top>=0&&r.bottom<=innerHeight})})()`))
    const gap = await p.ev(`(()=>{const e=document.querySelector('.ward-run'),t=document.querySelector('.tour');return [e.getBoundingClientRect().bottom+scrollY-innerHeight,t.getBoundingClientRect().top+scrollY+innerHeight*.45]})()`), mute = []
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 7.4, 7.6, 7.8, 8, 9, 10]) {
      await p.ev(`scrollTo(0,${gap[0] + (gap[1] - gap[0]) * k / 10})`); await wait(550)
      if (!await p.ev(`[...document.querySelectorAll('.ward-run h2,.floors li,.tour-head h2,.stops li.now h3')].some(e=>{const r=e.getBoundingClientRect(),o=e.closest('.tour-head div,.stops li');return r.top>=0&&r.bottom<=innerHeight&&(!o||getComputedStyle(o).opacity>.5)})`)) mute.push(k)
    }
    ok(`${name}: hospital to first app always has words`, !mute.length, mute.join())
    for (const n of [0, 4, 8]) {
      await p.ev(`(()=>{const t=document.querySelector('.tour'),r=t.getBoundingClientRect(),a=r.top+scrollY+innerHeight*.45,b=r.bottom+scrollY-innerHeight;scrollTo(0,a+(b-a)*${n / 8})})()`); await wait(900)
      ok(`${name}: screen ${n + 1} has its words in view`, await p.ev(`(()=>{const l=[...document.querySelectorAll('.stops li')],r=l[${n}].getBoundingClientRect();return l.findIndex(x=>x.classList.contains('now'))===${n}&&r.bottom<=innerHeight&&r.right<=innerWidth})()`))
    }
  }
  if (name === 'desktop' || name === 'phone') {
    await p.ev(`document.querySelector('.deck').scrollIntoView()`); await wait(1500)
    const n = await p.ev(`(async()=>{const b=[...document.querySelectorAll('.names li button')],bad=[];let svg=0,img=0;for(const x of b){x.click();await new Promise(r=>setTimeout(r,20));if(document.documentElement.scrollWidth>innerWidth)bad.push('widens '+x.textContent);await new Promise(r=>setTimeout(r,120));const c=document.querySelector('.card');if(c.querySelector('h4').textContent!==x.textContent)bad.push(x.textContent);c.querySelector('details').open=true;svg+=!!c.querySelector('svg');img+=!!c.querySelector('img');if(document.documentElement.scrollWidth>innerWidth)bad.push('wide '+x.textContent)}return [b.length,svg,img,bad.join()]})()`)
    ok(`${name}: every app takes the stage`, n[0] === 24 && n[1] === 15 && n[2] === 9 && !n[3], n.join(' '))
    const tall = await p.ev(`(async()=>{const s=document.querySelector('.stage'),h=[];for(const x of document.querySelectorAll('.names li button')){x.click();await new Promise(r=>setTimeout(r,60));h.push(s.offsetHeight)}return [Math.min(...h),Math.max(...h),document.querySelector('#work').offsetHeight/innerHeight]})()`)
    ok(`${name}: stage keeps its height, work stays short`, tall[0] === tall[1] && tall[2] < 2.3, tall.join(' '))
    await p.ev(`document.querySelector('.deck').scrollIntoView();[...document.querySelectorAll('.names .plain')][0].click()`); const was = await p.ev(`document.querySelector('.card h4').textContent`); await wait(4200)
    ok(`${name}: stage plays by itself`, await p.ev(`document.querySelector('.card h4').textContent`) !== was)
    await p.ev(`document.querySelectorAll('img').forEach(i=>i.loading='eager')`); await wait(600)
    ok(`${name}: pictures load`, await p.ev(`[...document.images].every(i=>i.complete&&i.naturalWidth)`))

  }
  if (moving) {
    await p.ev(`(()=>{const j=document.querySelector('#journey').getBoundingClientRect();scrollTo(0,j.bottom+scrollY-innerHeight*1.35)})()`); await wait(1000)
    ok(`${name}: morning has its words and five birds`, await p.ev(`(()=>{const m=document.querySelector('.morning'),r=m.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(m);const t=g.getBoundingClientRect(),b=[...document.querySelectorAll('.birds i')].map(e=>e.getBoundingClientRect());return +m.style.opacity===1&&t.top>=0&&t.right<=innerWidth&&b.length===5&&b.every(x=>x.left>=0&&x.right<=innerWidth&&x.top>=0&&(x.top>t.bottom||x.left>t.right))})()`))
    await p.ev(`scrollTo(0,document.querySelector('#journey').getBoundingClientRect().bottom+scrollY-innerHeight*.5)`); await wait(700)
    ok(`${name}: morning leaves with the sky`, await p.ev(`(()=>{const g=document.createRange();g.selectNodeContents(document.querySelector('.morning'));const w=document.querySelector('#work h2').getBoundingClientRect().top;return g.getBoundingClientRect().bottom<=innerHeight*.12&&[...document.querySelectorAll('.birds i')].every(e=>e.getBoundingClientRect().bottom<w)})()`))
    const seen = []; for (let i = 0; i < 6; i++) { await to(p, '.shelf', (i * .128 + .36) * 1.3 / .95 - .45 / .95 + .02); await wait(350); seen.push(await p.ev(`(()=>{const b=document.querySelectorAll('#skills div')[${i}],r=b.getBoundingClientRect();return !b.style.transform&&r.top>=0&&r.bottom<=innerHeight})()`)) }
    ok(`${name}: every book is on screen as it lands`, seen.every(Boolean), seen.join())
    await to(p, '.shelf', 1); await wait(700)
    ok(`${name}: heading and whole stack in one view`, await p.ev(`document.querySelector('.shelf h3').getBoundingClientRect().top>=0&&document.querySelector('#skills').getBoundingClientRect().bottom<=innerHeight`))
  } else await p.ev(`document.querySelector('#skills').scrollIntoView({block:'end'})`)
  ok(`${name}: six books stacked, all readable`, await p.ev(`(()=>{const b=[...document.querySelectorAll('#skills div')],r=b.map(e=>e.getBoundingClientRect());return b.length===6&&b.every(e=>!e.style.transform&&(e.style.opacity===''||+e.style.opacity===1)&&e.scrollWidth<=e.clientWidth)&&r.every((x,i)=>!i||Math.abs(x.bottom-r[i-1].top)<1.5)})()`))
  if (moving) for (const k of [0, 1]) { // straight after a reload, and later
    if (!k) await p.go(URL_, 1200); else { await p.ev(`scrollTo({top:0,behavior:'instant'})`); await wait(400) }
    await p.ev(`document.querySelector('.top nav a[href="#work"]').click()`); let y = 1e4; for (let i = 0; i < 12 && Math.abs(y) > 2; i++) { await wait(500); y = await p.ev(`document.querySelector('#work').getBoundingClientRect().top`) }
    ok(`${name}: Work link lands on Work, ${k ? 'later' : 'right after load'}`, Math.abs(y) <= 2, Math.round(y))
  }
  await p.ev(`document.querySelector('footer h2').scrollIntoView({block:'start'})`); await wait(1700)
  ok(`${name}: footer buttons have room`, await p.ev(`(()=>{const h=document.querySelector('footer h2').getBoundingClientRect(),r=[...document.querySelectorAll('.acts a')].map(e=>e.getBoundingClientRect());return r.length===4&&r.every(x=>x.height>=44&&x.top-h.bottom>=20&&x.right<=innerWidth)&&r.every((x,i)=>r.every((y,j)=>i===j||x.right+10<=y.left||y.right+10<=x.left||x.bottom+10<=y.top||y.bottom+10<=x.top))})()`))
  if (name === 'desktop') ok('in-page links have targets', await p.ev(`[...document.querySelectorAll('a[href^="#"]')].every(a=>document.querySelector(a.getAttribute('href')))`))
  ok(`${name}: no errors`, !p.errors.length && !p.failed.length, [...p.errors, ...p.failed].join(' | '))
  await p.close()
}
const all = Object.entries(SIZES); for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map(check)) // more at once and Chrome drops connections
{ // a visitor who scrolls the moment the page appears: nothing may block for long once it is on screen
  const p = await open({ port: 9439, width: 390, height: 700, dpr: 3, mobile: true, args }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push([e.startTime,e.duration]))).observe({type:'longtask',buffered:true})` })
  await p.go(URL_, 3500)
  const r = await p.ev(`(()=>{const t=performance.getEntriesByName('first-contentful-paint')[0].startTime+150;return [Math.round(Math.max(0,...__long.filter(x=>x[0]>t).map(x=>x[1]))),document.documentElement.classList.contains('moving')]})()`)
  ok('early scroll, processor slowed 4x', r[0] < 120 && r[1], `longest block after the first picture ${r[0]} ms`); await p.close()
}
{ // speed, alone, because it shares the graphics chip; processor slowed 4x, top to bottom
  const p = await open({ port: 9440, width: 1366, height: 680, args }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.go(URL_, 3000)
  const r = await p.ev(`(async()=>{document.documentElement.style.scrollBehavior='auto';const h=document.documentElement.scrollHeight-innerHeight,T=14000,d=[],t0=performance.now();let l=t0;while(performance.now()-t0<T){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();d.push(n-l);l=n;scrollTo(0,h*(n-t0)/T)}d.sort((a,b)=>a-b);return [Math.round(1000*d.length/(l-t0)),Math.round(d[Math.floor(d.length*.95)]),Math.round(d.at(-1))]})()`)
  ok('speed, processor slowed 4x', r[0] >= 55, `${r[0]} fps, 95% of frames within ${r[1]} ms, worst ${r[2]} ms`); await p.close()
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0)
