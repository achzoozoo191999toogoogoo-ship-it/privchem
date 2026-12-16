// Last-resort PrivChem descriptors. Keep these separate from verified names.
// Recognized side groups use locanted prefixes. Additional paths and crosslinks
// retain explicit attachment points when no single name describes the graph.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {multiplier} from './numbers.js';
import {checkSketch} from './structure-check.js';

const standard=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e]));
const byNumber=new Map(elements.map(e=>[e.number,e]));
const named=new Map(isotopes.map(e=>[e.number+':'+e.mass,e.name]));
const replacement={O:'oxa',S:'thia',Se:'selena',Te:'tellura',N:'aza',P:'phospha',As:'arsa',Sb:'stiba',Bi:'bisma',Si:'sila',Ge:'germa',Sn:'stanna',Pb:'plumba',B:'bora',Al:'aluma',Fe:'ferra',Co:'cobalta',Ni:'nickela',Cu:'cupra',Zn:'zinca',Pt:'platina',Au:'aura'};
const stems='- meth eth prop but pent hex hept oct non dec undec dodec tridec tetradec pentadec hexadec heptadec octadec nonadec'.split(' ');
const valence={H:1,B:3,C:4,N:3,O:2,F:1,Cl:1,Br:1,I:1};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const bondMark={1:'–',2:'=',3:'≡',9:'→'};

const root=n=>stems[n]||multiplier(n)?.slice(0,-1);
const grouped=groups=>Array.from(groups,([key,loc])=>loc.join(',')+'-'+(multiplier(loc.length)||'')+key).join('-');
function add(groups,name,position){
 if(!groups.has(name))groups.set(name,[]);
 groups.get(name).push(position);
}

// Simple saturated all-carbon bicycles have two bridgeheads linked by
// three paths, or one common atom in a spiro system.
function bicycle(adj){
 const heads=adj.flatMap((links,i)=>links.size===2?[]:[i]);
 const spiro=heads.length===1&&adj[heads[0]].size===4;
 if(!spiro&&(heads.length!==2||heads.some(i=>adj[i].size!==3)))return null;
 const start=heads[0],end=heads.at(-1),lengths=[],visited=new Set();
 for(const first of adj[start].keys()){
  if(visited.has(first))continue;
  let before=start,i=first,count=0;
  while(i!==end){
   if(i===start||visited.has(i))return null;
   visited.add(i);count++;
   const next=[...adj[i].keys()].find(j=>j!==before);
   before=i;i=next;
  }
  lengths.push(count);
 }
 if(visited.size+heads.length!==adj.length||!root(adj.length))return null;
 lengths.sort((a,b)=>spiro?a-b:b-a);
 return (spiro?'spiro':'bicyclo')+'['+lengths.join('.')+']'+root(adj.length)+'ane';
}

function parent(path,ring,els,offset,adj){
 const n=path.length;
 if(n===1)return els[path[0]].name;
 const groups=new Map(),ene=[],yne=[];
 for(const [j,i] of path.entries()){
  const order=(ring||j<n-1)&&adj[i].get(path[(j+1)%n]).order;
  if(order===2||order===3)(order===2?ene:yne).push(j+offset);
  const el=els[i];
  if(el.number===6)continue;
  const prefix=el.number<=118&&replacement[el.symbol];
  const key=prefix||'['+el.name+']';
  add(groups,key,j+offset);
 }
 const stem=root(n);
 let chain=stem?(ring?'cyclo':'')+stem:n+'-atom '+(ring?'ring':'chain');
 if(!ene.length&&!yne.length)return grouped(groups)+chain+(stem?'ane':'');
 if(stem&&(ene.length||yne.length)>1)chain+='a';
 if(ene.length)chain+='-'+ene.join(',')+'-'+(multiplier(ene.length)||'')+(yne.length?'en':'ene');
 if(yne.length)chain+='-'+yne.join(',')+'-'+(multiplier(yne.length)||'')+'yne';
 return grouped(groups)+chain;
}

// Compare orientations by increasing heteroatom, unsaturation and branch
// locants. Do not enumerate every starting point on very large cycles.
function orient(path,ring,els,adj){
 if(path.length<2)return path;
 let best,score;
 for(const direction of [path,[...path].reverse()]){
  for(let k=0;k<(ring&&path.length<=128?path.length:1);k++){
   const ids=direction.slice(k).concat(direction.slice(0,k));
   const hetero=[],multiple=[],double=[],branches=[];
   for(const [j,i] of ids.entries()){
    if(els[i].number!==6)hetero.push(j+1);
    const bo=(ring||j+1<ids.length)&&adj[i].get(ids[(j+1)%ids.length]).order;
    if(bo===2||bo===3)multiple.push(j+1);
    if(bo===2)double.push(j+1);
    const onPath=ring||j>0&&j+1<ids.length?2:1;
    for(let m=onPath;m<adj[i].size;m++)branches.push(j+1);
   }
   const next=hetero.concat(multiple,double,branches);
   const diff=score?next.findIndex((p,i)=>p!==score[i]):-1;
   if(!score||diff>=0&&next[diff]<score[diff]){best=ids;score=next;}
  }
 }
 return best;
}

// Peel off terminal groups to find a simple ring in a fictional drawing.
function singleRing(adj){
 const degrees=adj.map(links=>links.size);
 const queue=degrees.flatMap((d,i)=>d===1?[i]:[]);
 for(const i of queue)for(const j of adj[i].keys())if(--degrees[j]===1)queue.push(j);
 const start=degrees.indexOf(2),ring=[];
 if(start<0||degrees.some(d=>d>2))return ring;
 let prev=-1,i=start;
 do{
  ring.push(i);
  const next=[...adj[i].keys()].find(j=>j!==prev&&degrees[j]===2);
  prev=i;i=next;
 }while(i!==start);
 return ring;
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
 const simple=i=>{
  const {iso,charge,rad,cip,h}=atoms[i],el=els[i];
  return !iso&&!charge&&!rad&&!cip&&el.number<=118&&(h==null||h+used[i]===valence[el.symbol]);
 };
 if(edges.length===atoms.length+1&&edges.every(e=>e.order===1)&&els.every((e,i)=>e.number===6&&simple(i))){
  const name=bicycle(adj);
  if(name)return name;
 }
 if(!main.length&&edges.length===atoms.length)main=singleRing(adj);
 const cyclic=main.length>0;
 if(!cyclic){
  const {last,prev}=sweep(first.last);
  for(let j=last;j!=null;j=prev.get(j))main.push(j);
 }
 main=orient(main,cyclic,els,adj);
 const order=[],loc=[],walked=new Set(),parts=[],substituents=new Map(),stereo=[];
 function branch(path,origin){
  const first=path[0],edge=adj[origin].get(first);
  if(edge.cip||edge.order===9||!path.every((i,j)=>simple(i)&&adj[i].size===(j===path.length-1?1:2)))return;
  if(path.length===1){
   const s=els[first].symbol;
   if(edge.order===2)return {O:'oxo',S:'sulfanylidene',N:'imino'}[s];
   if(edge.order===3)return s==='N'?'nitrilo':null;
   return {C:'methyl',Cl:'chloro',Br:'bromo',F:'fluoro',I:'iodo',N:'amino',O:'hydroxy',S:'sulfanyl'}[s];
  }
  if(edge.order!==1)return;
  if(path.length===2&&els[first].number===6&&els[path[1]].number===7&&adj[first].get(path[1]).order===3)return 'cyano';
  if(!path.every(i=>used[i]===adj[i].size))return;
  const offset=els[first].number===8?1:0;
  const stem=root(path.length-offset);
  if(stem&&path.slice(offset).every(i=>els[i].number===6))return stem+(offset?'oxy':'yl');
 }
 function append(path,origin){
  if(origin!=null&&loc[origin]<=main.length){
   const side=branch(path,origin);
   if(side){
    add(substituents,side,loc[origin]);
    walked.add(adj[origin].get(path[0]));
    for(let j=1;j<path.length;j++)walked.add(adj[path[j-1]].get(path[j]));
    return;
   }
  }
  const start=order.length+1;
  for(const i of path){
   if(order.length>=start)walked.add(adj[order.at(-1)].get(i));
   loc[i]=order.push(i);
  }
  const name=parent(path,cyclic&&start===1,els,start,adj);
  if(start===1)parts.push(name);
  else{
   const edge=adj[origin].get(path[0]);
   walked.add(edge);
   const mark=edge.order===9&&edge.a!==origin?'←':bondMark[edge.order];
   parts.push(loc[origin]+mark+start+(start===order.length?'':'…'+order.length)+' '+name);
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
  if(cip)stereo.push((cyclic&&Math.max(loc[a],loc[b])===main.length&&Math.min(loc[a],loc[b])===1?main.length:Math.min(loc[a],loc[b]))+cip);
  if(!walked.has(e)||bo===9){
   let x=loc[a],y=loc[b];
   if(bo!==9&&x>y)[x,y]=[y,x];
   links.push(x+bondMark[bo]+y);
  }
 }
 if(links.length)parts.push('bonds '+links.join(', '));
 for(const i of order){
  const {iso,h,charge,rad,cip}=atoms[i],{number,symbol,name}=els[i];
  if(iso)details.push(loc[i]+'-'+(named.get(number+':'+iso)||name+'-'+iso));
  if(charge)details.push(loc[i]+'('+Math.abs(charge)+(charge>0?'+':'-')+')');
  if(rad)details.push(loc[i]+'-'+(multiplier(rad)??(rad+'-'))+'radical');
  if(cip)stereo.push(loc[i]+cip);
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
 if(substituents.size){
  const prefix=grouped([...substituents].sort(([a],[b])=>a.localeCompare(b)));
  parts[0]=prefix+(/^\d/.test(parts[0])?'-':'')+parts[0];
 }
 if(stereo.length)parts[0]='('+stereo.sort((x,y)=>parseInt(x)-parseInt(y)).join(',')+')-'+parts[0];
 return parts.join(' | ');
}
