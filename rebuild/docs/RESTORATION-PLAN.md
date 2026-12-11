# Restoration plan: legacy-first, parity-gated rebuild

## Decision

The clean rebuild is not a replacement for the existing BOIDS experience. The existing application at `https://gemquota.github.io/boids/` remains the visual and behavioural reference. The clean rebuild is retained as an isolated experiment at `/lab.html`.

The default entry at `/index.html` now opens the original experience. The comparison switch exposes the experimental rebuild without deleting, rewriting, or embedding legacy source code into the new simulation.

## Why the rebuild regressed

The rebuild currently renders a small grid-based world with simple line organisms through Canvas2D. Its own feature matrix marks important legacy systems as limited or absent. It is missing or materially reduces:

- Detailed centipede morphology, variable body growth, segment artwork and animation.
- The original procedural terrain, environment fields, water systems, climate and habitat detail.
- Plant morphology, inherited plant genomes, branching development, spores and phenology.
- Vision/ray sensing, private target memory, neural steering complexity and richer behavioural response.
- Detailed trophic interactions, combat, injury, predation, energy transfer and carcass dynamics.
- Species, lineage, kinship, selection, historical analysis and the broader observatory.
- The visual density, layered rendering and simulation scale of the established application.

A feature being present in a simplified form is not parity. The clean rebuild's current matrix is an implementation inventory, not evidence that the old experience has been reproduced.

## Restoration sequence

### R0 — Protect and compare

- Keep the existing GitHub Pages application untouched.
- Keep the clean rebuild isolated at `/lab.html`.
- Make the legacy application the default production experience.
- Keep a visible switch between the two so regressions can be compared directly.

### R1 — Recover visual identity

- [In progress] Replace flat biome-cell fills with deterministic multi-scale terrain detail, height-gradient bump lighting, crisp shore edges and depth-shaded water. This is a first rendering pass, not a port of the legacy terrain engine.
- [In progress] Replace plain polylines with individually shaded body plates, paired legs, head/eye/antenna detail and contact shadows. The rebuild still has a fixed eight-segment body and does not yet use the legacy sprite atlas or morphology system.
- [In progress] Render plants as branching silhouettes rather than single dots. Plant genetics, developmental structures and environmental overlays are still outstanding.
- Match camera scale, world density, lighting, water/shoreline treatment and selected-organism presentation.
- Verify on mobile, including the Adreno 710 class of WebGL2-capable device.

### R2 — Recover behavioural depth

- Port the established movement, vision, neural sensing and target memory.
- Restore plant development, resource competition, grazing, hydration and trophic energy flow.
- Restore combat, predation, injury, carcass attachment and growth.
- Restore reproduction, inheritance, speciation, kinship and selection.

### R3 — Integrate the new architecture

- Keep deterministic core state and isolated systems where they provide a real advantage.
- Introduce compatibility adapters around legacy behaviours instead of replacing them with simplified approximations.
- Integrate the five fusion topologies into the full organism lifecycle and visual representation.
- Keep Scenario Lab presets and JSON save/import/export as laboratory tooling, not the main experience.

### R4 — Performance without feature deletion

- Establish baseline frame-time and memory profiles against the legacy app.
- Preserve simulation behaviour while optimizing spatial queries, rendering and worker boundaries.
- Move measured bottlenecks to WebGL2/GPU paths incrementally; do not claim GPU residency until state and compute actually run there.
- Test at increasing population sizes on desktop and the target mobile GPU.

## Acceptance gates

The rebuild must not become the default again until all of the following are true:

1. The world looks at least as rich as the reference at equivalent zoom and population.
2. Centipedes visibly retain morphology, articulated growth and meaningful variation.
3. Plant growth and the core trophic loop run continuously without visual flicker or dead-world failure.
4. Movement, sensing, predation, reproduction and inheritance produce observable outcomes over a sustained run.
5. Fusion is visible and behaves correctly in the normal simulation, not only in isolated tests.
6. Mobile camera controls and panels work without obscuring the world.
7. Automated tests and a documented manual comparison pass on the target device.
8. Performance is measured against the old version at matched world/population settings.

Until those gates pass, the original experience remains the default.

## Current truth

- Original application: `https://gemquota.github.io/boids/`
- Experimental rebuild: `/lab.html`
- Default production route: original application, through the comparison launcher.
- New rebuild: CPU reference simulation with Canvas2D; not GPU compute.
- First visual restoration pass is committed in `src/render/renderer.js`; it is procedural and does not yet match the legacy sprite/terrain pipeline.
- No claim of full feature parity or runtime equivalence is made.
