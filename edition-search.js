import {generatedTerms,plan} from './generated-match.js?v=contains1';
import {modernName} from './modern-names.js?v=names17';
import {parents,expansionFirst,expansionCount,editionIndex,expandedRecord,editionFid,expansionCandidates} from './expansion.js?v=contains1';
const {free,stride,particleOffset,keys,delta,groups,formula,setCount,orders,sizeOf,startOf,build}=editionIndex;
const end=expansionFirst+expansionCount;
const metalNames=new Set('silver potassium sodium lithium caesium rubidium'.split(' '));
const indexed=new Set(['heterocycles','alkanes','alkenes','alkynes','large molecules','expansion']);
const symbols='C H Ag Br Cl Cs F I K Li N Na O Rb S'.split(' ');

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
function* scan(terms){
 const {literal,matches}=terms;
 // Free particle names and symbols are not represented by branch masks.
 // Check every particle assignment separately, including component joins.
 for(let fid=end-stride+particleOffset;fid>=expansionFirst;fid-=stride){
  const row=expandedRecord(fid);
  if(matches(row,parents[row.parentIndex].repeat))yield row;
 }
 if(literal.includes(';'))return;
 const {core,byFormula}=plan(editionIndex,terms,symbols);
 for(let p=0;p<parents.length;p++){
  const parent=parents[p],possible=core(parent);
  if(!possible&&!byFormula){yield null;continue;}
  for(let i=0;i<setCount;i++){
   if(i%2048===0)yield null;
   const n=sizeOf(i);
   const formulaHit=byFormula&&formula(parent.code+delta[i],parent.metal).toLowerCase().includes(literal);
   if(!formulaHit&&!possible?.(i,n))continue;
   const rank=startOf(i);
   for(let j=0;j<orders[n].length;j++){
    const fid=editionFid(p,rank+j);
    if((fid-expansionFirst)%stride===particleOffset)continue;
    const row=build(fid,p,i,j);
    if(formulaHit||matches(row,parent.repeat))yield row;
   }
  }
 }
}

export async function* findRecords(raw,{signal,batchSize=24,textOnly=false}={}){
 const q=modernName(raw).toLowerCase().replace(/\bcesium\b/g,'caesium'),terms=generatedTerms(raw,textOnly);
 let records=[],scanned=0;
 const particle=!textOnly&&/^particles?$/.test(q);
 const metal=/^(?:metals?|metal salts?|heavy metals?)$/.test(q)||metalNames.has(q)||/^\[[A-Z][a-z]?\+\]$/.test(raw);
 const category=!q||!textOnly&&(indexed.has(q)||metal||q==='tetralone');
 if(!textOnly&&/^(?:isotopes?|deuterium|deuterio|tritium|tritio|\[2h\]|\[3h\]|²h|³h)$/.test(q)){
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
   if(!seen.has(f)&&terms.matches(row,parents[row.parentIndex].repeat))yield row;
  }
  for(const row of scan(terms)){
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
