// All narrative text and the item graph. No rendering, no DOM: tests import this file directly.

export const HELP = {
  line: 'If you are struggling, or worried about someone, you can talk to a person now.',
  rows: [{ label: 'Pakistan · Umang, 24 hours', text: '0311 7786264', href: 'tel:+923117786264' }, { label: 'Any other country', text: 'findahelpline.com', href: 'https://findahelpline.com' }],
};

export const NOTE = 'This story is about a woman who died by suicide and the people who miss her. It never shows or describes how. It contains sudden sounds, flickering light and a ghost.';

// ── Evidence ────────────────────────────────────────────────────────────────
// words: which case-statement answers this evidence unlocks
export const EVIDENCE = {
  mail: { name: 'Returned letters', core: true, words: ['noor'], short: 'Zara Javed wrote to her sister Noor at Flat 404. Every letter came back.', doc: { kind: 'letter', title: 'Six envelopes in a rubber band', body: ['All addressed to **Noor Javed, Flat 404**. All from Zara Javed, Lahore. All stamped NO SUCH TENANT. The fifth has come open.', '~Noori,', '~This is the fifth one. The landlord says nobody called Noor ever lived there. I know you did. I posted a kite to that flat.', '~If I did something, tell me what it was. I am not angry. I just want to know you are eating.', '~— Zara'] } },
  calendar: { name: 'Kitchen calendar', core: true, words: ['14mar'], short: 'March. Crossed out to the 13th. The 14th is circled and nothing follows.', doc: { kind: 'paper', title: 'A calendar, three years old', body: ['Every day is crossed out up to the 13th.', 'The **14th of March** is circled in red. Beside it, in small handwriting:', '~send H’s portfolio', '~post Z’s letter', 'No day after that is crossed out.', 'Your phone says today is the 14th of March.'] } },
  clipping: { name: 'Newspaper clipping', core: true, words: ['died', '14mar'], short: 'The night of 14 March a power cut hit the block. A photographer, 27, took her own life.', doc: { kind: 'news', title: 'NINE HOURS WITHOUT POWER IN GULMOHAR', body: ['A failed transformer left four apartment blocks dark on the night of 14 March.', 'A resident of Gulmohar Heights, a photographer aged 27, was found the next morning. Police say **she had taken her own life** and that nobody else was involved.', 'The building’s owner, Mr A. Baig, told this paper that no family could be traced.', '~That is a lie. She had a sister. Ask anyone at the tea stall.', '(The last line is written in the margin, in ballpoint.)'] } },
  invoice: { name: 'Painter’s invoice', core: true, words: ['baig'], short: 'Five days after she died, Baig paid cash to hide a room and remove her name.', doc: { kind: 'paper', title: 'SEAL-IT PAINT & BOARD · 19 March', body: ['Paint hallway, two coats.', 'Board up small-room window.', 'Move tall cabinet across small-room door. Client does not want door visible.', 'Remove brass nameplate.', '**Client: Mr A. Baig. PAID CASH.**', 'Client asks that we do not mention the last occupant to anyone viewing the flat.'] } },
  machine: { name: 'Answering machine', core: true, words: ['noor'], short: 'Zara rang on her birthday, 17 September. Nobody had told her.', doc: { kind: 'audio', title: 'Message 1 of 1', body: ['“Noori, it’s me. Happy birthday to me, by the way. **Seventeenth of September.** You have never missed one before.”', '“The man said wrong number again.”', '“I am going to keep ringing. If you hear the phone, that’s me.”', 'The machine says the message was left six months after the 14th of March.'] } },
  firstPhoto: { name: 'Framed photograph', core: true, words: ['photographer'], short: 'Her first photo: the jasmine on the balcony.', doc: { kind: 'photo', img: 'jasmine', title: 'On the back of the frame', body: ['~My first ever photo. The **jasmine** on the balcony. I was nine and it’s IN FOCUS.', '~— Noor'] } },
  diary: { name: 'Her diary', core: true, words: ['noor', 'died'], short: 'She was ill for a long time and told nobody. She had two things left to do.' },
  drafts: { name: 'Unsent email', core: true, words: ['promises'], short: 'She promised Haziq that someone would see his work. The email never left Drafts.' },
  gallery: { name: 'Her photographs', core: true, words: ['photographer'], short: 'Years of other people’s happy days. And one picture taken tonight.' },
  letter: { name: 'Letter to Zara', core: true, words: ['promises'], short: 'Eleven attempts, finally finished. Never posted.', doc: { kind: 'letter', title: 'On the darkroom desk', body: ['~Dear Zara,', '~This is the eleventh time I have started this.', '~I am not well. I have not been well for a long time, and I got so good at hiding it that I hid it from you. That is the part I am sorry for.', '~None of it is because of you. You are the best thing in every roll of film I ever shot.', '~Keep the kite string. I will explain everything when I see you.', '~— Noori', 'It is in an envelope, addressed, with a stamp on it. **She only had to post it.**'] } },
  // Optional
  clock: { name: 'Stopped clock', words: [], short: 'It stopped at 4:04.', doc: { kind: 'paper', title: 'The clock', body: ['It stopped at **4:04**. The spring is wound tight and has not moved for three years.'] } },
  nameplate: { name: 'Brass nameplate', words: ['noor'], short: 'N. JAVED. Taken off the front door and left with the paint tins.', doc: { kind: 'paper', title: 'Behind the paint tins', body: ['A brass plate with four empty screw holes.', '**N. JAVED**', 'You put it in your pocket. It seems wrong to leave it here.'] } },
  agreement: { name: 'Your tenancy agreement', words: ['baig'], short: 'Clause 14: the tenant will not ask about the previous occupant.', doc: { kind: 'paper', title: 'TENANCY AGREEMENT · FLAT 404', body: ['Your own copy. You signed it on a bus.', '**14.** The tenant accepts the flat as seen and will not make enquiries about any previous occupant.', '**15.** The small room marked on old plans does not exist.', '~A. Baig, Landlord'] } },
  photoWall: { name: 'The wall of photographs', words: ['photographer'], short: 'Weddings, kites, strangers. She is in none of them.', doc: { kind: 'paper', title: 'Red thread and drawing pins', body: ['Weddings. Kites. The tea stall. The cat, eleven times.', 'She has joined them with red thread, as if working out how the happy ones were connected.', 'She is not in any of them. Only once, in a mirror, with the flash covering her face.'] } },
  bin: { name: 'Recycle Bin', words: ['baig'], short: 'Someone logged in after she died and deleted Zara’s messages.' },
};
export const CORE = Object.keys(EVIDENCE).filter((k) => EVIDENCE[k].core);

// ── Case statement ──────────────────────────────────────────────────────────
export const WORDS = {
  noor: 'Noor Javed', zara: 'Zara Javed', tenant: 'nobody. The flat was empty',
  '14mar': '14 March', '17sep': '17 September', '4jun': '4 June',
  died: 'took her own life', moved: 'moved away without a word', killed: 'was killed by an intruder',
  baig: 'Mr Baig, the landlord', haziq: 'Haziq, her friend', sister: 'her sister',
  promises: 'two promises were never kept', revenge: 'she wants revenge on tenants', lost: 'she does not know she is dead',
};
export const STATEMENT = [
  { id: 'who', before: 'The woman who lived here was', options: ['noor', 'zara', 'tenant'], answer: 'noor' },
  { id: 'when', before: 'On the night of', options: ['14mar', '17sep', '4jun'], answer: '14mar' },
  { id: 'what', before: 'she', options: ['died', 'moved', 'killed'], answer: 'died' },
  { id: 'hid', before: 'It was covered up by', options: ['baig', 'haziq', 'sister'], answer: 'baig' },
  { id: 'why', before: 'She is still here because', options: ['promises', 'revenge', 'lost'], answer: 'promises' },
];
/** Correct answers stay hidden until the player has found evidence for them. */
export const wordKnown = (state, w) => { const right = STATEMENT.some((s) => s.answer === w); return !right || state.ev.some((e) => EVIDENCE[e].words.includes(w)); };

// ── Items ───────────────────────────────────────────────────────────────────
// at: hotspot, needs: what must be true to take it. Items are never consumed, only marked used.
export const ITEMS = {
  backpack: { name: 'Backpack', at: 'boxes', pack: true, text: 'Your backpack. It was in the box you packed last.' },
  charger: { name: 'Phone charger', at: 'box2', pack: true, text: 'Your charger, wrapped in a sock. The black box under the desk has a socket.' },
  wallet: { name: 'Wallet', at: 'wallet', pack: true, text: 'Your wallet. You do not remember leaving it on this table.' },
  camera: { name: 'Noor’s camera', at: 'camera', room: 'darkroom', pack: true, text: 'Noor’s camera. There is still a film in it.' },
  letterZ: { name: 'Letter to Zara', at: 'letter', room: 'darkroom', pack: true, text: 'The letter to Zara, stamped and ready to post.' },
  mailZ: { name: 'Zara’s letters', at: 'mail', pack: true, text: 'Zara’s six letters. They can go back with an answer.' },
  portfolio: { name: 'Haziq’s portfolio, on your phone', at: 'crt', needs: ['login'], pack: true, text: 'Haziq’s portfolio is on your phone.' },

  darkKey: { name: 'Darkroom key', at: 'medicine', text: 'A small steel key, taped behind the bathroom mirror.' },
  matches: { name: 'Matches', at: 'matches', text: 'A box of matches. Three left.' },
  ice: { name: 'Key frozen in ice', at: 'freezer', text: 'A steel tray, frozen solid. There is a brass key in the ice.' },
  brassKey: { name: 'Front door key', at: 'stove', needs: ['matches', 'ice'], text: 'The ice melts. A brass key, engraved 404.' },
  screwdriver: { name: 'Screwdriver', at: 'toolbox', text: 'A flat screwdriver.' },
  spring: { name: 'Clock spring', at: 'clock', needs: ['screwdriver'], text: 'A coiled steel spring. It is the same size as the one missing from the front door lock.' },
  oil: { name: 'Machine oil', at: 'undersink', text: 'A small can of machine oil.' },
  wrench: { name: 'Pipe wrench', at: 'pipes', text: 'A heavy red pipe wrench, left behind by a plumber.' },
  crowbar: { name: 'Crowbar', at: 'underbed', text: 'A crowbar, under the bed. Someone wanted it within reach.' },
  fuse: { name: '30 A fuse', at: 'enlarger', room: 'darkroom', text: 'A 30 amp fuse from the photo enlarger.' },
};
export const PACK = Object.keys(ITEMS).filter((k) => ITEMS[k].pack);

// ── Escape routes ───────────────────────────────────────────────────────────
// Each step is done when its flag is set. needs: items or flags. at: where.
export const ROUTES = {
  door: { name: 'Front door', hint: 'The lock is broken from the inside.', steps: [
    { flag: 'brassKey', text: 'Melt the key out of the freezer tray (matches, stove)', at: 'stove' },
    { flag: 'spring', text: 'Take the spring out of the stopped clock (screwdriver)', at: 'clock' },
    { flag: 'lockFixed', text: 'Rebuild the front door lock', at: 'dFront', needs: ['brassKey', 'spring', 'screwdriver'] },
  ] },
  fire: { name: 'Fire escape', hint: 'A ladder hangs off the balcony.', steps: [
    { flag: 'padlock', text: 'Open the balcony padlock (four digits: a birthday she never missed)', at: 'dBalcony' },
    { flag: 'oiled', text: 'Oil the ladder latch', at: 'ladder', needs: ['oil', 'padlock'] },
    { flag: 'ladder', text: 'Crank the ladder down with the wrench', at: 'ladder', needs: ['wrench', 'oiled'] },
  ] },
  lift: { name: 'Service lift', hint: 'Boarded up, in the utility room.', steps: [
    { flag: 'boards', text: 'Pry off the boards (crowbar)', at: 'lift', needs: ['crowbar'] },
    { flag: 'fused', text: 'Fit a fuse in the breaker panel (from the darkroom)', at: 'breaker', needs: ['fuse'] },
    { flag: 'balanced', text: 'Balance the breaker board', at: 'breaker', needs: ['fused'] },
    { flag: 'called', text: 'Call the lift and hold out until it arrives', at: 'lift', needs: ['boards', 'balanced'] },
  ] },
};

export const PADLOCK = '1709';
export const PASSWORD = ['jasmine', 'chambeli', 'motia'];
export const BREAKERS = [{ id: 'hall', name: 'Hall', a: 4 }, { id: 'living', name: 'Living room', a: 6 }, { id: 'kitchen', name: 'Kitchen', a: 9 }, { id: 'bedroom', name: 'Bedroom', a: 5 }, { id: 'bath', name: 'Bathroom', a: 3 }, { id: 'utility', name: 'Utility', a: 2 }];
export const LIFT_LOAD = 14; // amps that must stay on for the lift motor to start

// ── Short lines ─────────────────────────────────────────────────────────────
export const LINES = {
  arrive: 'New flat. No lights. The breaker should be in the utility room, past the kitchen.',
  lightsOn: 'Better. Somebody has left everything behind. Even the computer is on.',
  frontLocked: 'It locked behind me. The key turns, but nothing in the lock moves with it.',
  frontEarly: 'The lock is broken. I could rebuild it with a key, a spring and a screwdriver.',
  balconyLocked: 'A bar and a padlock. Four digits.',
  darkLocked: 'Locked. This door is not on the plan I was given.',
  cabinetHint: 'There are scrape marks on the floor. This cabinet has been moved.',
  freezerLate: 'Just frost now.',
  stoveNo: 'A gas stove. I would need something to light it with, and a reason to.',
  stoveNoMatches: 'I need something to light it with.',
  stoveNoIce: 'I have matches, but nothing to heat.',
  clockNo: 'The back is held on with a flat screw.',
  ladderStuck: 'The latch is rusted solid. It needs oil.',
  ladderNoWrench: 'The latch moves now, but the crank handle is gone. A big wrench would fit.',
  boards: 'Three boards, nailed deep. I need a crowbar.',
  liftDead: 'A service lift. The button is dead. There is a slot for a fuse in the breaker panel.',
  liftUnbalanced: 'The button blinks once and dies. The breaker board is not balanced.',
  upsNo: 'A backup battery. It has a charging socket, but my charger is still in a box.',
  upsFull: 'Phone is full.',
  jasmine: 'A dead jasmine. One stem is green.',
  mirror: 'Just me.',
  radio: 'It plays eight bars and stops.',
  intercom: 'Static. Then, under the static, somebody breathing.',
  sticky: 'A note on the monitor: “password = my first photo (the flower)”.',
  drawer: 'Takeaway menus. And my own tenancy agreement. I left that at my old place.',
  wardrobe: 'Her clothes are still here. A green jacket, too big for her, with “H.M.” inside the collar.',
  tray: 'A sheet of photo paper in the developer. A picture is coming up.',
  notYet: 'Not yet. I want to know who lived here before I go.',
  notPacked: 'I am not leaving without everything on my list.',
};

export const MESSAGES = {
  hello: { from: 'NO SUCH TENANT', text: 'are you staying' },
  login: { from: 'NO SUCH TENANT', text: 'he made that computer for me. it never once told me to hurry' },
  dark: { from: 'NO SUCH TENANT', text: 'you found my room' },
  reveal: { from: 'NO SUCH TENANT', text: 'you said my name.\nzara’s letter. haziq’s work. please. i only had to press send' },
  chase: { from: 'NO SUCH TENANT', text: 'i don’t know how to let people leave' },
  packed: { from: 'NO SUCH TENANT', text: 'that’s everything. go. quickly, before i hold on' },
};

export const ENDINGS = {
  door: { title: 'The front door', lines: ['The lock turns. It sounds like a camera shutter.', 'Four floors of stairs. Behind you, a woman’s voice says a name that is not yours, very gently, the way you would say it to a child with a kite.', 'There is a red postbox by the gate.'] },
  fire: { title: 'The fire escape', lines: ['The ladder drops into the rain and holds.', 'Halfway down you look up. She is standing at the railing with one hand on the dead jasmine. She is not looking at you. She is looking at the sky getting light.', 'There is a red postbox at the corner.'] },
  lift: { title: 'The service lift', lines: ['The lift comes down like a held breath let go.', 'In the steel wall you can see two people. At the second floor the lift stops, the door opens on nobody, and closes again. Then there is one.', 'There is a red postbox outside the service gate.'] },
  common: ['You post the letter. The tea stall man watches you do it, and pours you a cup, and will not take your money.', 'Nine days later there is a reply. A photograph of two girls on a roof, and four words on the back.', '~You found her. Thank you.'],
  plate: 'You had the nameplate put back. Mr Baig has not said anything about it. He takes the stairs quickly now.',
  promise: 'One promise left. She said someone would look at his work.',
};
