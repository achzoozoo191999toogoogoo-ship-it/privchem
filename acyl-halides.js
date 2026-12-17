// All sites in a template must have the same halogen. Compare the complete
// graph with a fluoride reference, then restore the actual element. No
// fictional symbol is passed to RDKit or emitted as a real SMILES atom.
import {elements} from './data/elements.js?v=isotopes5';
import {multiplier} from './numbers.js';
import {smilesFor} from './sketch-smiles.js';

export const halides=new Map([[9,'fluoride'],[17,'chloride'],[35,'bromide'],[53,'iodide'],
 [85,'astatide'],[117,'tennesside'],[171,'bunsenide'],[225,'philippide']]);
const symbols=new Map(elements.map(e=>[e.number,e.symbol]));
const roots=['','meth','eth','prop','but','pent','hex','hept','oct','non','dec','undec','dodec',
 'tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','icos'];
const stem=n=>roots[n]||multiplier(n)?.slice(0,-1);
const stems=new Map(roots.map((word,n)=>[word,n]));
let nextStem=roots.length;
function chainLength(word){
 while(!stems.has(word)){
  const n=nextStem++;
  if(!stem(n))return null;
  stems.set(stem(n),n);
 }
 return stems.get(word);
}
const families=[
 ['formyl','O=CF','methanoyl'],
 ['acetyl','CC(=O)F','ethanoyl'],
 ['carbonyl','O=C(F)F'],
 ['oxalyl','O=C(F)C(=O)F','ethanedioyl'],
 ['benzoyl','O=C(F)c1ccccc1','benzenecarbonyl'],
 ['prop-2-enoyl','C=CC(=O)F','acryloyl'],
 ['2-methylprop-2-enoyl','C=C(C)C(=O)F','methacryloyl'],
 ['2-methylpropanoyl','CC(C)C(=O)F','isobutyryl'],
 ['2,2-dimethylpropanoyl','CC(C)(C)C(=O)F','pivaloyl']
];
const selected=new Map();
for(const [name,s,alias] of families){
 selected.set(name,[name,s]);
 if(alias)selected.set(alias,[name,s]);
}
function templates(n){
 const result=families.filter(([,s])=>s.match(/c/gi).length===n);
 const root=stem(n);
 if(root&&n>=3){
  result.push([root+'anoyl','C'.repeat(n)+'(=O)F'],
   [root+'anedioyl','O=C(F)'+'C'.repeat(n-1)+'(=O)F']);
 }
 if(n>=4&&n<=21)result.push(['cyclo'+roots[n-1]+'anecarbonyl','O=C(F)C1'+'C'.repeat(n-2)+'1']);
 return result;
}
function inspect(rd,s,fn){
 let mol;
 try{
  mol=rd.get_mol(s);
  return mol?.is_valid()?fn(mol):null;
 }catch{return null;}
 finally{mol?.delete();}
}
function diagramFor(m,z){
 m.set_new_coords();
 const {atoms,bonds,conformers}=JSON.parse(m.get_json()).molecules[0];
 return {diagram:{particles:[],atoms:atoms.map((atom,i)=>{
  const [x,y]=conformers[0].coords[i],element=atom.z===9?z:atom.z??6;
  return {id:i+1,element,symbol:symbols.get(element),x:x/1.5,y:y/1.5,charge:0,isotope:0};
 }),bonds:bonds.map(({atoms:[a,b],bo})=>({a:a+1,b:b+1,order:bo??1}))}};
}
export function parseAcylHalide(input,rd){
 if(typeof input!=='string')return null;
 const match=input.trim().toLowerCase().match(/^([a-z0-9,-]+)\s+(di)?([a-z]+ide)$/);
 if(!match)return null;
 const [,name,di,ending]=match;
 const z=[...halides].find(([,suffix])=>suffix===ending)?.[0];
 if(!z)return null;
 let target=selected.get(name);
 if(!target){
  const cycle=name.match(/^cyclo([a-z]+)anecarbonyl$/);
  const chain=name.match(/^([a-z]+)an(?:edi)?oyl$/);
  const n=cycle?roots.indexOf(cycle[1])+1:chain&&chainLength(chain[1]);
  if(!n)return null;
  target=templates(n).find(([label])=>label===name);
 }
 if(!target||target[1].split('F').length!==(di?3:2))return null;
 if(z>118)return inspect(rd,target[1],m=>diagramFor(m,z));
 const halogen=z>53?'['+symbols.get(z)+']':symbols.get(z);
 return inspect(rd,target[1].replaceAll('F',halogen),m=>({smiles:m.get_smiles()}));
}

function diagramReference(rd,{atoms,bonds}){
 if(!Array.isArray(atoms)||!Array.isArray(bonds))return null;
 const tags=atoms.filter(a=>halides.has(a.element)),z=tags[0]?.element;
 if(!z||tags.length>2||tags.some(a=>a.element!==z))return null;
 if(atoms.some(a=>a.id==null||a.charge||a.radical||a.rad||a.isotope||a.mass||a.isotopeName||
  a.stereo||a.element!==z&&![1,6,8].includes(a.element)))return null;
 const ids=new Map(atoms.map((a,i)=>[a.id,i]));
 if(ids.size!==atoms.length||bonds.some(b=>!ids.has(b.a)||!ids.has(b.b)||b.a===b.b||
  b.stereo||![1,2].includes(b.order)||b.style&&b.style!==['','single','double'][b.order]))return null;
 try{
  const s=smilesFor(rd,{atoms:atoms.map(a=>({symbol:a.element===z?'F':symbols.get(a.element),
   x:a.x||0,y:a.y||0})),bonds:bonds.map(b=>({a:ids.get(b.a),b:ids.get(b.b),order:b.order}))});
  return {s,z};
 }catch{return null;}
}
export function acylHalideName({smiles,diagram},rd){
 let s=smiles,z;
 if(!s){
  const ref=diagram&&diagramReference(rd,diagram);
  if(!ref)return '';
  ({s,z}=ref);
 }else if(!/F|Cl|Br|I|\[(?:At|Ts)\]/.test(s)||/[.*:@>]/.test(s))return '';
 return inspect(rd,s,m=>{
  const {atoms}=JSON.parse(m.get_json()).molecules[0];
  if(atoms.some(a=>a.chg||a.nRad||a.isotope||a.stereo&&a.stereo!=='unspecified'))return '';
  const tags=atoms.filter(a=>halides.has(a.z));
  if(!tags.length||tags.length>2||tags.some(a=>a.z!==tags[0].z))return '';
  const symbol=tags[0].z,element=z||symbol;
  if(atoms.some(a=>a.z&&a.z!==symbol&&![6,8].includes(a.z)))return '';
  // Canonicalization checks valence including implicit and explicit H.
  const proxy=m.get_smiles().replace(/\[(?:At|Ts)\]|Cl|Br|I/g,'F');
  const key=inspect(rd,proxy,m=>m.get_smiles());
  if(!key)return '';
  const n=atoms.filter(a=>(a.z??6)===6).length;
  for(const [name,reference] of templates(n)){
   if(inspect(rd,reference,m=>m.get_smiles())===key)
    return name+' '+(tags.length===2?'di':'')+halides.get(element);
  }
  return '';
 })||'';
}
