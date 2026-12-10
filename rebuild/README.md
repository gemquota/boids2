# BOIDS // EVOLUTIONARY FIELD — clean rebuild
Serve this directory with `python3 -m http.server 8080` and open `http://localhost:8080`. Run all tests with `node --test`; syntax check with `npm run check`.

## Architecture
- `src/core`: deterministic random generator and fixed-step clock.
- `src/world`: procedural habitat fields, landmass families and spatial grid.
- `src/organisms`, `src/plants`: compact typed-array entity stores.
- `src/genetics`, `src/neural`: bounded heritable traits and 4-4-2 neural controllers.
- `src/evolution`, `src/lineage`: species assignment and immutable pedigree snapshots.
- `src/reproduction`: mating, gestation and offspring inheritance.
- `src/fusion`: five distinct controller topologies and fusion lifecycle.
- `src/scenarios`: versioned scenario schema, presets, validation and JSON serialization.
- `src/simulation`: authoritative state and ordered ecology/evolution systems.
- `src/render`: read-only Canvas2D reference renderer.
- `src/input`: pointer drag, pinch and wheel camera controls.
- `src/telemetry`: tick timing, population/biomass counters and Observatory summaries.
- `tests`: Node built-in deterministic regression tests.

## Phase status
- Phase 1: deterministic world, fixed ticks, camera, reference renderer and baseline controls.
- Phase 2: plants, organisms, metabolism, movement, spatial queries and nutrient/biomass accounting.
- Phase 3: eight heritable traits, bounded inheritance/mutation, 4-4-2 neural networks, species classification and immutable lineage.
- Phase 4: sexual reproduction, gestation, inherited offspring, predation and ecological selection.
- Phase 5: parallel, shared-trunk, hierarchical, serial and modular controller fusion.
- Phase 6: Scenario Lab with six presets, mini-world sizing, landmass family/count, tide offset, founder genetics, fusion-ready cohorts, browser save/load and versioned JSON import/export.
- Phase 7: live Observatory, population and ecology telemetry, performance counters, compact mobile navigation and runtime controls.

## Scenario workflow
1. Select one of the five topology presets or the mixed gauntlet.
2. Configure the mini-world, founder traits and landmass.
3. Generate a fresh isolated simulation. Compatible founders are primed when enabled.
4. Save in the current browser or export a versioned JSON file. Import validates the format and clamps numeric inputs.

## Known limitations
This remains a CPU reference simulation with a Canvas2D renderer. It does not implement GPU compute/GPU-resident physics, full hydrology or climate, recurrent neural memory, advanced courtship, parental care, territorial injury, variable segment count, plant genomes or an explicit long-horizon fitness scalar. Observatory timings are measurements of this CPU implementation, not GPU benchmarks. See `docs/PHASE-3.md` through `docs/PHASE-7.md`.
