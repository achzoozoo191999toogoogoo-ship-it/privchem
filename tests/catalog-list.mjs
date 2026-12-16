import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageBounds,catalogSlice,latestFid,pageSize} from '../catalog-list.js';
import {expansionFirst,firstEditionLast,diverseFirst,expansionLast,recordCount,missingFid} from '../fid-ranges.js?v=edition2';
import {LAST} from '../catalog.js';

const rows=Array.from({length:14},(_,i)=>({fid:LAST+i+1,title:'Publication',revision:1})).reverse();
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
for(const top of [expansionLast,expansionLast+3]){
 const {pages,total}=pageBounds(top,1);
 assert.equal(total,top-1);
 assert.equal(pageBounds(top,pages).low,1);
 const expected=(high,low)=>Array.from({length:high-low+1},(_,i)=>high-i).filter(i=>i!==missingFid);
 for(const n of [1,2,4_960_000,4_960_001,5_840_000,5_840_001,10_800_000,10_800_001,Math.ceil((top-missingFid)/pageSize),pages]){
  const bounds=pageBounds(top,n);
  const records=await catalogSlice(bounds);
  assert.deepEqual(records.map(r=>r.fid),expected(bounds.high,bounds.low));
  assert.equal(records.length,recordCount(bounds.low,bounds.high));
  if(n>1)assert.equal(pageBounds(top,n-1).low,bounds.high+1+(bounds.high===missingFid-1));
 }
}
for(const [top,first,pages,total] of [
 [firstEditionLast,expansionFirst,5_840_000,146_000_000],
 [expansionLast,diverseFirst,4_960_000,124_000_000],
 [expansionLast,expansionFirst,10_800_001,270_000_001]
]){
 const last=pageBounds(top,pages,first);
 assert.equal(last.pages,pages);
 assert.equal(last.low,first);
 assert.equal(last.total,total);
}
console.log('Catalog paging and FID jumps verified across the expansion, community and archive boundaries.');
