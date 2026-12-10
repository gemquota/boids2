# BOIDS // EVOLUTIONARY FIELD — clean rebuild

Serve this directory with `python3 -m http.server 8080` and open `http://localhost:8080`. Run tests with `node --test`.

## Architecture
- `src/core`: deterministic random generator and fixed-step clock.
- `src/world`: procedural habitat fields and spatial grid.
- `src/organisms`, `src/plants`: compact typed-array entity stores.
- `src/simulation`: authoritative state and ordered ecology systems.
- `src/render`: read-only Canvas2D visualization and camera.
- `src/input`: pointer drag, pinch and wheel camera controls.
- `src/telemetry`: tick timing and population/biomass counters.
- `tests`: Node built-in deterministic regression tests.

## Phase 2 mechanics
Organisms move with local food-seeking and crowd avoidance, maintain articulated segment trails, spend energy, hydrate/age, and die under starvation/dehydration or old age. Plants grow from finite cell-level nutrient reserves; grazing transfers plant biomass into organism energy. Dead organism mass enters a decaying detritus pool. Spatial grids bound local neighbour queries.

## Known limitations
Perception currently uses nearest-food detection rather than ray-cast vision. Hydration declines but water-seeking/drinking is not implemented. Plant resources are cell-local nutrient budgets, not a complete soil/water cycle. Plant genetics, branching, reproduction, combat, neural controllers, climate cycles and GPU compute remain future work. Canvas2D is retained as the CPU reference renderer.
