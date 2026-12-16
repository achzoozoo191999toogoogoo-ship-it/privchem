// PrivChem parent convention for simple straight alkyl groups on one
// fictional centre. Explicit hydrogens are allowed only on saturated carbon.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {multiplier} from './numbers.js';
const roots=['','meth','eth','prop','but','pent','hex','hept','oct','non','dec','undec','dodec','tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','icos'];
const groups=roots.map(s=>s+'yl');
const parents=new Map();
for(const element of elements.filter(e=>e.number>118&&!e.name.includes(' '))){
 parents.set(element.name,{element});
 for(const iso of isotopes.filter(i=>i.number===element.number))parents.set(iso.name,{element,iso});
}
const byNumber=new Map([...parents].map(([name,{element,iso}])=>[element.number+':'+(iso?.mass||0),name]));
const multiples=new Map(Array.from({length:20},(_,i)=>[multiplier(i+1),i+1]));
const start=new RegExp('^('+[...multiples.keys()].reverse().join('|')+')('+groups.slice(1).join('|')+')');
export function alkylDiagram(input){
 if(typeof input!=='string')return null;
 let rest=input.trim().toLowerCase();
 const chains=[];
 while(!parents.has(rest)){
  const match=start.exec(rest);
  if(!match)return null;
  chains.push(...Array(multiples.get(match[1])).fill(groups.indexOf(match[2])));
  rest=rest.slice(match[0].length);
 }
 if(!chains.length)return null;
 const {element,iso}=parents.get(rest);
 const atoms=[{id:1,element:element.number,symbol:element.symbol,x:0,y:0,charge:0,isotope:iso?.mass||0,...(iso?{isotopeName:iso.name}:{})}],bonds=[];
 for(const [index,n] of chains.entries()){
  const angle=2*Math.PI*index/chains.length;
  let x=0,y=0,parent=1;
  for(let i=0;i<n;i++){
   const direction=angle+(n===1?0:(i%2?1:-1)*Math.PI/6);
   x+=Math.cos(direction);y+=Math.sin(direction);
   const id=atoms.length+1;
   atoms.push({id,element:6,symbol:'C',x,y,charge:0,isotope:0});
   bonds.push({a:parent,b:id,order:1});parent=id;
  }
 }
 return {diagram:{atoms,bonds,particles:[]}};
}
export function alkylName(diagram){
 const atoms=diagram?.atoms,bonds=diagram?.bonds;
 if(!atoms?.length||!bonds?.length||bonds.length!==atoms.length-1)return null;
 const centers=atoms.filter(a=>a.element>118);
 if(centers.length!==1)return null;
 const center=centers[0],parent=byNumber.get(center.element+':'+(center.isotope||0));
 if(!parent||atoms.some(a=>a.charge||a.radical||a.rad||a!==center&&(![1,6].includes(a.element)||a.isotope)))return null;
 const adj=new Map(atoms.map(a=>[a.id,[]]));
 const vertices=new Map(atoms.map(a=>[a.id,a]));
 for(const b of bonds){
  if(b.order!==1||b.style&&b.style!=='single'||!adj.has(b.a)||!adj.has(b.b))return null;
  adj.get(b.a).push(b.b);adj.get(b.b).push(b.a);
 }
 const counts=new Map(),seen=new Set([center.id]);
 for(const first of adj.get(center.id)){
  let current=first,prev=center.id,n=0;
  while(current!=null){
   if(seen.has(current)||vertices.get(current)?.element!==6||adj.get(current).length>4)return null;
   seen.add(current);n++;
   const links=adj.get(current).filter(i=>i!==prev);
   const next=links.filter(i=>vertices.get(i).element!==1);
   for(const id of links)if(vertices.get(id).element===1){
    if(adj.get(id).length!==1)return null;
    seen.add(id);
   }
   if(next.length>1)return null;
   prev=current;current=next[0];
  }
  if(!groups[n])return null;
  counts.set(groups[n],(counts.get(groups[n])||0)+1);
 }
 if(seen.size!==atoms.length||[...counts.values()].some(n=>n>20))return null;
 return [...counts.keys()].sort().map(g=>multiplier(counts.get(g))+g).join('')+parent;
}
