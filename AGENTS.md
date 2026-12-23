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
