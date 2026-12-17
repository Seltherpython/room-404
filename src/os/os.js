// HAZIQ.OS 98 — a tiny, self-contained desktop environment rendered inside a
// CRT bezel. It owns its windows, taskbar, boot sequence and terminal.
import { portfolio } from '../portfolio.js';
import { ICONS } from './icons.js';
import * as A from './apps.js';
import { CLUES, CLUE_ORDER } from '../game/logic.js';

const esc = A.esc;

const DESKTOP_APPS = [
  { id: 'portfolio', label: 'My Portfolio', icon: 'folder' },
  { id: 'projects', label: 'Projects', icon: 'projects' },
  { id: 'casefile', label: 'Case File 404', icon: 'case' },
  { id: 'terminal', label: 'Terminal', icon: 'terminal' },
  { id: 'readme', label: 'ReadMe.txt', icon: 'doc' },
  { id: 'computer', label: 'My Computer', icon: 'computer' },
  { id: 'contact', label: 'Contact', icon: 'mail' },
  { id: 'bin', label: 'Recycle Bin', icon: 'bin' },
];

const APP_ALIASES = {
  portfolio: 'portfolio', work: 'portfolio', about: 'portfolio',
  projects: 'projects', project: 'projects', work_folder: 'projects',
  casefile: 'casefile', case: 'casefile', 'case-file': 'casefile', file404: 'casefile',
  terminal: 'terminal', cmd: 'terminal', dos: 'terminal', prompt: 'terminal',
  readme: 'readme', 'readme.txt': 'readme', notepad: 'readme',
  computer: 'computer', 'my-computer': 'computer',
  contact: 'contact', email: 'contact', mail: 'contact',
  bin: 'bin', recycle: 'bin', 'recycle-bin': 'bin', trash: 'bin',
  shutdown: 'shutdown', power: 'shutdown',
};

export function createOS({
  root,
  audio,
  onClose = () => {},
  onAttemptCode = () => ({ ok: false }),
  getCaseUnlocked = () => false,
  getClues = () => ({}),
  getReducedMotion = () => false,
}) {
  const state = {
    open: false,
    booted: false,
    booting: false,
    bootToken: 0,
    caseUnlocked: getCaseUnlocked(),
    z: 20,
    cascade: 0,
    startOpen: false,
    active: null,
  };
  const wins = new Map();
  let timer = null;

  root.innerHTML = `
    <div class="os" data-testid="os-overlay" hidden>
      <div class="os-frame">
        <div class="os-bezel">
          <div class="os-crt" data-crt tabindex="-1" aria-label="HAZIQ.OS 98 on the HAZIQVISION monitor">
            <div class="os-boot" data-boot data-testid="os-boot" hidden></div>
            <div class="os-desktop" data-desktop hidden>
              <div class="os-icons" data-icons aria-label="Desktop icons">
                ${DESKTOP_APPS.map((a) => `
                  <button type="button" class="desk-icon" data-open="${a.id}" data-testid="desk-icon-${a.id}" title="Double-click to open ${esc(a.label)}">
                    <span class="desk-icon__img">${ICONS[a.icon]}</span>
                    <span class="desk-icon__label">${esc(a.label)}</span>
                  </button>`).join('')}
              </div>
              <div class="os-windows" data-windows></div>
              <div class="os-startmenu" data-startmenu hidden role="menu" aria-label="Start menu">
                <div class="start-band"><span>HAZIQ.OS</span><strong>98</strong></div>
                <div class="start-items">
                  <div class="start-user">${A.icon('user')}<div><strong>${esc(portfolio.owner.name)}</strong><small>Backup instance HX-404</small></div></div>
                  ${DESKTOP_APPS.map((a) => `<button type="button" class="start-item" role="menuitem" data-open="${a.id}">${A.icon(a.icon)}<span>${esc(a.label)}</span></button>`).join('')}
                  <hr />
                  <button type="button" class="start-item" role="menuitem" data-menu-action="return">${A.icon('computer')}<span>Return to Room 404</span><kbd>Esc</kbd></button>
                  <button type="button" class="start-item" role="menuitem" data-menu-action="restart">${A.icon('power')}<span>Restart…</span></button>
                  <button type="button" class="start-item" role="menuitem" data-open="shutdown">${A.icon('power')}<span>Shut Down…</span></button>
                </div>
              </div>
              <div class="os-taskbar">
                <button type="button" class="start-btn" data-menu-action="start" aria-haspopup="true" aria-expanded="false" data-testid="os-start">
                  <span class="start-logo" aria-hidden="true">▚</span><b>Start</b>
                </button>
                <div class="task-list" data-tasks></div>
                <div class="tray" title="CRT display · click the clock to return to the room">
                  <span class="tray-ico" aria-hidden="true">▮▮</span>
                  <span class="tray-clock" data-clock data-testid="os-clock">3:07 AM</span>
                </div>
              </div>
            </div>
            <div class="crt-scan" aria-hidden="true"></div>
            <div class="crt-glare" aria-hidden="true"></div>
            <div class="crt-flash" data-crtflash aria-hidden="true"></div>
          </div>
          <div class="os-chin">
            <span class="os-brand">HAZIQVISION <i>17″</i></span>
            <span class="os-vents" aria-hidden="true"></span>
            <span class="os-led" aria-hidden="true"></span>
            <span class="os-power" aria-hidden="true"></span>
          </div>
        </div>
        <div class="os-desk"></div>
      </div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const els = {
    overlay: $('.os'),
    crt: $('[data-crt]'),
    boot: $('[data-boot]'),
    desktop: $('[data-desktop]'),
    windows: $('[data-windows]'),
    icons: $('[data-icons]'),
    startmenu: $('[data-startmenu]'),
    tasks: $('[data-tasks]'),
    clock: $('[data-clock]'),
    flash: $('[data-crtflash]'),
    startBtn: $('[data-menu-action="start"]'),
  };
  root.querySelector('.os-frame').addEventListener('pointerdown', (e) => e.stopPropagation());

  // ── Window manager ─────────────────────────────────────────────────────────
  const META = {
    portfolio: { base: 'portfolio', title: () => 'My Portfolio', icon: 'folder', w: 720, h: 560, render: () => A.portfolioHTML(portfolio) },
    projects: { base: 'projects', title: () => 'Projects', icon: 'projects', w: 690, h: 540, render: () => A.projectsHTML(portfolio) },
    project: { base: 'project', title: (id) => { const p = (portfolio.projects ?? []).find((x) => x.id === id); return p ? `${p.title} — Case Study` : 'Project'; }, icon: 'projects', w: 640, h: 560, render: (id) => A.projectHTML(portfolio, id) },
    casefile: { base: 'casefile', title: () => 'Case File 404', icon: 'case', w: 580, h: 560, render: () => A.caseFileHTML(portfolio, { unlocked: state.caseUnlocked, clues: getClues() }) },
    terminal: { base: 'terminal', title: () => 'Terminal — MS-DOS Prompt', icon: 'terminal', w: 640, h: 430, render: () => terminalSkeleton(), terminal: true },
    readme: { base: 'readme', title: () => 'ReadMe.txt — Notepad', icon: 'doc', w: 540, h: 440, render: () => A.readmeHTML(portfolio) },
    computer: { base: 'computer', title: () => 'My Computer', icon: 'computer', w: 540, h: 430, render: () => A.computerHTML(portfolio, { unlocked: state.caseUnlocked }) },
    contact: { base: 'contact', title: () => 'Contact', icon: 'mail', w: 520, h: 460, render: () => A.contactHTML(portfolio) },
    bin: { base: 'bin', title: () => 'Recycle Bin', icon: 'bin', w: 470, h: 380, render: () => A.binHTML() },
    shutdown: { base: 'shutdown', title: () => 'Shut Down HAZIQ.OS 98', icon: 'power', w: 430, h: 270, dialog: true, render: () => shutdownHTML() },
  };

  function shutdownHTML() {
    return `<div class="app app-shutdown" data-app="shutdown">
      <div class="shutdown-top">${A.icon('power', 'ico--lg')}<div><h2>Shut Down HAZIQ.OS 98</h2><p>What would you like the computer to do?</p></div></div>
      <div class="shutdown-actions">
        <button type="button" class="os-btn os-btn--primary" data-menu-action="return">Return to Room 404</button>
        <button type="button" class="os-btn" data-menu-action="restart">Restart the computer</button>
        <button type="button" class="os-btn" data-win-close>Stay here</button>
      </div>
      <p class="shutdown-note">The portfolio stays open on the desk either way.</p>
    </div>`;
  }

  function desktopSize() {
    const r = els.windows.getBoundingClientRect();
    return { w: r.width || 1000, h: r.height || 620 };
  }

  function titleFor(win) { return win.meta.title(win.param); }

  function openApp(appId, { rerender = true } = {}) {
    if (!state.open) return null;
    const [rawBase, ...rest] = String(appId).split(':');
    const meta = META[rawBase];
    if (!meta) return null;
    let param = rest.join(':');
    if (meta.base === 'project' && !portfolio.projects?.some((p) => p.id === param)) param = portfolio.projects?.[0]?.id ?? 'nocturne';
    const id = meta.base === 'project' ? `project:${param}` : meta.base;

    closeStartMenu();
    let win = wins.get(id);
    if (win) {
      if (win.minimized) setMinimized(win, false);
      if (rerender && !meta.terminal) renderBody(win);
      focusWin(win);
      return win;
    }

    if (meta.base === 'project') {
      for (const [k, w] of [...wins]) if (w.base === 'project') closeWin(w, true);
    }

    const ds = desktopSize();
    const w = Math.min(meta.w, Math.max(320, ds.w - 24));
    const h = Math.min(meta.h, Math.max(240, ds.h - 24));
    const off = meta.dialog ? 0 : (state.cascade++ % 5) * 28;
    const x = Math.max(6, Math.min(ds.w - w - 6, Math.round((ds.w - w) / 2 + off - 40)));
    const y = Math.max(6, Math.min(ds.h - h - 6, Math.round((ds.h - h) / 2 + off - 28)));

    const el = document.createElement('section');
    el.className = `win win--${meta.base}`;
    el.dataset.win = id;
    el.dataset.app = meta.base;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', titleFor({ meta, param }));
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.innerHTML = `
      <header class="win__bar" data-drag>
        <span class="win__title">${A.icon(meta.icon, 'ico--sm')}<span data-win-title>${esc(titleFor({ meta, param }))}</span></span>
        <span class="win__btns">
          ${meta.dialog ? '' : `<button type="button" data-win-min aria-label="Minimize" title="Minimize">_</button>
          <button type="button" data-win-max aria-label="Maximize" title="Maximize">□</button>`}
          <button type="button" data-win-close aria-label="Close" title="Close">×</button>
        </span>
      </header>
      <div class="win__body" data-body></div>`;
    els.windows.appendChild(el);

    win = {
      id, base: meta.base, param, meta, el, body: el.querySelector('[data-body]'),
      rect: { x, y, w, h }, minimized: false, maximized: false, term: null,
    };
    wins.set(id, win);
    renderBody(win);
    wireWin(win);
    focusWin(win);
    updateTasks();
    return win;
  }

  function renderBody(win) {
    win.body.innerHTML = win.meta.render(win.param);
    if (win.meta.terminal) initTerminal(win);
    if (win.base === 'casefile') {
      wireCaseForm(win);
      const input = win.body.querySelector('[data-case-input]');
      if (input) setTimeout(() => { if (state.active === win.el) input.focus({ preventScroll: true }); }, 30);
    }
    win.body.scrollTop = 0;
  }

  function wireWin(win) {
    const bar = win.el.querySelector('[data-drag]');
    win.el.addEventListener('pointerdown', () => focusWin(win), true);
    win.el.querySelector('[data-win-close]')?.addEventListener('click', (e) => { e.stopPropagation(); closeWin(win); });
    win.el.querySelector('[data-win-min]')?.addEventListener('click', (e) => { e.stopPropagation(); setMinimized(win, true); });
    win.el.querySelector('[data-win-max]')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMax(win); });
    bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button') && !win.meta.dialog) toggleMax(win); });

    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || win.maximized || win.meta.dialog) return;
      e.preventDefault();
      focusWin(win);
      const start = { px: e.clientX, py: e.clientY, x: win.rect.x, y: win.rect.y };
      bar.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const ds = desktopSize();
        const nx = Math.max(70 - win.rect.w, Math.min(ds.w - 60, start.x + ev.clientX - start.px));
        const ny = Math.max(0, Math.min(ds.h - 32, start.y + ev.clientY - start.py));
        win.rect.x = Math.round(nx);
        win.rect.y = Math.round(ny);
        win.el.style.left = `${win.rect.x}px`;
        win.el.style.top = `${win.rect.y}px`;
      };
      const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
  }

  function focusWin(win) {
    if (!win || win.minimized) return;
    state.z += 1;
    win.el.style.zIndex = String(state.z);
    for (const w of wins.values()) w.el.classList.toggle('is-active', w === win);
    state.active = win.el;
    updateTasks();
    if (win.term) win.term.input.focus({ preventScroll: true });
  }

  function topWin() {
    let best = null;
    for (const w of wins.values()) if (!w.minimized) { if (!best || Number(w.el.style.zIndex || 0) > Number(best.el.style.zIndex || 0)) best = w; }
    return best;
  }

  function closeWin(win, quiet = false) {
    if (!win) return;
    const wasActive = state.active === win.el;
    win.el.remove();
    wins.delete(win.id);
    if (!quiet && audio) audio.uiClose();
    if (wasActive) {
      const next = topWin();
      if (next) focusWin(next);
      else { state.active = null; els.crt.focus({ preventScroll: true }); }
    }
    updateTasks();
  }

  function setMinimized(win, min) {
    win.minimized = min;
    win.el.classList.toggle('is-min', min);
    if (min) {
      const next = topWin();
      state.active = null;
      if (next) focusWin(next); else updateTasks();
    } else {
      focusWin(win);
    }
    updateTasks();
  }

  function toggleMax(win) {
    win.maximized = !win.maximized;
    win.el.classList.toggle('is-max', win.maximized);
    if (!win.maximized) {
      win.el.style.left = `${win.rect.x}px`;
      win.el.style.top = `${win.rect.y}px`;
      win.el.style.width = `${win.rect.w}px`;
      win.el.style.height = `${win.rect.h}px`;
    }
  }

  function updateTasks() {
    els.tasks.innerHTML = '';
    for (const win of wins.values()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `task${state.active === win.el && !win.minimized ? ' is-active' : ''}${win.minimized ? ' is-min' : ''}`;
      b.dataset.task = win.id;
      b.innerHTML = `${A.icon(win.meta.icon, 'ico--xs')}<span>${esc(titleFor(win))}</span>`;
      b.title = titleFor(win);
      els.tasks.appendChild(b);
    }
  }

  function updateClock() {
    els.clock.textContent = state.caseUnlocked ? '3:08 AM' : '3:07 AM';
    els.clock.classList.toggle('is-ticking', state.caseUnlocked);
  }

  // ── Case file unlock ───────────────────────────────────────────────────────
  function unlockCase() {
    if (state.caseUnlocked) return;
    state.caseUnlocked = true;
    updateClock();
    if (els.flash) {
      els.flash.classList.remove('is-flash');
      void els.flash.offsetWidth;
      els.flash.classList.add('is-flash');
    }
    let hadCase = false;
    for (const win of wins.values()) {
      if (win.base === 'casefile') { hadCase = true; renderBody(win); }
      if (win.base === 'computer') renderBody(win);
    }
    if (!hadCase) openApp('casefile');
  }

  function submitCode(input) {
    const res = onAttemptCode(input);
    // unlockCase() flips state.caseUnlocked itself and re-renders the open
    // Case File window (or opens it) — don't set the flag before calling it.
    if (res?.ok) unlockCase();
    return res ?? { ok: false };
  }

  function wireCaseForm(win) {
    const form = win.body.querySelector('[data-case-form]');
    if (!form) return;
    const input = form.querySelector('[data-case-input]');
    const msg = form.querySelector('[data-case-msg]');
    const setMsg = (text, kind = '') => { if (!msg) return; msg.textContent = text; msg.dataset.kind = kind; };
    const setVal = (v) => { input.value = String(v).replace(/\D/g, '').slice(0, 4); };
    input.addEventListener('input', () => setVal(input.value));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { /* form submit handles it */ } });
    form.addEventListener('click', (e) => {
      const key = e.target.closest('[data-key]')?.dataset.key;
      if (!key) return;
      if (audio) audio.uiKey();
      if (key === 'clear') setVal('');
      else if (key === 'back') setVal(input.value.slice(0, -1));
      else if (input.value.length < 4) setVal(input.value + key);
      input.focus({ preventScroll: true });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (state.caseUnlocked) return;
      const code = input.value.replace(/\D/g, '');
      if (code.length !== 4) {
        setMsg('The lock needs four digits.', 'warn');
        if (audio) audio.uiError();
        input.focus({ preventScroll: true });
        return;
      }
      const res = submitCode(code);
      if (!res.ok) {
        const n = res.attempts ?? 1;
        setMsg(`ACCESS DENIED. Wrong code (attempt ${n}). ${n >= 2 ? 'Time, then room. Four digits.' : 'The file remains encrypted.'}`, 'error');
        setVal('');
        input.focus({ preventScroll: true });
      } else if (!res.already) {
        setMsg('ACCESS GRANTED.', 'ok');
      }
    });
  }

  // ── Terminal ───────────────────────────────────────────────────────────────
  function terminalSkeleton() {
    return `<div class="app app-terminal" data-app="terminal">
      <div class="term-out" data-term-out role="log" aria-live="polite" aria-label="Terminal output"></div>
      <form class="term-line" data-term-form autocomplete="off">
        <label class="term-prompt" for="term-input">C:\\ROOM404&gt;</label>
        <input id="term-input" class="term-input" data-term-input type="text" spellcheck="false" autocapitalize="off" aria-label="Terminal command" />
      </form>
    </div>`;
  }

  function initTerminal(win) {
    const out = win.body.querySelector('[data-term-out]');
    const form = win.body.querySelector('[data-term-form]');
    const input = win.body.querySelector('[data-term-input]');
    win.term = { out, input, history: [], index: 0 };
    printLines(win, [
      ['sys', 'HAZIQ.OS 98 [Version 4.04.1998]'],
      ['dim', '(C) 1998 Ashgrove Systems. Backup node HX-404.'],
      ['out', ''],
      ['out', 'Type HELP for a list of commands.'],
      ['out', ''],
    ]);
    form.addEventListener('submit', (e) => { e.preventDefault(); runTerminal(win, input.value); input.value = ''; });
    input.addEventListener('keydown', (e) => {
      const h = win.term.history;
      if (e.key === 'ArrowUp') { e.preventDefault(); if (h.length) { win.term.index = Math.max(0, Math.min(h.length - 1, win.term.index - 1)); input.value = h[win.term.index]; } }
      else if (e.key === 'ArrowDown') { e.preventDefault(); win.term.index = Math.min(h.length, win.term.index + 1); input.value = h[win.term.index] ?? ''; }
    });
    win.body.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('input')) setTimeout(() => input.focus({ preventScroll: true }), 0);
    });
  }

  function printLines(win, lines) {
    const out = win.term.out;
    for (const [type, text] of lines) {
      const div = document.createElement('div');
      div.className = `term-line-out term-${type}`;
      div.textContent = text === '' ? '\u00a0' : text;
      out.appendChild(div);
    }
    out.scrollTop = out.scrollHeight;
    win.body.scrollTop = win.body.scrollHeight;
  }

  function runTerminal(win, raw) {
    const input = raw.trim();
    printLines(win, [['cmd', `C:\\ROOM404> ${input}`]]);
    if (!input) return;
    win.term.history.push(input);
    win.term.index = win.term.history.length;
    const parts = input.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const argRaw = input.slice(parts[0].length).trim();
    const arg = argRaw.toLowerCase();
    const p = portfolio;
    const clues = getClues();
    const lines = [];
    const say = (...xs) => lines.push(...xs.map((x) => (Array.isArray(x) ? x : ['out', String(x)])));

    switch (cmd) {
      case 'help': case '?':
        say(['sys', 'HAZIQ.OS 98 — command reference'], '', ['ok', ' PORTFOLIO COMMANDS'], '  about              who made this machine', '  projects           list the selected work', '  skills             print the skill matrix', '  contact            email and social links', '', ['ok', ' ROOM 404 COMMANDS'], '  clues              list the leads you have logged', '  unlock <code>      submit a four-digit access code', '  cat goodbye.txt    only works once the case is open', '  open <app>         portfolio | projects | casefile | terminal | readme | computer | contact | bin', '', ['ok', ' SYSTEM COMMANDS'], '  whoami  date  ver  ls  echo <text>  clear  exit', '  sudo   hello   hack', '', ['dim', 'Tip: TAB / ESC work in the room, not here. Use START ▸ Return to Room 404.']);
        break;
      case 'about': case 'whois':
        say(['ok', p.owner.name], p.owner.role, `${p.owner.location} · ${p.owner.availability}`, '', p.owner.tagline, '', p.owner.intro, '', 'Type PROJECTS or CONTACT to go deeper.');
        break;
      case 'projects': case 'work':
        say(['ok', 'SELECTED WORK'], '');
        for (const pr of p.projects) say(` ${pr.index}  ${pr.title} — ${pr.year}`, `     ${pr.subtitle}`, ['dim', `     ${(pr.tags ?? []).join(' · ')}`]);
        say('', 'Type OPEN PROJECTS to browse the case studies.');
        break;
      case 'skills':
        say(['ok', 'SKILL MATRIX'], '');
        for (const g of p.skills) {
          say(['sys', g.group.toUpperCase()]);
          for (const [name, pct] of g.items) say(` ${String(pct).padStart(3)}%  ${name}`);
          say('');
        }
        break;
      case 'contact': case 'email':
        say(['ok', 'CONTACT'], p.contact.headline, '', p.contact.blurb, '', `Email    ${p.contact.email}`, ...p.contact.socials.map((s) => `${s.label.padEnd(8)} ${s.handle}`), '', ['dim', p.contact.response], ['dim', p.contact.note]);
        break;
      case 'clues': case 'notes':
        say(['ok', 'CASE NOTES'], '');
        for (const id of CLUE_ORDER) {
          if (clues[id]) say(['ok', ` [x] ${CLUES[id].title}`], `     ${CLUES[id].where}`);
          else say(['dim', ' [ ] ??? — not yet found']);
        }
        say('', state.caseUnlocked ? 'Status: CASE CLOSED at 03:08.' : `Logged ${CLUE_ORDER.filter((k) => clues[k]).length} of 4 leads. The Case File app wants four digits.`);
        break;
      case 'open': case 'start': {
        if (!argRaw) { say(['err', 'Usage: OPEN <portfolio|projects|casefile|terminal|readme|computer|contact|bin>'], 'Or: OPEN PROJECT <project-id>'); break; }
        const target = arg.split(/\s+/)[0];
        if (target === 'project' && parts[2]) {
          if (p.projects.some((x) => x.id === parts[2].toLowerCase())) { openApp(`project:${parts[2].toLowerCase()}`); say(['ok', `Opening case study "${parts[2]}"…`]); }
          else say(['err', `No such project: ${parts[2]}. Try OPEN PROJECTS.`]);
          break;
        }
        const app = APP_ALIASES[target];
        if (!app) { say(['err', `Cannot find "${target}". Try OPEN PORTFOLIO or OPEN PROJECTS.`]); break; }
        if (app === 'shutdown') { say('Usage: START ▸ Shut Down…'); break; }
        openApp(app);
        say(['ok', `Opening ${META[app].title('')}…`]);
        break;
      }
      case 'unlock': case 'code': case 'enter': {
        if (state.caseUnlocked) { say(['ok', 'CASE FILE 404 is already unlocked. The deadbolt is open.']); break; }
        const code = argRaw.replace(/\D/g, '');
        if (!code) { say(['err', 'Usage: UNLOCK <four-digit code>'], 'Clue: “the time I stopped… then the room that swallowed me.”'); break; }
        if (code.length !== 4) { say(['err', `That is ${code.length} digit${code.length === 1 ? '' : 's'}. The lock wants four.`]); break; }
        const res = submitCode(code);
        if (res.ok) {
          say(['ok', 'ACCESS GRANTED'], 'Decrypting CASE FILE 404 …', 'Recovered files released.', 'The deadbolt just released.', ['sys', 'It is now 3:08 AM.'], '', 'CASE FILE 404 has been opened on your desktop.');
        } else {
          say(['err', `ACCESS DENIED. Wrong code (attempt ${res.attempts ?? 1}).`], ['dim', 'Time, then room. Four digits.']);
        }
        break;
      }
      case 'cat': case 'type': case 'more': {
        if (!arg) { say(['err', 'Usage: CAT <file>   (try readme.txt)']); break; }
        if (arg === 'readme.txt' || arg === 'readme') {
          say(['ok', 'README.TXT'], '', 'HAZIQ.OS 98 — the computer has been on since 17 OCT, 03:07 AM.', 'It runs a portfolio. It also hides one recovered case file.', 'Open the desktop apps, or type HELP for commands.', '', 'The copy kept the portfolio.');
        } else if (arg === 'goodbye.txt') {
          if (!state.caseUnlocked) say(['err', 'Access denied. goodbye.txt is inside CASE FILE 404.'], ['dim', 'Encrypted with a four-digit key.']);
          else say(['ok', p.caseFile.goodbyeTitle], '', ...p.caseFile.goodbye);
        } else if (arg === 'note.txt') {
          say(['dim', 'note.txt is not a file. It is a piece of paper in a drawer.']);
        } else say(['err', `File not found: ${argRaw}. Try readme.txt or goodbye.txt.`]);
        break;
      }
      case 'whoami':
        say(state.caseUnlocked ? 'haziq (backup instance hx-404) — released at 03:08' : 'haziq (backup instance hx-404) — sealed in Room 404', 'You are the one holding the mouse.');
        break;
      case 'date': case 'time':
        say(state.caseUnlocked ? 'SAT 17 OCT — 03:08 AM' : 'SAT 17 OCT — 03:07 AM', ['dim', state.caseUnlocked ? 'The clock has not stopped since.' : '(The clock has stopped. It has been 3:07 for a while.)']);
        break;
      case 'ver': case 'version':
        say('HAZIQ.OS 98 [Version 4.04.1998]', 'Ashgrove Systems · Backup node HX-404');
        break;
      case 'ls': case 'dir':
        say(['ok', ' Directory of C:\\ROOM404\\DESKTOP'], '', ...DESKTOP_APPS.map((a) => ` ${a.label.padEnd(16)} <${a.id}>`), '', ' 8 item(s)');
        break;
      case 'echo': say(argRaw); break;
      case 'clear': case 'cls':
        win.term.out.innerHTML = '';
        break;
      case 'exit': case 'quit': case 'logout': case 'stand':
        say('Standing up from the desk…');
        printLines(win, lines);
        setTimeout(() => requestClose(), 220);
        return;
      case 'sudo': case 'su': case 'admin':
        say(['err', 'haziq is not in the sudoers file. This incident has been logged. Again.']);
        break;
      case 'hack': case 'bypass': case 'crack':
        say(['err', 'Nice try. The keypad wants four digits, not vibes.'], ['dim', 'The clock stopped at 3:07. The plate on the door says 404. Do something with that.']);
        break;
      case 'hello': case 'hi': case 'hey': case 'hiya':
        say('Hello. You are up late.', ['dim', 'Or early. The clock is not much help in here.']);
        break;
      case 'restart': case 'reboot':
        say(['err', 'Use START ▸ Restart… This prompt has commitment issues.']);
        break;
      case 'shutdown': case 'poweroff':
        say(['err', 'Use START ▸ Shut Down… to stand up from the desk.']);
        break;
      case '404': case 'room404':
        say(['sys', 'ROOM 404 — Ashgrove Hall'], 'Occupant: ' + p.caseFile.subject, 'Last seen: ' + p.caseFile.lastSeen, 'Status: ' + (state.caseUnlocked ? 'CLOSED · 03:08' : p.caseFile.status), '', state.caseUnlocked ? 'You let him out.' : 'It is still 3:07 in here.');
        break;
      default:
        say(['err', `'${parts[0]}' is not recognized as an internal or external command.`], ['dim', 'Type HELP for a list of commands.']);
    }
    printLines(win, lines);
  }

  // ── Root event wiring ──────────────────────────────────────────────────────
  function closeStartMenu() {
    state.startOpen = false;
    els.startmenu.hidden = true;
    els.startBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleStartMenu() {
    state.startOpen = !state.startOpen;
    els.startmenu.hidden = !state.startOpen;
    els.startBtn.setAttribute('aria-expanded', String(state.startOpen));
    if (state.startOpen && audio) audio.uiClick();
  }

  async function copyEmail() {
    const email = portfolio.contact.email;
    try {
      await navigator.clipboard.writeText(email);
      toastOS(`Copied ${email}`);
      if (audio) audio.uiSuccess();
    } catch {
      toastOS(`Email: ${email}`);
    }
  }

  let osToastTimer = null;
  function toastOS(text) {
    let t = root.querySelector('.os-toast');
    if (!t) { t = document.createElement('div'); t.className = 'os-toast'; t.setAttribute('role', 'status'); els.desktop.appendChild(t); }
    t.textContent = text;
    t.classList.add('is-on');
    clearTimeout(osToastTimer);
    osToastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
  }

  root.addEventListener('click', (e) => {
    const t = e.target;
    const openBtn = t.closest('[data-open]');
    if (openBtn && !t.closest('[data-win-close]')) {
      if (openBtn.classList.contains('desk-icon') && e.detail > 0 && !openBtn.classList.contains('is-sel')) {
        // First click selects; the second click (or a double-click) opens.
        for (const el of root.querySelectorAll('.desk-icon.is-sel')) el.classList.remove('is-sel');
        openBtn.classList.add('is-sel');
        return;
      }
      if (audio) audio.uiClick();
      openApp(openBtn.dataset.open);
      return;
    }
    const closeBtn = t.closest('[data-os-close]');
    if (closeBtn) { requestClose(); return; }
    const menuAction = t.closest('[data-menu-action]')?.dataset.menuAction;
    if (menuAction) {
      if (audio) audio.uiClick();
      if (menuAction === 'start') { toggleStartMenu(); return; }
      if (menuAction === 'return') { requestClose(); return; }
      if (menuAction === 'restart') { closeStartMenu(); restartOS(); return; }
      return;
    }
    const taskBtn = t.closest('[data-task]');
    if (taskBtn) {
      const win = wins.get(taskBtn.dataset.task);
      if (!win) return;
      if (win.minimized) setMinimized(win, false);
      else if (state.active === win.el) setMinimized(win, true);
      else focusWin(win);
      return;
    }
    const restore = t.closest('[data-restore]');
    if (restore) {
      const li = restore.closest('[data-bin-item]');
      li?.remove();
      if (audio) audio.pickup();
      toastOS(`Restored “${restore.dataset.restore}” to Desktop`);
      if (!els.windows.querySelector('[data-bin-item]')) {
        const empty = root.querySelector('.bin-empty');
        if (empty) empty.hidden = false;
      }
      return;
    }
    if (t.closest('[data-copy-email]')) { copyEmail(); return; }
    if (t.closest('[data-copy-email]') === null && t.closest('[data-email]')) { e.preventDefault(); copyEmail(); return; }
    if (t.closest('[data-key]')) return; // keypad is wired per-window
    // Click on the dark desktop clears selection & closes the start menu.
    if (!t.closest('.win') && !t.closest('.os-startmenu') && !t.closest('.os-taskbar') && !t.closest('.desk-icon')) {
      closeStartMenu();
      for (const el of root.querySelectorAll('.desk-icon.is-sel')) el.classList.remove('is-sel');
    }
  });

  root.addEventListener('keydown', (e) => {
    if (!state.open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (state.booting) { finishBoot(); return; }
      if (state.startOpen) { closeStartMenu(); return; }
      const shut = [...wins.values()].find((w) => w.base === 'shutdown');
      if (shut) { closeWin(shut); return; }
      requestClose();
      return;
    }
    if (e.key === 'Tab') {
      // keep focus cycling inside the overlay naturally; nothing to trap beyond it
      e.stopPropagation();
    }
  });

  els.crt.addEventListener('pointerdown', (e) => {
    if (!state.open) return;
    if (state.booting) { finishBoot(); return; }
    if (e.target === els.crt || e.target === els.desktop || e.target === els.windows) {
      closeStartMenu();
      if (state.active) { state.active.classList.remove('is-active'); state.active = null; updateTasks(); }
    }
  });

  // ── Boot / power ───────────────────────────────────────────────────────────
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runBoot() {
    const token = ++state.bootToken;
    state.booting = true;
    clearTimeout(timer);
    els.desktop.hidden = true;
    els.boot.hidden = false;
    els.boot.innerHTML = '<div class="boot-lines" data-boot-lines></div><div class="boot-bar"><i data-boot-bar></i></div><p class="boot-skip">click anywhere to skip</p>';
    els.crt.classList.remove('is-on');
    void els.crt.offsetWidth;
    els.crt.classList.add('is-on');
    const full = !getReducedMotion();
    const lines = [
      ['HAZIQVISION BIOS v4.04 — (C) 1998 Ashgrove Systems', 0],
      ['Main Processor : ASHGROVE 486DX2, 66 MHz', 130],
      ['Memory Test   : 65536K OK', 110],
      ['Detecting IDE Primary Master  ... HX-404 QUANTUM 4.3GB', 150],
      ['Detecting IDE Primary Slave   ... None', 90],
      ['Detecting Sound Card          ... ESS AudioDrive', 100],
      ['Starting HAZIQ.OS 98', 220],
      ['', 60],
      ['  Saturday 17 October — 03:07 AM', 160],
      ['  Backup node HX-404 ......... MOUNTED', 130],
      ['  Last upload ................. 100%', 150],
      ['  Loading desktop', 280],
    ];
    const linesEl = els.boot.querySelector('[data-boot-lines]');
    for (const [text, delay] of lines) {
      if (state.bootToken !== token) return;
      if (full) await sleep(delay);
      if (text) { const d = document.createElement('div'); d.textContent = text; linesEl.appendChild(d); }
    }
    if (state.bootToken !== token) return;
    const bar = els.boot.querySelector('[data-boot-bar]');
    if (bar) { bar.style.transition = full ? 'width 420ms linear' : 'none'; bar.style.width = '100%'; }
    if (full) await sleep(460);
    if (state.bootToken !== token) return;
    finishBoot();
  }

  let pendingApp = null;
  function finishBoot() {
    state.bootToken++;
    state.booting = false;
    state.booted = true;
    els.boot.hidden = true;
    els.desktop.hidden = false;
    els.crt.classList.remove('is-on');
    updateClock();
    if (pendingApp) { const a = pendingApp; pendingApp = null; openApp(a); }
    else if (!wins.size && false) openApp('portfolio');
  }

  function open({ app = 'portfolio' } = {}) {
    if (state.open) { if (app && state.booted) openApp(app); return; }
    state.open = true;
    state.caseUnlocked = getCaseUnlocked();
    root.querySelector('.os').hidden = false;
    root.classList.add('is-open');
    document.body.classList.add('os-open');
    updateClock();
    if (!state.booted) {
      pendingApp = app;
      runBoot();
    } else {
      els.desktop.hidden = false;
      els.crt.classList.remove('is-on');
      void els.crt.offsetWidth;
      els.crt.classList.add('is-on');
      // A fresh desktop each visit: close old windows, then open the requested app.
      for (const w of [...wins.values()]) closeWin(w, true);
      openApp(app);
    }
  }

  function restartOS() {
    for (const w of [...wins.values()]) closeWin(w, true);
    state.booted = false;
    pendingApp = 'portfolio';
    els.startmenu.hidden = true;
    state.startOpen = false;
    runBoot();
  }

  function requestClose() {
    if (!state.open) return;
    state.bootToken++;
    state.booting = false;
    state.open = false;
    closeStartMenu();
    root.classList.remove('is-open');
    document.body.classList.remove('os-open');
    els.overlay.hidden = true;
    if (audio) { audio.uiClose(); }
    onClose();
  }

  function isOpen() { return state.open; }
  function activeApp() { const w = topWin(); return w ? w.id : null; }
  function windowIds() { return [...wins.values()].filter((w) => !w.minimized).map((w) => w.id); }

  return {
    open, requestClose, isOpen, unlockCase, submitCode, openApp, activeApp, windowIds,
    get caseUnlocked() { return state.caseUnlocked; },
  };
}
