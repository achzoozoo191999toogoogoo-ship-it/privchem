import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ARCHIVE_COUNT, COUNT, archivedRecords, get, page, search} from '../catalog.js';

// Check the stored rows before the catalog normalizes their source labels.
globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:');
  const data=readFileSync(url);
  if(url.pathname.includes('/archive-')){
    for(const row of gunzipSync(data).toString().trimEnd().split('\n')){
      const record=JSON.parse(row);
      assert.deepEqual(Object.keys(record).filter(k=>/fid$/i.test(k)),['fid']);
      if(!url.pathname.endsWith('/archive-search.bin')){
        assert.equal(record.source,'PrivChem');
        assert.equal(record.family,'PrivChem compound');
      }
    }
  }
  return new Response(data);
};

const index=await archivedRecords();
assert.equal(ARCHIVE_COUNT,3145);
assert.equal(COUNT,305_317_793);
assert.equal(await get(4),null);
assert.ok(!index.some(row=>row.fid===4));
assert.deepEqual((await page(6,3)).map(row=>row.fid),[5,3,2]);
assert.deepEqual((await Array.fromAsync(search('FID 4'))).flatMap(x=>x.records),[]);
assert.equal(await get(156_317_806),null,'Community submissions stay outside the static archive');
assert.equal(index.length,ARCHIVE_COUNT);
assert.equal(new Set(index.map(r=>r.fid)).size,ARCHIVE_COUNT);
for(const {fid,name} of index){
  const record=await get(fid);
  assert.equal(record.fid,fid);
  assert.equal(record.name,name);
  assert.ok(record.catalogEntry);
  assert.ok(!Object.keys(record).includes('catalogEntry'));
}
assert.equal(await get(2821),null);
assert.deepEqual((await page(10_317_618,2)).map(r=>r.fid),[10_317_617,10_317_616]);
assert.deepEqual((await page(2970,2)).map(r=>r.fid),[2969,2968]);
const matches=[];
for await(const {records} of search('FID 2003147'))matches.push(...records.map(r=>r.fid));
assert.deepEqual(matches,[2_003_147,10_317_795]);
console.log('Verified all 3,145 archive records, combined total, page boundaries and remapped FID search.');
