import {modernName} from './modern-names.js?v=names16';
import {parents,expansionFirst,expansionCount,editionIndex,expandedRecord,editionFid,expansionCandidates} from './expansion.js?v=edition2';
const {free,stride,particleOffset,keys,delta,groups,formula,setCount,orders,sizeOf,startOf,build,prefixes}=editionIndex;
const end=expansionFirst+expansionCount;
const metalNames=new Set('silver potassium sodium lithium caesium rubidium'.split(' '));
const indexed=new Set(['heterocycles','alkanes','alkenes','alkynes','large molecules','expansion']);
const compact=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
// A query like "octamethylicosahydropicenediol" omits the lists of
// locants, including fused-ring positions such as 4a and 12b.
const unnumbered=s=>compact(s.replace(/\b\d+[a-z]?(?:,\d+[a-z]?)*-/gi,''));
const matches=(r,raw,q,k)=>r.name.toLowerCase().includes(q)||k&&compact(r.name).includes(k)||
 r.smiles.includes(raw)||r.formula.toLowerCase().includes(q)||
 parents[r.parentIndex].repeat&&k&&unnumbered(r.name).includes(k);

// Parse the recorded branch notation directly. This gives pasted SMILES and
// full names priority even if their parent is at the very end of the index.
function* exact(raw,q){
 if(/^C\d+(?:[A-Z][a-z]?\d*)*$/.test(raw)){
  yield* expansionCandidates(raw);return;
 }
 const candidate=q.split(';').find(x=>!free.some(p=>p.name===x))||q;
 for(let p=0;p<parents.length;p++){
  const {parts,locants,prefix,name,repeat}=parents[p];
  const byName=candidate.endsWith(name.toLowerCase())&&candidate.startsWith(prefix);
  const bySmiles=raw.startsWith(parts[0])&&raw.endsWith(parts[4]);
  if(!byName&&!bySmiles)continue;
  const ids=[];
  for(let g=0;g<groups.length;g++){
   const {branch,name}=groups[g];
   if(bySmiles&&raw.includes(branch)||byName&&(candidate.includes('-'+name.toLowerCase())||repeat?.group===g))ids.push(g);
  }
  if(!ids.length)continue;
  const possible=new Set(ids);
  for(let i=0;i<setCount;i++){
   const n=sizeOf(i);
   if(n>ids.length)break;
   let allowed=true;
   for(let h=0;h<n;h++)if(!possible.has(keys[i*4+h])){allowed=false;break;}
   if(!allowed)continue;
   for(let j=0;j<orders[n].length;j++){
    if(!bySmiles&&!orders[n][j].every((pos,h)=>repeat?.group===keys[i*4+h]||candidate.includes(locants[pos]+'-'+groups[keys[i*4+h]].name.toLowerCase())))continue;
    const row=build(editionFid(p,startOf(i)+j),p,i,j);
    if(row.smiles===raw||row.name.toLowerCase()===q)yield row;
   }
  }
 }
}

// A residue's formula is shared by all permutations. Reject impossible
// parent/branch combinations before expanding locants or allocating records.
function* scan(raw,q,k){
 const byFormula=/^[chbrlfinosagk0-9]+$/.test(q);
 const bySmiles=/^[A-Za-z0-9\[\]#=+().-]+$/.test(raw);
 const words=q.match(/[a-z]+/g)||[];
 const components=groups.map(g=>g.name.toLowerCase());
 const particleTerm=free.some(item=>item.name.includes(q)||k&&compact(item.name).includes(k));
 if(particleTerm||q.includes(';')){
  for(let fid=end-stride+particleOffset;fid>=expansionFirst;fid-=stride){
   const row=expandedRecord(fid);
   if(matches(row,raw,q,k))yield row;
  }
  if(q.includes(';'))return;
 }
 const smileTokens=raw.match(/[a-zA-Z]+/g)||[];
 for(let p=0;p<parents.length;p++){
  const parent=parents[p],root=(parent.prefix+parent.name).toLowerCase();
  const repeated=parent.repeat;
  const variants=repeated?[0,1].map(n=>prefixes[repeated.positions.length+n]+groups[repeated.group].name):[];
  const core=parent.parts.join('');
  // A word can span the last prefix and parent. For those suffixes retain
  // the corresponding branch. Digits and punctuation are checked on output.
  const required=words.map(w=>{
   if(root.includes(w)||variants.some(s=>(s+unnumbered(root)).includes(w)))return null;
   return components.map(s=>s.includes(w)||compact(s+root).includes(w));
  }).filter(Boolean);
  const chemical=smileTokens.filter(w=>!core.includes(w)).map(w=>groups.map(g=>g.branch.includes(w)));
  const possibleName=required.every(a=>a.some(Boolean));
  const possibleSMILES=bySmiles&&chemical.every(a=>a.some(Boolean));
  const possibleFormula=byFormula;
  if(!possibleName&&!possibleSMILES&&!possibleFormula){yield null;continue;}
  const accepts=(checks,i,n)=>checks.every(mask=>{
   for(let h=0;h<n;h++)if(mask[keys[i*4+h]])return true;
   return false;
  });
  for(let i=0;i<setCount;i++){
   if(i%2048===0)yield null;
   const n=sizeOf(i);
   const namePossible=possibleName&&accepts(required,i,n);
   const graphPossible=possibleSMILES&&accepts(chemical,i,n);
   const formulaPossible=possibleFormula&&formula(parent.code+delta[i],parent.metal).toLowerCase().includes(q);
   if(!namePossible&&!graphPossible&&!formulaPossible)continue;
   const rank=startOf(i);
   for(let j=0;j<orders[n].length;j++){
    const fid=editionFid(p,rank+j);
    if(particleTerm&&(fid-expansionFirst)%stride===particleOffset)continue;
    const row=build(fid,p,i,j);
    if(formulaPossible||matches(row,raw,q,k))yield row;
   }
  }
 }
}

export async function* findRecords(raw,{signal,batchSize=24}={}){
 const q=modernName(raw).toLowerCase().replace(/\bcesium\b/g,'caesium'),k=compact(q);
 let records=[],scanned=0;
 const particle=/^particles?$/.test(q);
 const metal=/^(?:metals?|metal salts?|heavy metals?)$/.test(q)||metalNames.has(q)||/^\[[A-Z][a-z]?\+\]$/.test(raw);
 const category=indexed.has(q)||metal||!q||q==='tetralone';
 if(/^(?:isotopes?|deuterium|deuterio|tritium|tritio|\[2h\]|\[3h\]|²h|³h)$/.test(q)){
  yield {records,scanned:expansionCount};return;
 }
 function* entries(){
  if(particle){
   for(let f=end-stride+particleOffset;f>=expansionFirst;f-=stride)yield expandedRecord(f);
   return;
  }
  if(category){
   const permitted=parents.map(p=>q==='tetralone'?/^3,4-dihydro-[12]H-naphthalen-[12]-one$/.test(p.name):metal?!!p.metal&&(
    q.startsWith('heavy')?p.metal==='Ag':metalNames.has(q)?p.prefix.trim()===q:
    raw.startsWith('[')?p.template.startsWith(raw):true):!q||q==='expansion'||p.family===q);
   if(!permitted.some(Boolean))return;
   for(let f=end-1;f>=expansionFirst;f--){
    const d=editionIndex.offset(f),c=Math.floor(d/146);
    if(permitted[(d+c+Math.floor(c/50))%146])yield expandedRecord(f);
   }
   return;
  }
  const seen=new Set();
  for(const row of exact(raw,q)){
   if(seen.has(row.fid))continue;
   seen.add(row.fid);yield row;
  }
  if(seen.size)yield null;
  // Start broad queries with a varied selection rather than exhausting
  // every permutation of the first ring before the next ring appears.
  const floor=end-4096;
  for(let f=end-1;f>=floor;f--){
   const row=expandedRecord(f);
   if(!seen.has(f)&&matches(row,raw,q,k))yield row;
  }
  for(const row of scan(raw,q,k)){
   if(!row||row.fid<floor&&!seen.has(row.fid))yield row;
  }
 }
 for(const row of entries()){
  signal?.throwIfAborted();
  if(row){
   records.push(row);
   if(category||particle)scanned=end-row.fid;
   if(records.length<batchSize)continue;
  }else if(!category&&!particle)scanned+=Math.floor(expansionCount/(parents.length*Math.ceil(setCount/2048)));
  yield {records,scanned:Math.min(scanned,expansionCount-1)};
  records=[];
 }
 signal?.throwIfAborted();
 yield {records,scanned:expansionCount};
}
