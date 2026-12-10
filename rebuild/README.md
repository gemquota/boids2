# BOIDS // EVOLUTIONARY FIELD — clean rebuild

Serve this directory with `python3 -m http.server 8080` and open `http://localhost:8080`. Run tests with `node --test`.

## Architecture
- `src/core`: deterministic random generator and fixed-step clock.
- `src/world`: procedural habitat fields and spatial grid.
- `src/organisms`, `src/plants`: compact typed-array entity stores.
- `src/genetics`, `src/neural`: validated heritable traits and packed controllers.
- `src/evolution`, `src/lineage`: species assignment and pedigree snapshots.
- `src/simulation`: authoritative state and ordered ecology systems.
- `src/render`: read-only Canvas2D visualization and camera.
- `src/input`: pointer drag, pinch and wheel camera controls.
- `src/telemetry`: tick timing and population/biomass counters.
- `tests`: Node built-in deterministic regression tests.

## Phase 2 mechanics
Organisms move with local food-seeking and crowd avoidance, maintain articulated segment trails, spend energy, hydrate/age, and die under starvation/dehydration or old age. Plants grow from finite cell-level nutrient reserves; grazing transfers plant biomass into organism energy. Dead organism mass enters a decaying detritus pool. Spatial grids bound local neighbour queries.

## Phase 3 mechanics
Each organism now carries a bounded heritable genome and packed neural controller. Founder genomes are seeded deterministically; reusable inheritance and mutation functions validate offspring genomes/controllers. Neural outputs influence steering, genome traits influence movement/perception/metabolic cost, species are assigned by genome distance, and founder pedigree records preserve immutable genome snapshots. See `docs/PHASE-3.md`.

## Known limitations
No active reproduction/mating, hidden-layer neural networks, fitness selection, or evolved species transitions yet. Several stored traits (social tendency, aggression, body scale and pigment) are not yet connected to visible/ecological effects. Perception is nearest-food detection rather than ray-cast vision. Hydration declines but water-seeking/drinking is not implemented. Plant resources are cell-local nutrient budgets, not a complete soil/water cycle. Canvas2D remains the CPU reference renderer; GPU compute is not implemented.
