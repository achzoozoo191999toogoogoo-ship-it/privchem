import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {heterocycleName as name,heterocycleSmiles as parse} from '../heterocycles.js';
import {sketchFor} from '../create.js';
import {smilesFor} from '../sketch-smiles.js';
const rd=await init();
const exact=[
 ['indigete','C1=C[In]=C1'],['indigetane','C1C[InH]C1'],['bismolane','C1CC[BiH]C1'],
 ['indigete-2-carbaldehyde','C1=C[In]=C1C=O'],['indigole-1-carboxylic acid','C1=C[In](C=C1)C(=O)O'],
 ['1H-bismole','C1=C[BiH]C=C1'],['bismine','C1=CC=[Bi]C=C1'],
 ['3-methylindigetane','CC1C[InH]C1'],['1-methylbismolane','C1CC[Bi](C)C1']
];
for(const [key,s] of exact){
 assert.equal(name(rd,s),key);
 const m=rd.get_mol(s);
 const expected=m.get_smiles();m.delete();
 assert.equal(parse(rd,key),expected);
 const drawing=sketchFor(rd,s);
 assert.equal(smilesFor(rd,drawing),expected);
 assert.equal(name(rd,smilesFor(rd,drawing)),key);
}
const examples=['bismirane','bismetane','bismane','bismepane','bismocane','bismonane','bismecane','stibolane',
 'arsolane','alumetane','gallolane','thalletane','siletane','germolane','stannolane','plumbolane',
 'selenophene','tellurophene','1H-phosphole','2-methylindigetane','2,3-dimethylindigetane',
 'bismolan-2-ol','3-ethylbismolane','2,3-dibromobismolane','bismolane-2-carboxylic acid','indigetan-3-one',
 'borinine','aluminine','alumecine','phosphinine'];
for(const key of examples){
 const s=parse(rd,key);
 assert.ok(s,key);
 assert.equal(name(rd,s),key,key);
}
for(const s of ['C1C[In]C1','C1CC[Bi]C1','C1CC[BiH+]C1','C1[115InH]CC1','C1=CC[BiH]C1','C1C[InH]C1.O','[InH]1CC[BiH]1','C1C[InH]C1C2CC2','CCO','[BiH]1C[C@H](Br)CC1']){
 assert.equal(name(rd,s),null,s);
}
for(const key of ['5-methylindigetane','2,3-methylindigetane','1,1-dimethylindigetane','notindigete','1H-indigete','indigete-2-one']){
 assert.equal(parse(rd,key),null,key);
}
console.log(exact.length+' editor round trips, '+examples.length+' ring names, invalid and unsupported structures passed');
