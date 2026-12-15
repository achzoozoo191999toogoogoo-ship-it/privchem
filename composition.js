// Final fallback. See IUPAC Brief Guide to Inorganic Nomenclature, section 1.
// Compositional names do not specify connectivity or stereochemistry. For
// fictional elements, use the drawn inventory without inventing hydrogens.
import {elements} from './data/elements.js?v=isotopes1';
const atoms=new Map(elements.map(e=>[e.number,e]));
const names=new Map(elements.map(e=>[e.symbol,e.number]).reverse());
const prefix='- - di tri tetra penta hexa hepta octa nona deca undeca dodeca trideca tetradeca pentadeca hexadeca heptadeca octadeca nonadeca icosa henicosa docosa tricosa tetracosa pentacosa hexacosa heptacosa octacosa nonacosa triaconta'.split(' ');
const ide={H:'hydride',B:'boride',C:'carbide',N:'nitride',O:'oxide',F:'fluoride',
 Si:'silicide',P:'phosphide',S:'sulfide',Cl:'chloride',Ge:'germanide',As:'arsenide',
 Se:'selenide',Br:'bromide',Sb:'antimonide',Te:'telluride',I:'iodide',At:'astatide'};
const sequence='B Ge Si C Sb As P N H Te Se S At I Br Cl O F'.split(' ');
function quantity(n,base){
 if(n===1)return base;
 return prefix[n]?prefix[n]+base:n+' × '+base;
}
function describe(items){
 let charge=0;
 const groups=new Map();
 for(const a of items){
  const atom=atoms.get(a.z);
  if(!atom)return null;
  const key=a.z+':'+(a.label||a.mass||'');
  if(!groups.has(key))groups.set(key,{...atom,label:a.label||(a.mass?atom.name+'-'+a.mass:null),count:0});
  groups.get(key).count+=a.count||1;
  charge+=a.charge||0;
 }
 const list=[...groups.values()].sort((a,b)=>sequence.indexOf(a.symbol)-sequence.indexOf(b.symbol)||a.number-b.number||String(a.label).localeCompare(String(b.label)));
 if(!list.length)return null;
 const suffix=charge?'('+Math.abs(charge)+(charge>0?'+':'−')+')':'';
 const simple=list.every(e=>!e.label&&e.number<=118&&e.count<prefix.length);
 const last=list.at(-1);
 if(simple&&list.length===1&&(!charge||charge>0||ide[last.symbol])){
  return {name:quantity(last.count,charge<0?ide[last.symbol]:last.name)+suffix,kind:'Compositional name'};
 }
 if(simple&&list.length===2&&!charge&&ide[last.symbol]){
  return {name:quantity(list[0].count,list[0].name)+' '+quantity(last.count,ide[last.symbol]),kind:'Compositional name'};
 }
 return {name:list.map(e=>quantity(e.count,e.label||e.name)).join(' · ')+suffix,kind:'PrivChem composition'};
}
export function fromMol(mol){
 const {defaults,molecules:[graph]}=JSON.parse(mol.get_json());
 const items=[];
 for(const a of graph.atoms){
  const t={...defaults.atom,...a};
  items.push({z:t.z,mass:t.isotope,charge:t.chg});
  if(t.impHs)items.push({z:1,count:t.impHs});
 }
 return describe(items);
}
// A fictional vertex can prevent RDKit from reading a whole mixture.
// Split its connected components so ordinary neighbors retain full names.
export function separate(diagram){
 const nodes=new Map(diagram.atoms.map(a=>[a.id,a]));
 const edges=new Map([...nodes.keys()].map(k=>[k,[]]));
 for(const b of diagram.bonds){
  edges.get(b.a)?.push(b);edges.get(b.b)?.push(b);
 }
 const out=[];
 for(const id of nodes.keys()){
  const stack=[id],part=[],bonds=new Set();
  while(stack.length){
   const n=stack.pop(),a=nodes.get(n);
   if(!a)continue;
   nodes.delete(n);part.push(a);
   for(const b of edges.get(n)){bonds.add(b);stack.push(n===b.a?b.b:b.a);}
  }
  const items=part.map(a=>({z:a.element||names.get(a.symbol),mass:a.isotope,label:a.isotopeName,charge:a.charge}));
  out.push({diagram:{atoms:part,bonds:[...bonds],particles:[]},composition:describe(items)});
 }
 return out;
}
