import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import manifest from '../data/manifest.js';
import parents from '../data/chain-parents.js';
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

assert.equal(parents.length,42);
assert.equal(parents.filter(row=>row[3]==='large molecules').length,5);

function insert(template,branches){
 let i=0;
 return template.replaceAll('{}',()=>{
  const s=branches[i++];
  return s?'('+s+')':'';
 });
}
const prior=new Set(),current=new Set(),combinations=new Set();
const groups=[['Cl','chloro'],['F','fluoro'],['OC','methoxy'],['C','methyl']];
// Check old linear templates with the full branch set, including potentially
// ambiguous chain extensions such as propyl or carbamoyl.
for(const [template] of manifest.parents){
 if(/[1-9]/.test(template))continue;
 for(const [branch] of manifest.groups){
  for(let i=0;i<4;i++)prior.add(canonical(insert(template,{[i]:branch})));
 }
}
for(const [template,sites,name,family,ester=''] of parents){
 assert.doesNotMatch(template,/[^CNO(){}=#]/);
 assert.equal(template.split('{}').length,5);
 assert.equal(sites.length,4);
 assert.equal(new Set(sites).size,4);
 const prefix=ester?template.indexOf('O')+1:0;
 const chain=template.slice(prefix);
 const size=chain.match(/C/g).length;
 const positions=[...chain.matchAll(/\{\}/g)].map(m=>chain.slice(0,m.index).match(/C/g).length);
 assert.deepEqual(sites,positions,name);
 assert.ok(sites.every(i=>i>=4&&i<=size-3),name);
 if(family==='alkanes')assert.ok(Math.max(...sites)<=(size+1)/2,name);
 for(const [branch] of manifest.groups.slice(1)){
  for(let i=0;i<4;i++){
   const s=canonical(insert(template,{[i]:branch}));
   assert.ok(s&&!prior.has(s)&&!current.has(s),name+' '+s);
   current.add(s);
  }
 }
 for(let mask=0;mask<16;mask++){
  const active=groups.map(([s,label],i)=>({s,label,loc:sites[i]})).filter((_,i)=>mask&(1<<i));
  const input=ester+active.map(g=>g.loc+'-'+g.label).join('-')+name;
  const expected=canonical(insert(template,groups.map(([s],i)=>mask&(1<<i)?s:'')));
  assert.ok(expected&&!combinations.has(expected),input);
  assert.equal(canonical(parse(input)),expected,input);
  combinations.add(expected);
 }
}
console.log('Verified',parents.length,'linear templates,',combinations.size,'OPSIN round trips and',current.size,'single-site structures.');
