# Game development instructions

For any game-development task, load the `router` skill first and follow the skill it points to.

Project: **ROOM 404** — a fresh Babylon.js starter. This repo was emptied and
reinstalled per request; the previous three.js game remains in git history on
`main` (commit `88b2b33`) and is no longer in the working tree.

## Stack

- **Babylon.js** via `@babylonjs/core` (^9.40.0, see `package.json`) + Vite 8.
  Entry: `index.html` → `src/main.js` (minimal starter scene; replace with a game).
  Run: `npm run dev` (0.0.0.0:5173) · Build: `npm run build` · Preview: `npm run preview` (0.0.0.0:4173).

## Installed agent skills

- `.agents/skills/` — `awesome-gamedev-agent-skills` (83 skills incl. `router`),
  installed with `npx skills add gamedev-skills/awesome-gamedev-agent-skills -y`
  (see `skills-lock.json`). The installer also created `.claude/skills` symlinks
  so Claude Code-style agents read the same pack.
- The 30 prototypes from the Drive **BUILD** folder are also registered in
  `.agents/skills/` as `build-<name>-prototype` (e.g. `build-surf-prototype`),
  copied from `BUILD/build-<name>/skills/prototype/SKILL.md` with the
  frontmatter `name` adjusted to match the folder. When the user names a BUILD
  theme, load the matching `build-<name>-prototype` skill.
- `BUILD/` — pristine copy of the Google Drive BUILD folder: 30 Claude Code
  plugins (`BUILD/build-*/.claude-plugin/plugin.json` +
  `BUILD/build-*/skills/prototype/SKILL.md`) and `BUILD/README.txt`.
  In Claude Code they run as `claude --plugin-dir ./BUILD/build-surf` then
  `/build-surf:prototype`. Folders here are named after each `plugin.json`'s
  true `name` (a few Drive folder labels were mismatched with their contents).

## Babylon.js note

The gamedev pack has **no dedicated Babylon.js skill**. For Babylon work use
the router's custom-engine fallback plus the engine-neutral disciplines
(`game-visuals`, `camera-systems`, `shader-programming`,
`performance-optimization`, `game-feel`, `input-systems`, `save-systems`,
`audio-design`, `create-game-assets`, `web-game-playtest`) and the `threejs-*`
skills as the closest web-3D analogues, adapting APIs to Babylon.js.

See `CAPABILITIES.md` for the full list of what the installed skills, BUILD
plugins and libraries can do.
