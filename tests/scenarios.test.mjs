import test from "node:test";
import assert from "node:assert/strict";
import {
  SCENARIO_SCHEMA_VERSION, FUSION_ARCHITECTURES, seededRandom,
  createFusionScenarioSuite, validateScenario, exportScenario, importScenario, migrateScenario
} from "../core/scenarios.js";

test("fusion suite contains each architecture individually and all five together", () => {
  const suite = createFusionScenarioSuite(100);
  assert.equal(suite.length, 6);
  assert.deepEqual(suite.slice(0, 5).map(s => s.simulation.enabledFusionTopologies[0]), Object.keys(FUSION_ARCHITECTURES));
  assert.deepEqual(suite[5].simulation.enabledFusionTopologies, Object.keys(FUSION_ARCHITECTURES));
  for (const scenario of suite) assert.equal(validateScenario(scenario).valid, true);
});

test("fusion scenarios are compact and prefilled with mature compatible populations", () => {
  const suite = createFusionScenarioSuite();
  for (const scenario of suite) {
    assert.ok(scenario.world.width < 500 && scenario.world.height < 500);
    assert.ok(scenario.population.centipedes.length >= 12);
    for (const topology of scenario.simulation.enabledFusionTopologies) {
      const architecture = FUSION_ARCHITECTURES[topology];
      const cohort = scenario.population.centipedes.filter(a => a.traits.fusionArchitecture === architecture);
      assert.ok(cohort.length >= 2);
      assert.ok(cohort.every(a => a.age >= 900 && a.energy >= 0.82 && a.health >= 0.45 && a.traits.fusionAffinity >= 0.12));
    }
  }
});

test("seeded random generator is repeatable", () => {
  const a = seededRandom(42), b = seededRandom(42);
  assert.deepEqual(Array.from({ length: 20 }, a), Array.from({ length: 20 }, b));
});

test("scenario export/import round-trips without data loss", () => {
  const scenario = createFusionScenarioSuite(123)[5];
  scenario.population.centipedes[0].traits.customGene = 0.314;
  scenario.population.centipedes[0].neural.nodes.push({ id: 1, kind: "input" }, { id: 2, kind: "output" });
  scenario.population.centipedes[0].neural.connections.push({ source: 1, destination: 2, weight: -0.77 });
  const imported = importScenario(exportScenario(scenario));
  assert.deepEqual(imported, scenario);
});

test("validation rejects malformed geometry, duplicate ids and invalid neural-ready entities", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.world.landmasses[0].points[1] = [Infinity, 2];
  scenario.population.centipedes[1].id = scenario.population.centipedes[0].id;
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("finite")));
  assert.ok(result.errors.some(error => error.includes("duplicate")));
});

test("unsupported schema versions fail closed", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.schemaVersion = SCENARIO_SCHEMA_VERSION + 1;
  assert.throws(() => migrateScenario(scenario), /No migration path/);
});

test("runtime saves validate, export and import complete snapshots", async () => {
  const { createRuntimeSave, exportRuntimeSave, importRuntimeSave } = await import("../core/scenarios.js");
  const snapshot = {
    world: { width: 320, height: 240, tick: 123, agents: [{ id: 1, x: 10, y: 20, traits: { fusionArchitecture: 0.9 } }] },
    habitat: { fields: [{ water: false }] },
    history: { samples: [{ tick: 120 }] },
    settings: { speed: 2 },
    camera: { x: 160, y: 120, zoom: 1 }
  };
  const save = createRuntimeSave(snapshot, { id: "test-save", name: "Fixture" });
  assert.deepEqual(importRuntimeSave(exportRuntimeSave(save)), save);
  assert.throws(() => importRuntimeSave({ ...save, version: 99 }), /Unsupported runtime save version/);
});

test("scenario heightmaps require a complete normalized elevation grid", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.world.terrain.heightmap = { width: 2, height: 2, data: [0, 0.4, 0.8, 1] };
  assert.equal(validateScenario(scenario).valid, true);
  scenario.world.terrain.heightmap.data.pop();
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("heightmap")));
});

test("innovation ledger mappings survive snapshot and restore", async () => {
  const { createInnovationLedger } = await import("../organisms/neural.js");
  const ledger = createInnovationLedger({ nextNodeId: 10, nextInnovation: 20 });
  const innovation = ledger.connection(2, 7);
  const split = ledger.split({ source: 2, destination: 7, innovation });
  const restored = createInnovationLedger(ledger.snapshot());
  assert.equal(restored.connection(2, 7), innovation);
  assert.deepEqual(restored.split({ source: 2, destination: 7, innovation }), split);
  assert.equal(restored.nextNodeId, ledger.nextNodeId);
  assert.equal(restored.nextInnovation, ledger.nextInnovation);
});

test("each generated fusion scenario reaches its real fusion implementation", async () => {
  const fusion = await import("../organisms/fusion.js");
  const suite = createFusionScenarioSuite(77);
  const updateByTopology = {
    "1A-parallel": fusion.updateParallelFusion,
    "1B-shared-trunk": fusion.updateSharedTrunkFusion,
    "2C-hierarchical": fusion.updateHierarchicalFusion,
    "4C-serial": fusion.updateSerialFusion,
    "7C-modular": fusion.updateModularFusion
  };
  for (const scenario of suite.slice(0, 5)) {
    const topology = scenario.simulation.enabledFusionTopologies[0];
    const agents = scenario.population.centipedes.map(agent => ({
      ...agent,
      traits: { ...agent.traits },
      segmentTrail: [{ x: agent.x, y: agent.y }, { x: agent.x - 8, y: agent.y }],
      bodySegments: [{ x: agent.x, y: agent.y }, { x: agent.x - 4, y: agent.y }],
      segmentAges: [...agent.segmentAges]
    }));
    const simulation = { width: scenario.world.width, height: scenario.world.height, agents, tick: 0, fusions: [], nextFusionId: 1 };
    const update = updateByTopology[topology];
    for (let tick = 0; tick < 150 && !simulation.fusions.some(item => item.topology === topology); tick++) {
      simulation.tick = tick;
      update(simulation, 1, { contactTicks: 2, minContactTicks: 1, contactDistance: 20, maxHeadingDifference: 1.2 });
      if (topology === "1B-shared-trunk") fusion.updateSharedTrunkGeometry(simulation);
    }
    assert.ok(simulation.fusions.some(item => item.topology === topology), `${topology} preset must form a fusion in the live system`);
  }
});

test("scenario validation rejects neural connections to missing nodes", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.population.centipedes[0].neural.connections.push({ source: 1, destination: 99, weight: 0.5 });
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("neural connection")));
});

test("mixed fusion stress scenario forms all five topologies in one simulation", async () => {
  const fusion = await import("../organisms/fusion.js");
  const scenario = createFusionScenarioSuite(88)[5];
  const agents = scenario.population.centipedes.map(agent => ({
    ...agent,
    traits: { ...agent.traits },
    segmentTrail: [{ x: agent.x, y: agent.y }, { x: agent.x - 8, y: agent.y }],
    bodySegments: [{ x: agent.x, y: agent.y }, { x: agent.x - 4, y: agent.y }],
    segmentAges: [...agent.segmentAges]
  }));
  const simulation = { width: scenario.world.width, height: scenario.world.height, agents, tick: 0, fusions: [], nextFusionId: 1 };
  for (let tick = 0; tick < 180; tick++) {
    simulation.tick = tick;
    fusion.updateParallelFusion(simulation, 1, { contactTicks: 60, contactDistance: 20 });
    fusion.updateSharedTrunkFusion(simulation, 1, { contactTicks: 60, contactDistance: 20 });
    fusion.updateHierarchicalFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateSerialFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateModularFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateSharedTrunkGeometry(simulation);
  }
  for (const topology of scenario.simulation.enabledFusionTopologies) {
    assert.ok(simulation.fusions.some(item => item.topology === topology), `mixed scenario must form ${topology}`);
  }
});


test("scenario plant populations preserve genomes, branch geometry and runtime placement", () => {
  const scenario = createFusionScenarioSuite(901)[0];
  scenario.population.plants = [{
    id: 41, x: 120, y: 90, age: 240, energy: 0.9, health: 1,
    genome: { traits: { growth: 0.7, branching: 0.8 } },
    nodes: [
      { id: 0, parent: null, x: 0, y: 0, length: 2, angle: -Math.PI / 2, age: 240, order: 0 },
      { id: 1, parent: 0, x: 3, y: -4, length: 5, angle: -0.9, age: 180, order: 1 }
    ],
    nextNodeId: 2
  }];
  assert.equal(validateScenario(scenario).valid, true);
  assert.deepEqual(importScenario(exportScenario(scenario)).population.plants, scenario.population.plants);
});

test("scenario validation rejects plants outside the world and malformed branch nodes", () => {
  const scenario = createFusionScenarioSuite(902)[0];
  scenario.population.plants = [{ id: 1, x: 999, y: 20, nodes: [{ id: "bad", x: 0, y: 0 }] }];
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("outside the world")));
  assert.ok(result.errors.some(error => error.includes("branch nodes")));
});

test("scenarioSettingsPatch derives active settings and expands bounds when scenario loads", async () => {
  const { scenarioSettingsPatch } = await import("../core/scenarios.js");
  const scenario = createFusionScenarioSuite(903)[0];
  scenario.simulation.timeScale = 1.75;
  scenario.simulation.selectionModel = "environmental";
  scenario.world.terrain.preset = "tropical";
  scenario.simulation.settings = { nightCooling: 0.62, maxSpeed: 6.5 };
  scenario.population.plants = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, x: 20 + i * 10, y: 40 }));

  const patch = scenarioSettingsPatch(scenario, { population: { min: 10, max: 800 } });
  assert.equal(patch.population, 12);
  assert.equal(patch.bounds.population.min, 10);
  assert.equal(patch.speed, 1.75);
  assert.equal(patch.selectionModel, "environmental");
  assert.equal(patch.environment, "tropical");
  assert.equal(patch.nightCooling, 0.62);
  assert.equal(patch.maxSpeed, 6.5);
  assert.ok(patch.plantDensity >= 0.25 && patch.plantDensity <= 2.5);

  scenario.population.centipedes = scenario.population.centipedes.slice(0, 4);
  const smallPatch = scenarioSettingsPatch(scenario, { population: { min: 10, max: 800 } });
  assert.equal(smallPatch.population, 4);
  assert.equal(smallPatch.bounds.population.min, 4);
});

test("resizeScenarioWorld scales landmasses, organisms, plants and camera proportionally", async () => {
  const { resizeScenarioWorld } = await import("../core/scenarios.js");
  const scenario = createFusionScenarioSuite(904)[0];
  const prevW = scenario.world.width, prevH = scenario.world.height;
  const firstX = scenario.population.centipedes[0].x;
  scenario.population.plants = [{ id: 1, x: prevW / 2, y: prevH / 2 }];

  const { sx, sy } = resizeScenarioWorld(scenario, prevW * 2, prevH * 2);
  assert.equal(sx, 2);
  assert.equal(sy, 2);
  assert.equal(scenario.world.width, prevW * 2);
  assert.equal(scenario.world.height, prevH * 2);
  assert.ok(Math.abs(scenario.population.centipedes[0].x - firstX * 2) < 1e-6);
  assert.equal(scenario.population.plants[0].x, prevW);
  assert.equal(scenario.population.plants[0].y, prevH);
  assert.equal(validateScenario(scenario).valid, true);
});

test("fusion-4C-serial scenario forms full 4-member serial chains under stepWorld and reaches stopAfterFusionEvents", async () => {
  const { createWorld, stepWorld } = await import("../core/simulation.js");
  const { updateCentipedeBodies } = await import("../organisms/centipedes.js");
  const fusion = await import("../organisms/fusion.js");
  const scenario = createFusionScenarioSuite(7301).find(s => s.id === "fusion-4C-serial");
  const simWorld = createWorld(scenario.world.width, scenario.world.height, scenario.population.centipedes.length, scenario.seed);
  simWorld.agents = scenario.population.centipedes.map(c => ({
    ...structuredClone(c),
    segmentTrail: Array.from({ length: 24 }, (_, i) => ({ x: c.x - i * 2.2, y: c.y })),
    bodySegments: []
  }));
  simWorld.fusions = [];
  simWorld.fusionEvents = [];
  simWorld.nextFusionId = 1;

  const maxSpeed = scenario.simulation.settings?.maxSpeed ?? 2.2;
  for (let tick = 0; tick < 120; tick++) {
    stepWorld(simWorld, 1, { perception: 0, separation: 0, alignment: 0, cohesion: 0, separationForce: 0, maxSpeed, reproduction: false });
    fusion.updateSerialFusion(simWorld, 1, scenario.simulation.fusionOptions);
    for (const a of simWorld.agents) {
      const trail = a.segmentTrail;
      if (!trail.length || Math.hypot(a.x - trail[0].x, a.y - trail[0].y) >= 0.5) trail.unshift({ x: a.x, y: a.y });
    }
    updateCentipedeBodies(simWorld.agents, { width: simWorld.width, height: simWorld.height, tick: simWorld.tick });
  }

  assert.equal(simWorld.fusions.length, 3);
  assert.deepEqual(simWorld.fusions.map(f => f.members.length), [4, 4, 4]);
  assert.ok(simWorld.fusionEvents.length >= scenario.observation.stopAfterFusionEvents);
});

test("createCustomScenario builds validated scenario drafts for the editor with abundant defaults", async () => {
  const { createCustomScenario } = await import("../core/scenarios.js");
  const defaultCustom = createCustomScenario({ name: "Default Draft" });
  assert.equal(validateScenario(defaultCustom).valid, true);
  assert.equal(defaultCustom.population.centipedes.length, 200);
  assert.equal(defaultCustom.population.plants.length, 120);
  assert.equal(defaultCustom.simulation.settings.growthRate, 3.2);
  assert.equal(defaultCustom.simulation.settings.foodAbundance, 4.2);
  assert.equal(defaultCustom.simulation.settings.plantDensity, 3.5);
  assert.equal(defaultCustom.simulation.enabledSystems.plants, true);
  assert.equal(defaultCustom.simulation.enabledSystems.reproduction, true);

  const custom = createCustomScenario({
    name: "Serial Lab",
    width: 520,
    height: 360,
    centipedeCount: 8,
    plantCount: 10,
    topologies: ["4C-serial"]
  });
  assert.equal(validateScenario(custom).valid, true);
  assert.equal(custom.population.centipedes.length, 8);
  assert.equal(custom.population.plants.length, 10);
  assert.deepEqual(custom.simulation.enabledFusionTopologies, ["4C-serial"]);
  assert.ok(custom.population.centipedes.every(c => c.traits.fusionArchitecture === FUSION_ARCHITECTURES["4C-serial"]));
});

test("ecosystem scenario suite provides Main World plus 2 tiny, 2 small, and 2 medium valid scenarios", async () => {
  const { createMainWorldScenario, createEcosystemScenarioSuite, scenarioSettingsPatch } = await import("../core/scenarios.js");
  const mainWorld = createMainWorldScenario(8100);
  assert.equal(validateScenario(mainWorld).valid, true);
  assert.equal(mainWorld.id, "main-world-ecosystem");
  assert.equal(mainWorld.population.centipedes.length, 180);
  assert.deepEqual(mainWorld.simulation.enabledFusionTopologies, Object.keys(FUSION_ARCHITECTURES));

  const suite = createEcosystemScenarioSuite(8100);
  assert.equal(suite.length, 7);
  assert.equal(new Set(suite.map(s => s.id)).size, 7);
  for (const s of suite) {
    assert.equal(validateScenario(s).valid, true, `Scenario ${s.id} should pass validation`);
    assert.ok(s.population.centipedes.length >= 40);
    assert.ok(s.population.plants.length >= 30);
    const patch = scenarioSettingsPatch(s);
    assert.equal(patch.population, s.population.centipedes.length);
  }
  const tiny = suite.filter(s => s.tags.includes("tiny"));
  const small = suite.filter(s => s.tags.includes("small"));
  const medium = suite.filter(s => s.tags.includes("medium") && !s.tags.includes("main-world"));
  assert.equal(tiny.length, 2);
  assert.equal(small.length, 2);
  assert.equal(medium.length, 2);
  assert.ok(tiny.every(s => s.world.width <= 360 && s.world.height <= 360));
  assert.ok(small.every(s => s.world.width >= 500 && s.world.width <= 720));
  assert.ok(medium.every(s => s.world.width >= 1000 && s.world.width <= 1400));
});

test("stepWorld wraps coordinates and shifts segment trails when world.wrap is enabled", async () => {
  const { createWorld, stepWorld } = await import("../core/simulation.js");
  const w = createWorld(100, 100, 1, 5);
  w.wrap = true;
  w.agents[0].x = 99;
  w.agents[0].y = 50;
  w.agents[0].vx = 3;
  w.agents[0].vy = 0;
  w.agents[0].kind = "centipede";
  w.agents[0].segments = 4;
  w.agents[0].segmentTrail = [{ x: 99, y: 50 }, { x: 96, y: 50 }];
  stepWorld(w, 1, { perception: 0, separation: 0, alignment: 0, cohesion: 0, separationForce: 0, maxSpeed: 3, reproduction: false });
  const a = w.agents[0];
  assert.ok(a.x >= 0 && a.x < 10, `expected wrapped x near 2, got ${a.x}`);
  assert.ok(a.segmentTrail[0].x < 0, `expected trail shifted by -100 to stay continuous, got ${a.segmentTrail[0].x}`);
});


