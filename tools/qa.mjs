// Full check of the built page in real Chrome on this machine's graphics. node tools/qa.mjs [url]
import { writeFileSync, mkdirSync } from 'node:fs'
import { open, wait } from './cdp.mjs'
const ONLY = process.env.ONLY || '', URL_ = process.argv[2] || 'http://127.0.0.1:4927/', GPU = ['--enable-gpu', '--use-angle=d3d11'], OUT = 'bake/out/qa'; mkdirSync(OUT, { recursive: true })
let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'PASS' : 'FAIL', name, info) }
const KEYS = ['about', 'kestrel', 'ops', 'kodira', 'kilatos', 'zienz', 'aries', 'village', 'grotto'], state = p => p.ev('window.__room?.state()')
const key = async (p, k, code, ms = 60) => { const o = { key: k, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9, ' ': 32 }[k] }; await p.send('Input.dispatchKeyEvent', { type: 'keyDown', ...o, text: { Enter: '\r', ' ': ' ' }[k] }); await wait(ms); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...o }) }
const spot = (p, sel) => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return {x,y,hit:!!t&&(t===e||e.contains(t)),in:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1}})()`)
const settle = async p => { for (let i = 0; i < 50; i++) { await wait(150); const s = await state(p); if (!s || s.idle) return } }
const lum = c => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]) }

for (const [name, o] of Object.entries({ desktop: { width: 1366, height: 680 }, wide: { width: 1920, height: 950 }, ultrawide: { width: 2560, height: 1000 }, tablet: { width: 820, height: 1100, mobile: true }, phone: { width: 390, height: 664, dpr: 2, mobile: true }, small: { width: 360, height: 560, dpr: 2, mobile: true } })) {
  if (ONLY && !ONLY.split(',').includes(name)) continue
  for (const reduced of name === 'desktop' || name === 'phone' ? [false, true] : [false]) {
    const t = `${name}${reduced ? ' reduced-motion' : ''}`, p = await open({ port: 9420, args: GPU, ...o })
    if (reduced) await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await p.go(URL_, 1500); for (let i = 0; i < 40 && !(await state(p)); i++) await wait(250); await settle(p); writeFileSync(`${OUT}/${t}-day.png`, await p.shot())
    ok(`${t}: 3D running`, !!(await state(p))); const phone = (await state(p)).phone
    for (const k of KEYS) {
      const door = phone ? `[data-go=${k}]` : `[data-win=${k}] .title`; if (phone) await p.ev(`document.querySelector('${door}').scrollIntoView({inline:'center',block:'nearest',behavior:'instant'})`); const b = await spot(p, door)
      if ((await state(p)).focused !== k) { await p.click(b.x, b.y); await wait(100); await settle(p) }
      const s = await state(p), links = await p.ev(`[...document.querySelectorAll('[data-win=${k}] :is(a,button:not(.title))')].filter(e=>e.getClientRects().length).length`), miss = []
      for (let i = 0; i < links; i++) { const r = await p.ev(`(()=>{const e=[...document.querySelectorAll('[data-win=${k}] :is(a,button:not(.title))')].filter(e=>e.getClientRects().length)[${i}],r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return q&&e.contains(q)?'':e.textContent.trim()||e.ariaLabel})()`); if (r) miss.push(r) }
      const w = await p.ev(`(()=>{const r=document.querySelector('[data-win=${k}]').getBoundingClientRect(),h=document.querySelector('.top nav').getBoundingClientRect(),d=document.querySelector('[data-go=${k}]').getBoundingClientRect(),row=[...document.querySelectorAll('.mini .title')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return {l:r.left,r:innerWidth-r.right,top:r.top-h.bottom,dock:${phone}?d.top-r.bottom:innerHeight-r.bottom,row:row.length,under:Math.min(99,...row.map(b=>r.top-b.bottom)),gap:Math.min(99,...row.slice(1).map((b,i)=>b.left-row[i].right)),px:Math.min(99,...row.map(b=>b.height/1.2))}})()`)
      ok(`${t}: ${k} opens, fits, all ${links} controls reachable`, b.hit && s.focused === k && !miss.length && w.l >= -2 && w.r >= -2 && w.top >= -4 && w.dock >= -4 && w.row === (phone ? 0 : 6) && w.under >= 0 && w.gap >= 2, JSON.stringify({ hit: b.hit, focused: s.focused, miss, w }))
    }
    ok(`${t}: text layer never scrolled off its glass`, await p.ev(`['#desk','#stage'].every(s=>{const e=document.querySelector(s);e.scrollLeft=e.scrollTop=50;return !e.scrollLeft&&!e.scrollTop})`))
    if (!phone) { await key(p, 'Escape', 'Escape'); await settle(p); ok(`${t}: Esc returns to the desk`, (await state(p)).focused === null) }
    const sh = await spot(p, '#shift'); await p.click(sh.x, sh.y); await settle(p); writeFileSync(`${OUT}/${t}-night.png`, await p.shot())
    await p.ev(`window.__room.focus('ops')`); await settle(p); writeFileSync(`${OUT}/${t}-outage.png`, await p.shot()); const h = await spot(p, '#hold')
    const st = () => p.ev(`document.querySelector('[data-win=ops]').dataset.state`), finger = (type, y = h.y) => p.send('Input.dispatchTouchEvent', { type, touchPoints: /End|Cancel/.test(type) ? [] : [{ x: h.x, y }] }), mouse = type => phone ? finger(type === 'mousePressed' ? 'touchStart' : 'touchEnd') : p.send('Input.dispatchMouseEvent', { type, x: h.x, y: h.y, button: 'left', clickCount: 1 })
    await mouse('mousePressed'); await wait(1000); await mouse('mouseReleased'); await wait(1200); const back = await p.ev(`document.querySelector('#hold').style.getPropertyValue('--p')`)
    ok(`${t}: letting go early rewinds`, (await st()) === 'outage' && +back === 0, back)
    await mouse('mousePressed'); await wait(2900); await mouse('mouseReleased'); await settle(p); ok(`${t}: holding restores`, (await st()) === 'restored' && (await p.ev(`document.querySelector('#ops-num').textContent+document.querySelectorAll('#ops-log li').length`)) === '11.5 h5'); writeFileSync(`${OUT}/${t}-restored.png`, await p.shot())
    if (phone) { // neighbours may only peek in: text layer of the open window stays uncovered
      ok(`${t}: neighbours do not cover the open window`, await p.ev(`(()=>{const f=document.querySelector('.win.is-focus').getBoundingClientRect();return [...document.querySelectorAll('.win:not(.is-focus)')].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.right<=f.left+1||r.left>=f.right-1})})()`))
    }
    if (phone) { // a real phone can take a long press away for its own menu; the hold must still finish
      await p.ev(`document.querySelector('#replay').click()`); await settle(p); await p.ev(`addEventListener('touchstart',e=>setTimeout(()=>{window.__blocked=e.defaultPrevented}),{capture:true,once:true})`)
      await finger('touchStart'); await wait(500); await finger('touchCancel'); await wait(2600); ok(`${t}: hold survives the phone taking the touch`, (await st()) === 'restored' && await p.ev('window.__blocked'))
      const y = o.height * .45; await finger('touchStart', y); for (let i = 1; i < 12; i++) { await finger('touchMove', y - i * 22); await wait(16) } await finger('touchEnd'); await wait(700)
      ok(`${t}: a finger can still scroll the page from the desk`, await p.ev('scrollY') > 60); await p.ev(`scrollTo({top:0,behavior:'instant'})`); await settle(p)
    }
    await p.click(sh.x, sh.y); await settle(p); ok(`${t}: day again, calm again`, (await st()) === 'calm')
    ok(`${t}: no sideways scroll`, (await p.ev('document.documentElement.scrollWidth-innerWidth')) <= 0)
    if (phone) { await p.ev(`window.__room.focus('kestrel')`); await settle(p); const pt = (type, x) => p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 300 }] }); await pt('touchStart', o.width * .8); for (let i = 1; i < 8; i++) { await pt('touchMove', o.width * (.8 - i * .07)); await wait(16) } await pt('touchEnd'); await settle(p); ok(`${t}: swipe goes to next window`, (await state(p)).focused === 'ops', (await state(p)).focused) }
    const f0 = (await state(p)).frames; await wait(1200); ok(`${t}: draws nothing while still`, (await state(p)).frames === f0)
    await p.ev(`(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=400){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,120))}})()`); await wait(700)
    ok(`${t}: every picture loaded`, !(await p.ev(`[...document.images].filter(i=>!i.classList.contains('night')&&!i.naturalWidth).map(i=>i.src).join()`)))
    { const m = await p.ev(`(async()=>{const o=[];for(const [i,li] of [...document.querySelectorAll('.stages li')].entries()){const r=li.getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height/2-innerHeight*(innerWidth>860?.555:.745),behavior:'instant'});await new Promise(r=>setTimeout(r,250));const b=document.querySelector('.map').getBoundingClientRect(),h=li.querySelector('h3').getBoundingClientRect();o.push(li.classList.contains('now')&&b.top>=0&&b.bottom<=innerHeight&&(h.top>=b.bottom||h.left>=b.right))}return o.join()+' '+[...document.querySelectorAll('.map .state')].map(t=>t.textContent).join()})()`)
      ok(`${t}: the outage map follows the step being read, in view and clear of the words`, m === 'true,true,true,true,true,true working,working,working,working,working,removed', m) }
    { const W = ms => new Promise(r => setTimeout(r, ms)), c = await p.ev(`(async()=>{const W=${W};const v=document.querySelector('.phone video'),b=v.pill,o=[],j=document.querySelector('.job.pinned');j?scrollTo({top:j.getBoundingClientRect().top+scrollY+2,behavior:'instant'}):v.scrollIntoView({block:'center',behavior:'instant'});await W(1500);o.push(v.paused,b.hidden);(v.paused?b:v).click();await W(700);o.push(v.paused,b.hidden);(v.paused?b:v).click();await W(500);o.push(v.paused,b.hidden,[...document.querySelectorAll('video')].some(x=>x.controls));return o.join()})()`)
      ok(`${t}: clips have no player controls, tap pauses and plays`, c === (reduced ? 'true,false,false,true,true,false,false' : 'false,true,true,false,false,true,false'), c) }
    ok(`${t}: the job ${phone || reduced ? 'is a plain stack' : 'crosses the desk, nothing covers the words or leaves the window'}`, await p.ev(`(async()=>{const j=document.querySelector('.job');if(!j.classList.contains('pinned'))return ${phone || reduced};if(${phone || reduced})return false;
      for(let n=0;n<4;n++){scrollTo({top:j.getBoundingClientRect().top+scrollY+Math.min(.999,n/3+.02)*(j.offsetHeight-innerHeight),behavior:'instant'});await new Promise(r=>setTimeout(r,500));const s=[...j.querySelectorAll('.step')],w=s[n].querySelector('.words').getBoundingClientRect(),q=[...j.querySelectorAll('.prop')].slice(0,n+1).map(e=>e.getBoundingClientRect());
      if(s.filter(e=>e.classList.contains('now')).length!==1||!s[n].classList.contains('now')||w.top<60||w.bottom>innerHeight||q.some(r=>r.left<w.right+8||r.right>innerWidth||r.top<0||r.bottom>innerHeight))return JSON.stringify({n,w,q})}return true})()`) === true)
    if (!reduced) ok(`${t}: case videos play`, await p.ev(`(async()=>{const v=document.querySelector('.wide video');v.scrollIntoView({block:'center',behavior:'instant'});const j=document.querySelector('.job.pinned');if(j)scrollTo({top:j.getBoundingClientRect().top+scrollY+.35*(j.offsetHeight-innerHeight),behavior:'instant'});await new Promise(r=>setTimeout(r,1500));return v.currentTime>.2&&!v.paused&&(!j||document.querySelector('.phone video').paused)})()`))
    ok(`${t}: no errors`, !p.errors.length && !p.failed.length, [...p.errors, ...p.failed].join(' | ').slice(0, 400)); await p.close()
  }
}

if (!ONLY) { // keyboard only, text contrast on the glass, copy rules
  const p = await open({ port: 9421, width: 1366, height: 680, args: GPU }); await p.go(URL_, 3500); await settle(p)
  const at = () => p.ev(`(document.activeElement.closest('.win')||{dataset:{}}).dataset.win+' '+document.activeElement.className`)
  await p.ev(`document.querySelector('[data-win=kodira] .title').focus()`); await key(p, 'Tab', 'Tab'); await key(p, 'Enter', 'Enter'); await settle(p); ok('keyboard: Tab + Enter opens the next small screen, focus stays with it', (await state(p)).focused === 'kilatos' && (await at()) === 'kilatos title', await at())
  await p.ev(`document.querySelector('[data-win=kestrel] .title').focus()`); await key(p, 'Enter', 'Enter'); await settle(p); ok('keyboard: Kestrel opens from its place in the row', (await state(p)).focused === 'kestrel')
  await p.ev(`document.querySelector('[data-win=ops] .title').focus()`); await key(p, 'Enter', 'Enter'); await settle(p); ok('keyboard: Enter opens Operations', (await state(p)).focused === 'ops')
  await p.ev(`document.querySelector('#replay').focus()`); await key(p, 'Enter', 'Enter'); await settle(p); ok('keyboard: focus lands on the hold button', await p.ev(`document.activeElement.id==='hold'`))
  await key(p, ' ', 'Space', 2900); await settle(p); ok('keyboard: holding Space restores', (await p.ev(`document.querySelector('[data-win=ops]').dataset.state+document.activeElement.id`)) === 'restoredreplay')
  await key(p, 'Escape', 'Escape'); await settle(p); ok('keyboard: Esc keeps focus on that window', (await at()) === 'ops title', await at())
  for (const night of [false, true]) {
    await p.ev(`(document.documentElement.dataset.theme==='night')===${night}||document.querySelector('#shift').click()`); await settle(p); await p.ev(`document.querySelectorAll('.pad,.bar,#pocket').forEach(e=>e.style.visibility='hidden')`); await wait(200)
    const worst = {}
    for (const w of ['about', 'ops']) { const r = await p.ev(`(()=>{const r=document.querySelector('[data-win=${w}]').getBoundingClientRect();return {x:r.left+16,y:r.top+50,width:r.width-32,height:r.height-100}})()`), b = (await p.shot({ clip: { ...r, scale: 1 } })).toString('base64')
      const px = await p.ev(`(async()=>{const i=new Image();i.src='data:image/png;base64,${b}';await i.decode();const c=new OffscreenCanvas(i.width,i.height).getContext('2d');c.drawImage(i,0,0);const d=c.getImageData(0,0,i.width,i.height).data,o=[];for(let k=0;k<d.length;k+=388)o.push([d[k],d[k+1],d[k+2]]);return o})()`); worst[w] = Math.min(...px.map(c => (lum([236, 225, 210]) + .05) / (lum(c) + .05))) }
    ok(`contrast of small text on glass, ${night ? 'night' : 'day'} (needs 4.5)`, Math.min(...Object.values(worst)) >= 4.5, JSON.stringify(worst)); await p.ev(`document.querySelectorAll('.pad,.bar,#pocket').forEach(e=>e.style.visibility='')`)
  }
  ok('all 21 apps described, 4 jobs, 6 skill groups, photo, two CV buttons', await p.ev(`(()=>{const n=s=>document.querySelectorAll(s).length;return n('#index li')===21&&[...document.querySelectorAll('.tile')].every(b=>{b.focus();b.click();const d=document.querySelector('#sheet'),ok=d.open&&d.querySelectorAll('.body p').length>1&&d.innerText.length>120&&!/undefined/.test(d.innerHTML);d.close();return ok&&document.activeElement===b&&!/undefined/.test(b.innerHTML)})&&!/undefined/.test(document.body.innerText)&&n('#career>li')===4&&n('#skills>div')===6&&n('.photo')===1&&n('a[href*="CV%20request"]')===2})()`))
  await p.ev(`document.querySelectorAll('.tile')[9].focus()`); await key(p, 'Enter', 'Enter'); await wait(500); const up = await p.ev(`document.querySelector('#sheet').open`); await key(p, 'Escape', 'Escape'); await wait(200)
  ok('keyboard: Enter opens an app, Esc closes it and returns to its tile', up && await p.ev(`!document.querySelector('#sheet').open&&document.activeElement===document.querySelectorAll('.tile')[9]`))
  ok('no em or en dashes in the text', !/[—–]/.test(await p.ev('document.body.innerText')))
  const links = await p.ev(`(()=>{const l=[...document.links].map(a=>a.href);for(const b of document.querySelectorAll('.tile')){b.click();l.push(...[...document.querySelectorAll('#sheet a')].map(a=>a.href));document.querySelector('#sheet').close()}return [...new Set(l)]})()`), dead = []
  for (const l of links.filter(l => l.startsWith('http') && !l.startsWith(URL_))) { try { const r = await fetch(l, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) }); if (r.status >= 400 && !(l.includes('linkedin') && r.status === 999)) dead.push(`${r.status} ${l}`) } catch (e) { dead.push(`${e.message} ${l}`) } }
  ok(`all ${links.length} links answer`, !dead.length, dead.join(', ')); ok('in-page links have targets', await p.ev(`[...document.querySelectorAll('a[href^="#"]')].every(a=>document.querySelector(a.getAttribute('href')))`)); await p.close()
}
if (!ONLY) for (const [t, url, args] of [['no 3D graphics', URL_, ['--disable-gpu', '--disable-3d-apis']], ['plain view', `${URL_}?flat`, GPU]]) {
  const p = await open({ port: 9422, width: 1366, height: 680, args }); await p.go(url, 3500); writeFileSync(`${OUT}/${t}.png`, await p.shot())
  ok(`${t}: full page without 3D`, await p.ev(`!document.documentElement.classList.contains('spatial')&&[...document.querySelectorAll('.win a')].every(a=>a.getClientRects().length)`)); ok(`${t}: nothing broken`, !p.errors.filter(e => !/WebGL/.test(e)).length, p.errors.join(' | ').slice(0, 200)); await p.close()
}
// speed: brand-new browser each time, counting only frames while something moves
for (const [w, h] of [[1366, 680], [1920, 950]]) { const runs = []; for (let r = 0; r < 3; r++) {
  const p = await open({ port: 9423, width: w, height: h, args: GPU }); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__t=[];(function f(n){__t.push([n,!!window.__room&&!__room.state().idle]);requestAnimationFrame(f)})(0)` })
  await p.go(URL_, 300); for (let i = 0; i < 60 && !(await state(p)); i++) await wait(100); const t0 = await p.ev('performance.now()'); await wait(2600)
  const gaps = from => p.ev(`(()=>{const t=__t.filter(x=>x[0]>${from}),g=t.slice(1).map((x,i)=>x[1]&&t[i][1]?x[0]-t[i][0]:0).filter(Boolean);return {fps:Math.round(1000*g.length/g.reduce((a,b)=>a+b,0)),worst:Math.round(Math.max(...g)),late:g.filter(x=>x>25).length,n:g.length}})()`), intro = await gaps(t0)
  const t1 = await p.ev('performance.now()'); for (let i = 0; i < 120; i++) { await p.move(w / 2 + Math.sin(i / 14) * w * .45, h / 2 + Math.cos(i / 9) * h * .4); await wait(14) } const move = await gaps(t1)
  const t2 = await p.ev('performance.now()'); for (const k of ['ops', 'zienz', 'about']) { await p.ev(`document.querySelector('[data-go=${k}]').click()`); await wait(900) } await p.ev(`document.querySelector('#shift').click()`); await wait(1200); const fly = await gaps(t2), s = await state(p)
  runs.push({ ready_ms: Math.round(t0), intro, move, fly, tier: s.tier }); console.log('run ', JSON.stringify(runs.at(-1))); await p.close()
  }
  const mid = k => runs.map(r => r[k].fps).sort((a, b) => a - b)[1]
  ok(`speed ${w}x${h}, middle of 3 cold starts (needs 57)`, Math.min(mid('intro'), mid('move'), mid('fly')) >= 57 && runs.every(r => r.tier === 0), `opening ${mid('intro')}, looking around ${mid('move')}, opening windows ${mid('fly')} fps`)
}
console.log(bad ? `\n${bad} FAILED` : '\nALL PASS'); process.exit(bad ? 1 : 0)
