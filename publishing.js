import {get as archived,LAST,isExpansionFid} from './catalog.js';
import {oldToCurrent} from './fid-ranges.js?v=edition3';
import {getPublic,publishRecord,editPublic,bySubmissionKey} from './remote-records.js';
import {checkDuplicates,checkMessage} from './duplicate-check.js';
import {checkDraft,linkDraft} from './local-records.js';
import {requireLogin} from './account.js';
import {read,write} from './common.js';

// The original catalog also accepts its old trillion-offset identifiers.
export const communityFid=id=>Number.isSafeInteger(+id)&&+id>LAST&&+id<1_000_000_000_000&&!isExpansionFid(+id);
export async function get(id,options){
 if(!communityFid(id))return archived(id,options);
 const record=await getPublic(id,options);
 if(record||oldToCurrent(+id)===+id)return record;
 return archived(oldToCurrent(+id),options);
}

export async function publish(draft,{initial,signal}={}){
  const user=await requireLogin();
  if(!user)throw Error(initial?'Sign in to update this FID.':'Draft saved in this browser. Sign in to publish it from Saved.');
  signal?.throwIfAborted();
  const current=initial?draft:checkDraft(draft);
  const match=await checkDuplicates(current,{initial,signal});
  signal?.throwIfAborted();
  // A previous POST may have committed before its response was interrupted.
  // Only the owner's matching submission key may recover that publication.
  const previous=!initial&&match.fid?await bySubmissionKey(current.submissionKey):null;
  if(!previous&&(match.fid||match.cid||match.privError||match.pubError))
    throw Object.assign(Error(checkMessage(match)),{match});
  signal?.throwIfAborted();
  if(initial)return editPublic(current,initial);
  const result=previous||await publishRecord(checkDraft(current),current.submissionKey);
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
