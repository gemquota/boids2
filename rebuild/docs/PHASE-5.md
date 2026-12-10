# Phase 5 — five fusion architectures

Five controller-fusion topologies are implemented and selectable in simulation state via `settings.fusionType`:

1. **Parallel:** independent parental controllers execute side-by-side and their outputs are averaged.
2. **Shared-trunk:** parental first layers are blended into a shared hidden representation, then both parental output heads contribute.
3. **Hierarchical:** the first controller supplies a gate that modulates the second controller's outputs.
4. **Serial:** the first controller's outputs become two inputs to the second controller.
5. **Modular:** both controllers act as experts, with a state-dependent soft gate blending their outputs.

Fusion-ready, mature, energetic, same-species pairs in contact can fuse. One organism becomes the persistent host, the partner is absorbed, biomass/energy are partially combined, and the host uses the fused controller thereafter. The fusion registry preserves topology and parent identity. Fusions are separately counted from deaths.
