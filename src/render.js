// Builds the work, career and skills lists from src/data at build time, so the page arrives finished and needs no script to show them.
import { projects } from './data/projects.js'
import { experience } from './data/experience.js'
import { skills } from './data/skills.js'

const t = s => s.replace(/\s*—\s*/g, ', ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const SHOTS = { Kestrel: 'kestrel-desk', KilatOS: 'site-kilatos', 'E46 BCOM': 'site-bcom', 'Kancil Kira': 'site-kancil', 'hiddengrotto.org': 'site-grotto', 'Village Community Platform': 'site-kampungku', 'Aries Engineering': 'site-aries', 'Zienz Tech': 'site-zienz', 'Kodira Works': 'site-kodira' }
const TEASE = {
  Kestrel: 'Every asset, maintenance round and loan in one place, with jobs signed off on a phone.',
  KilatOS: 'Booking, dispatch and field work for a mobile car wash, in three connected apps.',
  'E46 BCOM': 'A car club’s home as one 3D night drive, with the member platform behind it.',
  'Kancil Kira': 'Maths practice for Years 1 to 6, where every right answer hops Sang Kancil across a crocodile.',
  'hiddengrotto.org': 'The home page of the online game I played in 1998, now back online.',
  'Quran Reading Tracker': 'Progress rings, recitations reviewed online, and a video certificate at the end.',
  'Village Community Platform': 'Announcements, complaints, hall bookings and local jobs in one place.',
  Kapsyen: 'One product in, ready-to-post captions out for three platforms.',
  'AI Office': 'A live pixel office where each AI agent walks to its own desk.',
  GrottoMud: 'The 1998 game itself: about 25 old bugs fixed, moved to 64-bit, players back in.',
  'Grotto Client': 'One-click installers so friends can play without fiddling with old tools.',
  'Aries Engineering': 'An industrial-automation site with a robot arm that follows your cursor.',
  'Zienz Tech': 'A 3D home page, and a page for each of 36 products.',
  'Kodira Works': 'A public site you scroll through in 3D, with a private business portal behind it.',
}
const title = p => p.name.split(' — ')[0]
const link = (l, body = t(l.label)) => `<a href="${t(l.href)}" target="_blank" rel="noopener">${body}</a>`
const story = p => (p.desc ? `<p>${t(p.desc)}</p>` : `<dl><div><dt>Problem</dt><dd>${t(p.problem)}</dd></div><div><dt>What I built</dt><dd>${t(p.solution)}</dd></div></dl>`) + `<p class="fine">Built with ${t(p.stack.join(', '))}</p>`

const shots = [...projects.publicTrack.filter(p => title(p) !== 'Kestrel'), ...projects.clientTrack, projects.publicTrack.find(p => title(p) === 'Kestrel')].filter(p => SHOTS[title(p)]) // Kestrel last: the flagship closes the drive
const stop = (p, i) => `<li><img data-src="/media/${SHOTS[title(p)]}.webp" src="/media/${SHOTS[title(p)]}.webp" alt="" width="960" height="600" loading="lazy" decoding="async"><small>${i + 1} of ${shots.length}</small><h3>${t(title(p))}</h3><p>${t(TEASE[title(p)])}</p><p>${projects.clientTrack.includes(p) ? '<span>Client site</span>' : ''}${link(p.links[0])}</p></li>`
const row = p => {
  const name = title(p), shot = SHOTS[name]
  return `<li><details class="row"${shot ? '' : ` data-app="${t(name)}"`}><summary><h4>${t(name)}</h4><span>${t(p.impact || TEASE[name])}</span></summary><div class="open"><div class="draw-in">${shot ? `<img src="/media/${shot}.webp" alt="" width="960" height="600" loading="lazy" decoding="async">` : ''}</div><div>${story(p)}${p.links ? `<p>${link(p.links[0])}</p>` : p.private ? '<p class="fine">Private. Demo on request.</p>' : ''}</div></div></details></li>`
}
const group = (head, note, list) => `<section><h3>${head}</h3><p class="note">${note}</p><ul class="rows">${list.map(row).join('')}</ul></section>`

export const parts = {
  stops: () => shots.map(stop).join(''),
  floors: () => projects.enterpriseTrack.map(p => `<li>${t(p.name)}</li>`).join(''),
  work: () => group('My own', 'Products and side projects.', projects.publicTrack)
    + group('For clients', 'Live on their own domains.', projects.clientTrack)
    + group('For a government hospital', 'On a private network, so you get drawings instead of screenshots.', projects.enterpriseTrack),
  career: () => experience.map(j => `<li><time>${j.years.replace(' — ', ' to ')}</time><div><h4>${t(j.title)}</h4><p>${t(j.company)}</p><ul>${j.points.map(x => `<li>${t(x)}</li>`).join('')}</ul></div></li>`).join(''),
  skills: () => skills.map(s => `<div><dt>${t(s.group[0] + s.group.slice(1).toLowerCase().replace('ai-', 'AI-').replace('+', 'and'))}</dt><dd>${t(s.items.join(', '))}</dd></div>`).join(''),
}
export const fill = html => html.replace(/<!--(work|career|skills|stops|floors)-->/g, (_, k) => parts[k]())
