import{genomeDistance}from"../genetics/genome.js";
export const SPECIES_THRESHOLD=.105;
export function createSpeciesRegistry(){return{nextId:1,entries:[]};}
export function assignSpecies(registry,genome,threshold=SPECIES_THRESHOLD){for(const species of registry.entries){if(genomeDistance(genome,species.prototype)<=threshold){species.population++;return species.id;}}const species={id:registry.nextId++,prototype:genome.slice(),population:1,originGeneration:registry.entries.length?registry.entries.reduce((m,s)=>Math.max(m,s.originGeneration),0):0};registry.entries.push(species);return species.id;}
export function rebuildSpeciesCounts(registry,organisms){for(const s of registry.entries)s.population=0;for(let i=0;i<organisms.count;i++)if(organisms.active[i]){const s=registry.entries.find(v=>v.id===organisms.speciesId[i]);if(s)s.population++;}}
