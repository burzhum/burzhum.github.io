// Confidentiality gate. The term list is NOT in this public repo: it comes from
// the GATE_TERMS secret (CI) or the gitignored .gate-terms file (local), see
// scripts/gate-terms.mjs. Failure messages name files only, never the term.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { loadGateTerms } from '../scripts/gate-terms.mjs'

const terms = loadGateTerms()
const BINARY = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf|zip)$/i

test('no tracked text file contains a confidential term', () => {
  const files = execSync('git ls-files', { encoding: 'utf8' })
    .split('\n').filter((f) => f && !BINARY.test(f))
  const hits = []
  for (const f of files) {
    let text
    try { text = readFileSync(f, 'utf8').toLowerCase() } catch { continue }
    if (terms.all.some((t) => text.includes(t))) hits.push(f)
  }
  expect(hits).toEqual([])
})

test('the page itself contains no term from the stricter list', () => {
  const page = ['index.html', 'src/main.js', 'src/style.css'].map((f) => readFileSync(f, 'utf8')).join().toLowerCase()
  expect(terms.data.filter((t) => page.includes(t)).length, 'the page contains a confidential term').toBe(0)
})

test('no commit message contains a confidential term', () => {
  const log = execSync('git log --format=%B', { encoding: 'utf8' }).toLowerCase()
  const n = terms.all.filter((t) => log.includes(t)).length
  expect(n, 'a commit message contains a confidential term').toBe(0)
})
