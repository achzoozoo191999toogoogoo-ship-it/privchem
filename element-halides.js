// Binary halides with one centre and identical terminal atoms. Use atomic
// numbers for fictional elements because some symbols have other meanings.
import {elements} from './data/elements.js?v=isotopes5';
import {halides} from './acyl-halides.js?v=names18';
import {multiplier} from './numbers.js';
import {checkSketch} from './structure-check.js';

const byName=new Map(elements.map(e=>[e.name,e]));
const byNumber=new Map(elements.map(e=>[e.number,e]));
const endings=new Map([...halides].map(([z,name])=>[name,byNumber.get(z)]));
// The sketcher fills unused valences on organic parent atoms with H.
// A C–X drawing represents CH3X. Only CX4 is a binary carbon halide.
const filled=new Map([[5,3],[6,4],[7,3],[8,2],[14,4],[15,3],[16,2]]);
const counts=new Map([['mono',1]]);
function countOf(prefix){
 if(!prefix)return 1;
 while(!counts.has(prefix)){
  const n=counts.size+1,key=multiplier(n);
  if(!key)return null;
  counts.set(key,n);
 }
 return counts.get(prefix);
}
function inspect(rd,smiles,fn){
 let mol;
 try{
  mol=rd.get_mol(smiles);
  return mol?.is_valid()?fn(mol):null;
 }catch{return null;}
 finally{mol?.delete();}
}
function describe(atoms,bonds){
 if(!atoms?.length||!bonds?.length||bonds.length!==atoms.length-1)return null;
 if(atoms.some(a=>a.isotope||a.isotopeName||a.charge||a.hydrogens||a.radical||a.rad||a.stereo))return null;
 const center=atoms.find(a=>!halides.has(a.element));
 const first=atoms.find(a=>a!==center);
 const name=byNumber.get(center?.element)?.name,ending=halides.get(first?.element);
 if(!name||!ending)return null;
 if(bonds.length<filled.get(center.element))return null;
 const ids=new Set();
 for(const atom of atoms){
  if(atom===center)continue;
  if(atom.element!==first.element||atom.id==null||atom.id===center.id||ids.has(atom.id))return null;
  ids.add(atom.id);
 }
 for(const b of bonds){
  if(b.order!==1||b.style&&b.style!=='single'||b.stereo)return null;
  if(!ids.delete(b.a===center.id?b.b:b.b===center.id?b.a:null))return null;
 }
 const prefix=multiplier(bonds.length);
 return prefix==null?null:name+' '+prefix+ending;
}
export function elementHalideName({smiles,diagram},rd){
 if(!smiles)return describe(diagram?.atoms,diagram?.bonds);
 if(!/F|Cl|Br|I|\[(?:At|Ts)H?\]/.test(smiles)||/[.*:@>]/.test(smiles))return null;
 return inspect(rd,smiles,mol=>{
  const {atoms,bonds}=JSON.parse(mol.get_json()).molecules[0];
  if(atoms.length===1){
   // RDKit folds a neutral H–X bond into the hydrogen count on X.
   const a=atoms[0];
   return a.z>53&&a.impHs===1&&!a.isotope&&!a.chg&&!a.nRad&&halides.has(a.z)?'hydrogen '+halides.get(a.z):null;
  }
  return describe(atoms.map((a,id)=>({id,element:a.z??6,charge:a.chg,isotope:a.isotope,
   hydrogens:a.impHs,radical:a.nRad})),bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??1})));
 });
}
export function parseElementHalide(input,rd){
 const parts=input.trim().toLowerCase().split(/\s+/);
 const center=byName.get(parts[0]);
 if(parts.length!==2||!center||halides.has(center.number))return null;
 const suffix=[...endings.keys()].find(key=>parts[1].endsWith(key));
 if(!suffix)return null;
 const halogen=endings.get(suffix),n=countOf(parts[1].slice(0,-suffix.length));
 if(!n||n<filled.get(center.number))return null;
 if(center.number<=118&&halogen.number<=118){
  const token='['+halogen.symbol+']';
  const s='['+center.symbol+']'+('('+token+')').repeat(n-1)+token;
  const name=center.name+' '+multiplier(n)+suffix;
  return inspect(rd,s,m=>{
   const smiles=m.get_smiles();
   return elementHalideName({smiles},rd)===name?{smiles}:null;
  });
 }
 const atoms=[{id:1,element:center.number,symbol:center.symbol,x:0,y:0,charge:0,isotope:0}],bonds=[];
 for(let i=0;i<n;i++){
  const angle=2*Math.PI*i/n;
  atoms.push({id:i+2,element:halogen.number,symbol:halogen.symbol,x:Math.cos(angle),y:Math.sin(angle),charge:0,isotope:0});
  bonds.push({a:1,b:i+2,order:1});
 }
 try{checkSketch({atoms,bonds:bonds.map(({b})=>({a:0,b:b-1,order:1}))});}
 catch{return null;}
 return {diagram:{atoms,bonds,particles:[]}};
}
