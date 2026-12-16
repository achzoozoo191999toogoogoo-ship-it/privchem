import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {normalizeNames,modernName,searchNames} from '../name-spelling.js';

// Run the actual worker offline using the bundled WASM and OPSIN data.
const rd=await init();
globalThis.self=globalThis;
globalThis.location=new URL('../naming-worker.js',import.meta.url);
const asset=path=>readFileSync(new URL(path,location));
globalThis.fetch=async path=>new Response(asset(path));
globalThis.importScripts=path=>{
 if(path.endsWith('RDKit_minimal.js'))globalThis.initRDKitModule=async()=>rd;
 else runInThisContext(asset(path).toString());
};
await import('../naming-worker.js');
async function request(data){
 let reply;
 self.postMessage=message=>reply=message;
 await self.onmessage({data});
 assert.equal(reply.error,undefined);
 return reply.result;
}
const parse=input=>request({input});
const calculate=smiles=>request({smiles});
function canonical(s){
 const mol=rd.get_mol(s);
 try{return mol.get_smiles();}finally{mol.delete();}
}

for(const [alias,name,key] of [
 ['acenaphthene','1,2-dihydroacenaphthylene','CWRYPZZKDGJXCA-UHFFFAOYSA-N'],
 ['aceanthrene','1,2-dihydroaceanthrylene','XTAHYROJKCXMOF-UHFFFAOYSA-N']
]){
 const {smiles}=await parse(alias);
 const mol=rd.get_mol(smiles);
 try{assert.equal(rd.get_inchikey_for_inchi(mol.get_inchi()),key);}finally{mol.delete();}
 assert.equal((await calculate(smiles)).systematicName,name);
 for(const term of [name,name.slice(4)])assert.equal(canonical((await parse(term)).smiles),canonical(smiles));
}
for(const [alias,name,key] of [
 ['isocoumarin','isochromen-1-one','IQZZFVDIZRWADY-UHFFFAOYSA-N'],
 ['phenoxathiin','phenoxathiine','GJSGGHOYGKMUPT-UHFFFAOYSA-N']
]){
 const {smiles}=await parse(alias);
 const mol=rd.get_mol(smiles);
 try{assert.equal(rd.get_inchikey_for_inchi(mol.get_inchi()),key);}finally{mol.delete();}
 assert.equal((await calculate(smiles)).systematicName,name);
 assert.equal(canonical((await parse(name)).smiles),canonical(smiles));
 assert.ok(searchNames(alias).includes(name));
 assert.ok(searchNames(name).includes(alias));
 const record={name:'Custom title',systematicName:'3-methyl'+alias+';argon'};
 assert.ok(normalizeNames(record));
 assert.equal(record.name,'Custom title');
 assert.equal(record.systematicName,'3-methyl'+name+';argon');
 assert.equal(normalizeNames(record),false);
}
assert.equal(modernName('1H-isochromen-1-one'),'isochromen-1-one');
assert.equal(modernName('3-(phenoxathiin-2-yl)isocoumarin'),'3-(phenoxathiin-2-yl)isochromen-1-one');
assert.equal(modernName('phenoxathiin-5-oxide'),'phenoxathiin-5-oxide');
// PubChem CID 96266 and a substituted ring (CID 14530780).
const isochromene='3,4-dihydro-1H-isochromene';
const parentSmiles=(await parse(isochromene)).smiles;
const parentMol=rd.get_mol(parentSmiles);
try{assert.equal(rd.get_inchikey_for_inchi(parentMol.get_inchi()),'HEBMCVBCEDMUOF-UHFFFAOYSA-N');}
finally{parentMol.delete();}
assert.equal((await calculate(parentSmiles)).systematicName,isochromene);
for(const alias of ['isochromane','isochroman']){
 assert.equal(canonical((await parse(alias)).smiles),canonical(parentSmiles));
 assert.ok(searchNames(alias).includes(isochromene));
 assert.ok(searchNames(isochromene).includes(alias));
 const old='6-methoxy'+alias,current='6-methoxy-'+isochromene;
 assert.equal(modernName(old),current);
 assert.equal(modernName(current),current);
 assert.equal(canonical((await parse(old)).smiles),canonical((await parse(current)).smiles));
 const record={name:'Custom title',systematicName:old+';argon'};
 assert.ok(normalizeNames(record));
 assert.equal(record.name,'Custom title');
 assert.equal(record.systematicName,current+';argon');
}
assert.equal(modernName('4-(pyrrolidin-2-yl)isochromane'),'4-(pyrrolidin-2-yl)-'+isochromene);
assert.equal(modernName('isochroman-4-yl'),'isochroman-4-yl');
assert.equal(modernName('chromane'),'3,4-dihydro-2H-chromene');
assert.equal(modernName('isochroman-1-one'),'3,4-dihydroisochromen-1-one');

// PubChem CIDs 10724 and 68266 have different carbonyl positions.
for(const [alias,parent,key] of [
 ['1-tetralone','3,4-dihydro-2H-naphthalen-1-one','XHLHPRDBBAGVEG-UHFFFAOYSA-N'],
 ['2-tetralone','3,4-dihydro-1H-naphthalen-2-one','KCKZIWSINLBROE-UHFFFAOYSA-N']
]){
 const old=await parse(alias),current=await parse(parent);
 assert.equal(canonical(old.smiles),canonical(current.smiles));
 const mol=rd.get_mol(current.smiles);
 try{assert.equal(rd.get_inchikey_for_inchi(mol.get_inchi()),key);}finally{mol.delete();}
 const calculated=await calculate(old.smiles);
 normalizeNames(calculated);
 assert.equal(calculated.systematicName,parent);
 assert.equal(modernName(alias),parent);
 assert.equal(modernName(parent),parent);
 assert.ok(searchNames(alias).includes(parent));
 assert.ok(searchNames(parent).includes(alias));
}
const substituents='8-cyclohexyl-2-cyclopentyl-4-methoxy-';
const oldTetralone=substituents+'1-tetralone;pionium';
const currentTetralone=substituents+'3,4-dihydro-2H-naphthalen-1-one;pionium';
const saved={name:'My custom title',systematicName:oldTetralone};
assert.ok(normalizeNames(saved));
assert.deepEqual(saved,{name:'My custom title',systematicName:currentTetralone});
assert.equal(normalizeNames(saved),false);
for(const term of [oldTetralone,currentTetralone]){
 const compound=await parse(term);
 assert.equal(canonical(compound.smiles),canonical('O=C1C(C3CCCC3)CC(OC)c2cccc(C3CCCCC3)c21'));
 assert.deepEqual(compound.free.map(p=>p.name),['pionium']);
 const diagram={particles:compound.free};
 const calculated=await request({smiles:compound.smiles,diagram});
 normalizeNames(calculated,diagram);
 assert.equal(calculated.componentName||calculated.systematicName,currentTetralone);
}
const input='argon;propylquinolinecarbonylpiperazinecarboxylate;propylpiperazinecarboxylate;propylquinolinecarbonylpiperazinecarboxylate;propylmethylpiperazinecarboxylate';
const {smiles}=await parse(input);
const {systematicName}=await calculate(canonical(smiles));
const repeated='2-propyl-2-(quinoline-2-carbonyl)piperazine-1-carboxylate';
assert.deepEqual(systematicName.split(';').sort(),[
 'argon',repeated,repeated,'propyl piperazine-1-carboxylate','2-methyl-2-propylpiperazine-1-carboxylate'
].sort());
assert.equal(canonical((await parse(systematicName)).smiles),canonical(smiles));
assert.equal(await parse('cyclohexaheptaene'),null);
for(const [smiles,name,old] of [['[Pt-]','platinum(1-)','platinum(-1)'],['[Pt+]','platinum(1+)','platinum(+1)']]){
 assert.equal((await calculate(smiles)).systematicName,name);
 assert.equal((await parse(name)).smiles,smiles);
 assert.equal((await parse(old)).smiles,smiles);
}

const ion='O=C([O-])N1CCCC1';
const name=(await calculate(ion)).systematicName;
assert.equal(name,'pyrrolidine-1-carboxylate');
assert.equal(canonical((await parse(name)).smiles),canonical(ion));

const mixed=await calculate('[Co]1(CCNCC1)Cl.O');
assert.equal(mixed.systematicName,undefined);
assert.equal(mixed.structureLabel,'1-chloro-1-cobalta-4-azacyclohexane;water');
console.log('Verified five-part name and ion round trips, invalid input and mixed structure labels in the worker.');
