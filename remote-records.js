import {supabaseUrl,publishableKey} from './supabase-config.js';
import {isGenerated,missingFids,publicOffset,internalCutoff} from './fid-ranges.js?v=edition3';
import {upgradeSmiles} from './data/elements.js';
import {normalizeNames} from './name-spelling.js';
import {recordMatcher} from './record-match.js?v=names21';

// Public reads go through the redacted view. The authenticated table has
// owner-only RLS. Never select or accept creator IDs, draft IDs or credentials.
const columns='fid,title,formula,smiles,systematic_name,component_name,diagram,created_at,updated_at,revision';
const integer=n=>Number.isSafeInteger(n)&&n>0;
const text=s=>typeof s==='string'?s.trim():'';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const epoch=s=>Math.floor(Date.parse(s)/1000)||undefined;

// Keep Supabase's transactional counter independent of the static catalog.
// The UI, search, exports and duplicate checker only ever see website FIDs.
function websiteFid(id){
  const fid=id+publicOffset(id);
  if(!integer(fid))throw Error('The catalog returned an invalid FID.');
  return fid;
}
function submissionId(fid){
  if(!integer(fid))return null;
  return isGenerated(fid)||missingFids.includes(fid)?null:internalCutoff(fid);
}
// Every cutoff inside the static block yields the same older submissions.
const beforeId=internalCutoff;

function problem(status){
  if(status===401)return 'Sign in again to access this record.';
  if(status===403)return 'This account cannot publish or edit that record.';
  if(status===409)return 'A record already exists for this submission.';
  if(status===413)return 'The server could not accept a record this large.';
  if(status===414)return 'This search is too long for the server. Try a shorter fragment.';
  if(status===429)return 'Too many requests. Wait a moment and try again.';
  if(status>=500)return 'The public catalog is temporarily unavailable. Please retry.';
  return 'The catalog could not process this request. Check the structure and try again.';
}

async function request(params,{own=false,method='GET',body,signal}={}){
  signal?.throwIfAborted();
  // Public exports run in a worker and must not load a browser session.
  const user=typeof window==='undefined'?null:await (await import('./account.js')).session();
  signal?.throwIfAborted();
  if(own&&(!user?.access_token||!user.user?.id))throw Error('Sign in to access your published compounds.');
  const count=method==='HEAD';
  const table=own?'privchem_submissions':'privchem_catalog';
  const url=new URL('/rest/v1/'+table,supabaseUrl);
  url.search=new URLSearchParams({select:count?'fid':own?columns:columns+',can_edit',...params});
  const headers={apikey:publishableKey,Accept:'application/json'};
  if(user?.access_token)headers.Authorization='Bearer '+user.access_token;
  if(count)headers.Prefer='count=exact';
  if(body){
    headers['Content-Type']='application/json';
    headers.Prefer='return=representation';
  }
  const timeout=AbortSignal.timeout(20000);
  let response;
  try{
    response=await fetch(url,{method,headers,cache:'no-store',redirect:'error',credentials:'omit',
      referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,timeout]):timeout,
      body:body?JSON.stringify(body):undefined});
  }catch{
    signal?.throwIfAborted();
    throw Error(timeout.aborted?'The catalog took too long to respond. Please retry.':'Could not reach the public catalog. Check your connection and retry.');
  }
  if(!response.ok)throw Object.assign(Error(problem(response.status)),{status:response.status});
  if(count){
    const total=response.headers.get('content-range')?.match(/\/(\d+)$/);
    if(!total)throw Error('The public record count is unavailable.');
    return Number(total[1]);
  }
  const rows=await response.json().catch(()=>null);
  signal?.throwIfAborted();
  if(!Array.isArray(rows))throw Error('The catalog returned an unreadable response.');
  for(const row of rows)row.fid=websiteFid(Number(row.fid));
  return rows;
}

let tools;
function drawingTools(){
  return tools??=Promise.all([import('./drawing-record.js'),import('./data/elements.js'),
    import('./data/particles.js'),import('./data/photons.js')]).then(([drawing,e,p,light])=>({
    ...drawing,...light,isotopes:e.isotopes,upgradeIsotope:e.upgradeIsotope,elements:new Map(e.elements.map(v=>[v.number,v])),
    particles:new Map(p.default.map(v=>[v.id,v]))
  }));
}
function check(condition){
  if(!condition)throw Error('This drawing contains unsupported or invalid items. Check its atoms, bonds and particles before publishing.');
}

// Reconstruct labels from the drawing library. No arbitrary nested JSON,
// user metadata or stale private particle names are copied into public rows.
async function cleanDrawing(d){
  const t=await drawingTools();
  check(Array.isArray(d?.atoms)&&Array.isArray(d.bonds)&&Array.isArray(d.particles));
  const ids=new Set(),edges=new Set();
  function point(v){
    check(integer(v?.id)&&!ids.has(v.id)&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&
      Number.isFinite(v.x*52)&&Number.isFinite(v.y*52));
    ids.add(v.id);
    return {id:v.id,x:v.x,y:v.y};
  }
  const atoms=d.atoms.map(t.upgradeIsotope).map(a=>{
    const pos=point(a),element=t.elements.get(a.element),charge=a.charge??0,isotope=a.isotope??0;
    check(element&&Number.isSafeInteger(charge)&&Number.isSafeInteger(isotope)&&isotope>=0);
    const iso=t.isotopes.find(i=>i.number===a.element&&i.mass===isotope);
    check(!a.isotopeName||a.isotopeName===iso?.name);
    return {...pos,element:a.element,symbol:element.symbol,charge,isotope,
      ...(a.autoCharge===true&&a.element===7&&charge===1?{autoCharge:true}:{}),
      ...(iso?{isotopeName:iso.name}:{}),...(a.radical===1||a.radical===true?{radical:1}:{})};
  });
  const bonds=d.bonds.map(b=>{
    check(b&&ids.has(b.a)&&ids.has(b.b)&&b.a!==b.b&&[1,2,3].includes(b.order));
    const key=Math.min(b.a,b.b)+':'+Math.max(b.a,b.b);
    check(!edges.has(key)&&(!b.style||b.style==='dative'&&b.order===1||b.style===['','single','double','triple'][b.order]));
    edges.add(key);
    return {a:b.a,b:b.b,order:b.order,...(b.style==='dative'?{style:b.style}:{})};
  });
  const particles=d.particles.map(p=>{
    const pos=point(p),item=t.particles.get(p.kind);
    check(item);
    const wave=p.wavelength??item.wavelength;
    if(wave&&!item.fixed){
      check((item.id==='photon'||item.wavelength)&&typeof wave.unit==='string'&&Object.hasOwn(t.units,wave.unit)&&
        Number.isFinite(wave.value)&&wave.value>0);
      return {...pos,...t.photonAt(wave.value,wave.unit)};
    }
    return {...pos,kind:item.id,symbol:item.symbol,name:item.name,category:item.category,
      chargeThirds:item.chargeThirds,...(item.fixed?{wavelength:item.wavelength}:{})};
  });
  check(atoms.length||particles.length);
  const diagram={atoms,bonds,particles};
  const {record}=t.drawingRecord(t.restoreSketch(diagram));
  return {...record,diagram};
}

function drawingFormula(drawing,original,formula){
  const migrated=drawing?.diagram?.atoms.some((a,i)=>{
    const old=original.atoms[i];
    return a.element!==old.element||a.isotope!==(old.isotope??0)||a.element>118&&a.symbol!==old.symbol;
  });
  return migrated?drawing.formula:text(formula)||drawing?.formula;
}

async function mapRow(row,own=false){
  const fid=Number(row?.fid),revision=Number(row?.revision);
  if(!integer(fid)||!integer(revision))throw Error('The catalog returned an invalid record.');
  let drawing={};
  // One malformed submission must not break the rest of a public result page.
  if(row.diagram!=null){
    try{drawing=await cleanDrawing(row.diagram);}
    catch{drawing={diagramInvalid:true};}
  }
  const record={...drawing,fid,revision,published:true,canEdit:own||row.can_edit===true,
    name:text(row.title),formula:drawingFormula(drawing,row.diagram,row.formula)||'',smiles:upgradeSmiles(text(row.smiles)),
    source:'Community submission',createdAt:epoch(row.created_at),updatedAt:epoch(row.updated_at)};
  if(text(row.systematic_name))Object.assign(record,{systematicName:text(row.systematic_name),systematicNameSource:record.source});
  if(text(row.component_name))Object.assign(record,{componentName:text(row.component_name),componentNameSource:record.source});
  normalizeNames(record);
  return record;
}

async function payload(record){
  const title=text(record.name);
  if(!title)throw Error('Enter a title for the published compound.');
  const drawing=record.diagram==null?null:await cleanDrawing(record.diagram);
  if(!drawing&&!text(record.smiles))throw Error('A structure is required to publish.');
  return {title,formula:drawingFormula(drawing,record.diagram,record.formula)||null,smiles:upgradeSmiles(text(record.smiles))||null,
    systematic_name:text(record.systematicName)||null,component_name:text(record.componentName)||null,
    diagram:drawing?.diagram??null};
}

export async function getPublic(fid,{signal}={}){
  const id=submissionId(Number(fid));
  if(id===null)return null;
  const [row]=await request({fid:'eq.'+id,limit:1},{signal});
  return row?mapRow(row):null;
}

// Compare candidate structures locally. Public drawings with no SMILES
// can represent particles and fictional atoms in arbitrary drawing order.
export async function* publicCandidates(formula,chemical,signal){
  const filter=chemical&&formula?{formula:'eq.'+formula}:{smiles:'is.null'};
  let before;
  while(true){
    const params={...filter,select:'fid,smiles,diagram',order:'fid.desc',limit:100};
    if(before)params.fid='lt.'+beforeId(before);
    const rows=await request(params,{signal});
    if(!rows.length)return;
    const last=Number(rows.at(-1).fid);
    if(!integer(last)||before&&last>=before)throw Error('Incomplete public catalog response.');
    yield rows;
    if(rows.length<100)return;
    before=last;
  }
}

// Drawing labels and updated spellings are reconstructed in mapRow, so a
// text filter on the stored columns alone would discard real matches.
// Page by the last scanned key. Apply the requested offset to hits only.
async function matchingPublic(value,{before,offset,limit,signal,own,textOnly}){
  const match=recordMatcher(value);
  const params={order:'fid.desc',limit:Math.max(32,Math.min(100,limit+1))};
  // Preserve the public-ID shortcut in number lookups without excluding
  // formulas, locants and diagram terms. Free text never goes in a URL.
  if(!textOnly&&/^\d{1,16}$/.test(value)){
    const id=submissionId(Number(value));
    const terms=['title','systematic_name','component_name','formula','smiles'].map(c=>c+'.match.'+value);
    terms.push('diagram.not.is.null');
    if(id!==null)terms.push('fid.eq.'+id);
    params.or='('+terms.join(',')+')';
  }
  const records=[];
  for(;;){
    if(before!=null)params.fid='lt.'+beforeId(Number(before));
    const rows=await request(params,{signal,own});
    for(const row of rows){
      if(before!=null&&row.fid>=before)throw Error('Incomplete public catalog response.');
      before=row.fid;
      const record=await mapRow(row,own);
      signal?.throwIfAborted();
      if(!match(record)&&!match({name:row.title,systematicName:row.systematic_name,
          componentName:row.component_name,formula:row.formula,smiles:row.smiles}))continue;
      if(offset){offset--;continue;}
      if(records.length===limit)return {records,more:true};
      records.push(record);
    }
    if(rows.length<params.limit)return {records,more:false};
  }
}

export async function listPublic({before,offset=0,limit=16,query,signal,own=false,textOnly=false}={}){
  if(!integer(limit)||!Number.isSafeInteger(offset)||offset<0||before!=null&&!integer(Number(before)))throw Error('Invalid catalog page.');
  const params={order:'fid.desc',limit:limit+1};
  if(offset)params.offset=offset;
  const value=text(query);
  const number=value.match(/^fid[\s:#-]*(\d+|\d{1,3}(?:,\d{3})+)$/i);
  if(value&&!number)return matchingPublic(value,{before,offset,limit,signal,own,textOnly});
  if(number){
    const id=submissionId(Number(number[1].replaceAll(',','')));
    if(id===null)return {records:[],more:false};
    params.fid='eq.'+id;
  }
  if(before!=null){
    const upper=beforeId(Number(before));
    if(params.fid&&Number(params.fid.slice(3))>=upper)return {records:[],more:false};
    params.fid??='lt.'+upper;
  }
  const rows=await request(params,{signal,own});
  const records=await Promise.all(rows.slice(0,limit).map(r=>mapRow(r,own)));
  signal?.throwIfAborted();
  return {records,more:rows.length>limit};
}

export function countPublic({signal}={}){
  return request({limit:1},{method:'HEAD',signal});
}

export async function bySubmissionKey(submissionKey){
  if(typeof submissionKey!=='string'||!uuid.test(submissionKey))throw Error('Invalid submission key.');
  const [row]=await request({submission_key:'eq.'+submissionKey,limit:1},{own:true});
  return row?mapRow(row,true):null;
}

export async function publishRecord(record,submissionKey=crypto.randomUUID()){
  if(typeof submissionKey!=='string'||!uuid.test(submissionKey))throw Error('Invalid submission key.');
  const body={...await payload(record),submission_key:submissionKey};
  try{
    const [row]=await request({},{method:'POST',own:true,body});
    if(!row)throw Error('The server did not confirm publication. Retry this submission.');
    return mapRow(row,true);
  }catch(error){
    if(error.status!==409)throw error;
    // A retry can arrive after the first transaction committed. Resolve the
    // original ID through owner-only RLS without overwriting subsequent edits.
    const existing=await bySubmissionKey(submissionKey);
    if(existing)return existing;
    throw error;
  }
}

export async function editPublic(record,initial){
  const id=submissionId(initial?.fid);
  if(!initial?.published||initial.canEdit!==true||initial.diagramInvalid||id===null||!integer(initial.revision))
    throw Error('Only the original publisher can edit this record.');
  const body=await payload(record);
  const [row]=await request({fid:'eq.'+id,revision:'eq.'+initial.revision},{method:'PATCH',own:true,body});
  if(!row)throw Error('The record changed or is no longer editable. Reopen it before editing.');
  return mapRow(row,true);
}
