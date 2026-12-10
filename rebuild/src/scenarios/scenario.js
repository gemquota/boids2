import { FUSION_TYPES } from "../fusion/fusion.js";
export const SCENARIO_PRESETS = Object.freeze([
  {id:"parallel",name:"Parallel fusion",fusionType:"parallel"},
  {id:"shared-trunk",name:"Shared-trunk fusion",fusionType:"shared-trunk"},
  {id:"hierarchical",name:"Hierarchical fusion",fusionType:"hierarchical"},
  {id:"serial",name:"Serial fusion",fusionType:"serial"},
  {id:"modular",name:"Modular fusion",fusionType:"modular"},
  {id:"all",name:"Fusion topology gauntlet",fusionType:"all"}
]);
export const DEFAULT_SCENARIO = Object.freeze({name:"Island nursery",seed:20261211,width:72,height:44,organisms:12,plants:90,landmass:"islands",islands:4,tide:0,age:52,size:1,energy:110,perception:7,speed:1,social:.35,aggression:.18,metabolism:1,mutation:.035,neuralBias:0,fusionType:"parallel",primePair:true});
export function normalizeScenario(input={}) {
 const s={...DEFAULT_SCENARIO,...input};
 const num=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):d;
 s.name=String(s.name||"Untitled scenario").slice(0,64);s.seed=num(s.seed,DEFAULT_SCENARIO.seed,0,4294967295)>>>0;
 s.width=Math.round(num(s.width,72,24,180));s.height=Math.round(num(s.height,Math.round(s.width*.62),16,112));
 s.organisms=Math.round(num(s.organisms,12,2,80));s.plants=Math.round(num(s.plants,90,0,400));
 s.islands=Math.round(num(s.islands,4,1,12));s.tide=num(s.tide,0,-1,1);s.age=num(s.age,52,0,5000);
 s.size=num(s.size,1,.35,3);s.energy=num(s.energy,110,10,180);s.perception=num(s.perception,7,2,20);
 s.speed=num(s.speed,1,.25,3);s.social=num(s.social,.35,0,1);s.aggression=num(s.aggression,.18,0,1);
 s.metabolism=num(s.metabolism,1,.4,2);s.mutation=num(s.mutation,.035,0,.25);s.neuralBias=num(s.neuralBias,0,-1,1);
 s.landmass=["continents","islands","atolls","archipelago"].includes(s.landmass)?s.landmass:"islands";
 s.fusionType=s.fusionType==="all"?"all":(FUSION_TYPES.includes(s.fusionType)?s.fusionType:"random");if(s.fusionType==="all")s.organisms=Math.max(10,s.organisms);s.primePair=!!s.primePair;
 return s;
}
export function createPreset(id,seed=DEFAULT_SCENARIO.seed){const preset=SCENARIO_PRESETS.find(p=>p.id===id)||SCENARIO_PRESETS[0];return normalizeScenario({...DEFAULT_SCENARIO,...preset,seed});}
export function serializeScenario(input){return JSON.stringify({format:"boids-scenario",version:1,scenario:normalizeScenario(input)},null,2);}
export function parseScenario(source){const data=JSON.parse(source);if(data?.format!=="boids-scenario"||data.version!==1||!data.scenario)throw new Error("Unsupported scenario file. Expected boids-scenario version 1.");return normalizeScenario(data.scenario);}
