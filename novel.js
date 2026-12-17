// Third edition. Split each graph at the bond between a substituted core
// and its modular side chain. The dictionaries store both names and graphs.
import rawParents,{small as plain} from './data/novel-parents.js';
import rawGroups from './data/novel-groups.js';
import complex from './data/novel-exceptions.js';
import {novelFirst,novelCount,expansionLast} from './fid-ranges.js?v=edition3';

const mf=/([A-Z][a-z]?)(\d*)/g;
const symbols=new Set();
for(const r of [...rawParents,...plain,...rawGroups])for(const [,symbol] of r.at(-1).matchAll(mf))symbols.add(symbol);
export const hill=['C','H',...[...symbols].filter(e=>!['C','H'].includes(e)).sort()];
function counts(s,branch=false){
 const a=new Int16Array(hill.length);
 for(const [,e,n] of s.matchAll(mf))a[hill.indexOf(e)]=Number(n)||1;
 // Each substituent's formula is measured attached to a methane reference.
 if(branch){a[0]--;a[1]-=4;}
 return a;
}
export function formula(a,b,c){
 let out='';
 for(let i=0;i<hill.length;i++){
  const n=a[i]+b[i]+c[i];
  if(n)out+=hill[i]+(n===1?'':n);
 }
 return out;
}
export const parents=rawParents.map(([template,locants,name,family,smallFirst,m])=>({
 template,locants,name,family,smallFirst,parts:template.split('{}'),code:counts(m)
}));
const side=([smiles,name,m])=>({smiles,name,key:name.replace(/[^a-z]/g,''),code:counts(m,true)});
export const small=plain.map(side),groups=rawGroups.map(side);

// Four invertible rounds disperse structurally related records throughout
// the list. Both halves range from 0 to 4,999, so there are no rejected IDs.
const half=5000;
function step(x,r){
 let h=Math.imul(x+17*r,0x9e3779b1);
 h=Math.imul(h^(h>>>16),0x7feb352d);
 return ((h^(h>>>15))>>>0)%half;
}
function rank(fid){
 let a=Math.floor((fid-novelFirst)/half),b=(fid-novelFirst)%half;
 for(let i=1;i<=4;i++){
  const t=b;b=(a+step(b,i))%half;a=t;
 }
 return a*half+b;
}
export function novelFid(p,s,g){
 const n=(g*small.length+s)*parents.length+p;
 let a=Math.floor(n/half),b=n%half;
 for(let i=4;i>=1;i--){
  const t=a;a=(b+half-step(a,i))%half;b=t;
 }
 return novelFirst+a*half+b;
}
function entry(fid,parentIndex,family,name,smiles,mf){
 return {fid,expansion:true,parentIndex,family,source:'PrivChem',name,systematicName:name,
  systematicNameSource:parentIndex<0?'PrivChem · structure checked with OPSIN and RDKit':'PrivChem · SMILES template',smiles,formula:mf};
}
// Each special record replaces exactly one ordinary assignment.
export const exceptions=new Map(complex.map(([smiles,name,mf],i)=>{
 const fid=expansionLast-11-i*250000;
 return [fid,entry(fid,-1,'large molecules',name,smiles,mf)];
}));
export function parentOf(fid){return exceptions.has(fid)?-1:rank(fid)%parents.length;}
export function buildName(p,s,g){
 const parent=parents[p],a=small[s],b=groups[g],[x,y]=parent.locants;
 const left=x+'-'+a.name,right=y+'-'+b.name;
 return (a.key<b.key?left+'-'+right:right+'-'+left)+(/^\d/.test(parent.name)?'-':'')+parent.name;
}
function build(fid,p,s,g){
 const parent=parents[p],a=small[s],b=groups[g],[u,v,w]=parent.parts;
 const smiles=u+'('+(parent.smallFirst?a:b).smiles+')'+v+'('+(parent.smallFirst?b:a).smiles+')'+w;
 return entry(fid,p,parent.family,buildName(p,s,g),smiles,formula(parent.code,a.code,b.code));
}
export function novelRecord(fid){
 if(!Number.isSafeInteger(fid)||fid<novelFirst||fid>=novelFirst+novelCount)return null;
 if(exceptions.has(fid))return exceptions.get(fid);
 const n=rank(fid),pair=Math.floor(n/parents.length);
 return build(fid,n%parents.length,pair%small.length,Math.floor(pair/small.length));
}

// An additive formula hash gives a shortlist. Always compare the complete
// Hill formula before returning a candidate to the structure checker.
const weights=hill.map((_,i)=>Math.imul(0x9e3779b1,(i+101)**5|0));
function hash(a){
 let h=0;
 for(let i=0;i<a.length;i++)h=(h+Math.imul(a[i],weights[i]))|0;
 return h;
}
let index;
export function* expansionCandidates(raw){
 if(!raw||!/^(?:[A-Z][a-z]?\d*)+$/.test(raw))return;
 for(const row of exceptions.values())if(row.formula===raw)yield row;
 if(!index){
  index=new Map();
  for(const [g,group] of groups.entries())for(const [s,branch] of small.entries()){
   const h=(hash(group.code)+hash(branch.code))|0;
   if(!index.has(h))index.set(h,[]);
   index.get(h).push([s,g]);
  }
 }
 const key=hash(counts(raw));
 for(const [p,parent] of parents.entries()){
  const pairs=index.get((key-hash(parent.code))|0);
  if(!pairs)continue;
  for(const [s,g] of pairs){
   if(formula(parent.code,small[s].code,groups[g].code)!==raw)continue;
   const fid=novelFid(p,s,g);
   if(!exceptions.has(fid))yield build(fid,p,s,g);
  }
 }
}
export async function* searchNovel(raw,opts){
 const mod=await import('./novel-search.js?v=contains1');
 yield* mod.searchNovel(raw,opts);
}
