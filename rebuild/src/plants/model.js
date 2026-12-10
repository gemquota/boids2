export const PLANT_CAPACITY=1200;
export function createPlants(capacity=PLANT_CAPACITY){return{capacity,count:0,active:new Uint8Array(capacity),x:new Float32Array(capacity),y:new Float32Array(capacity),biomass:new Float32Array(capacity),maxBiomass:new Float32Array(capacity),growth:new Float32Array(capacity),age:new Float32Array(capacity),stage:new Uint8Array(capacity),births:0};}
export function addPlant(p,x,y,biomass=4,growth=.035){if(p.count>=p.capacity)return -1;const i=p.count++;p.active[i]=1;p.x[i]=x;p.y[i]=y;p.biomass[i]=biomass;p.maxBiomass[i]=biomass*2.5;p.growth[i]=growth;return i;}
