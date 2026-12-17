import {generatedTerms,plan} from './generated-match.js?v=contains1';
import {modernName} from './modern-names.js?v=names17';
import {parents,diverseRecord,diverseFid,diverseIndex,expansionCandidates} from './diverse.js?v=contains1';
import {diverseFirst,diverseCount} from './fid-ranges.js?v=edition3';
const {cores,block,groups,components,keys,extras,delta,formula,orders,sizeOf,
 startOf,setCount,build,parentOf,mixture,pairs,triples,pairCount}=diverseIndex;
const last=diverseFirst+diverseCount-1;
const symbols='C H Ag As B Bi Br Cl Cs F Ga Ge I In K Li N Na O P Rb S Sb Se Si Sn Te Xe'.split(' ');
const classes=new Set(['heterocycles','alkanes','alkenes','alkynes','large molecules','expansion','main group','mixtures']);
const metals=new Set('silver potassium sodium lithium caesium rubidium'.split(' '));
const metal=/^(?:metals?|metal salts?|heavy metals?)$/;
const simple=components.map(c=>c.name.toLowerCase());
const variants=groups.map(g=>g.name.toLowerCase());
const available=parents.slice(0,cores);
// A copy of a dot SMILES, or a list like benzene;methane;fluorane,
// can be looked up directly regardless of the order of its components.
function componentMatch(ids){
 if(ids.length<2||ids.length>3||ids.includes(-1)||new Set(ids).size!==ids.length)return;
 const [a,b,c]=ids.sort((x,y)=>x-y);
 const rank=pairs(b)+a+(c===undefined?0:pairCount+triples(c));
 if(rank>=2*block)return;
 return diverseRecord(diverseFid(cores+Math.floor(rank/block),rank%block));
}
function* exact(raw,q){
 if(/^C\d*(?:[A-Z][a-z]?\d*)+$/.test(raw)){
  yield* expansionCandidates(raw);return;
 }
 const terms=q.split(';').map(s=>s.trim());
 const standalone=componentMatch(terms.map(t=>simple.indexOf(t)))||
  componentMatch(raw.split('.').map(s=>components.findIndex(c=>c.smiles===s)));
 if(standalone)yield standalone;
 const sorted=terms.sort().join(';'),graph=raw.split('.').sort().join('.');
 for(const [p,parent] of available.entries()){
  const {name,parts,prefix,locants}=parent;
  const core=terms.find(t=>t.endsWith(name.toLowerCase())&&t.startsWith(prefix));
  const smiles=raw.includes(parts[0])&&raw.includes(parts[4])&&raw.includes('(');
  if(!core&&!smiles)continue;
  const possible=groups.map((g,id)=>smiles&&raw.includes(g.branch)||core?.includes('-'+variants[id]));
  const max=possible.filter(Boolean).length;
  if(!max)continue;
  for(let i=0;i<setCount;i++){
   const n=sizeOf(i);
   if(n>max)break;
   if(!smiles&&terms.length!==extras[i].length+1)continue;
   let ok=true;
   for(let h=0;h<n;h++)if(!possible[keys[4*i+h]]){ok=false;break;}
   if(!ok)continue;
   for(let j=0;j<orders[n].length;j++){
    if(!smiles&&!orders[n][j].every((s,h)=>core.includes(locants[s]+'-'+variants[keys[4*i+h]])))continue;
    const row=build(diverseFid(p,startOf(i)+j),p,i,j);
    if(row.name.toLowerCase()===sorted||row.smiles.split('.').sort().join('.')===graph)yield row;
   }
  }
 }
}

// A query token must occur in a component, a branch, the core or at a
// branch/core join. Reject entire sets before expanding site permutations.
function* scan(terms){
 const {literal,matches}=terms;
 const {core,byFormula,mixture:standalone}=plan(diverseIndex,terms,symbols);
 for(const [p,parent] of available.entries()){
  const possible=core(parent);
  if(!possible&&!byFormula){yield null;continue;}
  for(let i=0;i<setCount;i++){
   if(!(i%4096))yield null;
   if(literal.includes(';')&&!extras[i].length)continue;
   const n=sizeOf(i);
   const formulaHit=byFormula&&formula(parent.code,delta[i]).toLowerCase().includes(literal);
   if(!formulaHit&&!possible?.(i,n))continue;
   const rank=startOf(i);
   for(let j=0;j<orders[n].length;j++){
    const row=build(diverseFid(p,rank+j),p,i,j);
    if(formulaHit||matches(row))yield row;
   }
  }
 }
 // The last two lanes have their own component index.
 if(!standalone)return;
 for(let rank=0;rank<2*block;rank++){
  if(!(rank%4096))yield null;
  const p=cores+Math.floor(rank/block);
  const row=mixture(diverseFid(p,rank%block),p,rank);
  if(matches(row))yield row;
 }
}

export async function* findDiverse(raw,{signal,batchSize=24,textOnly=false}={}){
 const q=modernName(raw).toLowerCase().replace(/\bcesium\b/g,'caesium'),terms=generatedTerms(raw,textOnly);
 const category=!q||!textOnly&&(classes.has(q)||metal.test(q)||metals.has(q));
 function* entries(){
  if(!textOnly&&/^(?:particles?|isotopes?|deuterium|deuterio|tritium|tritio|\[2h\]|\[3h\]|²h|³h)$/.test(q))return;
  if(category){
   const allowed=parents.map(p=>!q||q==='expansion'||p.family===q||
    (q==='main group'&&/\[(?:Si|Ge|As|Se|Sn|Sb|Te|In|Bi|Ga)|[BP]/.test(p.template))||
    (metal.test(q)&&!!p.metal&&(!q.startsWith('heavy')||p.metal==='Ag'))||
    (metals.has(q)&&p.prefix.trim()===q));
   for(let fid=last;fid>=diverseFirst;fid--){
    if(q==='mixtures'){
     const row=diverseRecord(fid);
     if(row.name.includes(';'))yield row;
    }else if(allowed[parentOf(fid)])yield diverseRecord(fid);
   }
   return;
  }
  const seen=new Set();
  for(const r of exact(raw,q)){
   if(!seen.has(r.fid)){seen.add(r.fid);yield r;}
  }
  if(seen.size)yield null;
  const floor=last-4095;
  for(let f=last;f>=floor;f--){
   const r=diverseRecord(f);
   if(!seen.has(f)&&terms.matches(r))yield r;
  }
  for(const r of scan(terms))if(!r||r.fid<floor&&!seen.has(r.fid))yield r;
 }
 let records=[],scanned=0;
 for(const row of entries()){
  signal?.throwIfAborted();
  if(row){
   records.push(row);
   if(category)scanned=last-row.fid+1;
   if(records.length<batchSize)continue;
  }else scanned+=Math.floor(diverseCount/(cores*Math.ceil(setCount/4096)+Math.ceil(2*block/4096)+1));
  yield {records,scanned:Math.min(scanned,diverseCount-1)};
  records=[];
 }
 signal?.throwIfAborted();
 yield {records,scanned:diverseCount};
}
