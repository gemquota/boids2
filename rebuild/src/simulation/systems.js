import {SEGMENTS} from "../organisms/model.js";
import {createSpatialGrid} from "../world/spatial-grid.js";
import {evaluateController} from "../neural/controller.js";
import {rebuildSpeciesCounts} from "../evolution/species.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createSystems(state){
 const {world,organisms:o,plants:p}=state;
 const organismGrid=createSpatialGrid(world.width,world.height,8,o.capacity),plantGrid=createSpatialGrid(world.width,world.height,8,p.capacity);
 const neuralInputs=new Float32Array(4),neuralOutput=new Float32Array(2);
 return {step(dt,tick){
  const w=state.world,seconds=dt,org=o,veg=p;
  organismGrid.rebuild(org.x,org.y,org.active,org.count);plantGrid.rebuild(veg.x,veg.y,veg.active,veg.count);
  for(let i=0;i<org.count;i++)if(org.active[i]){
   let food=-1,foodD=1e9,fx=0,fy=0,near=0,crowd=0;
   plantGrid.visit(org.x[i],org.y[i],org.perception[i],(j,dx,dy)=>{near++;const d=dx*dx+dy*dy;if(veg.biomass[j]>.12&&d<foodD){foodD=d;food=j;fx=dx;fy=dy;}});
   let ax=0,ay=0;
   if(food>=0){const d=Math.sqrt(foodD)||1;ax=fx/d*1.8;ay=fy/d*1.8;if(foodD<1.2&&veg.biomass[food]>.02){const bite=Math.min(.075*seconds*30,veg.biomass[food]);veg.biomass[food]-=bite;org.energy[i]+=bite*5.5;}}
   else {const phase=(i*12.9898+tick*.071+state.seed*.00001),wander=Math.sin(phase);ax=Math.cos(phase*.73)*.35;ay=wander*.35;}
   organismGrid.visit(org.x[i],org.y[i],2.2,(j,dx,dy)=>{if(j!==i){const d2=dx*dx+dy*dy+.05;ax-=dx/d2*.025;ay-=dy/d2*.025;crowd++;}});
   if(state.settings.systems.neural){const d=Math.sqrt(foodD)||1;neuralInputs[0]=food>=0?fx/d:0;neuralInputs[1]=food>=0?fy/d:0;neuralInputs[2]=clamp(org.energy[i]/100,0,1);neuralInputs[3]=clamp(crowd/5,0,1);evaluateController(org.controllers,neuralInputs,neuralOutput,i*10);ax=ax*.72+neuralOutput[0]*.42;ay=ay*.72+neuralOutput[1]*.42;}
   org.vx[i]=clamp(org.vx[i]+ax*seconds,-org.speed[i],org.speed[i]);org.vy[i]=clamp(org.vy[i]+ay*seconds,-org.speed[i],org.speed[i]);
   const drag=Math.pow(.88,seconds*30);org.vx[i]*=drag;org.vy[i]*=drag;
   const nx=org.x[i]+org.vx[i]*seconds,ny=org.y[i]+org.vy[i]*seconds;
   org.x[i]=clamp(nx,1,w.width-1);org.y[i]=clamp(ny,1,w.height-1);
   const base=i*SEGMENTS*2;org.segments[base]=org.x[i];org.segments[base+1]=org.y[i];
   for(let s=1;s<SEGMENTS;s++){const k=base+s*2,prev=k-2,dx=org.segments[prev]-org.segments[k],dy=org.segments[prev+1]-org.segments[k+1],d=Math.hypot(dx,dy)||1;org.segments[k]+=dx/d*(d-1.05)*.72;org.segments[k+1]+=dy/d*(d-1.05)*.72;org.segmentAge[i*SEGMENTS+s]+=seconds;}
   const movement=Math.hypot(org.vx[i],org.vy[i]),metabolism=org.genomes[i*8+2]||1;org.energy[i]-=(.012*metabolism+movement*.018+near*.00015)*seconds*30;org.hydration[i]=Math.max(0,org.hydration[i]-.0008*seconds*30);org.age[i]+=seconds;
   if(org.hydration[i]<.25)org.health[i]-=.0015*seconds*30;
   if(org.energy[i]<=0)org.health[i]-=.0025*seconds*30;
   if(org.health[i]<=0||org.age[i]>3600){org.active[i]=0;org.deaths++;state.ecology.detritus+=org.mass[i]*1.2;}
  }
  for(let i=0;i<veg.count;i++)if(veg.active[i]){
   const cell=Math.max(0,Math.min(w.width*w.height-1,Math.floor(veg.y[i])*w.width+Math.floor(veg.x[i]))),soil=w.nutrients[cell],moisture=w.moisture[cell],light=w.temperature[cell],potential=veg.growth[i]*(.2+moisture*.8)*(.3+light*.7)*seconds*30;
   const growth=Math.min(potential,soil*.018,veg.maxBiomass[i]-veg.biomass[i]);veg.biomass[i]+=Math.max(0,growth);w.nutrients[cell]=Math.max(0,soil-growth*.8);veg.age[i]+=seconds;if(veg.biomass[i]<.01&&veg.age[i]>30)veg.active[i]=0;
  }
  state.ecology.detritus=Math.max(0,state.ecology.detritus-.0007*seconds*30);
  state.ecology.plantBiomass=0;for(let i=0;i<veg.count;i++)if(veg.active[i])state.ecology.plantBiomass+=veg.biomass[i];
  state.ecology.livingBiomass=0;for(let i=0;i<org.count;i++)if(org.active[i])state.ecology.livingBiomass+=org.mass[i];
  rebuildSpeciesCounts(state.species,org);
  state.metrics.spatialQueries+=org.count*2;state.tick++;state.metrics.steps++;state.simulatedSeconds=(state.simulatedSeconds||0)+seconds;
 }};
}
