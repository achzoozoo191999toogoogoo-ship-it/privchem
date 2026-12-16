// Last-resort PrivChem descriptors. These are numbered skeletons, not
// verified systematic names. Each path has consecutive locants, followed
// by the attachment points and every extra bond between numbered atoms.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {multiplier} from './numbers.js';
import {checkSketch} from './structure-check.js';

const standard=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e]));
const byNumber=new Map(elements.map(e=>[e.number,e]));
const named=new Map(isotopes.map(e=>[e.number+':'+e.mass,e.name]));
const replacement={O:'oxa',S:'thia',Se:'selena',Te:'tellura',N:'aza',P:'phospha',As:'arsa',Sb:'stiba',Bi:'bisma',Si:'sila',Ge:'germa',Sn:'stanna',Pb:'plumba',B:'bora'};
const stems='- meth eth prop but pent hex hept oct non dec undec dodec tridec tetradec pentadec hexadec heptadec octadec nonadec'.split(' ');
const valence={H:1,B:3,C:4,N:3,O:2,F:1,Cl:1,Br:1,I:1};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const bondMark={1:'–',2:'=',3:'≡',9:'→'};

function skeleton(path,ring,els,offset){
 const n=path.length;
 if(n===1)return els[path[0]].name;
 const groups=new Map();
 for(const [j,i] of path.entries()){
  const el=els[i];
  if(el.number===6)continue;
  const prefix=el.number<=118&&replacement[el.symbol];
  const key=prefix||'['+el.name+']';
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(j+offset);
 }
 const prefixes=Array.from(groups,([key,loc])=>loc.join(',')+'-'+(multiplier(loc.length)||'')+key);
 const stem=stems[n]||multiplier(n)?.slice(0,-1);
 const chain=stem?(ring?'cyclo':'')+stem+'ane':n+'-atom '+(ring?'ring':'chain');
 return prefixes.join('-')+chain;
}

export function graphLabel(graph){
 const {atoms,bonds,rings=[]}=graph||{};
 if(!Array.isArray(atoms)||!atoms.length||!Array.isArray(bonds)||!Array.isArray(rings))return null;
 const els=[],adj=[],used=[],edges=[];
 for(const a of atoms){
  if(!a)return null;
  const el=a.number==null?standard.get(a.el):byNumber.get(a.number);
  if(!el||a.el&&a.el!==el.symbol||!integer(a.iso??0)||!integer(a.rad??0)||
     !integer(a.h??0)||!Number.isSafeInteger(a.charge??0)||a.cip&&!['R','S'].includes(a.cip))return null;
  els.push(el);adj.push(new Map());used.push(0);
 }
 for(const edge of bonds){
  if(!edge||!integer(edge.a)||!integer(edge.b))return null;
  const {a,b,cip}=edge,order=edge.order===17?9:edge.order;
  if(!els[a]||!els[b]||a===b||adj[a].has(b)||![1,2,3,9].includes(order)||
     cip&&(order!==2||!['E','Z'].includes(cip)))return null;
  const e={a,b,order,cip};
  edges.push(e);adj[a].set(b,e);adj[b].set(a,e);
  used[a]+=order===9?0:order;used[b]+=order===9?1:order;
 }
 try{
  checkSketch({atoms:els.map(({number,symbol},i)=>({element:number,symbol,charge:atoms[i].charge,rad:atoms[i].rad})),bonds:edges});
 }catch{return null;}
 // Use the largest ring when one is known, or the diameter of a tree.
 // Numbering is relative to this depiction. No exponential path search.
 function sweep(start){
  const queue=[start],prev=new Map([[start,null]]);
  for(const i of queue)for(const j of adj[i].keys())if(!prev.has(j)){
   queue.push(j);prev.set(j,i);
  }
  return {last:queue.at(-1),prev};
 }
 const first=sweep(0);
 if(first.prev.size!==atoms.length)return null;
 let main=[];
 for(const ring of rings){
  if(!Array.isArray(ring)||ring.length<3||new Set(ring).size!==ring.length||
    !ring.every((i,j)=>adj[i]?.has(ring[(j+1)%ring.length])))return null;
  if(ring.length>main.length)main=ring;
 }
 // Fictional drawings have no toolkit ring list. A connected 2-regular
 // graph gives a single cycle without requiring ring perception.
 if(!main.length&&adj.every(edges=>edges.size===2)){
  let prev=-1,i=0;
  do{
   main.push(i);
   const next=[...adj[i].keys()].find(j=>j!==prev);
   prev=i;i=next;
  }while(i!==0);
 }
 const cyclic=main.length>0;
 if(!cyclic){
  const {last,prev}=sweep(first.last);
  for(let j=last;j!=null;j=prev.get(j))main.push(j);
 }else{
  const k=main.findIndex(i=>els[i].number!==6);
  if(k>0)main=main.slice(k).concat(main.slice(0,k));
 }
 const order=[],loc=[],walked=new Set(),parts=[];
 function append(path,origin){
  const start=order.length+1;
  for(const i of path){
   if(order.length>=start)walked.add(adj[order.at(-1)].get(i));
   loc[i]=order.push(i);
  }
  const name=skeleton(path,cyclic&&start===1,els,start);
  if(start===1)parts.push(name+' skeleton');
  else{
   const edge=adj[origin].get(path[0]);
   walked.add(edge);
   const mark=edge.order===9&&edge.a!==origin?'←':bondMark[edge.order];
   const alkyl=path.every((i,j)=>els[i].number===6&&adj[i].size===(j===path.length-1?1:2)&&
     used[i]===adj[i].size&&!atoms[i].charge&&!atoms[i].rad&&atoms[i].h===4-used[i]);
   const side=alkyl?(path.length===1?'methyl':name.replace(/ane$/,'yl')):name;
   parts.push(loc[origin]+mark+start+(start===order.length?'':'…'+order.length)+' '+side);
  }
 }
 append(main);
 if(cyclic)walked.add(adj[main.at(-1)].get(main[0]));
 // Each side path is numbered immediately after the previous path. A
 // vertex belongs to one path even in a fused ring or a bridged cage.
 const seen=new Set(main);
 for(const i of order)for(const j of adj[i].keys()){
  if(seen.has(j))continue;
  const path=[];
  for(let k=j;k!=null;k=[...adj[k].keys()].find(x=>!seen.has(x))){
   seen.add(k);path.push(k);
  }
  append(path,i);
 }
 const links=[],details=[];
 for(const e of edges){
  const {a,b,order:bo,cip}=e;
  if(!walked.has(e)||bo>1){
   let x=loc[a],y=loc[b];
   if(bo!==9&&x>y)[x,y]=[y,x];
   links.push(x+bondMark[bo]+y+(cip?'('+cip+')':''));
  }
 }
 if(links.length)parts.push('bonds '+links.join(', '));
 for(const i of order){
  const {iso,h,charge,rad,cip}=atoms[i],{number,symbol,name}=els[i];
  if(iso)details.push(loc[i]+'-'+(named.get(number+':'+iso)||name+'-'+iso));
  if(charge)details.push(loc[i]+'('+Math.abs(charge)+(charge>0?'+':'-')+')');
  if(rad)details.push(loc[i]+'-'+(multiplier(rad)??(rad+'-'))+'radical');
  if(cip)details.push(loc[i]+cip);
  // Suppress ordinary implied H only when unambiguous. Never infer
  // hydrogen counts on untyped or fictional drawing vertices.
  const normal=number<=118&&!charge&&!rad?valence[symbol]:undefined;
  // The sketch validator sees drawn edges only. Check toolkit-supplied
  // implicit hydrogens and unpaired electrons against the same limits.
  if(number>=5&&number<=9){
   const max=Math.max(0,4-Math.abs(number-6-(charge||0)));
   if((h||0)+used[i]+(rad||0)>max)return null;
  }
  if(number===1&&(h||0)+used[i]+(rad||0)>1)return null;
  if(h!=null&&(normal==null?h>0:h+used[i]!==normal))details.push(loc[i]+'(H'+h+')');
 }
 if(details.length)parts.push(details.join(', '));
 return parts.join(' | ');
}
