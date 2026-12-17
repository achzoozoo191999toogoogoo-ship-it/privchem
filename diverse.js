// Edition 2. The order of these dictionaries, permutations and seeds is
// part of the permanent FID mapping. Decode only records a reader needs.
import templates from './data/diverse-templates.js';
import branches from './data/diverse-branches.js';
import fragments from './data/diverse-components.js?v=edition3';
import formulas from './data/diverse-formulas.js';
import {diverseFirst,diverseCount} from './fid-ranges.js?v=edition3';

const block=620000, cores=templates.length, width=cores+2;
const split=s=>[...s.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(([,e,n])=>[e,+n||1]);
const symbols=[...new Set(Object.values(formulas).flat().flatMap(s=>split(s).map(([e])=>e)))].sort();
const hill=['C','H',...symbols.filter(e=>e!=='C'&&e!=='H')];
const alphabetical=symbols.map(e=>hill.indexOf(e));
function counts(s,branch=false){
 const a=new Int16Array(hill.length);
 for(const [e,n] of split(s))a[hill.indexOf(e)]=n;
 if(branch){a[0]--;a[1]-=4;}
 return a;
}
const parents=templates.map(([template,locants,name,family,prefix='',metal=''],p)=>({
 template,parts:template.split('{}'),locants,name,family,prefix,metal,code:counts(formulas.parents[p])
}));
for(const i of [2,3])parents.push({family:'mixtures',name:'',template:'',parts:[],prefix:'',count:i});
export {parents};
const groups=branches.map(([s,name],id)=>({branch:'('+s+')',name,
 key:name.toLowerCase().replace(/[^a-z]/g,''),code:counts(formulas.groups[id],true)}));
const components=fragments.map(([smiles,name],i)=>({name,smiles,code:counts(formulas.components[i])}));
function add(a,b){for(let k=0;k<a.length;k++)a[k]+=b[k];}
function formula(a,b,c){
 let out='';
 const carbon=a[0]+b[0]+(c?.[0]||0);
 for(let i=0;i<hill.length;i++){
  const k=carbon?i:alphabetical[i],n=a[k]+b[k]+(c?.[k]||0);
  if(n)out+=hill[k]+(n===1?'':n);
 }
 return out;
}
// Hashes only shortlist possible compositions. Every hit also compares
// the full Hill formula before the duplicate checker tests connectivity.
const weights=hill.map((_,i)=>Math.imul(0x9e3779b1,(i+101)**5|0));
function hash(a){
 let h=0;
 for(let k=0;k<a.length;k++)h=(h+Math.imul(weights[k],a[k]))|0;
 return h;
}
function permutations(n,a=[]){
 if(n===0)return [a];
 return [0,1,2,3].flatMap(i=>a.includes(i)?[]:permutations(n-1,a.concat(i)));
}
const orders=[[],...[1,2,3,4].map(n=>permutations(n))];
const setCount=31748;
const startOf=i=>i<152?i*4:i<11728?608+(i-152)*12:139520+(i-11728)*24;
const indexOf=r=>r<608?r>>2:r<139520?152+Math.floor((r-608)/12):11728+Math.floor((r-139520)/24);
const sizeOf=i=>i<152?1:i<11728?2:i<25728?3:4;
const keys=new Uint8Array(4*setCount),delta=[],extras=[];
function stream(state){
 return n=>{
  state^=state<<13;state^=state>>>17;state^=state<<5;
  return (state>>>0)%n;
 };
}
function choose(next,n,max){
 const a=[];
 while(a.length<n){
  const g=next(max);
  if(!a.includes(g))a.push(g);
 }
 return a.sort((a,b)=>a-b);
}
// Pick sets once, then occupy all different ordered site combinations.
// Independent streams keep component membership separate from branch IDs.
function initialize(){
 const next=stream(0x249dd37b),mix=stream(0x65183b71),seen=new Set();
 for(let i=0;i<setCount;i++){
  const n=sizeOf(i);
  let ids,code;
  do{
   ids=choose(next,n,groups.length);
   code=ids.reduce((total,id)=>total*256+id+1,0);
  }while(seen.has(code));
  seen.add(code);
  keys.set(ids,i*4);
  const a=new Int16Array(hill.length);
  for(const g of ids)add(a,groups[g].code);
  const extra=mix(8)?[]:choose(mix,1+mix(3),components.length).map(id=>components[id]);
  for(const part of extra)add(a,part.code);
  delta.push(a);extras.push(extra);
 }
}
initialize();
// 473261 * 178341 = 1 (mod 620000). Rotate the parent positions on each
// cycle and interleave families within it (87 * 23 = 1 mod 200).
const shift=cycle=>cycle*73%width;
const salt=p=>p*7919+17027;
export function diverseFid(p,rank){
 const cycle=((rank-salt(p))*178341%block+block)%block;
 return diverseFirst+cycle*width+((p-shift(cycle)-86)*23%width+width)%width;
}
function entry(fid,p,name,smiles,mf){
 const item={fid,expansion:true,parentIndex:p,family:parents[p].family,
  source:'PrivChem',name,systematicName:name,systematicNameSource:'PrivChem · SMILES template',smiles,formula:mf};
 if(parents[p].metal)item.metal=parents[p].metal;
 return item;
}

// The two remaining lanes contain independent molecules. Rank unordered
// pairs and triples directly, so rearranging components never creates an ID.
const pairs=n=>n*(n-1)/2,triples=n=>n*(n-1)*(n-2)/6;
const pairCount=pairs(components.length);
function pairIds(rank){
 const b=Math.floor((1+Math.sqrt(1+8*rank))/2);
 return [rank-pairs(b),b];
}
function componentIds(rank){
 if(rank<pairCount)return pairIds(rank);
 rank-=pairCount;
 let c=Math.floor(Math.cbrt(6*rank))+1;
 while(triples(c+1)<=rank)c++;
 while(triples(c)>rank)c--;
 return [...pairIds(rank-triples(c)),c];
}
function mixture(fid,p,rank){
 const parts=componentIds(rank).map(i=>components[i]);
 const [a,b,c]=parts;
 return entry(fid,p,parts.map(x=>x.name).sort().join(';'),parts.map(x=>x.smiles).join('.'),
  formula(a.code,b.code,c?.code));
}
function build(fid,p,i,j){
 if(p>=cores)return mixture(fid,p,(p-cores)*block+startOf(i)+j);
 const parent=parents[p],slots=orders[sizeOf(i)][j];
 const parts=parent.parts.slice(),terms=[];
 for(let h=0;h<slots.length;h++){
  const site=slots[h],group=groups[keys[4*i+h]];
  parts[site]+=group.branch;
  terms.push({key:group.key,text:parent.locants[site]+'-'+group.name});
 }
 terms.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 let name=parent.prefix+terms.map(t=>t.text).join('-')+(/^\d/.test(parent.name)?'-':'')+parent.name;
 let smiles=parts.join('');
 const extra=extras[i];
 if(extra.length){
  name=[name,...extra.map(c=>c.name)].sort().join(';');
  for(const c of extra)smiles+='.'+c.smiles;
 }
 return entry(fid,p,name,smiles,formula(parent.code,delta[i]));
}
function parentOf(fid){
 const d=fid-diverseFirst;
 return (d*87+86+shift(Math.floor(d/width)))%width;
}
export function diverseRecord(fid){
 const d=fid-diverseFirst;
 if(!Number.isSafeInteger(fid)||d<0||d>=diverseCount)return null;
 const cycle=Math.floor(d/width),p=parentOf(fid);
 const rank=(cycle*473261+salt(p))%block,i=indexOf(rank);
 return build(fid,p,i,rank-startOf(i));
}

function append(index,key,id){
 if(!index.has(key))index.set(key,[]);
 index.get(key).push(id);
}
let setsByMass,pairsByMass;
export function* expansionCandidates(raw){
 if(!raw||!/^(?:[A-Z][a-z]?\d*)+$/.test(raw))return;
 if(!setsByMass){
  setsByMass=new Map();
  delta.forEach((a,i)=>append(setsByMass,hash(a),i));
  pairsByMass=new Map();
  for(let b=1;b<components.length;b++)for(let a=0;a<b;a++)
   append(pairsByMass,(hash(components[a].code)+hash(components[b].code))|0,pairs(b)+a);
 }
 const key=hash(counts(raw));
 for(let p=0;p<cores;p++){
  const parent=parents[p],sets=setsByMass.get((key-hash(parent.code))|0);
  if(!sets)continue;
  for(const i of sets){
   if(formula(parent.code,delta[i])!==raw)continue;
   for(let j=0;j<orders[sizeOf(i)].length;j++)yield build(diverseFid(p,startOf(i)+j),p,i,j);
  }
 }
 for(let c=-1;c<components.length;c++){
  const hits=pairsByMass.get(c<0?key:(key-hash(components[c].code))|0);
  if(!hits)continue;
  for(const r of hits){
   if(c>=0&&r>=pairs(c))continue;
   const rank=c<0?r:pairCount+triples(c)+r;
   if(rank>=2*block)continue;
   const p=cores+Math.floor(rank/block),row=mixture(diverseFid(p,rank%block),p,rank);
   if(row.formula===raw)yield row;
  }
 }
}
export const diverseIndex={cores,block,groups,components,keys,delta,extras,formula,orders,sizeOf,
 startOf,setCount,build,parentOf,mixture,componentIds,pairs,triples,pairCount};
export async function* searchDiverse(raw,opts){
 const {findDiverse}=await import('./diverse-search.js?v=contains1');
 yield* findDiverse(raw,opts);
}
