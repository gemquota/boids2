# Architecture and ownership

| Module | Owns | Must not own |
|---|---|---|
| core/rng | deterministic random stream and coordinate hash | world or UI state |
| core/clock | fixed-step scheduling | rendering cadence |
| world/generate | terrain and habitat fields | camera or entity state |
| simulation | authoritative tick/state | drawing or DOM |
| render | read-only visualization | gameplay mutation |
| input | camera intent | simulation decisions |
| UI (main.js, Phase 1) | explicit user controls | hidden simulation changes |
| tests | reproducible assertions | runtime code paths |

The simulation tick is independent of requestAnimationFrame. Render frames may be dropped without changing simulation results. Future systems are added as explicit tick stages with stable order and isolated tests.
