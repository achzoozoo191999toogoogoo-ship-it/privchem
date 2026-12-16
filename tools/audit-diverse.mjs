// node tools/audit-diverse.mjs enumerates the entire edition. Add --sample
// to run only the quick RDKit checks, leaving the full report untouched.
// No network access. These checks do not establish chemical stability,
// real-world novelty, or unique connectivity across the catalog.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads';
import {diverseRecord,diverseFid,parents,diverseIndex} from '../diverse.js';
import {diverseFirst,diverseCount} from '../fid-ranges.js';

const root=new URL('../',import.meta.url);
const end=diverseFirst+diverseCount,count=diverseCount/parents.length;
const {startOf,sizeOf,setCount,orders}=diverseIndex;
const hash=()=>createHash('sha256');

// Follow static imports from the decoder, including its dictionaries and
// generated tables. Ignore dynamic imports of the search UI and worker.
function sources(){
 const digests=new Map();
 function visit(url){
  url.search='';
  assert.ok(url.href.startsWith(root.href));
  const file=url.href.slice(root.href.length);
  if(digests.has(file))return;
  const bytes=readFileSync(url);
  digests.set(file,hash().update(bytes).digest('hex'));
  if(!file.endsWith('.js'))return;
  for(const [,path] of bytes.toString().matchAll(/^(?:import|export)\s*[^;'"]*?\bfrom\s*['"](\.[^'"]+)['"]/gm))
   visit(new URL(path,url));
 }
 for(const file of ['diverse.js','fid-ranges.js','data/diverse-parents.js','data/diverse-components.js',
  'data/diverse-branches.js','data/diverse-formulas.js','data/diverse-templates.js','data/pblock-parents.js',
  'vendor/rdkit/RDKit_minimal.wasm'])visit(new URL(file,root));
 return Object.fromEntries([...digests].sort(([a],[b])=>a<b?-1:a>b?1:0));
}

function audit(p,seen){
 const digest=hash(),parent=parents[p];
 let buf='',disconnected=0,componentNames=0,firstDisconnected,firstComponent;
 for(let rank=0;rank<count;rank++){
  const fid=diverseFid(p,rank);
  if(!Number.isSafeInteger(fid)||fid<diverseFirst||fid>=end)
   throw Error('Invalid FID at parent '+p+', rank '+rank);
  // One shared bit per FID catches collisions across workers too. Count
  // plus uniqueness proves full coverage without assumptions on ordering.
  const offset=fid-diverseFirst,bit=1<<(offset&31);
  if(Atomics.or(seen,offset>>>5,bit)&bit)throw Error('Repeated FID '+fid);
  const row=diverseRecord(fid);
  if(row?.fid!==fid||row.parentIndex!==p||!row.family||row.family!==parent.family||
     !row.name||row.name!==row.systematicName||!row.smiles||!row.formula)
   throw Error('Invalid parent or missing record fields at FID '+fid);
  if(row.smiles.includes('.')){disconnected++;firstDisconnected??=rank;}
  if(row.name.includes(';')){componentNames++;firstComponent??=rank;}
  buf+=fid+'\t'+row.smiles+'\t'+row.formula+'\t'+row.name+'\n';
  if((rank&255)===255){digest.update(buf);buf='';}
 }
 digest.update(buf);
 return {parentIndex:p,family:parent.family,rows:count,disconnected,componentNames,
  sha256:digest.digest('hex'),firstDisconnected,firstComponent};
}

// Use the same WASM reader, Hill formula and charge computation as the site.
// Cover each parent, branch-count transitions, and a spread of interior ranks.
async function sample(results=[]){
 const {default:init}=await import('../vendor/rdkit/RDKit_minimal.js');
 const {properties}=await import('../molecule.js');
 const rd=await init();
 const ranks=new Set([0,count-1]);
 for(let i=1;i<setCount;i++)if(sizeOf(i)!==sizeOf(i-1)){
  ranks.add(startOf(i)-1);
  ranks.add(startOf(i));
 }
 let checked=0,disconnected=0,componentNames=0;
 for(let p=0;p<parents.length;p++){
  const selected=new Set(ranks);
  for(let i=0;i<8;i++)selected.add(Math.floor((i+(p*89%200+.5)/200)*count/8));
  const row=results[p];
  if(row?.firstDisconnected!=null)selected.add(row.firstDisconnected);
  if(row?.firstComponent!=null)selected.add(row.firstComponent);
  for(const rank of selected){
   const fid=diverseFid(p,rank),r=diverseRecord(fid);
   assert.equal(r?.parentIndex,p,'Parent at FID '+fid);
   const mol=rd.get_mol(r.smiles);
   try{
    assert.ok(mol?.is_valid(),'Invalid sampled SMILES at FID '+fid+' '+r.smiles);
    const info=properties(mol);
    assert.equal(info.charge,0,'Net charge at FID '+fid+' '+r.smiles);
    assert.equal(info.formula,r.formula,'Formula at FID '+fid+' '+r.smiles);
   }finally{mol?.delete();}
   if(r.smiles.includes('.'))disconnected++;
   if(r.name.includes(';'))componentNames++;
   checked++;
  }
 }
 return {version:rd.version(),checked,parents:parents.length,disconnected,componentNames,
  criteria:'Valid SMILES, matching combined molecular formula and zero net charge.'};
}

async function run(){
 assert.equal(diverseCount,124_000_000);
 assert.equal(parents.length,200);
 assert.equal(count,620_000);
 assert.equal(startOf(0),0);
 for(let i=0;i<setCount;i++)assert.equal(startOf(i+1)-startOf(i),orders[sizeOf(i)].length,'Set '+i);
 assert.equal(startOf(setCount),count);
 if(process.argv.includes('--sample')){console.log(await sample());return;}
 const start=Date.now(),initial=sources(),results=[];
 const elapsed=()=>Math.round((Date.now()-start)/1000)+' s';
 const threads=Math.min(8,Math.max(1,availableParallelism()-1));
 const seen=new SharedArrayBuffer(Math.ceil(diverseCount/32)*4);
 const workers=[];
 let rows=0;
 console.log('Auditing '+diverseCount+' records on '+threads+' workers');
 try{
  await Promise.all(Array.from({length:threads},(_,index)=>new Promise((resolve,reject)=>{
   const w=new Worker(new URL(import.meta.url),{workerData:{index,threads,seen}});
   workers.push(w);
   w.on('error',reject);
   w.on('message',summary=>{
    results[summary.parentIndex]=summary;
    rows+=summary.rows;
    if(rows%(count*20)===0)console.log(rows+' records in '+elapsed());
   });
   w.on('exit',code=>code?reject(Error('Worker exited with '+code)):resolve());
  })));
 }finally{await Promise.all(workers.map(w=>w.terminate()));}
 assert.equal(rows,diverseCount);
 assert.equal(results.length,parents.length);
 const rdkit=await sample(results);
 const families={},digest=hash();
 let disconnected=0,componentNames=0;
 for(const result of results){
  const {family,rows}=result;
  families[family]=(families[family]||0)+rows;
  disconnected+=result.disconnected;
  componentNames+=result.componentNames;
  digest.update(Buffer.from(result.sha256,'hex'));
  delete result.firstDisconnected;
  delete result.firstComponent;
 }
 assert.deepEqual(sources(),initial,'Decoder inputs changed during enumeration');
 const report={edition:2,firstFid:diverseFirst,lastFid:end-1,rows,families,disconnected,componentNames,rdkit,
  format:'Parent SHA-256 covers UTF-8 rows in ascending rank. Each row is FID, SMILES, formula and name separated by tabs and terminated by LF. The edition SHA-256 covers the binary parent hashes in ascending parent index. Disconnected counts dot-separated structures including salts. Component names contain a semicolon.',
  sha256:digest.digest('hex'),sources:initial,parents:results};
 writeFileSync(new URL('data/diverse-audit.json',root),JSON.stringify(report,null,2)+'\n');
 console.log('Audited '+rows+' records with '+rdkit.checked+' RDKit samples in '+elapsed());
}

if(isMainThread)await run();
else{
 const {index,threads,seen}=workerData;
 const bits=new Int32Array(seen);
 for(let p=index;p<parents.length;p+=threads)parentPort.postMessage(audit(p,bits));
}
