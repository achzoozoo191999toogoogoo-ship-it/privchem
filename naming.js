// Shared by all input modes and the saved-record repair path.
import {normalizeNames,iupacSpelling,modernName} from './name-spelling.js';
export const namingVersion='names22';
let worker,sequence=0;
const pending=new Map();
function stop(error){
  worker?.terminate();worker=null;
  for(const job of pending.values()){clearTimeout(job.timer);job.reject(error);}
  pending.clear();
}
function request(data){
  if(!worker){
    // Refresh parser assets with this module without invalidating existing compound names.
    const version=new URL(import.meta.url).search||'?v='+namingVersion;
    worker=new Worker(new URL('./naming-worker.js'+version,import.meta.url));
    worker.onerror=()=>stop(Error('Local naming engine could not start.'));
    worker.onmessage=({data:{id,result,error}})=>{
      const job=pending.get(id);
      if(!job)return;
      clearTimeout(job.timer);pending.delete(id);
      if(error)job.reject(Error(error));else job.resolve(result);
    };
  }
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    const timer=setTimeout(()=>stop(Error('Local naming timed out.')),30000);
    pending.set(id,{resolve,reject,timer});
    worker.postMessage({...data,id});
  });
}
export async function parseName(input){
  const original=iupacSpelling(input);
  const updated=modernName(original);
  // Retain the original locants when a numeric isotope descriptor could
  // admit another attachment site after rewriting.
  if(original!==updated&&/[²³\d]H/.test(original)){
    const parsed=await request({input:original});
    if(parsed)return parsed;
  }
  return request({input:updated});
}
export async function calculateName({smiles,diagram,structureSmiles}){
  const hit=await request({smiles:smiles||structureSmiles,diagram});
  if(hit){
    normalizeNames(hit,diagram);
    if(hit.systematicName||hit.componentName)hit.namingVersion=namingVersion;
  }
  return hit;
}
export function needsNameRefresh(record){
  if(record.diagramInvalid||record.namingVersion===namingVersion)return false;
  if(record.systematicName&&(record.pubchemNameCid||/^pubchem\b/i.test(record.systematicNameSource)))return false;
  return !!(record.local||record.published||record.catalogEntry)&&
    !!(record.smiles||record.structureSmiles||record.diagram?.atoms?.length||record.diagram?.particles?.length);
}
export function refreshedFields(record,next){
  if(!next?.namingVersion)return null;
  const old=record.systematicName||record.componentName;
  const fresh=next.systematicName||next.componentName;
  if(old&&!fresh)return null;
  // Do not downgrade a verified archive name to a PrivChem convention.
  if(record.catalogEntry&&record.systematicName&&!next.systematicName)return null;
  const fields={...next};
  if(old&&record.name===old&&!record.catalogEntry&&fresh)fields.name=fresh;
  return fields;
}
export const noName='No IUPAC name is available for this structure yet.';
