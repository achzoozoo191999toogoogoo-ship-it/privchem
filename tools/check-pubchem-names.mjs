// Optional online audit. Only public CIDs from the bundled reference table
// leave this machine. The normal test suite and local calculator run offline.
import {setTimeout as pause} from 'node:timers/promises';
import init from '../vendor/rdkit/RDKit_minimal.js';
import library from '../data/fragments.js';
import verified from '../data/pubchem-names.js';
import {iupacSpelling} from '../name-spelling.js';

const rd=await init();
const entries=[...library.filter(e=>e.cid).map(e=>[e.smiles,e.cid,e.iupac||e.name]),...verified];
const byCID=new Map(entries.map(([smiles,cid,name])=>[cid,{smiles,name}]));
if(byCID.size!==entries.length)throw Error('Duplicate CID in reference table');
function identify(smiles){
 // RDKit represents molecular hydrogen differently when both H are explicit.
 const mol=rd.get_mol(smiles==='[HH]'?'[H][H]':smiles);
 try{
  if(!mol?.is_valid())throw Error('Could not parse '+smiles);
  return {smiles:mol.get_smiles(),key:rd.get_inchikey_for_inchi(mol.get_inchi())};
 }finally{mol?.delete();}
}
async function batch(ids){
 const url='https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/'+ids.join(',')+'/property/InChIKey,IUPACName,SMILES/JSON';
 for(let attempt=0;;attempt++){
  await pause(400*2**attempt);
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(25000)});
   if(!res.ok)throw Error('PUG REST HTTP '+res.status);
   return (await res.json()).PropertyTable.Properties;
  }catch(err){if(attempt>=3)throw err;}
 }
}
const ids=[...byCID.keys()];
const errors=[];
for(let i=0;i<ids.length;i+=80){
 const group=ids.slice(i,i+80);
 const rows=new Map((await batch(group)).map(r=>[r.CID,r]));
 for(const cid of group){
  const row=rows.get(cid),entry=byCID.get(cid);
  try{
   if(!row?.IUPACName||!row?.SMILES)throw Error('Name or SMILES missing');
   const local=identify(entry.smiles),remote=identify(row.SMILES);
   if(local.key!==row.InChIKey||remote.key!==local.key||local.smiles!==remote.smiles)throw Error('Structure mismatch');
   if(iupacSpelling(row.IUPACName)!==entry.name)throw Error(entry.name+' / '+row.IUPACName);
  }catch(err){errors.push([cid,err.message]);}
 }
}
for(const [cid,reason] of errors)console.error('CID',cid,reason);
console.log(ids.length+' PubChem CIDs compared, '+errors.length+' differences.');
if(errors.length)process.exitCode=1;
