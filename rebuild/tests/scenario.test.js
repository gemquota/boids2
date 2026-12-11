import test from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_SCENARIO,normalizeScenario,createPreset,serializeScenario,parseScenario,SCENARIO_PRESETS} from "../src/scenarios/scenario.js";
import {createSimulation} from "../src/simulation/state.js";
import {stepFusion} from "../src/fusion/lifecycle.js";

test("all six scenario presets are defined and bounded",()=>{
 assert.equal(SCENARIO_PRESETS.length,6);
 for(const p of SCENARIO_PRESETS){const s=createPreset(p.id,42);assert.ok(s.width>=24&&s.width<=180);assert.ok(s.organisms>=2);if(p.id==="all")assert.ok(s.organisms>=10);}
});
test("scenario JSON export/import round trips",()=>{
 const s=normalizeScenario({...DEFAULT_SCENARIO,name:"Coastal test",islands:7,neuralBias:.4});
 assert.deepEqual(parseScenario(serializeScenario(s)),s);
});
test("invalid imports are rejected and unsafe numeric ranges are clamped",()=>{
 assert.throws(()=>parseScenario("{}"));
 const s=normalizeScenario({width:999,organisms:-2,age:99999});
 assert.equal(s.width,180);assert.equal(s.organisms,2);assert.equal(s.age,5000);
});
test("scenario simulation seeds fusion-ready same-species cohorts",()=>{
 const s=createSimulation({scenario:{...DEFAULT_SCENARIO,organisms:8,plants:0,primePair:true}}),o=s.organisms;
 assert.equal(o.count,8);assert.ok(o.fusionReady[0]&&o.fusionReady[1]);assert.equal(o.speciesId[0],o.speciesId[1]);assert.ok(o.age[0]>=50&&o.energy[0]>=90);
});
test("all-topologies gauntlet fuses five primed pairs once each",()=>{
 const s=createSimulation({scenario:{...DEFAULT_SCENARIO,fusionType:"all",organisms:10,plants:0,primePair:true}});
 s.settings.fusionQueue=["parallel","shared-trunk","hierarchical","serial","modular"];
 stepFusion(s);
 assert.deepEqual(s.fusion.records.map(r=>r.type),["parallel","shared-trunk","hierarchical","serial","modular"]);
 assert.equal(s.metrics.fusions,5);
});
