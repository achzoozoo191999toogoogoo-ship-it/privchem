import library from './data/fragments.js?v=components8';
const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[‐‑–−]/g,'-').trim();
const names=new Map();
for(const entry of library){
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
  index=new Map();
  for(const entry of library){
   const key=canonical(rd,entry.smiles);
   if(key&&!index.has(key))index.set(key,entry);
  }
 }
 const entry=index.get(smiles)??index.get(canonical(rd,smiles));
 if(!entry)return null;
 const systematicName=entry.iupac||entry.name;
 if(entry.cid)return {systematicName,systematicNameSource:'PubChem',pubchemNameCid:entry.cid};
 return {systematicName,systematicNameSource:'PrivChem library · exact structure match'};
}
