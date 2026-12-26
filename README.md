# ROOM 404 — Babylon.js starter (fresh install)

This repo was **emptied and reinstalled** on request (the previous three.js
game is preserved in git history on `main`, commit `88b2b33`). What's here now:

## Installed

| Piece | Details |
|---|---|
| **Babylon.js** | `@babylonjs/core` ^9.40.0 (`package.json`), verified with a production build |
| **awesome-gamedev-agent-skills** | 83 skills in `.agents/skills/` (incl. `router`), via `npx skills add gamedev-skills/awesome-gamedev-agent-skills -y`; `.claude/skills` symlinks included. See `skills-lock.json` |
| **BUILD plugins (Google Drive)** | 30 Claude Code plugins installed into `BUILD/` (each: `.claude-plugin/plugin.json` + `skills/prototype/SKILL.md`) plus `BUILD/README.txt`. Also registered as agent skills in `.agents/skills/build-*-prototype` |

## Layout

```
index.html            Vite entry (canvas + HUD)
src/main.js           Minimal Babylon.js starter scene — replace with a game
vite.config.js        Dev/preview server config (0.0.0.0:5173 / 4173)
package.json          @babylonjs/core + vite, dev/build/preview scripts
.agents/skills/       83 gamedev skills + 30 build-*-prototype skills (= 113)
.claude/skills        Symlink to .agents/skills (created by the skills installer)
BUILD/                Drive BUILD folder: 30 build-* plugins + README.txt
AGENTS.md             Agent instructions (load `router` first for game tasks)
CAPABILITIES.md       Full capability list: libraries, plugins, skills
skills-lock.json      Pinned skills pack source/commit/hashes
```

## Run

```bash
npm install
npm run dev       # http://localhost:5173 (starter scene, drag to orbit)
npm run build     # production build to dist/
npm run preview   # preview the production build
```

## Notes

- The Drive BUILD folder also contained `Index.html` — a 279 KB searchable
  catalog of "1103 Claude Code plugins" (links only, no code). It was **not**
  copied into the repo; it remains in Drive folder `BUILD`
  (id `1_vnFL4gJhSHaV1bHBRoOHs1ReU9ISX0v`). Ask if you want it fetched.
- In Claude Code, BUILD plugins run as e.g.
  `claude --plugin-dir ./BUILD/build-surf` then `/build-surf:prototype`.
  In this workspace, say e.g. "build the surf prototype" and the matching
  `build-surf-prototype` skill is used.
- There is no Babylon.js skill in the gamedev pack; see `AGENTS.md` /
  `CAPABILITIES.md` for how Babylon work is routed.
