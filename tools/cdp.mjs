// Tiny Chrome driver over the DevTools protocol; no dependencies. Shared by the filming and QA scripts.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export const wait = ms => new Promise(r => setTimeout(r, ms))
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

export async function open({ port, width, height, dpr = 1, mobile = false, args = [], scheme = 'light' }) {
  const dir = mkdtempSync(join(tmpdir(), 'cdp-'))
  const proc = spawn(CHROME, ['--headless=new', '--do-not-de-elevate', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', ...args, 'about:blank'], { stdio: 'ignore' })
  // Without --do-not-de-elevate, an elevated shell makes Chrome relaunch itself, so proc.kill() misses the real browser.
  process.setMaxListeners(0); process.on('exit', () => proc.kill())
  let page
  for (let i = 0; i < 60 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch { /* starting */ } }
  if (!page) { proc.kill(); throw new Error('Chrome did not start') }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
  let n = 0; const pending = {}, errors = [], failed = []
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) { m.error ? pending[m.id][1](new Error(m.error.message)) : pending[m.id][0](m.result) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`)
    else if (m.method === 'Network.loadingFailed' && !m.params.canceled) failed.push(m.params.errorText)
  }
  const send = (method, params = {}) => new Promise((res, rej) => { pending[++n] = [res, rej]; ws.send(JSON.stringify({ id: n, method, params })) })
  const ev = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value }
  for (const d of ['Page', 'Runtime', 'Log', 'Network']) await send(`${d}.enable`)
  const size = (w, h, d = dpr, mob = mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile: mob })
  await size(width, height); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] })
  return {
    send, ev, errors, failed, size,
    go: async (url, ms = 800) => { await send('Page.navigate', { url }); await send('Page.bringToFront'); await wait(ms) },
    shot: async (o = {}) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...o })).data, 'base64'),
    click: async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }) },
    move: (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
    close: async () => { try { await send('Browser.close') } catch { /* gone */ } await wait(600); proc.kill(); try { rmSync(dir, { recursive: true, force: true }) } catch { /* still releasing */ } },
  }
}
