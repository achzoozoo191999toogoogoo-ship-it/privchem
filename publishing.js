import {get as archived,LAST} from './catalog.js';
import {getPublic,publishRecord,editPublic} from './remote-records.js';
import {checkDraft,linkDraft} from './local-records.js';
import {requireLogin} from './account.js';
import {read,write} from './common.js';

// The original catalog also accepts its old trillion-offset identifiers.
export const communityFid=id=>Number.isSafeInteger(+id)&&+id>LAST&&+id<1_000_000_000_000;
export const get=(id,options)=>(communityFid(id)?getPublic:archived)(id,options);

export async function publish(draft,{initial,signal}={}){
  const user=await requireLogin();
  if(!user)throw Error(initial?'Sign in to update this FID.':'Draft saved in this browser. Sign in to publish it from Saved.');
  signal?.throwIfAborted();
  if(initial)return editPublic(draft,initial);
  const current=checkDraft(draft);
  const result=await publishRecord(current,current.submissionKey);
  // Publication has already succeeded. Local storage failures must never
  // cause a second insert or keep the publisher from seeing the new FID.
  try{
    const saved=new Set(read('saved',[]));
    saved.add(result.fid);
    write('saved',[...saved]);
    linkDraft(current,result.fid);
  }catch{}
  return result;
}
