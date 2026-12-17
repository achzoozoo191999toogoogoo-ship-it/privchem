import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {get,LAST} from '../catalog.js?v=edition3';
import {expansionFirst as start,firstEditionLast,diverseFirst,diverseLast,novelFirst,expansionLast as end,recordCount} from '../fid-ranges.js?v=edition3';
import {exportRows,exportGzip,purifiedName} from '../resource-export.js';
assert.equal(purifiedName('plücker rays;infraröntgen rays'),'pluckerraysinfraroentgenrays');

assert.equal(purifiedName('3-cyclohexyl-2-(ethylamino)-7-ethynyl-5-methylfuro[2,3-c]pyridine'),
 'cyclohexylethylaminoethynylmethylfuropyridine');
assert.equal(purifiedName('N,N-dimethyl-4-[(2-phenylethyl)amino]benzamide'),'dimethylphenylethylaminobenzamide');
assert.equal(purifiedName('trans-(3S,4aR)-3,4a-dihydro-1H-pyrrolo[2,3-b]pyridine'),'dihydropyrrolopyridine');
assert.equal(purifiedName('dibenzo[b,f]thiepine'),'dibenzothiepine');
assert.equal(purifiedName('pyrrolo[1,2-ab]indole'),'pyrroloindole');
assert.equal(purifiedName('N2,N′-dimethyl-3aH-indole'),'dimethylindole');
assert.equal(purifiedName('1,2,3,4,4a,4b,5,6,7,8,8a,9,10,10a-tetradecahydrophenanthren-3-one'),
 'tetradecahydrophenanthrenone');

// No live requests. Internal submission IDs continue straight through the
// releases, while the public FIDs jump over all 295 million rows.
const submissions=Array.from({length:224},(_,i)=>({
 fid:LAST+1+i,revision:1,title:'Entry\t'+i+'\r\nβ\u0000!',
 smiles:'C',formula:'CH4',systematic_name:i===0||i===10||i===11?'methane':null,
 component_name:i===1?'methane;neutron':null
})).reverse();
let publicPages=0,failOnce=false;
globalThis.fetch=async(url,options)=>{
 if(url.protocol==='file:')return new Response(readFileSync(url));
 assert.equal(url.pathname,'/rest/v1/privchem_catalog');
 assert.equal(options.method,'GET');
 assert.equal(options.headers.Authorization,undefined);
 publicPages++;
 if(failOnce){failOnce=false;return new Response('',{status:503});}
 const before=Number(url.searchParams.get('fid').slice(3));
 return Response.json(submissions.filter(r=>r.fid<before).slice(0,Number(url.searchParams.get('limit'))));
};
async function exported(field,first,last){
 let count=0;
 const chunks=[];
 for await(const data of exportGzip({field,first,last},n=>count=n))chunks.push(data);
 const text=gunzipSync(Buffer.concat(chunks)).toString();
 const lines=text.split('\n');
 assert.equal(lines.pop(),'');
 assert.equal(lines.length,recordCount(first,last));
 assert.equal(count,lines.length);
 const rows=new Map();
 let next=first;
 for(const row of lines){
  if(next===4||next===2821)next++;
  const fields=row.split('\t');
  assert.equal(fields.length,2);
  assert.equal(fields[0],String(next));
  rows.set(next++,fields[1]);
 }
 return rows;
}
const early=await exported('iupac',1,2969);
assert.equal(early.get(3),'');
assert.equal(early.has(4),false);
assert.equal((await exported('title',4,4)).size,0);
assert.equal(early.get(2969),(await get(2969)).name);
assert.equal(early.has(2821),false);
assert.equal((await exported('title',2821,2821)).size,0);
for(const fid of [2_002_969,10_317_617,start+4096,firstEditionLast,diverseFirst+1,diverseLast,novelFirst+1,end]){
 const rows=await exported('formula',fid-1,fid);
 assert.equal(rows.get(fid),(await get(fid)).formula);
}
assert.equal((await exported('smiles',end,end)).get(end),(await get(end)).smiles);
assert.equal(publicPages,0);
for(const [retained,i] of [[156_317_806,10],[280_317_807,11]]){
 publicPages=0;
 const boundary=await exported('iupac',retained-2,retained+2);
 const purified=await exported('purified',retained-2,retained+2);
 assert.equal(boundary.get(retained),'methane');
 assert.equal((await exported('title',retained,retained)).get(retained),'Entry '+i+' β !');
 assert.equal(publicPages,3);
 for(const [fid,name] of boundary){
  assert.ok(name);
  if(fid!==retained)assert.equal(name,(await get(fid)).systematicName);
  assert.equal(purified.get(fid),purifiedName(name));
 }
}
publicPages=0;
failOnce=true;
const names=await exported('iupac',LAST,start+5000);
assert.equal(publicPages,2);
assert.equal(names.get(LAST),(await get(LAST)).systematicName);
assert.equal(names.get(LAST+1),'methane');
assert.equal(names.get(LAST+2),'methane;neutron');
assert.equal(names.get(LAST+3),'');
assert.equal(names.get(start),(await get(start)).systematicName);
assert.equal((await exported('purified',start,start)).get(start),purifiedName(names.get(start)));
assert.equal((await exported('smiles',start-1,start)).get(start-1),'C');
assert.equal((await exported('title',LAST+1,LAST+1)).get(LAST+1),'Entry 0 β !');
publicPages=0;
const late=await exported('title',end,end+212);
assert.equal(late.get(end),(await get(end)).name);
assert.equal(late.get(end+1),'Entry 12 β !');
assert.equal(late.get(end+212),'Entry 223 β !');
assert.equal(publicPages,3);
await assert.rejects(exported('title',end+213,end+213),/Unexpected FID|Incomplete catalog/);
await assert.rejects(exported('constructor',1,2),/Unknown resource field/);
await assert.rejects(exported('iupac',2,1),/Invalid FID range/);
const cancel=new AbortController();
const rows=exportRows({first:start,last:end,field:'iupac',signal:cancel.signal});
assert.equal((await rows.next()).value.rows,4096);
cancel.abort();
await assert.rejects(rows.next(),{name:'AbortError'});

// Exercise real transfer and backpressure. The worker cannot emit multiple
// unacknowledged chunks, or finish before the last write is acknowledged.
const chunks=[];
let pending=false,done=false;
globalThis.postMessage=(data,transfer)=>{
 if(data.error)throw Error(data.error);
 if(data.chunk){
  assert.equal(pending,false);
  pending=true;
  chunks.push(structuredClone(data.chunk,{transfer}));
  setImmediate(()=>{
   pending=false;
   globalThis.onmessage({data:{ack:true}});
  });
 }
 if(data.done){
  assert.equal(pending,false);
  done=true;
  assert.equal(data.rows,25_000);
 }
};
await import('../resource-worker.js');
await globalThis.onmessage({data:{field:'iupac',first:start,last:start+24999}});
assert.ok(done&&chunks.length>=2);
assert.equal(gunzipSync(Buffer.concat(chunks)).toString().split('\n').length,25001);
console.log('Resource gzip, field selection, purification, ranges, community pagination, cancellation and worker acknowledgements passed.');
