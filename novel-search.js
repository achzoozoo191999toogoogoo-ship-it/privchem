import {compact,generatedTerms} from './generated-match.js?v=contains1';
import {modernName} from './modern-names.js?v=names17';
import {parents,small,groups,exceptions,novelRecord,novelFid,parentOf,expansionCandidates,formula,hill} from './novel.js?v=contains1';
import {novelFirst,novelCount,expansionLast} from './fid-ranges.js?v=edition3';

const families=new Set(parents.map(p=>p.family));
const unsupported=/^(?:particles?|isotopes?|deuterium|deuterio|tritium|tritio|\[2h\]|\[3h\]|²h|³h|metals?|metal salts?|heavy metals?|mixtures)$/;
const mainGroup=/B(?!r)|P|Se|Si/;
const groupNames=groups.map(g=>g.name.toLowerCase());
const groupGraphs=groups.map(g=>'('+g.smiles+')');
const all=groups.map((_,i)=>i);
const longest=(items,get)=>Math.max(...items.map(get));
// Upper bounds from these dictionaries prevent long pasted inputs from
// being split at thousands of positions when no record could contain them.
const nameLimit=longest(parents,p=>p.name.length+p.locants.join('').length+4)+
 longest(small,a=>a.name.length)+longest(groups,g=>g.name.length);
const smilesLimit=longest(parents,p=>p.template.length)+longest(small,a=>a.smiles.length)+
 longest(groups,g=>g.smiles.length);

// Avoid walking the full edition when a user pastes a name, SMILES or
// formula. Narrow the two side-chain dictionaries before testing the graph.
function* exact(raw,q){
 if(/^C\d*H\d*/.test(raw))yield* expansionCandidates(raw);
 for(const row of exceptions.values())if(row.name.toLowerCase()===q||row.smiles===raw)yield row;
 const names=all.filter(g=>q.includes('-'+groupNames[g]));
 const graphs=all.filter(g=>raw.includes(groupGraphs[g]));
 if(!names.length&&!graphs.length)return;
 for(const [p,parent] of parents.entries()){
  const byName=names.length&&q.endsWith(parent.name.toLowerCase());
  const byGraph=graphs.length&&raw.startsWith(parent.parts[0]+'(')&&raw.endsWith(')'+parent.parts[2]);
  if(!byName&&!byGraph)continue;
  for(const [s,a] of small.entries()){
   const name=byName&&q.includes(parent.locants[0]+'-'+a.name.toLowerCase());
   const graph=byGraph&&raw.includes('('+a.smiles+')');
   if(!name&&!graph)continue;
   for(const g of name?names:graphs){
    const row=novelRecord(novelFid(p,s,g));
    if(row.name.toLowerCase()===q||row.smiles===raw)yield row;
   }
  }
 }
}

// For one core and small substituent, the only variable substring is the
// other side chain. Index matches inside it, across either join, or across
// both. This takes account of locants and of the two alphabetical orders.
function joins(query,values){
 const rules=new Map();
 function add(left,right,id){
  const key=left+'\0'+right;
  if(!rules.has(key))rules.set(key,{left,right,ids:[]});
  rules.get(key).ids.push(id);
 }
 for(const [id,value] of values.entries()){
  if(value.includes(query)){add('','',id);continue;}
  // Start inside the variable part and finish to its right.
  for(let k=1;k<=value.length&&k<query.length;k++)
   if(value.endsWith(query.slice(0,k)))add('',query.slice(k),id);
  // Start to its left and consume some or all of the variable part.
  for(let k=1;k<query.length;k++){
   const end=Math.min(query.length,k+value.length);
   if(value.startsWith(query.slice(k,end)))add(query.slice(0,k),query.slice(end),id);
  }
 }
 return (left,right,accept)=>{
  if(left.includes(query)||right.includes(query)){accept(all);return;}
  for(const rule of rules.values())
   if(left.endsWith(rule.left)&&right.startsWith(rule.right))accept(rule.ids);
 };
}

// Isomers have identical formula text. Test each distinct composition
// once, then apply that result to every matching pair of substituents.
const grouped=new Map();
for(const [g,group] of groups.entries()){
 const key=String(group.code);
 if(!grouped.has(key))grouped.set(key,{code:group.code,ids:[]});
 grouped.get(key).ids.push(g);
}
function formulaMatches(q){
 if(!/^(?:[chbnofpselr]|\d)+$/.test(q))return;
 const cache=new Map(),sum=new Int16Array(hill.length);
 return (a,b,accept)=>{
  for(let i=0;i<sum.length;i++)sum[i]=a[i]+b[i];
  const key=String(sum);
  if(!cache.has(key)){
   const hits=[];
   for(const {code,ids} of grouped.values())if(formula(a,b,code).toLowerCase().includes(q))hits.push(...ids);
   cache.set(key,hits);
  }
  accept(cache.get(key));
 };
}

function* partial({raw,literal,keys,terms,matches},seen){
 const literalName=s=>s.toLowerCase();
 const plans=[];
 const addPlan=(query,normalize)=>{
  if(query.length<=nameLimit){
   plans.push({join:joins(query,groupNames.map(normalize)),normalize,dash:normalize('-')});
  }
 };
 // Compact matching already covers literal alphabetic names. Preserve
 // every explicitly typed locant, parenthesis and bond symbol otherwise.
 for(const term of terms)if(!keys.includes(compact(term)))addPlan(term,literalName);
 for(const key of keys)addPlan(key,compact);
 const graphs=raw.length<=smilesLimit&&/^[a-zA-Z0-9\[\]#=+().-]+$/.test(raw)&&joins(raw,groupGraphs);
 const formulas=literal.length<=hill.length*7&&!/\d{4}/.test(literal)&&formulaMatches(literal);
 // Give common text queries a varied first page before enumerating the
 // remaining matches in dictionary order. Keep the deduplication set small.
 for(let fid=expansionLast;fid>expansionLast-512;fid--){
  const row=novelRecord(fid);
  if(!seen.has(fid)&&matches(row)){seen.add(fid);yield row;}
 }
 for(const row of exceptions.values())if(!seen.has(row.fid)&&matches(row))yield row;
 if(!plans.length&&!graphs&&!formulas)return;
 const ids=new Set();

 for(const [p,parent] of parents.entries()){
  const [x,y]=parent.locants,[u,v,w]=parent.parts;
  for(const plan of plans){
   plan.suffix=plan.normalize((/^\d/.test(parent.name)?'-':'')+parent.name);
   plan.right=plan.normalize(y+'-');
  }
  for(const [s,a] of small.entries()){
   ids.clear();
   for(const {join,normalize,dash,right,suffix} of plans){
    const left=normalize(x+'-'+a.name);
    join(left+dash+right,suffix,hits=>{
     for(const g of hits)if(a.key<groups[g].key)ids.add(g);
    });
    join(right,dash+left+suffix,hits=>{
     for(const g of hits)if(a.key>=groups[g].key)ids.add(g);
    });
   }
   const accept=hits=>{for(const g of hits)ids.add(g);};
   if(graphs){
    const branch='('+a.smiles+')';
    if(parent.smallFirst)graphs(u+branch+v,w,accept);
    else graphs(u,v+branch+w,accept);
   }
   if(formulas)formulas(parent.code,a.code,accept);
   for(const g of ids){
    const fid=novelFid(p,s,g);
    if(!exceptions.has(fid)&&!seen.has(fid))yield novelRecord(fid);
   }
  }
  yield (p+1)*small.length*groups.length;
 }
}

export async function* searchNovel(raw,{signal,batchSize=24,textOnly=false}={}){
 signal?.throwIfAborted();
 raw=String(raw??'').trim();
 const q=modernName(raw).toLowerCase(),terms=generatedTerms(raw,textOnly);
 const category=!q||!textOnly&&(q==='expansion'||q==='main group'||families.has(q));
 function* entries(){
  if(!textOnly&&unsupported.test(q)||q.includes(';'))return;
  if(category){
   for(let fid=expansionLast;fid>=novelFirst;fid--){
    if(fid%16384===0)yield expansionLast-fid;
    if(families.has(q)&&(parents[parentOf(fid)]||exceptions.get(fid)).family!==q)continue;
    const row=novelRecord(fid);
    if(q!=='main group'||mainGroup.test(row.formula))yield row;
   }
   return;
  }
  const seen=new Set();
  for(const row of exact(raw,q))if(!seen.has(row.fid)){seen.add(row.fid);yield row;}
  if(seen.size)yield 0;
  yield* partial(terms,seen);
 }
 let scanned=0,records=[];
 for(const item of entries()){
  signal?.throwIfAborted();
  if(typeof item==='number')scanned=item;
  else{
   records.push(item);
   if(category)scanned=expansionLast-item.fid+1;
   if(records.length<batchSize)continue;
  }
  yield {records,scanned:Math.min(scanned,novelCount-1)};
  records=[];
 }
 signal?.throwIfAborted();
 yield {records,scanned:novelCount};
}
