// HTML for the in-world inspect overlays, the case journal and the ending.
// Kept apart from main.js so the copy and the wiring stay easy to edit.
import { portfolio } from '../portfolio.js';
import { CLUES, CLUE_ORDER, clueCount, hasCodeIngredients, objectiveText } from './logic.js';
import { esc } from '../os/apps.js';

export function noteInspectHTML() {
  return `
    <p class="insp-eyebrow">Top drawer · desk</p>
    <h2 class="insp-title">A folded note</h2>
    <div class="note-paper">
      <p>If you’re reading this, it worked — and I’m sorry.</p>
      <p>Open <span class="note-underline">CASE FILE 404</span> on the computer.</p>
      <p>It will ask for four digits. It is not a password.<br />It is a confession.</p>
      <p>Tell it what happened at <span class="note-underline">3:08</span>. Then leave.</p>
      <p class="note-sign">— H.</p>
      <p class="note-ps">P.S. The clock is right about the time.<br />The door is right about the room.</p>
    </div>
    <div class="insp-clue"><b>CLUE LOGGED</b><span>Haziq left instructions: open <strong>CASE FILE 404</strong>, tell it what happened at <strong>3:08</strong>, then leave.</span></div>`;
}

export function clockInspectHTML() {
  return `
    <p class="insp-eyebrow">Dresser · alarm clock</p>
    <h2 class="insp-title">It stopped at 3:07.</h2>
    <div class="insp-clockwrap">
      <div class="insp-clockface">
        <div class="insp-clocktime">3<span class="colon">:</span>07</div>
        <div class="insp-clockmeta"><span>AM</span><span>ALARM ON</span><span>SLEEP 00:00</span></div>
      </div>
      <p class="insp-clocknote">The colon hasn’t blinked once since you walked in. The digits are warm to the touch. Whatever happened in this room, it happened at <strong>3:07 in the morning</strong>.</p>
    </div>
    <div class="insp-clue" data-testid="clue-clock"><b>CLUE LOGGED</b><span>The time is <strong>3:07 AM</strong>. The clock has been frozen at this exact minute ever since.</span></div>`;
}

export const VOICEMAIL_DURATION = 9200;
export const VOICEMAIL_TIMELINE = [
  { at: 100, html: '[click] <b>“Haziq? If you’re hearing this, the door has already—”</b>' },
  { at: 1700, html: '[static] …recording on the landline. Battery’s nearly gone.' },
  { at: 3300, html: '<b>“The code is the time I stopped…”</b>', speak: 'The code is the time I stopped...' },
  { at: 5300, html: '<b>“…then the room that swallowed me.”</b>', speak: '...then the room that swallowed me.' },
  { at: 7250, html: '[click] [long static] <em>End of message.</em>' },
  { at: 8550, html: '[click]' },
];

export function voicemailInspectHTML() {
  return `
    <p class="insp-eyebrow">Dresser · answering machine</p>
    <h2 class="insp-title">One new message.</h2>
    <div class="tape" data-tape data-testid="tape">
      <div class="tape-head">
        <span class="tape-led" data-tape-led><i></i><span data-tape-state>PLAYING</span></span>
        <span>17 OCT · 03:07 AM · 0:09</span>
      </div>
      <div class="tape-reels" aria-hidden="true"><span class="tape-reel tape-reel--a"></span><span class="tape-reel tape-reel--b"></span></div>
      <div class="tape-wave" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="--w:${i}"></i>`).join('')}</div>
      <div class="tape-lines">
        ${VOICEMAIL_TIMELINE.map((l) => `<p class="tape-line" data-at="${l.at}" data-speak="${esc(l.speak ?? '')}">${l.html}</p>`).join('')}
      </div>
      <p class="tape-status" data-tape-status>REEL 1 · 0:00 / 0:09</p>
    </div>
    <div class="insp-clue"><b>CLUE LOGGED</b><span>“The code is the <strong>time I stopped</strong>… then <strong>the room that swallowed me</strong>.”</span></div>`;
}

export function corkboardInspectHTML() {
  return `
    <p class="insp-eyebrow">Corkboard · above the bed</p>
    <h2 class="insp-title">Someone has been connecting dots.</h2>
    <div class="board-panel">
      <div class="board-flyer">
        <div class="board-flyer__top">Ashgrove Hall Campus Security · Missing Person</div>
        <p class="board-flyer__missing">MISSING</p>
        <div class="board-flyer__photo"><span>LAST KNOWN PHOTO · 03:06 AM</span></div>
        <div class="board-flyer__row"><span>Name</span><b>Haziq Mahmood</b></div>
        <div class="board-flyer__row"><span>Last seen</span><b class="hot">17 OCT · 3:07 AM</b></div>
        <div class="board-flyer__row"><span>Place</span><b class="hot">Room 404, Ashgrove Hall</b></div>
        <div class="board-flyer__row"><span>Notes</span><b>Computer still on. Door locked from inside.</b></div>
      </div>
      <div class="board-side">
        <div class="board-polaroids">
          <div class="board-pol"><div class="board-pol__img"></div>the desk, 03:06</div>
          <div class="board-pol"><div class="board-pol__img"></div>something in the glass</div>
        </div>
        <p style="margin:0">Red string links the flyer, the desk and a photograph of the window at 3 a.m. The Polaroid shows the room… and a shape standing in it that isn’t you.</p>
        <p style="margin:0" class="board-string">— the string runs off the board toward the computer —</p>
      </div>
    </div>
    <div class="insp-clue"><b>CLUE LOGGED</b><span>Haziq vanished at <strong>3:07 AM</strong> in <strong>Room 404</strong>. The door was locked from the inside. His computer was still running.</span></div>`;
}

export function posterInspectHTML() {
  return `
    <p class="insp-eyebrow">Right wall · hall poster</p>
    <h2 class="insp-title">Ashgrove Hall House Rules</h2>
    <div class="insp-text">
      <p><strong>1.</strong> Sign in at the night desk after 23:00.</p>
      <p><strong>2.</strong> The night porter is not on every floor. Do not look for him on the fourth.</p>
      <p><strong>3.</strong> If your door will not open, check the time before you check the lock.</p>
      <p><strong>4.</strong> <em>Room 404 is a number, not a room.</em> If it becomes a room, leave before 3:08.</p>
    </div>
    <div class="insp-clue"><b>NOTE</b><span>Someone has circled rule 4 in red marker, then crossed it out. Then circled it again.</span></div>`;
}

export function journalHTML(game, { elapsed = '00:00', hintsUsed = 0 } = {}) {
  const found = clueCount(game);
  const clues = CLUE_ORDER.map((id, i) => {
    const c = CLUES[id];
    if (!game.clues[id]) {
      return `<div class="clue" data-clue="${id}"><span class="clue__num">?</span><div><p class="clue__title">Not yet found</p><p class="clue__text">Keep searching the room. The desk, the dresser and the corkboard all have something to say.</p></div></div>`;
    }
    return `<div class="clue is-found" data-clue="${id}"><span class="clue__num">${i + 1}</span><div><p class="clue__title">${esc(c.title)}</p><p class="clue__text">${esc(c.text)}</p><span class="clue__where">${esc(c.where)}</span></div></div>`;
  }).join('');

  let caseBox;
  if (game.flags.caseUnlocked) {
    caseBox = `<div class="journal-box"><h3>Case File 404</h3><div class="journal-eq">03:08<small>CASE CLOSED · the deadbolt is released.</small></div><p>The door is behind you. Walk up, look at the lock and press <kbd>E</kbd> to leave Room 404.</p></div>`;
  } else if (hasCodeIngredients(game)) {
    caseBox = `<div class="journal-box"><h3>The four-digit code</h3><div class="journal-eq">TIME + ROOM = ????<small>Hour · two-digit minute · last digit of the room number.</small></div><p>Enter it in <strong>CASE FILE 404</strong> on the computer — or type <code>unlock</code> in the terminal.</p></div>`;
  } else {
    const missing = [];
    if (!game.clues.clock) missing.push('what time it stopped');
    if (!game.clues.flyer) missing.push('which room swallowed him');
    caseBox = `<div class="journal-box"><h3>The four-digit code</h3><p>CASE FILE 404 wants four digits. You don’t have them yet.</p><p>Still missing: <em>${esc(missing.join(' and '))}</em>.</p><p>The Case File app on the computer is where the code goes.</p></div>`;
  }

  return `
    <div class="journal-head">
      <h2>Case Notes</h2>
      <p>Room 404 · ${game.flags.caseUnlocked ? '03:08 AM' : '03:07 AM'}</p>
    </div>
    <div class="journal-objective"><span>OBJECTIVE</span><p>${esc(objectiveText(game))}</p></div>
    <div class="journal-grid">
      <div class="journal-clues">${clues}</div>
      <div class="journal-side">
        ${caseBox}
        <div class="journal-box"><h3>Status</h3><p>Clues <strong>${found}/4</strong> · Wrong codes <strong>${game.flags.wrongCodes}</strong> · Hints <strong>${hintsUsed}</strong></p><p>Time in Room 404 <strong>${esc(elapsed)}</strong></p></div>
        <button type="button" class="btn btn--primary btn--small" data-journal-hint>Show me a hint</button>
      </div>
    </div>
    <p class="journal-foot"><span><kbd>Tab</kbd> or <kbd>Esc</kbd> closes these notes</span><span id="journal-hint-line" aria-live="polite"></span></div>`;
}

export function endingHTML(game, { elapsed = '00:00', hintsUsed = 0 } = {}) {
  const c = portfolio.caseFile;
  const [opening, backup, kept, released, farewell] = c.goodbye;
  return `
    <p class="ending-lead">The deadbolt slides back. Warm hallway light spills across the floorboards. You step through the door of <strong>Room 404</strong> — and the room lets you go.</p>
    <div class="ending-letter">
      <p>${esc(opening)}</p>
      <p>${esc(backup)}</p>
      <p>${esc(kept)}</p>
      <p>${esc(farewell)}</p>
    </div>
    <div class="ending-stats" data-testid="ending-stats">
      <div class="ending-stat"><b>${esc(elapsed)}</b><span>Time inside</span></div>
      <div class="ending-stat"><b>${clueCount(game)}/4</b><span>Clues logged</span></div>
      <div class="ending-stat"><b>${hintsUsed}</b><span>Hints used</span></div>
      <div class="ending-stat"><b>${game.flags.wrongCodes}</b><span>Wrong codes</span></div>
    </div>
    <p class="ending-lead" style="margin-bottom:0">${esc(released)} <span style="color:#8b999d">The portfolio is still inside HAZIQ.OS 98 — the real one, the one on the desk. It always will be.</span></p>`;
}
