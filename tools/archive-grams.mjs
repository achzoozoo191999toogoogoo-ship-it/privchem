// node tools/archive-grams.mjs
// Build a conservative file selection index over the 10,314,648 older
// generated compounds. Each 3-, 4- or 6-character gram maps to a bit per file.
// Every selected file still gets an exact substring check at search time.
// Rebuild whenever name normalization, manifests or the source files change.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {availableParallelism} from 'node:os';
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads';
import assert from 'node:assert/strict';
import manifest from '../data/manifest.js';
import {page} from '../catalog.js';

// The last slot is the existing special.bin index. Group its metals and
// isotopes together so one lookup replaces hundreds of individual reads.
const files=manifest.files,slots=files.length+1,width=1+Math.ceil(slots/32);
function insert(keys,s){
 let value=0,n=0;
 for(let i=0;i<s.length;i++){
  const c=s.charCodeAt(i);
  const digit=c>=48&&c<=57?c-48:c>=97&&c<=122?c-87:c>=65&&c<=90?c-55:-1;
  if(digit<0)continue;
  value=(value%60466176)*36+digit;
  n++;
  if(n>=3)keys.add(value%46656);
  if(n>=4)keys.add(46656+value%1679616);
  if(n>=6)keys.add(46656+1679616+value);
 }
}
if(!isMainThread){
 globalThis.fetch=async url=>new Response(readFileSync(url));
 const {thread,threads}=workerData;
 const data=file=>gunzipSync(readFileSync(new URL('../data/'+file+'.bin',import.meta.url))).toString().trimEnd().split('\n');
 const special=new Map(data('special').map(row=>{
  const sep=row.indexOf('|');
  return [manifest.expansionFirst+Number(row.slice(0,sep)),row.slice(sep+1)];
 }));
 assert.equal(special.size,manifest.specialCount);
 const specials=new Set();
 let indexed=0;
 for(let i=thread;i<files.length;i+=threads){
  const [file,offset,count]=files[i];
  const first=(file.startsWith('ext')?manifest.expansionFirst:manifest.originalFirst)+offset;
  const rows=await page(first+count,count),keys=new Set();
  const raw=file.startsWith('ext')?data(file):null;
  assert.equal(rows.length,count);
  for(let j=0;j<count;j++){
   const row=rows[j];
   assert.equal(row.fid,first+count-j-1);
   const indexedRow=!!(row.metal||row.isotope);
   assert.equal(indexedRow,special.has(row.fid));
   if(indexedRow){
    assert.equal(raw[j],special.get(row.fid));
    indexed++;
   }
   const target=indexedRow?specials:keys;
   insert(target,row.name);
   for(const alias of row.aliases||[])insert(target,alias);
   insert(target,row.formula);
   insert(target,row.smiles);
  }
  const ids=Uint32Array.from(keys);
  parentPort.postMessage({i,ids},[ids.buffer]);
 }
 parentPort.postMessage({i:files.length,ids:Uint32Array.from(specials),indexed});
}else{
 const index=new Map(),threads=Math.min(6,Math.max(1,availableParallelism()-1));
 let count=0,total=0;
 await Promise.all(Array.from({length:threads},(_,thread)=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{thread,threads}});
  w.on('message',({i,ids,indexed=0})=>{
   total+=indexed;
   for(const id of ids){
    let row=index.get(id);
    if(!row){row=new Uint32Array(width);row[0]=id;index.set(id,row);}
    row[1+(i>>>5)]|=1<<(i&31);
   }
   if(i!==files.length&&++count%100===0)console.log(count,'files indexed');
  });
  w.once('error',reject);
  w.once('exit',status=>status?reject(Error('Index worker failed')):resolve());
 })));
 assert.equal(count,files.length);
 assert.equal(total,manifest.specialCount);
 const table=new Uint32Array(2+width*index.size);
 table[0]=0x50434732;table[1]=slots;
 let offset=2;
 for(const id of [...index.keys()].sort((a,b)=>a-b)){
  table.set(index.get(id),offset);
  offset+=width;
 }
 const data=gzipSync(table,{level:9});
 writeFileSync(new URL('../data/archive-grams.bin',import.meta.url),data);
 console.log(count,'files,',index.size,'grams,',data.length,'bytes');
}
