# ROOM 404 — The Last Upload

A first-person browser horror-mystery set inside Ashgrove Hall, Room 404, at 03:07 AM.
You wake in a dorm room that isn't yours. The door won't open. The only light comes from a
vintage **HAZIQVISION 17″** CRT on the desk — and inside it, a tiny retro desktop called
**HAZIQ.OS 98** is still running, with a complete portfolio installed on it.

Solve what happened to the room's student developer, unlock **CASE FILE 404**, and the
deadbolt releases.

Built with [three.js](https://threejs.org/) (r187) + Vite, vanilla JS/CSS, Web Audio synthesis
and a CRT interface rendered in the DOM. No external art, models, textures, audio or fonts
beyond the bundled `@fontsource` packages — everything is generated at runtime.

> **Demo content notice:** the portfolio copy and the story are placeholders written for this
> build, and the contact details (email + GitHub / LinkedIn / Instagram handles) are
> **fabricated**. Replace them with your real details in [`src/portfolio.js`](src/portfolio.js)
> before sharing this as your portfolio. See [Make it yours](#make-it-yours).

---

## Quick start

Requires Node 20+ (tested on Node 26) and a desktop browser with WebGL 2 + hardware acceleration.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

Production build:

```bash
npm run build      # outputs dist/ (relative base, deploys to any static host or sub-path)
npm run preview    # http://127.0.0.1:4173
```

`dist/` is a plain static site — upload it to Netlify, Vercel, GitHub Pages, Cloudflare Pages,
itch.io (HTML5 zip) or any web server. All asset URLs are relative (`base: './'`).

Best played on a desktop or laptop with headphones. Phones show a short "best on desktop"
notice; the game needs a keyboard and mouse.

---

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` | Walk |
| Mouse | Look — click the room to capture the cursor (pointer lock). If pointer lock is unavailable, **click and drag** to look. **Arrow keys** also turn. |
| `E` | Interact with what the crosshair is on (the prompt appears when you're close enough) |
| `F` | Flashlight on / off |
| `Tab` | Case notes — clues found, current objective, code riddle, hints |
| `H` | Ask for a hint (a new hint each press, resets when the objective changes) |
| `Esc` / `P` | Pause (inside the computer: `Esc` returns to the room) |
| `M` | Mute / unmute |

Inside HAZIQ.OS 98: click a desktop icon once to select it, click again (or double-click) to
open it. Windows can be dragged by the title bar, minimized, maximized and closed. The
**Start** menu has *Return to Room 404*. The **Terminal** understands `help`, `about`,
`projects`, `skills`, `contact`, `clues`, `open <app>`, `unlock <code>`, `cat goodbye.txt`
and the usual `whoami`, `date`, `ls`, `echo`, `clear`, `exit`…

### Settings

Master volume, mouse sensitivity, **Graphics quality** (High = full shadows, bloom,
film grain, dust; Low = reduced internal resolution, no shadow maps/post stack, for weak
GPUs) and **Reduce flashing and motion** (dampens lightning flashes, CRT flicker and the
title glitch). Settings are saved to `localStorage`.

**Content note:** flashing lightning, mild horror themes and sudden sounds.

---

## The game

- **The room.** One detailed dorm room: bed, corkboard with a missing-person flyer and red
  string, rain-streaked window, radiator, dresser with a frozen alarm clock and an answering
  machine, wardrobe, desk with drawers, lamp, beige tower, CRT, keyboard, chair, and a
  locked door with a deadbolt LED and a brass "404" plate.
- **The CRT.** Walk to the computer and press `E`. The camera pushes into the real CRT in
  the room and HAZIQ.OS 98 takes over the screen: a boot sequence, a teal desktop, draggable
  windows, a Start menu, a taskbar, and eight apps — **My Portfolio**, **Projects** (with
  four case studies), **Case File 404**, **Terminal**, **ReadMe.txt**, **My Computer**,
  **Contact** and **Recycle Bin**.
- **The mystery.** Four optional-leaning-but-you'll-want-them clues (the drawer note, the
  frozen clock, the answering-machine voicemail, and the corkboard flyer) each log into your
  case notes. Two of them plus the riddle give you the four-digit code for Case File 404.
  The code is checked in the OS, on the in-game keypad or in the terminal; the case file is
  the only thing that releases the door.
- **The reveal.** Typing the right code in Case File 404 plays the recovered log, opens
  the real ending and releases the deadbolt. Then walk to the door, press `E`, and leave.

<details>
<summary><strong>Walkthrough (spoilers)</strong></summary>

1. **Clock** — on the dresser, front-left. It is frozen at **3:07 AM**.
2. **Answering machine** — next to the clock. The voicemail says: *"The code is the time I
   stopped… then the room that swallowed me."*
3. **Corkboard** — between the window and the desk. The flyer: Haziq vanished in **Room 404**
   at **3:07 AM**; the door was locked from the inside.
4. **Desk drawer** — the right pedestal of the desk. The note: open **CASE FILE 404**, tell it
   what happened at **3:08**, and leave.
5. Code = hour `3` + minute `07` + last digit of room `404` → **`3074`**. Use the computer on
   the desk → **Case File 404** → type `3074` (or `unlock 3074` in the Terminal).
6. The deadbolt releases and the clock ticks to 03:08. Walk to the door, press `E`.

</details>

---

## Make it yours

Everything the mini OS displays lives in **one file**:

### `src/portfolio.js`

| Key | What it fills |
|---|---|
| `owner` | Name, handle, initials, role, location, availability, tagline, intro, bio paragraphs, "currently" list — the portfolio hero, About section, boot user name, About/terminal output, Start menu |
| `stats` | The four stat tiles in the hero |
| `projects[]` | Projects app, project case-study windows, portfolio "Selected work" cards. Each project has `id`, `index`, `title`, `subtitle`, `year`, `role`, `color`, `accent`, `pattern`, `tags`, `summary`, `highlights`. `pattern` picks the generated cover art (`orb`, `grid`, `type` or `scan`). |
| `skills` | Skill groups and percentage bars |
| `experience` | Timeline entries in the portfolio |
| `contact` | Headline, blurb, **email** (with copy-to-clipboard button), socials, response time and note. **The shipped email and handles are demo placeholders.** |
| `caseFile` | The story layer: case number, subject, age, last-seen, status, summary, recovered `log[]` lines, `logFooter`, `goodbyeTitle`, `goodbye[]` paragraphs and `resolution`. |

Change the values, reload, done — no other file needs editing. The game's *mechanics* (the
code, the four clues, hints and objectives) live separately in `src/game/logic.js`; the
in-world inspect copy is in `src/game/inspect.js`. If you change the room number, the time
or the case-file title, update those two files (and the door plate / clock / flyer text in
`src/room/`) to match.

To replace the CRT boot branding, search for `HAZIQ.OS` / `HAZIQVISION` in `index.html`,
`src/os/os.js`, `src/os/apps.js` and `src/room/textures.js`.

---

## Tests

```bash
npm test               # unit tests for the game rules (node --test), ~0.1s
npm run build          # e2e runs against dist/
npx playwright install chromium   # once, if you haven't installed the browser
npm run test:e2e       # full real-input playthrough, writes reports/e2e/
```

- **`tests/logic.test.mjs`** — 14 unit tests over the pure rules in `src/game/logic.js`:
  code derivation and validation, clue logging, objectives, hints, case unlock, end state.
- **`tests/e2e.mjs`** — boots the production build in headless Chromium and plays the whole
  game the way a person would: real clicks, mouse drags for look, real `W/E/Tab/H/F/Esc`
  key presses, typing in the terminal and the case-file form, opening every desktop app,
  walking to the door and replaying. It only *reads* `window.__room404.getState()` to assert
  what happened — it never sets state.

  Because CI machines have no GPU, the test uses the game's own Low quality + reduced-motion
  settings and declines pointer lock so the built-in drag-to-look fallback is exercised
  (software WebGL is slow, so a full run takes a few minutes). It writes screenshots for each
  stage plus `reports/e2e/report.json`. Override the port with `E2E_PORT=4180 npm run test:e2e`.

`window.__room404.getState()` is a read-only snapshot (phase, objective, clues, flags,
elapsed time, prompt, player position, OS state, settings, fps) — handy for debugging.

---

## How it's built

```
index.html              static shell: loading, title, HUD, overlays, OS root
src/main.js             renderer + post-processing, loop, input, interactions, endings
src/style.css           game shell, title, HUD, inspect / journal / pause / ending overlays
src/portfolio.js        ← ALL editable portfolio + case-file content
src/audio.js            procedural Web Audio: drones, rain, PC hum, footsteps, tape, thunder
src/game/logic.js       pure game rules (code, clues, objectives, hints)
src/game/inspect.js     HTML for inspect overlays, journal and ending
src/os/os.js            HAZIQ.OS 98 window manager, boot, terminal, case-file unlock flow
src/os/apps.js          app markup (portfolio, projects, case file, terminal, readme, …)
src/os/icons.js         inline SVG icon set
src/os/os.css           CRT bezel, scanlines, desktop, windows, taskbar, apps
src/room/textures.js    procedural canvas textures (walls, wood, posters, labels, CRT screen)
src/room/world.js       assembles the scene: lights, dust, flashlight, hotspots, frame updates
src/room/world-room.js  room shell, window + rain, corkboard, door, decor
src/room/world-desk.js  desk, drawer, lamp, clutter, CRT, tower, keyboard, chair
src/room/world-furnish.js bed, dresser, alarm clock, answering machine, wardrobe, clutter
src/room/utils.js       room constants, colliders, geometry/material helpers
tests/                  unit + e2e tests
.agents/skills/         installed gamedev skill pack + skills-lock.json
AGENTS.md               skill router instruction for coding agents
```

**Rendering.** three.js WebGL renderer with ACES tone mapping, a shadow-casting cool
moonlight (directional), a warm shadow-casting desk-lamp spot, CRT point light, alarm-clock
glow, hallway strip under the door, lightning pulses and a low IBL environment. High quality
adds `EffectComposer` with `UnrealBloomPass`, a custom chromatic-aberration + film-grain +
vignette `ShaderPass`, and `OutputPass`. Every texture — wallpaper, corkboard, flyer,
polaroids, posters, labels, the clock face and the CRT's live desktop — is drawn procedurally
to canvas after the bundled fonts have loaded.

**Movement & interaction.** First-person controller with axis-separated AABB collision
against five furniture blockers and the room bounds. Hotspots are world-space AABBs tested
with a ray from screen centre; the nearest one within reach becomes the prompt. The clock and
the CRT are redrawn live on their canvas textures (the clock ticks 3:07 → 3:08 and the CRT
desktop mirrors case-unlocked state).

**Audio.** `GameAudio` synthesises everything with Web Audio — no audio files. Sound
starts on the first click of *Enter Room 404* (browser autoplay policy). The voicemail's
voice uses the browser's speech synthesis when available; the full transcript is always on
screen, so no clue is audio-only.

---

## Game-dev skill pack

This project was built with the **awesome-gamedev-agent-skills** pack:
<https://github.com/gamedev-skills/awesome-gamedev-agent-skills>.

- The skills are vendored in [`.agents/skills/`](.agents/skills/) (83 skills including
  `game-loop`, `game-visuals`, `game-ui-ux`, `fps-shooter`, `audio-design`, `game-docs`,
  `web-game-playtest` …) with [`skills-lock.json`](skills-lock.json).
- [`AGENTS.md`](AGENTS.md) tells coding agents to load the `router` skill first; the router
  lives at `.agents/skills/router/SKILL.md` and routes any game-development request to the
  right specialist skill. To update the pack, re-install it from the repository above using
  its own instructions.

---

## Screenshots

| | |
|---|---|
| ![Title screen](docs/screenshots/01-title.png) Title screen | ![Room 404](docs/screenshots/02-room.png) Room 404, 03:07 AM |
| ![HAZIQ.OS 98 portfolio](docs/screenshots/03-os-portfolio.png) HAZIQ.OS 98 — My Portfolio | ![Case File 404 unlocked](docs/screenshots/04-os-casefile.png) Case File 404, unlocked at 03:08 |

More in [`docs/screenshots/`](docs/screenshots/):

| | |
|---|---|
| ![Flashlight on](docs/screenshots/02b-room-flashlight.png) Flashlight on | ![Case notes](docs/screenshots/05-case-notes.png) Case notes (`Tab`) |
| ![HAZIQ.OS 98 Projects](docs/screenshots/06-os-projects.png) HAZIQ.OS 98 — Projects | ![Terminal](docs/screenshots/07-os-terminal.png) Terminal |
| ![Case File 404 locked](docs/screenshots/11-os-casefile-locked.png) Case File 404, locked | ![Alarm clock](docs/screenshots/09-inspect-clock.png) Inspecting the frozen clock |
| ![Corkboard](docs/screenshots/10-inspect-corkboard.png) The corkboard | ![Ending](docs/screenshots/08-ending.png) The ending |

The end-to-end run's own screenshots land in `reports/e2e/` each time you run `npm run test:e2e`.

---

## Notes & limitations

- Single-room experience, roughly 10–20 minutes if you read everything; designed as a
  portfolio piece you can finish in one sitting.
- No save game; a run resets when you reload or press *Play again*.
- Speech synthesis for the voicemail depends on the browser/OS voices; captions carry every
  clue. If Web Audio is blocked, the game still plays (silently).
- WebGL 2 is required. If it cannot start, the loading screen shows a short error instead of
  a blank page.
- `src/portfolio.js` is demo copy. Replace it — especially the fabricated contact details —
  before using this as your own portfolio.
