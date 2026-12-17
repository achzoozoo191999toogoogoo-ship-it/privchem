import {publicCandidates} from './remote-records.js';

export async function checkDuplicates(record,{initial,signal}={}){
 signal?.throwIfAborted();
 const worker=new Worker(new URL('./duplicate-worker.js?v=contains1',import.meta.url));
 const lifetime=new AbortController();
 const stop=AbortSignal.any([lifetime.signal,AbortSignal.timeout(30000),...(signal?[signal]:[])]);
 try{
  return await new Promise((resolve,reject)=>{
   stop.addEventListener('abort',()=>reject(signal?.aborted?signal.reason:Error('The duplicate check timed out. Please retry.')),{once:true});
   worker.onerror=()=>reject(Error('Could not load the duplicate checker. Please retry.'));
   worker.onmessage=async({data})=>{
    if(data.error)return reject(Error(data.error));
    if(!data.query)return resolve(data);
    const rows=[];
    try{
     for await(const batch of publicCandidates(data.formula,data.chemical,stop))rows.push(...batch);
     if(!stop.aborted)worker.postMessage({rows});
    }catch{
     // Preserve a known archive or PubChem hit even if the public API failed.
     if(!stop.aborted)worker.postMessage({rows:null});
    }
   };
   const {smiles,structureSmiles,formula,diagram,diagramInvalid,particleCount,particleNames}=record;
   worker.postMessage({record:{smiles,structureSmiles,formula,diagram,diagramInvalid,particleCount,particleNames},
    excludeFid:initial?.published&&initial.canEdit?initial.fid:null});
  });
 }finally{lifetime.abort();worker.terminate();}
}

export function checkMessage({fid,cid,privError,pubError,unsupported}){
 const lines=[];
 if(fid)lines.push('Already in PrivChem as FID '+fid+'.');
 if(cid)lines.push('Already in PubChem as CID '+cid+'.');
 if(privError||pubError)lines.push('Could not verify '+[privError&&'PrivChem',pubError&&'PubChem'].filter(Boolean).join(' and ')+'. Please retry.');
 if(!lines.length)lines.push(unsupported?'No matching structure found in PrivChem.':'No exact structure match found in PrivChem or PubChem.');
 if(unsupported)lines.push('PubChem comparison is unavailable for this structure.');
 return lines.join(' ');
}
