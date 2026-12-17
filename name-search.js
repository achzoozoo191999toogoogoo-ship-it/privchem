// Try other numbering choices when Octet cannot select a parent. Reindex
// every atom reference together, including ring membership and CIP tags.
// A proposal is only accepted if parsing it restores the original molecule.
import {multiplier} from './numbers.js';

function reindex({atoms,bonds,rings},ids){
 const loc=[];
 ids.forEach((old,i)=>loc[old]=i);
 return {
  atoms:ids.map(i=>({...atoms[i]})),
  bonds:bonds.map(b=>({...b,a:loc[b.a],b:loc[b.b]})).sort((a,b)=>Math.min(a.a,a.b)-Math.min(b.a,b.b)||a.a-b.a||a.b-b.b),
  rings:rings.map(r=>r.map(i=>loc[i]))
 };
}

// Octet can name a substituted hydrazine even when it cannot name the
// corresponding longer azane. Shorten the unbranched NH chain in a copy
// to recover the substituent. Only the full original graph can verify it.
function* azaneCandidates(graph,propose){
 const {atoms,bonds}=graph;
 const neutral=a=>a.el==='N'&&!a.charge&&!a.iso&&!a.rad;
 if(!atoms.some(a=>neutral(a)&&a.h===2))return;
 const edges=atoms.map(()=>[]);
 for(const {a,b,order} of bonds){
  edges[a].push({to:b,order});edges[b].push({to:a,order});
 }
 for(const [start,atom] of atoms.entries()){
  if(!neutral(atom)||atom.h!==2||edges[start].length!==1)continue;
  const path=[start];
  let edge=edges[start][0];
  while(edge?.order===1){
   const i=edge.to;
   if(!neutral(atoms[i])||atoms[i].h!==1||edges[i].length!==2)break;
   edge=edges[i].find(e=>e.to!==path.at(-1));
   path.push(i);
  }
  const prefix=multiplier(path.length);
  if(path.length<3||!prefix||edge?.order!==1||atoms[edge.to].el!=='C')continue;
  const omit=new Set(path.slice(0,-2)),end=path.at(-2);
  const kept=atoms.map((_,i)=>i).filter(i=>!omit.has(i));
  const reduced=reindex({...graph,bonds:bonds.filter(b=>!omit.has(b.a)&&!omit.has(b.b))},kept);
  reduced.atoms[kept.indexOf(end)].h=2;
  const name=propose(reduced);
  if(name?.endsWith('hydrazine'))yield '1-'+name.slice(0,-'hydrazine'.length)+prefix.replace(/a$/,'')+'azane';
 }
}

function* traversals(g){
 const adj=g.atoms.map(()=>[]);
 for(const {a,b} of g.bonds){adj[a].push(b);adj[b].push(a);}
 const roots=new Set(g.rings.flat());
 for(const [i,atom] of g.atoms.entries())if(atom.charge||atom.el!=='C'||adj[i].length!==2)roots.add(i);
 const ids=g.atoms.map((_,i)=>i);
 yield reindex(g,ids.reverse());
 for(const start of roots){
  const seen=new Set(),order=[],stack=[start];
  while(stack.length){
   const i=stack.pop();
   if(seen.has(i))continue;
   seen.add(i);order.push(i);
   for(const j of adj[i])if(!seen.has(j))stack.push(j);
  }
  if(order.length===ids.length)yield reindex(g,order);
 }
}

export function searchGraph(graph,{suggest,verify,candidates,deadline}){
 const tried=new Set();
 function check(name){
  if(!name||tried.has(name))return null;
  tried.add(name);
  return verify(name)?name:null;
 }
 for(const propose of candidates){
  for(const name of propose(graph))if(check(name))return name;
 }
 const propose=g=>{try{return suggest(g);}catch{return null;}};
 for(const name of azaneCandidates(graph,propose)){
  if(check(name))return name;
  if(performance.now()>=deadline)return null;
 }
 // The neutral parent is often easier to name. Try the corresponding
 // anion ending and require the original charge on the original site.
 const ends=new Set();
 for(const {a,b,order} of graph.bonds)if(order===1){
  for(const [i,j] of [[a,b],[b,a]]){
   const atom=graph.atoms[i];
   if(atom.el==='O'&&atom.charge===-1&&!atom.h&&!atom.rad&&['C','S','P'].includes(graph.atoms[j].el))ends.add(i);
  }
 }
 if(ends.size){
  const acid={...graph,atoms:graph.atoms.map((a,i)=>ends.has(i)?{...a,h:1,charge:0}:a)};
  const parent=propose(acid);
  if(parent){
   const name=parent.replace(/ic acid$/i,'ate').replace(/ous acid$/i,'ite');
   if(name!==parent&&check(name))return name;
  }
 }
 // Bound the extra CPU used by unsuccessful guesses, never the number
 // of atoms accepted by the editor.
 if(performance.now()>=deadline)return null;
 for(const alternative of traversals(graph)){
  const match=check(propose(alternative));
  if(match)return match;
  if(performance.now()>=deadline)break;
 }
 return null;
}
