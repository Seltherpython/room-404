# Game development instructions

For any game-development task, load the `router` skill first and follow the skill it points to.

- Skills are installed in `.agents/skills/` (82 skills + `router`), pinned by `skills-lock.json`.
  `.claude/skills/` links to the same files. Reinstall with
  `npx skills add gamedev-skills/awesome-gamedev-agent-skills -y`.
- Engine: **Babylon.js** (ES modules, `@babylonjs/core`). The pack has no Babylon skill, so the
  router's `references/custom-engines.md` path applies: use the discipline skills and check APIs
  against `node_modules/@babylonjs/core/**/*.d.ts`.
- Read `docs/PLAN.md` before changing story, puzzles, layout or the ghost.
- `npm test` checks game rules. `npm run test:e2e` plays the real build.

## Traps already hit

- Move the torch by assigning `light.position` and `light.direction`. Changing those vectors in place leaves its projection aimed where it was at load, and the light goes grey.
- Resize the canvas only just before a frame is drawn (`later()` in `main.js`). Resizing after a draw shows one black frame.
- The first mouse move after pointer lock is the browser re-basing the cursor. Drop it by order, not by a time window.
- Hands-on panels (`src/ui/tasks.js`) must fit without scrolling. Run `npm run test:panels` after touching them or `.card`.
- If the lighting changes, check the ghost with the torch on and off. Her brightness is set by hand in `ghost.js`.
