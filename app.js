import{createWorld,stepWorld,resizeWorld,randomWorld}from"./core/simulation.js";
import{createFusionScenarioSuite,createEcosystemScenarioSuite,createScenarioStore,exportScenario,importScenario,createRuntimeSave,createRuntimeSaveStore,exportRuntimeSave,importRuntimeSave,FUSION_ARCHITECTURES,scenarioSettingsPatch,resizeScenarioWorld,buildScenarioPopulation,createCustomScenario}from"./core/scenarios.js";
import{createHabitat,updateEcology}from"./organisms/ecology.js";
import{inheritTraits,expressChromosome}from"./organisms/genetics.js";
import{summarize}from"./labs/observatory.js";
import{analyzePopulation,analyzeLineage}from"./labs/analysis.js";
import{createKinshipIndex,summarizeKinship}from"./organisms/kinship.js";
import{createEvolutionAdapter}from"./organisms/evolution.js";
import{speciesSharedFitness}from"./organisms/selection.js";
import{createNetworkGenome,evaluateNetwork,createInnovationLedger}from"./organisms/neural.js";
import{assignSpecies,organismCompatibilityDistance,speciesAdjustedFitness}from"./organisms/speciation.js";
import{encodeChromosome}from"./organisms/genome.js";
import{createTraits,phenotype}from"./organisms/genetics.js";
import{createVisionField,castVision,neuralSenseVector}from"./organisms/senses.js";
import{updateCombat,combatSummary}from"./organisms/predation.js";
import{calculateEnergyCost,energySummary}from"./organisms/energy.js";
import{createPlantGenome,germinatePlant,growPlant,inheritPlantGenome,classifyPlantStage,advancePlantPhenology,plantPhenology}from"./organisms/plant_genetics.js";
import{createEnvironment,ENVIRONMENT_PRESETS,sampleEnvironment,advanceEnvironment,environmentSummary,dawnClock}from"./organisms/environment.js";
import{applyThermalStress,localHuddleTarget}from"./organisms/thermal.js";
import{PARAMETER_GROUPS,resolveSettings}from"./organisms/parameters.js";
import{createHistory,recordHistory,averageHistory,historySeries}from"./labs/history.js";
import{updateReproduction}from"./organisms/reproduction.js";import{canParallelFuse,canSharedTrunkFuse,canHierarchicalFuse,canSerialFuse,canModularFuse,updateParallelFusion,updateSharedTrunkFusion,updateHierarchicalFusion,updateSerialFusion,updateModularFusion,updateSharedTrunkGeometry,drawParallelFusionLinks}from"./organisms/fusion.js";
import{resolvePlantContests}from"./organisms/plant_competition.js";
import{CENTIPEDE_SPRITES,centipedeSpriteIndex,createCentipedeMorphology,inheritCentipedeMorphology,sampleCentipedeTrail,updateCentipedeBodies}from"./organisms/centipedes.js";
const canvas=document.querySelector("#world"),ctx=canvas.getContext("2d"),stats=document.querySelector("#stats"),panel=document.querySelector("#panel");
let w=innerWidth,h=innerHeight,worldW=innerWidth*16,worldH=innerHeight*16,dpr=1,world,habitat,history,running=true,last=0,tab="FIELD",settingsSubTab="PARAMETERS",bioSubTab="DNA",obsSubTab="METRICS",panelFullscreen=false,showPlants=true,showHabitat=false,showVectors=false,showTrails=false,showVision=false;
let scenarioSuite=createFusionScenarioSuite(7301),ecosystemSuite=createEcosystemScenarioSuite(8100),scenarioStore=null,scenarioLibrary=[],runtimeSaveStore=null,runtimeSaveLibrary=[],activeScenario=null,scenarioDraft=null,scenarioSubTab="LIBRARY",selectedScenarioAgentId=null,normalSettings=null,scenarioAutoStopped=false,speedAccumulator=0,scenarioStatus={text:"",error:false},settingsStatus={text:"",error:false};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SETTINGS_KEY="boids-v2-settings-v6",LEGACY_SETTINGS_KEY="boids-v2-settings-v5";function loadSettings(){try{const current=localStorage.getItem(SETTINGS_KEY);if(current)return resolveSettings(JSON.parse(current));const legacy=JSON.parse(localStorage.getItem(LEGACY_SETTINGS_KEY)||"{}");const migrated=resolveSettings({selectionModel:legacy.selectionModel,environment:legacy.environment,worldScale:legacy.worldScale});localStorage.setItem(SETTINGS_KEY,JSON.stringify(migrated));return migrated}catch{return resolveSettings()}}let camera={x:0,y:0,zoom:1},settings=loadSettings();function persistSettings(){if(activeScenario)return;try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings))}catch{}}
let fps=0,fpsFrames=0,fpsStamp=0;let pointers=new Map(),gesture=null,selected=null,followSelected=false,evolution=null,speciesState={species:[],nextSpeciesId:1,extinctions:[]},waterTargets=[],waterGrid=null,habitatOverlayCanvas=null,habitatOverlayTick=-Infinity,terrainCanvas=null;
const $=s=>document.querySelector(s);const innerSpriteIndices=[11,12,13,18,24,25,26],segmentAtlas=new Image();let segmentAtlasReady=false;segmentAtlas.onload=()=>{segmentAtlasReady=true};segmentAtlas.src="./art/centipede-segments.webp";const segmentImages=new Map();function getCentipedeSprite(index){let image=segmentImages.get(index);if(!image){const sprite=CENTIPEDE_SPRITES[index];if(!sprite)return null;image=new Image();image.src=sprite.src;segmentImages.set(index,image)}return image}function seedCentipedeSprite(a){const t=a.traits||{},i=(Math.floor((t.hue||0)/360*7)+Math.floor((t.size||1)*3)+Math.floor((t.defense||1)*2))%7;a.spriteSeed=innerSpriteIndices[i];a.morphology=createCentipedeMorphology(t,()=>randomWorld(world))}
function fit(){const nw=innerWidth,nh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=nw*dpr;canvas.height=nh*dpr;canvas.style.width=nw+"px";canvas.style.height=nh+"px";ctx.setTransform(dpr,0,0,dpr,0,0);w=nw;h=nh;worldW=activeScenario?activeScenario.world.width:nw*settings.worldScale;worldH=activeScenario?activeScenario.world.height:nh*settings.worldScale;if(world)resizeWorld(world,worldW,worldH);camera.zoom=activeScenario?Math.min(w/worldW,h/worldH)*.88:Math.min(w/worldW,h/worldH);camera.x=worldW/2;camera.y=worldH/2;clampCamera()}
function freezeNetwork(g){if(!g)return g;for(const n of g.nodes)Object.freeze(n);for(const c of g.connections)Object.freeze(c);Object.freeze(g.nodes);Object.freeze(g.connections);return Object.freeze(g)}
function reset(){
 if(activeScenario){resetScenario();return}
 normalSettings=null;scenarioAutoStopped=false;speedAccumulator=0;followSelected=false;
 world=createWorld(worldW,worldH,settings.population,Math.floor(Math.random()*999999));
 world.fusions=[];world.fusionEvents=[];world.nextFusionId=1;
 habitat=createEnvironment(worldW,worldH,world.seed,{cols:48,rows:Math.max(1,Math.round(48*worldH/worldW)),preset:settings.environment,nightCooling:settings.nightCooling});terrainCanvas=null;habitat.clock=dawnClock(habitat.dayLength);waterTargets=habitat.fields.map((f,i)=>f.water?{id:-100000-i,x:((i%habitat.cols)+.5)*worldW/habitat.cols,y:(Math.floor(i/habitat.cols)+.5)*worldH/habitat.rows,vx:0,vy:0,radius:7,kind:"water"}:null).filter(Boolean);waterGrid=buildSpatialGrid(waterTargets,96);habitat.plants=[];habitat.spores=[];habitat.sporesReleased=0;habitat.sporesGerminated=0;habitat.asexualBuds=0;habitat.plantDeaths=0;history=createHistory({capacity:360,interval:45});
 const randomLandPoint=()=>{let x=worldW*.5,y=worldH*.5;for(let attempt=0;attempt<40;attempt++){x=worldW*(.09+randomWorld(world)*.82);y=worldH*(.09+randomWorld(world)*.82);if(!sampleEnvironment(habitat,x,y).water)break}return{x,y}};
 const maxResetPlants=Math.max(40,Math.min(480,Math.round(160*(Number(settings.plantDensity)||2.2))));
 const clusterCount=Math.max(10,Math.min(48,Math.round(11*(Number(settings.plantDensity)||2.2))));
 for(let cluster=0;cluster<clusterCount&&habitat.plants.length<maxResetPlants;cluster++){
  const center=randomLandPoint(),shape=Math.floor(randomWorld(world)*5),founders=5+Math.floor(randomWorld(world)*8),radius=52+randomWorld(world)*76,stretch=.65+randomWorld(world)*1.25,rotation=randomWorld(world)*Math.PI*2;
  for(let i=0;i<founders&&habitat.plants.length<maxResetPlants;i++){
   const angle=randomWorld(world)*Math.PI*2,radial=shape===0?Math.pow(randomWorld(world),.72):shape===1?.42+randomWorld(world)*.58:shape===2?Math.sqrt(randomWorld(world)):shape===3?Math.pow(randomWorld(world),.38):Math.pow(randomWorld(world),.9),distance=radial*radius,lobe=shape===4?1+.24*Math.sin(angle*5+rotation):shape===2?1+.2*Math.cos(angle*3+rotation):1,dx=Math.cos(angle)*distance*stretch*lobe,dy=Math.sin(angle)*distance/stretch*lobe,rx=dx*Math.cos(rotation)-dy*Math.sin(rotation),ry=dx*Math.sin(rotation)+dy*Math.cos(rotation);
   let x=Math.max(0,Math.min(worldW,center.x+rx)),y=Math.max(0,Math.min(worldH,center.y+ry));
   if(sampleEnvironment(habitat,x,y).water){const point=randomLandPoint();x=point.x;y=point.y}
   const genome=createPlantGenome(()=>randomWorld(world)),plant=germinatePlant(x,y,genome,()=>randomWorld(world));
   plant.phenologyTicks=0;plant.age=240;plant.energy=1.15;plant.nodes[0].age=240;
   const starterBranches=3+Math.floor(randomWorld(world)*4);
   for(let branch=0;branch<starterBranches;branch++){const angle=-Math.PI/2+(branch-(starterBranches-1)/2)*.72,length=4+randomWorld(world)*3;plant.nodes.push({id:plant.nextNodeId++,parent:0,x:Math.cos(angle)*length,y:Math.sin(angle)*length,length,angle,direction:branch,age:240,order:1,food:1.6,fruit:randomWorld(world)<.35?{food:.45,energy:3.8}:null})}
   habitat.plants.push(plant);
  }
 }
 for(const a of world.agents){if(sampleEnvironment(habitat,a.x,a.y).water){const point=randomLandPoint();a.x=point.x;a.y=point.y}a.sex=randomWorld(world)<.5?"female":"male";a.traits=createTraits(()=>randomWorld(world));if(randomWorld(world)<.08){a.traits.carnivory=.24+randomWorld(world)*.24;a.traits.aggression=Math.max(a.traits.aggression,.55+randomWorld(world)*.25);a.traits.attack=Math.max(a.traits.attack, .8+randomWorld(world)*.35)}a.phenotype=phenotype(a.traits);a.radius=a.phenotype.radius;a.mass=a.phenotype.mass;a.baseMass=a.mass;a.massScale=1;a.health=1;a.injury=0;a.energy=1.25+randomWorld(world)*.3;a.thirst=randomWorld(world)*.2;a.kind="centipede";a.segments=1;a.segmentAges=[0];seedCentipedeSprite(a);{const heading=Math.atan2(a.vy,a.vx),spacing=Math.max(1.5,a.radius*.56);a.segmentTrail=Array.from({length:12},(_,i)=>({x:a.x-Math.cos(heading)*i*spacing,y:a.y-Math.sin(heading)*i*spacing}))}a.growthAccumulator=0;a.neural=freezeNetwork(createNetworkGenome({inputs:36,outputs:5,random:()=>randomWorld(world)}));a.genome=encodeChromosome([...Object.entries(a.traits).map(([name,value],locus)=>({type:"trait",locus,name,value})),...a.neural.nodes.map(n=>({type:"node",locus:n.id,id:n.id,kind:n.kind,bias:n.bias})),...a.neural.connections.map(c=>({type:"connection",locus:c.innovation,source:c.source,destination:c.destination,weight:c.weight,enabled:c.enabled,innovation:c.innovation})),...Array.from({length:4},(_,i)=>({type:"regulator",locus:100+i,target:i,value:(randomWorld(world)-.5)*.3}))])}
  // Seed five compatible mature pairs for the five fusion architectures.
  const previewArchitectures=[.12,.5,.76,.9,.98];
  for(let pairIndex=0;pairIndex<previewArchitectures.length;pairIndex++){
   const pair=world.agents.slice(pairIndex*2,pairIndex*2+2);if(pair.length<2)continue;const point=randomLandPoint(),architecture=previewArchitectures[pairIndex],gap=7;
   pair.forEach((organism,index)=>{organism.x=point.x+(index?gap:-gap);organism.y=point.y;organism.vx=.55;organism.vy=0;organism.age=5200;organism.energy=2.1;organism.health=1;organism.injury=0;organism.dead=false;organism.matePartner=null;organism.pregnancy=null;organism.reproductiveState="idle";organism.traits.fusionAffinity=1.5;organism.traits.coordination=1.5;organism.traits.fusionArchitecture=architecture;organism.mass=organism.baseMass||1;organism.massScale=1;organism.segments=12;organism.segmentAges=Array.from({length:12},(_,segment)=>Math.max(0,5200-segment*420));organism.fusionPreviewCohort=true;organism.morphology=createCentipedeMorphology(organism.traits,()=>randomWorld(world));organism.segmentTrail=Array.from({length:24},(_,i)=>({x:organism.x-i*2.2,y:organism.y}))});
   const first=pair[0],second=pair[1],key=first.id<second.id?first.id+":"+second.id:second.id+":"+first.id,contact={firstId:first.id,secondId:second.id,ticks:360};
   world.fusionContacts1A??={};world.fusionContacts1B??={};world.fusionContacts2C??={};world.fusionContacts4C??={};world.fusionContacts7C??={};
   world.fusionContacts1A[key]={...contact};world.fusionContacts1B[key]={...contact};world.fusionContacts2C[key]={...contact};world.fusionContacts4C[key]={...contact};world.fusionContacts7C[key]={...contact};
  }
 evolution=createEvolutionAdapter({selection:{models:[settings.selectionModel||"natural"],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}},random:()=>randomWorld(world),innovationLedger:createInnovationLedger({nextNodeId:41,nextInnovation:180})});
 speciesState={species:[],nextSpeciesId:1,extinctions:[]};camera={x:worldW/2,y:worldH/2,zoom:Math.max(.18,Math.min(w/worldW,h/worldH)*.95)};clampCamera();selected=null;drawPanel()
}
function scenarioPointInPolygon(x,y,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j],cross=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+Number.EPSILON)+xi);if(cross)inside=!inside}return inside}
function scenarioHeightAt(scenario,x,y){
 const map=scenario.world.terrain?.heightmap;if(!map?.data?.length)return Number(scenario.world.terrain?.elevation??.5);
 const gx=Math.max(0,Math.min(map.width-1,Math.floor(x/worldW*map.width))),gy=Math.max(0,Math.min(map.height-1,Math.floor(y/worldH*map.height)));
 return Number(map.data[gy*map.width+gx]??.5);
}
function scenarioBiomeName(water,preset){if(water)return"water";if(preset==="arid")return"desert";return preset||"scenario-land"}
function applyScenarioWorld(scenario){
 const polygons=scenario.world.landmasses.filter(shape=>shape.type==="polygon"&&shape.points?.length>=3);
 const terrain=scenario.world.terrain||{},preset=terrain.preset;
 habitat.scenarioLandmasses=polygons.map(shape=>shape.points);
 habitat.river=[];habitat.tributaries=[];habitat.lakes=[];
 for(let index=0;index<habitat.fields.length;index++){
  const field=habitat.fields[index],x=((index%habitat.cols)+.5)/habitat.cols*worldW,y=(Math.floor(index/habitat.cols)+.5)/habitat.rows*worldH;
  const land=polygons.length?polygons.some(shape=>scenarioPointInPolygon(x,y,shape.points)):true,elevation=scenarioHeightAt(scenario,x,y);
  field.scenarioLand=land;field.scenarioElevation=elevation;field.elevation=elevation;
  field.baseTemperature=Number(terrain.temperature??field.baseTemperature??.5);field.temperature=field.baseTemperature;
  field.baseMoisture=Number(terrain.moisture??field.baseMoisture??.5);field.moisture=field.baseMoisture;
  field.water=!land;field.biome=scenarioBiomeName(field.water,preset);
 }
}
function updateScenarioTides(force=false){
 if(!activeScenario)return;
 const tide=activeScenario.world.tides||{},enabled=!!tide.enabled,period=Math.max(1,Number(tide.period)||2400),level=enabled?(Number(tide.meanLevel)||0)+(Number(tide.amplitude)||0)*Math.sin((world.tick/period)*Math.PI*2+(Number(tide.phase)||0)):0,preset=activeScenario.world.terrain?.preset;
 let changed=false;
 for(const field of habitat.fields){const water=!field.scenarioLand||(enabled&&field.scenarioElevation<=level);if(field.water!==water){field.water=water;field.biome=scenarioBiomeName(water,preset);changed=true}}
 if(force||changed){terrainCanvas=null;waterTargets=habitat.fields.map((field,index)=>field.water?{id:-100000-index,x:((index%habitat.cols)+.5)*worldW/habitat.cols,y:(Math.floor(index/habitat.cols)+.5)*worldH/habitat.rows,vx:0,vy:0,radius:7,kind:"water"}:null).filter(Boolean);waterGrid=buildSpatialGrid(waterTargets,96)}
}
function setScenarioStatus(text,error=false){
 scenarioStatus={text,error};
 const box=$("#scenario-status");
 if(box){box.textContent=text;box.style.color=error?"#ff8e8e":"#8bf0ce";box.hidden=!text}
}
function setSettingsStatus(text,error=false){
 settingsStatus={text,error};
 const box=$("#settings-status");
 if(box){box.textContent=text;box.style.color=error?"#ff8e8e":"#8bf0ce";box.hidden=!text}
}
function syncActiveScenarioSettings(changedKey){
 if(!activeScenario)return;
 activeScenario.simulation.settings={...settings,bounds:structuredClone(settings.bounds)};
 if(changedKey==="speed"||changedKey==="all")activeScenario.simulation.timeScale=Number(settings.speed)||1;
 if(changedKey==="selectionModel"||changedKey==="all")activeScenario.simulation.selectionModel=settings.selectionModel;
 if(scenarioDraft&&scenarioDraft.id===activeScenario.id){
  scenarioDraft.simulation.settings=structuredClone(activeScenario.simulation.settings);
  scenarioDraft.simulation.timeScale=activeScenario.simulation.timeScale;
  scenarioDraft.simulation.selectionModel=activeScenario.simulation.selectionModel;
  scenarioDraft.world=structuredClone(activeScenario.world);
 }
}
function captureCurrentWorldAsScenario(){
 const width=Math.max(32,Math.round(worldW||world.width||480)),height=Math.max(32,Math.round(worldH||world.height||360));
 const living=world.agents.filter(a=>!a.dead).map((a,i)=>serializeScenarioCentipede(a,i+1));
 const plants=(habitat?.plants||[]).slice(0,300).map((p,i)=>serializeScenarioPlant(p,i+1));
 const arch=a=>Number(a?.traits?.fusionArchitecture??.15);
 const detected=[...new Set(living.map(a=>arch(a)<.34?"1A-parallel":arch(a)<.67?"1B-shared-trunk":arch(a)<.86?"2C-hierarchical":arch(a)<.94?"4C-serial":"7C-modular"))];
 return importScenario({
  kind:"boids-scenario",schemaVersion:1,
  id:`captured-${Date.now().toString(36)}`,
  name:(activeScenario?`${activeScenario.name} (captured)`:`Captured world · tick ${Math.floor(world.tick||0)}`),
  description:"Captured from live simulation state.",
  tags:["captured"],
  seed:Number.isInteger(world.seed)?world.seed:7301,
  createdAt:new Date().toISOString(),
  simulation:{
   tickRate:20,
   timeScale:Number(settings.speed)||1,
   startPaused:false,
   maxTicks:12000,
   selectionModel:settings.selectionModel||"neutral",
   settings:{...settings,bounds:structuredClone(settings.bounds)},
   enabledSystems:activeScenario?structuredClone(activeScenario.simulation.enabledSystems):{fusion:true,plants:showPlants,climate:true,reproduction:true,combat:true,vision:true,needs:true,spores:true,weather:true,predation:true},
   enabledFusionTopologies:detected.length?detected:Object.keys(FUSION_ARCHITECTURES),
   fusionOptions:structuredClone(activeScenario?.simulation.fusionOptions||{contactTicks:12,minContactTicks:6,contactDistance:20})
  },
  world:{
   width,height,wrap:false,
   terrain:activeScenario?structuredClone(activeScenario.world.terrain):{mode:"preset",preset:settings.environment||"temperate",elevation:.5,moisture:.5,temperature:.5},
   landmasses:activeScenario?structuredClone(activeScenario.world.landmasses):[{id:"mainland",type:"polygon",points:[[0,0],[width,0],[width,height],[0,height]]}],
   tides:activeScenario?structuredClone(activeScenario.world.tides):{enabled:false,meanLevel:0,amplitude:0,period:2400,phase:0}
  },
  population:{centipedes:living,plants,entities:[]},
  observation:{camera:structuredClone(camera),selectedEntityIds:selected!=null?[selected]:[],telemetry:["fps","population","fusionEvents","activeFusions","fusionFailures"],stopAfterFusionEvents:null}
 });
}
function serializeScenarioPlant(p,fallbackId){
 return{id:Number.isInteger(p.id)?p.id:fallbackId,x:Math.max(0,Math.min(worldW,p.x)),y:Math.max(0,Math.min(worldH,p.y)),age:Math.max(0,p.age||0),energy:Math.max(0,p.energy??.65),health:Math.max(0,p.health??1),phenologyTicks:Math.max(0,p.phenologyTicks||0),genome:structuredClone(p.genome),nodes:structuredClone(p.nodes),nextNodeId:p.nextNodeId};
}
function serializeScenarioCentipede(a,fallbackId){
 return{id:Number.isInteger(a.id)?a.id:fallbackId,kind:"centipede",x:a.x,y:a.y,vx:a.vx,vy:a.vy,age:a.age,energy:a.energy,health:a.health,dead:!!a.dead,segments:a.segments,segmentAges:[...(a.segmentAges||[])],juvenileScale:a.juvenileScale??1,massScale:a.massScale??1,mass:a.mass,baseMass:a.baseMass,radius:a.radius,traits:structuredClone(a.traits),genome:a.genome,neural:a.neural?{nodes:a.neural.nodes.map(n=>({...n})),connections:a.neural.connections.map(c=>({...c}))}:{nodes:[],connections:[]},reproductiveState:null,matePartner:null,fusionId:null};
}
function hydrateScenarioAgent(definition,fallbackAgent={}){
 const a={...fallbackAgent,...structuredClone(definition)};
 a.traits={...createTraits(()=>randomWorld(world)),...(definition.traits||{})};
 a.phenotype=phenotype(a.traits);a.radius=definition.radius??a.phenotype.radius;
 a.baseMass=definition.baseMass??a.phenotype.mass;a.mass=definition.mass??a.baseMass;
 a.massScale=definition.massScale??1;a.juvenileScale=definition.juvenileScale??1;
 a.kind="centipede";a.dead=!!definition.dead;a.health=definition.health??1;a.injury=definition.injury??0;
 a.segments=Math.max(1,Math.floor(definition.segments||1));
 a.segmentAges=Array.isArray(definition.segmentAges)?[...definition.segmentAges]:Array.from({length:a.segments},()=>a.age||0);
 a.neural=freezeNetwork(definition.neural?.nodes&&definition.neural?.connections?structuredClone(definition.neural):createNetworkGenome({inputs:36,outputs:5,random:()=>randomWorld(world)}));
 a.genome=definition.genome??encodeChromosome(Object.entries(a.traits).map(([name,value],locus)=>({type:"trait",locus,name,value})));
 a.sex=definition.sex??"female";a.reproductiveState=null;a.matePartner=null;a.pregnancy=null;
 a.fusionId=null;a.fusionRole=null;a.fusionTopology=null;a.segmentTrail=Array.from({length:Math.max(24,a.segments*2)},(_,i)=>({x:a.x-i*2.2,y:a.y}));
 a.bodySegments=[];a.morphology=definition.morphology??createCentipedeMorphology(a.traits,()=>randomWorld(world));
 a.bornInitialized=true;a.visionClock=0;a.senses=[];a.thirst=0;a.activity=null;
 const customSpriteSeed=definition.spriteSeed;
 seedCentipedeSprite(a);if(definition.morphology)a.morphology=structuredClone(definition.morphology);if(customSpriteSeed!=null)a.spriteSeed=customSpriteSeed;
 return a;
}
function topologyContactKey(topology){
 return topology==="1A-parallel"?"fusionContacts1A":topology==="1B-shared-trunk"?"fusionContacts1B":topology==="2C-hierarchical"?"fusionContacts2C":topology==="4C-serial"?"fusionContacts4C":"fusionContacts7C";
}
function seedScenarioFusionContacts(agents){
 if(!activeScenario)return;
 const maxDistance=activeScenario.simulation.fusionOptions?.contactDistance??20;
 const validators={"1A-parallel":canParallelFuse,"1B-shared-trunk":canSharedTrunkFuse,"2C-hierarchical":canHierarchicalFuse,"4C-serial":canSerialFuse,"7C-modular":canModularFuse};
 const usesPairPrefix=t=>t==="2C-hierarchical"||t==="4C-serial"||t==="7C-modular";
 for(const topology of activeScenario.simulation.enabledFusionTopologies||[]){
  const storeKey=topologyContactKey(topology),canFuse=validators[topology];
  if(!canFuse)continue;
  const seededAgents=new Set(),bucket={...(world[storeKey]||{})};
  for(let i=0;i<agents.length;i++){
   const first=agents[i];
   if(first.fusionId!=null||seededAgents.has(first.id))continue;
   for(let j=i+1;j<agents.length;j++){
    const second=agents[j];
    if(second.fusionId!=null||seededAgents.has(second.id))continue;
    if(Math.hypot(first.x-second.x,first.y-second.y)>maxDistance)continue;
    if(!canFuse(first,second,world).ok)continue;
    const rawKey=first.id<second.id?first.id+":"+second.id:second.id+":"+first.id;
    const key=usesPairPrefix(topology)?"pair:"+rawKey:rawKey;
    bucket[key]=usesPairPrefix(topology)?{kind:"pair",firstId:first.id,secondId:second.id,ticks:360}:{firstId:first.id,secondId:second.id,ticks:360};
    seededAgents.add(first.id);seededAgents.add(second.id);
    break;
   }
  }
  world[storeKey]=bucket;
 }
}
function resizePlantsToDensity(density){
 if(!habitat)return;
 const cap=activeScenario?800:550;
 const target=Math.max(0,Math.min(cap,Math.floor(worldW*worldH/12000*density)));
 habitat.plants=habitat.plants.slice(0,target);
 let nextPlantId=habitat.plants.reduce((m,p)=>Math.max(m,Number(p.id)||0),0)+1;
 while(habitat.plants.length<target){
  let x=randomWorld(world)*worldW,y=randomWorld(world)*worldH;
  for(let attempt=0;attempt<12;attempt++){const px=randomWorld(world)*worldW,py=randomWorld(world)*worldH;if(!sampleEnvironment(habitat,px,py).water){x=px;y=py;break}}
  const genome=createPlantGenome(()=>randomWorld(world)),plant=germinatePlant(x,y,genome,()=>randomWorld(world));
  plant.id=nextPlantId++;plant.age=180;plant.energy=.95;
  habitat.plants.push(plant);
 }
 if(activeScenario){
  activeScenario.simulation.enabledSystems={...activeScenario.simulation.enabledSystems,plants:true};
  showPlants=true;
  activeScenario.population.plants=habitat.plants.map((p,i)=>serializeScenarioPlant(p,i+1));
 }
}
function resizeScenarioPopulation(targetCount){
 if(!activeScenario||!world)return;
 const count=Math.max(1,Math.min(800,Math.round(targetCount)));
 if(world.agents.length>count){
  const removedIds=new Set(world.agents.slice(count).map(a=>a.id));
  world.agents=world.agents.slice(0,count);
  const droppedFusions=new Set();
  world.fusions=(world.fusions||[]).filter(f=>{
   const ids=new Set([f.leaderId,f.followerId,f.rootId,f.headId,f.primaryId,f.secondaryId,f.aId,f.bId,...(f.members||[]),...(f.memberIds||[]),...(f.followerIds||[]),...(f.nodes||[]).map(n=>n.id??n)].filter(v=>v!=null));
   for(const id of removedIds)if(ids.has(id)){if(f.id!=null)droppedFusions.add(f.id);return false}
   return true;
  });
  for(const a of world.agents)if(a.fusionId!=null&&droppedFusions.has(a.fusionId)){a.fusionId=null;a.fusionRole=null;a.fusionTopology=null}
  for(const key of["fusionContacts1A","fusionContacts1B","fusionContacts2C","fusionContacts4C","fusionContacts7C"])if(world[key]){
   for(const pairKey of Object.keys(world[key])){const c=world[key][pairKey];if(removedIds.has(c?.firstId)||removedIds.has(c?.secondId))delete world[key][pairKey]}
  }
  activeScenario.population.centipedes=activeScenario.population.centipedes.slice(0,count);
 }else if(world.agents.length<count){
  const templates=activeScenario.population.centipedes.length?activeScenario.population.centipedes:world.agents;
  world.nextId=Math.max(world.nextId||1,...world.agents.map(a=>(Number(a.id)||0)+1),...templates.map(c=>(Number(c.id)||0)+1));
  while(world.agents.length<count){
   const base=templates[world.agents.length%templates.length],def=structuredClone(base);
   def.id=world.nextId++;def.dead=false;def.fusionId=null;def.fusionRole=null;def.fusionTopology=null;def.reproductiveState=null;def.matePartner=null;
   const angle=randomWorld(world)*Math.PI*2,dist=6+randomWorld(world)*14;
   def.x=Math.max(4,Math.min(worldW-4,(Number(base.x)||worldW*.5)+Math.cos(angle)*dist));
   def.y=Math.max(4,Math.min(worldH-4,(Number(base.y)||worldH*.5)+Math.sin(angle)*dist));
   const agent=hydrateScenarioAgent(def);
   world.agents.push(agent);
   activeScenario.population.centipedes.push(serializeScenarioCentipede(agent,def.id));
  }
  seedScenarioFusionContacts(world.agents);
 }
}
function resizeActiveScenarioLive(nextW,nextH){
 if(!activeScenario||!world)return;
 const {sx,sy}=resizeScenarioWorld(activeScenario,nextW,nextH);
 worldW=activeScenario.world.width;worldH=activeScenario.world.height;
 resizeWorld(world,worldW,worldH);
 if(habitat){
  habitat.width=worldW;habitat.height=worldH;
  for(const p of habitat.plants||[]){p.x=Math.max(0,Math.min(worldW,p.x*sx));p.y=Math.max(0,Math.min(worldH,p.y*sy))}
  for(const s of habitat.spores||[]){s.x=Math.max(0,Math.min(worldW,s.x*sx));s.y=Math.max(0,Math.min(worldH,s.y*sy))}
  applyScenarioWorld(activeScenario);updateScenarioTides(true);terrainCanvas=null;habitatOverlayCanvas=null;
 }
 camera.zoom=Math.min(w/worldW,h/worldH)*.88;camera.x=worldW/2;camera.y=worldH/2;clampCamera();
}
function applyBiomeToActiveScenario(preset){
 if(!activeScenario||!habitat)return;
 const profile=ENVIRONMENT_PRESETS[preset]||ENVIRONMENT_PRESETS.temperate;
 activeScenario.world.terrain={...(activeScenario.world.terrain||{}),mode:"preset",preset,temperature:Math.max(.05,Math.min(.95,.5+profile.temperature)),moisture:Math.max(.05,Math.min(.95,.5+profile.moisture))};
 habitat.preset=preset;
 applyScenarioWorld(activeScenario);updateScenarioTides(true);terrainCanvas=null;
}
function enterScenario(nextScenario){
 normalSettings??=resolveSettings(settings);
 scenarioAutoStopped=false;speedAccumulator=0;
 activeScenario=nextScenario;
 scenarioDraft=structuredClone(nextScenario);
 selectedScenarioAgentId=scenarioDraft.population?.centipedes?.[0]?.id??null;
 fit();reset();
}
function exitScenario(){
 activeScenario=null;scenarioDraft=null;selectedScenarioAgentId=null;
 settings=resolveSettings(normalSettings||loadSettings());
 normalSettings=null;scenarioAutoStopped=false;speedAccumulator=0;
 showPlants=true;running=true;
 const pause=$("#pause");if(pause)pause.textContent="Pause";
 fit();reset();
}
function resetScenario(){
 const scenario=activeScenario,definitions=scenario.population.centipedes;
 normalSettings??=resolveSettings(settings);
 const patch=scenarioSettingsPatch(scenario,normalSettings.bounds);
 settings=resolveSettings({...normalSettings,...patch});
 syncActiveScenarioSettings();
 scenarioAutoStopped=false;speedAccumulator=0;
 if(scenario.simulation.startPaused!=null){running=!scenario.simulation.startPaused;const pause=$("#pause");if(pause)pause.textContent=running?"Pause":"Resume"}
 worldW=scenario.world.width;worldH=scenario.world.height;
 world=createWorld(worldW,worldH,definitions.length,scenario.seed);
 world.wrap=!!scenario.world.wrap;
 world.agents=definitions.map((definition,index)=>hydrateScenarioAgent(definition,world.agents[index]));
 world.nextId=Math.max(world.nextId||1,...world.agents.map(a=>(Number(a.id)||0)+1));
 habitat=createEnvironment(worldW,worldH,world.seed,{cols:Math.min(56,Math.max(8,Math.ceil(worldW/32))),rows:Math.min(40,Math.max(8,Math.ceil(worldH/32))),preset:settings.environment,nightCooling:settings.nightCooling});
 habitat.clock=dawnClock(habitat.dayLength);applyScenarioWorld(scenario);habitat.plants=[];habitat.spores=[];habitat.sporesReleased=0;habitat.sporesGerminated=0;habitat.asexualBuds=0;habitat.plantDeaths=0;
 for(const [index,definition] of (scenario.population.plants||[]).entries()){
  const x=Math.max(0,Math.min(worldW,Number(definition.x)||0)),y=Math.max(0,Math.min(worldH,Number(definition.y)||0));
  const genome=definition.genome&&typeof definition.genome==="object"?structuredClone(definition.genome):createPlantGenome(()=>randomWorld(world));
  const plant=germinatePlant(x,y,genome,()=>randomWorld(world));
  plant.id=Number.isInteger(definition.id)?definition.id:(index+1);
  plant.age=Math.max(0,Number(definition.age)||0);plant.energy=Math.max(0,Number(definition.energy??.65));
  plant.health=Math.max(0,Number(definition.health??1));plant.phenologyTicks=Math.max(0,Number(definition.phenologyTicks)||0);
  if(Array.isArray(definition.nodes)&&definition.nodes.length){
   plant.nodes=structuredClone(definition.nodes);
   plant.nextNodeId=Math.max(Number(definition.nextNodeId)||0,...plant.nodes.map(node=>(Number(node.id)||0)+1));
  }else if(Number.isInteger(definition.branches)&&definition.branches>0){
   for(let branch=0;branch<Math.min(12,definition.branches);branch++){const angle=-Math.PI/2+(branch-(definition.branches-1)/2)*.55,length=4+(branch%3);plant.nodes.push({id:plant.nextNodeId++,parent:0,x:Math.cos(angle)*length,y:Math.sin(angle)*length,length,angle,direction:branch,age:plant.age,order:1,food:1.4,fruit:((index+branch)%3===0)?{food:.45,energy:3.8}:null})}
  }
  plant.nodes.forEach(node=>{node.age=Math.max(Number(node.age)||0,plant.age)});
  habitat.plants.push(plant);
 }
 waterTargets=[];waterGrid=new Map();updateScenarioTides(true);history=createHistory({capacity:360,interval:15});
 world.fusions=[];world.fusionEvents=[];world.nextFusionId=1;
 for(const key of ["fusionContacts1A","fusionContacts1B","fusionContacts2C","fusionContacts4C","fusionContacts7C"])world[key]={};
 seedScenarioFusionContacts(world.agents);
 evolution=createEvolutionAdapter({selection:{models:[settings.selectionModel||"neutral"],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}},random:()=>randomWorld(world),innovationLedger:createInnovationLedger({nextNodeId:41,nextInnovation:180})});
 speciesState={species:[],nextSpeciesId:1,extinctions:[]};
 const cam=scenario.observation?.camera,fitZoom=Math.min(w/worldW,h/worldH)*.88;
 followSelected=false;
 camera={x:Number.isFinite(cam?.x)?cam.x:worldW/2,y:Number.isFinite(cam?.y)?cam.y:worldH/2,zoom:Number.isFinite(cam?.zoom)&&cam.zoom>0&&cam.zoom!==1?cam.zoom:fitZoom};clampCamera();selected=null;
 showPlants=!!scenario.simulation.enabledSystems?.plants||(scenario.population.plants?.length||0)>0;showHabitat=false;showVectors=false;showTrails=false;showVision=false;
 drawPanel();
}
function ediblePlantNodes(p){if(!p)return[];const children=new Set(p.nodes.filter(n=>n.parent!=null).map(n=>n.parent)),seedling=p.nodes.length===1;return p.nodes.filter(n=>(n.parent!=null||seedling)&&!children.has(n.id)&&(n.food??1)>.015)}function buildSpatialGrid(items,cell=96){const grid=new Map();for(const item of items){if(item.dead)continue;const key=Math.floor(item.x/cell)+":"+Math.floor(item.y/cell);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(item)}return grid}function gridNearby(grid,x,y,r,cell=96){const out=[],minX=Math.floor((x-r)/cell),maxX=Math.floor((x+r)/cell),minY=Math.floor((y-r)/cell),maxY=Math.floor((y+r)/cell);for(let gy=minY;gy<=maxY;gy++)for(let gx=minX;gx<=maxX;gx++){const bucket=grid.get(gx+":"+gy);if(bucket)for(const item of bucket)out.push(item)}return out}function nearestLandPoint(x,y,maxDistance=320){for(let radius=6;radius<=maxDistance;radius+=6){let best=null;for(let i=0;i<24;i++){const angle=i*Math.PI/12,px=Math.max(0,Math.min(worldW,x+Math.cos(angle)*radius)),py=Math.max(0,Math.min(worldH,y+Math.sin(angle)*radius));if(!sampleEnvironment(habitat,px,py).water){best={x:px,y:py};break}}if(best)return best}return null}function clampCamera(){const minZoom=Math.max(.03,Math.min(w/worldW,h/worldH)*.45),z=Math.max(minZoom,Math.min(32,camera.zoom||minZoom));camera.zoom=z;camera.x=Math.max(0,Math.min(worldW,camera.x??worldW/2));camera.y=Math.max(0,Math.min(worldH,camera.y??worldH/2))}function screenToWorld(x,y){return{x:(x-w/2)/camera.zoom+camera.x,y:(y-h/2)/camera.zoom+camera.y}}
function drawClock(phase,climate,coldPopulation){
 const barBottom=$(".bar")?.getBoundingClientRect().bottom||42,x=w-66,y=Math.max(122,barBottom+66),r=34,temp=climate.temperature??.5;
 const mix=(a,b,t)=>Math.round(a+(b-a)*Math.max(0,Math.min(1,t)));
 const tempColor=temp<.42?`rgb(${mix(85,45,temp/.42)},${mix(155,125,temp/.42)},255)`:temp<.7?`rgb(255,${mix(145,75,(temp-.42)/.28)},${mix(205,65,(temp-.42)/.28)})`:`rgb(255,${mix(75,35,(temp-.7)/.3)},${mix(65,35,(temp-.7)/.3)})`;
 const hour=((phase%1)+1)%1*24,hh=String(Math.floor(hour)).padStart(2,"0"),mm=String(Math.floor((hour%1)*60)).padStart(2,"0"),angle=-Math.PI/2+phase*Math.PI*2;
 const transition=hour<6?6-hour:hour<18?18-hour:30-hour,transitionName=hour<6?"DAWN":hour<18?"DUSK":"DAWN",th=Math.floor(transition),tm=Math.floor((transition-th)*60),transitionText=`${transitionName} IN ${String(th).padStart(2,"0")}:${String(tm).padStart(2,"0")}`;
 const affected=coldPopulation?.affected||0,total=coldPopulation?.total||0,pct=total?Math.round(affected/total*100):0;
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle="rgba(3,12,20,.92)";ctx.strokeStyle="rgba(117,157,169,.62)";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,0,53,0,Math.PI*2);ctx.fill();ctx.stroke();
 // Thermal ring: red is warm, blue is cold. The bright pip is ambient temperature.
 ctx.beginPath();ctx.arc(0,0,r+9,0,Math.PI*2);ctx.strokeStyle="rgba(45,69,83,.95)";ctx.lineWidth=5;ctx.stroke();for(let i=0;i<60;i++){const t=i/59,red=Math.round(255+(52-255)*t),green=Math.round(64+(125-64)*t),blue=Math.round(56+(255-56)*t),a=-Math.PI/2+t*Math.PI*1.5;ctx.beginPath();ctx.arc(0,0,r+9,a,a+Math.PI*1.5/60+.012);ctx.strokeStyle=`rgb(${red},${green},${blue})`;ctx.lineWidth=5;ctx.stroke()}const markerAngle=-Math.PI/2+(1-temp)*Math.PI*1.5,mx=Math.cos(markerAngle)*(r+9),my=Math.sin(markerAngle)*(r+9);ctx.fillStyle="#f4fbff";ctx.strokeStyle="#07131c";ctx.lineWidth=2;ctx.shadowColor=tempColor;ctx.shadowBlur=7;ctx.beginPath();ctx.arc(mx,my,4.1,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
 // Phase sectors, clockwise from midnight: night, dawn, daylight, dusk.
 ctx.save();ctx.beginPath();ctx.arc(0,0,r-1,0,Math.PI*2);ctx.clip();
 const sector=(start,end,color)=>{ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r-1,-Math.PI/2+start*Math.PI*2,-Math.PI/2+end*Math.PI*2);ctx.closePath();ctx.fillStyle=color;ctx.fill()};
 sector(0,.208,"#30265d");sector(.208,.292,"#b9a0a0");sector(.292,.708,"#83c9e9");sector(.708,.792,"#956b83");sector(.792,1,"#30265d");ctx.restore();
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle="rgba(204,231,239,.78)";ctx.lineWidth=1.5;ctx.stroke();
 for(let i=0;i<24;i++){const a=-Math.PI/2+i*Math.PI/12,major=i%6===0,inner=major?r-7:r-3;ctx.beginPath();ctx.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);ctx.lineTo(Math.cos(a)*(r-1),Math.sin(a)*(r-1));ctx.strokeStyle=major?"#f0f7f5":"rgba(153,185,190,.58)";ctx.lineWidth=major?2:1;ctx.stroke()}
 ctx.font="bold 8px ui-monospace,monospace";ctx.textAlign="center";ctx.textBaseline="middle";for(const [label,a] of [["00",-Math.PI/2],["06",0],["12",Math.PI/2],["18",Math.PI]]){ctx.fillStyle="#f1f8f7";ctx.fillText(label,Math.cos(a)*(r+1),Math.sin(a)*(r+1))}
 // High-contrast time hand with a clear endpoint.
 const px=Math.cos(angle)*(r+7),py=Math.sin(angle)*(r+7);ctx.shadowColor="#fff2b2";ctx.shadowBlur=13;ctx.strokeStyle="#fff1b0";ctx.lineWidth=3.4;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(px,py);ctx.stroke();ctx.fillStyle="#fff8d9";ctx.beginPath();ctx.arc(px,py,4.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#fff4c6";ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();
 const gx=-31,gy=65,gw=62,gh=4,grad=ctx.createLinearGradient(gx,0,gx+gw,0);grad.addColorStop(0,"#ff4038");grad.addColorStop(.35,"#ffb34d");grad.addColorStop(.68,"#a8c4c8");grad.addColorStop(1,"#347dff");ctx.fillStyle=grad;ctx.fillRect(gx,gy,gw,gh);const tx=gx+(1-temp)*gw;ctx.fillStyle="#f4fbff";ctx.strokeStyle="#07131c";ctx.lineWidth=2;ctx.beginPath();ctx.arc(tx,gy+gh/2,3.6,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.textAlign="center";ctx.font="bold 9px ui-monospace,monospace";ctx.fillStyle="#f0f7f5";ctx.fillText(`${hh}:${mm}`,0,80);ctx.font="7px ui-monospace,monospace";ctx.fillStyle="#a9c1ca";ctx.fillText(`AMBIENT ${temp.toFixed(2)}`,0,91);ctx.fillStyle="#d8c6a0";ctx.fillText(transitionText,0,102);ctx.fillStyle=pct?"#83baff":"#a9c1ca";ctx.font="bold 8px ui-monospace,monospace";ctx.fillText(`COLD STRESS ${pct}%`,0,114);ctx.fillStyle="#829da8";ctx.font="7px ui-monospace,monospace";ctx.fillText(`${affected}/${total} ORGANISMS · DAY ${climate.day}`,0,124);ctx.restore();
}
function draw(){
 if(selected!==null&&followSelected){const focus=world.agents.find(a=>a.id===selected&&!a.dead);if(focus){const open=panel.classList.contains("open")&&!panelFullscreen,covered=open?Math.min(290,innerWidth-24):0,zoom=Math.max(.0625,camera.zoom);camera.x+=(focus.x+covered/(2*zoom)-camera.x)*.12;camera.y+=(focus.y-camera.y)*.12;clampCamera()}}
 ctx.fillStyle="#06121b";ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2-camera.x*camera.zoom,h/2-camera.y*camera.zoom);ctx.scale(camera.zoom,camera.zoom);const viewLeft=camera.x-w/(2*camera.zoom)-80,viewRight=camera.x+w/(2*camera.zoom)+80,viewTop=camera.y-h/(2*camera.zoom)-80,viewBottom=camera.y+h/(2*camera.zoom)+80;
 if(showHabitat){if(!habitatOverlayCanvas){habitatOverlayCanvas=document.createElement("canvas");habitatOverlayCanvas.width=habitat.cols;habitatOverlayCanvas.height=habitat.rows;habitatOverlayTick=-Infinity}if(world.tick-habitatOverlayTick>=8){const overlay=habitatOverlayCanvas.getContext("2d"),image=overlay.createImageData(habitat.cols,habitat.rows);for(let i=0;i<habitat.fields.length;i++){const moisture=Math.max(0,Math.min(1,habitat.fields[i].moisture||0)),p=i*4;image.data[p]=53;image.data[p+1]=164;image.data[p+2]=151;image.data[p+3]=Math.round(moisture*74)}overlay.putImageData(image,0,0);habitatOverlayTick=world.tick}ctx.save();ctx.globalAlpha=.82;ctx.imageSmoothingEnabled=true;ctx.drawImage(habitatOverlayCanvas,0,0,worldW,worldH);ctx.restore()}
 // Deep ocean, shallow shelves and multi-band coastlines make the water legible at every zoom.
 const ocean=ctx.createLinearGradient(0,0,worldW,worldH);ocean.addColorStop(0,"#061d30");ocean.addColorStop(.48,"#0b3448");ocean.addColorStop(1,"#092638");ctx.fillStyle=ocean;ctx.fillRect(0,0,worldW,worldH);
 ctx.beginPath();const scenarioShapes=activeScenario&&habitat.scenarioLandmasses?.length?habitat.scenarioLandmasses:null,coast=habitat.coastline||[];if(scenarioShapes){for(const pts of scenarioShapes){pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath()}}else if(coast.length){coast.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}if(scenarioShapes||coast.length){ctx.fillStyle="#26372d";ctx.fill();ctx.save();ctx.clip();
  if(!terrainCanvas){terrainCanvas=document.createElement("canvas");terrainCanvas.width=habitat.cols;terrainCanvas.height=habitat.rows;const terrain=terrainCanvas.getContext("2d"),image=terrain.createImageData(habitat.cols,habitat.rows),pal={temperate:[94,30],tropical:[112,48],"tropical-seasonal":[86,40],desert:[37,48],"dry-scrub":[54,34],alpine:[204,24],montane:[148,22],wetland:[164,40],floodplain:[126,32]};for(let i=0;i<habitat.fields.length;i++){const f=habitat.fields[i],gx=i%habitat.cols,gy=Math.floor(i/habitat.cols),p=i*4;if(activeScenario&&f.water){image.data[p]=12;image.data[p+1]=62;image.data[p+2]=88;image.data[p+3]=255;continue}const lat=f.latitude,ice=Math.max(0,(lat-.72)/.28),noise=Math.sin((gx+habitat.seed)*12.9898+(gy+1)*78.233)*43758.5453,rough=((noise-Math.floor(noise))-.5)*5,light=Math.max(18,Math.min(62,25+f.elevation*17+f.baseMoisture*13+rough)),biome=f.biome||habitat.preset,tone=pal[biome]||pal.temperate,hue=ice>.08?195:tone[0]+f.baseMoisture*12+rough*.7,saturation=ice>.08?32:Math.max(12,tone[1]+rough*.8),brightness=ice>.08?light+ice*24:light+(biome==="desert"?7:0);const rgb=(()=>{const h=((hue%360)+360)%360/360,s=saturation/100,l=brightness/100,q=l<.5?l*(1+s):l+s-l*s,k=2*l-q,channel=t=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return k+(q-k)*6*t;if(t<1/2)return q;if(t<2/3)return k+(q-k)*(2/3-t)*6;return k};return[Math.round(channel(h+1/3)*255),Math.round(channel(h)*255),Math.round(channel(h-1/3)*255)]})();image.data[p]=rgb[0];image.data[p+1]=rgb[1];image.data[p+2]=rgb[2];image.data[p+3]=255}terrain.putImageData(image,0,0)}ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(terrainCanvas,0,0,worldW,worldH);ctx.restore();
  ctx.restore();
  ctx.save();ctx.lineJoin="round";ctx.shadowColor="#38a9c4";ctx.shadowBlur=17/camera.zoom;ctx.strokeStyle="rgba(26,102,132,.3)";ctx.lineWidth=30/camera.zoom;ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle="rgba(43,137,157,.34)";ctx.lineWidth=17/camera.zoom;ctx.stroke();ctx.strokeStyle="rgba(83,173,166,.42)";ctx.lineWidth=8/camera.zoom;ctx.stroke();ctx.strokeStyle="rgba(173,207,170,.48)";ctx.lineWidth=2/camera.zoom;ctx.stroke();ctx.restore();
 }
 // Subtle deterministic surface ripples; no per-frame random work.
 ctx.save();ctx.strokeStyle="rgba(111,198,213,.055)";ctx.lineWidth=1/camera.zoom;for(let row=0;row<12;row++){const y=(row+.5)*worldH/12;ctx.beginPath();for(let x=0;x<=worldW;x+=32){const yy=y+Math.sin(x*.012+row*1.7)*2.4;ctx.lineTo(x,yy)}ctx.stroke()}ctx.restore();
 ctx.strokeStyle="rgba(0,245,196,.42)";ctx.lineWidth=1/camera.zoom;ctx.strokeRect(0,0,worldW,worldH);
 const waterPath=(points,width,colour)=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=colour;ctx.lineWidth=width/camera.zoom;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke()};
 waterPath(habitat.river,11,"rgba(24,93,124,.48)");waterPath(habitat.river,5,"rgba(54,161,188,.58)");waterPath(habitat.river,1.5,"rgba(159,225,221,.55)");
 for(const path of habitat.tributaries||[]){waterPath(path,5,"rgba(23,91,121,.38)");waterPath(path,2,"rgba(76,173,188,.42)")}
 for(const lake of habitat.lakes||[]){const lakeFill=ctx.createRadialGradient(lake.x-lake.rx*.25,lake.y-lake.ry*.3,1,lake.x,lake.y,Math.max(lake.rx,lake.ry));lakeFill.addColorStop(0,"rgba(93,183,194,.58)");lakeFill.addColorStop(1,"rgba(18,75,102,.78)");ctx.fillStyle=lakeFill;ctx.beginPath();if(lake.outline?.length){lake.outline.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}else ctx.ellipse(lake.x,lake.y,lake.rx,lake.ry,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="rgba(158,220,214,.48)";ctx.lineWidth=1/camera.zoom;ctx.stroke()}
  for(const cloud of habitat.clouds||[]){if(cloud.x<viewLeft-180||cloud.x>viewRight+180||cloud.y<viewTop-90||cloud.y>viewBottom+90)continue;const radius=38*cloud.scale;ctx.save();ctx.globalAlpha=.12+cloud.moisture*.18;ctx.fillStyle=cloud.moisture>.78?"#d7e8ef":"#819eaa";ctx.beginPath();ctx.ellipse(cloud.x,cloud.y,radius*1.9,radius*.62,0,0,Math.PI*2);ctx.ellipse(cloud.x-radius*.55,cloud.y-radius*.16,radius*.82,radius*.7,0,0,Math.PI*2);ctx.ellipse(cloud.x+radius*.42,cloud.y-radius*.22,radius*.94,radius*.78,0,0,Math.PI*2);ctx.fill();
    if(cloud.moisture>.72){ctx.strokeStyle="rgba(145,205,230,.34)";ctx.lineWidth=1/camera.zoom;for(let k=0;k<7;k++){const rx=cloud.x+(k-3)*radius*.36,ry=cloud.y+radius*.24;ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx-5,ry+12+((habitat.clock+cloud.id*17+k*9)%12));ctx.stroke()}}ctx.restore()}
 
 if(showPlants)for(const p of habitat.plants){
  if(p.x<viewLeft||p.x>viewRight||p.y<viewTop||p.y>viewBottom)continue;
  const state=plantPhenology(p,habitat.dayLength),hue=state.hue,flowering=state.tubeProgress>0;
  const nodeById=new Map(p.nodes.map(n=>[n.id,n]));let tubeCount=0;
  if(state.glow>.015){const radius=Math.max(24,...p.nodes.map(n=>Math.hypot(n.x,n.y)*1.8+10)),glow=ctx.createRadialGradient(p.x,p.y,1,p.x,p.y,radius);glow.addColorStop(0,"rgba(255,214,135,"+(state.glow*.34)+")");glow.addColorStop(.35,"rgba(255,164,104,"+(state.glow*.15)+")");glow.addColorStop(1,"rgba(255,132,82,0)");ctx.save();ctx.globalCompositeOperation="screen";ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill();ctx.restore()}
  for(const n of p.nodes){
   if(n.parent==null){const seedSize=Math.max(1.2,p.traits.leafSize*4.2*Math.min(1,.25+(p.age||0)/100));ctx.fillStyle="hsla("+hue+" 62% 58% / .72)";ctx.strokeStyle="hsla("+hue+" 68% 74% / .82)";ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(p.x-seedSize*.45,p.y,seedSize,seedSize*.48,-.55,0,Math.PI*2);ctx.ellipse(p.x+seedSize*.45,p.y,seedSize,seedSize*.48,.55,0,Math.PI*2);ctx.fill();ctx.stroke();continue}const parent=nodeById.get(n.parent);if(!parent)continue;
   const growth=Math.max(.025,Math.min(1,(n.age||0)/90)),x0=p.x+parent.x*1.8,y0=p.y+parent.y*1.8,x=p.x+(parent.x+(n.x-parent.x)*growth)*1.8,y=p.y+(parent.y+(n.y-parent.y)*growth)*1.8;
   const leaf=Math.max(.8,p.traits.leafSize*6.2*growth),colour="hsla("+hue+" 66% "+(flowering?64:55)+"% / "+(.42+.28*growth)+")";
   ctx.strokeStyle="hsla("+hue+" 58% 57% / .9)";ctx.fillStyle=colour;ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x,y);ctx.stroke();
   ctx.beginPath();ctx.ellipse(x,y,leaf*1.15,leaf*.72,n.angle,0,Math.PI*2);ctx.fill();
   if(flowering&&n.order>=1&&tubeCount<12&&n.id%2===0){tubeCount++;
    const tube=state.tubeProgress,tipY=y-leaf*(.8+1.8*tube),spiralRadius=(.45+1.8*tube),turns=1+2*tube;
    ctx.save();ctx.translate(x,tipY);ctx.rotate(n.angle-.4);ctx.strokeStyle="hsla("+(hue+18)+" 92% 76% / "+(.45+.55*tube)+")";ctx.lineWidth=.7+1.1*tube;
    ctx.beginPath();ctx.moveTo(0,leaf*.8);ctx.quadraticCurveTo(-leaf*.3,leaf*.15,0,-leaf*.25*tube);
    for(let k=0;k<=16;k++){const t=k/16,a=t*turns*Math.PI*2,r=spiralRadius*t;ctx.lineTo(Math.cos(a)*r, -leaf*.25*tube+Math.sin(a)*r)}ctx.stroke();
    if(state.glow>.015){ctx.shadowColor="#ffd58d";ctx.shadowBlur=5+state.glow*13;ctx.fillStyle="#fff0c2";ctx.beginPath();ctx.arc(0,-leaf*.25*tube,1.2+2*tube,0,Math.PI*2);ctx.fill()}
    ctx.restore();
   }
  }
 }
 for(const s of habitat.spores){if(s.x<viewLeft||s.x>viewRight||s.y<viewTop||s.y>viewBottom)continue;ctx.fillStyle="rgba(198,238,185,.6)";ctx.beginPath();ctx.arc(s.x,s.y,1.3,0,Math.PI*2);ctx.fill()}
 const skyClimate=sampleEnvironment(habitat,worldW*.5,worldH*.5);ctx.fillStyle="rgba(5,10,25,"+(1-skyClimate.daylight)*.52+")";ctx.fillRect(0,0,worldW,worldH);ctx.fillStyle="rgba(255,218,145,"+(skyClimate.daylight*.055)+")";ctx.fillRect(0,0,worldW,worldH);
 for(const chunk of world.meatChunks||[]){ctx.save();ctx.globalAlpha=Math.max(.25,1-(chunk.age||0)/1100);ctx.fillStyle="#a85a50";ctx.strokeStyle="rgba(235,165,135,.48)";ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(chunk.x,chunk.y,chunk.radius*1.25,chunk.radius*.78,(chunk.age||0)*.015,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()}
 const agentById=new Map(world.agents.map(a=>[a.id,a])),plantDrawById=new Map(habitat.plants.map((p,i)=>[-(p.id||i+1),p]));for(const a of world.agents){if(showVision&&!a.dead&&a.senses?.length){const rays=a.senses,visible=rays.filter(ray=>ray.confidence>0);if(visible.length){ctx.save();ctx.globalAlpha=.10;ctx.fillStyle="#7de7ff";ctx.beginPath();const first=rays[0],lastRay=rays[rays.length-1],coneRange=first.maxRange||settings.perception;ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+Math.cos(first.rayAngle??0)*coneRange,a.y+Math.sin(first.rayAngle??0)*coneRange);ctx.lineTo(a.x+Math.cos(lastRay.rayAngle??0)*coneRange,a.y+Math.sin(lastRay.rayAngle??0)*coneRange);ctx.closePath();ctx.fill();ctx.globalAlpha=.78;for(const ray of rays){ctx.strokeStyle=ray.visible?(ray.kind==="plant"?"#8bff9c":ray.kind==="water"?"#65cfff":"#ffb36b"):"rgba(116,211,235,.42)";ctx.lineWidth=ray.visible?1.25:.65;ctx.beginPath();ctx.moveTo(ray.startX??a.x,ray.startY??a.y);ctx.lineTo(ray.endX??a.x,ray.endY??a.y);ctx.stroke() }ctx.restore()}}if(a.x<viewLeft||a.x>viewRight||a.y<viewTop||a.y>viewBottom)continue;if(a.activity==="feeding"&&!a.dead){const target=plantDrawById.get(a.activityTarget),node=target?.nodes.find(n=>n.id===a.activityNodeTarget),point=target&&node?{x:target.x+node.x*1.8,y:target.y+node.y*1.8}:target,radius=Math.max(7,(a.radius||3)+5),approaching=!!point&&Math.hypot(point.x-a.x,point.y-a.y)<150;if(target&&point){const progress=Math.max(0,Math.min(1,a.feedProgress||0)),pulse=(a.feedPulse||0)*(Math.sin(performance.now()*.012)+1)*.5;ctx.save();ctx.lineWidth=1.7;ctx.strokeStyle="rgba(0,0,0,.9)";ctx.beginPath();ctx.arc(a.x,a.y,radius,0,Math.PI*2);ctx.stroke();if(progress>0){ctx.strokeStyle="rgba(18,92,43,"+(.35+progress*.55)+")";ctx.lineCap="round";ctx.beginPath();ctx.arc(a.x,a.y,radius,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.stroke()}if(pulse>.02){ctx.shadowColor="rgba(75,255,110,"+(.25+pulse*.65)+")";ctx.shadowBlur=3+pulse*9;ctx.strokeStyle="rgba(95,255,125,"+(.2+pulse*.8)+")";ctx.lineWidth=1.8+pulse*1.2;ctx.beginPath();ctx.arc(a.x,a.y,radius,0,Math.PI*2);ctx.stroke()}ctx.restore();const dx=a.x-point.x,dy=a.y-point.y,d=Math.hypot(dx,dy)||1,edge=radius+1,plantEdge=Math.max(2,target.traits.leafSize*2),available=Math.max(0,d-edge-plantEdge),start=d-edge,end=plantEdge;if(approaching&&available>1){ctx.strokeStyle="rgba(28,105,49,"+(Math.max(.22,1-d/150)*.8)+")";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(a.x-dx/d*start,a.y-dy/d*start);ctx.lineTo(a.x-dx/d*end,a.y-dy/d*end);ctx.stroke()}}}const flash=a.impactFlash,flashAge=flash?world.tick-flash.tick:99;if(flash&&flashAge>=0&&flashAge<6){ctx.save();ctx.globalAlpha=(1-flashAge/6)*.72;ctx.translate(flash.x,flash.y);const strength=Math.min(1.8,flash.impulse||.1),radius=1.8+strength*.9+flashAge*.45;ctx.strokeStyle="#e8f8ff";ctx.lineWidth=.65+strength*.2;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();for(let spark=0;spark<4;spark++){const theta=spark*Math.PI*2/5+flashAge*.13;ctx.beginPath();ctx.moveTo(Math.cos(theta)*radius*.45,Math.sin(theta)*radius*.45);ctx.lineTo(Math.cos(theta)*(radius+1.5+strength),Math.sin(theta)*(radius+1.5+strength));ctx.stroke()}ctx.restore()}const angle=Math.atan2(a.vy,a.vx),p=a.phenotype||phenotype(a.traits),scale=a.massScale||1,r=Math.max(1.5,p.radius*scale),dead=!!a.dead,hue=((a.traits.hue||195)+(a.traits.speed||1)*17)%360,body=dead?"#69777b":"hsl("+hue+" 55% 48%)",trail=a.segmentTrail||[],count=Math.max(3,Math.min(128,a.fusionRenderSegments??a.segments??1)),spriteIndex=Math.min(36,(a.spriteSeed??18)+Math.floor((count-1)/2));ctx.save();ctx.globalAlpha=dead?.42:1;ctx.fillStyle=body;ctx.strokeStyle=dead?"#9aa5a7":"rgba(230,255,250,.62)";ctx.lineWidth=.7;for(let n=count-1;n>=1;n--){const pt=a.bodySegments?.[n]||sampleCentipedeTrail(trail,n*r*.56),prev=a.bodySegments?.[n-1]||sampleCentipedeTrail(trail,(n-1)*r*.56),segAngle=pt.angle!=null?pt.angle+Math.PI:Math.atan2(pt.y-prev.y,pt.x-prev.x);ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(segAngle);const taper=.96-.24*(n/Math.max(1,count-1)),segmentRadius=r*.29*taper,width=segmentRadius*(.78+n/count*.12);const evolvedSprite=getCentipedeSprite(centipedeSpriteIndex(a.morphology,a.segmentAges?.[n]??Math.max(0,a.age-n*420)));if(evolvedSprite?.complete&&evolvedSprite.naturalWidth)ctx.drawImage(evolvedSprite,-segmentRadius*1.2,-segmentRadius*1.2,segmentRadius*2.4,segmentRadius*2.4);else if(segmentAtlasReady)ctx.drawImage(segmentAtlas,(spriteIndex%7)*128,Math.floor(spriteIndex/7)*128,128,128,-segmentRadius*1.2,-segmentRadius*1.2,segmentRadius*2.4,segmentRadius*2.4);else{ctx.beginPath();ctx.ellipse(0,0,segmentRadius*1.08,width,0,0,Math.PI*2);ctx.fill();ctx.stroke()}ctx.restore();ctx.strokeStyle=dead?"#9aa5a7":"rgba(230,255,250,.62)"}ctx.save();ctx.translate(a.x,a.y);ctx.rotate(angle);ctx.fillStyle=body;const headR=r*.5,evolvedHead=getCentipedeSprite(centipedeSpriteIndex(a.morphology,a.segmentAges?.[0]??a.age));if(evolvedHead?.complete&&evolvedHead.naturalWidth)ctx.drawImage(evolvedHead,-headR*1.5,-headR*1.5,headR*3,headR*3);else if(segmentAtlasReady)ctx.drawImage(segmentAtlas,(spriteIndex%7)*128,Math.floor(spriteIndex/7)*128,128,128,-headR*1.5,-headR*1.5,headR*3,headR*3);else{ctx.beginPath();ctx.ellipse(0,0,headR*1.45,headR*.9,0,0,Math.PI*2);ctx.fill();ctx.stroke()}if(!dead){ctx.fillStyle="#eafff7";ctx.beginPath();ctx.arc(headR*.72,-headR*.38,Math.max(.55,headR*.19),0,Math.PI*2);ctx.arc(headR*.72,headR*.38,Math.max(.55,headR*.19),0,Math.PI*2);ctx.fill();ctx.fillStyle="#06121b";ctx.beginPath();ctx.arc(headR*.78,-headR*.38,Math.max(.25,headR*.08),0,Math.PI*2);ctx.arc(headR*.78,headR*.38,Math.max(.25,headR*.08),0,Math.PI*2);ctx.fill();ctx.strokeStyle=body;ctx.lineWidth=.55;for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(headR*.9,side*headR*.45);ctx.lineTo(headR*1.55,side*headR*.95);ctx.stroke()}}if(a.injury>.05&&!dead){ctx.strokeStyle="#ff6b67";ctx.beginPath();ctx.arc(0,0,r+2,0,Math.PI*2*(1-a.health));ctx.stroke()}if(showVectors){ctx.strokeStyle="rgba(210,240,240,.35)";ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(a.vx*9,a.vy*9);ctx.stroke()}if(selected===a.id){ctx.strokeStyle="#fff";ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r+4,0,Math.PI*2);ctx.stroke()}ctx.restore();ctx.restore()}
 for(const hit of world.combatEvents||[]){const age=Math.max(0,world.tick-hit.tick);if(age>8)continue;const fade=1-age/8,pulse=1+age*.22,r=hit.radius||5;ctx.save();ctx.globalAlpha=fade*.9;ctx.translate(hit.x,hit.y);ctx.rotate(hit.angle||0);ctx.strokeStyle=hit.severed?"#ff3948":"#fff0ad";ctx.fillStyle=hit.severed?"rgba(255,42,54,.34)":"rgba(255,221,126,.28)";ctx.shadowColor=hit.severed?"#ff2438":"#fff0a0";ctx.shadowBlur=age<2?9:3;ctx.lineWidth=Math.max(.8,2.4-age*.2);ctx.beginPath();ctx.arc(0,0,r*(.35+age*.16),0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=hit.severed?"#ff5961":"#fff7d2";ctx.beginPath();ctx.arc(0,0,Math.max(1.2,r*.24*(1-age*.07)),0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=hit.severed?"#ff8990":"#fff8d8";ctx.lineWidth=Math.max(.7,1.8-age*.16);for(let ray=0;ray<7;ray++){const a=ray*Math.PI*2/7+(ray%2?1:-1)*age*.13,len=r*(1.05+Math.max(0,3-age)*.17);ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.22,Math.sin(a)*r*.22);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len);ctx.stroke()}ctx.strokeStyle=hit.severed?"#ff1e37":"#fff4c2";ctx.lineWidth=Math.max(1,2.8-age*.22);ctx.beginPath();ctx.moveTo(-r*.72,-r*.12);ctx.lineTo(r*(.9+age*.08),r*.12);ctx.stroke();if(hit.severed){ctx.strokeStyle="#ff5961";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-r,-r*.7);ctx.lineTo(r,r*.7);ctx.moveTo(-r,r*.7);ctx.lineTo(r,-r*.7);ctx.stroke()}ctx.restore()}
 for(const a of world.agents)if(a.attachedPrey!=null){const prey=agentById.get(a.attachedPrey);if(prey){ctx.strokeStyle="rgba(239,185,116,.55)";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(prey.x,prey.y);ctx.stroke()}}
 drawParallelFusionLinks(ctx,world);
 ctx.restore();const skyPhase=(habitat.clock%habitat.dayLength)/habitat.dayLength,climate=sampleEnvironment(habitat,worldW*.5,worldH*.5),living=world.agents.filter(a=>!a.dead),coldPopulation={total:living.length,affected:living.filter(a=>(a.coldStress||0)>.08).length};drawClock(skyPhase,climate,coldPopulation);const s=summarize(world,habitat),combat=combatSummary(world.agents);const hungry=world.agents.filter(a=>!a.dead&&a.energy<.35).length;stats.textContent=activeScenario?world.agents.filter(a=>!a.dead).length+" alive · "+(world.fusions?.length||0)+" fusions · "+(world.fusionEvents?.length||0)+" events · "+Math.round(fps)+" FPS":combat.living+" alive · "+(world.fusions?.length||0)+" fused · "+s.plants+" plants · "+speciesState.species.length+" species · "+combat.injured+" injured · "+(world.combat?.kills||0)+" kills · day "+climate.day;const telemetry=$("#scenario-live");if(telemetry&&activeScenario){const active=(world.fusions||[]).filter(f=>f.state==="active").length,events=world.fusionEvents||[];telemetry.textContent="Tick "+Math.floor(world.tick)+" · "+active+" active · "+events.length+" events";}$("#zoom-display").textContent="ZOOM "+Math.round(camera.zoom*100)+"%";
}
function slider(id,label,min,max,step,value,key=id){const bounds=settings.bounds?.[key]||{min,max},lo=bounds.min,hi=bounds.max,effectiveStep=(key==="population"&&(activeScenario||!Number.isInteger((value-lo)/step)))?1:step;return'<div class="control parameter-control"><div class="parameter-slider-head"><label for="'+id+'">'+label+'</label><output id="'+id+'v">'+value+'</output></div><div class="slider-line"><button type="button" class="bound-edit" data-bound="'+key+'" data-side="min" aria-label="Long press to edit minimum">MIN '+lo+'</button><input id="'+id+'" data-setting="'+key+'" type="range" min="'+lo+'" max="'+hi+'" step="'+effectiveStep+'" value="'+value+'"><button type="button" class="bound-edit" data-bound="'+key+'" data-side="max" aria-label="Long press to edit maximum">MAX '+hi+'</button></div></div>'}
function parameterSlider(item){return slider('param-'+item.key,item.label,item.min,item.max,item.step,settings[item.key],item.key)}
function editParameterBound(button){const key=button.dataset.bound,side=button.dataset.side,item=PARAMETER_GROUPS.flatMap(g=>g.items).find(p=>p.key===key);if(!item)return;const bounds=settings.bounds[key],raw=prompt(`${item.label} ${side==='min'?'minimum':'maximum'}`,String(bounds[side]));if(raw===null)return;const value=Number(raw);if(!Number.isFinite(value)||!(side==='min'?value<bounds.max:value>bounds.min)){setSettingsStatus('Enter a finite value that keeps the minimum below the maximum.',true);return}settingsStatus={text:"",error:false};bounds[side]=value;settings[key]=Math.max(bounds.min,Math.min(bounds.max,settings[key]));if(key==='nightCooling'&&habitat)habitat.nightCooling=settings.nightCooling;if(key==='plantDensity'&&habitat)resizePlantsToDensity(settings.plantDensity);if(key==='population'&&activeScenario)resizeScenarioPopulation(settings.population);if(key==='speed'&&activeScenario)activeScenario.simulation.timeScale=settings.speed;if(activeScenario)syncActiveScenarioSettings(key);else persistSettings();drawPanel()}
function drawHistoryCharts(){for(const [id,key,color] of [["historyPopulation","population","#76e3c5"],["historyCombat","injured","#e99a73"],["historyBiomass","biomass","#b4d78c"],["historyPredation","predation","#e7a16f"],["historyPlantGrowth","meanPlantGrowth","#9fcb83"],["historyAttack","meanAttack","#e8c26f"]]){const cv=$("#"+id);if(!cv)continue;const g=cv.getContext("2d"),data=historySeries(history,key);g.clearRect(0,0,cv.width,cv.height);g.strokeStyle=color;g.lineWidth=1.8;g.beginPath();data.forEach((p,i)=>{const x=i/Math.max(1,data.length-1)*cv.width,y=cv.height-8-p.value/Math.max(1,...data.map(v=>v.value))*(cv.height-18);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();g.fillStyle="#9ab5bd";g.font="9px system-ui";g.fillText(key.toUpperCase()+" · "+averageHistory(history,key,12).mean.toFixed(1)+" AVG",5,10)}} 
function parameterPanelHTML(){
 const groups=PARAMETER_GROUPS.map(group=>`<h3>${group.name}</h3>`+group.items.map(parameterSlider).join('')).join('');
 const scopeNote=activeScenario
  ?`<p class="muted">Reconfiguring active scenario live: <b>${esc(activeScenario.name)}</b> (${Math.round(worldW)} × ${Math.round(worldH)}). Changes update the running scenario without altering your normal-world defaults.</p>`
  :`<p class="muted">Drag a slider to adjust parameters. Long-press MIN/MAX or open the Bounds sub-tab to customize slider limits.</p>`;
 const statusHTML=settingsStatus.text?`<p id="settings-status" class="muted" style="color:${settingsStatus.error?"#ff8e8e":"#8bf0ce"}">${esc(settingsStatus.text)}</p>`:`<p id="settings-status" class="muted" hidden></p>`;
 return `${scopeNote}${statusHTML}${groups}<p class="muted">${activeScenario?"Population and rate changes reconfigure the running scenario live.":"Starting population applies when the field is reseeded. Other values update the running simulation."}</p><button type="button" id="resetParameters">Reset all custom parameters</button>`;
}
function boundsPanelHTML(){
 const statusHTML=settingsStatus.text?`<p id="settings-status" class="muted" style="color:${settingsStatus.error?"#ff8e8e":"#8bf0ce"}">${esc(settingsStatus.text)}</p>`:`<p id="settings-status" class="muted" hidden></p>`;
 const rows=PARAMETER_GROUPS.map(group=>`<h3>${group.name}</h3>`+group.items.map(item=>{
  const bounds=settings.bounds?.[item.key]||{min:item.min,max:item.max};
  return `<div class="parameter-row"><div class="parameter-head"><span>${item.label}</span><span class="parameter-value">${settings[item.key]}</span></div><div class="editor-grid"><label class="editor-field">Min<input type="number" step="any" data-bound-min="${item.key}" value="${bounds.min}"></label><label class="editor-field">Max<input type="number" step="any" data-bound-max="${item.key}" value="${bounds.max}"></label></div></div>`;
 }).join("")).join("");
 return `<p class="muted">Customize minimum and maximum slider bounds for any parameter without losing current values.</p>${statusHTML}${rows}<div class="btn-row"><button type="button" id="applyBounds">Apply bounds</button><button type="button" id="resetBounds">Reset default bounds</button></div>`;
}
function restoreRuntimeSave(save){
 const snapshot=save.snapshot;
 if(snapshot.activeScenario)normalSettings??=resolveSettings(settings);else normalSettings=null;
 activeScenario=snapshot.activeScenario?structuredClone(snapshot.activeScenario):null;world=structuredClone(snapshot.world);habitat=structuredClone(snapshot.habitat);history=structuredClone(snapshot.history);
 settings=resolveSettings(snapshot.settings||{});if(!activeScenario)persistSettings();worldW=world.width;worldH=world.height;scenarioAutoStopped=false;speedAccumulator=0;
 showPlants=activeScenario?(!!activeScenario.simulation.enabledSystems?.plants||(habitat.plants?.length||0)>0):true;
 for(const agent of world.agents)if(agent.neural)agent.neural=freezeNetwork(agent.neural);
 waterTargets=habitat.fields.map((field,index)=>field.water?{id:-100000-index,x:((index%habitat.cols)+.5)*worldW/habitat.cols,y:(Math.floor(index/habitat.cols)+.5)*worldH/habitat.rows,vx:0,vy:0,radius:7,kind:"water"}:null).filter(Boolean);
 waterGrid=buildSpatialGrid(waterTargets,96);camera=structuredClone(snapshot.camera||{x:worldW/2,y:worldH/2,zoom:Math.min(w/worldW,h/worldH)});
 evolution=createEvolutionAdapter({selection:{models:[settings.selectionModel||"natural"],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}},random:()=>randomWorld(world),innovationLedger:createInnovationLedger({nextNodeId:41,nextInnovation:180})});evolution.restore?.(snapshot.evolution);
 speciesState=structuredClone(snapshot.speciesState||{species:[],nextSpeciesId:1,extinctions:[]});habitatOverlayCanvas=null;terrainCanvas=null;selected=snapshot.selected??null;running=!!snapshot.running;const pause=$("#pause");if(pause)pause.textContent=running?"Pause":"Resume";clampCamera();drawPanel();
}
function panelHeaderHTML(title){
 return `<div class="panel-head"><h2>${title}</h2><button type="button" id="panel-expand" class="panel-expand-btn" title="${panelFullscreen?"Restore compact drawer":"Expand drawer to fullscreen width"}">${panelFullscreen?"⇄ Compact":"⤢ Fullscreen"}</button></div>`;
}
async function refreshRuntimeSaveLibrary(){
 const target=$("#runtime-save-library");if(!target)return;
 try{runtimeSaveStore??=createRuntimeSaveStore();runtimeSaveLibrary=await runtimeSaveStore.list();
 target.innerHTML=runtimeSaveLibrary.length?runtimeSaveLibrary.map((save,index)=>`<div class="sc-list-row"><span>${esc(save.name)} · t${Math.floor(save.tick)}</span><span class="sc-row-actions"><button type="button" data-load-runtime="${index}">Load</button><button type="button" data-delete-runtime="${index}">Del</button></span></div>`).join(''):'<p class="muted">No runtime saves yet.</p>';
 target.querySelectorAll("[data-load-runtime]").forEach(button=>button.addEventListener("click",()=>restoreRuntimeSave(runtimeSaveLibrary[Number(button.dataset.loadRuntime)])));
 target.querySelectorAll("[data-delete-runtime]").forEach(button=>button.addEventListener("click",async()=>{await runtimeSaveStore.remove(runtimeSaveLibrary[Number(button.dataset.deleteRuntime)].id);refreshRuntimeSaveLibrary()}));
 }catch(error){target.textContent="Runtime save storage unavailable: "+error.message}
}
async function refreshScenarioLibrary(){const target=$("#scenario-library");if(!target)return;try{scenarioStore??=createScenarioStore();scenarioLibrary=await scenarioStore.list();target.innerHTML=scenarioLibrary.length?scenarioLibrary.map((s,i)=>`<div class="sc-list-row"><span>${esc(s.name)}</span><span class="sc-row-actions"><button type="button" data-open-saved="${i}">Load</button><button type="button" data-edit-saved="${i}">Edit</button><button type="button" data-delete-saved="${i}">Del</button></span></div>`).join(''):'<p class="muted">No saved scenarios yet.</p>';target.querySelectorAll("[data-open-saved]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(scenarioLibrary[Number(button.dataset.openSaved)]));tab="SCENARIOS";scenarioSubTab="LIBRARY";drawPanel()}));target.querySelectorAll("[data-edit-saved]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(scenarioLibrary[Number(button.dataset.editSaved)]));tab="SCENARIOS";scenarioSubTab="EDITOR";drawPanel()}));target.querySelectorAll("[data-delete-saved]").forEach(button=>button.addEventListener("click",async()=>{await scenarioStore.remove(scenarioLibrary[Number(button.dataset.deleteSaved)].id);refreshScenarioLibrary()}))}catch(error){target.textContent="Local scenario storage unavailable: "+error.message}}
function drawPanel(){
 document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x.dataset.tab===tab));
 panel.classList.toggle("fullscreen",panelFullscreen);
 const s=summarize(world,habitat),analysis=analyzePopulation(world),lineage=analyzeLineage(world.agents),energy=energySummary(world),kinshipIndex=createKinshipIndex(world.agents),kinship=summarizeKinship(world.agents,kinshipIndex),inbred=world.agents.filter(a=>Number.isFinite(a.inbreedingCoefficient)),meanInbreeding=inbred.length?inbred.reduce((n,a)=>n+a.inbreedingCoefficient,0)/inbred.length:0,mean={};for(const k of["speed","perception","metabolism","fertility","hue","size","mass","attack","damage","defense","attackSpeed","aggression","tracking","sexDrive","flee","visionRange","visionArc","maneuverability","attackCost"])mean[k]=world.agents.length?world.agents.reduce((v,a)=>v+(a.traits[k]||0),0)/world.agents.length:0;
 if(tab==="FIELD"){
  panel.innerHTML=`${panelHeaderHTML("FIELD CONTROLS")}<p class="muted">Live visibility, habitat and world scale. Numeric simulation parameters live in Settings.</p>
  <div class="control"><label for="selectionModel">Reproductive selection</label><select id="selectionModel"><option value="natural" ${settings.selectionModel==="natural"?"selected":""}>Natural</option><option value="environmental" ${settings.selectionModel==="environmental"?"selected":""}>Environmental</option><option value="neutral" ${settings.selectionModel==="neutral"?"selected":""}>Neutral drift</option></select></div>
  <div class="control"><label for="environment">Biome / watershed</label><select id="environment"><option value="temperate">Temperate coast</option><option value="tropical">Tropical estuary</option><option value="arid">Arid coast</option><option value="alpine">Alpine catchment</option><option value="wetland">Wetland delta</option></select></div>
  <div class="control"><label for="worldScale">World size · viewport multiplier</label><select id="worldScale">${[4,6,8,10,12,16].map(v=>`<option value="${v}" ${settings.worldScale===v?"selected":""}>${v}× viewport</option>`).join("")}</select><p class="muted">${activeScenario?"Scales the active scenario dimensions live.":"Reseeds the field at the selected dimensions."}</p></div>
  <div class="toggle-grid"><label><input id="plants" type="checkbox" ${showPlants?"checked":""}> Vegetation</label><label><input id="habitat" type="checkbox" ${showHabitat?"checked":""}> Moisture</label><label><input id="vectors" type="checkbox" ${showVectors?"checked":""}> Vectors</label><label><input id="vision" type="checkbox" ${showVision?"checked":""}> Vision cones</label></div>
  <div class="btn-row compact"><button type="button" id="reseed">Reseed field</button><button type="button" id="center">Reset camera</button></div>
  <p class="muted">Drag to pan · pinch or wheel to zoom · tap an organism to inspect it.</p>`;
 }
 else if(tab==="SETTINGS"){
  const subTabsHTML=`<div class="subtabs"><button type="button" data-settings-tab="PARAMETERS" class="${settingsSubTab==="PARAMETERS"?"active":""}">Parameters</button><button type="button" data-settings-tab="BOUNDS" class="${settingsSubTab==="BOUNDS"?"active":""}">Bounds</button></div>`;
  panel.innerHTML=`${panelHeaderHTML("SIMULATION SETTINGS")}${subTabsHTML}${settingsSubTab==="PARAMETERS"?parameterPanelHTML():boundsPanelHTML()}`;
 }
 else if(tab==="SCENARIOS"){
  scenarioDraft??=structuredClone(activeScenario||ecosystemSuite[0]);
  const draft=scenarioDraft,topologies=Object.keys(FUSION_ARCHITECTURES);
  const subTabsHTML=`<div class="subtabs"><button type="button" data-sc-tab="LIBRARY" class="${scenarioSubTab==="LIBRARY"?"active":""}">Library</button><button type="button" data-sc-tab="EDITOR" class="${scenarioSubTab==="EDITOR"?"active":""}">Editor</button><button type="button" data-sc-tab="JSON" class="${scenarioSubTab==="JSON"?"active":""}">JSON</button></div>`;
  const statusBanner=`<p id="scenario-status" class="muted" ${scenarioStatus.text?"":"hidden"} style="color:${scenarioStatus.error?"#ff8e8e":"#8bf0ce"}">${esc(scenarioStatus.text)}</p>`;
  let bodyHTML="";
  if(scenarioSubTab==="LIBRARY"){
   bodyHTML=`<div class="sc-summary-box">
    <div><b>${activeScenario?esc(activeScenario.name):"Normal world"}</b> <span class="muted">· Draft: ${esc(draft.name)}</span></div>
    <div class="sc-meta-line"><span>${draft.world.width}×${draft.world.height} · ${draft.population.centipedes.length}c / ${(draft.population.plants||[]).length}p</span><span id="scenario-live">${activeScenario?"Waiting telemetry…":"Preset ready"}</span></div>
   </div>
   <div class="btn-row compact"><button type="button" id="sc-new-blank">+ New</button><button type="button" id="sc-capture-world">Capture live</button><button type="button" id="sc-open-editor">Edit</button><button type="button" id="scenario-save">Save</button><button type="button" id="scenario-export">Export</button>${activeScenario?'<button type="button" id="scenario-normal">Exit</button>':""}</div>
   <h3>WORLD &amp; ECOSYSTEM SCENARIOS</h3>
   ${ecosystemSuite.map((sc,i)=>`<div class="sc-list-row"><span title="${esc(sc.description||"")}">${esc(sc.name)}</span><span class="sc-row-actions"><button type="button" data-load-eco="${i}">Load</button><button type="button" data-edit-eco="${i}">Edit</button></span></div>`).join("")}
   <h3>FUSION TEST SUITE</h3>
   ${scenarioSuite.map((sc,i)=>`<div class="sc-list-row"><span>${esc(sc.name)}</span><span class="sc-row-actions"><button type="button" data-load-scenario="${i}">Load</button><button type="button" data-edit-scenario="${i}">Edit</button></span></div>`).join("")}
   <h3>SAVED SCENARIOS</h3><div id="scenario-library"><p class="muted">Loading local library…</p></div>
   <details><summary>Runtime Snapshots &amp; JSON Import</summary>
    <div class="btn-row compact"><button type="button" id="runtime-save">Save runtime</button><button type="button" id="runtime-export">Export runtime</button></div>
    <label class="editor-field">Import JSON file<input id="scenario-import" type="file" accept="application/json,.json"></label>
    <div id="runtime-save-library"><p class="muted">Loading runtime saves…</p></div>
   </details>`;
  }else if(scenarioSubTab==="EDITOR"){
   const agents=draft.population.centipedes||[];
   if(!agents.some(a=>a.id===selectedScenarioAgentId))selectedScenarioAgentId=agents[0]?.id??null;
   const edAgent=agents.find(a=>a.id===selectedScenarioAgentId)||null;
   const terrain=draft.world.terrain||{},tides=draft.world.tides||{},sys=draft.simulation.enabledSystems||{},fOpts=draft.simulation.fusionOptions||{contactTicks:12,minContactTicks:6,contactDistance:20};
   const presetOptions=["uniform","temperate","tropical","arid","alpine","wetland"];
   const sysList=[["fusion","Fusion"],["plants","Plants"],["reproduction","Repro"],["combat","Combat"],["vision","Vision"],["needs","Needs"],["climate","Climate"],["weather","Weather"],["spores","Spores"],["predation","Predation"]];
   bodyHTML=`<div class="btn-row compact"><button type="button" id="scenario-apply-structured">Apply &amp; Run</button><button type="button" id="sc-new-blank">+ New</button><button type="button" id="sc-capture-world">Capture</button><button type="button" id="sc-reset-draft">Reset</button><button type="button" id="scenario-duplicate">Dup</button><button type="button" id="scenario-save">Save</button>${activeScenario?'<button type="button" id="scenario-normal">Exit</button>':""}</div>
   <div class="editor-sections">
   <details open><summary>1. Identity · ${esc(draft.name)}</summary>
    <label class="editor-field">Scenario name<input id="ed-name" value="${esc(draft.name)}" /></label>
    <div class="editor-grid">
     <label class="editor-field">ID<input id="ed-id" value="${esc(draft.id)}" /></label>
     <label class="editor-field">Seed<input id="ed-seed" type="number" step="1" value="${esc(draft.seed)}" /></label>
    </div>
    <label class="editor-field">Description<input id="ed-desc" value="${esc(draft.description||"")}" /></label>
    <label class="editor-field">Tags (comma-separated)<input id="ed-tags" value="${esc((draft.tags||[]).join(", "))}" /></label>
   </details>
   <details><summary>2. World &amp; Tides (${draft.world.width}×${draft.world.height} · ${terrain.preset||terrain.mode||"uniform"})</summary>
    <div class="editor-grid">
     <label class="editor-field">Width<input id="ed-width" type="number" min="32" max="4096" step="16" value="${draft.world.width}" /></label>
     <label class="editor-field">Height<input id="ed-height" type="number" min="32" max="4096" step="16" value="${draft.world.height}" /></label>
     <label class="editor-field">Preset<select id="ed-terrain-preset">${presetOptions.map(p=>`<option value="${p}" ${(terrain.preset||terrain.mode||"uniform")===p?"selected":""}>${p}</option>`).join("")}</select></label>
     <label class="editor-field">Wrap edges<select id="ed-wrap"><option value="0" ${!draft.world.wrap?"selected":""}>Walls</option><option value="1" ${draft.world.wrap?"selected":""}>Toroidal</option></select></label>
     <label class="editor-field">Elevation<input id="ed-elevation" type="number" min="0" max="1" step="0.05" value="${terrain.elevation??0.5}" /></label>
     <label class="editor-field">Moisture<input id="ed-moisture" type="number" min="0" max="1" step="0.05" value="${terrain.moisture??0.5}" /></label>
     <label class="editor-field">Temperature<input id="ed-temp" type="number" min="0" max="1" step="0.05" value="${terrain.temperature??0.5}" /></label>
    </div>
    <div class="toggle-grid"><label><input id="ed-tides-enabled" type="checkbox" ${tides.enabled?"checked":""} /> Enable tides</label></div>
    <div class="editor-grid">
     <label class="editor-field">Tide mean<input id="ed-tide-mean" type="number" min="0" max="1" step="0.05" value="${tides.meanLevel??0}" /></label>
     <label class="editor-field">Amplitude<input id="ed-tide-amp" type="number" min="0" max="1" step="0.05" value="${tides.amplitude??0}" /></label>
     <label class="editor-field">Period<input id="ed-tide-period" type="number" min="100" max="20000" step="100" value="${tides.period??2400}" /></label>
     <label class="editor-field">Phase (rad)<input id="ed-tide-phase" type="number" step="0.1" value="${tides.phase??0}" /></label>
    </div>
   </details>
   <details><summary>3. Simulation &amp; Systems (${draft.simulation.selectionModel||"neutral"} · spd ${draft.simulation.settings?.maxSpeed??3.2} · gr ${draft.simulation.settings?.growthRate??3.2})</summary>
    <div class="editor-grid">
     <label class="editor-field">Time scale<input id="ed-timescale" type="number" min="0.25" max="3" step="0.25" value="${draft.simulation.timeScale??1}" /></label>
     <label class="editor-field">Max speed<input id="ed-maxspeed" type="number" min="0.5" max="10" step="0.2" value="${draft.simulation.settings?.maxSpeed??3.2}" /></label>
     <label class="editor-field">Growth speed<input id="ed-growth-rate" type="number" min="0.25" max="5" step="0.25" value="${draft.simulation.settings?.growthRate??3.2}" /></label>
     <label class="editor-field">Food yield<input id="ed-food-abundance" type="number" min="0.5" max="8" step="0.1" value="${draft.simulation.settings?.foodAbundance??4.2}" /></label>
     <label class="editor-field">Plant density<input id="ed-plant-density" type="number" min="0.25" max="6" step="0.25" value="${draft.simulation.settings?.plantDensity??3.5}" /></label>
     <label class="editor-field">Selection<select id="ed-selection">${["neutral","natural","environmental"].map(m=>`<option value="${m}" ${(draft.simulation.selectionModel||"neutral")===m?"selected":""}>${m}</option>`).join("")}</select></label>
     <label class="editor-field">Stop @ events<input id="ed-stop-events" type="number" min="0" max="500" step="1" value="${Number.isFinite(draft.observation?.stopAfterFusionEvents)?draft.observation.stopAfterFusionEvents:0}" /></label>
    </div>
    <div class="toggle-grid"><label><input id="ed-start-paused" type="checkbox" ${draft.simulation.startPaused?"checked":""} /> Start paused</label>${sysList.map(([k,lbl])=>`<label><input type="checkbox" data-ed-sys="${k}" ${sys[k]?"checked":""} /> ${lbl}</label>`).join("")}</div>
   </details>
   <details open><summary>4. Fusion Topologies (${(draft.simulation.enabledFusionTopologies||[]).length} active · ${fOpts.contactTicks??12}t)</summary>
    <div class="toggle-grid">${topologies.map(t=>`<label><input type="checkbox" data-ed-top="${t}" ${draft.simulation.enabledFusionTopologies?.includes(t)?"checked":""} /> ${t}</label>`).join("")}</div>
    <div class="editor-grid">
     <label class="editor-field">Contact ticks<input id="ed-cticks" type="number" min="1" max="600" step="1" value="${fOpts.contactTicks??12}" /></label>
     <label class="editor-field">Min ticks<input id="ed-min-cticks" type="number" min="1" max="300" step="1" value="${fOpts.minContactTicks??6}" /></label>
     <label class="editor-field">Contact dist<input id="ed-cdist" type="number" min="4" max="80" step="1" value="${fOpts.contactDistance??20}" /></label>
     <label class="editor-field">Max ticks<input id="ed-maxticks" type="number" min="100" max="100000" step="100" value="${draft.simulation.maxTicks??12000}" /></label>
    </div>
   </details>
   <details><summary>5. Population Builder (${agents.length}c / ${(draft.population.plants||[]).length}p)</summary>
    <div class="editor-grid">
     <label class="editor-field">Centipedes<input id="ed-pop-count" type="number" min="0" max="800" step="1" value="${agents.length}" /></label>
     <label class="editor-field">Plants<input id="ed-plant-count" type="number" min="0" max="800" step="1" value="${(draft.population.plants||[]).length}" /></label>
     <label class="editor-field">Arch preset<select id="ed-arch-preset"><option value="enabled">Enabled</option><option value="all">All 5</option>${topologies.map(t=>`<option value="${t}">${t}</option>`).join("")}</select></label>
     <label class="editor-field">Segments<input id="ed-pop-segs" type="number" min="1" max="64" step="1" value="${agents[0]?.segments??6}" /></label>
     <label class="editor-field">Energy<input id="ed-pop-energy" type="number" min="0.2" max="2.8" step="0.1" value="${agents[0]?.energy??1.8}" /></label>
     <label class="editor-field">Affinity<input id="ed-pop-affinity" type="number" min="0" max="2" step="0.1" value="${agents[0]?.traits?.fusionAffinity??1.2}" /></label>
    </div>
    <div class="btn-row compact"><button type="button" id="ed-rebuild-pop">Rebuild clusters &amp; plants</button></div>
   </details>
   <details><summary>6. Inspect / Edit Entities (#${edAgent?.id??"-"})</summary>
    <div class="btn-row compact"><button type="button" id="ed-add-agent">+ Centipede</button><button type="button" id="ed-del-agent" ${edAgent?"":"disabled"}>Del #${edAgent?.id??"-"}</button><button type="button" id="ed-add-plant">+ Plant</button><button type="button" id="ed-clear-plants">Clear plants</button></div>
    ${agents.length?`<label class="editor-field">Centipede<select id="ed-agent-select">${agents.slice(0,200).map(a=>`<option value="${a.id}" ${a.id===selectedScenarioAgentId?"selected":""}>#${a.id} · (${Math.round(a.x)},${Math.round(a.y)}) · arch ${Number(a.traits?.fusionArchitecture??0.15).toFixed(2)}</option>`).join("")}</select></label>`:'<p class="muted">No centipedes in draft.</p>'}
    ${edAgent?`<div class="editor-grid">
     <label class="editor-field">X<input id="ed-ag-x" type="number" step="1" value="${Number(edAgent.x).toFixed(1)}" /></label>
     <label class="editor-field">Y<input id="ed-ag-y" type="number" step="1" value="${Number(edAgent.y).toFixed(1)}" /></label>
     <label class="editor-field">VX<input id="ed-ag-vx" type="number" step="0.1" value="${Number(edAgent.vx??1).toFixed(2)}" /></label>
     <label class="editor-field">VY<input id="ed-ag-vy" type="number" step="0.1" value="${Number(edAgent.vy??0).toFixed(2)}" /></label>
     <label class="editor-field">Segments<input id="ed-ag-segs" type="number" min="1" max="128" step="1" value="${edAgent.segments??6}" /></label>
     <label class="editor-field">Energy<input id="ed-ag-energy" type="number" min="0" max="5" step="0.1" value="${Number(edAgent.energy??1.8).toFixed(2)}" /></label>
     <label class="editor-field">Age<input id="ed-ag-age" type="number" min="0" step="100" value="${Math.round(edAgent.age??1800)}" /></label>
     <label class="editor-field">Arch (0-1)<input id="ed-ag-arch" type="number" min="0" max="1" step="0.01" value="${Number(edAgent.traits?.fusionArchitecture??0.15).toFixed(2)}" /></label>
    </div>
    <label class="editor-field">Topology preset<select id="ed-ag-top"><option value="">Custom (${Number(edAgent.traits?.fusionArchitecture??0.15).toFixed(2)})</option>${topologies.map(t=>`<option value="${FUSION_ARCHITECTURES[t]}">${t} (${FUSION_ARCHITECTURES[t]})</option>`).join("")}</select></label>
    <div class="btn-row compact"><button type="button" id="ed-save-agent">Save centipede #${edAgent.id}</button></div>`:""}
   </details>
   </div>`;
  }else{
   bodyHTML=`<p class="muted">Edit complete Schema v1 JSON directly.</p>
   <div class="btn-row compact"><button type="button" id="scenario-apply-json">Validate &amp; Apply</button><button type="button" id="scenario-export">Download JSON</button></div>
   <textarea id="scenario-json" class="scenario-json" spellcheck="false"></textarea>`;
  }
  panel.innerHTML=`${panelHeaderHTML("SCENARIO LAB")}${subTabsHTML}${statusBanner}${bodyHTML}`;
  panel.querySelectorAll("[data-sc-tab]").forEach(btn=>btn.addEventListener("click",()=>{if(scenarioSubTab==="EDITOR")syncDraftFromEditor();scenarioSubTab=btn.dataset.scTab;drawPanel()}));
  const syncDraftFromEditor=()=>{
   if(scenarioSubTab!=="EDITOR"||!panel.querySelector("#ed-name"))return draft;
   const prevW=Math.max(1,draft.world.width),prevH=Math.max(1,draft.world.height);
   const width=Math.max(32,Math.min(4096,Math.round(Number(panel.querySelector("#ed-width").value)||prevW)));
   const height=Math.max(32,Math.min(4096,Math.round(Number(panel.querySelector("#ed-height").value)||prevH)));
   if(width!==prevW||height!==prevH)resizeScenarioWorld(draft,width,height);
   draft.name=panel.querySelector("#ed-name").value.trim()||"Untitled scenario";
   draft.id=panel.querySelector("#ed-id").value.trim()||draft.id||"custom-scenario";
   const seedVal=Math.trunc(Number(panel.querySelector("#ed-seed").value));if(Number.isFinite(seedVal))draft.seed=seedVal;
   draft.description=panel.querySelector("#ed-desc").value;
   draft.tags=panel.querySelector("#ed-tags").value.split(",").map(t=>t.trim()).filter(Boolean);
   draft.world.wrap=panel.querySelector("#ed-wrap").value==="1";
   const preset=panel.querySelector("#ed-terrain-preset").value;
   draft.world.terrain={...(draft.world.terrain||{}),mode:preset==="uniform"?"uniform":"preset",preset:preset==="uniform"?undefined:preset,elevation:Math.max(0,Math.min(1,Number(panel.querySelector("#ed-elevation").value)||0)),moisture:Math.max(0,Math.min(1,Number(panel.querySelector("#ed-moisture").value)||0)),temperature:Math.max(0,Math.min(1,Number(panel.querySelector("#ed-temp").value)||0))};
   draft.world.tides={enabled:panel.querySelector("#ed-tides-enabled").checked,meanLevel:Number(panel.querySelector("#ed-tide-mean").value)||0,amplitude:Number(panel.querySelector("#ed-tide-amp").value)||0,period:Math.max(1,Number(panel.querySelector("#ed-tide-period").value)||2400),phase:Number(panel.querySelector("#ed-tide-phase").value)||0};
   draft.simulation.timeScale=Math.max(.25,Math.min(3,Number(panel.querySelector("#ed-timescale").value)||1));
   draft.simulation.selectionModel=panel.querySelector("#ed-selection").value;
   draft.simulation.startPaused=panel.querySelector("#ed-start-paused").checked;
   draft.simulation.maxTicks=Math.max(100,Math.round(Number(panel.querySelector("#ed-maxticks").value)||12000));
   draft.simulation.settings={...(draft.simulation.settings||{}),maxSpeed:Math.max(.5,Math.min(10,Number(panel.querySelector("#ed-maxspeed").value)||3.2)),growthRate:Math.max(.25,Math.min(5,Number(panel.querySelector("#ed-growth-rate").value)||3.2)),foodAbundance:Math.max(.5,Math.min(8,Number(panel.querySelector("#ed-food-abundance").value)||4.2)),plantDensity:Math.max(.25,Math.min(6,Number(panel.querySelector("#ed-plant-density").value)||3.5)),selectionModel:draft.simulation.selectionModel,speed:draft.simulation.timeScale};
   const nextSys={...(draft.simulation.enabledSystems||{})};
   panel.querySelectorAll("[data-ed-sys]").forEach(el=>{nextSys[el.dataset.edSys]=el.checked});
   draft.simulation.enabledSystems=nextSys;
   const chosenTops=[...panel.querySelectorAll("[data-ed-top]")].filter(el=>el.checked).map(el=>el.dataset.edTop);
   if(chosenTops.length)draft.simulation.enabledFusionTopologies=chosenTops;
   draft.simulation.fusionOptions={contactTicks:Math.max(1,Math.round(Number(panel.querySelector("#ed-cticks").value)||12)),minContactTicks:Math.max(1,Math.round(Number(panel.querySelector("#ed-min-cticks").value)||6)),contactDistance:Math.max(4,Number(panel.querySelector("#ed-cdist").value)||20)};
   const stopEv=Math.max(0,Math.floor(Number(panel.querySelector("#ed-stop-events").value)||0));
   draft.observation={...(draft.observation||{}),stopAfterFusionEvents:stopEv||null};
   return draft;
  };
  panel.querySelectorAll("[data-load-eco]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(ecosystemSuite[Number(button.dataset.loadEco)]));tab="SCENARIOS";scenarioSubTab="LIBRARY";drawPanel()}));
  panel.querySelectorAll("[data-edit-eco]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(ecosystemSuite[Number(button.dataset.editEco)]));tab="SCENARIOS";scenarioSubTab="EDITOR";drawPanel()}));
  panel.querySelectorAll("[data-load-scenario]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(scenarioSuite[Number(button.dataset.loadScenario)]));tab="SCENARIOS";scenarioSubTab="LIBRARY";drawPanel()}));
  panel.querySelectorAll("[data-edit-scenario]").forEach(button=>button.addEventListener("click",()=>{scenarioStatus={text:"",error:false};enterScenario(structuredClone(scenarioSuite[Number(button.dataset.editScenario)]));tab="SCENARIOS";scenarioSubTab="EDITOR";drawPanel()}));
  panel.querySelector("#sc-open-editor")?.addEventListener("click",()=>{scenarioSubTab="EDITOR";drawPanel()});
  panel.querySelector("#sc-new-blank")?.addEventListener("click",()=>{scenarioDraft=createCustomScenario({seed:Math.floor(Math.random()*9000)+1000});selectedScenarioAgentId=scenarioDraft.population.centipedes[0]?.id??null;scenarioStatus={text:"Created new custom scenario draft. Adjust settings and click Apply & Run.",error:false};scenarioSubTab="EDITOR";drawPanel()});
  panel.querySelector("#sc-capture-world")?.addEventListener("click",()=>{try{scenarioDraft=captureCurrentWorldAsScenario();selectedScenarioAgentId=scenarioDraft.population.centipedes[0]?.id??null;scenarioStatus={text:`Captured ${scenarioDraft.population.centipedes.length} centipedes and ${scenarioDraft.population.plants.length} plants into Editor draft.`,error:false};scenarioSubTab="EDITOR";drawPanel()}catch(error){setScenarioStatus("Capture failed: "+error.message,true)}});
  panel.querySelector("#sc-reset-draft")?.addEventListener("click",()=>{scenarioDraft=structuredClone(activeScenario||ecosystemSuite[0]);selectedScenarioAgentId=scenarioDraft.population.centipedes[0]?.id??null;setScenarioStatus("Draft reset to current active scenario.");drawPanel()});
  panel.querySelector("#ed-rebuild-pop")?.addEventListener("click",()=>{try{syncDraftFromEditor();const count=Math.max(0,Math.min(800,Math.round(Number(panel.querySelector("#ed-pop-count").value)||0)));const plantCount=Math.max(0,Math.min(800,Math.round(Number(panel.querySelector("#ed-plant-count").value)||0)));const preset=panel.querySelector("#ed-arch-preset").value;const tops=preset==="all"?topologies:preset==="enabled"?draft.simulation.enabledFusionTopologies:[preset];const built=buildScenarioPopulation({count,width:draft.world.width,height:draft.world.height,seed:draft.seed,topologies:tops,segments:Number(panel.querySelector("#ed-pop-segs").value)||6,energy:Number(panel.querySelector("#ed-pop-energy").value)||1.8,fusionAffinity:Number(panel.querySelector("#ed-pop-affinity").value)||1.2,plantCount,polygons:draft.world.landmasses});draft.population.centipedes=built.centipedes;draft.population.plants=built.plants;if(plantCount>0)draft.simulation.enabledSystems.plants=true;selectedScenarioAgentId=draft.population.centipedes[0]?.id??null;setScenarioStatus(`Rebuilt ${built.centipedes.length} centipedes and ${built.plants.length} plants in draft.`);drawPanel()}catch(error){setScenarioStatus(error.message,true)}});
  panel.querySelector("#ed-agent-select")?.addEventListener("change",e=>{syncDraftFromEditor();selectedScenarioAgentId=Number(e.target.value);drawPanel()});
  panel.querySelector("#ed-ag-top")?.addEventListener("change",e=>{if(e.target.value&&panel.querySelector("#ed-ag-arch"))panel.querySelector("#ed-ag-arch").value=e.target.value});
  panel.querySelector("#ed-save-agent")?.addEventListener("click",()=>{syncDraftFromEditor();const ag=draft.population.centipedes.find(a=>a.id===selectedScenarioAgentId);if(!ag)return;ag.x=Math.max(0,Math.min(draft.world.width,Number(panel.querySelector("#ed-ag-x").value)||0));ag.y=Math.max(0,Math.min(draft.world.height,Number(panel.querySelector("#ed-ag-y").value)||0));ag.vx=Number(panel.querySelector("#ed-ag-vx").value)||0;ag.vy=Number(panel.querySelector("#ed-ag-vy").value)||0;ag.segments=Math.max(1,Math.min(128,Math.round(Number(panel.querySelector("#ed-ag-segs").value)||6)));ag.energy=Math.max(0,Number(panel.querySelector("#ed-ag-energy").value)||1.8);ag.age=Math.max(0,Number(panel.querySelector("#ed-ag-age").value)||1800);ag.segmentAges=Array(ag.segments).fill(Math.max(0,ag.age-200));ag.traits={...(ag.traits||{}),fusionArchitecture:Math.max(0,Math.min(1,Number(panel.querySelector("#ed-ag-arch").value)||0.15))};setScenarioStatus(`Updated centipede #${ag.id} in draft.`);drawPanel()});
  panel.querySelector("#ed-add-agent")?.addEventListener("click",()=>{syncDraftFromEditor();const nextId=draft.population.centipedes.reduce((m,a)=>Math.max(m,Number(a.id)||0),0)+1;const arch=FUSION_ARCHITECTURES[draft.simulation.enabledFusionTopologies?.[0]]??0.9;const created=buildScenarioPopulation({count:1,width:draft.world.width,height:draft.world.height,seed:draft.seed+nextId,topologies:[draft.simulation.enabledFusionTopologies?.[0]||"4C-serial"]}).centipedes[0];created.id=nextId;created.x=Math.round(draft.world.width/2);created.y=Math.round(draft.world.height/2);created.traits.fusionArchitecture=arch;draft.population.centipedes.push(created);selectedScenarioAgentId=nextId;setScenarioStatus(`Added centipede #${nextId} at center.`);drawPanel()});
  panel.querySelector("#ed-del-agent")?.addEventListener("click",()=>{syncDraftFromEditor();if(selectedScenarioAgentId==null)return;draft.population.centipedes=draft.population.centipedes.filter(a=>a.id!==selectedScenarioAgentId);selectedScenarioAgentId=draft.population.centipedes[0]?.id??null;setScenarioStatus("Removed centipede from draft.");drawPanel()});
  panel.querySelector("#ed-add-plant")?.addEventListener("click",()=>{syncDraftFromEditor();const plants=draft.population.plants||(draft.population.plants=[]);const nextId=plants.reduce((m,p)=>Math.max(m,Number(p.id)||0),0)+1;plants.push({id:nextId,x:Math.round(draft.world.width*(0.2+0.6*((nextId*0.37)%1))),y:Math.round(draft.world.height*(0.2+0.6*((nextId*0.61)%1))),age:180,energy:.8,health:1,branches:3});draft.simulation.enabledSystems.plants=true;setScenarioStatus(`Added plant #${nextId} (${plants.length} total).`);drawPanel()});
  panel.querySelector("#ed-clear-plants")?.addEventListener("click",()=>{syncDraftFromEditor();draft.population.plants=[];setScenarioStatus("Cleared scenario plants from draft.");drawPanel()});
  const jsonEditor=panel.querySelector("#scenario-json");if(jsonEditor)jsonEditor.value=JSON.stringify(draft,null,2);
  panel.querySelector("#scenario-apply-structured")?.addEventListener("click",()=>{try{syncDraftFromEditor();const selectedTopologies=[...panel.querySelectorAll("[data-ed-top]")].filter(el=>el.checked).map(el=>el.dataset.edTop);if(!selectedTopologies.length)throw new Error("Select at least one fusion topology.");const validated=importScenario(draft);scenarioStatus={text:`Applied scenario "${validated.name}".`,error:false};enterScenario(validated);tab="SCENARIOS";scenarioSubTab="EDITOR";drawPanel()}catch(error){setScenarioStatus("Structured scenario edit rejected: "+error.message,true)}});
  panel.querySelector("#scenario-duplicate")?.addEventListener("click",async()=>{try{syncDraftFromEditor();const copy=structuredClone(draft);copy.id=copy.id+"-copy-"+Date.now().toString(36);copy.name=copy.name+" (copy)";copy.createdAt=new Date().toISOString();const validated=importScenario(copy);scenarioStore??=createScenarioStore();await scenarioStore.save(validated);await refreshScenarioLibrary();scenarioStatus={text:"Duplicated, saved and loaded as new scenario.",error:false};enterScenario(validated);tab="SCENARIOS";drawPanel()}catch(error){setScenarioStatus("Scenario duplication failed: "+error.message,true)}});
  panel.querySelector("#scenario-apply-json")?.addEventListener("click",()=>{try{const next=importScenario(jsonEditor.value);scenarioStatus={text:"JSON scenario applied.",error:false};enterScenario(next);tab="SCENARIOS";scenarioSubTab="JSON";drawPanel()}catch(error){setScenarioStatus("Scenario validation failed: "+error.message,true)}});
  panel.querySelector("#scenario-normal")?.addEventListener("click",()=>{scenarioStatus={text:"Returned to normal world.",error:false};exitScenario();tab="SCENARIOS";scenarioSubTab="LIBRARY";drawPanel()});
  panel.querySelector("#scenario-save")?.addEventListener("click",async()=>{try{syncDraftFromEditor();const valid=importScenario(draft);scenarioStore??=createScenarioStore();await scenarioStore.save(valid);await refreshScenarioLibrary();setScenarioStatus(`Saved "${valid.name}" to local library.`)}catch(error){setScenarioStatus("Scenario save failed: "+error.message,true)}});
  panel.querySelector("#scenario-export")?.addEventListener("click",()=>{try{syncDraftFromEditor();const valid=importScenario(draft),blob=new Blob([exportScenario(valid)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=valid.id+".scenario.json";a.click();URL.revokeObjectURL(url);setScenarioStatus("Exported scenario JSON.")}catch(error){setScenarioStatus(error.message,true)}});
  panel.querySelector("#runtime-save")?.addEventListener("click",async()=>{try{const snapshot={world,habitat,history,settings,camera,speciesState,evolution:evolution?.snapshot?.()??null,selected,running,activeScenario};const save=createRuntimeSave(snapshot,{name:(activeScenario?.name||"World")+" · tick "+Math.floor(world.tick)});runtimeSaveStore??=createRuntimeSaveStore();await runtimeSaveStore.save(save);await refreshRuntimeSaveLibrary();setScenarioStatus("Saved runtime snapshot.")}catch(error){setScenarioStatus("Runtime save failed: "+error.message,true)}});
  panel.querySelector("#runtime-export")?.addEventListener("click",()=>{try{const save=createRuntimeSave({world,habitat,history,settings,camera,speciesState,evolution:evolution?.snapshot?.()??null,selected,running,activeScenario},{name:(activeScenario?.name||"World")+" · tick "+Math.floor(world.tick)}),blob=new Blob([exportRuntimeSave(save)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=save.id+".boids-save.json";a.click();URL.revokeObjectURL(url);setScenarioStatus("Exported runtime save.")}catch(error){setScenarioStatus(error.message,true)}});
  panel.querySelector("#scenario-import")?.addEventListener("change",async event=>{const file=event.target.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(parsed.kind==="boids-runtime-save"){const save=importRuntimeSave(parsed);runtimeSaveStore??=createRuntimeSaveStore();await runtimeSaveStore.save(save);scenarioStatus={text:"Imported runtime save.",error:false};restoreRuntimeSave(save)}else{const scenario=importScenario(parsed);scenarioStore??=createScenarioStore();await scenarioStore.save(scenario);scenarioStatus={text:"Imported scenario.",error:false};enterScenario(scenario);tab="SCENARIOS";scenarioSubTab="LIBRARY";drawPanel()}}catch(error){setScenarioStatus("Import rejected: "+error.message,true)}});
  refreshScenarioLibrary();refreshRuntimeSaveLibrary();
 }
 else if(tab==="BIOLOGY"){
  const subTabsHTML=`<div class="subtabs"><button type="button" data-bio-tab="DNA" class="${bioSubTab==="DNA"?"active":""}">Fauna DNA</button><button type="button" data-bio-tab="PLANTS" class="${bioSubTab==="PLANTS"?"active":""}">Flora DNA</button><button type="button" data-bio-tab="NEURAL" class="${bioSubTab==="NEURAL"?"active":""}">Neural</button></div>`;
  const selAgent=selected!==null?world.agents.find(a=>a.id===selected):null;
  const selectedHTML=selAgent?`<div class="parameter-row"><h3>Selected organism #${selAgent.id}${selAgent.dead?" (dead)":""}</h3><div class="metric"><span>Energy / age</span><b>${selAgent.energy.toFixed(3)} · ${Math.floor(selAgent.age)}</b></div><div class="metric"><span>Segments / fusion</span><b>${selAgent.segments||1} · ${selAgent.fusionTopology||"none"}</b></div><div class="metric"><span>Speed / metabolism</span><b>${selAgent.traits.speed.toFixed(3)} · ${selAgent.traits.metabolism.toFixed(3)}</b></div><div class="btn-row">${bioSubTab!=="NEURAL"?'<button type="button" id="bio-inspect-neural">Inspect neural</button>':""}<button type="button" id="bio-clear-selected">Clear selection</button></div></div>`:"";
  let bodyHTML="";
  if(bioSubTab==="DNA"){
   bodyHTML=`<p class="muted">Hex chromosomes, inherited neural networks and selection-weighted reproduction.</p>${Object.entries(mean).map(([k,v])=>'<div class="metric"><span>'+k+'</span><b>'+v.toFixed(3)+'</b></div>').join("")}<div class="metric"><span>Chromosome variants</span><b>${new Set(world.agents.map(a=>a.genome)).size}</b></div><div class="metric"><span>Species</span><b>${speciesState.species.length}</b></div><div class="metric"><span>Mean neural connections</span><b>${(world.agents.reduce((n,a)=>n+(a.neural?.connections.length||0),0)/Math.max(1,world.agents.length)).toFixed(1)}</b></div><div class="metric"><span>Mean population kinship</span><b>${kinship.meanKinship.toFixed(4)}</b></div><div class="metric"><span>Recorded offspring inbreeding</span><b>${meanInbreeding.toFixed(4)} (${inbred.length})</b></div><div class="metric"><span>Close-relative mate rejections</span><b>${world.kinshipRejections||0}</b></div>`;
  }else if(bioSubTab==="PLANTS"){
   const plants=habitat.plants,genes=plants.map(p=>p.genome?.chromosome||""),pMean=k=>plants.length?plants.reduce((n,p)=>n+(p.traits?.[k]||0),0)/plants.length:0;
   bodyHTML=`<p class="muted">Independent plant chromosomes regulate branching, rooting, drought tolerance, shade response, pigment and spore dispersal.</p>${['growth','branching','rooting','shadeTolerance','droughtTolerance','sporeRate','dispersal','waterAffinity','lightAffinity','pigment','leafSize','longevity'].map(k=>'<div class="metric"><span>'+k+'</span><b>'+pMean(k).toFixed(3)+'</b></div>').join('')}<div class="metric"><span>Living plant lineages</span><b>${plants.length}</b></div><div class="metric"><span>Distinct chromosomes</span><b>${new Set(genes).size}</b></div><div class="metric"><span>Regulatory genes</span><b>${plants.reduce((n,p)=>n+(p.genome.regulators?.length||0),0)}</b></div><div class="metric"><span>Developed growth nodes</span><b>${plants.reduce((n,p)=>n+p.nodes.length,0)}</b></div><div class="metric"><span>Seedlings / juveniles</span><b>${plants.filter(p=>p.stage==="seedling").length} / ${plants.filter(p=>p.stage==="juvenile").length}</b></div><div class="metric"><span>Mature / senescent</span><b>${plants.filter(p=>p.stage==="mature").length} / ${plants.filter(p=>p.stage==="senescent").length}</b></div><div class="metric"><span>Spores released / germinated</span><b>${habitat.sporesReleased} / ${habitat.sporesGerminated}</b></div><div class="metric"><span>Clonal buds / plant deaths</span><b>${habitat.asexualBuds} / ${habitat.plantDeaths}</b></div><div class="metric"><span>Drifting spores</span><b>${habitat.spores.length}</b></div><div class="metric"><span>Mean plant age</span><b>${(plants.length?plants.reduce((n,p)=>n+p.age,0)/plants.length:0).toFixed(1)}</b></div>`;
  }else{
   const a=selAgent||world.agents.find(x=>!x.dead&&x.neural),g=a?.neural;
   bodyHTML=`<p class="muted">Neural network for organism #${a?.id??"none"}</p>${g?`<div class="metric"><span>Nodes / connections</span><b>${g.nodes.length} / ${g.connections.length}</b></div><div class="metric"><span>Inputs / hidden / outputs</span><b>${g.nodes.filter(n=>n.kind==="input").length} / ${g.nodes.filter(n=>n.kind==="hidden").length} / ${g.nodes.filter(n=>n.kind==="output").length}</b></div>${g.connections.map(c=>`<div class="metric"><span>${c.source} → ${c.destination}</span><b>${c.weight.toFixed(3)}</b></div>`).join("")}`:'<p class="muted">No network</p>'}`;
  }
  panel.innerHTML=`${panelHeaderHTML("BIOLOGY &amp; GENETICS")}${subTabsHTML}${selectedHTML}${bodyHTML}`;
 }
 else{
  const subTabsHTML=`<div class="subtabs"><button type="button" data-obs-tab="METRICS" class="${obsSubTab==="METRICS"?"active":""}">Live Metrics</button><button type="button" data-obs-tab="ANALYSIS" class="${obsSubTab==="ANALYSIS"?"active":""}">Analysis &amp; Charts</button></div>`;
  let bodyHTML="";
  if(obsSubTab==="ANALYSIS"){
   bodyHTML=`<p class="muted">Recorded population and ecology trends (24-sample rolling averages and live time-series).</p>${["population","meanEnergy","meanHealth","injured","predation","kills","biomass","meanSpeed","meanAttack","meanDefense","meanPlantGrowth","meanPlantBranching"].map(k=>{const v=averageHistory(history,k,24);return `<div class="metric"><span>${k}</span><b>${v.mean.toFixed(3)} · Δ ${v.delta.toFixed(3)} · ${v.min.toFixed(3)}–${v.max.toFixed(3)}</b></div>`}).join("")}<div class="historyCharts"><canvas id="historyPopulation" height="90"></canvas><canvas id="historyCombat" height="90"></canvas><canvas id="historyBiomass" height="90"></canvas><canvas id="historyPredation" height="90"></canvas><canvas id="historyPlantGrowth" height="90"></canvas><canvas id="historyAttack" height="90"></canvas></div><div class="btn-row compact"><button type="button" id="export">Export world + habitat + history</button></div>`;
  }else{
   bodyHTML=`<div class="metric"><span>Simulation tick</span><b>${Math.floor(s.tick)}</b></div><div class="metric"><span>Population</span><b>${s.population}</b></div><div class="metric"><span>Births / deaths</span><b>${s.births} / ${s.deaths}</b></div><div class="metric"><span>Mean energy</span><b>${s.meanEnergy.toFixed(3)}</b></div><div class="metric"><span>Mean age</span><b>${s.meanAge.toFixed(1)}</b></div><div class="metric"><span>Mean speed</span><b>${s.meanSpeed.toFixed(3)}</b></div><div class="metric"><span>Species</span><b>${speciesState.species.length}</b></div><div class="metric"><span>Mean neural connections</span><b>${(world.agents.reduce((n,a)=>n+(a.neural?.connections.length||0),0)/Math.max(1,world.agents.length)).toFixed(1)}</b></div><div class="metric"><span>Speed trait variance</span><b>${(analysis.traits.speed?.variance??0).toFixed(4)}</b></div><div class="metric"><span>Lineage records / founders</span><b>${lineage.records} / ${lineage.founders.length}</b></div><div class="metric"><span>Plant biomass</span><b>${s.plants}</b></div><div class="metric"><span>Corpse biomass / detritus</span><b>${world.agents.filter(a=>a.dead&&!a.decomposed).reduce((n,a)=>n+(a.mass||0),0).toFixed(2)} / ${(world.detritus||0).toFixed(2)}</b></div><div class="metric"><span>Rotting corpses / sickness events</span><b>${world.agents.filter(a=>a.dead&&(a.rot||0)>.12).length} / ${world.sicknessEvents||0}</b></div><div class="metric"><span>Herbivory / plant intake</span><b>${world.totalGrazing||0} / ${(world.totalPlantIntake||0).toFixed(2)}</b></div><div class="metric"><span>Predation / kills</span><b>${world.combat?.hits||0} / ${world.combat?.kills||0}</b></div><div class="metric"><span>Injured / dead</span><b>${combatSummary(world.agents).injured} / ${combatSummary(world.agents).dead}</b></div><div class="metric"><span>Mean attack / defence</span><b>${combatSummary(world.agents).meanAttack.toFixed(2)} / ${combatSummary(world.agents).meanDefense.toFixed(2)}</b></div><div class="metric"><span>Biome / season / day</span><b>${habitat.preset} / ${Math.floor(habitat.season)%4} / ${habitat.day}</b></div><div class="metric"><span>Mean moisture / temperature</span><b>${environmentSummary(habitat).meanMoisture.toFixed(2)} / ${environmentSummary(habitat).meanTemperature.toFixed(2)}</b></div><div class="metric"><span>12-sample population mean / trend</span><b>${averageHistory(history,"population",12).mean.toFixed(1)} / ${averageHistory(history,"population",12).delta.toFixed(1)}</b></div><div class="metric"><span>12-sample injury mean / trend</span><b>${averageHistory(history,"injured",12).mean.toFixed(1)} / ${averageHistory(history,"injured",12).delta.toFixed(1)}</b></div><div class="metric"><span>12-sample biomass mean / trend</span><b>${averageHistory(history,"biomass",12).mean.toFixed(2)} / ${averageHistory(history,"biomass",12).delta.toFixed(2)}</b></div><div class="metric"><span>12-sample predation mean / trend</span><b>${averageHistory(history,"predation",12).mean.toFixed(1)} / ${averageHistory(history,"predation",12).delta.toFixed(1)}</b></div><div class="metric"><span>12-sample plant growth mean / trend</span><b>${averageHistory(history,"meanPlantGrowth",12).mean.toFixed(2)} / ${averageHistory(history,"meanPlantGrowth",12).delta.toFixed(2)}</b></div><div class="metric"><span>Water coverage / mean light</span><b>${environmentSummary(habitat).waterCoverage.toFixed(2)} / ${environmentSummary(habitat).meanLight.toFixed(2)}</b></div><h3>ENERGY ECONOMICS / CUMULATIVE</h3>${["basal","tissue","brain","vision","movement","aggression","attack","reproduction","maintenance","total"].map(k=>'<div class="metric"><span>'+k+'</span><b>'+(energy[k]||0).toFixed(4)+'</b></div>').join('')}<h3>BOID PHENOTYPE MEANS</h3>${Object.entries(mean).map(([k,v])=>'<div class="metric"><span>'+k+'</span><b>'+v.toFixed(3)+'</b></div>').join('')}<h3>FLORA PHENOTYPE MEANS</h3>${["growth","branching","rooting","shadeTolerance","droughtTolerance","sporeRate","dispersal","waterAffinity","lightAffinity","pigment","leafSize","longevity"].map(k=>'<div class="metric"><span>'+k+'</span><b>'+(habitat.plants.length?habitat.plants.reduce((n,p)=>n+(p.traits[k]||0),0)/habitat.plants.length:0).toFixed(3)+'</b></div>').join('')}<div class="metric"><span>Plant chromosome diversity / regulators</span><b>${new Set(habitat.plants.map(p=>p.genome.chromosome)).size} / ${habitat.plants.reduce((n,p)=>n+(p.genome.regulators?.length||0),0)}</b></div><div class="metric"><span>Plant stages / spores / buds</span><b>${habitat.plants.filter(p=>p.stage==="seedling").length} / ${habitat.plants.filter(p=>p.stage==="juvenile").length} / ${habitat.plants.filter(p=>p.stage==="mature").length} / ${habitat.plants.filter(p=>p.stage==="senescent").length} · ${habitat.spores.length} · ${habitat.asexualBuds}</b></div><div class="btn-row compact"><button type="button" id="export">Export world + habitat + history</button></div>`;
  }
  panel.innerHTML=`${panelHeaderHTML("EVOLUTIONARY OBSERVATORY")}${subTabsHTML}${bodyHTML}`;
 }
 panel.querySelector("#panel-expand")?.addEventListener("click",()=>{panelFullscreen=!panelFullscreen;panel.classList.toggle("fullscreen",panelFullscreen);const btn=panel.querySelector("#panel-expand");if(btn){btn.textContent=panelFullscreen?"⇄ Compact":"⤢ Fullscreen";btn.title=panelFullscreen?"Restore compact drawer":"Expand drawer to fullscreen width"}});
 panel.querySelectorAll("[data-settings-tab]").forEach(b=>b.addEventListener("click",()=>{settingsSubTab=b.dataset.settingsTab;drawPanel()}));
 panel.querySelectorAll("[data-bio-tab]").forEach(b=>b.addEventListener("click",()=>{bioSubTab=b.dataset.bioTab;drawPanel()}));
 panel.querySelectorAll("[data-obs-tab]").forEach(b=>b.addEventListener("click",()=>{obsSubTab=b.dataset.obsTab;drawPanel()}));
 panel.querySelector("#bio-inspect-neural")?.addEventListener("click",()=>{bioSubTab="NEURAL";drawPanel()});
 panel.querySelector("#bio-clear-selected")?.addEventListener("click",()=>{selected=null;followSelected=false;drawPanel()});
 panel.querySelectorAll('input[type="range"]').forEach(el=>el.addEventListener("input",()=>{const v=Number(el.value),key=el.dataset.setting;if($("#"+el.id+"v"))$("#"+el.id+"v").textContent=v;if(key)settings[key]=v;if(key==="plantDensity")resizePlantsToDensity(v);if(key==="nightCooling"&&habitat)habitat.nightCooling=v;if(key==="population"&&activeScenario)resizeScenarioPopulation(v);if(key==="speed"&&activeScenario)activeScenario.simulation.timeScale=v;if(activeScenario)syncActiveScenarioSettings(key);else persistSettings()}));
 let boundHold=null,boundEditing=false;
 panel.querySelectorAll("[data-bound]").forEach(button=>{
  const edit=()=>{if(boundEditing)return;boundEditing=true;editParameterBound(button)};
  button.addEventListener("pointerdown",()=>{boundEditing=false;boundHold=setTimeout(edit,500)});
  for(const event of ["pointerup","pointerleave","pointercancel"] )button.addEventListener(event,()=>{clearTimeout(boundHold);boundHold=null});
  button.addEventListener("contextmenu",e=>{e.preventDefault();clearTimeout(boundHold);edit()});
 });
 panel.querySelector("#applyBounds")?.addEventListener("click",()=>{
  const updates={};
  for(const item of PARAMETER_GROUPS.flatMap(g=>g.items)){
   const minEl=panel.querySelector(`[data-bound-min="${item.key}"]`),maxEl=panel.querySelector(`[data-bound-max="${item.key}"]`);
   if(!minEl||!maxEl)continue;
   const lo=Number(minEl.value),hi=Number(maxEl.value);
   if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>=hi){setSettingsStatus(`Invalid bounds for ${item.label}: minimum must be less than maximum.`,true);return}
   updates[item.key]={min:item.key==="population"?Math.min(800,lo):lo,max:item.key==="population"?Math.min(800,hi):hi};
  }
  settingsStatus={text:"Updated slider bounds.",error:false};
  for(const [key,b] of Object.entries(updates)){
   settings.bounds[key]=b;
   const clamped=Math.max(b.min,Math.min(b.max,settings[key]));
   if(clamped!==settings[key]){
    settings[key]=clamped;
    if(key==="nightCooling"&&habitat)habitat.nightCooling=clamped;
    if(key==="plantDensity"&&habitat)resizePlantsToDensity(clamped);
    if(key==="population"&&activeScenario)resizeScenarioPopulation(clamped);
    if(key==="speed"&&activeScenario)activeScenario.simulation.timeScale=clamped;
   }
  }
  if(activeScenario)syncActiveScenarioSettings("all");else persistSettings();
  drawPanel();
 });
 panel.querySelector("#resetBounds")?.addEventListener("click",()=>{
  for(const item of PARAMETER_GROUPS.flatMap(g=>g.items)){
   settings.bounds[item.key]={min:item.min,max:item.max};
   settings[item.key]=Math.max(item.min,Math.min(item.max,settings[item.key]));
  }
  settingsStatus={text:"Restored default slider bounds.",error:false};
  if(activeScenario)syncActiveScenarioSettings("all");else persistSettings();
  drawPanel();
 });
 panel.querySelector("#resetParameters")?.addEventListener("click",()=>{settingsStatus={text:"Parameters reset to defaults.",error:false};if(activeScenario){settings=resolveSettings();if(habitat)habitat.nightCooling=settings.nightCooling;resizeScenarioPopulation(settings.population);resizePlantsToDensity(settings.plantDensity);evolution.setSelection({models:[settings.selectionModel],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}});applyBiomeToActiveScenario(settings.environment);syncActiveScenarioSettings("all")}else{try{localStorage.removeItem(SETTINGS_KEY)}catch{}settings=resolveSettings();if(habitat)habitat.nightCooling=settings.nightCooling;reset()}tab="SETTINGS";settingsSubTab="PARAMETERS";drawPanel()});
 panel.querySelector("#worldScale")?.addEventListener("change",e=>{settings.worldScale=Number(e.target.value);if(activeScenario){resizeActiveScenarioLive(Math.max(32,Math.round(w*settings.worldScale)),Math.max(32,Math.round(h*settings.worldScale)));syncActiveScenarioSettings("worldScale")}else{persistSettings();fit();reset()}drawPanel()});panel.querySelector("#environment")&&(panel.querySelector("#environment").value=settings.environment);panel.querySelector("#selectionModel")?.addEventListener("change",e=>{settings.selectionModel=e.target.value;evolution.setSelection({models:[settings.selectionModel],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}});if(activeScenario){activeScenario.simulation.selectionModel=settings.selectionModel;syncActiveScenarioSettings("selectionModel")}else persistSettings()});panel.querySelector("#environment")?.addEventListener("change",e=>{settings.environment=e.target.value;if(activeScenario){applyBiomeToActiveScenario(settings.environment);syncActiveScenarioSettings("environment")}else{persistSettings();reset()}});panel.querySelector("#plants")?.addEventListener("change",e=>showPlants=e.target.checked);panel.querySelector("#habitat")?.addEventListener("change",e=>showHabitat=e.target.checked);panel.querySelector("#vectors")?.addEventListener("change",e=>showVectors=e.target.checked);panel.querySelector("#vision")?.addEventListener("change",e=>showVision=e.target.checked);panel.querySelector("#reseed")?.addEventListener("click",reset);panel.querySelector("#center")?.addEventListener("click",()=>{followSelected=false;camera={x:worldW/2,y:worldH/2,zoom:activeScenario?Math.min(w/worldW,h/worldH)*.88:Math.max(.18,Math.min(w/worldW,h/worldH)*.95)};clampCamera()});
 if(tab==="OBSERVATORY"&&obsSubTab==="ANALYSIS")drawHistoryCharts();panel.querySelector("#export")?.addEventListener("click",()=>{const blob=new Blob([JSON.stringify({version:3,world,habitat,history,settings})],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="boids-world.json";a.click();URL.revokeObjectURL(a.href)});
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;panel.classList.add("open");drawPanel()});
document.querySelector("#close").onclick=()=>panel.classList.remove("open");$("#pause").onclick=e=>{running=!running;e.target.textContent=running?"Pause":"Resume"};$("#reset").onclick=reset;
canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)gesture={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y,moved:false}});
canvas.addEventListener("pointermove",e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1&&gesture){const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.abs(dx)+Math.abs(dy)>5){gesture.moved=true;followSelected=false}camera.x=gesture.cx-dx/camera.zoom;camera.y=gesture.cy-dy/camera.zoom;clampCamera()}});
function zoomAt(x,y,factor){const before=screenToWorld(x,y),minZoom=Math.max(.03,Math.min(w/worldW,h/worldH)*.45);camera.zoom=Math.max(minZoom,Math.min(32,camera.zoom*factor));const after=screenToWorld(x,y);camera.x+=before.x-after.x;camera.y+=before.y-after.y;clampCamera()}
canvas.addEventListener("wheel",e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,e.deltaY<0?1.12:.89)},{passive:false});
canvas.addEventListener("pointerup",e=>{const was=gesture?.moved;pointers.delete(e.pointerId);pinchDistance=0;if(pointers.size===0){if(!was){const p=screenToWorld(e.clientX,e.clientY);selected=world.agents.reduce((best,a)=>{const d=Math.hypot(a.x-p.x,a.y-p.y);return d<(best?.d??14)?{id:a.id,d}:best},null)?.id??null;followSelected=selected!==null;if(selected!==null){tab="BIOLOGY";bioSubTab="DNA";panel.classList.add("open");drawPanel()}}gesture=null}});
canvas.addEventListener("pointercancel",e=>{pointers.delete(e.pointerId);pinchDistance=0;if(pointers.size===0)gesture=null});
let pinchDistance=0;canvas.addEventListener("pointermove",()=>{if(pointers.size===2){const pts=[...pointers.values()],d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(pinchDistance)zoomAt((pts[0].x+pts[1].x)/2,(pts[0].y+pts[1].y)/2,d/pinchDistance);pinchDistance=d}else pinchDistance=0});
addEventListener("resize",fit);fit();reset();
function loop(t){const dt=Math.min((t-last)/50||1,2);last=t;fpsFrames++;if(!fpsStamp)fpsStamp=t;if(t-fpsStamp>=500){const measured=fpsFrames*1000/(t-fpsStamp);fps=fps?fps*.65+measured*.35:measured;const out=$("#fps");if(out)out.textContent="FPS "+Math.round(fps);fpsFrames=0;fpsStamp=t;}if(running){speedAccumulator+=Math.max(.25,Number(settings.speed)||1);while(speedAccumulator>=1&&running){speedAccumulator-=1;
 const agentGrid=buildSpatialGrid(world.agents,96),plantGrid=buildSpatialGrid(habitat.plants,96),plantLookup=new Map(habitat.plants.map((p,i)=>[-(p.id||i+1),p])),plantIdByRef=new Map(habitat.plants.map((p,i)=>[p,-(p.id||i+1)]));if(!activeScenario||activeScenario.simulation.enabledSystems?.vision===true){const sensoryPopulation=world.agents.filter(a=>!a.dead).concat(habitat.plants.map((p,i)=>({id:-(p.id||i+1),x:p.x,y:p.y,vx:0,vy:0,radius:5+p.traits.leafSize*4,kind:"plant",traits:p.traits})),waterTargets);const visionField=createVisionField(sensoryPopulation,worldW,worldH,110);for(const a of world.agents)if(!a.dead){a.visionClock=(a.visionClock||0)+dt;if(a.visionClock>=settings.visionUpdate){castVision(a,sensoryPopulation,{field:visionField,rays:settings.visionRays,range:settings.perception*(a.traits.visionRange||1)*(a.headSenseBoost>0?1.25:1),fieldOfView:settings.visionFov*Math.PI/180*(a.traits.visionArc||1),memoryDecay:settings.visionMemory,noise:settings.visionNoise,precision:settings.visionPrecision,dt:a.visionClock});a.visionClock=0}}}
 const useBehaviour=!activeScenario||!!(activeScenario.simulation?.enabledSystems?.vision||activeScenario.simulation?.enabledSystems?.plants||activeScenario.simulation?.enabledSystems?.needs||activeScenario.simulation?.enabledSystems?.predation);
 const feedAppetite=(activeScenario||settings.foodAbundance>=3.0)?2.55:2.15;
 if(!activeScenario||activeScenario.simulation.enabledSystems?.reproduction===true)updateReproduction(world,dt,{maxPopulation:activeScenario?800:420,random:()=>randomWorld(world),expressTraits:(genome,traits,context)=>expressChromosome(genome,traits,context).traits,inheritTraits:(a,b)=>inheritTraits(a,b,()=>randomWorld(world)),inheritOrganism:(a,b)=>({...evolution.inherit(a,b),morphology:inheritCentipedeMorphology(a.morphology,b.morphology,()=>randomWorld(world))}),environmentAt:a=>sampleEnvironment(habitat,a.x,a.y),birthInterval:settings.birthInterval,broodSize:settings.broodSize,selectionScore:a=>speciesSharedFitness(a,speciesState,{models:[settings.selectionModel||"natural"],context:{optima:{speed:1,perception:1,metabolism:1,fertility:1}}}),findBirthSite:(mother,random)=>{for(let i=0;i<12;i++){const angle=random()*Math.PI*2,r=12+random()*48,x=Math.max(0,Math.min(worldW,mother.x+Math.cos(angle)*r)),y=Math.max(0,Math.min(worldH,mother.y+Math.sin(angle)*r)),env=sampleEnvironment(habitat,x,y);if(!env.water&&env.moisture>.2&&env.temperature>.2)return{x,y}}return mother}});stepWorld(world,dt,{perception:0,separation:0,alignment:0,cohesion:0,separationForce:0,maxSpeed:settings.maxSpeed,reproduction:false,energyCost:(a,dt)=>calculateEnergyCost(a,dt,world.tick),behaviour:useBehaviour?(a)=>{const out=a.neural?evaluateNetwork(a.neural,neuralSenseVector(a,4,settings.perception,settings.maxSpeed)):[.5,.4,.5,.5,.5],near=gridNearby(agentGrid,a.x,a.y,102).filter(b=>b!==a&&!b.dead&&Math.hypot(b.x-a.x,b.y-a.y)<102),climate=sampleEnvironment(habitat,a.x,a.y);let thirst=Math.min(1.5,(a.thirst||0)+settings.thirstRate),activity=a.activity||null,activityTarget=a.activityTarget??null,activityNodeTarget=a.activityNodeTarget??null,waterTarget=a.waterTarget??null,nesting=!!a.nesting;const control=(turn,thrust,stop=false)=>({turn,thrust,stop,activity,activityTarget,activityNodeTarget,waterTarget,thirst,nesting});if(climate.water){activity=null;activityTarget=null;activityNodeTarget=null;waterTarget=null;const bank=nearestLandPoint(a.x,a.y,320);if(bank)return control(Math.atan2(bank.y-a.y,bank.x-a.x),1.25);return control(Math.atan2(worldH/2-a.y,worldW/2-a.x),.8)}const sensed=(a.senses||[]).filter(v=>v.confidence>.08).sort((x,y)=>x.distance-y.distance)[0];if(!activity&&sensed&&sensed.kind!=="plant"&&(a.traits.carnivory||0)>.18&&a.energy<1.65)return control(Math.atan2(sensed.y-a.y,sensed.x-a.x),1.35);let feedPlant=activity==="feeding"?plantLookup.get(activityTarget):null,feedNode=feedPlant?.nodes.find(n=>n.id===activityNodeTarget);if(activity==="feeding"&&(!feedPlant||!feedNode||(feedNode.food??1)<=.015)){const candidates=ediblePlantNodes(feedPlant);feedNode=candidates.sort((x,y)=>Math.hypot(feedPlant.x+x.x*1.8-a.x,feedPlant.y+x.y*1.8-a.y)-Math.hypot(feedPlant.x+y.x*1.8-a.x,feedPlant.y+y.y*1.8-a.y))[0]||null;if(feedNode)activityNodeTarget=feedNode.id;else{activity=null;activityTarget=null;activityNodeTarget=null}}if(!activity&&a.energy<feedAppetite){const choice=gridNearby(plantGrid,a.x,a.y,150).reduce((best,p)=>{const id=plantIdByRef.get(p);for(const node of ediblePlantNodes(p)){const d=Math.hypot(p.x+node.x*1.8-a.x,p.y+node.y*1.8-a.y);if(d<150&&(!best||d<best.d))best={p,node,d,id}}return best},null);if(choice){activity="feeding";activityTarget=choice.id;activityNodeTarget=choice.node.id;feedPlant=choice.p;feedNode=choice.node}}if(!activity&&thirst>.48){let best=null,candidates=gridNearby(waterGrid,a.x,a.y,240);if(!candidates.length)candidates=waterTargets;for(const point of candidates){const d=Math.hypot(point.x-a.x,point.y-a.y);if(!best||d<best.d)best={x:point.x,y:point.y,d}}if(best){activity="drinking";waterTarget=nearestLandPoint(best.x,best.y,36)||best}}if(activity==="drinking"&&waterTarget&&Math.hypot(waterTarget.x-a.x,waterTarget.y-a.y)<13){thirst=Math.max(0,thirst-.035);if(thirst<.12){activity=null;waterTarget=null}}if(activity==="feeding"||activity==="drinking"){const point=activity==="feeding"?(feedPlant&&feedNode?{x:feedPlant.x+feedNode.x*1.8,y:feedPlant.y+feedNode.y*1.8,traits:feedPlant.traits}:null):waterTarget;if(point){const dx=point.x-a.x,dy=point.y-a.y,d=Math.hypot(dx,dy);if(d<(activity==="feeding"?(a.radius||3)+Math.max(1.5,point.traits.leafSize*1.05):13))return control(Math.atan2(dy,dx),0,true);return control(Math.atan2(dy,dx),.7)}activity=null;activityTarget=null;activityNodeTarget=null}if((a.coldStress>.08||(climate.daylight<.12&&climate.temperature<settings.coldThreshold))&&activity!=="feeding"&&activity!=="drinking"){const pocket=localHuddleTarget(a,gridNearby(agentGrid,a.x,a.y,settings.huddleRadius),settings.huddleRadius,5,settings.huddleSpacing);nesting=!!pocket;if(pocket){activity="huddling";const dx=pocket.x-a.x,dy=pocket.y-a.y,d=Math.hypot(dx,dy);if(d>7)return control(Math.atan2(dy,dx),.42);return control(Math.atan2(a.vy,a.vx),0,true)}if(activity==="huddling"){activity=null;nesting=false}}else if(activity==="huddling"){activity=null;nesting=false}if(a.reproductiveTarget!=null&&!activity){const mate=world.agents.find(b=>b.id===a.reproductiveTarget&&!b.dead);if(mate){const dx=mate.x-a.x,dy=mate.y-a.y,d=Math.hypot(dx,dy);if(d>22)return control(Math.atan2(dy,dx),.48);return control(Math.atan2(dy,dx),0,true)}}if(a.reproductiveState==="courting"&&a.matePartner!=null){const mate=world.agents.find(b=>b.id===a.matePartner&&!b.dead);if(mate&&Math.hypot(mate.x-a.x,mate.y-a.y)<30)return control(Math.atan2(mate.y-a.y,mate.x-a.x),0,true)}const threat=!!(sensed&&sensed.kind!=="plant"&&sensed.size>(a.radius||3)*1.25),drive=sensed?(sensed.kind==="plant"?(a.energy<.82?out[2]*.75:0):(threat?-out[3]:out[2]*(a.traits.aggression||.5))):0,bearing=sensed?sensed.bearing:0;return control(Math.atan2(a.vy,a.vx)+(out[0]-.5)*.16*(a.traits.maneuverability||1)+bearing*drive*.13,.35+out[1]*.75+(sensed?.1:0))}:undefined});
 for(const a of world.agents){if(!a.dead&&sampleEnvironment(habitat,a.x,a.y).water){const bank=nearestLandPoint(a.x,a.y,320);if(bank){a.x=bank.x;a.y=bank.y;a.vx*=.12;a.vy*=.12;a.activity=null;a.waterTarget=null}}}if(!activeScenario||activeScenario.simulation.enabledFusionTopologies.includes("1A-parallel"))updateParallelFusion(world,dt,activeScenario?.simulation.fusionOptions);
 if(!activeScenario||activeScenario.simulation.enabledFusionTopologies.includes("1B-shared-trunk"))updateSharedTrunkFusion(world,dt,activeScenario?.simulation.fusionOptions);
 if(!activeScenario||activeScenario.simulation.enabledFusionTopologies.includes("2C-hierarchical"))updateHierarchicalFusion(world,dt,activeScenario?.simulation.fusionOptions);
 if(!activeScenario||activeScenario.simulation.enabledFusionTopologies.includes("4C-serial"))updateSerialFusion(world,dt,activeScenario?.simulation.fusionOptions);
 if(!activeScenario||activeScenario.simulation.enabledFusionTopologies.includes("7C-modular"))updateModularFusion(world,dt,activeScenario?.simulation.fusionOptions);
 const stopThreshold=activeScenario?.observation?.stopAfterFusionEvents;
 if(activeScenario&&Number.isFinite(stopThreshold)&&stopThreshold>0&&!scenarioAutoStopped&&(world.fusionEvents?.length||0)>=stopThreshold){scenarioAutoStopped=true;running=false;const pause=$("#pause");if(pause)pause.textContent="Resume";}
 const growthRate=Math.max(.25,Number(settings.growthRate)||2.5);
 for(const a of world.agents){if(!a.segmentAges?.length)a.segmentAges=Array.from({length:Math.max(1,a.segments||1)},(_,segment)=>Math.max(0,(a.age||0)-segment*420));else if(a.segmentAges.length<(a.segments||1))while(a.segmentAges.length<(a.segments||1))a.segmentAges.push(0);for(let segment=0;segment<a.segmentAges.length;segment++)a.segmentAges[segment]+=dt;if(!a.bornInitialized){a.bornInitialized=true;if(a.parents){a.segments=1;a.segmentAges=[0];seedCentipedeSprite(a);a.segmentTrail=[];a.growthAccumulator=0;a.kind="centipede";a.juvenileScale=a.juvenileScale??1;a.health=1;a.injury=0;a.dead=false;a.senses=[];a.thirst=.1;a.activity=null;a.attachedPrey=null;a.massScale=a.juvenileScale??1;a.mass=phenotype(a.traits).mass*a.massScale**3;a.baseMass=phenotype(a.traits).mass}}const key=JSON.stringify(a.traits);if(a.phenotypeKey!==key){a.phenotype=phenotype(a.traits);a.radius=a.phenotype.radius;a.baseMass=a.phenotype.mass;a.mass=a.baseMass*(a.juvenileScale??1)**3;a.massScale=a.juvenileScale??1;a.phenotypeKey=key;if(a.age===0){a.health=1;a.injury=0;a.dead=false}}a.juvenileScale=Math.min(1,(a.juvenileScale??1)+(dt*growthRate)/260);a.massScale=a.juvenileScale*(1+((a.segments||1)-1)*.035+Math.cbrt(Math.max(0,a.acquiredMass||0)/Math.max(.01,a.baseMass||1))*.18);a.mass=a.baseMass*a.massScale**3;}
 if(!activeScenario||activeScenario.simulation.enabledSystems?.combat===true)updateCombat(world,dt,{random:()=>randomWorld(world)});if(!activeScenario||activeScenario.simulation.enabledSystems?.needs===true)updateNeeds(dt)
 if(!activeScenario||activeScenario.simulation.enabledSystems?.climate===true)advanceEnvironment(habitat,dt);if(activeScenario)updateScenarioTides();
 const plantCap=activeScenario?900:550;
 if(!activeScenario||activeScenario.simulation.enabledSystems?.plants===true){
  for(const p of habitat.plants){const env=sampleEnvironment(habitat,p.x,p.y);p.currentDaylight=env.daylight;growPlant(p,env,dt*.45*growthRate,()=>randomWorld(world));const cycle=advancePlantPhenology(p,dt,habitat.dayLength);if(cycle.releaseSpores&&habitat.spores.length<4000){const genome=inheritPlantGenome(p.genome,p.genome,()=>randomWorld(world)),count=14+Math.floor(randomWorld(world)*14),wind=(randomWorld(world)-.5)*.12;for(let i=0;i<count&&habitat.spores.length<4000;i++){const angle=randomWorld(world)*Math.PI*2,speed=.035+randomWorld(world)*.19;habitat.spores.push({x:p.x+(randomWorld(world)-.5)*5,y:p.y+(randomWorld(world)-.5)*5,vx:Math.cos(angle)*speed+wind,vy:Math.sin(angle)*speed,age:0,genome,cloudId:p.id})}habitat.sporesReleased+=count}}
  for(const sp of habitat.spores){sp.x+=sp.vx*dt;sp.y+=sp.vy*dt;if(world.wrap){sp.x=(sp.x+worldW)%worldW;sp.y=(sp.y+worldH)%worldH}sp.vx=sp.vx*.9995+Math.sin((sp.cloudId||0)*.001+sp.age*.0002)*.0008;sp.vy=sp.vy*.9995;sp.age+=dt;if(sp.age>600&&randomWorld(world)<.00008*growthRate*dt){const env=sampleEnvironment(habitat,sp.x,sp.y);if(!env.water&&env.moisture>.32&&env.light>.12&&habitat.plants.length<plantCap){const seedling=germinatePlant((sp.x+worldW)%worldW,(sp.y+worldH)%worldH,sp.genome,()=>randomWorld(world)),sinceDawn=((habitat.clock-habitat.dayLength*.25)%habitat.dayLength+habitat.dayLength)%habitat.dayLength;seedling.phenologyTicks=sinceDawn<dt?0:habitat.dayLength-sinceDawn;seedling.energy=.45;habitat.plants.push(seedling);habitat.sporesGerminated++;sp.age=1e9}}}
  habitat.spores=habitat.spores.filter(s=>s.age<habitat.dayLength*2&&(world.wrap||(s.x>=0&&s.x<=worldW&&s.y>=0&&s.y<=worldH)));
  for(const p of habitat.plants){p.stage=classifyPlantStage(p);p.budCooldown=(p.budCooldown??90)-dt;if(p.stage==="mature"&&p.energy>.92&&p.budCooldown<=0&&randomWorld(world)<.0025*growthRate*dt&&habitat.plants.length<plantCap){const angle=randomWorld(world)*Math.PI*2,genome=inheritPlantGenome(p.genome,p.genome,()=>randomWorld(world));habitat.plants.push(germinatePlant((p.x+Math.cos(angle)*12+worldW)%worldW,(p.y+Math.sin(angle)*12+worldH)%worldH,genome,()=>randomWorld(world)));p.energy-=.12;p.budCooldown=90;habitat.asexualBuds++}}
  foragePlants();const plantContests=resolvePlantContests(world.agents,habitat.plants,dt,world.tick);world.plantConflicts=(world.plantConflicts||0)+plantContests.conflicts;if(plantContests.events.length){world.combatEvents=world.combatEvents||[];world.combatEvents.push(...plantContests.events);if(world.combatEvents.length>160)world.combatEvents.splice(0,world.combatEvents.length-160)}
  const plantCountBefore=habitat.plants.length;habitat.plants=habitat.plants.filter(p=>p.energy>.015&&p.age<(p.traits.longevity||1)*12*habitat.dayLength);habitat.plantDeaths+=plantCountBefore-habitat.plants.length;
 }
 for(const a of world.agents){if(a.dead)continue;const trail=a.segmentTrail||(a.segmentTrail=[]);if(!trail.length||Math.hypot(a.x-trail[0].x,a.y-trail[0].y)>=.5)trail.unshift({x:a.x,y:a.y});const bodyLength=Math.max(3,a.segments||1)*Math.max(1.5,(a.radius||2)*(a.massScale||1))*.59;let retained=0,keep=1;for(let i=1;i<trail.length;i++){retained+=Math.hypot(trail[i-1].x-trail[i].x,trail[i-1].y-trail[i].y);keep=i+1;if(retained>=bodyLength+bodyLength*.25)break}trail.length=Math.min(trail.length,keep,4096);const env=sampleEnvironment(habitat,a.x,a.y);if(a.activity==="drinking"&&env.water){a.thirst=Math.max(0,(a.thirst||0)-.025*dt);if(a.thirst<.08){a.activity=null;a.waterTarget=null}} }updateCentipedeBodies(world.agents,{width:world.width,height:world.height,tick:world.tick});updateSharedTrunkGeometry(world);
 if(Math.floor(world.tick/120)>Math.floor((world.tick-dt)/120))speciesState=assignSpecies(world.agents.filter(a=>a.neural&&!a.dead).map(a=>({id:a.id,genome:{neural:a.neural,traits:a.traits}})),{threshold:1.25,distance:organismCompatibilityDistance,previous:speciesState.species,nextSpeciesId:speciesState.nextSpeciesId});
 world.speciesCount=speciesState.species.length;recordHistory(history,world,{...habitat,sporeCount:habitat.spores?.length||0},habitat.plants);if(tab==="OBSERVATORY"&&obsSubTab==="ANALYSIS"&&panel.classList.contains("open"))drawHistoryCharts();
 }}draw();requestAnimationFrame(loop)}
function updateNeeds(dt){
 const living=world.agents.filter(a=>!a.dead),agentGrid=buildSpatialGrid(living,96);
 for(const a of living){a.thirst=Math.min(1.5,(a.thirst??.25)+settings.thirstRate*dt);if(a.activity==="drinking"&&sampleEnvironment(habitat,a.x,a.y).water){a.thirst=Math.max(0,a.thirst-.012*dt);a.energy=Math.min(2.8,a.energy+.0004*dt)}}
 let coldStressTotal=0;
 for(const a of living){const local=sampleEnvironment(habitat,a.x,a.y),near=gridNearby(agentGrid,a.x,a.y,72).filter(b=>b!==a&&Math.hypot(b.x-a.x,b.y-a.y)<72).length;coldStressTotal+=applyThermalStress(a,local,near,dt,settings)}
 world.socialGroups=living.filter(a=>a.activity==="huddling").length;
 world.meanColdStress=living.length?coldStressTotal/living.length:0;
}
function foragePlants(){let bites=0,intake=0;const growthRate=Math.max(.25,Number(settings.growthRate)||2.5),plantById=new Map(habitat.plants.map((p,i)=>[-(p.id||i+1),p]));for(const a of world.agents){a.feedPulse=Math.max(0,(a.feedPulse||0)-.012);if(a.dead||a.activity!=="feeding"||a.energy>=2.8)continue;const target=plantById.get(a.activityTarget),node=target?.nodes.find(n=>n.id===a.activityNodeTarget);if(!target||!node)continue;const fruit=node.fruit?.food>.015;node.food=node.food??(fruit?node.fruit.food:1);const x=target.x+node.x*1.8,y=target.y+node.y*1.8,d=Math.hypot(x-a.x,y-a.y);if(d>(a.radius||3)+Math.max(1.5,target.traits.leafSize*1.05))continue;const bite=Math.min((fruit?.28:.085)*settings.foodAbundance,node.food,Math.max(.08,2.8-a.energy+.15));if(bite<=0)continue;node.food-=bite;target.energy=Math.max(0,target.energy-bite*.12);const nutrition=bite*(fruit?3.8:1.45);a.energy=Math.min(2.8,a.energy+nutrition);if(fruit){node.fruit.food=Math.max(0,node.fruit.food-bite);if(node.fruit.food<=.015)node.fruit=null}a.feedProgress=(a.feedProgress||0)+bite;if(node.food<=.015){const children=new Set(target.nodes.map(n=>n.parent));if(!children.has(node.id))target.nodes=target.nodes.filter(n=>n!==node)}if(a.feedProgress>=1){a.feedProgress-=1;a.feedPulse=1}a.growthAccumulator=(a.growthAccumulator||0)+nutrition;const segCost=.12/(Math.max(.35,a.traits.segmentGrowth||1)*growthRate);while(a.growthAccumulator>=segCost&&(a.segments||1)<128){a.growthAccumulator-=segCost;a.segments=(a.segments||1)+1;(a.segmentAges||(a.segmentAges=[Math.max(0,a.age||0)])).push(0);a.massScale=(a.juvenileScale??1)*(1+(a.segments-1)*.035+Math.cbrt(Math.max(0,a.acquiredMass||0)/Math.max(.01,a.baseMass||1))*.18)}bites++;intake+=nutrition}world.totalGrazing=(world.totalGrazing||0)+bites;world.totalPlantIntake=(world.totalPlantIntake||0)+intake;return bites}
function sampleMoisture(x,y){return sampleEnvironment(habitat,x,y).moisture}requestAnimationFrame(loop);
