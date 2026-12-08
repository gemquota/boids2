export const SCENARIO_SCHEMA_VERSION = 1;
export const SCENARIO_KIND = "boids-scenario";
export const FUSION_ARCHITECTURES = Object.freeze({
  "1A-parallel": 0.15,
  "1B-shared-trunk": 0.5,
  "2C-hierarchical": 0.78,
  "4C-serial": 0.9,
  "7C-modular": 0.97
});

const clone = value => structuredClone(value);
const finite = value => typeof value === "number" && Number.isFinite(value);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function seededRandom(seed = 1) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function makeCentipede(id, x, y, architecture, overrides = {}) {
  return {
    id, kind: "centipede", x, y, vx: 0, vy: 0,
    age: 1800, energy: 1.8, health: 1, dead: false,
    segments: 6, segmentAges: Array(6).fill(1200),
    juvenileScale: 1, massScale: 1, mass: 1, baseMass: 1, radius: 2,
    traits: {
      maturity: 1, fusionAffinity: 1, coordination: 1,
      fusionArchitecture: architecture, size: 1, speed: 0.5,
      metabolism: 0.5, fertility: 0.5
    },
    genome: "",
    neural: { nodes: [], connections: [] },
    reproductiveState: null, matePartner: null, fusionId: null,
    ...overrides
  };
}

function makeFusionScenario(topologies, { seed = 7301, name, description } = {}) {
  const random = seededRandom(seed);
  const width = 360, height = 260;
  const centipedes = [];
  const perTopology = 12;
  const clusterSize = 4;
  const clusterCount = perTopology / clusterSize;
  let id = 1;
  for (let topologyIndex = 0; topologyIndex < topologies.length; topologyIndex++) {
    const topology = topologies[topologyIndex];
    const architecture = FUSION_ARCHITECTURES[topology];
    const formations = {
      "1A-parallel": [[-5,0],[5,0],[-5,18],[5,18]],
      "1B-shared-trunk": [[-5,0],[5,0],[-5,18],[5,18]],
      "2C-hierarchical": [[0,0],[6,0],[0,12],[-6,0]],
      "4C-serial": [[12,0],[4,0],[-15,0],[-36,0]],
      "7C-modular": [[0,0],[6,0],[12,0],[6,10.4]]
    }[topology];
    for (let cluster = 0; cluster < clusterCount; cluster++) {
      const centerX = 54 + cluster * 108;
      const centerY = topologies.length === 1 ? 130 : 26 + topologyIndex * 48;
      for (let member = 0; member < clusterSize; member++) {
        const [offsetX, offsetY] = formations[member];
        const jitter = (random() - 0.5) * 0.25;
        centipedes.push(makeCentipede(
          id++,
          centerX + offsetX + jitter,
          centerY + offsetY - jitter,
          architecture,
          { vx: 1, vy: 0 }
        ));
      }
    }
  }
  const slug = topologies.length === 1 ? topologies[0] : "all-architectures";
  return {
    kind: SCENARIO_KIND,
    schemaVersion: SCENARIO_SCHEMA_VERSION,
    id: `fusion-${slug}`,
    name: name || (topologies.length === 1 ? `${topologies[0]} fusion test` : "All five fusion architectures"),
    description: description || "Compact, deterministic fusion stress-test world.",
    tags: ["fusion", "stress-test", "deterministic"],
    seed,
    createdAt: null,
    simulation: {
      tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 12000,
      selectionModel: "neutral",
      settings: { maxSpeed: 2.2 },
      enabledSystems: {
        fusion: true, reproduction: false, combat: false, plants: false,
        spores: false, climate: false, weather: false, predation: false
      },
      enabledFusionTopologies: [...topologies],
      fusionOptions: { contactTicks: 12, minContactTicks: 6, contactDistance: 20 }
    },
    world: {
      width, height, wrap: false,
      terrain: { mode: "uniform", elevation: 0.5, moisture: 0.5, temperature: 0.5 },
      landmasses: [{ id: "mainland", type: "polygon", points: [[0,0],[width,0],[width,height],[0,height]] }],
      tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
    },
    population: { centipedes, plants: [], entities: [] },
    observation: {
      camera: { x: width / 2, y: height / 2, zoom: 1 },
      selectedEntityIds: [],
      telemetry: ["fps", "population", "fusionEvents", "activeFusions", "fusionFailures"],
      stopAfterFusionEvents: topologies.length === 1 ? 8 : 20
    }
  };
}

export function buildScenarioPopulation({
  count = 200,
  width = 640,
  height = 460,
  seed = 7301,
  topologies = Object.keys(FUSION_ARCHITECTURES),
  segments = 6,
  energy = 1.8,
  age = 1800,
  fusionAffinity = 1.2,
  coordination = 1.15,
  speed = 0.65,
  plantCount = 120,
  polygons = null,
  pattern = "clusters",
  decorateAgent = null
} = {}) {
  const random = seededRandom(seed);
  const safeTopologies = Array.isArray(topologies) && topologies.length ? topologies : ["1A-parallel"];
  const formations = {
    "1A-parallel": [[-5,0],[5,0],[-5,14],[5,14]],
    "1B-shared-trunk": [[-5,0],[5,0],[-5,14],[5,14]],
    "2C-hierarchical": [[0,0],[6,0],[0,12],[-6,0]],
    "4C-serial": [[12,0],[4,0],[-15,0],[-36,0]],
    "7C-modular": [[0,0],[6,0],[12,0],[6,10.4]]
  };
  const insidePolygons = (x, y) => {
    if (!Array.isArray(polygons) || !polygons.length) return true;
    return polygons.some(poly => {
      const pts = poly?.points;
      if (!Array.isArray(pts) || pts.length < 3) return false;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
      }
      return inside;
    });
  };
  const findLandPos = (preferX, preferY) => {
    const px = clamp(preferX, 6, Math.max(6, width - 6));
    const py = clamp(preferY, 6, Math.max(6, height - 6));
    if (insidePolygons(px, py)) return [px, py];
    for (let attempt = 0; attempt < 48; attempt++) {
      const rx = clamp(width * (0.06 + 0.88 * random()), 6, Math.max(6, width - 6));
      const ry = clamp(height * (0.06 + 0.88 * random()), 6, Math.max(6, height - 6));
      if (insidePolygons(rx, ry)) return [rx, ry];
    }
    return [px, py];
  };
  const centipedeTotal = Math.max(0, Math.min(800, Math.round(Number(count) || 0)));
  const clusters = Math.max(1, Math.ceil(centipedeTotal / 4));
  const cols = Math.max(1, Math.ceil(Math.sqrt(clusters)));
  const rows = Math.max(1, Math.ceil(clusters / cols));
  const gridCols = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, centipedeTotal))));
  const gridRows = Math.max(1, Math.ceil(Math.max(1, centipedeTotal) / gridCols));
  const centipedes = [];
  for (let i = 0; i < centipedeTotal; i++) {
    const cluster = Math.floor(i / 4);
    const member = i % 4;
    const topology = safeTopologies[cluster % safeTopologies.length];
    const architecture = FUSION_ARCHITECTURES[topology] ?? 0.15;
    let baseX, baseY;
    if (pattern === "ring") {
      const theta = (i / Math.max(1, centipedeTotal)) * Math.PI * 2;
      const rx = width * 0.34, ry = height * 0.34;
      baseX = width * 0.5 + Math.cos(theta) * rx + (random() - 0.5) * 4;
      baseY = height * 0.5 + Math.sin(theta) * ry + (random() - 0.5) * 4;
    } else if (pattern === "grid") {
      const gc = i % gridCols, gr = Math.floor(i / gridCols);
      baseX = width * (gridCols === 1 ? 0.5 : 0.08 + 0.84 * (gc / (gridCols - 1)));
      baseY = height * (gridRows === 1 ? 0.5 : 0.08 + 0.84 * (gr / (gridRows - 1)));
    } else {
      const offsets = formations[topology] || formations["1A-parallel"];
      const [offsetX, offsetY] = offsets[member % offsets.length];
      const col = cluster % cols, row = Math.floor(cluster / cols);
      const cx = width * (cols === 1 ? 0.5 : 0.1 + 0.8 * (col / (cols - 1)));
      const cy = height * (rows === 1 ? 0.5 : 0.1 + 0.8 * (row / (rows - 1)));
      baseX = cx + offsetX + (random() - 0.5) * 0.6;
      baseY = cy + offsetY + (random() - 0.5) * 0.6;
    }
    const [x, y] = findLandPos(baseX, baseY);
    const segCount = Math.max(1, Math.min(64, Math.round(Number(segments) || 6)));
    const heading = random() * Math.PI * 2;
    const base = makeCentipede(i + 1, x, y, architecture, {
      vx: Number(Math.cos(heading).toFixed(3)),
      vy: Number(Math.sin(heading).toFixed(3)),
      age: Math.max(0, Number(age) || 0),
      energy: Math.max(0.1, Number(energy) || 1.8),
      segments: segCount,
      segmentAges: Array(segCount).fill(Math.max(0, Number(age) || 1200)),
      traits: {
        maturity: 1,
        fusionAffinity: clamp(Number(fusionAffinity) || 1, 0, 2),
        coordination: clamp(Number(coordination) || 1, 0, 2),
        fusionArchitecture: architecture,
        size: 1,
        speed: clamp(Number(speed) || 0.65, 0.1, 2),
        metabolism: 0.5,
        fertility: 0.65
      }
    });
    centipedes.push(typeof decorateAgent === "function" ? decorateAgent(base, i, random, topology) : base);
  }
  const plantsTotal = Math.max(0, Math.min(800, Math.round(Number(plantCount) || 0)));
  const plants = Array.from({ length: plantsTotal }, (_, index) => {
    const [px, py] = findLandPos(width * (0.06 + 0.88 * random()), height * (0.06 + 0.88 * random()));
    return {
      id: index + 1,
      x: px,
      y: py,
      age: 240,
      energy: 1.05,
      health: 1,
      branches: 4
    };
  });
  return { centipedes, plants };
}

export function createCustomScenario({
  id = `custom-${Date.now().toString(36)}`,
  name = "Custom scenario",
  description = "Fast-growth, abundant-flora scenario laboratory preset.",
  seed = 7401,
  width = 640,
  height = 460,
  wrap = false,
  preset = "temperate",
  centipedeCount = 200,
  plantCount = 120,
  topologies = Object.keys(FUSION_ARCHITECTURES),
  enabledSystems = {},
  settingsOverrides = {}
} = {}) {
  const safeWidth = Math.max(32, Math.min(4096, Math.round(Number(width) || 640)));
  const safeHeight = Math.max(32, Math.min(4096, Math.round(Number(height) || 460)));
  const safeTopologies = Array.isArray(topologies) && topologies.length
    ? topologies.filter(t => t in FUSION_ARCHITECTURES)
    : Object.keys(FUSION_ARCHITECTURES);
  const { centipedes, plants } = buildScenarioPopulation({
    count: centipedeCount,
    width: safeWidth,
    height: safeHeight,
    seed,
    topologies: safeTopologies,
    plantCount
  });
  return {
    kind: SCENARIO_KIND,
    schemaVersion: SCENARIO_SCHEMA_VERSION,
    id: String(id).trim() || `custom-${Date.now().toString(36)}`,
    name: String(name).trim() || "Custom scenario",
    description: String(description || ""),
    tags: ["custom", "fast-growth"],
    seed: Math.trunc(Number(seed) || 7401),
    createdAt: new Date().toISOString(),
    simulation: {
      tickRate: 20,
      timeScale: 1,
      startPaused: false,
      maxTicks: 24000,
      selectionModel: "natural",
      settings: {
        maxSpeed: 3.2,
        plantDensity: 3.5,
        foodAbundance: 4.2,
        growthRate: 3.2,
        birthInterval: 48,
        broodSize: 6,
        ...settingsOverrides
      },
      enabledSystems: {
        fusion: true,
        plants: plantCount > 0,
        reproduction: true,
        combat: true,
        spores: true,
        climate: true,
        weather: true,
        predation: true,
        vision: true,
        needs: true,
        ...enabledSystems
      },
      enabledFusionTopologies: safeTopologies.length ? safeTopologies : ["4C-serial"],
      fusionOptions: { contactTicks: 10, minContactTicks: 5, contactDistance: 20 }
    },
    world: {
      width: safeWidth,
      height: safeHeight,
      wrap: !!wrap,
      terrain: { mode: preset === "uniform" ? "uniform" : "preset", preset: preset === "uniform" ? undefined : preset, elevation: 0.5, moisture: 0.58, temperature: 0.55 },
      landmasses: [{ id: "mainland", type: "polygon", points: [[0,0],[safeWidth,0],[safeWidth,safeHeight],[0,safeHeight]] }],
      tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
    },
    population: { centipedes, plants, entities: [] },
    observation: {
      camera: { x: safeWidth / 2, y: safeHeight / 2, zoom: 1 },
      selectedEntityIds: [],
      telemetry: ["fps", "population", "fusionEvents", "activeFusions", "fusionFailures"],
      stopAfterFusionEvents: null
    }
  };
}

function makeHeightmap(cols, rows, fn) {
  const data = [];
  for (let y = 0; y < rows; y++) {
    const ny = rows === 1 ? 0.5 : y / (rows - 1);
    for (let x = 0; x < cols; x++) {
      const nx = cols === 1 ? 0.5 : x / (cols - 1);
      data.push(Number(clamp(fn(nx, ny), 0, 1).toFixed(3)));
    }
  }
  return { width: cols, height: rows, data };
}

function makeEllipsePolygon(cx, cy, rx, ry, width, height, steps = 20, wobble = 0.08, phase = 0) {
  const points = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const mod = 1 + wobble * Math.sin(theta * 3 + phase) + wobble * 0.5 * Math.cos(theta * 5 - phase);
    points.push([
      Number(clamp(cx + Math.cos(theta) * rx * mod, 4, width - 4).toFixed(1)),
      Number(clamp(cy + Math.sin(theta) * ry * mod, 4, height - 4).toFixed(1))
    ]);
  }
  return points;
}

export function generateScenarioLandmasses(shape = "full", width = 640, height = 460) {
  const w = Math.max(32, Number(width) || 640);
  const h = Math.max(32, Number(height) || 460);
  if (shape === "single-island") {
    return [{ id: "central-island", type: "polygon", points: makeEllipsePolygon(w * 0.5, h * 0.5, w * 0.44, h * 0.43, w, h, 24, 0.08, 0.5) }];
  }
  if (shape === "dual-islands") {
    return [
      { id: "west-island", type: "polygon", points: makeEllipsePolygon(w * 0.27, h * 0.5, w * 0.22, h * 0.36, w, h, 18, 0.06, 0.2) },
      { id: "causeway", type: "polygon", points: [[w * 0.43, h * 0.42], [w * 0.57, h * 0.42], [w * 0.57, h * 0.58], [w * 0.43, h * 0.58]].map(([x, y]) => [Number(x.toFixed(1)), Number(y.toFixed(1))]) },
      { id: "east-island", type: "polygon", points: makeEllipsePolygon(w * 0.73, h * 0.5, w * 0.22, h * 0.36, w, h, 18, 0.06, 2.0) }
    ];
  }
  if (shape === "archipelago") {
    return [
      { id: "isle-nw", type: "polygon", points: makeEllipsePolygon(w * 0.27, h * 0.27, w * 0.19, h * 0.19, w, h, 16, 0.08, 0.3) },
      { id: "isle-ne", type: "polygon", points: makeEllipsePolygon(w * 0.73, h * 0.27, w * 0.19, h * 0.19, w, h, 16, 0.08, 1.4) },
      { id: "isle-sw", type: "polygon", points: makeEllipsePolygon(w * 0.27, h * 0.73, w * 0.19, h * 0.19, w, h, 16, 0.08, 2.5) },
      { id: "isle-se", type: "polygon", points: makeEllipsePolygon(w * 0.73, h * 0.73, w * 0.19, h * 0.19, w, h, 16, 0.08, 3.6) },
      { id: "shoal-bridge", type: "polygon", points: [[w * 0.42, h * 0.23], [w * 0.58, h * 0.23], [w * 0.58, h * 0.77], [w * 0.42, h * 0.77]].map(([x, y]) => [Number(x.toFixed(1)), Number(y.toFixed(1))]) }
    ];
  }
  if (shape === "ring-atoll") {
    return [
      { id: "north-rim", type: "polygon", points: makeEllipsePolygon(w * 0.5, h * 0.22, w * 0.38, h * 0.16, w, h, 18, 0.05, 0.1) },
      { id: "south-rim", type: "polygon", points: makeEllipsePolygon(w * 0.5, h * 0.78, w * 0.38, h * 0.16, w, h, 18, 0.05, 1.8) },
      { id: "west-rim", type: "polygon", points: makeEllipsePolygon(w * 0.2, h * 0.5, w * 0.15, h * 0.34, w, h, 16, 0.05, 0.9) },
      { id: "east-rim", type: "polygon", points: makeEllipsePolygon(w * 0.8, h * 0.5, w * 0.15, h * 0.34, w, h, 16, 0.05, 2.4) }
    ];
  }
  return [{ id: "mainland", type: "polygon", points: [[0, 0], [w, 0], [w, h], [0, h]] }];
}

export function generateScenarioHeightmap(profile = "dome", cols = 20, rows = 14) {
  const c = Math.max(2, Math.round(Number(cols) || 20));
  const r = Math.max(2, Math.round(Number(rows) || 14));
  if (profile === "flat") return makeHeightmap(c, r, () => 0.55);
  if (profile === "caldera") return makeHeightmap(c, r, (nx, ny) => clamp(0.24 + Math.hypot(nx - 0.5, ny - 0.5) * 1.15, 0.14, 0.96));
  if (profile === "ridge") return makeHeightmap(c, r, (nx, ny) => clamp(0.45 + Math.sin(nx * Math.PI * 2.5) * 0.24 + Math.cos(ny * Math.PI * 2) * 0.18, 0.12, 0.95));
  if (profile === "shoal") {
    return makeHeightmap(c, r, (nx, ny) => {
      const peak = (px, py) => 0.86 - Math.hypot(nx - px, ny - py) * 1.45;
      return Math.max(peak(0.27, 0.27), peak(0.73, 0.27), peak(0.27, 0.73), peak(0.73, 0.73), 0.36 - Math.abs(nx - 0.5) * 0.8);
    });
  }
  return makeHeightmap(c, r, (nx, ny) => 0.82 - Math.hypot(nx - 0.5, ny - 0.5) * 0.9);
}

export function createMainWorldScenario(seed = 8100) {
  const width = 1800, height = 1200;
  const topologies = Object.keys(FUSION_ARCHITECTURES);
  const landmasses = [{
    id: "main-continent",
    type: "polygon",
    points: makeEllipsePolygon(width * 0.5, height * 0.5, width * 0.45, height * 0.43, width, height, 28, 0.09, 0.7)
  }];
  const heightmap = makeHeightmap(24, 16, (nx, ny) => {
    const dx = nx - 0.5, dy = ny - 0.5;
    const ridge = Math.sin(nx * Math.PI * 2.4) * 0.12 + Math.cos(ny * Math.PI * 2.1) * 0.1;
    return 0.72 - Math.hypot(dx * 1.1, dy * 1.2) * 0.75 + ridge;
  });
  const { centipedes, plants } = buildScenarioPopulation({
    count: 180,
    width,
    height,
    seed,
    topologies,
    segments: 4,
    energy: 1.45,
    age: 1600,
    fusionAffinity: 1.05,
    coordination: 1.0,
    speed: 0.78,
    plantCount: 150,
    polygons: landmasses,
    decorateAgent: (agent, i, rand) => {
      if (i % 12 === 0) {
        agent.traits.carnivory = Number((0.28 + rand() * 0.24).toFixed(2));
        agent.traits.aggression = 0.72;
        agent.traits.attack = 1.05;
      }
      if (i < 20) {
        agent.segments = 8;
        agent.segmentAges = Array(8).fill(1400);
        agent.traits.fusionAffinity = 1.35;
        agent.traits.coordination = 1.3;
      }
      return agent;
    }
  });
  return {
    kind: SCENARIO_KIND,
    schemaVersion: SCENARIO_SCHEMA_VERSION,
    id: "main-world-ecosystem",
    name: "Main World Ecosystem (Balanced Default)",
    description: "The calibrated Main World rendered as a loadable scenario: temperate coastal continent, all 5 fusion topologies, mixed herbivore/carnivore guilds, and tuned non-laggy vision/foraging rates.",
    tags: ["main-world", "medium", "balanced", "ecosystem"],
    seed,
    createdAt: null,
    simulation: {
      tickRate: 20,
      timeScale: 1,
      startPaused: false,
      maxTicks: 48000,
      selectionModel: "natural",
      settings: {
        population: 180,
        maxSpeed: 3.4,
        perception: 92,
        visionRays: 19,
        visionFov: 145,
        visionPrecision: 1.2,
        visionMemory: 0.99,
        visionUpdate: 2,
        visionNoise: 0.25,
        plantDensity: 2.2,
        foodAbundance: 2.6,
        growthRate: 1.5,
        birthInterval: 60,
        broodSize: 4,
        nightCooling: 0.54,
        coldThreshold: 0.42,
        coldDamage: 0.00016,
        coldHeatLoss: 0.00038,
        huddleWarmth: 0.24,
        huddleRadius: 135,
        huddleSpacing: 22,
        dayHeatGain: 0.00055,
        thirstRate: 0.00032
      },
      enabledSystems: {
        fusion: true, plants: true, reproduction: true, combat: true,
        spores: true, climate: true, weather: true, predation: true,
        vision: true, needs: true
      },
      enabledFusionTopologies: topologies,
      fusionOptions: { contactTicks: 12, minContactTicks: 6, contactDistance: 20 }
    },
    world: {
      width, height, wrap: false,
      terrain: { mode: "preset", preset: "temperate", elevation: 0.55, moisture: 0.58, temperature: 0.54, heightmap },
      landmasses,
      tides: { enabled: false, meanLevel: 0.2, amplitude: 0, period: 2400, phase: 0 }
    },
    population: { centipedes, plants, entities: [] },
    observation: {
      camera: { x: width / 2, y: height / 2, zoom: 1 },
      selectedEntityIds: [],
      telemetry: ["fps", "population", "fusionEvents", "activeFusions", "fusionFailures"],
      stopAfterFusionEvents: null
    }
  };
}

export function createEcosystemScenarioSuite(seed = 8100) {
  const mainWorld = createMainWorldScenario(seed);

  // 1. TINY A: Tidal Crucible (320 x 240) - dual islands linked by a periodically flooding causeway
  const tiny1 = (() => {
    const width = 320, height = 240;
    const landmasses = [
      { id: "west-spire", type: "polygon", points: makeEllipsePolygon(86, 120, 72, 82, width, height, 18, 0.06, 0.2) },
      { id: "causeway-bar", type: "polygon", points: [[138, 102], [182, 102], [182, 138], [138, 138]] },
      { id: "east-citadel", type: "polygon", points: makeEllipsePolygon(234, 120, 72, 82, width, height, 18, 0.06, 2.1) }
    ];
    const heightmap = makeHeightmap(16, 12, (nx, ny) => {
      const west = 0.78 - Math.hypot(nx - 0.26, ny - 0.5) * 1.1;
      const east = 0.78 - Math.hypot(nx - 0.74, ny - 0.5) * 1.1;
      const bridge = Math.exp(-Math.pow((ny - 0.5) * 5.2, 2)) * 0.42;
      return Math.max(west, east, bridge);
    });
    const { centipedes, plants } = buildScenarioPopulation({
      count: 64, width, height, seed: seed + 1,
      topologies: ["1A-parallel", "7C-modular"], segments: 6, energy: 1.7, age: 1800,
      fusionAffinity: 1.45, coordination: 1.35, speed: 0.85, plantCount: 38, polygons: landmasses,
      decorateAgent: (agent, i) => {
        const eastGuild = i % 2 === 1;
        const arch = eastGuild ? FUSION_ARCHITECTURES["7C-modular"] : FUSION_ARCHITECTURES["1A-parallel"];
        agent.traits.fusionArchitecture = arch;
        agent.x = eastGuild ? 204 + (i % 6) * 10 : 48 + (i % 6) * 10;
        agent.y = 66 + Math.floor((i % 32) / 6) * 20;
        if (eastGuild) {
          agent.traits.defense = 1.42;
          agent.traits.size = 1.15;
          agent.traits.speed = 0.62;
        } else {
          agent.traits.speed = 1.12;
          agent.traits.attack = 1.15;
          agent.traits.aggression = 0.68;
        }
        return agent;
      }
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "tiny-tidal-crucible",
      name: "Tiny · Tidal Crucible (320×240)",
      description: "Dual wetland islands joined by an oscillating tidal causeway pitting agile 1A-parallel teams against armored 7C-modular grazers.",
      tags: ["tiny", "tidal", "islands", "wetland"],
      seed: seed + 1, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 18000,
        selectionModel: "natural",
        settings: { maxSpeed: 3.1, plantDensity: 3.4, foodAbundance: 4.1, growthRate: 3.4, perception: 88, visionRays: 17, birthInterval: 44, broodSize: 4 },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: false, predation: true, vision: true, needs: true },
        enabledFusionTopologies: ["1A-parallel", "7C-modular"],
        fusionOptions: { contactTicks: 8, minContactTicks: 4, contactDistance: 20 }
      },
      world: {
        width, height, wrap: false,
        terrain: { mode: "preset", preset: "wetland", elevation: 0.45, moisture: 0.78, temperature: 0.56, heightmap },
        landmasses,
        tides: { enabled: true, meanLevel: 0.34, amplitude: 0.24, period: 900, phase: 0 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  // 2. TINY B: Toroidal Symbiote Ring (340 x 340, wrap: true)
  const tiny2 = (() => {
    const width = 340, height = 340;
    const landmasses = [{ id: "ring-atoll", type: "polygon", points: [[0,0],[width,0],[width,height],[0,height]] }];
    const heightmap = makeHeightmap(14, 14, (nx, ny) => {
      const dist = Math.hypot(nx - 0.5, ny - 0.5);
      return 0.78 - Math.abs(dist - 0.28) * 1.4;
    });
    const { centipedes, plants } = buildScenarioPopulation({
      count: 72, width, height, seed: seed + 2,
      topologies: ["2C-hierarchical", "4C-serial"], segments: 7, energy: 1.85, age: 2000,
      fusionAffinity: 1.55, coordination: 1.45, speed: 0.75, plantCount: 44
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "tiny-symbiote-ring",
      name: "Tiny · Toroidal Symbiote Ring (340×340)",
      description: "Seamless toroidal tropical ring with rapid segment growth and rich flora, eliminating boundary traps so 2C trees & 4C serial chains constantly collide.",
      tags: ["tiny", "toroidal", "wrap", "tropical", "fast-growth"],
      seed: seed + 2, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 18000,
        selectionModel: "natural",
        settings: { maxSpeed: 3.0, plantDensity: 3.8, foodAbundance: 4.4, growthRate: 3.6, perception: 96, visionRays: 19, birthInterval: 42, broodSize: 5 },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: true, predation: false, vision: true, needs: true },
        enabledFusionTopologies: ["2C-hierarchical", "4C-serial"],
        fusionOptions: { contactTicks: 7, minContactTicks: 4, contactDistance: 21 }
      },
      world: {
        width, height, wrap: true,
        terrain: { mode: "preset", preset: "tropical", elevation: 0.52, moisture: 0.76, temperature: 0.68, heightmap },
        landmasses,
        tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  // 3. SMALL A: Predator Chain Basin (580 x 440) - Alpine bowl with 3 trophic guilds + cold huddling
  const small1 = (() => {
    const width = 580, height = 440;
    const landmasses = [{ id: "alpine-basin", type: "polygon", points: makeEllipsePolygon(width / 2, height / 2, width * 0.47, height * 0.46, width, height, 22, 0.05, 1.1) }];
    const heightmap = makeHeightmap(18, 14, (nx, ny) => clamp(0.24 + Math.hypot(nx - 0.5, ny - 0.5) * 1.15, 0.15, 0.96));
    const { centipedes, plants } = buildScenarioPopulation({
      count: 140, width, height, seed: seed + 3,
      topologies: ["1B-shared-trunk", "4C-serial", "7C-modular"], segments: 6, energy: 1.75, age: 1800,
      fusionAffinity: 1.25, coordination: 1.2, speed: 0.8, plantCount: 78, polygons: landmasses,
      decorateAgent: (agent, i) => {
        if (i % 5 === 0) {
          // Pack predator guild: 4C serial hunters
          agent.traits.fusionArchitecture = FUSION_ARCHITECTURES["4C-serial"];
          agent.traits.carnivory = 0.65;
          agent.traits.aggression = 0.88;
          agent.traits.attack = 1.38;
          agent.traits.speed = 1.08;
          agent.traits.perception = 1.25;
        } else if (i % 2 === 0) {
          agent.traits.fusionArchitecture = FUSION_ARCHITECTURES["7C-modular"];
          agent.traits.defense = 1.4;
          agent.traits.size = 1.18;
        } else {
          agent.traits.fusionArchitecture = FUSION_ARCHITECTURES["1B-shared-trunk"];
          agent.traits.flee = 1.3;
          agent.traits.speed = 0.98;
        }
        return agent;
      }
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "small-predator-basin",
      name: "Small · Alpine Predator Basin (580×440)",
      description: "Cold alpine caldera housing three trophic guilds: fast 1B grazers, armored 7C herds, and 4C serial hunters, driving night huddling and daylight chases.",
      tags: ["small", "alpine", "predators", "thermal"],
      seed: seed + 3, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 24000,
        selectionModel: "natural",
        settings: {
          maxSpeed: 3.5, perception: 108, visionRays: 21, plantDensity: 3.1, foodAbundance: 3.9, growthRate: 2.8,
          nightCooling: 0.64, coldThreshold: 0.48, huddleWarmth: 0.28, huddleRadius: 140, birthInterval: 50, broodSize: 5
        },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: true, predation: true, vision: true, needs: true },
        enabledFusionTopologies: ["1B-shared-trunk", "4C-serial", "7C-modular"],
        fusionOptions: { contactTicks: 10, minContactTicks: 5, contactDistance: 20 }
      },
      world: {
        width, height, wrap: false,
        terrain: { mode: "preset", preset: "alpine", elevation: 0.68, moisture: 0.48, temperature: 0.38, heightmap },
        landmasses,
        tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  // 4. SMALL B: Archipelago Drift (660 x 480) - 4 distinct islands + shoal tides + all 5 architectures
  const small2 = (() => {
    const width = 660, height = 480;
    const landmasses = [
      { id: "isle-nw", type: "polygon", points: makeEllipsePolygon(175, 130, 125, 92, width, height, 18, 0.08, 0.4) },
      { id: "isle-ne", type: "polygon", points: makeEllipsePolygon(485, 130, 125, 92, width, height, 18, 0.08, 1.5) },
      { id: "isle-sw", type: "polygon", points: makeEllipsePolygon(175, 350, 125, 92, width, height, 18, 0.08, 2.7) },
      { id: "isle-se", type: "polygon", points: makeEllipsePolygon(485, 350, 125, 92, width, height, 18, 0.08, 3.8) },
      { id: "shoal-cross", type: "polygon", points: [[280, 110], [380, 110], [380, 370], [280, 370]] }
    ];
    const heightmap = makeHeightmap(20, 14, (nx, ny) => {
      const peak = (px, py) => 0.85 - Math.hypot(nx - px, ny - py) * 1.4;
      return Math.max(peak(0.26, 0.27), peak(0.74, 0.27), peak(0.26, 0.73), peak(0.74, 0.73), 0.36 - Math.abs(nx - 0.5) * 0.9);
    });
    const topologies = Object.keys(FUSION_ARCHITECTURES);
    const { centipedes, plants } = buildScenarioPopulation({
      count: 160, width, height, seed: seed + 4,
      topologies, segments: 6, energy: 1.8, age: 1800,
      fusionAffinity: 1.3, coordination: 1.25, speed: 0.75, plantCount: 92, polygons: landmasses
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "small-archipelago-drift",
      name: "Small · Archipelago Drift (660×480)",
      description: "Four tidal islands joined by a shallow central shoal. Environmental selection filters five fusion architectures across periodic low-tide migrations.",
      tags: ["small", "archipelago", "tidal", "environmental-selection"],
      seed: seed + 4, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 28000,
        selectionModel: "environmental",
        settings: { maxSpeed: 3.2, plantDensity: 3.6, foodAbundance: 4.2, growthRate: 3.2, perception: 96, birthInterval: 48, broodSize: 5 },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: true, predation: true, vision: true, needs: true },
        enabledFusionTopologies: topologies,
        fusionOptions: { contactTicks: 10, minContactTicks: 5, contactDistance: 20 }
      },
      world: {
        width, height, wrap: false,
        terrain: { mode: "preset", preset: "wetland", elevation: 0.5, moisture: 0.74, temperature: 0.6, heightmap },
        landmasses,
        tides: { enabled: true, meanLevel: 0.30, amplitude: 0.22, period: 1400, phase: 0.6 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  // 5. MEDIUM A: Monsoon Savanna (1140 x 820) - Arid seasonal convergence & nocturnal heat pockets
  const medium1 = (() => {
    const width = 1140, height = 820;
    const landmasses = [
      { id: "savanna-plateau", type: "polygon", points: makeEllipsePolygon(width / 2, height / 2, width * 0.46, height * 0.45, width, height, 26, 0.08, 0.9) }
    ];
    const heightmap = makeHeightmap(22, 16, (nx, ny) => {
      const oasis = Math.exp(-Math.pow(Math.hypot(nx - 0.5, ny - 0.5) * 4.5, 2)) * 0.45;
      return clamp(0.74 - oasis + Math.sin(nx * 9) * 0.08, 0.18, 0.95);
    });
    const { centipedes, plants } = buildScenarioPopulation({
      count: 200, width, height, seed: seed + 5,
      topologies: ["1A-parallel", "2C-hierarchical", "4C-serial", "7C-modular"], segments: 6, energy: 1.85, age: 1900,
      fusionAffinity: 1.25, coordination: 1.2, speed: 0.85, plantCount: 150, polygons: landmasses,
      decorateAgent: (agent, i) => {
        if (i % 9 === 0) {
          agent.traits.carnivory = 0.42;
          agent.traits.aggression = 0.78;
          agent.traits.attack = 1.22;
        }
        return agent;
      }
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "medium-monsoon-savanna",
      name: "Medium · Monsoon Savanna (1140×820)",
      description: "Hot arid savanna with intense thirst gradients, rapid diurnal cooling, abundant valley flora, and large-scale nocturnal huddling & ambush cycles.",
      tags: ["medium", "arid", "thirst", "huddling"],
      seed: seed + 5, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 36000,
        selectionModel: "environmental",
        settings: {
          maxSpeed: 3.6, perception: 105, visionRays: 19, plantDensity: 3.0, foodAbundance: 3.9, growthRate: 3.0,
          thirstRate: 0.00052, nightCooling: 0.62, coldThreshold: 0.44, huddleWarmth: 0.27, huddleRadius: 150, birthInterval: 50, broodSize: 5
        },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: true, predation: true, vision: true, needs: true },
        enabledFusionTopologies: ["1A-parallel", "2C-hierarchical", "4C-serial", "7C-modular"],
        fusionOptions: { contactTicks: 10, minContactTicks: 5, contactDistance: 20 }
      },
      world: {
        width, height, wrap: false,
        terrain: { mode: "preset", preset: "arid", elevation: 0.62, moisture: 0.34, temperature: 0.76, heightmap },
        landmasses,
        tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  // 6. MEDIUM B: Estuary Metropolis (1280 x 900, wrap: true) - High-density 5-architecture bloom arena
  const medium2 = (() => {
    const width = 1280, height = 900;
    const landmasses = [{ id: "estuary-expanse", type: "polygon", points: [[0,0],[width,0],[width,height],[0,height]] }];
    const heightmap = makeHeightmap(24, 18, (nx, ny) => clamp(0.45 + Math.sin(nx * Math.PI * 3) * 0.18 + Math.cos(ny * Math.PI * 2.5) * 0.16, 0.15, 0.92));
    const topologies = Object.keys(FUSION_ARCHITECTURES);
    const { centipedes, plants } = buildScenarioPopulation({
      count: 220, width, height, seed: seed + 6,
      topologies, segments: 7, energy: 1.9, age: 2000,
      fusionAffinity: 1.38, coordination: 1.32, speed: 0.8, plantCount: 195
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: "medium-estuary-metropolis",
      name: "Medium · Estuary Metropolis (1280×900)",
      description: "Dense toroidal tropical estuary with 220 centipedes, rapid plant/segment growth, spore blooms, and all five fusion topologies competing at full scale.",
      tags: ["medium", "toroidal", "tropical", "all-topologies", "fast-growth"],
      seed: seed + 6, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 40000,
        selectionModel: "natural",
        settings: {
          maxSpeed: 3.4, perception: 96, visionRays: 19, plantDensity: 3.8, foodAbundance: 4.5, growthRate: 3.5,
          birthInterval: 46, broodSize: 5
        },
        enabledSystems: { fusion: true, plants: true, reproduction: true, combat: true, spores: true, climate: true, weather: true, predation: true, vision: true, needs: true },
        enabledFusionTopologies: topologies,
        fusionOptions: { contactTicks: 8, minContactTicks: 4, contactDistance: 20 }
      },
      world: {
        width, height, wrap: true,
        terrain: { mode: "preset", preset: "tropical", elevation: 0.48, moisture: 0.78, temperature: 0.66, heightmap },
        landmasses,
        tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
      },
      population: { centipedes, plants, entities: [] },
      observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps", "population", "fusionEvents", "activeFusions"], stopAfterFusionEvents: null }
    };
  })();

  return [mainWorld, tiny1, tiny2, small1, small2, medium1, medium2];
}

export function createFusionScenarioSuite(seed = 7301) {
  const topologies = Object.keys(FUSION_ARCHITECTURES);
  return [
    ...topologies.map((topology, index) => makeFusionScenario([topology], { seed: seed + index })),
    makeFusionScenario(topologies, { seed: seed + 5 })
  ];
}

export function scenarioSettingsPatch(scenario, baseBounds = {}) {
  if (!scenario || typeof scenario !== "object") return {};
  const simulation = scenario.simulation || {};
  const world = scenario.world || {};
  const terrain = world.terrain || {};
  const centipedes = Array.isArray(scenario.population?.centipedes) ? scenario.population.centipedes : [];
  const plants = Array.isArray(scenario.population?.plants) ? scenario.population.plants : [];
  const patch = { ...(simulation.settings || {}) };
  const bounds = { ...(baseBounds || {}), ...(simulation.settings?.bounds || {}) };
  if (centipedes.length > 0) {
    const count = Math.max(1, Math.min(800, centipedes.length));
    patch.population = count;
    const prevBounds = bounds.population || { min: 10, max: 800 };
    bounds.population = { min: Math.min(prevBounds.min ?? 10, count), max: Math.max(prevBounds.max ?? 800, count) };
  }
  if (finite(simulation.timeScale)) patch.speed = clamp(simulation.timeScale, 0.25, 3);
  if (["natural", "environmental", "neutral"].includes(simulation.selectionModel)) patch.selectionModel = simulation.selectionModel;
  else if (!["natural", "environmental", "neutral"].includes(patch.selectionModel)) patch.selectionModel = "neutral";
  if (["temperate", "tropical", "arid", "alpine", "wetland"].includes(terrain.preset)) patch.environment = terrain.preset;
  if (!finite(patch.plantDensity) && plants.length > 0 && finite(world.width) && finite(world.height)) {
    patch.plantDensity = clamp(Number((plants.length / Math.max(1, (world.width * world.height) / 12000)).toFixed(2)), 0.25, 2.5);
  }
  patch.bounds = bounds;
  return patch;
}

export function resizeScenarioWorld(scenario, width, height) {
  if (!scenario?.world) return { sx: 1, sy: 1 };
  const nextWidth = Math.max(32, Math.min(8192, Math.round(Number(width) || scenario.world.width || 360)));
  const nextHeight = Math.max(32, Math.min(8192, Math.round(Number(height) || scenario.world.height || 260)));
  const prevWidth = Math.max(1, Number(scenario.world.width) || nextWidth);
  const prevHeight = Math.max(1, Number(scenario.world.height) || nextHeight);
  const sx = nextWidth / prevWidth;
  const sy = nextHeight / prevHeight;
  scenario.world.width = nextWidth;
  scenario.world.height = nextHeight;
  if (Array.isArray(scenario.world.landmasses)) {
    scenario.world.landmasses = scenario.world.landmasses.map(shape => ({
      ...shape,
      points: Array.isArray(shape.points)
        ? shape.points.map(([x, y]) => [clamp(x * sx, 0, nextWidth), clamp(y * sy, 0, nextHeight)])
        : shape.points
    }));
  }
  if (Array.isArray(scenario.population?.centipedes)) {
    for (const c of scenario.population.centipedes) {
      c.x = clamp((Number(c.x) || 0) * sx, 2, nextWidth - 2);
      c.y = clamp((Number(c.y) || 0) * sy, 2, nextHeight - 2);
    }
  }
  if (Array.isArray(scenario.population?.plants)) {
    for (const p of scenario.population.plants) {
      p.x = clamp((Number(p.x) || 0) * sx, 0, nextWidth);
      p.y = clamp((Number(p.y) || 0) * sy, 0, nextHeight);
    }
  }
  if (scenario.observation?.camera) {
    if (finite(scenario.observation.camera.x)) scenario.observation.camera.x *= sx;
    if (finite(scenario.observation.camera.y)) scenario.observation.camera.y *= sy;
  }
  return { sx, sy };
}

export function validateScenario(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { valid: false, errors: ["Scenario must be an object."] };
  if (input.kind !== SCENARIO_KIND) errors.push("Unsupported scenario kind.");
  if (input.schemaVersion !== SCENARIO_SCHEMA_VERSION) errors.push(`Unsupported schema version: ${input.schemaVersion}.`);
  if (typeof input.id !== "string" || !input.id.trim()) errors.push("Scenario id is required.");
  if (typeof input.name !== "string" || !input.name.trim()) errors.push("Scenario name is required.");
  if (!finite(input.seed) || !Number.isInteger(input.seed)) errors.push("Scenario seed must be an integer.");
  const world = input.world;
  if (!world || !finite(world.width) || !finite(world.height) || world.width < 32 || world.height < 32) errors.push("World dimensions must be finite and at least 32 × 32.");
  if (!Array.isArray(world?.landmasses)) errors.push("world.landmasses must be an array.");
  const heightmap = world?.terrain?.heightmap;
  if (heightmap != null) {
    if (!Number.isInteger(heightmap.width) || !Number.isInteger(heightmap.height) || heightmap.width < 2 || heightmap.height < 2
      || !Array.isArray(heightmap.data) || heightmap.data.length !== heightmap.width * heightmap.height
      || !heightmap.data.every(value => finite(value) && value >= 0 && value <= 1)) errors.push("terrain.heightmap must contain a complete normalized grid.");
  }
  const tides = world?.tides;
  if (tides && ["meanLevel", "amplitude", "period", "phase"].some(key => !finite(tides[key]))) errors.push("Tide parameters must be finite numbers.");
  else world.landmasses.forEach((landmass, index) => {
    if (!landmass || typeof landmass.id !== "string" || !Array.isArray(landmass.points) || landmass.points.length < 3) errors.push(`Landmass ${index} needs an id and at least three points.`);
    else landmass.points.forEach((point, pointIndex) => {
      if (!Array.isArray(point) || point.length !== 2 || !point.every(finite)) errors.push(`Landmass ${index} point ${pointIndex} must contain finite x/y coordinates.`);
    });
  });
  if (!input.simulation || !Array.isArray(input.simulation.enabledFusionTopologies) || !input.simulation.enabledFusionTopologies.length) errors.push("At least one fusion topology must be enabled.");
  else for (const topology of input.simulation.enabledFusionTopologies) if (!(topology in FUSION_ARCHITECTURES)) errors.push(`Unknown fusion topology: ${topology}.`);
  if (!input.population || !Array.isArray(input.population.centipedes)) errors.push("population.centipedes must be an array.");
  if (input.population && !Array.isArray(input.population.plants)) errors.push("population.plants must be an array.");
  if (input.population && !Array.isArray(input.population.entities)) errors.push("population.entities must be an array.");
  if (Array.isArray(input.population?.plants)) {
    const plantIds = new Set();
    input.population.plants.forEach((plant, index) => {
      if (!plant || !finite(plant.x) || !finite(plant.y)) errors.push(`Plant ${index} needs finite x/y coordinates.`);
      if (Number.isInteger(plant?.id)) {
        if (plantIds.has(plant.id)) errors.push(`Plant ${index} has a duplicate id.`);
        plantIds.add(plant.id);
      }
      if (finite(world?.width) && finite(world?.height) && finite(plant?.x) && finite(plant?.y)
        && (plant.x < 0 || plant.x > world.width || plant.y < 0 || plant.y > world.height)) errors.push(`Plant ${index} position is outside the world.`);
      if (plant?.nodes != null && (!Array.isArray(plant.nodes) || plant.nodes.some(node => !Number.isInteger(node?.id) || !finite(node.x) || !finite(node.y)))) errors.push(`Plant ${index} has invalid branch nodes.`);
    });
  }
  if (Array.isArray(input.population?.centipedes)) {
    const ids = new Set();
    input.population.centipedes.forEach((entity, index) => {
      if (!entity || !Number.isInteger(entity.id) || ids.has(entity.id)) errors.push(`Centipede ${index} has a missing or duplicate integer id.`);
      else ids.add(entity.id);
      for (const key of ["x", "y", "age", "energy", "health", "mass", "radius"]) if (!finite(entity?.[key])) errors.push(`Centipede ${index} has an invalid ${key}.`);
      if (finite(world?.width) && finite(world?.height) && finite(entity?.x) && finite(entity?.y)
        && (entity.x < 0 || entity.x > world.width || entity.y < 0 || entity.y > world.height)) errors.push(`Centipede ${index} position is outside the world.`);
      if (!Number.isInteger(entity?.segments) || entity.segments < 1) errors.push(`Centipede ${index} has an invalid segment count.`);
      if (!finite(entity?.traits?.fusionArchitecture) || entity.traits.fusionArchitecture < 0 || entity.traits.fusionArchitecture > 1) errors.push(`Centipede ${index} has an invalid fusion architecture gene.`);
      if (entity?.neural != null) {
        const nodes = entity.neural.nodes, connections = entity.neural.connections, nodeIds = new Set();
        if (!Array.isArray(nodes) || !Array.isArray(connections)) errors.push(`Centipede ${index} neural network needs node and connection arrays.`);
        else {
          for (const node of nodes) {
            if (!Number.isInteger(node?.id) || nodeIds.has(node.id)) errors.push(`Centipede ${index} has an invalid or duplicate neural node id.`);
            else nodeIds.add(node.id);
          }
          for (const connection of connections) {
            if (!Number.isInteger(connection?.source) || !Number.isInteger(connection?.destination)
              || !nodeIds.has(connection.source) || !nodeIds.has(connection.destination) || !finite(connection.weight)) {
              errors.push(`Centipede ${index} has an invalid neural connection.`);
            }
          }
        }
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

export function exportScenario(scenario, { pretty = true } = {}) {
  const validation = validateScenario(scenario);
  if (!validation.valid) throw new TypeError(`Cannot export invalid scenario: ${validation.errors.join(" ")}`);
  return JSON.stringify(scenario, null, pretty ? 2 : 0);
}

export function importScenario(serialized) {
  const parsed = typeof serialized === "string" ? JSON.parse(serialized) : clone(serialized);
  const validation = validateScenario(parsed);
  if (!validation.valid) throw new TypeError(`Invalid scenario: ${validation.errors.join(" ")}`);
  return parsed;
}

export function migrateScenario(input) {
  const scenario = clone(input);
  if (scenario.schemaVersion === SCENARIO_SCHEMA_VERSION) return importScenario(scenario);
  throw new RangeError(`No migration path from scenario schema version ${scenario.schemaVersion}.`);
}

export function createScenarioStore({ indexedDB = globalThis.indexedDB, databaseName = "boids-scenarios", storeName = "records" } = {}) {
  if (!indexedDB) throw new Error("IndexedDB is unavailable in this environment.");
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open scenario database."));
  });
  const transact = async (mode, operation) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const request = operation(tx.objectStore(storeName));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Scenario storage operation failed."));
        tx.onabort = () => reject(tx.error || new Error("Scenario storage transaction aborted."));
      });
    } finally { db.close(); }
  };
  return {
    list: () => transact("readonly", store => store.getAll()),
    get: id => transact("readonly", store => store.get(id)),
    save: scenario => {
      const valid = importScenario(scenario);
      return transact("readwrite", store => store.put({ ...valid, updatedAt: new Date().toISOString() }));
    },
    remove: id => transact("readwrite", store => store.delete(id))
  };
}

export const RUNTIME_SAVE_KIND = "boids-runtime-save";
export const RUNTIME_SAVE_VERSION = 1;

export function createRuntimeSave(snapshot, { id = `save-${Date.now()}`, name = "Untitled runtime save" } = {}) {
  if (!snapshot?.world || !Array.isArray(snapshot.world.agents)
    || !finite(snapshot.world.width) || !finite(snapshot.world.height)) {
    throw new TypeError("Runtime save requires a world with finite dimensions and an agent array.");
  }
  if (!snapshot.habitat || !Array.isArray(snapshot.habitat.fields)) {
    throw new TypeError("Runtime save requires a habitat field array.");
  }
  return {
    kind: RUNTIME_SAVE_KIND, version: RUNTIME_SAVE_VERSION, id, name,
    createdAt: new Date().toISOString(), tick: Number(snapshot.world.tick) || 0,
    snapshot: clone(snapshot)
  };
}

export function exportRuntimeSave(save, { pretty = true } = {}) {
  const valid = importRuntimeSave(save);
  return JSON.stringify(valid, null, pretty ? 2 : 0);
}

export function importRuntimeSave(input) {
  const save = typeof input === "string" ? JSON.parse(input) : clone(input);
  if (!save || save.kind !== RUNTIME_SAVE_KIND) throw new TypeError("Unsupported runtime save format.");
  if (save.version !== RUNTIME_SAVE_VERSION) throw new RangeError(`Unsupported runtime save version: ${save.version}.`);
  if (typeof save.id !== "string" || !save.id.trim()) throw new TypeError("Runtime save id is required.");
  const snapshot = save.snapshot;
  if (!snapshot?.world || !Array.isArray(snapshot.world.agents)
    || !finite(snapshot.world.width) || !finite(snapshot.world.height)
    || snapshot.world.width < 32 || snapshot.world.height < 32) {
    throw new TypeError("Runtime save contains an invalid world.");
  }
  if (!snapshot.habitat || !Array.isArray(snapshot.habitat.fields)) throw new TypeError("Runtime save contains an invalid habitat.");
  if (!snapshot.history || !Array.isArray(snapshot.history.samples)) throw new TypeError("Runtime save contains invalid history.");
  return save;
}

export function createRuntimeSaveStore({ indexedDB = globalThis.indexedDB, databaseName = "boids-runtime-saves" } = {}) {
  if (!indexedDB) throw new Error("IndexedDB is unavailable in this environment.");
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("saves")) db.createObjectStore("saves", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open runtime save database."));
  });
  const transact = async (mode, operation) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("saves", mode);
        const request = operation(tx.objectStore("saves"));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Runtime save operation failed."));
        tx.onabort = () => reject(tx.error || new Error("Runtime save transaction aborted."));
      });
    } finally { db.close(); }
  };
  return {
    list: () => transact("readonly", store => store.getAll()),
    get: id => transact("readonly", store => store.get(id)),
    save: save => transact("readwrite", store => store.put(importRuntimeSave(save))),
    remove: id => transact("readwrite", store => store.delete(id))
  };
}
