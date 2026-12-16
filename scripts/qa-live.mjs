// Full browser check: node scripts/qa-live.mjs [url]. Run after every deploy (or against `npm run preview`).
// Covers desktop + phone width, both themes, motion on + reduced, every card and every link.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projects } from '../src/data/projects.js'

const url = process.argv[2] || 'https://burzhum.github.io/'
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const expected = Object.values(projects).flat().length
const wait = ms => new Promise(r => setTimeout(r, ms))
let failed = 0
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${ok ? '' : detail}`) }

async function browser(reduced, port) {
  const dir = mkdtempSync(join(tmpdir(), 'qa-'))
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run',
    ...(reduced ? ['--force-prefers-reduced-motion'] : []), 'about:blank'], { stdio: 'ignore' })
  try {
    let page
    for (let i = 0; i < 30 && !page; i++) {
      await wait(500)
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch { /* starting */ }
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise(r => { ws.onopen = r })
    let n = 0, errors = 0
    const pending = {}
    ws.onmessage = e => {
      const m = JSON.parse(e.data)
      if (m.id) pending[m.id](m.result)
      else if (m.method === 'Runtime.exceptionThrown') errors++
    }
    const send = (method, params = {}) => new Promise(r => { pending[++n] = r; ws.send(JSON.stringify({ id: n, method, params })) })
    const run = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
    await send('Page.enable'); await send('Runtime.enable')
    for (const [size, width, height] of [['desktop', 1366, 900], ['phone', 390, 844]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: size === 'phone' })
      for (const theme of ['night', 'day']) {
        await send('Page.navigate', { url }); await send('Page.bringToFront'); await wait(1500)
        await run(`localStorage.setItem('shift','${theme}')`)
        await send('Page.reload'); await wait(reduced ? 4000 : 8000)
        const r = await run(`(async () => {
          const cards = [...document.querySelectorAll('[data-testid=project-card]')]
          // before any card has animated in: the state that grows a stray scrollbar
          const nested = [...document.querySelectorAll('main')].filter(m => /auto|scroll/.test(getComputedStyle(m).overflowY) && m.scrollHeight > m.clientHeight).length
          const hidden = []
          for (const c of cards) {
            c.scrollIntoView({ block: 'center', behavior: 'instant' })
            for (let t = 0; t < 30 && +getComputedStyle(c).opacity < 0.99; t++) await new Promise(r => setTimeout(r, 100))
            if (+getComputedStyle(c).opacity < 0.99) hidden.push(c.querySelector('h4').textContent)
          }
          return { cards: cards.length, nested, hidden, theme: document.documentElement.dataset.theme,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
        })()`)
        check(`${size} ${theme} ${reduced ? 'reduced-motion' : 'motion'}`,
          r.cards === expected && !r.nested && !r.hidden.length && r.theme === theme && r.overflow <= 0, JSON.stringify(r))
      }
    }
    check(`no page errors (${reduced ? 'reduced-motion' : 'motion'})`, errors === 0, `${errors} errors`)
    await send('Browser.close')
  } finally {
    proc.kill(); await wait(1000)
    try { rmSync(dir, { recursive: true, force: true }) } catch { /* Chrome still releasing files */ }
  }
}

for (const { href } of Object.values(projects).flat().flatMap(p => p.links || [])) {
  const u = new URL(href)
  const ok = u.protocol === 'telnet:'
    ? await new Promise(r => { const c = net.connect(u.port, u.hostname); c.on('data', () => { c.destroy(); r(true) }); c.on('error', () => r(false)); setTimeout(() => { c.destroy(); r(false) }, 10000) })
    : await fetch(href, { signal: AbortSignal.timeout(20000) }).then(x => x.ok, () => false)
  check(`link ${href}`, ok)
}
await browser(false, 9381)
await browser(true, 9382)
console.log(failed ? `${failed} FAILED` : 'ALL PASS')
process.exit(failed ? 1 : 0)
