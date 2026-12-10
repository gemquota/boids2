export const ORGANISM_CAPACITY=512, SEGMENTS=8;
export function createOrganisms(capacity=ORGANISM_CAPACITY) {
  return {capacity,count:0,active:new Uint8Array(capacity),x:new Float32Array(capacity),y:new Float32Array(capacity),vx:new Float32Array(capacity),vy:new Float32Array(capacity),energy:new Float32Array(capacity),health:new Float32Array(capacity),age:new Float32Array(capacity),hydration:new Float32Array(capacity),mass:new Float32Array(capacity),perception:new Float32Array(capacity),speed:new Float32Array(capacity),segments:new Float32Array(capacity*SEGMENTS*2),segmentAge:new Float32Array(capacity*SEGMENTS),genomes:new Float32Array(capacity*8),controllers:new Float32Array(capacity*10),speciesId:new Uint32Array(capacity),lineageId:new Uint32Array(capacity),generation:new Uint16Array(capacity),births:0,deaths:0};
}
export function addOrganism(o,x,y,seedEnergy=80,genome=null,controller=null,speciesId=0,lineageId=0,generation=0) {
  if(o.count>=o.capacity)return -1;const id=o.count++;o.active[id]=1;o.x[id]=x;o.y[id]=y;o.energy[id]=seedEnergy;o.health[id]=1;o.hydration[id]=1;o.mass[id]=1;o.perception[id]=genome?genome[1]:7;o.speed[id]=genome?genome[0]*1.4:1.4;
  if(genome)o.genomes.set(genome,id*8);if(controller)o.controllers.set(controller,id*10);o.speciesId[id]=speciesId;o.lineageId[id]=lineageId;o.generation[id]=generation;
  const base=id*SEGMENTS*2;for(let s=0;s<SEGMENTS;s++){o.segments[base+s*2]=x-s*.7;o.segments[base+s*2+1]=y;}
  o.births++;return id;
}
