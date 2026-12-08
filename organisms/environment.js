// Procedural landscape, branching watershed, latitude, seasons and day/night climate.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ENVIRONMENT_PRESETS=Object.freeze({
 temperate:{temperature:0,moisture:0,nutrients:0,coast:.13,tributaries:3},
 tropical:{temperature:.14,moisture:.1,nutrients:.08,coast:.16,tributaries:3},
 arid:{temperature:.1,moisture:-.22,nutrients:-.08,coast:.09,tributaries:1},
 alpine:{temperature:-.2,moisture:.03,nutrients:.12,coast:.12,tributaries:4},
 wetland:{temperature:.04,moisture:.24,nutrients:.12,coast:.2,tributaries:4}
});
const mainY=x=>.5+.13*Math.sin(x*7.4)+.07*Math.sin(x*17.1);
const tributaryY=(index,x)=>index===0?.16+.42*x+.035*Math.sin(x*13):index===1?.86-.31*x+.03*Math.sin(x*11+1.4):index===2?.28+.16*Math.sin(x*8):.72-.2*x+.025*Math.sin(x*15+2);
export function dawnClock(dayLength=28800){return Math.max(0,Number(dayLength)||28800)*.25}
export function createEnvironment(width,height,seed=31,{cols=48,rows=30,preset="temperate",nightCooling=.42}={}){
 const profile=ENVIRONMENT_PRESETS[preset]||ENVIRONMENT_PRESETS.temperate;
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const coastWidth=width*profile.coast,coastDepth=Math.min(width,height)*.075,fields=[],river=[],tributaries=[],lakes=[];
 const coastRadius=(angle)=>.91+.055*Math.sin(3*angle+seed*.013)+.032*Math.sin(7*angle-seed*.021)+.018*Math.sin(13*angle+seed*.009)-.105*Math.exp(-Math.pow((angle-(.72+seed%17*.012))/.19,2))-.075*Math.exp(-Math.pow((angle-(3.8+seed%11*.014))/.16,2))+.055*Math.exp(-Math.pow((angle-(2.25+seed%13*.01))/.14,2));
 const coastline=Array.from({length:160},(_,i)=>{const angle=i/160*Math.PI*2,r=coastRadius(angle);return{x:(.5+Math.cos(angle)*.48*r)*width,y:(.5+Math.sin(angle)*.48*r)*height}});
 const isLand=(nx,ny)=>{const angle=Math.atan2((ny-.5)/.48,(nx-.5)/.48),distance=Math.hypot((nx-.5)/.48,(ny-.5)/.48);return distance<coastRadius(angle)};
 const lakeSpecs=[[.34,.035,.025],[.73,.022,.018]];
 for(let li=0;li<lakeSpecs.length;li++){const [x,rx,ry]=lakeSpecs[li],cx=x*width,cy=mainY(x)*height+.025*height,phase=seed*.017+li*2.31,outline=Array.from({length:48},(_,i)=>{const angle=i/48*Math.PI*2,warp=1+.105*Math.sin(angle*3+phase)+.055*Math.sin(angle*5-phase*.7)+.025*Math.sin(angle*9+phase*1.3);return{x:cx+Math.cos(angle)*rx*width*warp,y:cy+Math.sin(angle)*ry*height*warp}});lakes.push({x:cx,y:cy,rx:rx*width,ry:ry*height,outline,phase})}
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const nx=x/(cols-1),ny=y/(rows-1),latitude=Math.abs(ny-.5)*2;
  const mainDistance=Math.abs(ny-mainY(nx)),tributaryDistance=Math.min(...Array.from({length:profile.tributaries},(_,i)=>Math.abs(ny-tributaryY(i,nx))));
  const inLake=lakes.some(l=>{const dx=(nx*width-l.x)/l.rx,dy=(ny*height-l.y)/l.ry,angle=Math.atan2(dy,dx),edge=1+.105*Math.sin(angle*3+l.phase)+.055*Math.sin(angle*5-l.phase*.7)+.025*Math.sin(angle*9+l.phase*1.3);return Math.hypot(dx,dy)<edge});
  const land=isLand(nx,ny);
  const water=!land||mainDistance<.018||(nx>.14&&tributaryDistance<.009)||inLake;
  const elevation=clamp(.28+latitude*.2+mainDistance*.62+(random()-.5)*.12,0,1);
  const baseTemperature=clamp(0.98-latitude*.88+profile.temperature+(random()-.5)*.06,0,1);
  const baseMoisture=clamp((.24+(1-latitude)*.52)+(water?.28:Math.max(0,.34-Math.min(mainDistance,tributaryDistance)*3.2))+profile.moisture+(random()-.5)*.08,0,1);
  const biome=water?"water":preset==="alpine"?(latitude>.48||elevation>.58?"alpine":"montane"):preset==="arid"?(baseMoisture<.32?"desert":"dry-scrub"):preset==="tropical"?(baseMoisture>.62?"tropical":"tropical-seasonal"):preset==="wetland"?(baseMoisture>.58?"wetland":"floodplain"):(latitude>.78?"alpine":baseMoisture>.72?"wetland":baseMoisture<.25?"dry-scrub":"temperate");fields.push({elevation,latitude,water,biome,baseTemperature,baseMoisture,temperature:baseTemperature,moisture:baseMoisture,nutrients:clamp(.2+(water?.2:0)+profile.nutrients+random()*.45,0,1),light:.5});
 }
 for(let i=0;i<cols;i++){const x=i/(cols-1),y=mainY(x);if(isLand(x,y))river.push({x:x*width,y:y*height})}
 const starts=[.16,.86,.32,.72],merges=[.48,.69,.84,.58],curves=[.08,-.09,.055,-.045];
 for(let index=0;index<profile.tributaries;index++){const path=[],start=starts[index],merge=merges[index],curve=curves[index];for(let i=0;i<=48;i++){const t=i/48,x=.12+(merge-.12)*t,y=start+(mainY(merge)-start)*t+Math.sin(t*Math.PI)*curve+.025*Math.sin(t*8*Math.PI+start*12)*(1-t);if(isLand(x,y))path.push({x:x*width,y:y*height})}if(path.length>1)tributaries.push(path)}
  const clouds=Array.from({length:36},(_,id)=>({id,x:random()*width,y:random()*height,vx:(.08+random()*.16)*(random()<.5?-1:1),scale:.7+random()*1.4,moisture:.35+random()*.6}));
 return{version:4,preset,width,height,cols,rows,fields,river,tributaries,lakes,clouds,seed,state,clock:0,dayLength:14400,nightCooling,seasonLength:72000,season:0,day:0,year:0,coastWidth,coastDepth,coastline};
}
export function sampleEnvironment(env,x,y){
 // Agent coordinates can briefly become non-finite during recovery from an invalid
 // movement state. Keep a bad sample from taking down the entire animation loop.
 if(!env||!Array.isArray(env.fields)||!env.fields.length)return{elevation:.5,latitude:0,water:false,baseTemperature:.5,baseMoisture:.4,temperature:.5,moisture:.4,nutrients:.3,light:.5,daylight:.5,season:0,day:0,year:0};
 const width=Number.isFinite(env.width)&&env.width>0?env.width:1,height=Number.isFinite(env.height)&&env.height>0?env.height:1;
 const cols=Math.max(1,Number.isFinite(env.cols)?Math.floor(env.cols):1),rows=Math.max(1,Number.isFinite(env.rows)?Math.floor(env.rows):1);
 const px=Number.isFinite(x)?clamp(x,0,width):width*.5,py=Number.isFinite(y)?clamp(y,0,height):height*.5;
 const gx=clamp(Math.floor(px/width*cols),0,cols-1),gy=clamp(Math.floor(py/height*rows),0,rows-1);
 const f=env.fields[gy*cols+gx]||env.fields.find(Boolean)||{elevation:.5,latitude:0,water:false,baseTemperature:.5,baseMoisture:.4,temperature:.5,moisture:.4,nutrients:.3,light:.5};
 const latitude=Number.isFinite(f.latitude)?f.latitude:0,baseTemperature=Number.isFinite(f.baseTemperature)?f.baseTemperature:.5;
 const season=Number.isFinite(env.season)?env.season:0,clock=Number.isFinite(env.clock)?env.clock:0,dayLength=Number.isFinite(env.dayLength)&&env.dayLength>0?env.dayLength:28800;
 const seasonIndex=Math.floor(season)%4,dayPhase=(clock%dayLength)/dayLength,solar=Math.max(0,Math.sin((dayPhase-.25)*Math.PI*2));
 const seasonal=Math.sin(seasonIndex*Math.PI/2)*(.08+.16*latitude),temperature=clamp(baseTemperature+seasonal-(1-solar)*(Number.isFinite(env.nightCooling)?env.nightCooling:.42),0,1);
 return{...f,latitude,temperature,light:solar*(1-latitude*.25),daylight:solar,season,day:Number.isFinite(env.day)?env.day:0,year:Number.isFinite(env.year)?env.year:0};
}
export function advanceEnvironment(env,dt=1){
 env.clock+=dt;for(const cloud of env.clouds||[]){cloud.x+=cloud.vx*dt;if(cloud.x< -env.width*.08)cloud.x=env.width*1.08;if(cloud.x>env.width*1.08)cloud.x=-env.width*.08;cloud.moisture=clamp(cloud.moisture+Math.sin(env.clock*.00013+cloud.id)*.0008,.25,1)}env.day=Math.floor(env.clock/env.dayLength);env.year=Math.floor(env.clock/(env.seasonLength*4));env.season=(env.clock%(env.seasonLength*4))/env.seasonLength;
 const seasonIndex=Math.floor(env.season)%4,phase=(env.clock%env.seasonLength)/env.seasonLength,dayPhase=(env.clock%env.dayLength)/env.dayLength,solar=Math.max(0,Math.sin((dayPhase-.25)*Math.PI*2));
 env.daylight=solar;for(const f of env.fields){const seasonalRain=Math.sin(seasonIndex*Math.PI/2)*.035;f.light=solar*(1-f.latitude*.25);f.moisture=clamp(f.baseMoisture+seasonalRain+(f.water?.08:0),.02,1);f.temperature=clamp(f.baseTemperature+Math.sin(seasonIndex*Math.PI/2)*(.08+.16*f.latitude)-(1-solar)*(Number.isFinite(env.nightCooling)?env.nightCooling:.42),0,1)}
 return{day:env.day,year:env.year,season:seasonIndex,daylight:solar,seasonProgress:phase};
}
export function environmentSummary(env){
 const water=env.fields.filter(f=>f.water).length,mean=k=>env.fields.reduce((n,f)=>n+f[k],0)/env.fields.length;
 return{preset:env.preset,day:env.day,year:env.year,season:Math.floor(env.season)%4,waterCoverage:water/env.fields.length,meanMoisture:mean("moisture"),meanTemperature:mean("temperature"),meanElevation:mean("elevation"),meanLight:mean("light")};
}
