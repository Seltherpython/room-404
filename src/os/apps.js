// HTML builders for every HAZIQ.OS 98 application window. Everything is
// rendered from the single `portfolio` object (src/portfolio.js).
import { ICONS } from './icons.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function icon(name, cls = '') {
  return `<span class="ico ${cls}" data-icon="${name}">${ICONS[name] ?? ICONS.doc}</span>`;
}

function projectArt(project, cls = '') {
  const c = esc(project.color);
  const a = esc(project.accent);
  const pat = project.pattern || 'grid';
  let inner = '';
  if (pat === 'orb') {
    inner = `<circle cx="200" cy="110" r="88" fill="none" stroke="${c}" stroke-width="1.5" opacity=".55"/>
      <circle cx="200" cy="110" r="60" fill="none" stroke="${c}" stroke-width="1.5" opacity=".8"/>
      <circle cx="200" cy="110" r="34" fill="${c}" opacity=".92"/>
      <circle cx="236" cy="76" r="9" fill="${a}" stroke="${c}" stroke-width="2"/>
      <path d="M0 168c60-34 120 18 190-14s150-26 210 22v44H0z" fill="${c}" opacity=".22"/>`;
  } else if (pat === 'type') {
    inner = `<text x="200" y="158" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="128" fill="${c}">Aa</text>
      <path d="M0 60c50-40 80 50 130 8s80 30 140-8 90 26 130-4" fill="none" stroke="${c}" stroke-width="2" opacity=".6"/>
      <circle cx="316" cy="52" r="18" fill="none" stroke="${c}" stroke-width="2" opacity=".5"/>`;
  } else if (pat === 'scan') {
    inner = `<g opacity=".85">${Array.from({ length: 9 }, (_, i) => `<rect x="0" y="${22 + i * 22}" width="400" height="7" fill="${c}" opacity="${0.09 + (i % 3) * 0.07}"/>`).join('')}</g>
      <path d="M200 36c-24 0-38 16-38 38 0 34-16 46-28 60h132c-12-14-28-26-28-60 0-22-14-38-38-38z" fill="${c}" opacity=".8"/>
      <rect x="164" y="148" width="72" height="12" rx="4" fill="${c}"/>
      <rect x="94" y="80" width="212" height="2" fill="${c}" opacity=".6"/>`;
  } else {
    inner = `<g stroke="${c}" stroke-width="1.2" opacity=".5">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 56} 0v220"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<path d="M0 ${i * 50} L400 ${i * 50 - 30}"/>`).join('')}</g>
      <rect x="120" y="54" width="160" height="104" fill="${c}" opacity=".86"/>
      <rect x="138" y="72" width="70" height="10" fill="${a}"/>
      <rect x="138" y="92" width="118" height="7" fill="${a}" opacity=".75"/>
      <rect x="138" y="108" width="98" height="7" fill="${a}" opacity=".55"/>
      <rect x="138" y="130" width="44" height="14" fill="${a}"/>`;
  }
  return `<div class="proj-art ${cls}" style="background:linear-gradient(135deg, ${a} 0%, ${a} 55%, #0b0b0d 140%)" aria-hidden="true">
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">${inner}</svg></div>`;
}

export function portfolioHTML(p) {
  const o = p.owner;
  return `
  <div class="app app-portfolio" data-app="portfolio">
    <div class="pf-hero">
      <div class="pf-mono" aria-hidden="true"><span>${esc(o.initials)}</span></div>
      <div class="pf-hero__text">
        <p class="pf-kicker">${esc(o.role)}</p>
        <h1 class="pf-name">${esc(o.name)}</h1>
        <p class="pf-avail"><span class="dot"></span>${esc(o.availability)}</p>
      </div>
    </div>
    <p class="pf-tagline">${esc(o.tagline)}</p>
    <p class="pf-intro">${esc(o.intro)}</p>
    <div class="pf-actions">
      <button type="button" class="os-btn os-btn--primary" data-open="projects">View projects ${icon('folder', 'ico--sm')}</button>
      <button type="button" class="os-btn" data-open="contact">Get in touch ${icon('mail', 'ico--sm')}</button>
    </div>
    <div class="pf-stats">
      ${(p.stats ?? []).map((s) => `<div class="pf-stat"><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join('')}
    </div>
    <section class="pf-section">
      <h2>// About</h2>
      ${(o.bio ?? []).map((par) => `<p>${esc(par)}</p>`).join('')}
    </section>
    <section class="pf-section">
      <h2>// Currently</h2>
      <ul class="pf-list">${(o.currently ?? []).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
    </section>
    <section class="pf-section">
      <h2>// Selected work</h2>
      <div class="pf-work">
        ${(p.projects ?? []).map((pr) => `
          <button type="button" class="pf-card" data-open="project:${esc(pr.id)}" style="--c:${esc(pr.color)}">
            ${projectArt(pr, 'proj-art--thumb')}
            <span class="pf-card__meta"><em>${esc(pr.index)} · ${esc(pr.year)}</em><strong>${esc(pr.title)}</strong><small>${esc(pr.subtitle)}</small></span>
          </button>`).join('')}
      </div>
    </section>
    <section class="pf-section">
      <h2>// Experience</h2>
      <ol class="pf-timeline">
        ${(p.experience ?? []).map((e) => `<li><span class="pf-when">${esc(e.period)}</span><div><strong>${esc(e.role)}</strong><em>${esc(e.place)}</em><p>${esc(e.note)}</p></div></li>`).join('')}
      </ol>
    </section>
    <footer class="pf-foot">
      <span>${esc(o.name)} · ${esc(o.location)}</span>
      <button type="button" class="os-link" data-open="contact">${esc(p.contact.email)}</button>
    </footer>
  </div>`;
}

export function projectsHTML(p) {
  return `
  <div class="app app-projects" data-app="projects">
    <div class="app-head">
      <h2>Selected work</h2>
      <p>${(p.projects ?? []).length} projects · click any card to open its case study.</p>
    </div>
    <div class="proj-grid">
      ${(p.projects ?? []).map((pr) => `
        <button type="button" class="proj-tile" data-open="project:${esc(pr.id)}" style="--c:${esc(pr.color)}">
          ${projectArt(pr, 'proj-art--tile')}
          <span class="proj-tile__body">
            <em>${esc(pr.index)} / ${esc(pr.year)}</em>
            <strong>${esc(pr.title)}</strong>
            <small>${esc(pr.subtitle)}</small>
            <span class="proj-tags">${(pr.tags ?? []).slice(0, 3).map((t) => `<i>${esc(t)}</i>`).join('')}</span>
          </span>
        </button>`).join('')}
    </div>
  </div>`;
}

export function projectHTML(p, id) {
  const list = p.projects ?? [];
  const idx = list.findIndex((x) => x.id === id);
  const pr = list[idx];
  if (!pr) return `<div class="app"><p>Project not found.</p></div>`;
  const prev = list[(idx - 1 + list.length) % list.length];
  const next = list[(idx + 1) % list.length];
  return `
  <div class="app app-project" data-app="project" style="--c:${esc(pr.color)}">
    ${projectArt(pr, 'proj-art--hero')}
    <div class="proj-head">
      <span class="proj-index">${esc(pr.index)}</span>
      <div>
        <h2>${esc(pr.title)}</h2>
        <p class="proj-sub">${esc(pr.subtitle)}</p>
      </div>
    </div>
    <dl class="proj-meta">
      <div><dt>Year</dt><dd>${esc(pr.year)}</dd></div>
      <div><dt>Role</dt><dd>${esc(pr.role)}</dd></div>
    </dl>
    <p class="proj-summary">${esc(pr.summary)}</p>
    <h3 class="proj-h">Highlights</h3>
    <ul class="proj-highlights">${(pr.highlights ?? []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
    <div class="proj-tags proj-tags--row">${(pr.tags ?? []).map((t) => `<i>${esc(t)}</i>`).join('')}</div>
    <div class="proj-nav">
      <button type="button" class="os-btn" data-open="project:${esc(prev.id)}">← ${esc(prev.title)}</button>
      <button type="button" class="os-btn" data-open="projects">All projects</button>
      <button type="button" class="os-btn" data-open="project:${esc(next.id)}">${esc(next.title)} →</button>
    </div>
  </div>`;
}

export function caseFileHTML(p, { unlocked, clues = {} }) {
  const c = p.caseFile;
  const meta = [
    ['Case no.', c.number], ['Subject', c.subject], ['Age', c.age],
    ['Last seen', c.lastSeen], ['Location', c.location], ['Status', unlocked ? 'CLOSED · 03:08' : c.status],
  ];
  const header = `
    <div class="app-head case-head">
      <div>
        <p class="case-system">ASHGROVE HALL METROPOLITAN POLICE · DIGITAL RECOVERY UNIT</p>
        <h2>CASE FILE 404</h2>
      </div>
      <span class="case-stamp ${unlocked ? 'is-closed' : ''}">${unlocked ? 'CLOSED' : 'UNRESOLVED'}</span>
    </div>
    <dl class="case-meta">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  if (!unlocked) {
    const found = ['clock', 'voicemail', 'flyer', 'note'].filter((k) => clues[k]).length;
    return `
    <div class="app app-case" data-app="casefile" data-testid="case-locked">
      ${header}
      <p class="case-summary">${esc(c.summary)}</p>
      <div class="case-lockbox">
        <div class="case-lockicon" aria-hidden="true">${ICONS.case}</div>
        <div class="case-locktext">
          <strong>EVIDENCE IS ENCRYPTED</strong>
          <span>Enter the four-digit access code to release the recovered files.</span>
        </div>
      </div>
      <div class="case-evidence">
        <span class="case-evidence__label">Leads logged</span>
        <span class="case-dots">${['clock', 'voicemail', 'flyer', 'note'].map((k) => `<i class="${clues[k] ? 'on' : ''}" title="${k}"></i>`).join('')}</span>
        <span class="case-evidence__count">${found} / 4</span>
      </div>
      <form class="case-form" data-case-form autocomplete="off">
        <label class="case-label" for="case-code">ACCESS CODE</label>
        <input id="case-code" class="case-input" data-testid="case-code" data-case-input type="text" inputmode="numeric" maxlength="4"
          placeholder="····" aria-label="Four-digit case code" spellcheck="false" />
        <div class="case-keypad" role="group" aria-label="Keypad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-key="${n}">${n}</button>`).join('')}
          <button type="button" data-key="clear" class="key-fn">CLR</button>
          <button type="button" data-key="0">0</button>
          <button type="button" data-key="back" class="key-fn">←</button>
        </div>
        <p class="case-msg" data-case-msg role="status" aria-live="polite">${found >= 2 ? 'HINT: the time it stopped… then the room that swallowed him.' : 'Three wrong attempts and the file locks for the night. (It is already night.)'}</p>
        <button type="submit" class="os-btn os-btn--primary case-submit" data-testid="case-submit">UNLOCK CASE FILE</button>
      </form>
      <p class="case-tip">Tip: you can also type <code>unlock &lt;code&gt;</code> in the Terminal.</p>
    </div>`;
  }
  return `
    <div class="app app-case app-case--open" data-app="casefile" data-testid="case-unlocked">
      ${header}
      <div class="case-resolved"><span>✓</span> ${esc(c.resolution)}</div>
      <section class="case-log" data-testid="case-log">
        <h3>${esc(c.logTitle)}</h3>
        <div class="case-log__lines">
          ${(c.log ?? []).map((l, i) => `<div class="log-line" style="--i:${i}"><span class="log-time">[${esc(l.time)}]</span> <span class="log-text">${esc(l.text)}</span></div>`).join('')}
        </div>
        <p class="case-log__foot">${esc(c.logFooter)}</p>
      </section>
      <section class="case-goodbye">
        <h3>${esc(c.goodbyeTitle)}</h3>
        ${(c.goodbye ?? []).map((g) => `<p>${esc(g)}</p>`).join('')}
      </section>
      <div class="case-next">
        <p><strong>The deadbolt has released.</strong> Return to the room and open the door — or stay and read the portfolio first.</p>
        <button type="button" class="os-btn os-btn--primary" data-os-close>Return to Room 404</button>
      </div>
    </div>`;
}

export function readmeHTML(p) {
  const c = p.caseFile;
  return `
  <div class="app app-readme" data-app="readme">
    <h2>ReadMe.txt</h2>
    <pre class="readme-pre">HAZIQ.OS 98 — READ ME
==============================

This machine belongs to ${esc(p.owner.name)}.
It is still running because nobody ever shut it down.

DESKTOP
  My Portfolio .... the work, the bio, the contact details
  Projects ........ every case study in one folder
  Case File 404 ... locked. It wants four digits.
  Terminal ........ try HELP
  Recycle Bin ..... not empty. Some things were deleted
                    on purpose. Some were not.

USING THE COMPUTER
  • Drag windows by their blue title bar.
  • Double-click desktop icons to open them.
  • Click START for the full program list.
  • START ▸ RETURN TO ROOM (or ESC) stands up from the desk.

THE ROOM
  • E interacts. F is the flashlight.
  • TAB opens your case notes. H gives a hint.
  • The clock on the dresser stopped at ${esc(c.lastSeen.split('·')[1]?.trim() ?? '3:07 AM')}.
    It has been that time for a long while.

(C) 1998 Ashgrove Systems. Backup node HX-404.
“The copy kept the portfolio.”</pre>
  </div>`;
}

export function computerHTML(p, { unlocked }) {
  const drives = [
    ['C:', 'HX-404 QUANTUM', 86, '#2a7f4f'],
    ['A:', '3.5" Floppy (no disk)', 0, '#7c7c7c'],
    ['HX-404:', unlocked ? 'BACKUP NODE · RELEASED' : 'BACKUP NODE · SEALED', unlocked ? 42 : 100, unlocked ? '#2a6f9e' : '#8a2a22'],
  ];
  return `
  <div class="app app-computer" data-app="computer">
    <h2>My Computer</h2>
    <div class="drives">
      ${drives.map(([d, name, pct, col]) => `
        <div class="drive">
          <span class="drive__ico">${ICONS.hdd}</span>
          <div class="drive__info"><strong>${esc(d)} ${esc(name)}</strong>
            <div class="meter"><i style="width:${pct}%;background:${col}"></i></div>
            <small>${pct}% used · 4.3 GB capacity</small></div>
        </div>`).join('')}
    </div>
    <h3>Files on Desktop</h3>
    <ul class="filelist">
      <li><button type="button" class="filelink" data-open="portfolio">${ICONS.folder} My Portfolio</button><span>shortcut → portfolio/</span></li>
      <li><button type="button" class="filelink" data-open="projects">${ICONS.folder} Projects</button><span>4 case studies</span></li>
      <li><button type="button" class="filelink" data-open="casefile">${ICONS.case} Case File 404</button><span>${unlocked ? 'unlocked' : 'encrypted · 4 digits'}</span></li>
      <li><button type="button" class="filelink" data-open="readme">${ICONS.doc} ReadMe.txt</button><span>2 KB</span></li>
      <li><button type="button" class="filelink" data-open="terminal">${ICONS.terminal} Terminal</button><span>MS-DOS prompt</span></li>
    </ul>
  </div>`;
}

export function contactHTML(p) {
  const c = p.contact;
  return `
  <div class="app app-contact" data-app="contact">
    <h2>${esc(c.headline)}</h2>
    <p class="contact-blurb">${esc(c.blurb)}</p>
    <div class="contact-mail">
      <span>EMAIL</span>
      <a href="mailto:${esc(c.email)}" class="contact-email" data-email>${esc(c.email)}</a>
      <button type="button" class="os-btn os-btn--small" data-copy-email>Copy address</button>
    </div>
    <div class="contact-socials">
      ${(c.socials ?? []).map((s) => `<div class="contact-social"><span>${esc(s.label)}</span><strong>${esc(s.handle)}</strong></div>`).join('')}
    </div>
    <p class="contact-response">${esc(c.response)}</p>
    <p class="contact-note">${esc(c.note)}</p>
  </div>`;
}

export function binHTML() {
  const items = [
    ['portfolio_final_FINAL_v7.zip', '4.3 MB', 'yesterday'],
    ['draft_apology.txt', '2 KB', '17 OCT'],
    ['roommate_photos (1).jpg', '1.1 MB', '17 OCT'],
    ['sanity.dll', '404 KB', '03:07 AM'],
  ];
  return `
  <div class="app app-bin" data-app="bin">
    <p class="bin-note">Deleted files are kept for 404 days — or until the room lets go.</p>
    <ul class="bin-list">
      ${items.map(([name, size, when]) => `
        <li data-bin-item="${esc(name)}">
          <span class="bin-ico">${ICONS.doc}</span>
          <span class="bin-name"><strong>${esc(name)}</strong><small>${esc(size)} · deleted ${esc(when)}</small></span>
          <button type="button" class="os-btn os-btn--small" data-restore="${esc(name)}">Restore</button>
        </li>`).join('')}
    </ul>
    <p class="bin-empty" hidden>This folder is empty. For now.</p>
  </div>`;
}
