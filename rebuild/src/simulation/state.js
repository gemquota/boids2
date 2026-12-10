import { generateWorld } from "../world/generate.js";
export function createSimulation({ seed = 20261211, resolution = 100 } = {}) {
  const world = generateWorld({ seed, width: resolution, height: Math.round(resolution * .62) });
  return { seed: seed >>> 0, tick: 0, world, settings: { systems: {} }, metrics: { steps: 0 } };
}
export function stepSimulation(state, dt) {
  // Phase 1 deliberately has no life systems yet. Time progression is authoritative and deterministic.
  state.tick++; state.metrics.steps++; state.simulatedSeconds = (state.simulatedSeconds || 0) + dt;
}