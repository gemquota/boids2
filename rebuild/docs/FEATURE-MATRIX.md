# Feature matrix — clean rebuild

Status: **Implemented**, **Limited**, **Experimental**, **Not implemented**.

| Requirement group | Phase 1 status | Evidence / target |
|---|---|---|
| Seeded deterministic world | Implemented | src/core/rng.js, src/world/generate.js, tests/core.test.js |
| Continuous terrain and regional fields | Limited | multi-scale elevation, moisture, temperature, biome arrays |
| Rivers, watersheds, lakes, water budget | Not implemented | planned world/hydrology.js |
| Climate, seasons, rainfall | Not implemented | planned world/climate.js |
| Fixed ticks, pause, step, speed | Implemented | src/core/clock.js |
| Camera pan, pinch, wheel zoom | Implemented | src/input/pointer.js |
| Organisms and articulated bodies | Not implemented | Phase 2 |
| Perception and neural control | Not implemented | Phase 2–3 |
| Energy, hydration, thermal survival | Not implemented | Phase 2 |
| Plants and resource loop | Not implemented | Phase 2 |
| Genetics, mutation, species, lineage | Not implemented | Phase 3 |
| Reproduction and gestation | Not implemented | Phase 4 |
| Combat, predation, biomass accounting | Not implemented | Phase 4 |
| Five fusion topologies | Not implemented | Phase 5 |
| Scenario Lab and advanced editor | Not implemented | Phase 6 |
| Save/load and migrations | Not implemented | Phase 6 |
| Observatory and parameter encyclopedia | Not implemented | Phase 7 |
| Profiler and repeatable benchmarks | Limited | FPS and fixed clock only; detailed timings/counts pending |
| WebGL2 and GPU compute | Not implemented | CPU reference first; measured migration later |
| Mobile-first touch input | Implemented | pointer drag, two-pointer pinch, wheel |
