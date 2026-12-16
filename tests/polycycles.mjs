import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import parents from '../data/polycycles.js';
import {branches} from '../data/expansion-templates.js';
import {expandedRecord,editionFid,searchExpansion} from '../expansion.js';
import init from '../vendor/rdkit/RDKit_minimal.js';
import * as opsin from '../vendor/naming/opsin.js';

const rd=await init();
const bytes=gunzipSync(readFileSync(new URL('../vendor/naming/opsin-data.bin.gz',import.meta.url)));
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
function canonical(s){
  const mol=s&&rd.get_mol(s);
  try{return mol?.get_smiles();}finally{mol?.delete();}
}
const multipliers={6:'hexa',7:'hepta',8:'octa',9:'nona',10:'deca',11:'undeca',12:'dodeca'};
const numeric=(a,b)=>String(a).localeCompare(String(b),'en',{numeric:true});
const seen=new Set();
function roundtrip([template,sites,base,fixed],chosen){
  const methyls=[...fixed],terms=[];
  let pos=0;
  const smiles=template.replaceAll('{}',()=>{
    const branch=chosen[pos],locant=sites[pos++];
    if(!branch)return '';
    const [s,label]=branch;
    if(label==='methyl')methyls.push(locant);
    else terms.push([label.replace(/[^a-z]/g,''),locant+'-'+label]);
    return '('+s+')';
  });
  assert.equal(pos,4);
  terms.push(['methyl',methyls.sort(numeric).join(',')+'-'+multipliers[methyls.length]+'methyl']);
  const name=terms.sort(([a],[b])=>a.localeCompare(b)).map(t=>t[1]).concat(base).join('-');
  const graph=canonical(smiles);
  assert.ok(graph,name);
  assert.equal(canonical(opsin.parseToSmiles(name)),graph,name);
  return graph;
}
// Reproducible branch selections. Exercise every slot alone or in combination,
// including repeated methyl groups and ring closures inside substituents.
let seed=290412;
for(const row of parents){
  assert.doesNotMatch(row[0],/[345]/);
  const pool=branches.filter(([,name])=>name!=='methyl');
  const chosen=[branches.find(([,name])=>name==='methyl')];
  while(chosen.length<4){
    seed=seed*16807%2147483647;
    chosen.push(pool.splice(seed%pool.length,1)[0]);
  }
  for(let mask=0;mask<16;mask++){
    const graph=roundtrip(row,chosen.map((b,i)=>mask&(1<<i)?b:null));
    assert.ok(!seen.has(graph),graph);
    seen.add(graph);
  }
  const singles=new Set();
  for(const branch of branches){
    for(let i=0;i<4;i++)singles.add(roundtrip(row,{[i]:branch}));
  }
  assert.equal(singles.size,branches.length*4);
  roundtrip(row,Array(4).fill(['C','methyl']));
  roundtrip(row,[['C3CC3','cyclopropyl'],['c3ccccc3','phenyl'],['Cl','chloro'],['OC','methoxy']]);
}
for(const parent of [133,134,135,136]){
  for(const rank of [0,4,32,195,347,11223,542875,999995]){
    const r=expandedRecord(editionFid(parent,rank));
    assert.equal(canonical(opsin.parseToSmiles(r.name)),canonical(r.smiles),r.name);
  }
}
for(const [term,expected] of [['octamethylicosahydropicenediol',/octamethyl-.*icosahydropicene-1,3-diol/],['hexahydroxy',/hexahydroxy/]]){
  let found=false;
  for await(const {records} of searchExpansion(term)){
    if(!records.length)continue;
    assert.ok(records.every(r=>expected.test(r.name)));
    found=true;break;
  }
  assert.ok(found);
}
console.log('Verified',seen.size,'polycycle occupancy masks plus site symmetry, repeated methyls and cyclic branches.');
