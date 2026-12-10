export const ORGANISM_CAPACITY=512, SEGMENTS=8;
export function createOrganisms(capacity=ORGANISM_CAPACITY) {
  return {capacity,count:0,active:new Uint8Array(capacity),x:new Float32Array(capacity),y:new Float32Array(capacity),vx:new Float32Array(capacity),vy:new Float32Array(capacity),energy:new Float32Array(capacity),health:new Float32Array(capacity),age:new Float32Array(capacity),hydration:new Float32Array(capacity),mass:new Float32Array(capacity),perception:new Float32Array(capacity),speed:new Float32Array(capacity),segments:new Float32Array(capacity*SEGMENTS*2),segmentAge:new Float32Array(capacity*SEGMENTS),births:0,deaths:0};
}
export function addOrganism(o,x,y,seedEnergy=80) {
  if(o.count>=o.capacity)return -1;const id=o.count++;o.active[id]=1;o.x[id]=x;o.y[id]=y;o.energy[id]=seedEnergy;o.health[id]=1;o.hydration[id]=1;o.mass[id]=1;o.perception[id]=7;o.speed[id]=1.4;
  const base=id*SEGMENTS*2;for(let s=0;s<SEGMENTS;s++){o.segments[base+s*2]=x-s*.7;o.segments[base+s*2+1]=y;}
  o.births++;return id;
}
