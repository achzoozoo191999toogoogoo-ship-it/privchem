// PrivChem fallback for one neutral centre bonded only to hydrogens.
// Treat the labelled hydrogens as explicit groups. "hydrido" preserves an
// additional unlabelled H, so [1H][Mg] and [1H][MgH] remain distinct.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {multiplier} from './numbers.js';

const byNumber=new Map(elements.map(e=>[e.number,e]));
const labels=new Map(isotopes.map(i=>[i.number+':'+i.mass,i]));
const parents=new Map([...elements,...isotopes].map(e=>[e.name,e]));
for(const i of isotopes)for(const alias of i.aliases||[])parents.set(alias,i);
// The existing hydrogen-pair and parent hydride rules own these atoms.
const elsewhere=new Set([1,6,7,8,15,16]);
const groups=['hydrido','protio','deuterio','tritio','tetrio','pentio','hexio','heptio','octio','enneio','decio'];
const prefix=new RegExp('([a-z]*?)('+groups.join('|')+')','y');
const counts=new Map([['',1]]);
function countOf(word){
 // Share the numerical vocabulary with the chain parser. Only index the
 // multipliers we encounter, starting with the most common small counts.
 while(!counts.has(word)){
  const n=counts.size+1,key=multiplier(n);
  if(!key)return null;
  counts.set(key,n);
 }
 return counts.get(word);
}
function withMol(rd,text,fn){
 let mol;
 try{
  mol=rd.get_mol(text);
  return mol?.is_valid()?fn(mol):null;
 }catch{return null;}
 finally{mol?.delete();}
}
function vertex(element,mass,id,x,y){
 const symbol=byNumber.get(element).symbol,isotopeName=labels.get(element+':'+mass)?.name;
 return {element,symbol,id,x,y,charge:0,isotope:mass,...(isotopeName?{isotopeName}:{})};
}
function build(parent,mass,leaves,rd){
 if(parent.number<=118){
  const [first,...others]=leaves.map(n=>'['+(n||'')+'H]');
  const s=first+'['+(mass||'')+parent.symbol+']'+others.map(h=>'('+h+')').join('');
  return withMol(rd,s,m=>({smiles:m.get_smiles()}));
 }
 // Fictional centres can reuse real symbols. Preserve the atomic number.
 const atoms=[vertex(parent.number,mass,1,0,0)],bonds=[];
 for(const [i,label] of leaves.entries()){
  const angle=2*Math.PI*i/leaves.length;
  atoms.push(vertex(1,label,i+2,Math.cos(angle),Math.sin(angle)));
  bonds.push({a:1,b:i+2,order:1});
 }
 return {diagram:{atoms,bonds,particles:[]}};
}
export function parseIsotopeHydride(input,rd){
 if(typeof input!=='string')return null;
 const text=input.normalize('NFKC').trim().toLowerCase();
 // Unlabelled hydrogen can be implicit in bracket SMILES, even when the
 // only explicit atom is the labelled parent. Never infer H on a bare name.
 const hydride=text.match(/^([a-z]+)\s+([a-z]*)hydride$/);
 if(hydride){
  const entry=parents.get(hydride[1]);
  if(!entry?.mass||elsewhere.has(entry.number))return null;
  const prefix=hydride[2];
  const n=!prefix?(entry.number===4?2:1):prefix==='mono'?1:countOf(prefix);
  if(!n||entry.number<=118&&n>255)return null;
  return build(byNumber.get(entry.number),entry.mass,Array(n).fill(0),rd);
 }
 if(!text.includes('io'))return null;
 let pos=0,match;
 const amounts=new Map();
 prefix.lastIndex=0;
 while((match=prefix.exec(text))){
  const n=countOf(match[1]),label=groups.indexOf(match[2]);
  if(!n||amounts.has(label))return null;
  pos=prefix.lastIndex;
  amounts.set(label,n);
 }
 if(amounts.size===0||amounts.size===1&&amounts.has(0))return null;
 const rest=text.slice(pos);
 const isotope=rest.match(/^\(([1-9]\d{0,4})([a-z]+)\)([a-z]+)$/);
 const entry=parents.get(isotope?isotope[3]:rest);
 if(!entry||elsewhere.has(entry.number))return null;
 const parent=byNumber.get(entry.number),mass=entry.mass||Number(isotope?.[1]||0);
 if(isotope&&(entry.mass||parent.symbol.toLowerCase()!==isotope[2]||mass>65535))return null;
 // RDKit collapses plain H bonds into a byte-sized hydrogen count.
 if(parent.number<=118&&amounts.get(0)>255)return null;
 const leaves=[];
 for(const [label,n] of amounts)for(let i=0;i<n;i++)leaves.push(label);
 return build(parent,mass,leaves,rd);
}

function describe(atoms,bonds,rd,canonical){
 if(!atoms?.length||bonds?.length!==atoms.length-1)return null;
 const center=atoms.find(a=>a.element!==1),parent=byNumber.get(center?.element);
 if(!parent||elsewhere.has(parent.number))return null;
 const ids=new Set(),leaves=[];
 for(const a of atoms){
  if(a.id==null||a.charge||a.radical||a.rad||a.stereo||a!==center&&(a.element!==1||a.hydrogens))return null;
  const mass=a.isotope??0;
  if(!Number.isInteger(mass)||mass<0||mass>65535)return null;
  if(a.isotopeName&&labels.get(a.element+':'+mass)?.name!==a.isotopeName)return null;
  if(a===center)continue;
  if(a.id===center.id||ids.has(a.id)||!groups[mass])return null;
  ids.add(a.id);
  leaves.push(mass);
 }
 for(const b of bonds){
  if((b.order??1)!==1||b.style&&b.style!=='single'||b.stereo)return null;
  if(!ids.delete(b.a===center.id?b.b:b.b===center.id?b.a:null))return null;
 }
 const plain=center.hydrogens??0;
 if(!Number.isInteger(plain)||plain<0||plain>255||plain&&parent.number>118)return null;
 for(let i=0;i<plain;i++)leaves.push(0);
 const mass=center.isotope||0;
 const named=labels.get(parent.number+':'+mass)?.name;
 const root=named||
  (mass?'('+mass+parent.symbol+')':'')+parent.name;
 let name;
 if(!leaves.some(Boolean)){
  if(!named||!leaves.length||multiplier(leaves.length)==null)return null;
  name=named+' '+(leaves.length===1?'mono':multiplier(leaves.length))+'hydride';
 }else{
  const terms=new Map();
  for(const i of leaves)terms.set(groups[i],(terms.get(groups[i])||0)+1);
  if([...terms.values()].some(n=>multiplier(n)==null))return null;
  name=[...terms].sort().map(([p,n])=>multiplier(n)+p).join('')+root;
 }
 if(parent.number<=118){
  // RDKit validates bond counts and preserves inferred radical states.
  const rebuilt=parseIsotopeHydride(name,rd);
  if(!rebuilt?.smiles||canonical&&rebuilt.smiles!==canonical)return null;
 }
 return name;
}
export function isotopeHydrideName({smiles,diagram},rd){
 if(!smiles)return describe(diagram?.atoms,diagram?.bonds,rd);
 if(!/\[\d+[A-Z]/.test(smiles)||/[.*:@>]/.test(smiles))return null;
 return withMol(rd,smiles,m=>{
  const {atoms,bonds}=JSON.parse(m.get_json()).molecules[0];
  return describe(atoms.map((a,id)=>({id,element:a.z||6,charge:a.chg,isotope:a.isotope,hydrogens:a.impHs})),
   bonds.map(({atoms:[a,b],bo})=>({a,b,order:bo??1})),rd,m.get_smiles());
 });
}
