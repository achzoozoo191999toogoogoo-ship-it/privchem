// Shared by all input modes and the saved-record repair path.
import {normalizeNames,iupacSpelling} from './name-spelling.js';
let worker,sequence=0;
const pending=new Map();
function stop(error){
  worker?.terminate();worker=null;
  for(const job of pending.values()){clearTimeout(job.timer);job.reject(error);}
  pending.clear();
}
function request(data){
  if(!worker){
    worker=new Worker(new URL('./naming-worker.js?v=names6',import.meta.url));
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
export const parseName=input=>request({input:iupacSpelling(input)});
export async function calculateName({smiles,diagram,structureSmiles}){
  const hit=await request({smiles:smiles||structureSmiles,diagram});
  if(hit)normalizeNames(hit);
  return hit;
}
export const noName='This structure is outside the local naming rules. Its drawing and identifiers are still available.';
