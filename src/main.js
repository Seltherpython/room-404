// ROOM 404 — The Last Upload. Boots the three.js room, the HUD, the inspect
// overlays, the journal and HAZIQ.OS 98, then runs the first-person loop.
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
import '@fontsource/vt323/400.css';
import './style.css';
import './os/os.css';

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { buildWorld, ROOM, COLLIDERS, PLAYER_START } from './room/world.js';
import { portfolio } from './portfolio.js';
import { GameAudio } from './audio.js';
import { createOS } from './os/os.js';
import * as L from './game/logic.js';
import {
  noteInspectHTML, clockInspectHTML, voicemailInspectHTML, corkboardInspectHTML, posterInspectHTML,
  VOICEMAIL_DURATION, journalHTML, endingHTML,
} from './game/inspect.js';

// ── Small helpers & DOM ─────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

const el = {
  loading: $('#loading'), loadingFill: $('#loading-fill'), loadingStatus: $('#loading-status'),
  title: $('#title'), btnStart: $('#btn-start'), btnHowto: $('#btn-howto'), btnTitleSettings: $('#btn-title-settings'),
  titleMore: $('#title-more'), titleControls: $('#title-controls'),
  hud: $('#hud'), hudClock: $('#hud-clock'), objectiveBox: $('.hud-objective'), objectiveText: $('#objective-text'), clueCount: $('#clue-count'),
  hudJournal: $('#btn-hud-journal'), hudHint: $('#btn-hud-hint'), flashChip: $('#flashlight-state'),
  crosshair: $('#crosshair'), prompt: $('#prompt'), promptText: $('#prompt-text'), hudFoot: $('.hud-foot'), lockHint: $('#lock-hint'),
  toasts: $('#toasts'), subtitle: $('#subtitle'), fxFlash: $('#fx-flash'),
  inspect: $('#inspect'), inspectCard: $('#inspect .inspect-card'), inspectBody: $('#inspect-body'), inspectClose: $('#inspect-close'),
  journal: $('#journal'), journalCard: $('#journal .journal-card'), journalBody: $('#journal-body'), journalClose: $('#journal-close'),
  pause: $('#pause'), pauseSub: $('#pause-sub'), btnResume: $('#btn-resume'), btnPauseRestart: $('#btn-pause-restart'), btnPauseTitle: $('#btn-pause-title'),
  ending: $('#ending'), endingBody: $('#ending-body'), btnReplay: $('#btn-replay'), btnEndingTitle: $('#btn-ending-title'),
  osRoot: $('#os-root'), canvas: $('#scene'),
};

// ── Settings (persisted in localStorage) ────────────────────────────────────
const SETTINGS_KEY = 'room404:settings:v1';
const DEFAULT_SETTINGS = { volume: 0.8, sensitivity: 1.0, quality: 'high', reducedMotion: false };
const settings = { ...DEFAULT_SETTINGS };
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    if (Number.isFinite(saved.volume)) settings.volume = clamp(saved.volume, 0, 1);
    if (Number.isFinite(saved.sensitivity)) settings.sensitivity = clamp(saved.sensitivity, 0.2, 2);
    if (saved.quality === 'high' || saved.quality === 'low') settings.quality = saved.quality;
    settings.reducedMotion = Boolean(saved.reducedMotion);
  }
} catch { /* first run or storage blocked */ }

function settingsMarkup() {
  return `
    <div class="settings">
      <h2>Settings</h2>
      <label class="setting"><span>Master volume <b data-val="volume">${Math.round(settings.volume * 100)}%</b></span>
        <input type="range" data-setting="volume" min="0" max="100" step="1" value="${Math.round(settings.volume * 100)}" aria-label="Master volume" /></label>
      <label class="setting"><span>Mouse sensitivity <b data-val="sensitivity">${Math.round(settings.sensitivity * 100)}%</b></span>
        <input type="range" data-setting="sensitivity" min="30" max="200" step="5" value="${Math.round(settings.sensitivity * 100)}" aria-label="Mouse sensitivity" /></label>
      <label class="setting"><span>Graphics quality</span>
        <select data-setting="quality" aria-label="Graphics quality">
          <option value="high"${settings.quality === 'high' ? ' selected' : ''}>High — full shadows, bloom and film grain</option>
          <option value="low"${settings.quality === 'low' ? ' selected' : ''}>Low — faster on older GPUs</option>
        </select></label>
      <label class="setting setting--check"><input type="checkbox" data-setting="reducedMotion"${settings.reducedMotion ? ' checked' : ''} />
        <span>Reduce flashing and motion (lightning pulses, CRT flicker, glitch)</span></label>
      <p class="settings-note">Saved in this browser for next time.</p>
    </div>`;
}

function syncSettingsUI() {
  document.querySelectorAll('[data-setting]').forEach((input) => {
    const key = input.dataset.setting;
    if (key === 'volume') { input.value = String(Math.round(settings.volume * 100)); input.closest('.setting')?.querySelector('[data-val]')?.replaceChildren(`${Math.round(settings.volume * 100)}%`); }
    if (key === 'sensitivity') { input.value = String(Math.round(settings.sensitivity * 100)); input.closest('.setting')?.querySelector('[data-val]')?.replaceChildren(`${Math.round(settings.sensitivity * 100)}%`); }
    if (key === 'quality') input.value = settings.quality;
    if (key === 'reducedMotion') input.checked = settings.reducedMotion;
  });
  document.body.classList.toggle('reduce-motion', settings.reducedMotion);
}

function applySetting(key, raw) {
  if (key === 'volume') { settings.volume = clamp(Number(raw) / 100, 0, 1); audio.setMasterVolume(settings.volume); }
  else if (key === 'sensitivity') settings.sensitivity = clamp(Number(raw) / 100, 0.3, 2);
  else if (key === 'quality') settings.quality = raw === 'low' ? 'low' : 'high';
  else if (key === 'reducedMotion') settings.reducedMotion = Boolean(raw);
  // side effects on live systems
  if (key === 'volume') audio.setMasterVolume(settings.volume);
  if (key === 'reducedMotion' && world) world.setReducedFlash(settings.reducedMotion);
  if (key === 'quality') applyRendererQuality();
  syncSettingsUI();
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  updateHudFlags();
}

// ── Game state ──────────────────────────────────────────────────────────────
const audio = new GameAudio();
audio.setMasterVolume(settings.volume);
let game = L.createGameState();
let hintsUsed = 0;
let hintCycle = 0;
let pendingReturnToast = null;
let lastObjectiveText = '';
let lastClueLabel = '';
let ready = false;

const player = {
  x: PLAYER_START.x, z: PLAYER_START.z, yaw: PLAYER_START.yaw, pitch: PLAYER_START.pitch,
  vx: 0, vz: 0, bob: 0, speedRatio: 0,
};
const keys = new Set();
let pointerLocked = false;
let hadLock = false;
let dragLook = false;
let lockHintDismissed = false;
let lastPointer = { x: 0, y: 0 };
let shake = 0;
let endingT = 0;
let muted = false;
let fps = 0;

let world = null, renderer = null, camera = null, scene = null, composer = null, bloom = null, filmPass = null;

// ── OS ──────────────────────────────────────────────────────────────────────
const os = createOS({
  root: el.osRoot,
  audio,
  onClose: handleOsClosed,
  onAttemptCode: handleAttemptCode,
  getCaseUnlocked: () => game.flags.caseUnlocked,
  getClues: () => ({ ...game.clues }),
  getReducedMotion: () => settings.reducedMotion,
});

function handleAttemptCode(input) {
  const res = L.attemptCode(game, input);
  if (res.ok) {
    if (!res.already) {
      hintCycle = 0;
      world.setCaseUnlocked();
      world.setDoorUnlocked();
      audio.unlockLatch();
      audio.uiSuccess();
      updateHUD(true);
      pendingReturnToast = { text: 'The deadbolt just released. The case file is open. The door is behind you.', kind: 'success', ms: 6500 };
    }
  } else {
    audio.uiError();
  }
  return res;
}

function handleOsClosed() {
  if (game.phase !== 'os') return;
  audio.setOverlay(false);
  setPhase('playing');
  updateHUD(true);
  requestLock();
  if (pendingReturnToast) {
    const t = pendingReturnToast; pendingReturnToast = null;
    addToast(t.text, t.kind ?? '', t.ms ?? 5000);
    showSubtitle('The deadbolt just released. <b>The door is behind you.</b>', 5200);
  }
}

function openOS(app = 'portfolio') {
  if (game.phase !== 'playing') return;
  keys.clear(); player.vx = 0; player.vz = 0; dragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  setPrompt(null); el.lockHint.hidden = true;
  setPhase('os');
  audio.setOverlay(true);
  audio.uiOpen();
  os.open({ app });
}

// ── Toasts, subtitles, toggles ──────────────────────────────────────────────
function addToast(text, kind = '', ms = 4200) {
  if (!el.toasts) return;
  const d = document.createElement('div');
  d.className = `toast${kind ? ` toast--${kind}` : ''}`;
  d.textContent = text;
  el.toasts.appendChild(d);
  while (el.toasts.children.length > 4) el.toasts.firstElementChild.remove();
  setTimeout(() => { d.classList.add('is-out'); setTimeout(() => d.remove(), 320); }, ms);
}
function clearToasts() { el.toasts.replaceChildren(); }

let subtitleTimer = null, subtitleHideTimer = null;
function showSubtitle(html, ms = 4200) {
  clearTimeout(subtitleTimer); clearTimeout(subtitleHideTimer);
  el.subtitle.innerHTML = html;
  el.subtitle.hidden = false;
  el.subtitle.classList.remove('is-out');
  subtitleTimer = setTimeout(() => {
    el.subtitle.classList.add('is-out');
    subtitleHideTimer = setTimeout(() => { el.subtitle.hidden = true; }, 380);
  }, ms);
}
function hideSubtitle() { clearTimeout(subtitleTimer); clearTimeout(subtitleHideTimer); el.subtitle.hidden = true; }

function showHint({ silent = false } = {}) {
  const text = L.pickHint(game, hintCycle);
  hintCycle += 1;
  hintsUsed += 1;
  if (!silent) addToast(`HINT — ${text}`, 'hint', 8000);
  audio.uiClick();
  return text;
}

function toggleFlashlight() {
  const on = !game.flags.flashlightOn;
  game.flags.flashlightOn = on;
  world.setFlashlight(on);
  audio.flashlightClick();
  updateHudFlags();
  if (on) addToast('Flashlight on. It won’t wake anything that isn’t already awake.', '', 2600);
}

function updateHudFlags() {
  el.flashChip.hidden = !game.flags.flashlightOn;
  el.hudJournal.hidden = game.phase === 'os';
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  addToast(muted ? 'Sound muted (M)' : 'Sound unmuted (M)', '', 1800);
}

// ── HUD ─────────────────────────────────────────────────────────────────────
function updateHUD(force = false) {
  const obj = L.objectiveText(game);
  if (force || obj !== lastObjectiveText) {
    const changed = lastObjectiveText !== '' && obj !== lastObjectiveText;
    lastObjectiveText = obj;
    el.objectiveText.textContent = obj;
    hintCycle = 0;
    if (changed) { el.objectiveBox.classList.remove('is-pulse'); void el.objectiveBox.offsetWidth; el.objectiveBox.classList.add('is-pulse'); }
  }
  const n = L.clueCount(game);
  const clueLabel = `CLUES ${n}/${L.CLUE_ORDER.length}`;
  if (clueLabel !== lastClueLabel) { lastClueLabel = clueLabel; el.clueCount.textContent = clueLabel; }
  el.clueCount.classList.toggle('is-ready', L.hasCodeIngredients(game) && !game.flags.caseUnlocked);
  const unlocked = game.flags.caseUnlocked;
  el.hudClock.textContent = unlocked ? '03:08 AM' : '03:07 AM';
  el.hudClock.classList.toggle('is-308', unlocked);
  updateHudFlags();
}

function recordClue(id, toastText) {
  const isNew = L.recordClue(game, id);
  if (isNew) {
    updateHUD();
    audio.noteAdded();
    addToast(toastText ?? `Clue logged: ${L.CLUES[id].title}`, 'clue', 4600);
    if (L.hasCodeIngredients(game) && !game.flags.caseUnlocked) {
      addToast('You know the time and the room. The code has four digits.', 'hint', 6200);
    }
  }
}

// ── Phase & pointer lock ────────────────────────────────────────────────────
function setPhase(phase) {
  game.phase = phase;
  updateLockHint();
  updateHudFlags();
}
function updateLockHint() {
  el.lockHint.hidden = !(game.phase === 'playing' && !pointerLocked && !lockHintDismissed);
}
function dismissLockHint() { if (!lockHintDismissed) { lockHintDismissed = true; updateLockHint(); } }

function requestLock() {
  if (game.phase !== 'playing') return;
  try {
    const p = el.canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch { /* drag fallback stays available */ }
}

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === el.canvas;
  if (pointerLocked) { hadLock = true; dismissLockHint(); dragLook = false; }
  else {
    const wasLooking = hadLock;
    hadLock = false;
    if (wasLooking && game.phase === 'playing') pauseGame();
  }
  updateLockHint();
});

// ── Overlays: inspect / journal / pause / ending ────────────────────────────
let currentInspect = null;

function openInspect(html, { inspectId = '', onMount = null, onClose = null } = {}) {
  if (game.phase !== 'playing') return;
  keys.clear(); player.vx = 0; player.vz = 0; dragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  setPrompt(null); el.lockHint.hidden = true;
  setPhase('overlay');
  el.inspect.dataset.inspect = inspectId;
  el.inspectBody.innerHTML = html;
  el.inspect.classList.remove('hidden');
  el.inspect.hidden = false;
  el.inspectCard.scrollTop = 0;
  currentInspect = { onClose, cleanup: null };
  const cleanup = onMount?.();
  if (typeof cleanup === 'function') currentInspect.cleanup = cleanup;
}

function closeInspect() {
  if (el.inspect.hidden) return;
  const cur = currentInspect;
  currentInspect = null;
  try { cur?.onClose?.(); } catch { /* keep closing */ }
  try { cur?.cleanup?.(); } catch { /* keep closing */ }
  el.inspect.hidden = true;
  el.inspectBody.innerHTML = '';
  el.inspect.removeAttribute('data-inspect');
  if (game.phase === 'overlay' && el.journal.hidden) { setPhase('playing'); requestLock(); }
}

function showNote() {
  openInspect(noteInspectHTML(), { inspectId: 'note' });
  recordClue('note', 'Clue logged: Haziq’s note');
}
function showClock() {
  recordClue('clock', 'Clue logged: the clock stopped at 3:07 AM');
  openInspect(clockInspectHTML(), { inspectId: 'clock' });
}
function showCorkboard() {
  recordClue('flyer', 'Clue logged: the missing flyer — Room 404, 3:07 AM');
  openInspect(corkboardInspectHTML(), { inspectId: 'corkboard' });
}
function showPoster() {
  game.flags.posterLooked = true;
  openInspect(posterInspectHTML(), { inspectId: 'poster' });
}
function showVoicemail() {
  recordClue('voicemail', 'Clue logged: the last voicemail');
  let timers = [];
  const later = (fn, ms, repeat = false) => { const id = repeat ? setInterval(fn, ms) : setTimeout(fn, ms); timers.push([id, repeat]); };
  openInspect(voicemailInspectHTML(), {
    inspectId: 'voicemail',
    onMount: () => {
      const tape = el.inspectBody.querySelector('[data-tape]');
      const stateEl = el.inspectBody.querySelector('[data-tape-state]');
      const led = el.inspectBody.querySelector('[data-tape-led]');
      const status = el.inspectBody.querySelector('[data-tape-status]');
      const lines = [...el.inspectBody.querySelectorAll('.tape-line')];
      tape.classList.add('is-playing');
      world.setTapePlaying(true);
      audio.tapeStart();
      audio.tapeStatic(VOICEMAIL_DURATION / 1000);
      lines.forEach((ln) => later(() => {
        ln.classList.add('is-on');
        audio.tapeStatic(0.22);
        const spoken = ln.dataset.speak;
        if (spoken) audio.speak(spoken);
      }, Number(ln.dataset.at)));
      let ticks = 0;
      later(() => { ticks += 0.2; status.textContent = `REEL 1 · 0:${String(Math.min(9, Math.floor(ticks))).padStart(2, '0')} / 0:09`; }, 200, true);
      later(() => {
        tape.classList.remove('is-playing');
        stateEl.textContent = 'MESSAGE ENDED';
        led.classList.add('is-done');
        status.textContent = 'REEL 1 · END OF MESSAGE';
        world.setTapePlaying(false);
        audio.tapeStop();
      }, VOICEMAIL_DURATION);
      return () => {
        timers.forEach(([id, rep]) => (rep ? clearInterval(id) : clearTimeout(id)));
        timers = [];
        world.setTapePlaying(false);
        audio.tapeStop();
        audio.stopSpeaking();
      };
    },
  });
}

function renderJournal() {
  game.now = Date.now();
  el.journalBody.innerHTML = journalHTML(game, { elapsed: L.formatDuration(L.elapsedMs(game)), hintsUsed });
}

function openJournal() {
  if (game.phase !== 'playing') return;
  keys.clear(); player.vx = 0; player.vz = 0; dragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  setPrompt(null); el.lockHint.hidden = true;
  setPhase('overlay');
  renderJournal();
  el.journal.classList.remove('hidden');
  el.journal.hidden = false;
  el.journalCard.scrollTop = 0;
}

function closeJournal() {
  if (el.journal.hidden) return;
  el.journal.hidden = true;
  audio.uiClose();
  if (game.phase === 'overlay' && el.inspect.hidden) { setPhase('playing'); requestLock(); }
}

function toggleJournal() { if (el.journal.hidden) openJournal(); else closeJournal(); }

function pauseGame() {
  if (game.phase !== 'playing') return;
  keys.clear(); player.vx = 0; player.vz = 0; dragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  setPrompt(null); el.lockHint.hidden = true;
  el.pauseSub.textContent = game.flags.doorUnlocked ? 'It is 03:08 AM. The door is waiting.' : 'It is still 03:07 AM.';
  setPhase('paused');
  el.pause.classList.remove('hidden');
  el.pause.hidden = false;
  audio.uiClick();
}

function resumeGame() {
  if (game.phase !== 'paused') return;
  el.pause.hidden = true;
  audio.uiClick();
  setPhase('playing');
  requestLock();
}

// ── Starting, restarting, ending ────────────────────────────────────────────
function blurActive() { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }

function startRun() {
  audio.init();
  hideSubtitle(); clearToasts();
  game = L.createGameState();
  L.startGame(game);
  hintsUsed = 0; hintCycle = 0; pendingReturnToast = null; currentInspect = null;
  endingT = 0; shake = 0; lastObjectiveText = ''; lastClueLabel = ''; promptId = undefined; currentHotspot = null;
  Object.assign(player, { x: PLAYER_START.x, z: PLAYER_START.z, yaw: PLAYER_START.yaw, pitch: PLAYER_START.pitch, vx: 0, vz: 0, bob: 0, speedRatio: 0 });
  keys.clear(); dragLook = false; lockHintDismissed = false;
  world.reset(); world.setQuality(settings.quality); world.setReducedFlash(settings.reducedMotion);
  for (const node of [el.title, el.ending, el.pause, el.inspect, el.journal]) node.classList.add('hidden');
  el.ending.hidden = true; el.pause.hidden = true; el.inspect.hidden = true; el.journal.hidden = true; inspectHiddenReset();
  el.fxFlash.classList.remove('is-white', 'is-lightning'); el.fxFlash.style.opacity = '';
  el.hud.classList.remove('hidden');
  blurActive();
  setPhase('playing');
  updateHUD(true);
  audio.setOverlay(false);
  audio.uiOpen();
  showSubtitle('<b>03:07 AM.</b> The lock clicks shut behind you. The computer is still on.', 5200);
  setTimeout(() => {
    if (game.phase === 'playing' && !game.flags.caseUnlocked && !game.flags.pcUsed) {
      addToast('Walk up to the CRT on the desk and press E. The whole portfolio lives inside it.', '', 5600);
    }
  }, 2400);
  requestLock();
}
function inspectHiddenReset() { el.inspectBody.innerHTML = ''; el.inspect.removeAttribute('data-inspect'); }

function backToTitle() {
  audio.uiClose(); audio.stopSpeaking(); audio.setOverlay(false);
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear(); dragLook = false; player.vx = 0; player.vz = 0;
  for (const node of [el.pause, el.ending, el.inspect, el.journal]) { node.hidden = true; node.classList.add('hidden'); }
  if (document.fullscreenElement) { /* never entered fullscreen; nothing to exit */ }
  el.hud.classList.add('hidden'); el.fxFlash.classList.remove('is-white', 'is-lightning'); el.fxFlash.style.opacity = '';
  inspectHiddenReset(); el.endInspector = null;
  hideSubtitle(); clearToasts();
  game = L.createGameState(); hintsUsed = 0; hintCycle = 0; pendingReturnToast = null; lastObjectiveText = ''; lastClueLabel = '';
  promptId = undefined; currentHotspot = null; shake = 0; endingT = 0;
  Object.assign(player, { x: PLAYER_START.x, z: PLAYER_START.z, yaw: PLAYER_START.yaw, pitch: PLAYER_START.pitch, vx: 0, vz: 0, bob: 0, speedRatio: 0 });
  world.reset(); world.setQuality(settings.quality); world.setReducedFlash(settings.reducedMotion);
  setPhase('title');
  resetTitlePanels();
  el.title.classList.remove('hidden');
  el.lockHint.hidden = true;
}

function startEnding() {
  if (game.phase === 'ending') return;
  L.endGame(game);
  keys.clear(); player.vx = 0; player.vz = 0; dragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  setPrompt(null); el.lockHint.hidden = true;
  setPhase('ending');
  endingT = 0;
  audio.tapeStop(); audio.stopSpeaking();
  audio.unlockLatch(); audio.doorOpen(); audio.uiSuccess();
  el.fxFlash.style.opacity = ''; el.fxFlash.classList.add('is-white');
  el.hud.classList.add('hidden');
  setTimeout(() => {
    if (game.phase !== 'ending') return;
    el.endingBody.innerHTML = endingHTML(game, { elapsed: L.formatDuration(L.elapsedMs(game)), hintsUsed });
    el.ending.hidden = false;
    el.ending.classList.remove('hidden');
    el.fxFlash.classList.remove('is-white');
    audio.setOverlay(true);
  }, 1100);
}

// ── Interactions ────────────────────────────────────────────────────────────
let promptId;
let currentHotspot = null;

function hotspotLabel(hs) {
  switch (hs.id) {
    case 'pc': return game.flags.pcUsed ? 'Use the computer again' : 'Use the computer';
    case 'lamp': return world.refs.lampOn ? 'Switch desk lamp off' : 'Switch desk lamp on';
    case 'drawer': return world.getDrawerOpen() ? 'Read the note in the drawer' : 'Open the desk drawer';
    case 'corkboard': return game.clues.flyer ? 'Re-read the corkboard' : 'Read the corkboard';
    case 'clock': return game.clues.clock ? 'Inspect alarm clock (3:07 AM)' : 'Inspect alarm clock';
    case 'voicemail': return game.clues.voicemail ? 'Replay the answering machine' : 'Play answering machine';
    case 'door': return game.flags.doorUnlocked ? 'Open the door and leave' : 'Try the door';
    case 'window': return 'Look outside';
    case 'poster': return 'Read the Ashgrove poster';
    case 'wardrobe': return 'Open the wardrobe';
    case 'shoebox': return 'Examine the shoebox';
    default: return hs.label ?? 'Inspect';
  }
}

function setPrompt(hs) {
  const id = hs ? hs.id : null;
  if (id === promptId) {
    if (hs) { const label = hotspotLabel(hs); if (el.promptText.textContent !== label) el.promptText.textContent = label; }
    return;
  }
  promptId = id;
  currentHotspot = hs;
  if (!hs) { el.prompt.hidden = true; el.crosshair.classList.remove('is-active'); return; }
  el.promptText.textContent = hotspotLabel(hs);
  el.prompt.hidden = false;
  el.crosshair.classList.add('is-active');
}

function interact() {
  const hs = currentHotspot;
  if (!hs || game.phase !== 'playing') return;
  switch (hs.id) {
    case 'pc':
      game.flags.pcUsed = true;
      openOS('portfolio');
      break;
    case 'lamp': {
      const on = !game.flags.lampOn;
      game.flags.lampOn = on;
      world.setLamp(on);
      audio.lampClick();
      break;
    }
    case 'drawer': {
      if (!world.getDrawerOpen()) {
        world.openDrawer();
        audio.drawer();
        game.flags.drawerOpen = true;
        updateHUD();
      } else audio.paper();
      showNote();
      break;
    }
    case 'corkboard':
      game.flags.boardRead = true;
      audio.paper();
      showCorkboard();
      break;
    case 'clock':
      game.flags.clockRead = true;
      audio.pickup();
      showClock();
      break;
    case 'voicemail':
      game.flags.voicemailPlayed = true;
      showVoicemail();
      break;
    case 'window': {
      const first = !game.flags.windowLooked;
      game.flags.windowLooked = true;
      audio.pickup();
      showSubtitle(first
        ? 'Rain. Every window on the fourth floor is dark — the grid is out across the whole campus. The sash won’t budge.'
        : 'Still raining. Still 3:07. The glass fogs when you breathe on it.', 4200);
      break;
    }
    case 'poster':
      showPoster();
      break;
    case 'wardrobe':
      game.flags.wardrobeLooked = true;
      audio.knock();
      shake = 0.28;
      showSubtitle('The wardrobe door is jammed. Something shifts inside when you pull. You decide not to pull harder.', 4200);
      break;
    case 'shoebox':
      game.flags.shoeboxLooked = true;
      audio.pickup();
      showSubtitle('A shoebox of floppy disks marked “FLOPPIES v1 — DO NOT OPEN”. You respect that.', 3800);
      break;
    case 'door':
      if (!game.flags.doorUnlocked) {
        audio.lockedRattle();
        shake = 0.5;
        showSubtitle('Locked. The deadbolt has no keyhole on this side — only a small red light and a room number.', 4200);
        addToast('Locked. Whatever opens this door isn’t a key.', 'clue', 4200);
      } else startEnding();
      break;
    default: break;
  }
}

// ── Three.js scene, post-processing and world ───────────────────────────────
const FILM_SHADER = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.045 }, uVignette: { value: 0.62 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVignette; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      float d = length(c);
      float ca = d * 0.0026;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + c * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - c * ca).b;
      float n = hash(vUv * vec2(1723.0, 977.0) + fract(uTime * 7.31) * 57.0) - 0.5;
      col += n * uGrain;
      col *= 1.0 - smoothstep(0.34, 0.86, d) * uVignette;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.045, 60);
  camera.rotation.order = 'YXZ';

  world = buildWorld({ scene, renderer, camera, onLightning: handleLightning });
  if (settings.reducedMotion) world.setReducedFlash(true);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.62, 0.86);
  composer.addPass(bloom);
  filmPass = new ShaderPass(FILM_SHADER);
  composer.addPass(filmPass);
  composer.addPass(new OutputPass());
  applyRendererQuality();
  window.addEventListener('resize', onResize);
}

function applyRendererQuality() {
  if (!renderer || !composer) return;
  const high = settings.quality === 'high';
  const dpr = window.devicePixelRatio || 1;
  // Low quality renders at a reduced internal resolution and skips the post stack.
  const ratio = high ? Math.min(dpr, 1.75) : Math.min(dpr, 1) * 0.6;
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  composer.setSize(window.innerWidth, window.innerHeight);
  if (world) world.setQuality(settings.quality);
  if (bloom) bloom.enabled = high;
  if (filmPass) {
    filmPass.enabled = high;
    filmPass.uniforms.uGrain.value = 0.045;
    filmPass.uniforms.uVignette.value = 0.62;
  }
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
}

function handleLightning(strength = 1) {
  audio.thunder(strength);
  if (!settings.reducedMotion) {
    el.fxFlash.classList.remove('is-lightning');
    void el.fxFlash.offsetWidth;
    el.fxFlash.classList.add('is-lightning');
  }
}

// ── Player movement, aiming, camera ─────────────────────────────────────────
function isBlocked(x, z) {
  const r = ROOM.playerRadius;
  if (Math.abs(x) > ROOM.halfW - r || Math.abs(z) > ROOM.halfD - r) return true;
  for (const c of COLLIDERS) if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
  return false;
}
function moveWithCollision(dx, dz) {
  if (!isBlocked(player.x + dx, player.z)) player.x += dx;
  if (!isBlocked(player.x, player.z + dz)) player.z += dz;
}

const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
const tmpHit = new THREE.Vector3();

function updateHotspot() {
  if (game.phase !== 'playing') { if (promptId !== null) setPrompt(null); return; }
  raycaster.setFromCamera(centerNDC, camera);
  let best = null, bestDist = Infinity;
  for (const hs of world.hotspots) {
    const hit = raycaster.ray.intersectBox(hs.box, tmpHit);
    if (!hit) continue;
    const d = hit.distanceTo(camera.position);
    if (d <= hs.maxDist && d < bestDist) { best = hs; bestDist = d; }
  }
  setPrompt(best);
}

let pcAudioTimer = 0;

function updatePlayer(dt, t) {
  if (shake > 0) shake = Math.max(0, shake - dt * 1.5);

  // Arrow keys are a keyboard look fallback (useful without a mouse).
  const rot = 1.9 * dt;
  if (keys.has('ArrowLeft')) player.yaw += rot;
  if (keys.has('ArrowRight')) player.yaw -= rot;
  if (keys.has('ArrowUp')) player.pitch = clamp(player.pitch + rot * 0.72, -1.15, 1.15);
  if (keys.has('ArrowDown')) player.pitch = clamp(player.pitch - rot * 0.72, -1.15, 1.15);

  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  let dx = 0, dz = 0;
  if (f || s) {
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    dx = fx * f + rx * s; dz = fz * f + rz * s;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
  }
  const maxSpeed = 1.72;
  const k = 1 - Math.exp(-12 * dt);
  player.vx += (dx * maxSpeed - player.vx) * k;
  player.vz += (dz * maxSpeed - player.vz) * k;
  if (Math.abs(player.vx) < 0.008) player.vx = 0;
  if (Math.abs(player.vz) < 0.008) player.vz = 0;
  const speed = Math.hypot(player.vx, player.vz);
  moveWithCollision(player.vx * dt, player.vz * dt);
  player.speedRatio += (clamp(speed / maxSpeed, 0, 1) - player.speedRatio) * Math.min(1, dt * 9);

  const prevStep = Math.floor(player.bob / Math.PI);
  if (speed > 0.25) player.bob += dt * (5.2 + speed * 2.2);
  const step = Math.floor(player.bob / Math.PI);
  if (step !== prevStep && speed > 0.35) audio.footstep(0.7 + player.speedRatio * 0.35);

  pcAudioTimer -= dt;
  if (pcAudioTimer <= 0) {
    pcAudioTimer = 0.15;
    const d = Math.hypot(player.x - 1.5, player.z + 2.05);
    audio.setPcProximity(clamp(1 - (d - 1.0) / 3.2, 0, 1));
  }

  // Keep the camera interacting with the current crosshair target.
  updateHotspot();
  void t;
}

function updateCamera(dt, t) {
  if (game.phase === 'title' || game.phase === 'loading') {
    const a = t * 0.05;
    camera.position.set(0.12 + Math.sin(a) * 0.12, ROOM.eyeHeight + Math.sin(a * 1.7) * 0.02, 1.96 + Math.sin(a * 0.6) * 0.035);
    camera.rotation.set(-0.035 + Math.sin(a * 1.3) * 0.012, -0.36 + Math.sin(a * 1.25) * 0.07, 0);
    return;
  }
  if (game.phase === 'ending') {
    endingT += dt;
    const e = clamp(endingT / 1.5, 0, 1);
    const ease = e * e * (3 - 2 * e);
    camera.position.set(player.x + 0.012 * Math.sin(endingT * 2.1) * (1 - ease), ROOM.eyeHeight + Math.sin(ease * Math.PI) * 0.012, player.z + ease * 0.14);
    camera.rotation.set(player.pitch - ease * 0.015, player.yaw, Math.sin(endingT * 5.2) * 0.008 * (1 - ease));
    return;
  }
  const bobY = Math.sin(player.bob) * 0.024 * player.speedRatio;
  const roll = Math.sin(player.bob * 0.5) * 0.0045 * player.speedRatio;
  const side = Math.cos(player.bob * 0.5) * 0.008 * player.speedRatio;
  const shakePitch = shake > 0 ? Math.sin(shake * 61) * 0.018 * shake : 0;
  const shakeYaw = shake > 0 ? Math.cos(shake * 47) * 0.022 * shake : 0;
  camera.position.set(player.x + Math.cos(player.yaw) * side, ROOM.eyeHeight + bobY, player.z - Math.sin(player.yaw) * side);
  camera.rotation.set(player.pitch + shakePitch, player.yaw + shakeYaw, roll);
}

// ── Input ───────────────────────────────────────────────────────────────────
function toggleTitlePanel(which) {
  const settingsPanel = el.titleMore.querySelector('[data-settings-slot="title"]');
  const controlsPanel = el.titleControls;
  const btn = which === 'controls' ? el.btnHowto : el.btnTitleSettings;
  const target = which === 'controls' ? controlsPanel : settingsPanel;
  const wasOpen = !target.hidden;
  el.titleMore.hidden = wasOpen;
  controlsPanel.hidden = true;
  settingsPanel.hidden = true;
  el.btnHowto.setAttribute('aria-expanded', 'false');
  el.btnTitleSettings.setAttribute('aria-expanded', 'false');
  if (!wasOpen) {
    el.titleMore.hidden = false;
    target.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }
}
function resetTitlePanels() {
  el.titleMore.hidden = true;
  el.titleControls.hidden = true;
  const sp = el.titleMore.querySelector('[data-settings-slot="title"]');
  if (sp) sp.hidden = true;
  el.btnHowto.setAttribute('aria-expanded', 'false');
  el.btnTitleSettings.setAttribute('aria-expanded', 'false');
}

function bindUI() {
  el.btnStart.addEventListener('click', startRun);
  el.btnHowto.addEventListener('click', () => toggleTitlePanel('controls'));
  el.btnTitleSettings.addEventListener('click', () => toggleTitlePanel('settings'));

  el.hudJournal.addEventListener('click', () => { if (game.phase === 'playing') openJournal(); });
  el.hudHint.addEventListener('click', () => { if (game.phase === 'playing') showHint(); });

  el.inspectClose.addEventListener('click', closeInspect);
  el.inspect.addEventListener('pointerdown', (e) => { if (e.target === el.inspect) closeInspect(); });
  el.journalClose.addEventListener('click', closeJournal);
  el.journal.addEventListener('pointerdown', (e) => { if (e.target === el.journal) closeJournal(); });
  el.btnResume.addEventListener('click', resumeGame);
  el.btnPauseRestart.addEventListener('click', () => { el.pause.hidden = true; startRun(); });
  el.btnPauseTitle.addEventListener('click', backToTitle);
  el.btnReplay.addEventListener('click', startRun);
  el.btnEndingTitle.addEventListener('click', backToTitle);

  el.journal.addEventListener('click', (e) => {
    if (!e.target.closest('[data-journal-hint]')) return;
    const text = showHint({ silent: true });
    const line = el.journalBody.querySelector('#journal-hint-line');
    if (line) line.textContent = text;
  });

  // Settings inputs live in the title and pause slots; one delegated listener drives both.
  document.addEventListener('input', (e) => {
    const input = e.target.closest?.('[data-setting]');
    if (!input) return;
    applySetting(input.dataset.setting, input.type === 'checkbox' ? input.checked : input.value);
  });
  document.addEventListener('change', (e) => {
    const input = e.target.closest?.('select[data-setting]');
    if (input) applySetting(input.dataset.setting, input.value);
  });

  // Canvas mouse look + fallback drag.
  el.canvas.addEventListener('pointerdown', (e) => {
    audio.init();
    if (game.phase !== 'playing' || e.button !== 0) return;
    if (!pointerLocked) {
      requestLock();
      dragLook = true;
      lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    }
  });
  const stopDrag = () => { dragLook = false; };
  el.canvas.addEventListener('pointerup', stopDrag);
  el.canvas.addEventListener('pointercancel', stopDrag);
  el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('mousemove', (e) => {
    if (game.phase !== 'playing') return;
    let mx = 0, my = 0;
    if (pointerLocked) { mx = e.movementX || 0; my = e.movementY || 0; }
    else if (dragLook) { mx = e.clientX - lastPointer.x; my = e.clientY - lastPointer.y; lastPointer.x = e.clientX; lastPointer.y = e.clientY; }
    else return;
    if (mx === 0 && my === 0) return;
    const s = 0.0021 * settings.sensitivity;
    player.yaw -= mx * s;
    player.pitch = clamp(player.pitch - my * s, -1.15, 1.15);
    if (Math.abs(mx) + Math.abs(my) > 1.5) dismissLockHint();
  });
}

window.addEventListener('keydown', (e) => {
  if (os.isOpen()) return; // HAZIQ.OS 98 (and its inputs) own the keyboard while open.
  if (e.code === 'Tab') e.preventDefault();
  if (game.phase === 'playing') {
    keys.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyE': e.preventDefault(); interact(); break;
      case 'Tab': toggleJournal(); break;
      case 'KeyH': showHint(); break;
      case 'KeyF': toggleFlashlight(); break;
      case 'Escape': case 'KeyP': pauseGame(); break;
      case 'KeyM': toggleMute(); break;
      default: break;
    }
  } else if (game.phase === 'paused') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); resumeGame(); }
    else if (e.code === 'KeyM') toggleMute();
  } else if (game.phase === 'overlay') {
    if (e.code === 'Escape' && !el.inspect.hidden) { e.preventDefault(); closeInspect(); }
    else if ((e.code === 'Tab' || e.code === 'Escape') && !el.journal.hidden) { e.preventDefault(); closeJournal(); }
  }
});

window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => { keys.clear(); dragLook = false; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.clear(); dragLook = false;
    if (game.phase === 'playing') pauseGame();
    else if (game.phase === 'os') os.requestClose();
  }
});

// ── Runtime easing of world feedback + render loop ──────────────────────────
function updateEnvironment(dt, t) {
  // Lamp reflections on the CRT glass breathe a little with the screen flicker.
  if (bloom) bloom.strength = 0.32 + 0.05 * Math.sin(t * 0.9) + (game.flags.lampOn ? 0.04 : 0);
  if (filmPass) filmPass.uniforms.uTime.value = t;
}

const timer = new THREE.Timer();
let elapsed = 0;
let fpsAccum = 0, fpsFrames = 0;

function frame(timestamp) {
  requestAnimationFrame(frame);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.1);
  elapsed += dt;
  fpsAccum += dt; fpsFrames += 1;
  if (fpsAccum >= 0.5) { fps = fpsFrames / fpsAccum; fpsAccum = 0; fpsFrames = 0; }

  game.now = Date.now();
  const mode = game.phase;
  world.update(dt, elapsed, { osOpen: mode === 'os' });
  if (mode === 'playing') updatePlayer(dt, elapsed);
  updateEnvironment(dt, elapsed);
  updateCamera(dt, elapsed);
  if (settings.quality === 'high') composer.render(dt);
  else renderer.render(scene, camera);

  // While the OS covers the screen, keep HUD readouts warm for the moment we return.
  if (mode === 'playing' && (fpsFrames === 0)) updateHUD();
}

// ── Boot ────────────────────────────────────────────────────────────────────
function setLoading(pct, text) {
  if (el.loadingFill) el.loadingFill.style.width = `${pct}%`;
  if (text && el.loadingStatus) el.loadingStatus.textContent = text;
}

function showFatal(err) {
  console.error('[ROOM 404] failed to start', err);
  if (el.loadingStatus) {
    el.loadingStatus.textContent = 'WebGL could not start in this browser. Try a desktop browser with hardware acceleration enabled.';
    el.loadingStatus.style.color = '#ffb166';
  }
  if (el.loadingFill) el.loadingFill.style.background = '#ff5a3c';
}

async function boot() {
  // Settings slots (title + pause) share one template.
  document.querySelectorAll('[data-settings-slot]').forEach((slot) => { slot.innerHTML = settingsMarkup(); });
  syncSettingsUI();
  bindUI();

  try {
    await Promise.all([
      document.fonts.load('400 20px "IBM Plex Mono"'),
      document.fonts.load('500 20px "IBM Plex Mono"'),
      document.fonts.load('600 20px "IBM Plex Mono"'),
      document.fonts.load('700 20px "IBM Plex Mono"'),
      document.fonts.load('400 32px "VT323"'),
      document.fonts.ready,
    ]);
  } catch { /* fall back to system fonts */ }

  setLoading(24, 'Rain on the window…');
  await nextFrame();
  try {
    initThree();
  } catch (err) { showFatal(err); return; }

  setLoading(66, 'Building Room 404…');
  await nextFrame();
  world.refs.drawCrt?.(0);
  setLoading(88, 'Lighting the desk lamp…');
  await nextFrame();

  timer.connect(document);
  camera.position.set(0.12, ROOM.eyeHeight, 1.96);
  camera.rotation.set(-0.035, -0.36, 0, 'YXZ');
  try { composer.render(0); } catch { /* first frame can fail on shader compile; the loop retries */ }
  await nextFrame();
  try { composer.render(0.016); } catch { /* ignore */ }

  setLoading(100, '3:07 AM.');
  ready = true;
  requestAnimationFrame(frame);
  await new Promise((r) => setTimeout(r, 260));
  el.loading.classList.add('is-done');
  el.title.classList.remove('hidden');
  setPhase('title');
  window.dispatchEvent(new CustomEvent('room404:ready'));
}

// ── Read-only test / debug surface ──────────────────────────────────────────
window.__room404 = {
  getState() {
    return JSON.parse(JSON.stringify({
      ready,
      phase: game.phase,
      objective: game.objective,
      objectiveText: L.objectiveText(game),
      clues: game.clues,
      flags: game.flags,
      elapsedMs: L.elapsedMs(game),
      hintsUsed,
      osOpen: os.isOpen(),
      osApp: os.activeApp(),
      osCaseUnlocked: os.caseUnlocked,
      prompt: currentHotspot && game.phase === 'playing' ? { id: currentHotspot.id, label: hotspotLabel(currentHotspot) } : null,
      player: { x: +player.x.toFixed(3), z: +player.z.toFixed(3), yaw: +player.yaw.toFixed(3), pitch: +player.pitch.toFixed(3) },
      pointerLocked,
      muted,
      settings: { ...settings },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      fps: Math.round(fps),
    }));
  },
};

boot();
