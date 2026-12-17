import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import manifest from '../data/manifest.js';
import parents from '../data/ring-parents.js';
import {get} from '../catalog.js';
import init from '../vendor/rdkit/RDKit_minimal.js';
import * as opsin from '../vendor/naming/opsin.js';

// Use the same offline calculators as the worker.
const rd=await init();
const vendor=file=>readFileSync(new URL('../vendor/naming/'+file,import.meta.url));
const bytes=gunzipSync(vendor('opsin-data.bin.gz'));
const files=new Map();
for(let p=0;;){
  const n=bytes.readUInt16BE(p);p+=2;
  if(!n)break;
  const path=bytes.toString('latin1',p,p+n);p+=n;
  const size=bytes.readUInt32BE(p);p+=4;
  files.set(path,new Int8Array(bytes.buffer,bytes.byteOffset+p,size));p+=size;
}
globalThis.opsinResource=file=>files.get(file)||null;
opsin.init();
const parse=name=>opsin.parseToSmiles(name)||null;
function inspect(s,fn){
  const m=s&&rd.get_mol(s);
  try{return m?fn(m):null;}finally{m?.delete();}
}
const canonical=s=>inspect(s,m=>m.get_smiles());

// Each corrected compact-batch parent and a labelled isotope. Both
// spellings must still reconstruct exactly the stored molecular graph.
globalThis.fetch=async url=>new Response(readFileSync(url));
for(const fid of [10317573,10317566,10317546,10317491,10317441,10312477]){
 const row=await get(fid),expected=canonical(row.smiles);
 assert.ok(expected);
 assert.equal(canonical(parse(row.name)),expected,row.name);
 assert.equal(canonical(parse(row.aliases[0])),expected,row.aliases[0]);
}

// A singly substituted structure identifies the symmetry class of each
// site even when the other three positions are all left unsubstituted.
const previous=new Set();
const seen=new Set();
const checks=new Set();
const groups=[['F','fluoro'],['Cl','chloro'],['C','methyl'],['OC','methoxy']];
function make(template,branches){
 let i=0;
 return template.replaceAll('{}',()=>{
  const branch=branches[i++];
  return branch?'('+branch+')':'';
 });
}
function unique(s,label,prior){
 const mol=rd.get_mol(s);
 try{
  assert.ok(mol?.is_valid(),label+' '+s);
  const smiles=mol.get_smiles();
  if(prior){previous.add(smiles);return;}
  assert.ok(!previous.has(smiles),'Manifest overlap '+label+' '+smiles);
  assert.ok(!seen.has(smiles),'Duplicate '+label+' '+smiles);
  seen.add(smiles);
 }finally{mol?.delete();}
}
for(const catalog of [manifest.parents,parents]){
 for(const [template,locants,name] of catalog){
  const prior=catalog===manifest.parents;
  unique(make(template,[]),name,prior);
  for(const [branch] of manifest.groups.slice(1)){
   for(let i=0;i<4;i++)unique(make(template,{[i]:branch}),name+' '+locants[i],prior);
  }
 }
}
for(const [template,locants,parent] of parents){
 assert.equal(template.split('{}').length,5);
 assert.doesNotMatch(template,/[345]/,'Ring index reserved for substituents');
 assert.equal(locants.length,4);
 assert.equal(new Set(locants).size,4);
 const distinct=new Set();
 for(let i=0;i<4;i++){
  const mol=rd.get_mol(make(template,{[i]:'F'}));
  try{
   const key=rd.get_inchikey_for_inchi(mol.get_inchi()).slice(0,14);
   assert.ok(key&&!distinct.has(key),parent+' equivalent sites');
   distinct.add(key);
  }finally{mol.delete();}
 }
 for(let mask=0;mask<16;mask++){
  const active=groups.map(([,label],i)=>({label,locant:locants[i]})).filter((_,i)=>mask&(1<<i));
  active.sort((a,b)=>a.label.localeCompare(b.label));
  const prefix=active.map(g=>g.locant+'-'+g.label).join('-');
  const name=prefix+(prefix&&/^\d/.test(parent)?'-':'')+parent;
  const expected=canonical(make(template,groups.map(([s],i)=>mask&(1<<i)?s:'')));
  assert.ok(expected&&!checks.has(expected),name);
  checks.add(expected);
  assert.equal(canonical(parse(name)),expected,name);
 }
}
console.log('Verified',parents.length,'ring templates,',checks.size,'OPSIN round trips and',seen.size,'distinct parent/single-branch structures.');
