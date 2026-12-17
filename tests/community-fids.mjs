import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {expansionFirst as first, firstEditionLast, diverseFirst, diverseLast, novelFirst, expansionLast as last} from '../fid-ranges.js?v=edition3';
import {getPublic,listPublic,countPublic,publicCandidates,editPublic,publishRecord,bySubmissionKey} from '../remote-records.js';

// No live service or credentials. Verify calls on both sides of the
// release boundary, including a second page of duplicate candidates.
assert.equal(first,10_317_806);
const retained=156_317_806;
assert.equal(firstEditionLast,retained-1);
assert.equal(diverseFirst,retained+1);
const second=280_317_807;
assert.equal(diverseLast,second-1);
assert.equal(novelFirst,second+1);
assert.equal(last,305_317_807);
const rows=Array.from({length:104},(_,i)=>({
  fid:first+101-i, revision:1, title:'Example '+i, formula:'CH4', smiles:'C'
}));
const calls=[];
let authLoads=0;
registerHooks({load(url,ctx,next){
  if(!url.endsWith('/account.js'))return next(url,ctx);
  authLoads++;
  return {format:'module',shortCircuit:true,source:
    'export const session=async()=>({access_token:"mock",user:{id:"tester"}})'};
}});
globalThis.fetch=async(url,options)=>{
  const params=url.searchParams;
  calls.push({params,options});
  if(options.method==='HEAD')return new Response(null,{headers:{'content-range':'0-0/'+rows.length}});
  if(options.method==='POST')return Response.json([rows[99]]);
  if(params.has('submission_key'))return Response.json([rows[99]]);
  const [op,id]=params.get('fid')?.split('.')||[];
  const filtered=rows.filter(r=>!op||(op==='eq'?r.fid===+id:r.fid<+id));
  const offset=Number(params.get('offset'));
  return Response.json(filtered.slice(offset,offset+(Number(params.get('limit'))||rows.length)));
};
const current=()=>calls.at(-1).params;
const ids=page=>page.records.map(r=>r.fid);
const older=await getPublic(first-1);
assert.equal(older.fid,first-1);
assert.equal(current().get('fid'),'eq.'+(first-1));
assert.equal(await getPublic(first),null);
assert.equal(await getPublic(firstEditionLast),null);
assert.equal(await getPublic(diverseFirst),null);
assert.equal(await getPublic(diverseLast),null);
assert.equal(await getPublic(novelFirst),null);
assert.equal(await getPublic(4),null);
assert.equal(await getPublic(last),null);
assert.deepEqual(ids(await listPublic({query:'FID '+first})),[]);
assert.deepEqual(ids(await listPublic({query:'FID: 156,317,807'})),[]);
assert.deepEqual(ids(await listPublic({query:'FID: 280,317,808'})),[]);
assert.deepEqual(ids(await listPublic({query:'FID: 4'})),[]);
assert.equal(calls.length,1);
assert.equal((await getPublic(retained)).fid,retained);
assert.equal(current().get('fid'),'eq.'+first);
assert.deepEqual(ids(await listPublic({query:'FID: 156,317,806'})),[retained]);
assert.equal((await getPublic(second)).fid,second);
assert.equal(current().get('fid'),'eq.'+(first+1));
assert.deepEqual(ids(await listPublic({query:'FID: 280,317,807'})),[second]);
const recent=await getPublic(String(last+1));
assert.equal(current().get('fid'),'eq.'+(first+2));
assert.equal(recent.fid,last+1);
assert.equal(recent.canEdit,false);
assert.equal(await countPublic(),104);
const crossing=await listPublic({before:last+4,offset:1,limit:3});
assert.equal(current().get('fid'),'lt.'+(first+5));
assert.deepEqual(ids(crossing),[last+2,last+1,second]);
assert.equal(crossing.more,true);
assert.deepEqual(ids(await listPublic({before:crossing.records.at(-1).fid})),[retained,first-1,first-2]);
for(const before of [first,first+123,firstEditionLast,retained,diverseFirst,diverseLast,second,novelFirst,last,last+1]){
  const page=await listPublic({before});
  assert.deepEqual(ids(page),[second,retained,first-1,first-2].filter(id=>id<before));
  assert.equal(page.more,false);
}
await assert.rejects(listPublic({offset:-1}),/Invalid catalog page/);
const query='FID: 305,317,808';
assert.deepEqual(ids(await listPublic({query,before:last+2})),[last+1]);
assert.deepEqual(ids(await listPublic({query,before:last+1})),[]);
await listPublic({query:String(last+1)});
assert.ok(current().get('or').includes('fid.eq.'+(first+2)));
await listPublic({query:String(second)});
assert.ok(current().get('or').includes('fid.eq.'+(first+1)));
await listPublic({query:String(retained)});
assert.ok(current().get('or').includes('fid.eq.'+first));
await listPublic({query:String(first)});
assert.ok(!current().get('or').includes('fid.eq.'));
const candidates=await Array.fromAsync(publicCandidates('CH4',true));
assert.equal(current().get('fid'),'lt.'+(first+2));
assert.deepEqual(candidates.map(batch=>batch.at(-1).fid),[last+1,first-2]);
assert.equal(candidates[1][0].fid,second);
assert.equal(candidates[1][1].fid,retained);
assert.equal(authLoads,0,'Exports must work without a browser session');
assert.ok(calls.every(c=>!c.options.headers.Authorization));

globalThis.window={};
const key='00000000-0000-4000-8000-000000000000';
const created=await publishRecord({name:'Example',smiles:'C'},key);
assert.equal(created.fid,last+1);
assert.equal(created.canEdit,true);
assert.equal((await bySubmissionKey(key)).fid,created.fid);
assert.equal((await editPublic(created,created)).fid,created.fid);
assert.equal(calls.at(-1).options.method,'PATCH');
assert.equal(current().get('fid'),'eq.'+(first+2));
assert.equal(current().get('revision'),'eq.1');
assert.equal((await editPublic(created,{...created,fid:second})).fid,second);
assert.equal(current().get('fid'),'eq.'+(first+1));
assert.equal((await editPublic(created,{...created,fid:retained})).fid,retained);
assert.equal(current().get('fid'),'eq.'+first);
await assert.rejects(editPublic(created,{...created,fid:first}),/original publisher/);
assert.equal(authLoads,1);
console.log('Verified community publication, editing, export, cursor and duplicate checks across three expansion ranges.');
