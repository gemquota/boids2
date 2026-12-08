// Heritable modular plant development: typed chromosome, regulatory expression, morphology and spore dispersal.
import{encodeChromosome,decodeChromosome,mutateChromosome}from"./genome.js";
export const PLANT_TRAITS=Object.freeze(["growth","branching","rooting","shadeTolerance","droughtTolerance","sporeRate","dispersal","longevity","waterAffinity","lightAffinity","pigment","leafSize"]);
const defaults={growth:.8,branching:.5,rooting:.7,shadeTolerance:.4,droughtTolerance:.5,sporeRate:.35,dispersal:.6,longevity:1,waterAffinity:.7,lightAffinity:.7,pigment:145,leafSize:.7};
const regulatoryTargets=Object.freeze([0,1,2,5,8,9]);
export function createPlantGenome(random=Math.random,source=null){
 const traits={};for(const k of PLANT_TRAITS){const base=source?.traits?.[k]??defaults[k];traits[k]=k==="pigment"?Math.max(0,Math.min(360,base+(random()-.5)*28)):Math.max(.05,Math.min(2,base+(random()-.5)*.24))}
 const genes=PLANT_TRAITS.map((name,locus)=>({type:"trait",locus,name,value:traits[name]}));
 for(const target of regulatoryTargets)genes.push({type:"regulator",locus:PLANT_TRAITS.length+target,target,value:(random()-.5)*.5});
 return{version:1,traits,chromosome:encodeChromosome(genes),regulators:genes.filter(g=>g.type==="regulator"),nodes:[],spores:0};
}
export function inheritPlantGenome(a,b,random=Math.random){
 const A=decodeChromosome(a.chromosome),B=new Map(decodeChromosome(b.chromosome).map(g=>[g.type+":"+g.locus,g]));
 const genes=A.map(g=>{const mate=B.get(g.type+":"+g.locus),value=mate&&random()<.5?mate.value:g.value,mutated=random()<.09?value+(random()-.5)*(g.type==="trait"&&g.name==="pigment"?24:.22):value;return g.type==="trait"?{...g,value:g.name==="pigment"?Math.max(0,Math.min(360,mutated)):Math.max(.05,Math.min(2,mutated))}:{...g,value:Math.max(-1,Math.min(1,mutated))}});
 const chromosome=mutateChromosome(encodeChromosome(genes),{rate:.015,random}),expressed=decodeChromosome(chromosome),traits={...defaults};
 for(const g of expressed)if(g.type==="trait"&&PLANT_TRAITS.includes(g.name))traits[g.name]=g.value;
 return{version:1,traits,chromosome,regulators:expressed.filter(g=>g.type==="regulator"),nodes:[],spores:0};
}
export function germinatePlant(x,y,genome,random=Math.random){
 return{id:Math.floor(random()*0x7fffffff),x,y,age:0,energy:.45,health:1,genome,traits:genome.traits,nodes:[{id:0,parent:null,x:0,y:0,length:2,angle:-Math.PI/2,age:0,order:0}],nextNodeId:1,sporeCooldown:120,kind:"plant"};
}
export function growPlant(plant,environment,dt=1,random=Math.random){
 plant.nodes=Array.isArray(plant.nodes)?plant.nodes.filter(node=>node&&Number.isFinite(node.id)):[];
 if(!plant.nodes.length){plant.nodes=[{id:0,parent:null,x:0,y:0,length:2,angle:-Math.PI/2,age:0,order:0}];plant.nextNodeId=Math.max(1,Number(plant.nextNodeId)||1)}
 else if(!Number.isFinite(plant.nextNodeId))plant.nextNodeId=Math.max(...plant.nodes.map(node=>node.id))+1;
 const t=plant.traits||defaults,reg=(plant.genome?.regulators||[]),regulate=i=>Math.max(.2,1+(reg.find(g=>g.target===i)?.value||0)),light=environment.light??.5,water=environment.moisture??.5,temp=environment.temperature??.5,nutrients=environment.nutrients??.5;
 const waterFit=Math.max(.05,1-Math.abs(water-t.waterAffinity)*.9+t.rooting*(1-water)*.18),lightFit=Math.max(.05,1-Math.abs(light-t.lightAffinity)*.9+(1-light)*t.shadeTolerance*.35),stress=Math.max(0,.22-water*t.droughtTolerance*.5);
 const gain=Math.max(0,t.growth*regulate(0)*.00135*waterFit*lightFit*(.35+nutrients)*Math.max(.1,1-Math.abs(temp-.55)))*dt;
 plant.energy=Math.max(0,Math.min(1.5,(plant.energy||0)+gain-stress*.0006*dt));plant.age+=dt;plant.sporeCooldown-=dt;
 for(const node of plant.nodes)node.age=(node.age||0)+dt;
 const cap=Math.min(72,5+Math.floor(plant.energy*24*t.branching*regulate(1)));
 if(plant.energy>.52&&plant.nodes.length<cap&&random()<Math.min(.9,gain*55+(.0004*t.branching*regulate(1)))*dt){
  const childCounts=new Map();for(const node of plant.nodes)if(node.parent!=null)childCounts.set(node.parent,(childCounts.get(node.parent)||0)+1);const parents=plant.nodes.filter(parent=>(childCounts.get(parent.id)||0)<6);
  const parentPool=parents.length?parents:plant.nodes;
  const parentIndex=Math.min(parentPool.length-1,Math.max(0,Math.floor((Number(random())||0)*parentPool.length)));
  const parent=parentPool[parentIndex]||plant.nodes[0];
  if(!parent||!Number.isFinite(parent.id))return{spores:0,stress,biomass:0};
  const occupied=new Set(plant.nodes.filter(node=>node.parent===parent.id).map(node=>node.direction));
  const available=[0,1,2,3,4,5].filter(direction=>!occupied.has(direction));
  if(available.length){
   const direction=available[Math.floor(random()*available.length)],angle=direction*Math.PI/3,length=2.8+t.growth*5;
   plant.nodes.push({id:plant.nextNodeId++,parent:parent.id,x:(Number(parent.x)||0)+Math.cos(angle)*length,y:(Number(parent.y)||0)+Math.sin(angle)*length,length,angle,direction,age:0,order:(Number(parent.order)||0)+1,fruit:random()<.035?{food:.22,energy:3.8}:null});
   plant.energy-=.012;
  }
 }
 return{spores:0,stress,biomass:plant.nodes.reduce((n,node)=>n+node.length*.015,0)};
}

export function classifyPlantStage(plant){
 const age=plant.age||0,life=(plant.traits?.longevity||1)*12*14400;
 if(age<100)return"seedling";
 if(age<650)return"juvenile";
 if(age>life*.76)return"senescent";
 return"mature";
}

const clampPhenology=(value,min,max)=>Math.max(min,Math.min(max,value));
export function advancePlantPhenology(plant,dt=1,dayLength=28800){
 const length=Math.max(1,Number(dayLength)||28800),before=plant.phenologyTicks||0;
 plant.phenologyTicks=before+Math.max(0,dt);
 const cycle=length*8,previousCycle=Math.floor(before/cycle),currentCycle=Math.floor(plant.phenologyTicks/cycle);
 const cycleTick=plant.phenologyTicks%cycle,day=Math.floor(cycleTick/length),dayProgress=(cycleTick%length)/length;
 const releaseSpores=currentCycle>previousCycle;
 plant.phenologyCycle=currentCycle;plant.phenologyDay=day;plant.phenologyProgress=dayProgress;
 if(releaseSpores)plant.lastSporeCycle=currentCycle;
 return plantPhenology(plant,length,releaseSpores);
}
export function plantPhenology(plant,dayLength=28800,releaseSpores=false){
 const length=Math.max(1,Number(dayLength)||28800),cycle=(plant.phenologyTicks||0)%(length*8);
 const day=Math.floor(cycle/length),progress=(cycle%length)/length;
 const base=clampPhenology(Number(plant.traits?.pigment??145),0,360);
 const bloom=clampPhenology(cycle/(length*6),0,1),hue=(base+(28-base)*bloom+360)%360;
 const tubeProgress=day<6?0:day===6?progress:1;
 const daylight=clampPhenology(Number(plant.currentDaylight??.5),0,1);
 const glow=day===6?clampPhenology((.28-daylight)/.28,0,1)*tubeProgress:0;
 return{day,progress,hue,bloom,tubeProgress,glow,releaseSpores};
}
