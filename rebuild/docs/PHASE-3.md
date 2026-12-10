# Phase 3 — Heredity, neural control and lineage

## Implemented in this slice
- Eight bounded heritable traits: speed, perception radius, metabolic demand, social tendency, aggression, body scale, mutation rate and pigment hue.
- Deterministic parental allele inheritance with bounded mutation and genome validation.
- A compact 4-input / 2-output neural controller. Ten weights per organism are inherited/mutated by reusable primitives; controller evaluation uses packed typed-array storage.
- Species assignment by normalized genome distance, with live population counts.
- Founder pedigree records and immutable genome snapshots.
- Organism steering now blends food/crowd signals with its heritable neural controller. Metabolic demand and movement/perception parameters are sourced from the genome.

## Explicit limitations
- No reproduction or mating is active yet; offspring inheritance primitives are tested but will be connected in Phase 4.
- Neural networks are currently fixed-topology linear controllers with tanh outputs, not evolving hidden-layer networks.
- Species are assigned on initialization; lineage/species transitions during reproduction arrive with reproduction.
- Social tendency, aggression, body scale and pigment are stored but do not yet affect ecology or rendering.
- No fitness scoring or population-level selection pressure beyond existing survival/metabolism.

## Acceptance checks
Run `node --test` from this directory. Phase 3 tests cover deterministic genomes/controllers, validation, bounded inheritance, species separation/counts, immutable pedigree snapshots and deterministic neural-driven ticks.
