import assert from 'node:assert/strict';
import {photons,photonAt,defaultWavelength,fixedWavelength,wavelengthKey} from '../data/photons.js';
import {rays} from '../data/particles.js';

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
for(const [name,value,unit] of [
 ['visible light',531,'nm'],['visible light',530.0000000000001,'nm'],
 ['infrared light',4.2,'µm'],['x-rays',101,'pm'],['gamma rays',2,'pm']
]){
 const p=photonAt(value,unit);
 assert.equal(defaultWavelength(p.wavelength),false);
 assert.equal(p.name,name+' ('+value+' '+unit+')');
 assert.deepEqual(p.wavelength,{value,unit});
}
for(const [kind,value,name] of [['planck-ray',2,'planck rays'],['ethereal-ray',1,'ethereal rays']]){
 const entry=rays.find(p=>p.id===kind);
 assert.equal(entry.name,name);
 assert.equal(entry.fixed,true);
 assert.deepEqual(entry.wavelength,{value,unit:'ℓₚ'});
 assert.deepEqual(fixedWavelength(kind),entry.wavelength);
 assert.equal(defaultWavelength(entry.wavelength),true);
}
assert.equal(fixedWavelength('photon'),undefined);
assert.equal(defaultWavelength({value:3,unit:'ℓₚ'}),false);
for(const wave of [undefined,null,{}, {value:NaN,unit:'m'},{value:3,unit:'bad'},{value:0,unit:'nm'}]){
 assert.equal(defaultWavelength(wave),false);
 assert.equal(wavelengthKey(wave),null);
}
console.log('Preset, equivalent, custom and fixed photon wavelength checks passed');
