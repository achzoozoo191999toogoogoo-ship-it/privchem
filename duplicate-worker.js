// Keep the RDKit comparisons off the drawing thread. A worker belongs to
// one check and is terminated when the structure changes or the check ends.
importScripts('./vendor/rdkit/RDKit_minimal.js');
const tools=Promise.all([
 initRDKitModule({locateFile:file=>new URL('./vendor/rdkit/'+file,location.href).href}),
 import('./structure-identity.js?v=names18'),import('./archive-match.js'),import('./catalog.js?v=contains1'),
 import('./local-namer.js?v=names17'),import('./molecule.js?v=hydrogen1'),import('./expansion.js?v=contains1'),
 import('./diverse.js?v=contains1'),import('./novel.js?v=contains1')
]);

// A parent without its optional branches must occur in the molecule.
// If a query cannot be built, fall through to the full identity comparison.
function hasParent(rd,mol,template){
 let query;
 try{
  if(!template)return true;
  query=rd.get_mol(template.replaceAll('{}',''));
  return !query?.is_valid()||mol.get_substruct_match(query)!=='{}';
 }catch{return true;}
 finally{query?.delete();}
}

async function expansionMatch(rd,{expansionCandidates,parents},identity,key,formula,smiles,particleCount,excludeFid){
 const mol=rd.get_mol(smiles),possible=new Map();
 try{
  for(const row of expansionCandidates(formula)){
   if(row.fid===excludeFid||(row.particleCount||0)!==particleCount)continue;
   const id=row.parentIndex;
   if(!possible.has(id))possible.set(id,hasParent(rd,mol,parents[id]?.template));
   if(possible.get(id)&&identity(rd,row)===key)return row;
  }
  return null;
 }finally{mol?.delete();}
}

let receive;
const candidates=new Promise(resolve=>{receive=resolve;});
async function check({record,excludeFid}){
 const [rd,{identity,smilesIdentity},{archiveMatch},{archivedRecords},{pubchemMatch},{properties},expansion,diverse,novel]=await tools;
 const key=identity(rd,record);
 if(!key)throw Error('This structure could not be compared. Check the atoms and bonds.');
 const chemical=key.startsWith('s:');
 // Expansion rows can have one additional free particle. Use only the
 // chemical part for the formula, then require the complete particle key.
 const [core,particles]=key.startsWith('p:')?JSON.parse(key.slice(2)):[key,[]];
 const smiles=core?.startsWith('s:')&&particles.length<=1?core.slice(2):null;
 let formula=record.formula;
 if(smiles){
  const mol=rd.get_mol(smiles);
  try{formula=properties(mol).formula;}finally{mol.delete();}
 }
 self.postMessage({query:true,formula,chemical:chemical||key.startsWith('l:')});
 const find=rows=>{
  if(!Array.isArray(rows))throw Error('Catalog unavailable');
  return rows.find(r=>Number(r.fid)!==excludeFid&&identity(rd,r)===key);
 };
 const [pub,community,game,generated,expanded,second,third]=await Promise.allSettled([
  chemical?pubchemMatch(rd,smiles):{unsupported:true},
  candidates.then(find),
  archivedRecords().then(find),
  chemical?archiveMatch(formula,s=>smilesIdentity(rd,s)===key):null,
  smiles?expansionMatch(rd,expansion,identity,key,formula,smiles,particles.length,excludeFid):null,
  chemical?expansionMatch(rd,diverse,identity,key,formula,smiles,0,excludeFid):null,
  chemical?expansionMatch(rd,novel,identity,key,formula,smiles,0,excludeFid):null
 ]);
 const fid=community.value?.fid||game.value?.fid||generated.value?.fid||expanded.value?.fid||second.value?.fid||third.value?.fid;
 return {fid:fid?Number(fid):undefined,cid:pub.value?.cid,unsupported:!!pub.value?.unsupported,
  privError:!fid&&[game,generated,expanded,second,third,community].some(r=>r.status==='rejected'),
  pubError:pub.status==='rejected'};
}

self.onmessage=async({data})=>{
 if('rows' in data){receive(data.rows);return;}
 try{self.postMessage(await check(data));}
 catch{self.postMessage({error:'Could not compare this structure. Check the drawing or retry.'});}
};
