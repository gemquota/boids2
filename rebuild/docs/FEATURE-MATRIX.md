# Feature matrix — clean rebuild
Status: Implemented, Limited, Experimental, Not implemented.

| Requirement group | Status | Evidence |
|---|---|---|
| Seeded deterministic world fields | Implemented | core/rng.js, world/generate.js |
| Regional biome fields | Limited | multi-scale terrain and basic classification |
| Rivers, watersheds, lakes, water budget | Not implemented | Phase 6+ |
| Climate, seasons, rainfall | Not implemented | Phase 6+ |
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
| Social, aggression, body scale and pigment gene effects | Implemented | simulation/systems.js, render/renderer.js |
| Species assignment and live population counts | Implemented | evolution/species.js |
| Immutable founder/offspring pedigree | Implemented | lineage/graph.js |
| Mating, gestation and offspring | Implemented | reproduction/reproduction.js |
| Offspring neural/genetic inheritance | Implemented | reproduction/reproduction.js |
| Predation and energy transfer | Implemented | simulation/systems.js |
| Fitness selection | Limited | survival, energy and mating eligibility; no explicit long-horizon fitness scalar |
| Five distinct fusion topologies | Implemented | fusion/fusion.js |
| Fusion lifecycle and fused controller runtime | Implemented | fusion/lifecycle.js, simulation/systems.js |
| Scenario Lab and full runtime persistence | Not implemented | Phase 6 |
| Observatory and parameter encyclopedia | Limited | live FPS, ecology, births, predation, fusion, species |
| CPU profiler | Limited | per-tick timing and spatial-query count |
| WebGL2/GPU compute | Not implemented | CPU reference first |
| Mobile touch camera | Implemented | pointer drag and pinch |
| Advanced courtship, parental care, territorial injury | Not implemented | later expansion |
