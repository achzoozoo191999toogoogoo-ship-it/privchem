// GitHub Pages serves the data as opaque gzip files. Split only the current
// window into rows, never materialize millions of decoded molecules at once.
import manifest from './data/manifest.js';
import archive from './data/archive.js?v=edition3';
import {novelRecord,searchNovel} from './novel.js?v=contains1';
import {novelFirst,novelCount,diverseLast} from './fid-ranges.js?v=edition3';
import {expandedRecord,searchExpansion} from './expansion.js?v=contains1';
import {diverseRecord,searchDiverse} from './diverse.js?v=contains1';
import {expansionCount,firstEditionCount,diverseCount,expansionFirst,expansionLast,diverseFirst,firstEditionLast,isGenerated} from './fid-ranges.js?v=edition3';
import {iupacSpelling,normalizeNames,modernName} from './name-spelling.js?v=names21';
import {recordMatcher,recordTerms} from './record-match.js?v=names21';

// The generated range is dense. Public archive records can have gaps below it
// and remapped IDs above it, so their positions come from the export index.
const GENERATED_FIRST = manifest.originalFirst;
const GENERATED_LAST = manifest.expansionFirst + manifest.expansionCount - 1;
const ARCHIVE_CHUNK = 128;
const positions = new Map(archive.ids.map((id,i) => [id,i]));
export const ARCHIVE_COUNT = archive.ids.length;
// A few old numbers now identify two records. Direct URLs always use the
// current ID. Search can also find the submission under its previous number.
export const previousFidMatch = fid => archive.remap[Number(fid)];
export const FIRST = Math.min(GENERATED_FIRST, archive.ids[0] ?? GENERATED_FIRST);
// LAST is the end of the original archive, before the first submissions.
export const LAST = Math.max(GENERATED_LAST, archive.ids.at(-1) ?? GENERATED_LAST);
const originalCount=manifest.originalCount + manifest.expansionCount + ARCHIVE_COUNT;
export const isExpansionFid=fid=>Number.isSafeInteger(fid)&&isGenerated(fid);
export const COUNT = originalCount + expansionCount;
const LEGACY = 1_000_000_000_000;
const files = manifest.files.map(([file, offset, count, min, max],slot) => {
  const compact = file.startsWith('ext');
  const start = (compact ? manifest.expansionFirst : GENERATED_FIRST) + offset;
  return {file, count, compact, start, end: start + count - 1, min, max, slot};
}).sort((a,b) => b.end - a.end);
const newest = {file:'newest', compact:true, count:128, start:GENERATED_LAST - 127, end:GENERATED_LAST};
const special = {file:'special', count:manifest.specialCount};
const archiveIndex = {file:'archive-search', count:ARCHIVE_COUNT};
const cache = new Map();
const symbol = /\[([A-Z][a-z]?)\+/;
const groups = manifest.groups.map(([smiles, name]) => ({
  branch: smiles ? '(' + smiles + ')' : '',
  key: name.replace(/[^a-z]/g, ''), name
}));
// These five unsubstituted parents match PubChem CIDs 95864, 72899, 594832,
// 20563682 and 585053. Add the parent locants at decode time only. The
// manifest, substitution positions and assigned FIDs remain immutable.
const parentLocants = new Map([
  ['benzothiophene-2-carboxylic acid','1-'],
  ['indole-2-carboxylic acid','1H-'],
  ['indole-2-carboxamide','1H-'],
  ['benzoxazole-2-carboxylic acid','1,3-'],
  ['benzothiazole-2-carboxylic acid','1,3-']
]);
const parents = manifest.parents.map(([smiles, positions, name]) => ({
  parts: smiles.split('{}'), positions, name, locants:parentLocants.get(name)
}));
const ids = new Uint8Array(128);
for (let i = 0; i < manifest.alphabet.length; i++) ids[manifest.alphabet.charCodeAt(i)] = i;

function check(signal) {
  if (signal?.aborted) throw signal.reason || new DOMException('Search interrupted', 'AbortError');
}

async function rowsFor(chunk, signal) {
  check(signal);
  const {file, count} = chunk;
  if (cache.has(file)) {
    const rows = cache.get(file);
    cache.delete(file);
    cache.set(file, rows);
    return rows;
  }
  const url=new URL('./data/' + file + '.bin',import.meta.url);
  if(file.startsWith('archive-'))url.search='?v=edition3';
  const response = await fetch(url,{signal});
  if (!response.ok) throw new Error('Catalog file ' + file + ' returned HTTP ' + response.status);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const rows = (await new Response(stream).text()).split('\n');
  if (rows.pop() !== '' || rows.length !== count) throw new Error('Incomplete catalog file ' + file);
  check(signal);
  cache.set(file, rows);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return rows;
}

function unpack(row, fid, compact) {
  if (!compact) {
    const [legacy,formula,smiles,name] = row.split('|');
    return {fid, formula, smiles, name:modernName(iupacSpelling(name)), family:'Organic compound',
      legacy:LEGACY + Number(legacy), snapshot:manifest.originalSnapshot, source:'OpenClatura'};
  }
  const snapshot = manifest.expansionSnapshot;
  if (row[0] === '!') {
    const [formula,smiles,name] = row.slice(1).split('|');
    return {fid, formula, smiles, name:modernName(iupacSpelling(name)), family:'Metal salt', metal:smiles.match(symbol)?.[1],
      snapshot, source:'OPSIN'};
  }
  const parent = parents[ids[row.charCodeAt(0)]];
  let smiles = parent.parts[0];
  const terms = [];
  let isotope;
  for (let j = 0; j < 4; j++) {
    const id = ids[row.charCodeAt(j + 1)];
    const group = groups[id];
    smiles += group.branch + parent.parts[j+1];
    if (id) terms.push([group.key, parent.positions[j] + '-' + group.name]);
    if (id === 42 || id === 43) isotope = id - 40;
  }
  terms.sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const prefix = terms.map(x => x[1]).join('-');
  const name = prefix + (parent.locants ? (prefix ? '-' : '') + parent.locants : '') + parent.name;
  const item = {fid, name, smiles, formula:row.slice(5), family:parent.name, isotope, snapshot, source:'PrivChem'};
  if (parent.locants) item.aliases=[prefix + parent.name];
  return item;
}

export function randomFid() {
  const i = Math.floor(Math.random() * COUNT);
  if(i>=COUNT-novelCount)return novelFirst+i-(COUNT-novelCount);
  if(i>=originalCount+firstEditionCount)return diverseFirst+i-originalCount-firstEditionCount;
  if(i>=originalCount)return expansionFirst + i - originalCount;
  return i < ARCHIVE_COUNT ? archive.ids[i] : GENERATED_FIRST + i - ARCHIVE_COUNT;
}

function archiveRecord(row, index) {
  const item = JSON.parse(row);
  if (item.fid !== archive.ids[index]) throw new Error('Mismatched PrivChem record at row ' + index);
  item.source = 'PrivChem';
  // Internal marker for entries with user titles. Exclude it from downloads.
  Object.defineProperty(item,'catalogEntry',{value:true});
  const old=item.name;
  normalizeNames(item);
  if(old!==item.name)item.aliases=[...new Set([...(item.aliases||[]),old])];
  return item;
}

export async function archivedRecords(signal){
  return (await rowsFor(archiveIndex,signal)).map(archiveRecord);
}

export async function get(fid, {signal} = {}) {
  check(signal);
  const key = Number(fid);
  if (!Number.isSafeInteger(key)) return null;
  if (isExpansionFid(key)) return key>=novelFirst?novelRecord(key):key>=diverseFirst?diverseRecord(key):expandedRecord(key);
  if (key >= LEGACY) {
    const alias = key - LEGACY;
    const chunk = files.find(c => c.min <= alias && alias <= c.max);
    if (!chunk) return null;
    const rows = await rowsFor(chunk, signal);
    const i = rows.findIndex(s => s.startsWith(alias + '|'));
    return i < 0 ? null : unpack(rows[i], chunk.end - i, false);
  }
  if (key < GENERATED_FIRST || key > GENERATED_LAST) {
    const index = positions.get(key);
    if (index == null) return null;
    const n = Math.floor(index / ARCHIVE_CHUNK);
    const chunk = {file:'archive-' + n, count:Math.min(ARCHIVE_CHUNK, ARCHIVE_COUNT - n * ARCHIVE_CHUNK)};
    return archiveRecord((await rowsFor(chunk, signal))[index % ARCHIVE_CHUNK], index);
  }
  const chunk = key >= newest.start ? newest : files.find(c => c.start <= key && key <= c.end);
  if (!chunk) return null;
  return unpack((await rowsFor(chunk, signal))[chunk.end - key], key, chunk.compact);
}

export async function page(before = null, limit = 24, {signal} = {}) {
  check(signal);
  let end = before == null ? expansionLast : Math.min(expansionLast, Number(before) - 1);
  if (!Number.isSafeInteger(end) || !Number.isSafeInteger(limit) || limit <= 0) return [];
  const records = [];
  while(end>=novelFirst&&records.length<limit)records.push(novelRecord(end--));
  end=Math.min(end,diverseLast);
  while(end>=diverseFirst&&records.length<limit)records.push(diverseRecord(end--));
  end=Math.min(end,firstEditionLast);
  while(end>=expansionFirst&&records.length<limit)records.push(expandedRecord(end--));
  if(records.length===limit)return records;
  end=Math.min(end,LAST);
  let index = ARCHIVE_COUNT - 1;
  async function addArchiveRecords(floor) {
    for (; index >= 0 && archive.ids[index] >= floor && records.length < limit; index--) {
      const fid = archive.ids[index];
      if (fid <= end) records.push(await get(fid, {signal}));
    }
  }
  if (end > GENERATED_LAST) {
    await addArchiveRecords(GENERATED_LAST + 1);
    if (records.length === limit) return records;
  }
  for (const file of files) {
    if (end < file.start) continue;
    end = Math.min(file.end, end);
    const chunk = end - (limit - records.length) + 1 >= newest.start ? newest : file;
    const rows = await rowsFor(chunk, signal);
    for (; end >= chunk.start && records.length < limit; end--) {
      records.push(unpack(rows[chunk.end - end], end, chunk.compact));
    }
    if (records.length === limit) return records;
  }
  await addArchiveRecords(FIRST);
  return records;
}

// This subset has an explicit index because rarer metals and isotopes would
// otherwise require downloading all source pages to find a few matches.
const metalNames = new Set(('silver aluminium aluminum barium bismuth calcium cadmium cerium cobalt '+
  'caesium cesium copper dysprosium iron gallium gadolinium indium potassium lanthanum lithium magnesium '+
  'manganese sodium neodymium nickel lead palladium platinum rubidium samarium tin strontium yttrium ytterbium zinc').split(' '));
const heavy = new Set('Ag Bi Cd Pb Pd Pt Sn'.split(' '));
function specialMatcher(q, raw) {
  if (['deuterium','deuterio','[2h]','²h'].includes(q)) return r => r.isotope === 2;
  if (['tritium','tritio','[3h]','³h'].includes(q)) return r => r.isotope === 3;
  if (/^isotopes?$/.test(q)) return r => !!r.isotope;
  if (/^metals?$|^metal salts?$/.test(q)) return r => !!r.metal;
  if (/^heavy metals?$/.test(q)) return r => heavy.has(r.metal);
  if (metalNames.has(q)) {
    return r => r.metal && r.name.toLowerCase().includes(q);
  }
  if (/^\[[A-Z][a-z]?\+\d?\]$/.test(raw)) return r => r.metal && r.smiles.includes(raw);
  return null;
}

// The on-disk gram index predates the inserted parent locants. A query
// overlapping a new locant must end inside the new parent. Use the same
// prefix plus the original parent as an additional, conservative index key.
// Negative offsets cover queries starting partway into a locant (e.g. H-indol).
const indexKey=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function indexKeys(terms){
  const keys=new Set(terms.map(indexKey));
  for(const key of [...keys]){
    for(const [parent,locants] of parentLocants){
      const old=indexKey(parent),added=indexKey(locants),next=added+old;
      for(let i=Math.max(1-added.length,key.length-next.length);i<key.length;i++){
        if(i<0?next.slice(-i).startsWith(key):next.startsWith(key.slice(i))){
          keys.add((i>0?key.slice(0,i):'')+old);
        }
      }
    }
  }
  return [...keys];
}

// A substring can occur only in files containing all its 3-, 4- and 6-grams.
// OR alternate spellings together. This only rules out files, never
// accepts a row. A missing or incompatible index falls back to full scans.
// See tools/archive-grams.mjs for the file format and source fields.
let grams;
async function selectFiles(terms,signal){
  const keys=indexKeys(terms);
  if(!keys.length||keys.some(s=>s.length<3))return null;
  const slots=files.length+1,words=Math.ceil(slots/32),width=1+words;
  if(!grams){
    try{
      const response=await fetch(new URL('./data/archive-grams.bin?v=contains1',import.meta.url),{signal});
      if(!response.ok)return null;
      const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
      const table=new Uint32Array(await new Response(stream).arrayBuffer());
      check(signal);
      if(table[0]!==0x50434732||table[1]!==slots||table.length<=2||(table.length-2)%width)return null;
      grams=table;
    }catch{check(signal);return null;}
  }
  const selected=new Uint32Array(words),mask=new Uint32Array(words);
  function intersect(gram){
    let lo=0,hi=(grams.length-2)/width;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(grams[2+mid*width]<gram)lo=mid+1;
      else hi=mid;
    }
    const at=2+lo*width;
    if(grams[at]!==gram)return false;
    let any=0;
    for(let i=0;i<words;i++)any|=(mask[i]&=grams[at+1+i]);
    return !!any;
  }
  next:for(const key of keys){
    mask.fill(0xffffffff);
    let value=0;
    for(let i=0;i<key.length;i++){
      const c=key.charCodeAt(i);
      value=(value%60466176)*36+(c>=97?c-87:c-48);
      if(i>=2&&!intersect(value%46656))continue next;
      if(i>=3&&!intersect(46656+value%1679616))continue next;
      if(i>=5&&!intersect(46656+1679616+value))continue next;
    }
    for(let i=0;i<words;i++)selected[i]|=mask[i];
  }
  return slot=>!!(selected[slot>>>5]&(1<<(slot&31)));
}

async function* searchOriginal(q,raw,signal,size,textOnly) {
  let scanned = 0, records = [];
  const particleQuery=!textOnly&&/^particles?$/.test(q);
  const filter = !textOnly&&specialMatcher(q,raw);
  const alias=q==='deuterium'?'deuterio':q==='tritium'?'tritio':null;
  const matches=recordMatcher(raw),aliasMatches=alias&&recordMatcher(alias);
  if (ARCHIVE_COUNT) {
    const rows = await rowsFor(archiveIndex, signal);
    const match = particleQuery ? r=>r.particleNames?.length :
      r=>matches(r)||aliasMatches?.(r)||filter&&filter(r);
    for (let i = rows.length - 1; i >= 0; i--) {
      check(signal);
      const item = archiveRecord(rows[i], i);
      scanned++;
      if (match(item)) records.push(item);
      if (records.length >= size && i > 0) {
        yield {records, scanned};
        records = [];
      }
    }
  }
  // Explicitly yield the small index first, even on a miss. This keeps
  // archive hits fast and starts the expansion before any bulk downloads.
  yield {records, scanned:particleQuery?originalCount:scanned};
  if(particleQuery)return;
  records=[];
  const {literal,variants,keys}=recordTerms(raw);
  if(alias)variants.push(alias);
  const selected=filter?null:await selectFiles([raw,literal,...variants,...keys],signal);
  const matchName=value=>{
    const name=value.toLowerCase();
    if(variants.some(s=>name.includes(s)))return true;
    if(!keys.length)return false;
    const compact=name.replace(/[^a-z0-9;]/g,'');
    return keys.some(k=>compact.includes(k));
  };
  const match=r=>r.smiles.includes(raw)||r.formula.toLowerCase().includes(literal)||
    matchName(r.name)||r.aliases?.some(matchName);
  // Indexed special rows are disjoint from the remaining searchable rows.
  // If the optional index is unavailable, the regular files include them.
  if(filter||selected?.(files.length)){
    const rows=await rowsFor(special,signal);
    for(const row of rows){
      check(signal);
      const sep=row.indexOf('|');
      const fid=manifest.expansionFirst+Number(row.slice(0,sep));
      const item=unpack(row.slice(sep+1),fid,true);
      if(filter?filter(item):match(item))records.push(item);
      if(filter)scanned=ARCHIVE_COUNT+GENERATED_LAST-fid+1;
      if(records.length>=size){
        yield {records,scanned};
        records=[];
      }
    }
    yield {records,scanned:filter?originalCount:scanned};
    if(filter)return;
    records=[];
  }
  for (const chunk of files) {
    if(selected&&!selected(chunk.slot)){scanned+=chunk.count;continue;}
    const rows = await rowsFor(chunk, signal);
    for (let i = 0; i < rows.length; i++) {
      if (!(i % 1024)) check(signal);
      scanned++;
      const row = rows[i];
      const item = unpack(row, chunk.end - i, chunk.compact);
      if(selected&&(item.metal||item.isotope))continue;
      if (match(item)) records.push(item);
      if (records.length >= size) {
        yield {records, scanned};
        records = [];
      }
    }
    yield {records, scanned};
    records = [];
  }
  yield {records,scanned:originalCount};
}

const expansionCollections=new Set(['expansion','heterocycles','alkanes','alkenes','alkynes','large molecules','mixtures','main group']);
export async function* search(query,{signal,batchSize,textOnly=false}={}) {
  const raw=String(query??'').trim(),q=iupacSpelling(modernName(raw).toLowerCase());
  const size=Math.max(1,Math.min(512,Math.floor(Number(batchSize)||24)));
  check(signal);
  const id=q.match(/^(?:fid[\s:#-]*)?(\d+|\d{1,3}(?:,\d{3})+)$/);
  const direct=new Set();
  if(id){
    const fid=Number(id[1].replaceAll(',','')),previous=previousFidMatch(fid);
    const keys=previous?[fid,previous]:[fid];
    const results=await Promise.all(keys.map(key=>get(key,{signal})));
    const records=results.filter(Boolean);
    if(!textOnly||q.startsWith('fid')){
      yield {records,scanned:COUNT};
      return;
    }
    for(const row of records)direct.add(row.fid);
    if(records.length)yield {records,scanned:0};
  }
  // Keep at most one pending batch per source. A selective match in the
  // expansion needn't wait for the full legacy archive, or vice versa.
  const lifetime=new AbortController();
  const stop=signal?AbortSignal.any([signal,lifetime.signal]):lifetime.signal;
  const original=searchOriginal(q,raw,stop,size,textOnly);
  const options={signal:stop,batchSize:size,textOnly};
  const expansion=searchExpansion(raw,options);
  const diverse=searchDiverse(raw,options);
  const novel=searchNovel(raw,options);
  const sources=[original,novel,diverse,expansion],counts=[originalCount,novelCount,diverseCount,firstEditionCount],progress=counts.map(()=>0);
  const pending=new Map();
  const advance=i=>pending.set(i,sources[i].next().then(step=>({i,step}),error=>({i,error})));
  try{
    if(!textOnly&&expansionCollections.has(q))progress[0]=originalCount;
    else advance(0);
    // Prioritize indexed archive titles, then rotate ready sources.
    // A stalled download must not prevent on-device results from loading.
    if(pending.size)await Promise.race([pending.get(0),new Promise(resolve=>setTimeout(resolve,120))]);
    for(let i=1;i<sources.length;i++)advance(i);
    while(pending.size){
      const {i,step,error}=await Promise.race(pending.values());
      pending.delete(i);
      check(stop);
      progress[i]=error||step.done?counts[i]:step.value.scanned;
      const scanned=progress.reduce((sum,n)=>sum+n,0);
      if(error){
        yield {records:[],scanned,warning:i===0?'Archived results are incomplete.':'Some generated results are unavailable.'};
        continue;
      }
      const rows=step.value?.records||[];
      const records=direct.size?rows.filter(r=>!direct.has(r.fid)):rows;
      if(!step.done||scanned===COUNT)yield {records,scanned};
      check(stop);
      if(progress[i]<counts[i])advance(i);
    }
  }finally{
    lifetime.abort();
    for(const source of sources)source.return?.();
  }
}
