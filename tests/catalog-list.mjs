import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageBounds,catalogSlice,latestFid,pageSize} from '../catalog-list.js';
import {expansionFirst,firstEditionLast,diverseFirst,diverseLast,novelFirst,expansionLast,recordCount,missingFids} from '../fid-ranges.js?v=edition3';
import {LAST} from '../catalog.js';

const rows=Array.from({length:15},(_,i)=>({fid:LAST+i+1,title:'Publication',revision:1})).reverse();
globalThis.fetch=async url=>{
 if(url.protocol==='file:')return new Response(readFileSync(url));
 assert.equal(url.pathname,'/rest/v1/privchem_catalog');
 const before=url.searchParams.get('fid');
 return Response.json(rows.filter(r=>!before||r.fid<Number(before.slice(3))).slice(0,Number(url.searchParams.get('limit'))));
};
assert.equal(await latestFid(),expansionLast+3);
const crossing=await catalogSlice({low:firstEditionLast,high:diverseFirst});
assert.deepEqual(crossing.map(r=>r.fid),[156_317_807,156_317_806,156_317_805]);
assert.equal(crossing[1].published,true);
const boundary=await catalogSlice({low:diverseLast,high:novelFirst});
assert.deepEqual(boundary.map(r=>r.fid),[280_317_808,280_317_807,280_317_806]);
assert.equal(boundary[1].published,true);
assert.equal(pageBounds(29,1).low,5);
assert.equal(pageBounds(29,2).high,3);
assert.deepEqual((await catalogSlice(pageBounds(5,1))).map(r=>r.fid),[5,3,2,1]);
assert.deepEqual((await catalogSlice({low:4,high:5})).map(r=>r.fid),[5]);
assert.deepEqual((await catalogSlice({low:3,high:4})).map(r=>r.fid),[3]);
assert.deepEqual(await catalogSlice(pageBounds(4,1,4)),[]);
for(const top of [expansionLast,expansionLast+3]){
 const {pages,total}=pageBounds(top,1);
 assert.equal(total,top-2);
 assert.equal(pageBounds(top,pages).low,1);
 const expected=(high,low)=>Array.from({length:high-low+1},(_,i)=>high-i).filter(i=>!missingFids.includes(i));
 for(const n of [1,2,1_000_000,1_000_001,5_960_000,5_960_001,11_800_000,11_800_001,11_800_002,Math.ceil((top-2821)/pageSize),pages]){
  const bounds=pageBounds(top,n);
  const records=await catalogSlice(bounds);
  assert.deepEqual(records.map(r=>r.fid),expected(bounds.high,bounds.low));
  assert.equal(records.length,recordCount(bounds.low,bounds.high));
  if(n>1)assert.equal(recordCount(bounds.high+1,pageBounds(top,n-1).low-1),0);
 }
}
for(const [top,first,pages,total] of [
 [firstEditionLast,expansionFirst,5_840_000,146_000_000],
 [diverseLast,diverseFirst,4_960_000,124_000_000],
 [expansionLast,novelFirst,1_000_000,25_000_000],
 [expansionLast,expansionFirst,11_800_001,295_000_002]
]){
 const last=pageBounds(top,pages,first);
 assert.equal(last.pages,pages);
 assert.equal(last.low,first);
 assert.equal(last.total,total);
}
console.log('Catalog paging and FID jumps verified across the expansion, community and archive boundaries.');
