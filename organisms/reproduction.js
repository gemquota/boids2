// Behaviour-driven sexual reproduction: mate choice, courtship, gestation and parental care.
import { requestCombatIntent } from "./combat.js";
import { createKinshipIndex } from "./kinship.js";
import { speciesSharedFitness } from "./selection.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=(a)=>a&&!a.dead;
// Capture the sire at conception so gestation is not genetically rewritten if he dies
// or his live state changes before birth. Neural genomes are immutable in the runtime.
const snapshotParent=(a)=>({id:a.id,traits:{...(a.traits||{})},genome:a.genome||"",neural:a.neural||null,fitness:a.fitness,energy:a.energy,parents:[...(a.parents||[])],morphology:a.morphology??null});
const adult=(a)=>living(a)&&a.age>=(a.traits?.maturity??1)*900&&a.age<18000&&a.energy>1.02&&(a.health??1)>.4;
const clearPair=(a,b)=>{if(a){a.matePartner=null;a.courtshipProgress=0;a.matePairTicks=0;a.reproductiveTarget=null;a.reproductiveState=null}if(b?.matePartner===a?.id){b.matePartner=null;b.courtshipProgress=0;b.matePairTicks=0;b.reproductiveTarget=null;b.reproductiveState=null}};
export function updateReproduction(world,dt=1,{maxPopulation=800,birthInterval=48,broodSize=1,random=Math.random,inheritTraits=(a)=>({...a}),inheritOrganism=()=>({}),environmentAt=null,findBirthSite=null,maxKinship=0.0625,selectionScore=null,expressTraits=null,pairingTimeout=1800,mateSearchRadius=260,enabled=true}={}){
 if(!enabled)return{births:0,pregnancies:0,courting:0};
 const agents=world.agents.filter(living),byId=new Map(agents.map(a=>[a.id,a])),kinship=createKinshipIndex(world.agents);
 let births=0;
 // Gestation progresses independently of the mating search. Developing offspring cost energy.
 for(const mother of agents){
  if(!mother.pregnancy)continue;
  const pregnancy=mother.pregnancy;
  mother.energy-=.00018*dt;
  pregnancy.remaining-=dt;
  mother.reproductiveState="gestating";
  const livingFather=byId.get(pregnancy.fatherId);
  const father=pregnancy.fatherSnapshot||livingFather;
  if(pregnancy.remaining>0)continue;
  if(mother.energy<.3){mother.pregnancy=null;mother.reproductiveState=null;mother.reproductiveCooldown=900;continue}
  const count=Math.max(1,Math.min(12,pregnancy.clutchSize||1));let litter=0;
  for(let i=0;i<count&&world.agents.filter(living).length<maxPopulation;i++){
   const angle=random()*Math.PI*2,r=5+random()*8,inherited=inheritOrganism(mother,father||mother)||{},baseTraits=inheritTraits(mother.traits||{},father?.traits||mother.traits||{}),site=findBirthSite?.(mother,random)||mother,environment=environmentAt?.(site)||environmentAt?.(mother)||{},expressionContext={temperature:clamp((Number(environment.temperature)||0)*2-1,-1,1),light:clamp((Number(environment.daylight)||0)*2-1,-1,1),moisture:clamp((Number(environment.moisture)||0)*2-1,-1,1),nutrients:clamp((Number(environment.nutrients??environment.food)||0)*2-1,-1,1),stress:clamp(Number(mother.stress??mother.coldStress??0),-1,1),development:-1},traits=expressTraits?expressTraits(inherited.genome,baseTraits,expressionContext):baseTraits;
   const child={...mother,...inherited,id:world.nextId++,x:clamp(site.x+Math.cos(angle)*r,0,world.width),y:clamp(site.y+Math.sin(angle)*r,0,world.height),vx:mother.vx*.35+Math.cos(angle)*.12,vy:mother.vy*.35+Math.sin(angle)*.12,energy:.62,age:0,traits,parents:[mother.id,father?.id??mother.id],motherId:mother.id,fatherId:father?.id??mother.id,inbreedingCoefficient:pregnancy.inbreedingCoefficient??kinship.coefficient(mother,father||mother),sex:random()<.5?"female":"male",pregnancy:null,matePartner:null,courtshipProgress:0,reproductiveTarget:null,reproductiveState:"juvenile",reproductiveCooldown:0,careUntil:1100,juvenileScale:.4,massScale:.4,bornInitialized:false,activity:null,activityTarget:null,activityNodeTarget:null};
   world.agents.push(child);births++;litter++;
  }
  mother.energy=Math.max(0,mother.energy-.12);
  mother.pregnancy=null;mother.reproductiveState="parent";const recoveryRate=Math.max(.35,Number(mother.traits?.fertility??1));mother.reproductiveCooldown=(birthInterval*45.833333)/recoveryRate;
  if(livingFather){livingFather.reproductiveState="parent";livingFather.reproductiveCooldown=(birthInterval*45.833333)/Math.max(.35,Number(livingFather.traits?.fertility??1))}
  world.births=(world.births||0)+litter;
 }
 const current=world.agents.filter(living),currentById=new Map(current.map(a=>[a.id,a]));
 // Mate discovery is spatially bounded. Preserve world-array order within each query so
 // seeded tie-breaking remains reproducible when the index is enabled.
 const mateRadius=Math.max(1,Number(mateSearchRadius)||260),mateCellSize=Math.max(32,mateRadius),mateGrid=new Map(),mateOrder=new Map(),mateCellReach=Math.ceil(mateRadius/mateCellSize);
 for(let i=0;i<current.length;i++){
  const agent=current[i],gx=Math.floor(agent.x/mateCellSize),gy=Math.floor(agent.y/mateCellSize),key=gx+":"+gy;
  mateOrder.set(agent.id,i);if(!mateGrid.has(key))mateGrid.set(key,[]);mateGrid.get(key).push(agent);
 }
 const mateCandidates=(agent)=>{
  const gx=Math.floor(agent.x/mateCellSize),gy=Math.floor(agent.y/mateCellSize),found=[];
  for(let y=gy-mateCellReach;y<=gy+mateCellReach;y++)for(let x=gx-mateCellReach;x<=gx+mateCellReach;x++)for(const candidate of mateGrid.get(x+":"+y)||[])found.push(candidate);
  found.sort((a,b)=>mateOrder.get(a.id)-mateOrder.get(b.id));return found;
 };
 for(const agent of current)agent.matingConflictCooldown=Math.max(0,(agent.matingConflictCooldown||0)-dt);
 // Young organisms receive a small, explicit energy subsidy from nearby parents.
 for(const child of current){
  if(!(child.age<(child.careUntil??0))||!child.parents)continue;
  const caregivers=child.parents.map(id=>currentById.get(id)).filter(p=>p&&distance(p,child)<105&&p.energy>.45);
  if(caregivers.length){const careDrive=caregivers.reduce((n,p)=>n+(p.traits?.parentalCare??.8),0)/caregivers.length;const care=Math.min(.00022*dt*clamp(careDrive,0,2),caregivers.reduce((n,p)=>n+Math.max(0,p.energy-.4)*.00008*dt*clamp(p.traits?.parentalCare??.8,0,2),0));child.energy=Math.min(1.5,child.energy+care);for(const p of caregivers)p.energy-=care/caregivers.length*.35;child.parentalCare=clamp((child.parentalCare||0)+.001*dt,0,1)}
  else child.parentalCare=Math.max(0,(child.parentalCare||0)-.0007*dt);
 }
 // Expire invalid pairings and find nearby, unrelated, opposite-sex partners.
 for(const a of current){
  a.reproductiveCooldown=Math.max(0,(a.reproductiveCooldown||0)-dt);
  if(a.pregnancy)continue;
  if(!adult(a)||a.reproductiveCooldown>0){if(a.matePartner!=null)clearPair(a,currentById.get(a.matePartner));continue}
  const partner=currentById.get(a.matePartner);
  if(partner&&(!adult(partner)||partner.sex===a.sex||partner.pregnancy||partner.matePartner!==a.id)){clearPair(a,partner)}
  if(a.matePartner!=null)continue;
  let best=null,bestScore=-Infinity;
  for(const b of mateCandidates(a)){
   if(b===a||b.matePartner!=null||b.pregnancy||b.sex===a.sex||!adult(b)||b.reproductiveCooldown>0)continue;
   if(a.parents?.includes(b.id)||b.parents?.includes(a.id)||(a.parents||[]).some(id=>(b.parents||[]).includes(id)))continue;
   if(kinship.coefficient(a,b)>=maxKinship){world.kinshipRejections=(world.kinshipRejections||0)+1;continue;}
   const d=distance(a,b);if(d>mateRadius)continue;
   const climateA=environmentAt?.(a),climateB=environmentAt?.(b);if((a.traits?.seasonality??0)>.5&&(climateA?.temperature??1)<.38)continue;if((b.traits?.seasonality??0)>.5&&(climateB?.temperature??1)<.38)continue;const attraction=(a.traits?.sexDrive??1)*(b.traits?.sexDrive??1)*(b.traits?.fertility??1);
   const sharedFitness=selectionScore?Math.max(0,Number(selectionScore(b))||0):(world.speciesState?speciesSharedFitness(b,world.speciesState,{models:["natural"]}):1);const score=attraction*sharedFitness/(1+d/70)+(random()-.5)*.04;
   if(score>bestScore){best=b;bestScore=score}
  }
  if(best){a.matePartner=best.id;best.matePartner=a.id;a.courtshipProgress=0;best.courtshipProgress=0;a.matePairTicks=0;best.matePairTicks=0;a.reproductiveState="seeking";best.reproductiveState="seeking"}
 }
 // Partners approach and court. Mating requires sustained close contact, not a timer that births organisms.
 for(const a of current){
  if(a.matePartner==null||a.pregnancy||a.id>a.matePartner)continue;
  const b=currentById.get(a.matePartner);if(!b||b.matePartner!==a.id)continue;
  const d=distance(a,b);
  a.matePairTicks=(a.matePairTicks||0)+dt;b.matePairTicks=a.matePairTicks;
  if(a.matePairTicks>pairingTimeout){clearPair(a,b);continue}
  // A nearby same-sex rival can contest access to an actively courting partner.
  // Conflict is explicit and time-bounded; it does not change mate eligibility or imply predation.
  if(d<=42&&a.matingConflictCooldown<=0){
   const rival=current.find(candidate=>candidate.id!==a.id&&candidate.id!==b.id&&candidate.sex===a.sex&&!candidate.pregnancy&&candidate.matePartner==null&&adult(candidate)&&candidate.matingConflictCooldown<=0&&(Number(candidate.traits?.aggression)||0)>.48&&(Number(a.traits?.aggression)||0)>.48&&distance(candidate,a)<34&&distance(candidate,b)<48);
   if(rival){
    requestCombatIntent(rival,a,"mating",world.tick,36);
    if((Number(a.traits?.aggression)||0)>.62)requestCombatIntent(a,rival,"mating",world.tick,36);
    rival.matingConflictCooldown=90;a.matingConflictCooldown=90;
   }
  }
  if(d>22){a.reproductiveTarget=b.id;b.reproductiveTarget=a.id;a.reproductiveState="courtship";b.reproductiveState="courtship";a.courtshipProgress=Math.max(0,(a.courtshipProgress||0)-dt*.15);b.courtshipProgress=a.courtshipProgress;continue}
  a.reproductiveTarget=null;b.reproductiveTarget=null;
  const courtshipDuration=180/Math.max(.4,((a.traits?.courtship??1)+(b.traits?.courtship??1))*.5);const progress=Math.min(courtshipDuration,(Math.min(a.courtshipProgress||0,b.courtshipProgress||0)+dt));
  a.courtshipProgress=progress;b.courtshipProgress=progress;a.reproductiveState="courting";b.reproductiveState="courting";
  if(progress<courtshipDuration)continue;
  const mother=a.sex==="female"?a:b,father=mother===a?b:a;
  if(mother.pregnancy||father.pregnancy||mother.energy<.5||father.energy<.5){clearPair(a,b);continue}
  const fertility=(Number(mother.traits?.fertility??1)+Number(father.traits?.fertility??1))*.5;
  const gestationScale=clamp(mother.traits?.gestation??1,.5,2);
  const clutchSize=Math.round(clamp(broodSize*(Number(mother.traits?.clutchSize??1.35)/1.35),1,12));
  mother.energy-=.13;father.energy-=.09;
  mother.pregnancy={fatherId:father.id,fatherSnapshot:snapshotParent(father),inbreedingCoefficient:kinship.coefficient(mother,father),remaining:Math.max(240,900*gestationScale/Math.max(.65,fertility*.5+.5)),clutchSize};
  mother.reproductiveState="gestating";father.reproductiveState="mated";
  mother.matePartner=null;father.matePartner=null;mother.reproductiveTarget=null;father.reproductiveTarget=null;
  mother.courtshipProgress=0;father.courtshipProgress=0;mother.matePairTicks=0;father.matePairTicks=0;const breedingRate=Math.max(.35,(Number(mother.traits?.fertility??1)+Number(father.traits?.fertility??1))*.5);mother.reproductiveCooldown=(birthInterval*37.5)/breedingRate;father.reproductiveCooldown=(birthInterval*37.5)/breedingRate;
 }
 const courting=current.filter(a=>a.reproductiveState==="seeking"||a.reproductiveState==="courtship"||a.reproductiveState==="courting").length;
 return{births,pregnancies:current.filter(a=>a.pregnancy).length,courting};
}
