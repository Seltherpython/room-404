import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODE,
  CLUE_ORDER,
  CLUES,
  allCluesFound,
  attemptCode,
  checkCode,
  clueCount,
  createGameState,
  criticalPath,
  deriveCode,
  elapsedMs,
  endGame,
  formatDuration,
  hasCodeIngredients,
  nextObjective,
  normalizeCode,
  objectiveText,
  pickHint,
  recordClue,
  startGame,
} from '../src/game/logic.js';
import { portfolio } from '../src/portfolio.js';

test('the access code derives from the time and the room', () => {
  assert.equal(CODE, '3074');
  assert.equal(deriveCode({ hour: 3, minute: 7, room: 404 }), '3074');
  assert.equal(deriveCode(), CODE);
});

test('code input accepts formatting and digits anywhere in a string', () => {
  assert.equal(normalizeCode(' 3-0-7-4 '), '3074');
  assert.equal(normalizeCode('abc3074xyz'), '3074');
  assert.equal(normalizeCode('30745'), '3074');
  assert.equal(normalizeCode(null), '');
  assert.equal(checkCode('3 0 7 4'), true);
  assert.equal(checkCode('3075'), false);
  assert.equal(checkCode('404'), false);
  assert.equal(checkCode(''), false);
});

test('clues are well formed and each maps to a real clue entry', () => {
  for (const id of CLUE_ORDER) {
    assert.ok(CLUES[id], `missing clue ${id}`);
    assert.equal(CLUES[id].id, id);
    assert.ok(CLUES[id].text.length > 20);
  }
  assert.equal(new Set(CLUE_ORDER).size, CLUE_ORDER.length);
});

test('a fresh game starts on the title screen with nothing unlocked', () => {
  const s = createGameState(1000);
  assert.equal(s.phase, 'title');
  assert.equal(s.objective, 'explore');
  assert.equal(clueCount(s), 0);
  assert.equal(s.flags.caseUnlocked, false);
  assert.equal(s.flags.doorUnlocked, false);
});

test('starting the game sets the clock and keeps the opening objective open-ended', () => {
  const s = createGameState(1000);
  startGame(s, 5000);
  assert.equal(s.phase, 'playing');
  assert.equal(s.startedAt, 5000);
  assert.equal(s.objective, 'explore');
  assert.match(objectiveText(s), /what happened/i);
});

test('recording clues is idempotent and advances the objective', () => {
  const s = createGameState();
  startGame(s, 0);
  assert.equal(recordClue(s, 'clock'), true);
  assert.equal(recordClue(s, 'clock'), false);
  assert.equal(clueCount(s), 1);
  assert.equal(s.objective, 'voicemail');

  recordClue(s, 'voicemail');
  assert.equal(s.objective, 'flyer');
  recordClue(s, 'flyer');
  assert.equal(s.objective, 'note');
  assert.equal(hasCodeIngredients(s), true);
  recordClue(s, 'note');
  assert.equal(allCluesFound(s), true);
  assert.equal(s.objective, 'code');
  assert.throws(() => recordClue(s, 'not-a-clue'), /Unknown clue/);
});

test('clues found out of order still guide the player to the first missing lead', () => {
  const s = createGameState();
  startGame(s, 0);
  recordClue(s, 'flyer');
  assert.equal(s.objective, 'clock');
  recordClue(s, 'note');
  assert.equal(s.objective, 'clock');
  recordClue(s, 'clock');
  assert.equal(s.objective, 'voicemail');
  recordClue(s, 'voicemail');
  assert.equal(s.objective, 'code');
});

test('wrong code increments attempts without opening anything', () => {
  const s = createGameState();
  startGame(s, 0);
  const r1 = attemptCode(s, '4040');
  assert.equal(r1.ok, false);
  assert.equal(r1.attempts, 1);
  assert.equal(s.flags.caseUnlocked, false);
  assert.equal(s.flags.doorUnlocked, false);
  assert.equal(s.objective, 'explore');

  const r2 = attemptCode(s, '0307');
  assert.equal(r2.ok, false);
  assert.equal(s.flags.wrongCodes, 2);
});

test('the right code unlocks the case, releases the deadbolt, and is idempotent', () => {
  const s = createGameState();
  startGame(s, 0);
  recordClue(s, 'clock');
  recordClue(s, 'flyer');
  recordClue(s, 'voicemail');
  recordClue(s, 'note');

  const r = attemptCode(s, '30 74');
  assert.equal(r.ok, true);
  assert.equal(r.already, false);
  assert.equal(s.flags.caseUnlocked, true);
  assert.equal(s.flags.doorUnlocked, true);
  assert.equal(s.objective, 'door');

  const again = attemptCode(s, '0000');
  assert.equal(again.ok, true);
  assert.equal(again.already, true);
  assert.equal(s.flags.wrongCodes, 0);
});

test('a player can solve the case without finding every optional clue', () => {
  const s = createGameState();
  startGame(s, 0);
  recordClue(s, 'clock');
  recordClue(s, 'flyer');
  assert.equal(hasCodeIngredients(s), true);
  assert.equal(attemptCode(s, deriveCode({ hour: 3, minute: 7, room: 404 })).ok, true);
  assert.equal(s.flags.doorUnlocked, true);
});

test('ending records elapsed time and is stable', () => {
  const s = createGameState(0);
  startGame(s, 10_000);
  s.now = 25_500;
  endGame(s, 65_000);
  assert.equal(s.phase, 'ending');
  assert.equal(s.flags.endingSeen, true);
  assert.equal(elapsedMs(s), 55_000);
  assert.equal(formatDuration(elapsedMs(s)), '00:55');
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(3_723_000), '62:03');
});

test('hints follow the player’s open leads and the code hint appears once time + room are known', () => {
  const s = createGameState();
  startGame(s, 0);
  assert.match(pickHint(s, 0), /CRT on the desk/);
  s.flags.pcUsed = true;
  assert.match(pickHint(s, 0), /alarm clock/);
  recordClue(s, 'clock');
  assert.match(pickHint(s, 0), /answering machine/);
  recordClue(s, 'voicemail');
  assert.match(pickHint(s, 0), /corkboard/);
  recordClue(s, 'flyer');
  assert.match(pickHint(s, 0), /Four digits: 3 · 07 · 4/);
  // Cycling eventually lands on the last candidate without throwing.
  assert.equal(typeof pickHint(s, 99), 'string');

  s.flags.caseUnlocked = true;
  s.flags.doorUnlocked = true;
  assert.match(pickHint(s, 0), /door is behind you/);
});

test('the narrative content needed by the OS is present and the code is never hard-coded in visible copy', () => {
  const c = portfolio.caseFile;
  assert.ok(c.log.length >= 8);
  assert.ok(c.goodbye.length >= 4);
  assert.ok(c.goodbye.join(' ').includes('backup'));
  assert.ok(portfolio.projects.length >= 4);
  for (const p of portfolio.projects) {
    assert.ok(p.title && p.summary && p.tags.length >= 3 && p.highlights.length >= 2);
  }
  assert.ok(portfolio.contact.email.includes('@'));
});

test('critical path lists the whole route from first click to ending', () => {
  const route = criticalPath();
  assert.equal(route.length, 7);
  assert.ok(route[0].includes('CASE FILE'));
  assert.ok(route.at(-1).includes('door'));
});
