// Boids Core: deterministic flock dynamics. No organism or laboratory imports.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function extension(world,fn,args,fallback){if(typeof fn!=="function")return fallback;try{return fn(...args)??fallback}catch{world.extensionErrors=(world.extensionErrors||0)+1;return fallback}}
export function randomWorld(world){world.state=(Math.imul(world.state,1664525)+1013904223)>>>0;return world.state/4294967296}
export function createWorld(width,height,count=500,seed=7){const world={width,height,agents:[],seed:seed>>>0,state:seed>>>0,tick:0,nextId:count,births:0,deaths:0,extensionErrors:0};for(let i=0;i<count;i++){const a=randomWorld(world)*Math.PI*2,s=.65+randomWorld(world)*.7;world.agents.push({id:i,x:randomWorld(world)*width,y:randomWorld(world)*height,vx:Math.cos(a)*s,vy:Math.sin(a)*s,energy:.9+randomWorld(world)*.3,age:0,traits:{speed:.8+randomWorld(world)*.4,perception:.8+randomWorld(world)*.4,metabolism:.8+randomWorld(world)*.4,fertility:.8+randomWorld(world)*.4,hue:155+randomWorld(world)*85,segmentGrowth:.8+randomWorld(world)*.4}})}return world}
export function resizeWorld(world,width,height){const sx=width/world.width,sy=height/world.height;world.width=width;world.height=height;for(const a of world.agents){a.x*=sx;a.y*=sy}}
const agentView=a=>Object.freeze({id:a.id,x:a.x,y:a.y,vx:a.vx,vy:a.vy,energy:a.energy,age:a.age,traits:Object.freeze({...a.traits}),genome:a.genome,neural:a.neural,fitness:a.fitness,survival:a.survival,mateAttractiveness:a.mateAttractiveness,strategy:a.strategy,groupId:a.groupId,directFitness:a.directFitness,relatedSuccess:a.relatedSuccess,health:a.health,injury:a.injury,dead:a.dead,mass:a.mass,radius:a.radius,senses:a.senses,parents:a.parents,activity:a.activity,activityTarget:a.activityTarget,waterTarget:a.waterTarget,thirst:a.thirst,nesting:a.nesting,feedProgress:a.feedProgress,feedPulse:a.feedPulse,activityNodeTarget:a.activityNodeTarget,bodyHeat:a.bodyHeat,coldStress:a.coldStress});
export function stepWorld(world,dt=1,settings={}){const{width,height,agents}=world,cell=80,cols=Math.max(1,Math.ceil(width/cell)),rows=Math.max(1,Math.ceil(height/cell)),grid=new Map();for(const a of agents){const k=Math.floor(a.x/cell)+","+Math.floor(a.y/cell);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(a)}const next=[],p=settings.perception??68,sep=settings.separation??24,align=settings.alignment??.035,cohesion=settings.cohesion??.00055,separate=settings.separationForce??.035;
for(const a of agents){if(a.dead){if(a.consumedBy===-1)continue;next.push({...a,vx:0,vy:0});continue}const cx=Math.floor(a.x/cell),cy=Math.floor(a.y/cell);let ax=0,ay=0,px=0,py=0,sx=0,sy=0,n=0,sn=0;const visited=new Set();for(let gy=cy-1;gy<=cy+1;gy++)for(let gx=cx-1;gx<=cx+1;gx++){if(gx<0||gy<0||gx>=cols||gy>=rows)continue;const key=gx+","+gy;if(visited.has(key))continue;visited.add(key);for(const b of(grid.get(key)||[])){if(a===b)continue;let dx=b.x-a.x,dy=b.y-a.y;const d2=dx*dx+dy*dy;if(d2>p*p)continue;ax+=b.vx;ay+=b.vy;px+=dx;py+=dy;n++;if(d2<sep*sep){sx-=dx/(d2+8);sy-=dy/(d2+8);sn++}}}
let vx=a.vx,vy=a.vy;if(n){vx+=(ax/n-vx)*align+(px/n)*cohesion;vy+=(ay/n-vy)*align+(py/n)*cohesion}if(sn){vx+=sx*separate;vy+=sy*separate}if(a.spin){const spin=Math.max(-.22,Math.min(.22,a.spin))*dt,c=Math.cos(spin),s=Math.sin(spin),rotated=vx*c-vy*s;vy=vx*s+vy*c;vx=rotated;a.spin*=Math.pow(.86,dt);if(Math.abs(a.spin)<.0001)a.spin=0}
// A tiny deterministic heading perturbation prevents symmetric groups from freezing.
const wander=Math.sin(world.tick*.021+a.id*2.399963229728653)*.006,wc=Math.cos(wander),ws=Math.sin(wander),wvx=vx*wc-vy*ws;vy=vx*ws+vy*wc;vx=wvx;
let thrust=1,activity=a.activity,view=null;if(settings.behaviour){view=agentView(a);const control=extension(world,settings.behaviour,[view,Object.freeze({neighbours:n,meanVx:n?ax/n:0,meanVy:n?ay/n:0})],null);if(control){const desiredHeading=Number(control.turn)||0,currentHeading=Math.atan2(vy,vx),headingError=Math.atan2(Math.sin(desiredHeading-currentHeading),Math.cos(desiredHeading-currentHeading)),turnLimit=(settings.maxTurnRate??.12)*Math.max(.25,a.traits.maneuverability||1)*dt,turnDelta=clamp(headingError,-turnLimit,turnLimit),heading=currentHeading+turnDelta,speedBeforeTurn=Math.hypot(vx,vy);vx=Math.cos(heading)*speedBeforeTurn;vy=Math.sin(heading)*speedBeforeTurn;thrust=clamp(Number(control.thrust??1),0,1.75);activity=Object.prototype.hasOwnProperty.call(control,"activity")?control.activity:activity;if(Object.prototype.hasOwnProperty.call(control,"activityTarget"))a.activityTarget=control.activityTarget;if(Object.prototype.hasOwnProperty.call(control,"activityNodeTarget"))a.activityNodeTarget=control.activityNodeTarget;if(Object.prototype.hasOwnProperty.call(control,"waterTarget"))a.waterTarget=control.waterTarget;if(Object.prototype.hasOwnProperty.call(control,"thirst"))a.thirst=control.thirst;if(Object.prototype.hasOwnProperty.call(control,"nesting"))a.nesting=control.nesting;if(control.stop){vx=0;vy=0;thrust=0}}}const ceiling=settings.maxSpeed??1.65,max=Math.min(ceiling,ceiling*(a.traits.speed||1)*thrust*Math.max(.25,1-(a.injury||0)*.55));let mag=Math.hypot(vx,vy);if(mag<1e-5){const heading=((a.id*2.399963229728653+world.tick*.017)%(Math.PI*2));vx=Math.cos(heading);vy=Math.sin(heading);mag=1}if(thrust>0){vx=vx/mag*max;vy=vy/mag*max}else{vx=0;vy=0}const metabolic=a.phenotype?.metabolicCost??(a.traits.metabolism||1),costs=extension(world,settings.energyCost,[view||agentView(a),dt],null),spent=typeof costs==="number"?costs:costs?.total??.00055*metabolic*dt;if(costs&&typeof costs==="object"){world.energySpent??={};for(const[key,value]of Object.entries(costs))if(key!=="total")world.energySpent[key]=(world.energySpent[key]||0)+value;world.energySpent.total=(world.energySpent.total||0)+(costs.total||0)}const energy=a.energy-Math.max(0,Number(spent)||0),age=a.age+dt;if(energy<=0&&a.kind==="centipede"&&(a.segments||1)>1&&age<=(settings.maxAge??22000)){next.push({...a,energy:0,x:a.x,y:a.y,vx,vy,age,activity});continue}if(energy<=0||age>(settings.maxAge??22000)){world.deaths++;next.push({...a,...(a.kind==="centipede"?{segments:1,bodySegments:(a.bodySegments||[]).slice(0,1),segmentTrail:(a.segmentTrail||[]).slice(0,2)}:{}),energy:0,health:0,dead:true,vx:0,vy:0,deathTick:world.tick,initialMass:a.mass??1,consumedBy:null});continue}let nx=a.x+vx*dt,ny=a.y+vy*dt,trail=a.segmentTrail;if(world.wrap){let shiftX=0,shiftY=0;while(nx<0){nx+=width;shiftX+=width}while(nx>=width){nx-=width;shiftX-=width}while(ny<0){ny+=height;shiftY+=height}while(ny>=height){ny-=height;shiftY-=height}if((shiftX||shiftY)&&Array.isArray(trail))trail=trail.map(pt=>({x:pt.x+shiftX,y:pt.y+shiftY}))}else{const edge=Math.max(1,(a.radius||2)*(a.massScale||1)*1.5);if(nx<edge||nx>width-edge){nx=clamp(nx,edge,width-edge);vx=-vx}if(ny<edge||ny>height-edge){ny=clamp(ny,edge,height-edge);vy=-vy}}next.push({...a,x:nx,y:ny,vx,vy,energy,age,activity,...(trail!==a.segmentTrail?{segmentTrail:trail}:{})})}
world.agents=next;world.tick+=dt;if(settings.reproduction!==false&&next.filter(a=>!a.dead).length<(settings.maxPopulation??1600)&&Math.floor(world.tick/(settings.birthInterval??90))>Math.floor((world.tick-dt)/(settings.birthInterval??90))){const limit=Math.min(settings.birthsPerCycle??4,world.agents.length);for(let i=0;i<limit;i++){const eligible=world.agents.filter(a=>!a.dead&&a.energy>.48/((a.traits.fertility||1)*(a.traits.sexDrive??1)));if(!eligible.length)break;const views=eligible.map(agentView),selected=extension(world,settings.selectParents,[views],null),parent=eligible.find(a=>a.id===selected?.first?.id)||eligible[i%eligible.length],nearest=eligible.filter(b=>b!==parent).sort((a,b)=>Math.hypot(a.x-parent.x,a.y-parent.y)-Math.hypot(b.x-parent.x,b.y-parent.y))[0]||parent,chosenMate=eligible.find(a=>a.id===selected?.second?.id),mate=chosenMate&&chosenMate!==parent?chosenMate:nearest;parent.energy-=.075;world.energySpent??={};world.energySpent.reproduction=(world.energySpent.reproduction||0)+.075;const angle=randomWorld(world)*Math.PI*2,traits=extension(world,settings.inheritTraits,[{...parent.traits},{...mate.traits}],{...parent.traits}),inherited=extension(world,settings.inheritOrganism,[agentView(parent),agentView(mate)],{});world.agents.push({...parent,...inherited,id:world.nextId++,x:clamp(parent.x+Math.cos(angle)*8,0,width),y:clamp(parent.y+Math.sin(angle)*8,0,height),vx:parent.vx+Math.cos(angle)*.2,vy:parent.vy+Math.sin(angle)*.2,energy:.62,age:0,traits,parents:[parent.id,mate.id]});world.births++}}return{births:world.births,deaths:world.deaths,population:world.agents.filter(a=>!a.dead).length}}
export function snapshotWorld(world){return JSON.parse(JSON.stringify(world))}
export function restoreWorld(snapshot) {
  const source = typeof snapshot === "string" ? JSON.parse(snapshot) : snapshot;
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new TypeError("A world snapshot object is required");
  }
  const world = JSON.parse(JSON.stringify(source));
  const finite = (value, name) => {
    if (!Number.isFinite(value)) throw new TypeError("Invalid world snapshot: " + name);
  };
  finite(world.width, "width");
  finite(world.height, "height");
  finite(world.tick, "tick");
  if (world.width <= 0 || world.height <= 0 || world.tick < 0) {
    throw new RangeError("Invalid world dimensions or tick");
  }
  for (const key of ["seed", "state", "nextId"]) {
    if (!Number.isSafeInteger(world[key]) || world[key] < 0) {
      throw new TypeError("Invalid world snapshot: " + key);
    }
  }
  if (world.seed > 0xffffffff || world.state > 0xffffffff) {
    throw new RangeError("World RNG values must be uint32");
  }
  if (!Array.isArray(world.agents)) throw new TypeError("Invalid world snapshot: agents");
  const ids = new Set();
  for (const agent of world.agents) {
    if (!agent || !Number.isSafeInteger(agent.id) || ids.has(agent.id)) {
      throw new TypeError("Invalid world snapshot: duplicate or invalid organism id");
    }
    ids.add(agent.id);
    for (const key of ["x", "y", "vx", "vy", "energy", "age"]) finite(agent[key], "agent." + key);
    if (!agent.traits || typeof agent.traits !== "object" || Array.isArray(agent.traits)) {
      throw new TypeError("Invalid world snapshot: agent.traits");
    }
  }
  world.births ??= 0;
  world.deaths ??= 0;
  world.extensionErrors ??= 0;
  return world;
}
