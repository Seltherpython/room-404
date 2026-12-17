// Pure game rules for ROOM 404. No DOM, no three.js — easy to test and reason about.

export const CODE = '3074'; // 3:07 (the time) + 404 (the room)
export const CODE_LENGTH = 4;

/**
 * Build the access code from the clues: the hour, the two-digit minute, then
 * the final digit of the room number. 3 · 07 · 404 → "3074".
 * (The hour is not zero-padded: the voicemail says "the time I stopped, then
 * the room", and the full room number is already 404.)
 */
export function deriveCode({ hour = 3, minute = 7, room = 404 } = {}) {
  const mm = String(minute).padStart(2, '0');
  const roomDigit = String(room).slice(-1);
  return `${Number(hour)}${mm}${roomDigit}`;
}

export function normalizeCode(input) {
  return String(input ?? '').replace(/\D/g, '').slice(0, CODE_LENGTH);
}

export function checkCode(input, code = CODE) {
  return normalizeCode(input) === code;
}

export const CLUES = {
  note: {
    id: 'note',
    title: 'The drawer note',
    short: 'Haziq’s note',
    text: '“Open CASE FILE 404. Tell it what happened at 3:08. Then leave. Please.”',
    where: 'Top drawer of the desk',
  },
  clock: {
    id: 'clock',
    title: 'The stopped clock',
    short: '3:07',
    text: 'The alarm clock on the dresser is frozen at 3:07 AM. Its colon has not blinked since you walked in.',
    where: 'Dresser beside the answering machine',
  },
  voicemail: {
    id: 'voicemail',
    title: 'The last voicemail',
    short: '“Time, then room.”',
    text: '“The code is the time I stopped… then the room that swallowed me.”',
    where: 'Answering machine message',
  },
  flyer: {
    id: 'flyer',
    title: 'The missing flyer',
    short: 'Haziq Mahmood · Room 404',
    text: 'MISSING: Haziq Mahmood. Last seen in Ashgrove Hall, Room 404, 17 Oct at 3:07 AM. No sign of forced entry. His computer was still running.',
    where: 'Corkboard above the bed',
  },
};

export const CLUE_ORDER = ['note', 'clock', 'voicemail', 'flyer'];

export const HINTS = {
  start: 'The room is holding its breath. Start with the computer, the corkboard, and the things on the dresser.',
  note: 'The desk has a top drawer. Old desks keep secrets in the obvious places.',
  clock: 'The alarm clock on the dresser stopped at a very specific time.',
  voicemail: 'The answering machine beside the clock still has one message on it.',
  flyer: 'The corkboard between the window and the desk is more than decoration. Read the flyer.',
  lamp: 'If the room is too dark, press F to switch on your flashlight. The desk lamp can be toggled too.',
  code: 'Time, then room. The clock stopped at 3:07. The plate on the door says 404. Four digits: 3 · 07 · 4.',
  unlock: 'The Case File app on the desktop takes four digits. You can also type “unlock <code>” in the Terminal.',
  door: 'The deadbolt just released. The door is behind you — walk over and press E.',
  explore: 'Read everything. The portfolio apps count too — and the Recycle Bin is not empty.',
};

export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Create the complete, serialisable state for a fresh run. */
export function createGameState(now = Date.now()) {
  return {
    phase: 'title', // title | playing | overlay | os | paused | ending
    startedAt: null,
    endedAt: null,
    now,
    objective: 'explore',
    clues: { note: false, clock: false, voicemail: false, flyer: false },
    flags: {
      noteRead: false,
      drawerOpen: false,
      lampOn: true,
      flashlightOn: false,
      pcUsed: false,
      boardRead: false,
      clockRead: false,
      voicemailPlayed: false,
      wrongCodes: 0,
      caseUnlocked: false,
      doorUnlocked: false,
      endingSeen: false,
      windowLooked: false,
      wardrobeLooked: false,
      posterLooked: false,
      shoeboxLooked: false,
    },
    hintIndex: 0,
  };
}

export function startGame(state, now = Date.now()) {
  state.phase = 'playing';
  state.startedAt = now;
  state.now = now;
  state.objective = 'explore';
  return state;
}

export function recordClue(state, id) {
  if (!(id in CLUES)) throw new Error(`Unknown clue: ${id}`);
  const isNew = !state.clues[id];
  state.clues[id] = true;
  state.objective = nextObjective(state);
  return isNew;
}

export function clueCount(state) {
  return CLUE_ORDER.reduce((n, id) => n + (state.clues[id] ? 1 : 0), 0);
}

export function allCluesFound(state) {
  return clueCount(state) === CLUE_ORDER.length;
}

/** The clue-based code becomes "known" once time + room are both recorded. */
export function hasCodeIngredients(state) {
  return Boolean(state.clues.clock && state.clues.flyer);
}

export function nextObjective(state) {
  if (state.flags.caseUnlocked) return 'door';
  if (allCluesFound(state)) return 'code';
  for (const id of ['clock', 'voicemail', 'flyer', 'note']) {
    if (!state.clues[id]) return id;
  }
  return 'code';
}

export const OBJECTIVE_TEXT = {
  explore: 'Find out what happened in Room 404.',
  note: 'Inspect the desk and the computer.',
  clock: 'Something on the dresser stopped at 3:07. Take a closer look.',
  voicemail: 'The answering machine still has one message left.',
  flyer: 'Read what is pinned to the corkboard.',
  code: 'Work out the four-digit code and open CASE FILE 404 on the computer.',
  unlock: 'Enter the four-digit code in CASE FILE 404 on the computer.',
  door: 'The door is unlocked. Leave Room 404.',
};

export function objectiveText(state) {
  return OBJECTIVE_TEXT[state.objective] ?? OBJECTIVE_TEXT.explore;
}

/**
 * Pick the most helpful unused hint for the current state.
 * `cycle` returns a rotating hint so pressing H repeatedly walks through the open leads.
 */
export function pickHint(state, cycle = 0) {
  const candidates = [];
  if (!state.flags.caseUnlocked) {
    if (!state.flags.pcUsed) candidates.push('pc');
    if (!state.clues.clock) candidates.push('clock', 'lamp');
    else if (!state.clues.voicemail) candidates.push('voicemail');
    else if (!state.clues.flyer) candidates.push('flyer');
    if (hasCodeIngredients(state)) candidates.push('code', 'unlock');
    if (!state.clues.note) candidates.push('note');
    candidates.push('explore');
  } else {
    candidates.push('door', 'explore');
  }
  const pick = candidates[Math.min(cycle, candidates.length - 1)] ?? 'explore';
  const lookup = {
    pc: 'The old CRT on the desk is still on. Walk up to it and press E to use the computer.',
    note: HINTS.note,
    clock: HINTS.clock,
    voicemail: HINTS.voicemail,
    flyer: HINTS.flyer,
    code: HINTS.code,
    unlock: HINTS.unlock,
    lamp: HINTS.lamp,
    door: HINTS.door,
    explore: HINTS.explore,
    start: HINTS.start,
  };
  return lookup[pick] ?? HINTS.start;
}

/** Try to unlock the case file. Returns the result; mutates only on success. */
export function attemptCode(state, input) {
  if (state.flags.caseUnlocked) return { ok: true, already: true };
  if (checkCode(input)) {
    state.flags.caseUnlocked = true;
    state.flags.doorUnlocked = true;
    state.objective = nextObjective(state);
    return { ok: true, already: false };
  }
  state.flags.wrongCodes += 1;
  return { ok: false, already: false, attempts: state.flags.wrongCodes };
}

export function endGame(state, now = Date.now()) {
  state.phase = 'ending';
  state.endedAt = now;
  state.flags.endingSeen = true;
  state.objective = 'done';
  return state;
}

export function elapsedMs(state) {
  if (!state.startedAt) return 0;
  return (state.endedAt ?? state.now) - state.startedAt;
}

/** A sanity map of the critical path, used by tests and the journal UI. */
export function criticalPath() {
  return [
    'inspect PC → open CASE FILE 404',
    'open desk drawer → read note',
    'inspect alarm clock → 3:07',
    'play answering machine → time, then room',
    'read corkboard flyer → Room 404',
    'enter 3074 → case unlocked + deadbolt released',
    'interact with door → ending',
  ];
}
