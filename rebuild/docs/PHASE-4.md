# Phase 4 — reproduction and ecological competition

## Implemented
- Sexed organisms with maturity, pair compatibility, mating cooldown and gestation state.
- Offspring inherit recombined parental genomes and neural weights, then undergo bounded mutation.
- Births receive new species assignment and immutable pedigree snapshots with both parents and generation depth.
- Predation is enabled by heritable aggression and relative weakness; successful attacks kill prey, transfer energy and route biomass into detritus.
- Birth, predation and death counters are tracked separately.

## Boundaries
No complex courtship display, sex-specific morphology, parental care, egg clutches, territorial combat, wound healing, or trophic guild specialization. Reproduction currently requires same-species mature compatible pairs and sufficient energy. Selection operates through survival and reproductive eligibility rather than a separately optimized fitness scalar.
