// Run with node tools/audit-edition.mjs. No network or materialized rows.
// This audits the encoding and the decoded record stream. It does not run
// a chemistry validator, compare against PubChem, or prove graph novelty.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads';
import {expansionCount,expansionFirst,parents,editionIndex,editionFid,expandedRecord} from '../expansion.js';

const {stride,particleOffset,free,startOf,sizeOf,orders,setCount}=editionIndex;
const count=expansionCount/parents.length,end=expansionFirst+expansionCount;
const hash=()=>createHash('sha256');
const root=new URL('../',import.meta.url);
const inputs=['expansion.js','fid-ranges.js','data/expansion-templates.js','data/edition-formulas.js',
 'data/edition-sets.js','data/chain-parents.js','data/ring-parents.js','data/polycycles.js','data/particles.js',
 'data/elements.js','data/photons.js','data/rays.js'];
const sources=()=>Object.fromEntries(inputs.map(f=>[f,hash().update(readFileSync(new URL(f,root))).digest('hex')]));

function audit(p){
 const digest=hash(),parent=parents[p],particles=[],seen=new Uint8Array(count);
 let rows=0,buf='';
 for(let rank=0;rank<count;rank++){
  const fid=editionFid(p,rank);
  const cycle=Math.floor(editionIndex.offset(fid)/parents.length);
  // Exactly one FID per cycle for this parent. Two different parents
  // cannot claim the same FID because expandedRecord must return both.
  if(!Number.isSafeInteger(fid)||fid<expansionFirst||fid>=end||seen[cycle])
   throw Error('Invalid or repeated cycle at parent '+p+', rank '+rank);
  seen[cycle]=1;
  const row=expandedRecord(fid);
  if(!row?.expansion||row.fid!==fid||row.parentIndex!==p||row.family!==parent.family||
     !row.name||row.name!==row.systematicName||!row.smiles||!row.formula)
   throw Error('Invalid inverse or missing record fields at FID '+fid);
  const offset=fid-expansionFirst-particleOffset;
  let id='';
  if(offset%stride===0){
   const expected=free[(offset/stride)%free.length];
   const particle=row.diagram?.particles?.[0];
   if(row.particleCount!==1||row.diagram?.particles?.length!==1||
      particle?.kind!==expected.id||particle.name!==expected.name||particle.chargeThirds!==0||
      row.particleComposition!==expected.name||!row.name.split(';').includes(expected.name))
    throw Error('Incorrect particle at FID '+fid);
   id=expected.id;
   particles.push(fid);
  }else if(row.particleCount||row.diagram?.particles?.length)throw Error('Unexpected particle at FID '+fid);
  buf+=fid+'\t'+row.smiles+'\t'+row.formula+'\t'+row.name+'\t'+id+'\n';
  rows++;
  if((rows&255)===0){digest.update(buf);buf='';}
 }
 digest.update(buf);
 return {parentIndex:p,family:parent.family,rows,sha256:digest.digest('hex'),particles};
}

if(!isMainThread){
 const {index,threads}=workerData;
 for(let p=index;p<parents.length;p+=threads)parentPort.postMessage(audit(p));
}else{
 assert.equal(expansionCount,146_000_000);
 assert.equal(parents.length,146);
 assert.equal(count,1_000_000);
 assert.equal(stride,7300);
 assert.equal(particleOffset,5344);
 assert.equal(startOf(0),0);
 for(let i=0;i<setCount;i++)assert.equal(startOf(i+1)-startOf(i),orders[sizeOf(i)].length);
 assert.equal(startOf(setCount),count);
 const initial=sources(),start=Date.now();
 const threads=Math.min(8,Math.max(1,availableParallelism()-1));
 const results=[],families={},particles=[];
 let total=0;
 console.log('Auditing '+expansionCount+' records on '+threads+' workers');
 await Promise.all(Array.from({length:threads},(_,index)=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{index,threads}});
  w.on('error',reject);
  w.on('message',row=>{
   const {particles:ids,...summary}=row;
   particles.push(...ids);
   results[row.parentIndex]={...summary,particleCount:ids.length};
   total+=row.rows;
   if(total%20_000_000===0)console.log(total+' rows in '+Math.round((Date.now()-start)/1000)+' s');
  });
  w.on('exit',code=>code?reject(Error('Worker exited with '+code)):resolve());
 })));
 assert.equal(total,expansionCount);
 assert.equal(results.length,parents.length);
 for(const {family,rows} of results)families[family]=(families[family]||0)+rows;
 particles.sort((a,b)=>a-b);
 assert.equal(particles.length,20_000);
 for(const [i,fid] of particles.entries())assert.equal(fid,expansionFirst+particleOffset+i*stride);
 assert.deepEqual(sources(),initial,'Edition sources changed during enumeration');
 const report={
  edition:1,firstFid:expansionFirst,lastFid:end-1,rows:total,families,
  particles:{count:particles.length,firstFid:particles[0],lastFid:particles.at(-1),stride,
   rotation:free.map(p=>p.id)},
  format:'Each SHA-256 hashes UTF-8 rows by ascending rank within a parent. Fields are FID, SMILES, formula, name, particle ID (empty if absent), separated by tabs, followed by LF.',
  sources:initial,parents:results
 };
 writeFileSync(new URL('data/edition-audit.json',root),JSON.stringify(report,null,2)+'\n');
 console.log('Audited '+total+' records with '+particles.length+' particles in '+Math.round((Date.now()-start)/1000)+' s');
}
