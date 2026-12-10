# BOIDS // EVOLUTIONARY FIELD — clean rebuild

Serve this directory with `python3 -m http.server 8080` and open `http://localhost:8080`. Run all tests with `node --test`.

## Architecture
- `src/core`: deterministic random generator and fixed-step clock.
- `src/world`: procedural habitat fields and spatial grid.
- `src/organisms`, `src/plants`: compact typed-array entity stores.
- `src/genetics`, `src/neural`: bounded heritable traits and 4-4-2 neural controllers.
- `src/evolution`, `src/lineage`: species assignment and immutable pedigree snapshots.
- `src/reproduction`: mating, gestation and offspring inheritance.
- `src/fusion`: five distinct controller topologies and fusion lifecycle.
- `src/simulation`: authoritative state and ordered ecology/evolution systems.
- `src/render`: read-only Canvas2D reference renderer.
- `src/input`: pointer drag, pinch and wheel camera controls.
- `src/telemetry`: tick timing and population/biomass counters.
- `tests`: Node built-in deterministic regression tests.

## Phase status
- Phase 1: deterministic world, fixed ticks, camera, reference renderer and baseline controls.
- Phase 2: plants, organisms, metabolism, movement, spatial queries and nutrient/biomass accounting.
- Phase 3: eight heritable traits, bounded inheritance/mutation, 4-4-2 neural networks, species classification and immutable lineage.
- Phase 4: sexual reproduction, gestation, inherited offspring, predation and ecological selection.
- Phase 5: parallel, shared-trunk, hierarchical, serial and modular controller fusion.

## Known limitations
No advanced courtship, parental care, territorial combat, complex sensory memory, recurrent neural networks, plant genomes, variable segment count, full hydrology/climate, Scenario Lab, long-horizon fitness scoring, GPU compute or GPU-resident physics. Canvas2D remains the CPU reference renderer. See `docs/FEATURE-MATRIX.md` and `docs/PHASE-3.md` through `docs/PHASE-5.md`.
