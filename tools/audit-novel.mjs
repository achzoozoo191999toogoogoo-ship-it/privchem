// node tools/audit-novel.mjs checks every FID. With --sample it only checks
// dictionary coverage and independent name/structure/formula round trips.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {parents,small,groups,novelRecord,novelFid,exceptions} from '../novel.js';
import {novelFirst,novelCount,expansionLast} from '../fid-ranges.js';
import init from '../vendor/rdkit/RDKit_minimal.js';
import * as opsin from '../vendor/naming/opsin.js';
import {properties} from '../molecule.js';

const url=file=>new URL('../'+file,import.meta.url);
const sha=()=>createHash('sha256');
const inputs=['novel.js','fid-ranges.js','data/novel-parents.js','data/novel-groups.js','data/novel-exceptions.js'];
const sources=()=>Object.fromEntries(inputs.map(f=>[f,sha().update(readFileSync(url(f))).digest('hex')]));
const initial=sources();
const rd=await init();
const bytes=gunzipSync(readFileSync(url('vendor/naming/opsin-data.bin.gz')));
const files=new Map();
for(let p=0;;){
 const n=bytes.readUInt16BE(p);p+=2;if(!n)break;
 const path=bytes.toString('latin1',p,p+n);p+=n;
 const size=bytes.readUInt32BE(p);p+=4;
 files.set(path,new Int8Array(bytes.buffer,bytes.byteOffset+p,size));p+=size;
}
globalThis.opsinResource=file=>files.get(file)||null;
opsin.init();
const sample=new Set(exceptions.keys());
const varied=new Set();
for(let i=0;i<parents.length;i++){
 for(const off of [0,1,2])sample.add(novelFid(i,(i*11+off*7)%25,(i*211+off*19)%1000));
}
sample.add(novelFirst);sample.add(expansionLast);
const mismatches=[];
for(const fid of sample){
 const r=novelRecord(fid),m=rd.get_mol(r.smiles);
 const s=opsin.parseToSmiles(r.name),n=s&&rd.get_mol(s);
 try{
  assert.ok(m?.is_valid(),r.smiles);
  const info=properties(m);
  assert.equal(info.formula,r.formula,r.smiles);
  assert.equal(info.charge,0);
  if(!n||m.get_smiles()!==n.get_smiles())mismatches.push([fid,r.name,m.get_smiles(),n?.get_smiles()]);
  const graph=m.get_smiles();
  assert.ok(!varied.has(graph),r.name);
  varied.add(graph);
 }finally{m?.delete();n?.delete();}
}
if(mismatches.length)console.error(mismatches.slice(0,10));
assert.equal(mismatches.length,0,'Name round trips');
console.log('OPSIN and RDKit matched',sample.size,'rows');
if(process.argv.includes('--sample'))process.exit(0);
assert.equal(novelCount,parents.length*small.length*groups.length);
const seen=new Uint8Array(novelCount),digest=sha();
let buf='',special=0,rows=0;
const families={};
for(let g=0;g<groups.length;g++)for(let s=0;s<small.length;s++)for(let p=0;p<parents.length;p++){
 const fid=novelFid(p,s,g),i=fid-novelFirst;
 if(seen[i]!==0)throw Error('Repeated or invalid FID '+fid);
 seen[i]=1;
 const r=novelRecord(fid);
 if(r.fid!==fid||!r.name||r.name!==r.systematicName||!r.smiles||!r.formula||r.smiles.includes('.'))
  throw Error('Invalid row '+fid);
 if(exceptions.has(fid))special++;
 else if(r.parentIndex!==p||!r.name.includes(small[s].name)||!r.name.includes(groups[g].name))
  throw Error('Wrong substitution at '+fid);
 families[r.family]=(families[r.family]||0)+1;
 buf+=fid+'\t'+r.smiles+'\t'+r.formula+'\t'+r.name+'\n';
 if(++rows%4096===0){digest.update(buf);buf='';}
 if(rows%5000000===0)console.log(rows,'records checked');
}
assert.equal(special,100);assert.equal(rows,novelCount);assert.ok(!seen.includes(0));
assert.deepEqual(sources(),initial);
const report={edition:3,firstFid:novelFirst,lastFid:expansionLast,rows,parents:new Set(parents.map(p=>p.name)).size,
 placements:parents.length,simpleBranches:small.length,modularBranches:groups.length,complexRecords:special,
 families,rdkit:rd.version(),opsinRoundTrips:sample.size,
 format:'SHA-256 of UTF-8 rows in group, simple branch, placement order. Each row is FID, SMILES, formula and name separated by tabs and terminated by LF.',
 sha256:digest.update(buf).digest('hex'),sources:initial};
writeFileSync(url('data/novel-audit.json'),JSON.stringify(report,null,2)+'\n');
console.log('Checked',rows,'FIDs and',special,'special records.',report.sha256);
