// Keep the RDKit comparisons off the drawing thread. A worker belongs to
// one check and is terminated when the structure changes or the check ends.
importScripts('./vendor/rdkit/RDKit_minimal.js');
const tools=Promise.all([
 initRDKitModule({locateFile:file=>new URL('./vendor/rdkit/'+file,location.href).href}),
 import('./structure-identity.js?v=names10'),import('./archive-match.js'),import('./catalog.js?v=names10'),
 import('./local-namer.js?v=names10'),import('./molecule.js?v=names10')
]);

let receive;
const candidates=new Promise(resolve=>{receive=resolve;});
async function check({record,excludeFid}){
 const [rd,{identity,smilesIdentity},{archiveMatch},{archivedRecords},{pubchemMatch},{properties}]=await tools;
 const key=identity(rd,record);
 if(!key)throw Error('This structure could not be compared. Check the atoms and bonds.');
 const chemical=key.startsWith('s:');
 const smiles=chemical?key.slice(2):null;
 let formula=record.formula;
 if(chemical){
  const mol=rd.get_mol(smiles);
  try{formula=properties(mol).formula;}finally{mol.delete();}
 }
 self.postMessage({query:true,formula,chemical:chemical||key.startsWith('l:')});
 const find=rows=>{
  if(!Array.isArray(rows))throw Error('Catalog unavailable');
  return rows.find(r=>Number(r.fid)!==excludeFid&&identity(rd,r)===key);
 };
 const [pub,community,game,generated]=await Promise.allSettled([
  chemical?pubchemMatch(rd,smiles):{unsupported:true},
  candidates.then(find),
  archivedRecords().then(find),
  chemical?archiveMatch(formula,s=>smilesIdentity(rd,s)===key):null
 ]);
 const fid=community.value?.fid||game.value?.fid||generated.value?.fid;
 return {fid:fid?Number(fid):undefined,cid:pub.value?.cid,unsupported:!!pub.value?.unsupported,
  privError:!fid&&[game,generated,community].some(r=>r.status==='rejected'),
  pubError:pub.status==='rejected'};
}

self.onmessage=async({data})=>{
 if('rows' in data){receive(data.rows);return;}
 try{self.postMessage(await check(data));}
 catch{self.postMessage({error:'Could not compare this structure. Check the drawing or retry.'});}
};
