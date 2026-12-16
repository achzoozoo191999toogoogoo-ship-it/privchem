// The source catalog pages run newest first. Export ascending FIDs in
// bounded windows so a range can be downloaded independently and joined.
import {FIRST,LAST,page} from './catalog.js?v=edition2';
import {expansionFirst,firstEditionLast,diverseFirst,expansionLast,recordCount,isGenerated} from './fid-ranges.js?v=edition2';
import {listPublic} from './remote-records.js?v=edition2';

// Remove only fusion descriptors, not whole bracketed substituents.
const fusion=/\[(?:[\d.,:′'’-]+[a-z]{1,2}|[a-z])(?:[\d.,:′'’-]+[a-z]{1,2})*[\d.,:′'’-]*\]/g;
const stereo=/\((?:\d*[a-z]?[RSEZrs](?:,\d*[a-z]?[RSEZrs])*|[+±−-])\)|\b(?:cis|trans|rac|rel|meso|endo|exo|syn|anti|[DL])-/g;
const locants=/\b\d+[a-z]?H?['′’]*(?=[,)-])|\b[CNOSPHREZ]['′’\d]*(?=[,)-])/g;
const nonLetters=/[^a-z]+/g;
const controls=/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g;
export function purifiedName(name){
 return name.replace(fusion,'').replace(stereo,'').replace(locants,'').toLowerCase().replace(nonLetters,'');
}

// A contributed title can be arbitrary. Only generated catalog entries
// store their calculated name in the title field.
const iupac=r=>r.systematicName||r.componentName||(!r.published&&!r.catalogEntry?r.name:'')||'';
const fields={iupac,purified:r=>purifiedName(iupac(r)),smiles:r=>r.smiles,formula:r=>r.formula,title:r=>r.name};

// A full export crosses hundreds of compressed files. Retry a failed
// read before emitting its rows, so a transient outage won't duplicate
// a block or immediately discard a long-running download.
async function readWindow(community,before,limit,signal){
 for(let attempt=0;;attempt++){
  try{
   if(community)return (await listPublic({before,limit,signal})).records;
   return await page(before,limit,{signal});
  }catch(error){
   signal?.throwIfAborted();
   if(attempt>=2||error.status<500&&error.status!==429)throw error;
   await new Promise(resolve=>setTimeout(resolve,attempt?1600:400));
  }
 }
}

export async function* exportRows({field,first,last,signal}){
 if(!Object.hasOwn(fields,field))throw Error('Unknown resource field.');
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<FIRST||last<first||last>=Number.MAX_SAFE_INTEGER)
  throw Error('Invalid FID range.');
 const pick=fields[field],encoder=new TextEncoder();
 let rows=0;
 for(let low=first;low<=last;){
  signal?.throwIfAborted();
  const community=low>LAST&&!isGenerated(low);
  const end=low<=LAST?LAST:low<expansionFirst?expansionFirst-1:low<=firstEditionLast?firstEditionLast:
   low<diverseFirst?diverseFirst-1:low<=expansionLast?expansionLast:last;
  const high=Math.min(end,last,low+(community?100:4096)-1);
  const limit=recordCount(low,high);
  if(limit){
   const batch=await readWindow(community,high+1,limit,signal);
   signal?.throwIfAborted();
   // Fail closed on a truncated server response or a missing catalog page.
   // Otherwise a partial export could look like a successful full download.
   if(batch.length!==limit)throw Error('Incomplete catalog near FID '+low+'. Please retry.');
   let text='',prev=low-1;
   for(let i=batch.length-1;i>=0;i--){
    const r=batch[i];
    if(r.fid<=prev||r.fid>high||!recordCount(r.fid,r.fid))throw Error('Unexpected FID near '+low+'. Please retry.');
    prev=r.fid;
    const value=pick(r)||'';
    text+=r.fid+'\t'+value.replace(controls,' ')+'\n';
   }
   rows+=limit;
   yield {bytes:encoder.encode(text),rows};
  }
  low=high+1;
 }
}

export async function* exportGzip(options,onProgress){
 const source=exportRows(options);
 const stream=new ReadableStream({
  async pull(controller){
   const {value,done}=await source.next();
   if(done){controller.close();return;}
   controller.enqueue(value.bytes);
   onProgress?.(value.rows);
  },
  cancel(){return source.return();}
 });
 const reader=stream.pipeThrough(new CompressionStream('gzip')).getReader();
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)return;
   yield value;
  }
 }finally{await reader.cancel().catch(()=>{});}
}
