# Changelog

## 0.1.0 — Phase 1 foundation
- Added a clean, dependency-free browser application under `rebuild/`.
- Added seeded random generation, multi-scale procedural terrain fields and deterministic biome classification.
- Added fixed-step simulation clock, pause, single-step and speed control.
- Added read-only Canvas2D rendering and mobile camera gestures.
- Added deterministic Node test fixtures and implementation-status matrix.

## Migration
This is a clean implementation path and does not read legacy runtime snapshots. A versioned migration adapter will be introduced with Phase 6 persistence.
