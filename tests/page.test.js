import { readFileSync } from 'node:fs'

const page = readFileSync('index.html', 'utf8')

test('the page has no phone number and no em dash', () => {
  expect(page).not.toMatch(/\+?60\s?-?1[0-9]/)
  expect(page).not.toContain('\u2014')
})

test('every menu link has a section to land on', () => {
  for (const [, id] of page.matchAll(/href="#([\w-]+)"/g)) expect(page, id).toContain(`id="${id}"`)
})

test('the rack holds 24 apps: 10 for the hospital, 3 for clients, 11 of my own', () => {
  const groups = page.split('<h3 data-mark').slice(1).map(g => g.match(/<article/g).length)
  expect(groups).toEqual([10, 3, 11, 1]) // the last one is the skills list
})

test('every chapter is switched on by live code, not by something behind a comment', () => {
  const code = readFileSync('src/main.js', 'utf8').replace(/(^|\s)\/\/ .*$/gm, '')
  for (const call of ['show(disk,', 'show(held,', 'show(centre,', 'show(built,', 'show(years,', 'fade(contact,']) expect(code, call).toContain(call)
})
