import assert from 'node:assert/strict';
import particles,{rays} from '../data/particles.js';
import {photonAt} from '../data/photons.js';
import {normalizeNames} from '../name-spelling.js';
assert.equal(new Set(particles.map(p=>p.id)).size,particles.length);
assert.equal(new Set(particles.map(p=>p.name)).size,particles.length);
assert.ok(rays.length>=168);
for(const name of ['infrared light','ultraviolet light','caloric rays','n-rays','cosmic rays','planck rays']){
 assert.ok(rays.find(p=>p.name===name&&p.symbol&&p.category),name);
}
for(const [n,unit,band] of [[300,'nm','ultraviolet light'],[10,'µm','infrared light']]){
 const p=photonAt(n,unit);
 assert.equal(p.name,band+' ('+n+' '+unit+')');
 const old=p.name.replace(' light',' rays');
 const record={name:'A custom title',componentName:old,diagram:{particles:[p]}};
 assert.equal(normalizeNames(record),true);
 assert.equal(record.name,'A custom title');
 assert.equal(record.componentName,p.name);
}
const fallback={name:'A custom title',formula:'C31H64',componentName:'31 × carbon · 64 × hydrogen'};
assert.ok(normalizeNames(fallback));
assert.equal(fallback.componentName,undefined);
assert.equal(fallback.name,'A custom title');
console.log('Ray labels, IDs and existing draft upgrade checks passed');
