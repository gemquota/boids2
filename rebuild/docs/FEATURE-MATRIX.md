# Feature matrix — clean rebuild
Status: Implemented, Limited, Experimental, Not implemented.

| Requirement group | Status | Evidence |
|---|---|---|
| Seeded deterministic world fields | Implemented | core/rng.js, world/generate.js |
| Regional biome fields | Limited | multi-scale terrain and basic classification |
| Landmass families and island counts | Implemented | world/generate.js |
| Tide / sea-level offset | Limited | scenario terrain offset, not dynamic tides |
| Rivers, watersheds, lakes, water budget | Not implemented | future hydrology work |
| Climate, seasons, rainfall | Not implemented | future climate work |
| Fixed ticks, pause, step, speed | Implemented | core/clock.js |
| Camera pan, pinch, wheel | Implemented | input/pointer.js |
| Organism identity and typed-array state | Implemented | organisms/model.js |
| Articulated segment trail and segment age | Limited | fixed eight-segment trail; no variable growth |
| Movement and local food seeking | Implemented | simulation/systems.js |
| Spatially bounded perception | Limited | nearest plant within radius; no FOV/rays/noise/memory |
| Energy, hydration and ageing | Limited | metabolic cost and dehydration; no water search/drinking |
| Plant growth and finite local nutrients | Limited | cell nutrient reserve and biomass caps |
| Grazing and energy transfer | Implemented | simulation/systems.js |
| Death and detritus accounting | Implemented | simulation/systems.js |
| Eight heritable bounded genome traits | Implemented | genetics/genome.js |
| Bounded recombination and mutation | Implemented | genetics/genome.js |
| 4-4-2 heritable neural controllers | Implemented | neural/controller.js |
| Species assignment and live population counts | Implemented | evolution/species.js |
| Immutable founder/offspring pedigree | Implemented | lineage/graph.js |
| Mating, gestation and offspring | Implemented | reproduction/reproduction.js |
| Offspring neural/genetic inheritance | Implemented | reproduction/reproduction.js |
| Predation and energy transfer | Implemented | simulation/systems.js |
| Fitness selection | Limited | survival, energy and mating eligibility; no explicit long-horizon scalar |
| Five distinct fusion topologies | Implemented | fusion/fusion.js |
| Fusion lifecycle and fused controller runtime | Implemented | fusion/lifecycle.js, simulation/systems.js |
| Six Scenario Lab presets | Implemented | scenarios/scenario.js |
| Mini-world founder and terrain editor | Implemented | Scenario Lab controls |
| Versioned JSON import/export and browser save/load | Implemented | scenarios/scenario.js, main.js |
| Observatory ecology and population telemetry | Implemented | telemetry/observatory.js |
| Runtime speed, pause and step controls | Implemented | main.js, core/clock.js |
| CPU tick profiler | Limited | per-tick timing and spatial-query count |
| WebGL2/GPU compute | Not implemented | CPU reference first |
| Mobile touch camera and compact panel | Implemented | input/pointer.js, styles.css |
| Advanced courtship, parental care, territorial injury | Not implemented | future expansion |
