# Phase 3 — heredity, neural control and lineage

## Implemented
- Eight bounded heritable traits: speed, perception radius, metabolic demand, social tendency, aggression, body scale, mutation rate and pigment hue.
- Deterministic parental allele inheritance with bounded mutation and genome validation.
- Heritable 4-input / 4-hidden / 2-output neural controllers, packed into typed arrays, with crossover and mutation.
- Neural outputs drive steering; genome traits affect movement, perception, metabolic demand, group cohesion/alignment, predation tendency, segment spacing and visible pigment/body scale.
- Species assignment by normalized genome distance, generation-aware records and live population counts.
- Founder and offspring pedigree records preserve immutable genome and controller snapshots.

## Boundaries
Fitness selection is expressed through differential survival, energy acquisition, mating eligibility and predation. There is not yet a long-horizon explicit fitness score or population cap controller. Sensory input remains a compact local feature vector, not full ray-cast vision or recurrent memory.
