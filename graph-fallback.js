// Additional structure-to-name proposals. Only emit a name after a complete
// OPSIN -> RDKit round trip in naming-worker.js, including stereochemistry.
import {piperidineCandidates} from './piperidine.js';
const stems='- meth eth prop but pent hex hept oct non dec undec dodec tridec tetradec pentadec hexadec heptadec octadec nonadec icos henicos docos tricos tetracos pentacos hexacos heptacos octacos nonacos triacont'.split(' ');
const multiplier=n=>n<5?['','','di','tri','tetra'][n]:stems[n]+'a';
const hydride={N:'azane',P:'phosphane',As:'arsane',Sb:'stibane',O:'oxidane',S:'sulfane',Se:'selane',Te:'tellane',Si:'silane',Ge:'germane',Sn:'stannane',Pb:'plumbane'};
const replacement={O:'oxa',S:'thia',Se:'selena',Te:'tellura',N:'aza',P:'phospha',As:'arsa',Sb:'stiba',Bi:'bisma',Si:'sila',Ge:'germa',Sn:'stanna',Pb:'plumba',B:'bora'};
const substituent={F:'fluoro',Cl:'chloro',Br:'bromo',I:'iodo',C:'methyl',N:'amino',O:'hydroxy',S:'sulfanyl'};
const suffixes={oxo:'one',hydroxy:'ol',sulfanyl:'thiol',amino:'amine'};
function earlier(a,b){
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];
 return false;
}
function prefix(groups,order){
 return order.flatMap(key=>{
  const positions=groups[key];
  return positions?[positions.join(',')+'-'+multiplier(positions.length)+key]:[];
 });
}
function add(groups,k,v){(groups[k]??=[]).push(v);}

// Score both directions and all ring origins. A single cycle may carry
// terminal substituents. Linear chains can also carry a terminal alkyl
// group on each end of a homogeneous heteroatom chain.
export function* graphCandidates(graph){
 yield* piperidineCandidates(graph);
 const {atoms,bonds}=graph;
 const n=atoms.length, ring=bonds.length===n;
 if(n<2||n>=(ring?2:1)*stems.length||(!ring&&bonds.length!==n-1))return;
 if(atoms.some(a=>a.iso||a.charge||a.cip)||bonds.some(b=>b.cip||![1,2,3].includes(b.order)))return;
 const adj=atoms.map(()=>[]);
 for(const {a,b,order} of bonds){
  adj[a].push({to:b,order});adj[b].push({to:a,order});
 }
 const branches=atoms.map(()=>[]),el=i=>atoms[i].el;
 const terminal=new Set();
 const core=adj.map((edges,i)=>edges.filter(({to,order})=>{
  const symbol=el(to);
  if(adj[to].length!==1)return true;
  if(!ring&&!['F','Cl','Br','I'].includes(symbol)&&
     !(el(i)==='C'&&['O','N','S'].includes(symbol)))return true;
  const group=order===1?substituent[symbol]:order===2&&symbol==='O'?'oxo':null;
  if(!group)return true;
  terminal.add(to);
  branches[i].push(group);
  return false;
 }));
 const indices=atoms.map((_,i)=>i).filter(i=>!terminal.has(i));
 const size=indices.length;
 if(size<2||size>=stems.length||indices.some(i=>core[i].length>2))return;
 const start=ring?indices[0]:indices.find(i=>core[i].length===1);
 if(start===undefined)return;
 const path=[];
 let prev=-1,i=start;
 while(i!==undefined&&path.length<size){
  path.push(i);
  const edge=core[i].find(e=>e.to!==prev);
  prev=i;i=edge?.to;
 }
 if(path.length!==size||(ring&&i!==start))return;
 const carbonBranches=path.filter(id=>el(id)==='C');
 const acids=carbonBranches.filter(id=>branches[id].includes('oxo')&&branches[id].includes('hydroxy'));
 if(acids.length>0){
  if(ring||acids.some(id=>core[id].length!==1))return;
  for(const id of acids)branches[id]=branches[id].filter(x=>x!=='oxo'&&x!=='hydroxy');
 }
 const principal=!acids.length&&Object.keys(suffixes).find(k=>carbonBranches.some(id=>branches[id].includes(k)));
 if(principal==='oxo'&&carbonBranches.some(id=>core[id].length===1&&branches[id].includes('oxo')))return;
 let best;
 for(const seq of [path,[...path].reverse()]){
  for(let offset=0;offset<(ring?size:1);offset++){
   const ids=seq.slice(offset).concat(seq.slice(0,offset));
   const symbols=ids.map(el),single=symbols.every(x=>x===symbols[0]);
   const locants={},subs={},hetero=[],groups=[],ene=[],yne=[],multiple=[],suffix=[];
   for(const [j,id] of ids.entries()){
    if(symbols[j]!=='C'){
     const key=replacement[symbols[j]];
     if(!key)return;
     add(locants,key,j+1);hetero.push(j+1);
    }
    if(acids.includes(id))suffix.push(j+1);
    for(const branch of branches[id]){
     if(branch===principal&&symbols[j]==='C')suffix.push(j+1);
     else{add(subs,branch,j+1);groups.push(j+1);}
    }
    const order=core[id].find(e=>e.to===ids[(j+1)%size])?.order;
    if(order>1&&(ring||j+1<size)){
     const pos=j+1;
     (order===2?ene:yne).push(pos);multiple.push(pos);
    }
   }
   if(!ring&&!multiple.length&&!groups.length&&!suffix.length){
    const l=symbols.findIndex(x=>x!=='C'),r=symbols.findLastIndex(x=>x!=='C');
    if(l>0&&l<=3&&size-r-1<=3&&r>l&&hydride[symbols[l]]&&symbols.slice(l,r+1).every(x=>x===symbols[l])){
     const alkyl={};
     add(alkyl,stems[l]+'yl',1);
     if(size-r>1)add(alkyl,stems[size-r-1]+'yl',r-l+1);
     if(r===size-1||stems[l]+'yl'<=stems[size-r-1]+'yl')yield prefix(alkyl,Object.keys(alkyl).sort()).join('-')+multiplier(r-l+1)+hydride[symbols[l]];
    }
   }
   const uniform=single&&hydride[symbols[0]]&&!multiple.length;
   if(!uniform&&!ring&&[symbols[0],symbols.at(-1)].some(s=>['N','O','S','Se','Te'].includes(s)))continue;
   const priority=Object.values(replacement),side=Object.keys(subs).sort();
   if(acids.length&&suffix[0]!==1)continue;
   const score=[...hetero,...priority.flatMap(k=>locants[k]||[]),...suffix,...multiple,...ene,...groups,...side.flatMap(k=>subs[k])];
   if(best&&!earlier(score,best.score))continue;
   const prefixes=[...prefix(subs,side),...(uniform?[]:prefix(locants,priority))];
   let parent=uniform?multiplier(size)+hydride[symbols[0]]:stems[size];
   if(!uniform){
    if(!multiple.length)parent+='ane';
    else{
     if((ene.length||yne.length)>1)parent+='a';
     if(ene.length)parent+='-'+ene.join(',')+'-'+multiplier(ene.length)+(yne.length?'en':'ene');
     if(yne.length)parent+='-'+yne.join(',')+'-'+multiplier(yne.length)+'yne';
    }
   }
   if(suffix.length){
    if(suffix.length===1&&principal!=='sulfanyl')parent=parent.slice(0,-1);
    if(acids.length)parent+=acids.length===1?'oic acid':'dioic acid';
    else parent+='-'+suffix.join(',')+'-'+multiplier(suffix.length)+suffixes[principal];
   }
   best={score,name:prefixes.join('-')+(ring?'cyclo':'')+parent};
  }
 }
 if(best)yield best.name;
}
