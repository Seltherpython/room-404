# Pattern-01 — how this upgrade was built

Pattern-01 is the working method used for the mobile + graphics pass on
**Ashfall Isle**: pull design references from the Drive `BUILD` folder,
decompose them with the awesome-gamedev agent skills installed in
`.agents/skills/`, teardown open-source games/examples from GitHub, then
port the techniques into the repo's Babylon.js game.

## 1. Drive BUILD prototypes (design references)

The 30 `build-*` prototypes live in `BUILD/` (mirrored in setup, registered
as `build-<name>-prototype` skills). They are creative briefs, not code —
each names a *look and a behaviour*. The ones that drove this pass:

| Brief | Extracted technique | Where it landed |
|---|---|---|
| `build-ship` — "The ocean moves. So does the ship." | sea motion, ship in weather | animated water normals + bobbing shoreline, cloth sail ripple, clearcoat hull paint |
| `build-harbour` — layered wave field, foam wake, reflected crane lights | layered water, reflections of lights | scrolling dual-flow water normals (u/v), planar `MirrorTexture` reflection (desktop), additive glow billboards at torches/shrine/fires |
| `build-storm` — meteor hits the sea, luminous plume | storm atmosphere over water | rain squalls + night drizzle, greyed sky/fog while raining |
| `build-forest` — tree → leaf → cells scales | depth inside a tree | layered canopies: dark inner core, mid blob ring, sunlit top accents, bare branches, 4-tier pines |
| `build-car` — mirrored panels, glass, PBR paint | paint/glass PBR values | hull paint roughness 0.42 + clearcoat 0.95, glass roughness 0.05, metals (gold bell 0.92/0.32, rust 0.65/0.52) |
| `build-shipyard` — fog, cloth | volumetric-feeling fog, cloth | exponential fog deepened by rain/haunting, torn-sail vertex wave |
| `build-paint` — washes of colour | painterly colour fields | vertex-colour terrain washes (already in world.js) |

## 2. Awesome-gamedev skills (.agents/skills/, 113 installed)

The skills are the *procedure library*; the BUILD briefs are the *art
direction*. How the two compose in this repo:

- **Router skill** (`router`) → routes a request to the right discipline
  skills, exactly as `AGENTS.md` instructs.
- `performance-optimization` → set a frame budget, fix the biggest cost:
  mobile drops bloom + planar reflection, caps pixel ratio (1.35), halves
  shadow-map size and grass/rain counts; decor within 75 m only (LOD cull).
- `threejs-materials-lighting` / `game-visuals` → light hierarchy: one warm
  key source (sun/moon directional), cool sky fill (hemisphere), practicals
  (torches/fires) as limited point lights + glow billboards.
- `shader-programming` → procedural canvas textures (tileable value-noise
  and voronoi-crack heightfields baked to normal maps at runtime).
- `rpg`, `survival-crafting`, `save-systems`, `input-systems` → the game
  systems from the first pass; touch joystick/buttons + pinch zoom here.
- Babylon specifics override engine-specific skill text: e.g. three.js
  `Reflector` ≡ Babylon `MirrorTexture`; ACES via
  `ImageProcessingConfiguration.TONEMAPPING_ACES`; bloom via
  `DefaultRenderingPipeline`.

Net workflow: **brief (Drive) → procedure (skills) → engine API
(Babylon docs/code) → repo code**, verified by playing the build.

## 3. Open-source teardown (GitHub)

Cloned (depth-1, sparse, kept outside the repo in `/tmp/three-ref`, 8.6 MB)
**mrdoob/three.js — `examples/jsm/objects/`**:

- `Water.js` — renders a planar reflection to a 512² target, scrolls a
  normals texture in two flows, sun glitter + fresnel mix. Ported as:
  `MirrorTexture` (ratio 0.35) + PBR water with scrolling procedural
  normals. (three.js Water2/WaterMesh variants checked too.)
- `Reflector.js` — oblique near-plane clipping (`clipBias`) so below-plane
  geometry doesn't bleed into the reflection. Babylon's `MirrorTexture`
  handles plane clipping internally; same render-list discipline applied.
- `Sky.js` — Rayleigh/Mie atmosphere scattering uniforms. Approximated
  here with a procedural sky-gradient environment texture, exponential
  fog, and sun/moon sprites (a full scattering shader is out of budget
  for mobile).

Techniques were ported, not copied — no third-party code ships in the game.

## 4. Implemented vs approximated (honesty ledger)

Implemented literally: PBR metalness/roughness on gold/rust/hull/water/
glass; clearcoat on hull paint + bell; ACES tonemapping; bloom (desktop);
procedural normal mapping (noise + voronoi crack) on wood/stone/plaster/
terrain/leaves; soft blob contact shadows under houses/tower/well/trees/
all player structures; GPU rain particle streaks (2,600 desktop / 900
mobile capacity, night drizzle + random squalls); dust motes by day;
additive volumetric-feel glow billboards at every flame/orb; planar
reflection (desktop) / sky-gradient env reflection (mobile); scrolling
layered water normals + tide bob; sail cloth vertex ripple; distance LOD
culling of berries/herbs (Babylon frustum-culls everything else per-mesh);
analytic ground-height alignment for characters/creatures (slope IK-lite);
mobile adaptive quality + touch controls + pinch zoom + safe-area HUD.

Approximations: raymarched clouds → soft sprite puffs + fog; voronoi
*fracture* → voronoi crack bump texture; cloth *simulation* → CPU sine
vertex wave (121 verts); subsurface scattering → emissive wrap on shade/
skin materials; depth absorption → water alpha + fog; atmospheric
scattering → gradient sky + fog; motion blur → skipped deliberately
(the brief itself says keep surfaces sharp, and it costs a full-screen
pass on mobile).

Image generation (pattern step): `assets/naila-concept.jpg` (title-screen
art) and `assets/shade-concept.jpg` were generated as character/creature
design references. In-game characters remain animated procedural rigs —
there is no reliable repo that turns a concept image into a rigged,
animatable game character at this fidelity, so the rigs (which already
support walk cycles, swings, downed poses) are the correct engineering
choice; the images anchor the art direction instead.

## 5. Mobile profile

`main.js` detects coarse pointers / narrow screens and switches:
pixel-ratio cap 1.35, 1024px shadows, bloom off, planar reflection off
(env-gradient instead), grass 420→200, rain 2600→900, dust 520→220.
Touch: virtual joystick, Jump/Attack/Use buttons, drag-orbit camera,
two-finger pinch zoom, tap-to-attack, `touch-action: none`,
`overscroll-behavior: none`, safe-area HUD padding, viewport-fit=cover.
