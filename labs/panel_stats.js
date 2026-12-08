// Single-pass, cached analytical helpers for Biology, Observatory, and Settings panels.
import { createKinshipIndex, summarizeKinship } from "../organisms/kinship.js";
import { energySummary } from "../organisms/energy.js";
import { combatSummary } from "../organisms/predation.js";
import { environmentSummary } from "../organisms/environment.js";
import { plantPhenology } from "../organisms/plant_genetics.js";
import { summarize } from "./observatory.js";
import { averageHistory } from "./history.js";

export const FAUNA_TRAIT_KEYS = [
  "speed", "perception", "metabolism", "fertility", "hue", "size", "mass",
  "attack", "damage", "defense", "attackSpeed", "aggression", "tracking",
  "sexDrive", "flee", "visionRange", "visionArc", "maneuverability", "attackCost",
  "carnivory", "fusionAffinity", "coordination"
];

export const FLORA_TRAIT_KEYS = [
  "growth", "branching", "rooting", "shadeTolerance", "droughtTolerance",
  "sporeRate", "dispersal", "waterAffinity", "lightAffinity", "pigment",
  "leafSize", "longevity"
];

const kinshipCache = { key: null, summary: null };

export function invalidatePanelCaches() {
  kinshipCache.key = null;
  kinshipCache.summary = null;
}

export function getCachedKinshipSummary(world, { forceFull = false } = {}) {
  const agents = world?.agents || [];
  const livingCount = agents.reduce((n, a) => n + (a && !a.dead ? 1 : 0), 0);
  const cacheKey = `${world?.seed ?? 0}:${agents.length}:${livingCount}:${world?.births ?? 0}:${forceFull ? "full" : "auto"}`;
  if (kinshipCache.key === cacheKey && kinshipCache.summary) return kinshipCache.summary;

  // Above 140 living agents, sample deterministically unless forceFull is requested so UI never stalls.
  const index = createKinshipIndex(agents);
  let result;
  if (!forceFull && livingCount > 140) {
    const living = agents.filter(a => a && !a.dead);
    const step = Math.max(1, Math.floor(living.length / 80));
    const sampled = living.filter((_, i) => i % step === 0).slice(0, 80);
    const partial = summarizeKinship(sampled, index);
    result = { ...partial, sampled: true, totalLiving: livingCount };
  } else {
    result = { ...summarizeKinship(agents, index), sampled: false, totalLiving: livingCount };
  }
  kinshipCache.key = cacheKey;
  kinshipCache.summary = result;
  return result;
}

export function computeFaunaPanelStats(world, speciesState = { species: [] }, { forceKinship = false } = {}) {
  const agents = world?.agents || [];
  const traitStats = {};
  for (const key of FAUNA_TRAIT_KEYS) {
    traitStats[key] = { sum: 0, min: Infinity, max: -Infinity, count: 0 };
  }
  const genomes = new Set();
  const guilds = { herbivores: 0, omnivores: 0, carnivores: 0 };
  const fusionAgents = { "1A-parallel": 0, "1B-shared-trunk": 0, "2C-hierarchical": 0, "4C-serial": 0, "7C-modular": 0, solo: 0 };
  let livingCount = 0;
  let deadCount = 0;
  let neuralConnectionsTotal = 0;
  let inbredCount = 0;
  let inbredSum = 0;
  let totalSegments = 0;

  for (const a of agents) {
    if (!a) continue;
    if (a.dead) {
      deadCount++;
      continue;
    }
    livingCount++;
    if (a.genome) genomes.add(a.genome);
    neuralConnectionsTotal += a.neural?.connections?.length || 0;
    totalSegments += a.segments || 1;
    if (Number.isFinite(a.inbreedingCoefficient)) {
      inbredCount++;
      inbredSum += a.inbreedingCoefficient;
    }
    const c = Number(a.traits?.carnivory || 0);
    if (c >= 0.35) guilds.carnivores++;
    else if (c >= 0.14) guilds.omnivores++;
    else guilds.herbivores++;

    if (a.fusionId != null && a.fusionTopology && fusionAgents[a.fusionTopology] !== undefined) {
      fusionAgents[a.fusionTopology]++;
    } else {
      fusionAgents.solo++;
    }

    const t = a.traits || {};
    for (const key of FAUNA_TRAIT_KEYS) {
      const v = Number(t[key]);
      if (!Number.isFinite(v)) continue;
      const st = traitStats[key];
      st.sum += v;
      if (v < st.min) st.min = v;
      if (v > st.max) st.max = v;
      st.count++;
    }
  }

  const traits = {};
  for (const key of FAUNA_TRAIT_KEYS) {
    const st = traitStats[key];
    traits[key] = st.count
      ? { mean: st.sum / st.count, min: st.min, max: st.max }
      : { mean: 0, min: 0, max: 0 };
  }

  const kinship = getCachedKinshipSummary(world, { forceFull: forceKinship });
  const topSpecies = [...(speciesState?.species || [])]
    .sort((a, b) => (b.members?.length || 0) - (a.members?.length || 0))
    .slice(0, 5)
    .map(sp => ({ id: sp.id, count: sp.members?.length || 0 }));

  return {
    livingCount,
    deadCount,
    totalCount: agents.length,
    genomeVariants: genomes.size,
    speciesCount: speciesState?.species?.length || 0,
    topSpecies,
    meanNeuralConnections: livingCount ? neuralConnectionsTotal / livingCount : 0,
    meanSegments: livingCount ? totalSegments / livingCount : 0,
    meanInbreeding: inbredCount ? inbredSum / inbredCount : 0,
    inbredCount,
    kinshipRejections: world?.kinshipRejections || 0,
    kinship,
    guilds,
    fusionAgents,
    traits
  };
}

export function computeFloraPanelStats(habitat) {
  const plants = habitat?.plants || [];
  const dayLength = habitat?.dayLength || 2400;
  const traitStats = {};
  for (const key of FLORA_TRAIT_KEYS) {
    traitStats[key] = { sum: 0, min: Infinity, max: -Infinity, count: 0 };
  }
  const chromosomes = new Set();
  const stages = { seedling: 0, juvenile: 0, mature: 0, senescent: 0 };
  let regulatorsTotal = 0;
  let nodesTotal = 0;
  let ageTotal = 0;
  let energyTotal = 0;
  let floweringCount = 0;
  let fruitingCount = 0;
  let storedFoodTotal = 0;

  for (const p of plants) {
    if (!p) continue;
    if (p.genome?.chromosome) chromosomes.add(p.genome.chromosome);
    regulatorsTotal += p.genome?.regulators?.length || 0;
    const nodes = p.nodes || [];
    nodesTotal += nodes.length;
    ageTotal += p.age || 0;
    energyTotal += p.energy || 0;
    if (p.stage && stages[p.stage] !== undefined) stages[p.stage]++;

    const phen = plantPhenology(p, dayLength);
    if (phen.tubeProgress > 0) floweringCount++;

    let hasFruit = false;
    for (const n of nodes) {
      storedFoodTotal += Number(n.food ?? 0);
      if (n.fruit && (n.fruit.food || 0) > 0.015) hasFruit = true;
    }
    if (hasFruit) fruitingCount++;

    const t = p.traits || {};
    for (const key of FLORA_TRAIT_KEYS) {
      const v = Number(t[key]);
      if (!Number.isFinite(v)) continue;
      const st = traitStats[key];
      st.sum += v;
      if (v < st.min) st.min = v;
      if (v > st.max) st.max = v;
      st.count++;
    }
  }

  const traits = {};
  for (const key of FLORA_TRAIT_KEYS) {
    const st = traitStats[key];
    traits[key] = st.count
      ? { mean: st.sum / st.count, min: st.min, max: st.max }
      : { mean: 0, min: 0, max: 0 };
  }

  const released = habitat?.sporesReleased || 0;
  const germinated = habitat?.sporesGerminated || 0;
  const buds = habitat?.asexualBuds || 0;
  const env = habitat ? environmentSummary(habitat) : { meanMoisture: 0.5, meanLight: 0.5, meanTemperature: 0.5, waterCoverage: 0 };
  const germinationRate = released > 0 ? germinated / released : 0;
  const sexualRatio = (germinated + buds) > 0 ? germinated / (germinated + buds) : 0;

  return {
    plantCount: plants.length,
    distinctChromosomes: chromosomes.size,
    regulatorsTotal,
    nodesTotal,
    meanAge: plants.length ? ageTotal / plants.length : 0,
    totalEnergy: energyTotal,
    storedFoodTotal,
    floweringCount,
    fruitingCount,
    stages,
    sporesReleased: released,
    sporesGerminated: germinated,
    asexualBuds: buds,
    plantDeaths: habitat?.plantDeaths || 0,
    driftingSpores: habitat?.spores?.length || 0,
    germinationRate,
    sexualRatio,
    biomeFit: {
      droughtVsDryness: traits.droughtTolerance.mean - (1 - env.meanMoisture),
      lightMatch: traits.lightAffinity.mean - env.meanLight
    },
    traits
  };
}

export function computeNeuralDiff(agent, agents = []) {
  const g = agent?.neural;
  if (!g) return null;
  let active = 0;
  let disabled = 0;
  let absWeightSum = 0;
  for (const c of g.connections || []) {
    if (c.enabled === false) disabled++;
    else {
      active++;
      absWeightSum += Math.abs(c.weight || 0);
    }
  }
  const hidden = (g.nodes || []).filter(n => n.kind === "hidden").length;
  const inputs = (g.nodes || []).filter(n => n.kind === "input").length;
  const outputs = (g.nodes || []).filter(n => n.kind === "output").length;
  const meanAbsWeight = active ? absWeightSum / active : 0;

  let popCount = 0;
  let popConns = 0;
  let popHidden = 0;
  for (const a of agents) {
    if (!a || a.dead || !a.neural) continue;
    popCount++;
    popConns += a.neural.connections?.length || 0;
    popHidden += (a.neural.nodes || []).filter(n => n.kind === "hidden").length;
  }
  const avgConns = popCount ? popConns / popCount : (active + disabled);
  const avgHidden = popCount ? popHidden / popCount : hidden;
  const brainEnergyPerTick = (g.nodes?.length || 0) * 0.000001 + active * 0.0000005;

  return {
    totalNodes: g.nodes?.length || 0,
    inputs,
    hidden,
    outputs,
    totalConnections: (g.connections || []).length,
    activeConnections: active,
    disabledConnections: disabled,
    meanAbsWeight,
    brainEnergyPerTick,
    deltaConnections: (g.connections?.length || 0) - avgConns,
    deltaHidden: hidden - avgHidden
  };
}

export function computeObservatorySnapshot(world, habitat, history, speciesState, fps = 60) {
  const summary = summarize(world, habitat);
  const combat = combatSummary(world.agents);
  const env = environmentSummary(habitat);
  const energy = energySummary(world);

  const fusionCounts = { "1A-parallel": 0, "1B-shared-trunk": 0, "2C-hierarchical": 0, "4C-serial": 0, "7C-modular": 0 };
  let activeFusions = 0;
  for (const f of world.fusions || []) {
    if (f?.state === "active") {
      activeFusions++;
      if (f.topology && fusionCounts[f.topology] !== undefined) fusionCounts[f.topology]++;
    }
  }
  const fusionEvents = world.fusionEvents || [];
  let fusionFailures = 0;
  for (const ev of fusionEvents) {
    if (ev?.type === "group-dissolved" || ev?.type === "colony-dissolved" || ev?.type === "detached") fusionFailures++;
  }

  let corpseBiomass = 0;
  let rottingCorpses = 0;
  let coldStressed = 0;
  let huddlingCount = 0;
  for (const a of world.agents) {
    if (a.dead) {
      if (!a.decomposed) corpseBiomass += a.mass || 0;
      if ((a.rot || 0) > 0.12) rottingCorpses++;
    } else {
      if ((a.coldStress || 0) > 0.08) coldStressed++;
      if (a.activity === "huddling") huddlingCount++;
    }
  }

  const trends = {
    population: averageHistory(history, "population", 12),
    injured: averageHistory(history, "injured", 12),
    biomass: averageHistory(history, "biomass", 12),
    predation: averageHistory(history, "predation", 12),
    plantGrowth: averageHistory(history, "meanPlantGrowth", 12)
  };

  const alerts = [];
  if (summary.population > 0 && summary.population < 15) alerts.push({ level: "warn", text: `Low population (${summary.population} alive)` });
  if (summary.population === 0) alerts.push({ level: "crit", text: "Population extinct" });
  if ((habitat?.plants?.length || 0) < 10) alerts.push({ level: "warn", text: `Sparse flora (${habitat?.plants?.length || 0} plants)` });
  if (fps > 0 && fps < 18) alerts.push({ level: "warn", text: `Low frame rate (${Math.round(fps)} FPS)` });
  if (summary.population > 0 && coldStressed / summary.population > 0.35) alerts.push({ level: "info", text: `Cold wave (${Math.round(coldStressed / summary.population * 100)}% cold-stressed)` });

  return {
    summary,
    combat,
    env,
    energy,
    speciesCount: speciesState?.species?.length || 0,
    activeFusions,
    fusionEventCount: fusionEvents.length,
    fusionFailures,
    fusionCounts,
    corpseBiomass,
    rottingCorpses,
    coldStressed,
    huddlingCount,
    detritus: world.detritus || 0,
    sicknessEvents: world.sicknessEvents || 0,
    totalGrazing: world.totalGrazing || 0,
    totalPlantIntake: world.totalPlantIntake || 0,
    trends,
    alerts
  };
}

export function exportObservatoryCsv(history) {
  const samples = history?.samples || [];
  const cols = ["tick", "population", "dead", "births", "deaths", "meanEnergy", "meanHealth", "injured", "kills", "grazing", "plantCount", "biomass", "activeFusions", "fusionEvents", "meanColdStress", "species", "energyTotal"];
  const lines = [cols.join(",")];
  for (const s of samples) {
    lines.push(cols.map(c => Number(s[c] ?? 0)).join(","));
  }
  return lines.join("\n");
}
