// End-to-end playthrough of ROOM 404 driven with real mouse/keyboard input.
// Software WebGL (SwiftShader) is slow, so the test runs with the game's own
// Low quality setting + reduced motion, and pointer lock is declined so mouse
// look uses the built-in click-and-drag fallback instead of capturing the cursor.
//
//   npm run build && npm run test:e2e
//
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { portfolio } from '../src/portfolio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'reports', 'e2e');
const PORT = Number(process.env.E2E_PORT || 4179);
const BASE = `http://127.0.0.1:${PORT}/`;
const VIEW = { width: 960, height: 600 };
const EYE = 1.62;
const SENS = 0.0021; // rad per pixel at sensitivity 1.0

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.rmSync(path.join(OUT, f));

const steps = [];
let failed = false;
function check(name, ok, detail = '') {
  steps.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 300) });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${String(detail).slice(0, 160)}` : ''}`);
  if (!ok) failed = true;
  return Boolean(ok);
}
function section(title) { console.log(`\n▸ ${title}`); }

// ── Preview server ──────────────────────────────────────────────────────────
async function waitForServer(url, timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return true; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    console.log('dist/ missing — building first…');
    const { execFileSync } = await import('node:child_process');
    execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], { cwd: ROOT, stdio: 'inherit' });
  }
  const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' });
  process.on('exit', () => { try { server.kill(); } catch { /* ignore */ } });

  if (!(await waitForServer(BASE))) throw new Error('preview server did not start on ' + BASE);

  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const t0 = Date.now();
  const consoleErrors = [];
  page.on('pageerror', (e) => { consoleErrors.push(e.message); console.log('  [pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { consoleErrors.push(m.text()); console.log('  [console.error]', m.text()); } });

  await page.addInitScript(() => {
    try {
      localStorage.setItem('room404:settings:v1', JSON.stringify({ volume: 0.35, sensitivity: 1, quality: 'low', reducedMotion: true }));
    } catch { /* ignore */ }
    // Declining pointer lock exercises the game's drag-to-look fallback.
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new DOMException('Pointer lock disabled for automated play', 'NotAllowedError'));
  });

  const cdp = await ctx.newCDPSession(page);
  async function shot(name) {
    // Software WebGL frames are slow; let the page present two fresh frames so
    // DOM overlays (which animate in) are actually in the captured picture.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))).catch(() => {});
    await page.waitForTimeout(260);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  }

  const S = () => page.evaluate(() => window.__room404.getState());
  const sleep = (ms) => page.waitForTimeout(ms);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const round = (v, n = 2) => Number(v.toFixed(n));

  async function waitState(pred, ms = 15000, label = 'state') {
    const t = Date.now();
    let last;
    while (Date.now() - t < ms) {
      last = await S();
      if (pred(last)) return last;
      await sleep(80);
    }
    throw new Error(`Timed out waiting for ${label}. Last state: ${JSON.stringify({ phase: last?.phase, prompt: last?.prompt, player: last?.player, osApp: last?.osApp })}`);
  }

  // One click-and-drag look gesture on the canvas (dx,dy in CSS pixels).
  async function drag(dx, dy) {
    const cx = VIEW.width / 2, cy = VIEW.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 5 });
    await page.mouse.up();
    await sleep(70);
  }

  // Drag the mouse until the crosshair points at a world position.
  async function aimAt(tx, ty, tz) {
    for (let i = 0; i < 16; i++) {
      const s = await S();
      const dx = tx - s.player.x, dy = ty - EYE, dz = tz - s.player.z;
      const yawT = Math.atan2(-dx, -dz);
      const pitchT = Math.atan2(dy, Math.hypot(dx, dz));
      const dyaw = wrap(yawT - s.player.yaw);
      const dpitch = pitchT - s.player.pitch;
      if (Math.abs(dyaw) < 0.014 && Math.abs(dpitch) < 0.018) return;
      const px = clamp(-dyaw / (SENS * s.settings.sensitivity), -360, 360);
      const py = clamp(-dpitch / (SENS * s.settings.sensitivity), -190, 190);
      if (Math.abs(px) < 1 && Math.abs(py) < 1) return;
      await drag(Math.round(px), Math.round(py));
    }
  }

  // Hold W, steering toward (tx,tz) with mouse drags, until we arrive.
  async function walkTo(tx, tz, label = '') {
    let last = null;
    for (let i = 0; i < 60; i++) {
      const s = await S();
      last = s;
      const dx = tx - s.player.x, dz = tz - s.player.z, d = Math.hypot(dx, dz);
      if (d < 0.09) return s;
      await aimAt(tx, EYE, tz);
      const hold = clamp(Math.round(d * 850), 120, 1500);
      await page.keyboard.down('KeyW');
      await sleep(hold);
      await page.keyboard.up('KeyW');
      await sleep(160);
      const s2 = await S();
      if (Math.hypot(tx - s2.player.x, tz - s2.player.z) < 0.16) return s2;
    }
    throw new Error(`walkTo ${label} (${tx}, ${tz}) stalled at (${last.player.x}, ${last.player.z})`);
  }

  async function faceHotspot(id, aimPoint, stand) {
    await walkTo(stand[0], stand[1], id);
    await aimAt(aimPoint[0], aimPoint[1], aimPoint[2]);
    for (let i = 0; i < 26; i++) {
      const s = await S();
      if (s.prompt?.id === id) return s.prompt;
      if (i === 12) await aimAt(aimPoint[0], aimPoint[1], aimPoint[2]);
      await sleep(140);
    }
    const s = await S();
    throw new Error(`crosshair never locked onto "${id}" (prompt=${JSON.stringify(s.prompt)}, player=${JSON.stringify(s.player)})`);
  }

  const pressE = async () => { await page.keyboard.press('KeyE'); await sleep(140); };
  const closeInspect = async () => {
    await page.keyboard.press('Escape');
    await sleep(220);
    const s = await S();
    if (s.phase !== 'playing') throw new Error(`inspect overlay did not close (phase=${s.phase})`);
  };
  async function clickDeskIcon(app) {
    const icon = page.locator(`[data-testid="desk-icon-${app}"]`);
    await icon.click(); // selects
    await icon.click(); // opens (double-click also works)
    await sleep(260);
  }
  async function closeActiveWindow() {
    const btn = page.locator('.win.is-active [data-win-close]').first();
    if (await btn.count()) { await btn.click(); await sleep(180); }
  }
  async function closeAllWindows() {
    // Always close the top-most (active) window; lower ones can be covered by it.
    for (let i = 0; i < 14; i++) {
      const btn = page.locator('.win.is-active [data-win-close]').first();
      if (!(await btn.count())) break;
      await btn.click();
      await sleep(160);
    }
  }

  try {
    // ── 1. Boot + title ─────────────────────────────────────────────────────
    section('Boot & title screen');
    const tBoot = Date.now();
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__room404?.getState().ready === true, null, { timeout: 120000 });
    console.log(`  booted in ${((Date.now() - tBoot) / 1000).toFixed(1)}s`);
    let st = await S();
    check('game reports ready', st.ready === true);
    check('starts on the title screen', st.phase === 'title');
    check('title screen is visible', await page.locator('#title').isVisible());
    check('portrait of the room rendered', await page.evaluate(() => { const c = document.querySelector('#scene'); return c.width > 0 && c.height > 0; }));
    await shot('01-title');

    // Settings + how-to panels open from real clicks.
    await page.click('#btn-title-settings');
    await sleep(150);
    check('title settings panel opens', await page.locator('[data-settings-slot="title"] .settings').isVisible());
    check('Low quality setting was loaded from storage', (await S()).settings.quality === 'low');
    await page.click('#btn-howto');
    await sleep(150);
    check('how-to-play panel replaces settings', await page.locator('#title-controls').isVisible() && !(await page.locator('[data-settings-slot="title"] .settings').isVisible()));
    await page.click('#btn-howto');
    await sleep(120);

    // ── 2. Enter the room ───────────────────────────────────────────────────
    section('Enter Room 404 — HUD, pause, hints, flashlight');
    await page.click('[data-testid="start-game"]');
    st = await waitState((s) => s.phase === 'playing', 15000, 'playing phase');
    check('Enter Room 404 starts the game', st.phase === 'playing');
    check('HUD is visible and title is hidden', await page.locator('#hud').isVisible() && !(await page.locator('#title').isVisible()));
    check('objective starts as the mystery', /Find out what happened in Room 404/i.test(st.objectiveText), st.objectiveText);
    check('clue counter shows 0/4', (await page.locator('[data-testid="clue-count"]').textContent()).trim() === 'CLUES 0/4');
    check('clock reads 03:07 AM', (await page.locator('#hud-clock').textContent()).trim() === '03:07 AM');
    await shot('02-room-start');

    await page.keyboard.press('KeyH');
    await sleep(200);
    st = await S();
    check('H gives a hint and counts it', st.hintsUsed === 1 && st.phase === 'playing', `hintsUsed=${st.hintsUsed}`);
    check('hint toast is shown', (await page.locator('#toasts .toast').count()) > 0);

    await page.keyboard.press('KeyF');
    await sleep(200);
    st = await S();
    check('F toggles the flashlight on', st.flags.flashlightOn === true && await page.locator('#flashlight-state').isVisible());
    await page.keyboard.press('KeyF');
    await sleep(200);
    check('F toggles the flashlight off again', (await S()).flags.flashlightOn === false);

    await page.keyboard.press('Escape');
    st = await waitState((s) => s.phase === 'paused', 5000, 'pause');
    check('Esc pauses the game', st.phase === 'paused' && await page.locator('#pause').isVisible());
    check('pause menu shows settings', await page.locator('[data-settings-slot="pause"] .settings').isVisible());
    await shot('03-pause');
    await page.click('#btn-resume');
    await waitState((s) => s.phase === 'playing', 5000, 'resume');

    // Case notes before any clues.
    await page.keyboard.press('Tab');
    await sleep(250);
    check('Tab opens case notes', await page.locator('#journal').isVisible());
    check('journal lists four unfound clues', (await page.locator('#journal-body .clue:not(.is-found)').count()) === 4);
    await page.keyboard.press('Tab');
    await sleep(250);
    check('Tab closes case notes', (await S()).phase === 'playing');

    // ── 3. The four clues ───────────────────────────────────────────────────
    section('Clue 1 — the alarm clock (dresser, left front)');
    const pClock = await faceHotspot('clock', [-2.68, 1.03, 2.08], [-1.75, 1.6]);
    await pressE();
    st = await waitState((s) => s.phase === 'overlay', 6000, 'clock overlay');
    check('crosshair prompt offers the alarm clock', pClock.label.includes('clock'), pClock.label);
    check('clock inspect overlay opens', await page.locator('#inspect[data-inspect="clock"]').isVisible());
    check('reading the clock logs the clue', st.clues.clock === true);
    check('overlay shows the frozen 3:07 time', /3:07/.test(await page.locator('#inspect-body').innerText()));
    await shot('04-inspect-clock');
    await closeInspect();

    section('Clue 2 — the answering machine (dresser, left)');
    await faceHotspot('voicemail', [-2.62, 1.03, 1.5], [-1.7, 1.45]);
    await pressE();
    st = await waitState((s) => s.phase === 'overlay', 6000, 'voicemail overlay');
    check('voicemail inspect overlay opens', await page.locator('#inspect[data-inspect="voicemail"]').isVisible());
    check('playing the tape logs the clue', st.clues.voicemail === true);
    check('tape starts playing', await page.locator('[data-tape].is-playing').count() === 1);
    await page.waitForFunction(() => document.querySelectorAll('#inspect-body .tape-line.is-on').length === 6, null, { polling: 100, timeout: 20000 });
    check('all six transcript lines reveal', (await page.locator('#inspect-body .tape-line.is-on').count()) === 6);
    const tapeText = await page.locator('#inspect-body .tape-lines').innerText();
    check('voicemail gives the code riddle', /time I stopped/.test(tapeText) && /room that swallowed me/i.test(tapeText));
    await page.waitForFunction(() => document.querySelector('[data-tape-state]')?.textContent === 'MESSAGE ENDED', null, { polling: 100, timeout: 8000 }).catch(() => {});
    check('tape reaches end-of-message state', await page.locator('[data-tape-state]').innerText() === 'MESSAGE ENDED');
    await shot('05-inspect-voicemail');
    await closeInspect();

    section('Clue 3 — the corkboard (between window and desk)');
    await faceHotspot('corkboard', [-0.08, 1.72, -2.62], [-0.08, -0.7]);
    await pressE();
    st = await waitState((s) => s.phase === 'overlay', 6000, 'corkboard overlay');
    check('corkboard inspect overlay opens', await page.locator('#inspect[data-inspect="corkboard"]').isVisible());
    check('reading the missing flyer logs the clue', st.clues.flyer === true);
    const boardText = await page.locator('#inspect-body').innerText();
    check('flyer names Room 404 and 3:07 AM', /Room 404/.test(boardText) && /3:07/.test(boardText));
    await shot('06-inspect-corkboard');
    await closeInspect();

    section('Clue 4 — the desk drawer note (right pedestal)');
    await faceHotspot('drawer', [2.68, 0.56, -1.74], [2.4, -0.5]);
    await pressE();
    st = await waitState((s) => s.phase === 'overlay', 6000, 'note overlay');
    check('desk drawer slides open', st.flags.drawerOpen === true);
    check('note inspect overlay opens', await page.locator('#inspect[data-inspect="note"]').isVisible());
    check('reading the note logs the clue', st.clues.note === true);
    const noteText = await page.locator('#inspect-body').innerText();
    check('note points to Case File 404 and 3:08', /CASE FILE 404/i.test(noteText) && /3:08/.test(noteText));
    await shot('07-inspect-note');
    await closeInspect();
    st = await S();
    check('all four clues are logged', Object.values(st.clues).every(Boolean));
    check('objective advances to Case File 404', /case file 404/i.test(st.objectiveText), st.objectiveText);

    await page.keyboard.press('Tab');
    await sleep(250);
    check('journal now shows four found clues', (await page.locator('#journal-body .clue.is-found').count()) === 4);
    check('journal shows the four-digit code riddle', /TIME \+ ROOM/.test(await page.locator('#journal-body').innerText()));
    await shot('08-journal-four-clues');
    await page.locator('#journal-close').click();
    await sleep(250);

    // ── 4. The computer: HAZIQ.OS 98 ────────────────────────────────────────
    section('The CRT — booting HAZIQ.OS 98');
    await faceHotspot('pc', [1.5, 1.12, -2.05], [1.0, -1.0]);
    await pressE();
    st = await waitState((s) => s.phase === 'os' && s.osOpen, 6000, 'OS open');
    check('E on the CRT opens HAZIQ.OS 98', st.phase === 'os' && st.osOpen === true);
    check('OS overlay is visible', await page.locator('[data-testid="os-overlay"]').isVisible());
    await page.waitForSelector('[data-desktop]:not([hidden])', { timeout: 15000 });
    st = await waitState((s) => s.osApp === 'portfolio', 8000, 'portfolio window');
    check('desktop boots into My Portfolio', st.osApp === 'portfolio');
    check('portfolio window shows the owner name', (await page.locator('.win--portfolio').innerText()).includes(portfolio.owner.name));
    await sleep(250);
    await shot('09-os-portfolio');

    const pfBody = page.locator('.win--portfolio .win__body');
    await pfBody.evaluate((elm) => { elm.scrollTop = 380; });
    await sleep(150);
    check('portfolio lists selected work', (await page.locator('.win--portfolio .pf-card').count()) === portfolio.projects.length, `${await page.locator('.win--portfolio .pf-card').count()} cards`);
    await shot('10-os-portfolio-work');
    await pfBody.evaluate((elm) => { elm.scrollTop = 900; });
    await sleep(150);
    await shot('11-os-portfolio-timeline');

    section('Portfolio apps — projects, case study, navigation');
    await page.locator('.win--portfolio [data-open="projects"]').first().click();
    st = await waitState((s) => s.osApp === 'projects', 5000, 'projects window');
    check('View projects opens the Projects window', st.osApp === 'projects');
    check('all projects are listed', (await page.locator('.win--projects .proj-tile').count()) === portfolio.projects.length);
    await sleep(200);
    await shot('12-os-projects');
    await page.locator('.win--projects .proj-tile').first().click();
    st = await waitState((s) => (s.osApp || '').startsWith('project:'), 5000, 'project detail');
    check('a project tile opens its case study', st.osApp === `project:${portfolio.projects[0].id}`, st.osApp);
    check('case study shows highlights and navigation', (await page.locator('.win--project .proj-highlights li').count()) >= 2 && (await page.locator('.win--project .proj-nav .os-btn').count()) >= 3);
    await sleep(200);
    await shot('13-os-case-study');
    // Next project via the real nav button, then back to all projects.
    const projBody = page.locator('.win--project .win__body');
    await projBody.evaluate((elm) => { elm.scrollTop = elm.scrollHeight; });
    await sleep(150);
    await page.locator('.win--project .proj-nav [data-open^="project:"]').last().click();
    st = await waitState((s) => s.osApp === `project:${portfolio.projects[1].id}`, 5000, 'next project');
    check('next-project button moves to the next case study', st.osApp === `project:${portfolio.projects[1].id}`, st.osApp);
    await closeAllWindows();
    check('closing windows empties the taskbar', (await page.locator('.task').count()) === 0);

    section('Terminal');
    await clickDeskIcon('terminal');
    st = await waitState((s) => s.osApp === 'terminal', 5000, 'terminal');
    check('desktop icon opens Terminal', st.osApp === 'terminal' && await page.locator('.win--terminal').isVisible());
    const term = page.locator('.win--terminal [data-term-input]');
    await term.click();
    await page.keyboard.type('help');
    await page.keyboard.press('Enter');
    await page.keyboard.type('about');
    await page.keyboard.press('Enter');
    await sleep(200);
    const termOut = await page.locator('.win--terminal [data-term-out]').innerText();
    check('terminal HELP lists commands', /PORTFOLIO COMMANDS/.test(termOut) && /unlock <code>/.test(termOut));
    check('terminal ABOUT prints the owner bio', termOut.includes(portfolio.owner.name) && termOut.includes('Type PROJECTS or CONTACT'));
    await shot('14-os-terminal');
    // `exit` stands up from the desk through the OS's own close path.
    await page.keyboard.type('clues');
    await page.keyboard.press('Enter');
    await sleep(200);
    check('terminal CLUES lists the four logged leads', /\[x\]/.test(await page.locator('.win--terminal [data-term-out]').innerText()) && !/\[ \] \?\?\?/.test(await page.locator('.win--terminal [data-term-out]').innerText()));
    await closeAllWindows();

    section('Case File 404 — wrong code, then the real one');
    await clickDeskIcon('casefile');
    st = await waitState((s) => s.osApp === 'casefile', 5000, 'case file window');
    check('desktop icon opens Case File 404', st.osApp === 'casefile');
    check('case file starts locked', await page.locator('[data-testid="case-locked"]').isVisible() && (await page.locator('[data-testid="case-unlocked"]').count()) === 0);
    check('case file shows the clues collected so far', (await page.locator('.win--casefile .case-dots i.on').count()) === 4);
    await shot('15-os-casefile-locked');

    // Wrong code first, typed with the real keyboard.
    const codeInput = page.locator('[data-testid="case-code"]');
    await codeInput.click();
    await page.keyboard.type('0000');
    await page.locator('[data-testid="case-submit"]').click();
    await sleep(250);
    st = await S();
    check('a wrong code is rejected', st.flags.wrongCodes === 1 && st.flags.caseUnlocked === false);
    const msgWrong = await page.locator('[data-case-msg]').innerText();
    check('wrong code shows ACCESS DENIED', /ACCESS DENIED/.test(msgWrong), msgWrong);
    check('code input clears after a wrong attempt', (await codeInput.inputValue()) === '');
    await shot('16-os-casefile-denied');

    // Right code through the on-screen keypad.
    for (const key of ['3', '0', '7', '4']) { await page.locator(`.win--casefile [data-key="${key}"]`).click(); await sleep(40); }
    check('keypad fills the four-digit input', (await codeInput.inputValue()) === '3074', await codeInput.inputValue());
    await page.locator('[data-testid="case-submit"]').click();
    await sleep(400);
    st = await S();
    check('3074 unlocks the case file', st.flags.caseUnlocked === true && st.osCaseUnlocked === true);
    check('unlocking releases the door deadbolt', st.flags.doorUnlocked === true);
    check('objective becomes leaving the room', st.objective === 'door', st.objectiveText);
    check('case file window re-renders as unlocked', await page.locator('[data-testid="case-unlocked"]').isVisible());
    check('recovered log lines are shown', (await page.locator('[data-testid="case-log"] .log-line').count()) === portfolio.caseFile.log.length, `${await page.locator('[data-testid="case-log"] .log-line').count()}/${portfolio.caseFile.log.length}`);
    const unlockedText = await page.locator('[data-testid="case-unlocked"]').innerText();
    check('recovered letter reveals the twist', unlockedText.includes(portfolio.caseFile.goodbyeTitle) || /backup/i.test(unlockedText));
    check('OS clock ticks to 3:08 AM', (await page.locator('[data-testid="os-clock"]').innerText()).trim() === '3:08 AM', await page.locator('[data-testid="os-clock"]').innerText());
    await sleep(900); // let the log lines animate in
    await shot('17-os-casefile-unlocked');
    await page.locator('.win--casefile .win__body').evaluate((elm) => { elm.scrollTop = elm.scrollHeight * 0.55; });
    await sleep(150);
    await shot('18-os-casefile-letter');

    section('Remaining desktop apps');
    await closeAllWindows();
    for (const [app, sel, label] of [
      ['contact', '.win--contact .contact-email', 'Contact'],
      ['readme', '.win--readme .readme-pre', 'ReadMe.txt'],
      ['computer', '.win--computer .drives', 'My Computer'],
      ['bin', '.win--bin .bin-list', 'Recycle Bin'],
    ]) {
      await clickDeskIcon(app);
      await waitState((s) => s.osApp === app, 5000, app);
      const okVisible = await page.locator(sel).first().isVisible().catch(() => false);
      check(`${label} opens from its desktop icon`, okVisible);
      if (app === 'contact') {
        const txt = await page.locator('.win--contact').innerText();
        check('contact window shows editable demo email + socials', txt.includes(portfolio.contact.email) && txt.includes(portfolio.contact.socials[0].handle));
        await shot('19-os-contact');
        await page.locator('.win--contact [data-copy-email]').click();
        await sleep(200);
        check('copy-email button gives feedback', (await page.locator('.os-toast.is-on').count()) === 1);
      }
      if (app === 'readme') { await shot('20-os-readme'); }
      await closeActiveWindow();
    }

    section('Return to the room');
    await page.locator('[data-testid="os-start"]').click();
    await sleep(200);
    check('Start opens the Start menu', await page.locator('[data-startmenu]').isVisible());
    await shot('21-os-startmenu');
    await page.locator('[data-menu-action="return"]').click();
    st = await waitState((s) => s.phase === 'playing' && s.osOpen === false, 6000, 'back in room');
    check('Start ▸ Return to Room 404 closes the OS', st.phase === 'playing' && !(await page.locator('[data-testid="os-overlay"]').isVisible()));
    check('HUD clock is now 03:08 AM', (await page.locator('#hud-clock').textContent()).trim() === '03:08 AM');
    check('deadbolt toast/subtitle announces the unlock', /deadbolt/i.test(await page.locator('#subtitle').innerText()));
    await shot('22-room-unlocked');

    // ── 5. Leave through the door ───────────────────────────────────────────
    section('Open the door — ending');
    await faceHotspot('door', [0.55, 1.2, 2.68], [0.55, 1.4]);
    await pressE();
    st = await waitState((s) => s.phase === 'ending', 8000, 'ending phase');
    check('E on the unlocked door starts the ending', st.phase === 'ending');
    check('ending is recorded in state', st.flags.endingSeen === true);
    await page.waitForSelector('#ending:not([hidden])', { timeout: 8000 });
    await sleep(400);
    check('ending card is visible', await page.locator('#ending').isVisible());
    const endingText = await page.locator('#ending').innerText();
    check('ending carries the recovered goodbye', endingText.includes(portfolio.caseFile.goodbyeTitle) || /backup/i.test(endingText));
    check('ending shows run stats (4/4 clues)', /4\/4/.test(await page.locator('[data-testid="ending-stats"]').innerText()));
    const endStats = await page.locator('[data-testid="ending-stats"]').innerText();
    check('stats include time, hints and wrong codes', /TIME INSIDE/i.test(endStats) && /\b1\s*HINTS USED/i.test(endStats) && /\b1\s*WRONG CODES/i.test(endStats), endStats.replace(/\s+/g, ' '));
    await shot('23-ending');

    section('Play again resets the room');
    await page.locator('#btn-replay').click();
    st = await waitState((s) => s.phase === 'playing' && s.clues.note === false && s.flags.caseUnlocked === false, 8000, 'replay');
    check('Play again restarts with a clean state', st.phase === 'playing' && !st.flags.doorUnlocked && st.flags.wrongCodes === 0 && st.hintsUsed === 0);
    check('player is back at the spawn point', Math.abs(st.player.x - 0.1) < 0.02 && Math.abs(st.player.z - 1.9) < 0.02, JSON.stringify(st.player));
    check('HUD clock is 03:07 AM again', (await page.locator('#hud-clock').textContent()).trim() === '03:07 AM');

    section('No runtime errors');
    check('no uncaught page errors or console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  } catch (err) {
    failed = true;
    console.error('\n✗ E2E aborted:', err.message);
    steps.push({ name: 'fatal', ok: false, detail: err.message });
    try { await shot('99-failure'); } catch { /* ignore */ }
    try { console.error('state at failure:', JSON.stringify(await S())); } catch { /* ignore */ }
  } finally {
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const passed = steps.filter((s) => s.ok).length;
    const summary = { when: new Date().toISOString(), seconds: Number(secs), passed, failed: steps.length - passed, steps };
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
    console.log(`\n${failed ? 'FAILED' : 'PASSED'} — ${passed}/${steps.length} checks in ${secs}s. Report: reports/e2e/report.json`);
    await browser.close();
    server.kill();
    process.exit(failed ? 1 : 0);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
