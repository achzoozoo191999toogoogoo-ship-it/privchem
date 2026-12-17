// PrivChem edition 1. The two indices below are a lossless encoding of
// 146 x 1,000,000 molecular graphs. Decoding one ID needs no database.
import {templates,branches,particleIds} from './data/expansion-templates.js?v=edition3';
import formulas from './data/edition-formulas.js?v=exp1';
import sets from './data/edition-sets.js?v=exp1';
import particles from './data/particles.js?v=particles12';

import {expansionFirst,firstEditionCount as expansionCount,oldFirst,oldToCurrent} from './fid-ranges.js?v=edition3';
export {expansionFirst,expansionCount};
// The first release used 100,000,000 as its origin. Wrap only its high
// tail, keeping every structure at the same position in the encoded cycle.
const offset=fid=>(fid-oldFirst+expansionCount)%expansionCount;
const block=1_000_000, stride=7300;
const particleOffset=(oldFirst+stride/2-expansionFirst)%stride;
const rotation=(offset(expansionFirst+particleOffset)-stride/2)/stride%particleIds.length;
const free=particleIds.map((_,i)=>particles.find(p=>p.id===particleIds[(i+rotation)%particleIds.length]));
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const elements=['C','H','Br','Cl','F','I','N','O','S'];
const radix=[128,256,4,8,16,4,16,16,8];
const weights={};
let unit=1;
elements.forEach((e,i)=>{weights[e]=unit;unit*=radix[i];});
function pack(s){
 let code=0;
 for(const [,symbol,n] of s.matchAll(/([A-Z][a-z]?)(\d*)/g)){
  if(!weights[symbol])continue;
  if(Number(n)>=radix[elements.indexOf(symbol)])return NaN;
  code+=weights[symbol]*(Number(n)||1);
 }
 return code;
}
function formula(code,metal){
 let out='',ion=metal;
 for(let i=0;i<elements.length;i++){
  const e=elements[i],n=code%radix[i];
  code=Math.floor(code/radix[i]);
  if(i>=2&&ion&&ion<e){out+=ion;ion='';}
  if(n)out+=e+(n===1?'':n);
 }
 return out+ion;
}
export const parents=templates.map(([template,locants,name,family,prefix='',metal='',repeat],i)=>({
 template,parts:template.split('{}'),locants,name,prefix,metal,repeat,code:pack(formulas.parents[i]),
 family:family||(/[nNosS]/.test(template.replace(/=O/g,''))?'heterocycles':'carbocycles')
}));
const groups=branches.map(([smiles,name],i)=>({
 branch:'('+smiles+')',name,key:name.replace(/[^a-z]/g,''),code:pack(formulas.groups[i])-pack('CH4')
}));
const masks=[[0],[1],[2],[3]];
function permutations(k,start=[]){
 if(!k)return [start];
 return [0,1,2,3].flatMap(i=>start.includes(i)?[]:permutations(k-1,start.concat(i)));
}
const orders=[[],masks,permutations(2),permutations(3),permutations(4)];
const setCount=sets.length/4;
const startOf=i=>i<52?4*i:i<1378?208+(i-52)*12:16120+(i-1378)*24;
const indexOf=n=>n<208?Math.floor(n/4):n<16120?52+Math.floor((n-208)/12):1378+Math.floor((n-16120)/24);
const sizeOf=i=>i<52?1:i<1378?2:i<23478?3:4;
const keys=new Uint8Array(sets.length),delta=new Float64Array(setCount);
for(let i=0;i<sets.length;i++){
 const id=alphabet.indexOf(sets[i]);
 if(id<0)continue;
 keys[i]=id;
 delta[i>>2]+=groups[id].code;
}
// A bijection. Each block of 146 contains every parent once. 706357 and
// 638493 are modular inverses mod 10^6. The additional shift every 50 blocks
// makes the equally spaced particles visit all 146 scaffolds.
const shift=cycle=>cycle+Math.floor(cycle/50);
const salt=p=>p*173539+93187;
export function editionFid(p,rank){
 const cycle=((rank-salt(p))%block*638493%block+block)%block;
 return oldToCurrent(oldFirst+cycle*146+(p-shift(cycle)%146+146)%146);
}
function particleFor(fid){
 const d=fid-expansionFirst-particleOffset;
 return d%stride===0?free[(d/stride)%free.length]:null;
}
const prefixes=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
function build(fid,p,i,j){
 const parent=parents[p],slots=orders[sizeOf(i)][j];
 const parts=parent.parts.slice(),terms=[];
 const repeat=parent.repeat;
 const locants=repeat?.positions.slice();
 for(let k=0;k<slots.length;k++){
  const id=keys[i*4+k],group=groups[id],site=slots[k];
  parts[site]+=group.branch;
  if(repeat?.group===id)locants.push(parent.locants[site]);
  else terms.push({key:group.key,text:parent.locants[site]+'-'+group.name});
 }
 if(repeat){
  const group=groups[repeat.group];
  locants.sort((a,b)=>parseInt(a)-parseInt(b)||String(a).localeCompare(String(b)));
  terms.push({key:group.key,text:locants.join(',')+'-'+prefixes[locants.length]+group.name});
 }
 terms.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 const main=parent.prefix+terms.map(x=>x.text).join('-')+(/^\d/.test(parent.name)?'-':'')+parent.name;
 const particle=particleFor(fid);
 const name=particle?[main,particle.name].sort().join(';'):main;
 const item={fid,expansion:true,parentIndex:p,name,systematicName:name,
  systematicNameSource:'PrivChem · SMILES template'+(particle?' and free particle':''),
  smiles:parts.join(''),formula:formula(parent.code+delta[i],parent.metal),
  source:'PrivChem',family:parent.family};
 if(parent.metal)item.metal=parent.metal;
 if(particle){
  const {id:kind,name,symbol,chargeThirds,category}=particle;
  Object.assign(item,{particleNames:[name],particleCount:1,particleComposition:name,
   diagram:{atoms:[],bonds:[],particles:[{id:1,x:0,y:0,kind,name,symbol,chargeThirds,category}]}});
 }
 return item;
}
export function expandedRecord(fid){
 if(!Number.isSafeInteger(fid)||fid<expansionFirst||fid>=expansionFirst+expansionCount)return null;
 const d=offset(fid),cycle=Math.floor(d/146),p=(d+shift(cycle))%146;
 const rank=(cycle*706357+salt(p))%block,i=indexOf(rank);
 return build(fid,p,i,rank-startOf(i));
}
let formulaIndex;
export function* expansionCandidates(raw){
 if(!raw||!/^(?:[A-Z][a-z]?\d*)+$/.test(raw))return;
 if(!formulaIndex){
  formulaIndex=new Map();
  for(let i=0;i<setCount;i++){
   const key=delta[i];
   if(!formulaIndex.has(key))formulaIndex.set(key,[]);
   formulaIndex.get(key).push(i);
  }
 }
 const code=pack(raw);
 for(let p=0;p<parents.length;p++){
  const parent=parents[p],indexes=formulaIndex.get(code-parent.code);
  if(!indexes||formula(code,parent.metal)!==raw)continue;
  for(const i of indexes)for(let j=0;j<orders[sizeOf(i)].length;j++)
   yield build(editionFid(p,startOf(i)+j),p,i,j);
 }
}
export async function* searchExpansion(raw,opts={}){
 const {findRecords}=await import('./edition-search.js?v=contains1');
 yield* findRecords(raw,opts);
}
export const editionIndex={free,stride,particleOffset,offset,keys,delta,groups,formula,setCount,orders,sizeOf,startOf,build,prefixes};
