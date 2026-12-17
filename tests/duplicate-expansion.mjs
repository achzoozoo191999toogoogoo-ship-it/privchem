import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {expandedRecord,parents,editionIndex} from '../expansion.js?v=edition3';
import {diverseRecord} from '../diverse.js';
import {novelRecord} from '../novel.js';
import {diverseLast,novelFirst} from '../fid-ranges.js?v=edition3';
import {expansionFirst,firstEditionLast,diverseFirst,expansionLast} from '../fid-ranges.js?v=edition3';
import {properties} from '../molecule.js';

// Run the real duplicate checker offline. Never send test structures to a
// public endpoint. Static archive reads come from the local checkout.
const rd=await init();
globalThis.self=globalThis;
globalThis.location=new URL('../duplicate-worker.js',import.meta.url);
// A classic browser worker has no static imports. Force ESM here so each
// query gets a fresh instance instead of Node reusing the CommonJS cache.
registerHooks({load(url,ctx,next){
 if(url.startsWith(location.href+'?'))return {format:'module',source:readFileSync(new URL(url),'utf8'),shortCircuit:true};
 return next(url,ctx);
}});
globalThis.importScripts=()=>{globalThis.initRDKitModule=async()=>rd;};
let pubQueries=0;
globalThis.fetch=async url=>{
 if(typeof url==='string'&&url.startsWith('https://pubchem.ncbi.nlm.nih.gov/')){
  pubQueries++;
  return Response.json({Fault:{Code:'PUGREST.NotFound',Message:'No CID found'}},{status:404});
 }
 assert.equal(url.protocol,'file:');
 return new Response(readFileSync(url));
};
async function check(record,excludeFid=null,rows=[]){
 // A fresh worker owns one community query and one check.
 await import('../duplicate-worker.js?test='+counter++);
 let reply,query;
 self.postMessage=data=>{
  if(data.query){query=data;self.onmessage({data:{rows}});}
  else reply=data;
 };
 await self.onmessage({data:{record,excludeFid}});
 assert.ok(query,reply?.error);
 assert.equal(reply.error,undefined);
 assert.equal(reply.privError,false);
 assert.equal(reply.pubError,false);
 return {reply,query};
}
let counter=0;
const sample=Array.from({length:146},(_,i)=>expandedRecord(100000000+i));
assert.equal(new Set(sample.map(r=>r.parentIndex)).size,parents.length);
for(const row of sample){
 const raw=rd.get_mol(row.smiles);
 const mol=rd.get_mol(raw.get_smiles());
 const parent=rd.get_mol(parents[row.parentIndex].template.replaceAll('{}',''));
 try{
  assert.equal(properties(mol).formula,row.formula);
  assert.notEqual(mol.get_substruct_match(parent),'{}','Parent absent from FID '+row.fid);
 }finally{parent.delete();mol.delete();raw.delete();}
}
const plain=sample.find(r=>r.parentIndex<96);
const chain=sample.find(r=>r.parentIndex>=96&&r.parentIndex<138);
const metal=sample.find(r=>r.smiles.includes('.'));
const particle=expandedRecord(expansionFirst+editionIndex.particleOffset);
assert.equal(particle.particleCount,1);
for(const row of [plain,chain,metal,particle,expandedRecord(expansionFirst),expandedRecord(firstEditionLast),
 diverseRecord(diverseFirst),diverseRecord(diverseFirst+62_000_000),diverseRecord(diverseLast),
 novelRecord(novelFirst),novelRecord(expansionLast),novelRecord(expansionLast-11),
 diverseRecord(229562687),diverseRecord(280317793),diverseRecord(280317804)]){
 const mol=rd.get_mol(row.smiles);
 let info;
 try{info=properties(mol);}finally{mol.delete();}
 assert.equal(info.formula,row.formula);
 const calls=pubQueries;
 const {reply,query}=await check({structureSmiles:info.smiles,formula:'wrong',diagram:row.diagram});
 assert.equal(query.formula,info.formula);
 assert.equal(query.chemical,!row.particleCount);
 assert.equal(reply.fid,row.fid);
 if(row.particleCount)assert.equal(pubQueries,calls);
}
const different={smiles:particle.smiles,diagram:{particles:[{kind:'proton'}]}};
assert.equal((await check(different)).reply.fid,undefined);
different.diagram.particles.push({kind:'neutron'});
assert.equal((await check(different)).reply.fid,undefined);
assert.notEqual((await check({smiles:particle.smiles})).reply.fid,particle.fid);
assert.notEqual((await check(plain,plain.fid)).reply.fid,plain.fid);
assert.equal((await check(plain,null,[{fid:42,smiles:plain.smiles}])).reply.fid,42);
assert.equal((await check(plain,null,[{fid:156_317_806,smiles:plain.smiles}])).reply.fid,156_317_806);
assert.equal((await check({smiles:'OCC'},null,[{fid:42,smiles:'COC'}])).reply.fid,undefined);
console.log('Verified expanded FID matches, salts, optional particles, exact comparisons and community priority.');
