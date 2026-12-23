import qrcode from 'qrcode-generator';
import { portfolio as P, contactRows } from '../config/portfolio.js';
import { h } from './dom.js';

export const portfolioUrl = () => new URL('./portfolio.html', location.href.split(/[?#]/)[0]).href;

export function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return h('div', { class: 'code', role: 'img', 'aria-label': 'QR code that opens the portfolio', html: q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replaceAll('black', '#15160c').replaceAll('white', '#e6dfcb') });
}

const ext = (href, ...kids) => h('a', { href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener' }, ...kids);

/** The real portfolio, as plain accessible HTML. */
export function portfolioView({ withQr = true, heading = 'h1' } = {}) {
  return h('article', { class: 'pf' },
    h('header', null, h(heading, heading === 'h1' ? null : { style: { margin: '0 0 6px' } }, P.name), h('p', { class: 't' }, P.title), h('p', null, P.tagline), P.available && h('p', { class: 'muted' }, P.available)),
    withQr && h('div', { class: 'qr' }, qr(portfolioUrl()), h('p', null, 'Scan this with your real phone. The portfolio opens there, without the ghost.', h('br'), ext(portfolioUrl(), 'Or open it in this browser'))),
    h('h2', null, 'Work'),
    P.projects.map((p) => h('section', { class: 'p' }, h('h3', null, p.name, h('span', null, p.year)), h('p', null, p.blurb), h('ul', null, p.points.map((x) => h('li', null, x))), h('p', { class: 'stack2' }, p.stack.join(', ')), p.url && ext(p.url, 'See the code'))),
    h('h2', null, 'Skills'), h('div', { class: 'list' }, P.skills.map((s) => h('div', null, h('b', null, s.name), h('span', null, s.note)))),
    h('h2', null, 'Contact'), h('div', { class: 'contact' }, contactRows().map((c) => ext(c.href, h('span', null, c.label), c.text))),
  );
}
