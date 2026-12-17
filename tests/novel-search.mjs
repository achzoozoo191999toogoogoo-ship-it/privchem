import assert from 'node:assert/strict';
import {novelFirst,novelCount,expansionLast} from '../fid-ranges.js?v=edition3';
import {parents,novelRecord,novelFid,exceptions,searchNovel,expansionCandidates} from '../novel.js?v=edition3';

// No HTTP or full-edition materialization. Check IDs on every page and
// ensure a direct lookup doesn't get repeated during partial matching.
async function results(term,limit=Infinity,batchSize=128){
 const rows=new Map();
 let previous=0;
 for await(const {records,scanned} of searchNovel(term,{batchSize})){
  assert.ok(scanned>=previous&&scanned<=novelCount);
  assert.ok(records.length<=batchSize);
  previous=scanned;
  for(const row of records){
   assert.ok(row.fid>=novelFirst&&row.fid<=expansionLast);
   assert.ok(!rows.has(row.fid),'Repeated FID '+row.fid);
   rows.set(row.fid,row);
   if(rows.size===limit)return rows;
  }
 }
 assert.equal(previous,novelCount);
 return rows;
}

for(const q of ['','expansion']){
 const rows=await results(q,100,7);
 assert.deepEqual([...rows.keys()],Array.from({length:100},(_,i)=>expansionLast-i));
 assert.ok(new Set([...rows.values()].map(r=>r.family)).size>=7);
}
for(const family of new Set(parents.map(p=>p.family))){
 const rows=await results(family,8,4);
 assert.equal(rows.size,8);
 assert.ok([...rows.values()].every(r=>r.family===family));
}
for(const q of ['particles','isotopes','mixtures','metals','benzene;methane','nonexistentfragment']){
 assert.equal((await results(q)).size,0);
}
const special=exceptions.values().next().value;
for(const fid of [novelFirst,expansionLast,special.fid,novelFid(790,0,0)]){
 const row=novelRecord(fid);
 for(const term of [row.name,row.smiles]){
  assert.equal((await searchNovel(term).next()).value.records[0].fid,fid);
  assert.ok((await results(term)).has(fid));
 }
 const exact=(await searchNovel(row.formula,{batchSize:3}).next()).value.records;
 assert.ok(exact.length&&exact.every(r=>r.formula===row.formula));
}
const formula=special.formula;
const matching=await results(formula);
assert.ok(matching.has(special.fid));
assert.ok([...matching.values()].every(row=>row.formula.includes(formula)));
for(const {fid} of expansionCandidates(formula))assert.ok(matching.has(fid));

// Cover both template orders, both alphabetical orders, and a fragment
// spanning a locant, the full variable branch and the start of its suffix.
const compact=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
for(const [p,s] of [[0,0],[2,2]]){
 const record=novelRecord(novelFid(p,s,0));
 const part=compact(record.name.slice(1,-4));
 const graph=record.smiles.slice(2,-1);
 const byName=await results(part),byGraph=await results(graph);
 assert.ok(byName.has(record.fid)&&byGraph.has(record.fid));
 assert.ok([...byName.values()].every(r=>compact(r.name).includes(part)));
 assert.ok([...byGraph.values()].every(r=>r.smiles.includes(graph)));
}
const cancel=new AbortController();
const pages=searchNovel('expansion',{batchSize:5,signal:cancel.signal});
await pages.next();
cancel.abort();
await assert.rejects(pages.next(),{name:'AbortError'});
await assert.rejects(searchNovel('mixtures',{signal:cancel.signal}).next(),{name:'AbortError'});
console.log('Third edition search verified for names, SMILES, formula, families, exceptions, pagination and cancellation.');
