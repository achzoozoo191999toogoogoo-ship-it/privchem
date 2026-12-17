import assert from 'node:assert/strict';
import {photons,photonAt,defaultWavelength,fixedWavelength,wavelengthKey,formatWavelength} from '../data/photons.js';
import {rays} from '../data/particles.js';
import {normalizeNames} from '../name-spelling.js';
import {createdRecords} from '../local-records.js';

for(const {wavelength,name} of photons){
 const p=photonAt(wavelength.value,wavelength.unit);
 assert.equal(p.name,name);
 assert.equal(defaultWavelength(p.wavelength),true);
 assert.deepEqual(p.wavelength,wavelength);
}
for(const [name,value,unit] of [
 ['green light',.53,'µm'],['green light',5300,'Å'],['green light',530000,'pm'],
 ['microwaves',30,'mm'],['infrared light',10000,'nm'],['x-rays',.1,'nm'],
 ['ultraviolet light',.3,'µm'],['radio waves',.003,'km'],['gamma rays',1000,'fm']
]){
 const p=photonAt(value,unit);
 assert.equal(p.name,name);
 assert.equal(defaultWavelength(p.wavelength),true);
 assert.deepEqual(p.wavelength,{value,unit});
}
for(const [name,value,unit,label] of [
 ['visible light',531,'nm','531 nm'],['visible light',530.0000000000001,'nm','530 nm'],
 ['infrared light',4.2,'µm','4.2 µm'],['x-rays',101,'pm','101 pm'],['gamma rays',2,'pm','2 pm'],
 ['radio waves',3003,'cm','30.03 m'],['radio waves',3003.5,'cm','30.04 m'],
 ['radio waves',999.999,'m','1 km'],['radio waves',300.001,'cm','3 m'],
 ['microwaves',15.31,'mm','1.53 cm'],['visible light',5555.5,'Å','555.55 nm'],
 ['infrared light',0.000014567,'m','14.57 µm'],['gamma rays',Number.MIN_VALUE,'fm','5e-324 fm'],
 ['radio waves',Number.MAX_VALUE,'km','1.8e308 km']
]){
 const p=photonAt(value,unit);
 assert.equal(defaultWavelength(p.wavelength),false);
 assert.equal(formatWavelength(p.wavelength),label);
 assert.equal(p.name,name+' ('+label+')');
 assert.deepEqual(p.wavelength,{value,unit});
 const hit={componentName:p.name};
 normalizeNames(hit,{particles:[p]});
 assert.equal(hit.componentName,p.name);
}
const old='radio waves (3003 cm)',updated='radio waves (30.03 m)';
const draft={local:1,name:old,componentName:old,diagram:{atoms:[],bonds:[],
 particles:[{name:old,kind:'photon',wavelength:{value:3003,unit:'cm'}}]}};
const store=new Map([['privchem.created',JSON.stringify([draft,{...draft,local:2,name:'Custom title'}])]]);
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const [a,b]=createdRecords();
assert.equal(a.name,updated);
assert.equal(a.componentName,updated);
assert.equal(a.particleComposition,updated);
assert.equal(a.diagram.particles[0].name,updated);
assert.deepEqual(a.diagram.particles[0].wavelength,{value:3003,unit:'cm'});
assert.equal(b.name,'Custom title');
assert.deepEqual(createdRecords(),[a,b]);
for(const [kind,value,name] of [['planck-ray',2,'planck rays'],['ethereal-ray',1,'ethereal rays']]){
 const entry=rays.find(p=>p.id===kind);
 assert.equal(entry.name,name);
 assert.equal(entry.category,'Theoretical rays');
 assert.equal(entry.fixed,true);
 assert.deepEqual(entry.wavelength,{value,unit:'ℓₚ'});
 assert.deepEqual(fixedWavelength(kind),entry.wavelength);
 assert.equal(defaultWavelength(entry.wavelength),true);
}
assert.equal(fixedWavelength('photon'),undefined);
const infinite=rays.find(p=>p.id==='infinite-ray');
assert.equal(infinite.name,'infinite ray');
assert.equal(infinite.category,'Theoretical rays');
assert.equal(infinite.fixed,true);
assert.deepEqual(JSON.parse(JSON.stringify(infinite.wavelength)),{value:'∞',unit:'m'});
assert.equal(formatWavelength(infinite.wavelength),'∞ m');
assert.equal(defaultWavelength(infinite.wavelength),true);
assert.equal(wavelengthKey(infinite.wavelength),null);
const nullRay=rays.find(p=>p.id==='null-ray');
assert.equal(nullRay.name,'null ray');
assert.equal(nullRay.category,'Theoretical rays');
assert.equal(nullRay.symbol,'γ₀');
assert.match(nullRay.description,/theoretical/i);
assert.equal(nullRay.fixed,true);
assert.deepEqual(fixedWavelength(nullRay.id),{value:0,unit:'m'});
assert.deepEqual(JSON.parse(JSON.stringify(nullRay.wavelength)),{value:0,unit:'m'});
assert.equal(formatWavelength(nullRay.wavelength),'0 m');
assert.equal(defaultWavelength(nullRay.wavelength),true);
assert.equal(wavelengthKey(nullRay.wavelength),null);
store.set('privchem.created',JSON.stringify([{local:3,name:'Custom title',diagram:{
 atoms:[],bonds:[],particles:[{kind:nullRay.id,name:nullRay.name,wavelength:nullRay.wavelength}]
}}]));
const [reloaded]=createdRecords();
assert.equal(reloaded.name,'Custom title');
assert.deepEqual(reloaded.diagram.particles[0].wavelength,{value:0,unit:'m'});
assert.equal(defaultWavelength({value:3,unit:'ℓₚ'}),false);
for(const wave of [undefined,null,{}, {value:NaN,unit:'m'},{value:3,unit:'bad'},{value:0,unit:'nm'}]){
 assert.equal(defaultWavelength(wave),false);
 assert.equal(wavelengthKey(wave),null);
}
console.log('Preset, equivalent, custom and fixed photon wavelength checks passed');
