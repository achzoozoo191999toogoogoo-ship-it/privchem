import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import manifest from '../data/manifest.js';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {describe} from '../molecule.js';
import {get} from '../catalog.js';
import {archiveMatch} from '../archive-match.js';

// Test against the actual static assets, with no network or account.
const files=[];
globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:');
  files.push(url.pathname);
  return new Response(readFileSync(url));
};
const rd=await init();
globalThis.initRDKitModule=async()=>rd;

// Each generated FID must occur exactly once. Validate the shard layout
// and candidate boundaries without retaining millions of decoded strings.
const seen=new Uint8Array(manifest.expansionFirst+manifest.expansionCount);
let count=0,largest=0,common;
for(let b=0;b<256;b++){
  const path='../data/by-formula/'+b.toString(16).padStart(2,'0')+'.bin';
  const data=gunzipSync(readFileSync(new URL(path,import.meta.url)));
  assert.equal(data.toString('ascii',0,4),'PCF1');
  let pos=4;
  while(pos<data.length){
    const len=data[pos],n=data.readUInt16LE(pos+1),bytes=data.readUInt32LE(pos+3);
    const formula=data.toString('ascii',pos+7,pos+7+len);
    if(n>largest){largest=n;common=formula;}
    pos+=7+len;
    for(let i=0;i<n;i++,pos+=3){
      const fid=data.readUIntLE(pos,3);
      assert.ok(fid>=manifest.originalFirst&&fid<seen.length&&!seen[fid]);
      seen[fid]=1;
    }
    const end=pos+bytes;
    for(let i=0;i<n;i++){
      if(data[pos]===33){
        pos=data.indexOf(0,pos+1)+1;
        assert.ok(pos>0);
      }else pos+=5;
    }
    assert.equal(pos,end);
    count+=n;
  }
  assert.equal(pos,data.length);
}
assert.equal(count,manifest.originalCount+manifest.expansionCount);

const first=manifest.originalFirst,exp=manifest.expansionFirst;
const special=gunzipSync(readFileSync(new URL('../data/special.bin',import.meta.url)))
  .toString('ascii').trim().split('\n');
const sample=re=>exp+Number(special.find(row=>re.test(row)).split('|')[0]);
for(const fid of [first,first+9999,first+10000,exp-1,exp,exp+39999,exp+40000,
                  seen.length-1,sample(/\|!/),sample(/\|.[^|]{0,3}q/),sample(/\|.[^|]{0,3}r/)]){
  const {smiles,formula}=await get(fid);
  const target=await describe(smiles);
  assert.equal(target.formula,formula);
  files.length=0;
  assert.deepEqual(await archiveMatch(formula,s=>s===smiles),{fid});
  assert.ok(files.length<=1&&files.every(s=>s.includes('/by-formula/')));
  // Check canonicalization on samples whose catalog spelling may differ.
  if(fid===exp||smiles.includes('.')){
    const hit=await archiveMatch(formula,s=>{
      const mol=rd.get_mol(s);
      try{return mol.get_smiles()===target.smiles;}finally{mol.delete();}
    });
    assert.equal(hit.fid,fid);
  }
}
let visits=0;
assert.equal(await archiveMatch(common,()=>{visits++;return false;}),null);
assert.equal(visits,largest);
assert.equal(await archiveMatch('Xe',()=>assert.fail()),null);
const controller=new AbortController();
await assert.rejects(archiveMatch(common,()=>{controller.abort();return false;},controller.signal),{name:'AbortError'});
await assert.rejects(archiveMatch(common,()=>assert.fail(),controller.signal),{name:'AbortError'});
console.log('Verified all',count,'IDs, chunk boundaries, salts, isotope formulas, largest bucket ('+largest+'), misses and cancellation.');
