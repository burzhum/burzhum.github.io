import { readFileSync } from 'node:fs'

const page = readFileSync('index.html', 'utf8')

test('the page has no phone number and no em dash', () => {
  expect(page).not.toMatch(/\+?60\s?-?1[0-9]/)
  expect(page).not.toContain('\u2014')
})

test('every menu link has a section to land on', () => {
  for (const [, id] of page.matchAll(/href="#([\w-]+)"/g)) expect(page, id).toContain(`id="${id}"`)
})
