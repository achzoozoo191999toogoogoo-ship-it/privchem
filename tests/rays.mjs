import assert from 'node:assert/strict';
import particles,{rays} from '../data/particles.js';
import {photonAt} from '../data/photons.js';
import {normalizeNames,plainTerminology} from '../name-spelling.js';
import {recordMatcher} from '../record-match.js';
import {createdRecords} from '../local-records.js';
assert.equal(new Set(particles.map(p=>p.id)).size,particles.length);
assert.equal(new Set(particles.map(p=>p.name)).size,particles.length);
assert.ok(rays.length>=168);
for(const entry of particles)assert.equal(entry.name,plainTerminology(entry.name),entry.name);
assert.equal(plainTerminology('Ro\u0308ntgen;RÖNTGEN;moiré;čerenkov;Å;γ∞'),'Roentgen;ROENTGEN;moire;cerenkov;Å;γ∞');
for(const [id,symbol] of [['orpiment-ray','Opʳ'],['gyge-ray','Gyʳ']]){
 const ray=rays.find(p=>p.id===id);
 assert.ok(particles.includes(ray));
 assert.equal(ray.name,id.replace('-',' ')+'s');
 assert.deepEqual(particles.filter(p=>p.symbol===symbol),[ray]);
}
const rows=[];
for(const [kind,prior,current] of [
 ['plucker-ray','plücker rays','plucker rays'],
 ['infrarontgen-ray','infraröntgen rays','infraroentgen rays']
]){
 const ray=rays.find(e=>e.id===kind);
 assert.equal(ray.name,current);
 assert.ok(ray.aliases.includes(prior));
 assert.ok(recordMatcher(prior)({name:current}));
 assert.ok(recordMatcher(current)({name:prior}));
 const diagram={atoms:[],bonds:[],particles:[{id:1,x:0,y:0,kind,name:prior,symbol:ray.symbol}]};
 for(const name of [prior,'Mon étoile'])rows.push({local:rows.length+1,creatorId:'owner',diagram,name,componentName:prior,aliases:[prior]});
}
const store=new Map([['privchem.created',JSON.stringify(rows)],['privchem.creatorId','owner']]);
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const drafts=createdRecords();
for(const [i,r] of drafts.entries()){
 const expected=i<2?'plucker rays':'infraroentgen rays';
 assert.equal(r.diagram.particles[0].name,expected);
 assert.equal(r.particleComposition,expected);
 assert.equal(r.componentName,expected);
 assert.equal(r.name,i%2?'Mon étoile':expected);
 assert.deepEqual(r.aliases,[expected]);
}
assert.deepEqual(createdRecords(),drafts);
for(const name of ['infrared light','ultraviolet light','caloric rays','n-rays','cosmic rays','planck rays']){
 assert.ok(rays.find(p=>p.name===name&&p.symbol&&p.category),name);
}
for(const [n,unit,band] of [[300,'nm','ultraviolet light'],[10,'µm','infrared light']]){
 const p=photonAt(n,unit);
 assert.equal(p.name,band);
 const old=p.name.replace(' light',' rays')+' ('+n+' '+unit+')';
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
