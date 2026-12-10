# Feature matrix — clean rebuild
Status: Implemented, Limited, Experimental, Not implemented.

| Requirement group | Status | Evidence |
|---|---|---|
| Seeded deterministic world fields | Implemented | core/rng.js, world/generate.js, tests/core.test.js |
| Regional biome fields | Limited | multi-scale terrain and basic classification |
| Rivers, watersheds, lakes, water budget | Not implemented | planned hydrology |
| Climate, seasons, rainfall | Not implemented | planned climate |
| Fixed ticks, pause, step, speed | Implemented | core/clock.js |
| Camera pan, pinch, wheel | Implemented | input/pointer.js |
| Organism identity and typed-array state | Implemented | organisms/model.js |
| Articulated segment trail and segment age | Limited | fixed eight-segment trail; no variable growth |
| Movement and local food seeking | Implemented | simulation/systems.js |
| Spatially bounded perception | Limited | nearest plant within radius; no FOV/rays/noise/memory |
| Energy, hydration and ageing | Limited | metabolic cost and dehydration; no water search/drinking |
| Plant growth and finite local nutrients | Limited | cell nutrient reserve and biomass caps |
| Grazing and energy transfer | Implemented | simulation/systems.js |
| Death and detritus accounting | Limited | mass to decaying detritus pool |
| Heritable bounded genomes and mutation | Implemented | genetics/genome.js, tests/evolution.test.js |
| Packed heritable neural controllers | Limited | fixed 4-input / 2-output linear controller; neural outputs affect steering |
| Species assignment and population counts | Limited | genome-distance clustering; no reproductive speciation yet |
| Pedigree and immutable founder snapshots | Limited | founder records; offspring API tested, no active reproduction |
| Fitness scoring and selection | Not implemented | Phase 4+ |
| Plant genomes, branching, lifecycle, spores | Not implemented | later phase |
| Reproduction and gestation | Not implemented | Phase 4 |
| Combat, predation, injury, contests | Not implemented | Phase 4 |
| Five fusion topologies | Not implemented | Phase 5 |
| Scenario Lab and persistence | Not implemented | Phase 6 |
| Observatory and parameter encyclopedia | Limited | live FPS, tick timing, populations and biomass |
| CPU profiler | Limited | per-tick timing and spatial-query count |
| WebGL2/GPU compute | Not implemented | CPU reference first |
| Mobile touch camera | Implemented | pointer drag and pinch |
