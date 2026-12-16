// Single heteroatom Hantzsch–Widman parents, IUPAC P-22.2.2 and Tables 2.4–2.5.
// https://iupac.qmul.ac.uk/BlueBook/P2.html
// Standard bonding numbers only. Keep ordinary retained names in the library.
const elements=[
 [5,'B','bor',3],[13,'Al','alum',3],[31,'Ga','gall',3],[49,'In','indig',3],[81,'Tl','thall',3],
 [14,'Si','sil',4],[32,'Ge','germ',4],[50,'Sn','stann',4],[82,'Pb','plumb',4],
 [15,'P','phosph',3],[33,'As','ars',3],[51,'Sb','stib',3],[83,'Bi','bism',3],
 [34,'Se','selen',2],[52,'Te','tellur',2]
];
const byZ=new Map(elements.map(a=>[a[0],a]));
const roots=new Map();
function parent(element,n,unsat){
 const [z,s,p,v]=element;
 if(unsat&&n===5&&v===2)return z===34?'selenophene':'tellurophene';
 if(unsat&&n===6&&v===2)return z===34?'selenopyran':'telluropyran';
 const six=v===2||z===83?['ane','ine']:v===4?['inane','ine']:['inane','inine'];
 return p+[['irane','irene'],['etane','ete'],['olane','ole'],six,
   ['epane','epine'],['ocane','ocine'],['onane','onine'],['ecane','ecine']][n-3][+unsat];
}
for(const element of elements)for(let n=3;n<=10;n++)for(const unsat of [false,true]){
 const name=parent(element,n,unsat);
 roots.set(name,{element,n,unsat});
}
const substituents={methyl:'C',ethyl:'CC',propyl:'CCC',butyl:'CCCC',fluoro:'F',chloro:'Cl',bromo:'Br',iodo:'I',
 amino:'N',hydroxy:'O',methoxy:'OC',ethoxy:'OCC',cyano:'C#N',formyl:'C=O',carboxy:'C(=O)O',oxo:'=O'};
const endings={carboxy:'carboxylic acid',cyano:'carbonitrile',formyl:'carbaldehyde',oxo:'one',hydroxy:'ol',amino:'amine'};
const mult=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
const branchRE=new RegExp('^(\\d+(?:,\\d+)*)-('+mult.slice(2).join('|')+')?('+Object.keys(substituents).join('|')+')-?');
const endRE=/-(\d+)-(carboxylic acid|carbonitrile|carbaldehyde|one|ol|amine)$/;
function canonical(rd,s){
 let mol;
 try{
  mol=rd.get_mol(s);
  if(!mol?.is_valid())return null;
  // RDKit cannot read back its lowercase aromatic-carbon form around Al.
  return s.includes('[Al')?mol.get_smiles('{"doKekule":true}'):mol.get_smiles();
 }
 catch{return null;}finally{mol?.delete();}
}
function pattern(n,valence,unsat,h){
 const orders=Array(n).fill(1);
 if(!unsat)return h?null:orders;
 const free=n-(valence===2?1:0);
 if(free%2===0&&h)return null;
 if(free%2){
  h||=valence===2?2:1;
  if(h>n||valence===2&&h%2)return null;
 }
 for(let k=0;k<Math.floor(free/2);k++){
  const pos=((h||+(valence===2))+2*k)%n;
  orders[pos]=2;
 }
 return orders;
}
export function heterocycleSmiles(rd,input){
 if(typeof input!=='string')return null;
 let text=input.trim().toLowerCase().replace(/[‐‑–−]/g,'-');
 const groups=[];
 let match;
 while((match=text.match(branchRE))){
  const loc=match[1].split(',').map(Number);
  if((mult[loc.length]??null)!==(match[2]||''))return null;
  for(const i of loc)groups.push([i-1,match[3]]);
  text=text.slice(match[0].length);
 }
 if((match=text.match(endRE))){
  groups.push([+match[1]-1,Object.keys(endings).find(k=>endings[k]===match[2])]);
  text=text.slice(0,-match[0].length)+(['one','ol','amine'].includes(match[2])?'e':'');
 }
 const indicated=text.match(/^([1-9]|10)h-/);
 if(indicated)text=text.slice(indicated[0].length);
 const template=roots.get(text);
 if(!template)return null;
 const {element:[,symbol,,v],n,unsat}=template;
 const orders=pattern(n,v,unsat,Number(indicated?.[1])||0);
 if(!orders)return null;
 const left=orders.map((order,i)=>(i?4:v)-order-orders[(i+n-1)%n]);
 const branches=Array(n).fill('');
 for(const [i,group] of groups){
  if(i<0||i>=n)return null;
  branches[i]+='('+substituents[group]+')';
  left[i]-=group==='oxo'?2:1;
 }
 if(left.some(v=>v<0))return null;
 const first='['+symbol+(!left[0]?'':left[0]===1?'H':'H'+left[0])+']';
 const smiles=orders.map((order,i)=>(i?'C':first+'1')+branches[i]+(order===2?'=':'')).join('')+'1';
 return canonical(rd,smiles);
}

function side(atoms,adj,p,i,order,depth=0){
 if(depth>3)return null;
 const {z}=atoms[i],others=adj[i].filter(e=>e.to!==p);
 if(!others.length)return order===1?({6:'methyl',7:'amino',8:'hydroxy',9:'fluoro',17:'chloro',35:'bromo',53:'iodo'})[z]:
   order===2&&z===8?'oxo':null;
 if(order!==1)return null;
 if(z===6&&others.length===2&&others.every(e=>atoms[e.to].z===8&&adj[e.to].length===1)&&
    others[0].order+others[1].order===3)return 'carboxy';
 if(others.length!==1)return null;
 const {to,order:next}=others[0];
 if(z===6&&adj[to].length===1){
  if(atoms[to].z===8&&next===2)return 'formyl';
  if(atoms[to].z===7&&next===3)return 'cyano';
 }
 if(next!==1||atoms[to].z!==6)return null;
 const name=side(atoms,adj,i,to,next,depth+1);
 if(z===6)return ({methyl:'ethyl',ethyl:'propyl',propyl:'butyl'})[name];
 if(z===8)return ({methyl:'methoxy',ethyl:'ethoxy'})[name];
}

function candidate(element,atoms,adj,ring){
 const n=ring.length,v=element[3],subs={},orders=[];
 for(const [i,k] of ring.entries()){
  const prev=ring[(i+n-1)%n],next=ring[(i+1)%n];
  for(const e of adj[k]){
   if(e.to===prev)continue;
   if(e.to===next){orders.push(e.order);continue;}
   const name=side(atoms,adj,k,e.to,e.order);
   if(!name)return null;
   (subs[name]??=[]).push(i+1);
  }
 }
 const unsat=orders.includes(2);
 const h=unsat?(orders.findIndex((o,i)=>(v!==2||i>0)&&o===1&&orders[(i+n-1)%n]===1)+1):0;
 const expected=pattern(n,v,unsat,h);
 if(!expected||orders.some((o,i)=>o!==expected[i]))return null;
 const main=Object.keys(endings).find(key=>subs[key]);
 if(main&&subs[main].length!==1)return null;
 let name=parent(element,n,unsat);
 const suffix=main?subs[main][0]:0;
 if(main){
  if(['oxo','hydroxy','amino'].includes(main))name=name.replace(/e$/,'');
  name+='-'+suffix+'-'+endings[main];delete subs[main];
 }
 const keys=Object.keys(subs).sort(),locs=keys.flatMap(k=>subs[k]);
 if(keys.some(k=>subs[k].length>=mult.length))return null;
 const prefix=keys.map(k=>subs[k].join(',')+'-'+mult[subs[k].length]+k).join('-');
 const indicated=h&&atoms[ring[h-1]].impHs?h+'H-':'';
 const score=[h,suffix,...[...locs].sort((a,b)=>a-b),...locs].map(x=>String(x).padStart(2,'0')).join('');
 return {name:prefix+(prefix&&indicated?'-':'')+indicated+name,score};
}

export function heterocycleName(rd,smiles){
 if(typeof smiles!=='string'||!/\[(?:B|Al|Ga|In|Tl|Si|Ge|Sn|Pb|P|As|Sb|Se|Te|se|te|si)|[BPbp]/.test(smiles)||
    !/\d/.test(smiles)||/[@/\\.*<>:]/.test(smiles))return null;
 let mol;
 try{
  mol=rd.get_mol(smiles);
  if(!mol?.is_valid())return null;
  const {defaults,molecules:[g]}=JSON.parse(mol.get_json());
  if(g.atoms.length!==g.bonds.length)return null;
  const atoms=g.atoms.map(a=>({...defaults.atom,...a}));
  if(atoms.some(a=>a.isotope||a.nRad||a.chg))return null;
  const adj=atoms.map(()=>[]);
  for(const {atoms:[a,b],bo} of g.bonds){
   const order=bo??defaults.bond.bo;
   adj[a].push({to:b,order});adj[b].push({to:a,order});
  }
  // Peel pendant branches, leaving one cycle in this connected unicyclic graph.
  const degrees=adj.map(a=>a.length),queue=[];
  degrees.forEach((v,i)=>{if(v===1)queue.push(i);});
  for(const i of queue){
   degrees[i]=0;
   for(const {to} of adj[i])if(degrees[to]&&--degrees[to]===1)queue.push(to);
  }
  const ring=degrees.map((d,i)=>d?i:-1).filter(i=>i>=0);
  const hetero=ring.filter(i=>atoms[i].z!==6);
  if(hetero.length!==1||ring.length<3||ring.length>10)return null;
  const start=hetero[0],element=byZ.get(atoms[start].z);
  if(!element)return null;
  const candidates=[];
  for(const first of adj[start].filter(e=>degrees[e.to])){
   const path=[start,first.to];
   while(path.length<ring.length){
    const a=adj[path.at(-1)].find(e=>e.to!==path.at(-2)&&degrees[e.to]);
    path.push(a.to);
   }
   const option=candidate(element,atoms,adj,path);
   if(option)candidates.push(option);
  }
  const target=element[1]==='Al'?mol.get_smiles('{"doKekule":true}'):mol.get_smiles();
  for(const {name} of candidates.sort((a,b)=>a.score.localeCompare(b.score))){
   if(heterocycleSmiles(rd,name)===target)return name;
  }
  return null;
 }catch{return null;}finally{mol?.delete();}
}
