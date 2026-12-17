import library from './data/fragments.js?v=components9';
import verified from './data/pubchem-names.js?v=names21';
const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[‐‑–−]/g,'-').trim();
const names=new Map(),exact=new Map();
for(const [smiles,cid,name] of verified)exact.set(smiles,{smiles,cid,name});
for(const entry of [...library,...exact.values()]){
 for(const name of [entry.name,entry.iupac,...entry.aliases||[]]){
  if(!name)continue;
  const key=normalize(name);
  names.set(key,names.has(key)&&names.get(key)!==entry.smiles?null:entry.smiles);
 }
}
export const readFragment=name=>names.get(normalize(name));
function canonical(rd,text){
 let m;
 try{m=rd.get_mol(text);return m?.is_valid()?m.get_smiles():null;}
 catch{return null;}
 finally{m?.delete();}
}
let index;
export function lookupFragment(rd,smiles){
 if(!index){
  index=new Map(exact);
  for(const entry of library){
   const key=canonical(rd,entry.smiles);
   if(key&&!index.has(key))index.set(key,entry);
  }
 }
 // PubChem serializes H2 as [HH]. Keep both hydrogen vertices in sketches.
 const entry=index.get(smiles==='[HH]'?'[H][H]':smiles)??index.get(canonical(rd,smiles));
 if(!entry)return null;
 const systematicName=entry.iupac||entry.name;
 if(entry.cid)return {systematicName,systematicNameSource:'PubChem',pubchemNameCid:entry.cid};
 return {systematicName,systematicNameSource:'PrivChem library · exact structure match'};
}
