# BOIDS // EVOLUTIONARY FIELD — clean rebuild

Phase 1 is a runnable deterministic foundation, not a claim that the full ecosystem is implemented.

## Run
From this directory: `python3 -m http.server 8080`, then open `http://localhost:8080`. Run tests with `node --test`.

## Architecture
- `src/core`: seeded random generator and fixed-step clock.
- `src/world`: deterministic terrain, moisture, temperature and regional biome fields.
- `src/simulation`: authoritative state and tick transition.
- `src/render`: read-only Canvas2D reference renderer and camera transforms.
- `src/input`: pointer drag, pinch and wheel camera controls.
- `tests`: Node built-in deterministic regression tests.

Data flow: configuration/seed → world generation → authoritative simulation state → fixed tick → read-only renderer. UI reads counters and changes explicit configuration only.

## Phase 1 scope
Implemented: seeded terrain fields, continuous pan/zoom camera, deterministic fixed-step clock, pause/resume, single-step, speed control, world resolution and seed controls, mobile pointer gestures, basic deterministic tests.

Limited: terrain uses a compact multi-scale value-noise height field and regional classification. Hydrology, physical water budgets, weather, WebGL2 and GPU compute are not yet implemented. Rendering is Canvas2D intentionally, as the CPU reference.

Not implemented: organisms, plants, ecology, genetics, neural controllers, reproduction, combat, fusion, scenario editor, persistence and observatory. These are subsequent phases, not hidden behind UI toggles.

## Acceptance targets
- Same seed/resolution produces byte-identical typed terrain fields.
- Rendering does not mutate simulation state.
- Clock advances only in fixed steps and supports pause and explicit single-step.
- Browser runs without dependencies or build step.
