import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COUNT,LAST,get,isExpansionFid,page,randomFid,search} from '../catalog.js';
import {expansionFirst,expansionCount} from '../expansion.js?v=ring15';
import {oldToCurrent} from '../fid-ranges.js';

const first=10_317_806,last=156_317_805;
assert.equal(expansionFirst,first);
assert.equal(expansionCount,last-first+1);
assert.equal(LAST,10_317_795);
assert.equal(COUNT,156_317_794);
const fetched=[];
globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:');
  fetched.push(url.pathname);
  return new Response(readFileSync(url));
};

// The static random picker skips the ten existing publications.
const random=Math.random;
try{
  for(const [index,fid] of [[0,1],[COUNT-expansionCount,first],[COUNT-1,last]]){
    Math.random=()=>(index+.5)/COUNT;
    assert.equal(randomFid(),fid);
  }
}finally{Math.random=random;}
for(const fid of [LAST,LAST+1,first-1,last+1,first+.5,1_000_000_000_000]){
  assert.equal(isExpansionFid(fid),false);
}
for(const fid of [first,last,first+123456]){
  assert.ok(isExpansionFid(fid));
  const record=await get(String(fid));
  assert.equal(record.fid,fid);
  assert.ok(record.name);
  const hits=await Array.fromAsync(search('FID: '+fid.toLocaleString('en-US')));
  assert.deepEqual(hits,[{records:[record],scanned:COUNT}]);
}
const ids=records=>records.map(r=>r.fid);
assert.deepEqual(ids(await page(null,3)),[last,last-1,last-2]);
assert.deepEqual(ids(await page(last-2,2)),[last-3,last-4]);
assert.deepEqual(fetched,[],'generated FIDs must work without downloading the legacy archive');
assert.deepEqual(ids(await page(first+2,4)),[first+1,first,LAST,LAST-1]);
assert.deepEqual(ids(await page(first-1,2)),[LAST,LAST-1]);
assert.equal(await get(LAST+1),null);
assert.equal((await get(oldToCurrent(245999999))).smiles,'c1(CF)cnc2c(Oc3ccccc3)csc2c1(c3cccs3)');
assert.equal((await get(oldToCurrent(156317806))).smiles,'c1(Cl)c(Cc3ccccc3)nc2sc(CCl)c(NCC)c2c1');
assert.equal((await get(100003650)).particleComposition,'neutron');
assert.equal((await get(oldToCurrent(245996350))).particleComposition,'protonium');

const cancel=new AbortController();
const iter=search('expansion',{batchSize:4,signal:cancel.signal});
const hits=new Set();
let scanned=0;
for await(const part of iter){
  assert.ok(part.scanned>=scanned&&part.scanned<=COUNT);
  scanned=part.scanned;
  assert.ok(part.records.length<=4);
  for(const record of part.records){
    assert.ok(isExpansionFid(record.fid));
    assert.ok(!hits.has(record.fid));
    hits.add(record.fid);
  }
  if(hits.size>=8)break;
}
assert.equal(hits.size,8);
const interrupted=search('expansion',{signal:cancel.signal});
assert.ok((await interrupted.next()).value.records.length);
cancel.abort();
await assert.rejects(interrupted.next(),{name:'AbortError'});
await assert.rejects(get(first,{signal:cancel.signal}),{name:'AbortError'});
await assert.rejects(page(null,1,{signal:cancel.signal}),{name:'AbortError'});
await assert.rejects(search('particles',{signal:cancel.signal}).next(),{name:'AbortError'});

// The eight historical particle drawings and the new evenly distributed
// entries share one paginated collection. Never scan unrelated bulk shards.
let legacy=0,previous=0;
const particles=new Set();
for await(const part of search('particles',{batchSize:256})){
  assert.ok(part.scanned>=previous&&part.scanned<=COUNT);
  previous=part.scanned;
  for(const r of part.records){
    if(!isExpansionFid(r.fid)){legacy++;continue;}
    assert.ok(!particles.has(r.fid));
    particles.add(r.fid);
  }
}
assert.equal(previous,COUNT);
assert.equal(legacy,8);
assert.equal(particles.size,20_000);
const order=[...particles].sort((a,b)=>a-b);
assert.equal(order[0],first+5344);
assert.equal(order.at(-1),last-1955);
for(let i=1;i<order.length;i++)assert.equal(order[i]-order[i-1],7300);
assert.ok(fetched.every(path=>path.includes('/archive-')));

// Exact lookups in the new range should work before any legacy bulk shard
// finishes downloading, and ending the search must cancel outstanding reads.
const fetchFile=globalThis.fetch;
let outstanding=0;
try{
  globalThis.fetch=(url,{signal})=>{
    if(url.pathname.includes('/archive-'))return fetchFile(url);
    outstanding++;
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>{
      outstanding--;
      reject(signal.reason);
    },{once:true}));
  };
  const target=await get(last);
  for(const term of [target.name,target.smiles,target.formula]){
    let found=false;
    const signal=AbortSignal.timeout(15000);
    for await(const {records} of search(term,{signal})){
      if(records.some(r=>term===target.formula?r.formula===term:r.fid===last)){
        found=true;
        break;
      }
    }
    assert.ok(found,term);
    assert.equal(outstanding,0);
  }
}finally{globalThis.fetch=fetchFile;}

// Exercise the real worker's continuation protocol. Archive index hits
// request hydration on the main thread, generated matches are ready to show.
globalThis.onmessage=null;
let response;
globalThis.postMessage=data=>{if(!data.progress)response=data;};
await import('../search-worker.js');
async function request(query){
  response=undefined;
  await onmessage({data:{query}});
  assert.ok(response&&!response.error,response?.error);
  return response;
}
const old=await request('hectenyl coa');
assert.ok(old.matches.some(r=>r.catalogEntry&&r.fid===2275));
const start=await request('expansion'),next=await request();
assert.equal(start.done,false);
assert.ok(start.matches.length&&next.matches.length);
assert.ok(next.scanned>=start.scanned);
const rows=start.matches.concat(next.matches);
assert.equal(new Set(ids(rows)).size,rows.length);
assert.ok(rows.every(r=>isExpansionFid(r.fid)&&r.name));
const direct=await request('FID '+first);
assert.equal(direct.done,true);
assert.deepEqual(ids(direct.matches),[first]);
console.log('Verified 146 million expansion range, FID routing, pagination, cancellation and 20,008 particle results.');
