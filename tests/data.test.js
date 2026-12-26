import { existsSync, readFileSync } from 'node:fs'
import { profile } from '../src/data/profile'
import { projects } from '../src/data/projects'
import { drawings } from '../src/drawings'
import { fill } from '../src/render'

test('24 apps total, GODM0D3 excluded', () => {
  expect(projects.publicTrack).toHaveLength(11)
  expect(projects.clientTrack).toHaveLength(3)
  expect(projects.enterpriseTrack).toHaveLength(10)
  const total =
    projects.publicTrack.length + projects.clientTrack.length + projects.enterpriseTrack.length
  expect(total).toBe(24)
  expect(JSON.stringify(projects).toLowerCase()).not.toContain('godm')
})

test('profile has 4 hero stats and no phone', () => {
  expect(profile.stats).toHaveLength(4)
  expect(JSON.stringify(profile)).not.toMatch(/\+?60\s?-?1[0-9]/)
})

test('the page states the real number of apps', () => {
  const total = Object.values(projects).flat().length
  const html = readFileSync('index.html', 'utf8')
  expect(html).toContain(`<dt>apps in production</dt><dd>${total}</dd>`)
  expect(html.match(/\d+ apps in production/g)).toEqual([`${total} apps in production`, `${total} apps in production`])
})

test('every app is on the built page with a picture or a drawing', () => {
  const page = fill(readFileSync('index.html', 'utf8'))
  expect(page).not.toMatch(/<!--(work|career|skills|stops|floors)-->|undefined|—/)
  expect(page.match(/class="row"/g)).toHaveLength(Object.values(projects).flat().length)
  for (const [, src] of page.matchAll(/ (?:src|poster|data-src)="(\/(?:media|room)[^"]+)"/g)) expect(existsSync(`public${src}`), src).toBe(true)
  for (const [, name] of page.matchAll(/data-app="([^"]+)"/g)) expect(drawings[name], name).toBeTruthy()
})
