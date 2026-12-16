// GitHub Pages serves the data as opaque gzip files. Split only the current
// window into rows, never materialize millions of decoded molecules at once.
import manifest from './data/manifest.js';
import roblox from './data/roblox.js';
import {iupacSpelling,normalizeNames,modernName} from './name-spelling.js?v=names8';

// The generated range is dense. Public game records can have gaps below it
// and remapped IDs above it, so their positions come from the export index.
const GENERATED_FIRST = manifest.originalFirst;
const ORIGINAL_LAST = GENERATED_FIRST + manifest.originalCount - 1;
const GENERATED_LAST = manifest.expansionFirst + manifest.expansionCount - 1;
const ROBLOX_CHUNK = 128;
const positions = new Map(roblox.ids.map((id,i) => [id,i]));
export const ROBLOX_COUNT = roblox.ids.length;
// A few old numbers now identify two records. Direct URLs always use the
// current ID. Search can also find the submission under its previous number.
export const previousFidMatch = fid => roblox.remap[Number(fid)];
export const FIRST = Math.min(GENERATED_FIRST, roblox.ids[0] ?? GENERATED_FIRST);
export const LAST = Math.max(GENERATED_LAST, roblox.ids.at(-1) ?? GENERATED_LAST);
export const COUNT = manifest.originalCount + manifest.expansionCount + ROBLOX_COUNT;
const LEGACY = 1_000_000_000_000;
const files = manifest.files.map(([file, offset, count, min, max]) => {
  const compact = file.startsWith('ext');
  const start = (compact ? manifest.expansionFirst : GENERATED_FIRST) + offset;
  return {file, count, compact, start, end: start + count - 1, min, max};
}).sort((a,b) => b.end - a.end);
const newest = {file:'newest', compact:true, count:128, start:GENERATED_LAST - 127, end:GENERATED_LAST};
const special = {file:'special', count:manifest.specialCount};
const gameIndex = {file:'roblox-search', count:ROBLOX_COUNT};
const cache = new Map();
const symbol = /\[([A-Z][a-z]?)\+/;
const groups = manifest.groups.map(([smiles, name]) => ({
  branch: smiles ? '(' + smiles + ')' : '',
  key: name.replace(/[^a-z]/g, ''), name
}));
const parents = manifest.parents.map(([smiles, positions, name]) => ({
  parts: smiles.split('{}'), positions, name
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
  const response = await fetch(new URL('./data/' + file + '.bin', import.meta.url), {signal});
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
  const name = terms.map(x => x[1]).join('-') + parent.name;
  return {fid, name, smiles, formula:row.slice(5), family:parent.name, isotope, snapshot, source:'PrivChem'};
}

export function randomFid() {
  const i = Math.floor(Math.random() * COUNT);
  return i < ROBLOX_COUNT ? roblox.ids[i] : GENERATED_FIRST + i - ROBLOX_COUNT;
}

function gameRecord(row, index) {
  const item = JSON.parse(row);
  if (item.fid !== roblox.ids[index]) throw new Error('Mismatched Roblox record at row ' + index);
  item.source = 'Roblox';
  const old=item.name;
  normalizeNames(item);
  if(old!==item.name)item.aliases=[...new Set([...(item.aliases||[]),old])];
  return item;
}

export async function archivedGameRecords(signal){
  return (await rowsFor(gameIndex,signal)).map(gameRecord);
}

export async function get(fid, {signal} = {}) {
  const key = Number(fid);
  if (!Number.isSafeInteger(key)) return null;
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
    const n = Math.floor(index / ROBLOX_CHUNK);
    const chunk = {file:'roblox-' + n, count:Math.min(ROBLOX_CHUNK, ROBLOX_COUNT - n * ROBLOX_CHUNK)};
    return gameRecord((await rowsFor(chunk, signal))[index % ROBLOX_CHUNK], index);
  }
  const chunk = key >= newest.start ? newest : files.find(c => c.start <= key && key <= c.end);
  if (!chunk) return null;
  return unpack((await rowsFor(chunk, signal))[chunk.end - key], key, chunk.compact);
}

export async function page(before = null, limit = 24, {signal} = {}) {
  let end = before == null ? LAST : Math.min(LAST, Number(before) - 1);
  if (!Number.isSafeInteger(end) || !Number.isSafeInteger(limit) || limit <= 0) return [];
  const records = [];
  let index = ROBLOX_COUNT - 1;
  async function addGameRecords(floor) {
    for (; index >= 0 && roblox.ids[index] >= floor && records.length < limit; index--) {
      const fid = roblox.ids[index];
      if (fid <= end) records.push(await get(fid, {signal}));
    }
  }
  if (end > GENERATED_LAST) {
    await addGameRecords(GENERATED_LAST + 1);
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
  await addGameRecords(FIRST);
  return records;
}

// This subset has an explicit index because rarer metals and isotopes would
// otherwise require downloading all 416 source pages to find a few matches.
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
    return r => r.metal && r.name.toLowerCase().startsWith(q);
  }
  if (/^\[[A-Z][a-z]?\+\d?\]$/.test(raw)) return r => r.metal && r.smiles.includes(raw);
  return null;
}

function matches(r, q, raw) {
  return r.name.toLowerCase().includes(q) || r.formula.toLowerCase().includes(q) || r.smiles.includes(raw);
}

// Ignore punctuation in game names and aliases, never in case-sensitive SMILES.
const nameKey = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function gameMatcher(q, raw) {
  const key = nameKey(q);
  const nameMatches = name => name && (name.toLowerCase().includes(q) || (key && nameKey(name).includes(key)));
  return r => matches(r,q,raw) || nameMatches(r.name) || nameMatches(r.systematicName)
    || r.aliases?.some(nameMatches) || r.particleNames?.some(nameMatches)
    || r.inchiKey?.toLowerCase().includes(q) || r.inchi?.includes(raw);
}

export async function* search(query, opts = {}) {
  const {signal} = opts;
  const raw = String(query ?? '').trim(), q = iupacSpelling(modernName(raw).toLowerCase());
  const size = Math.max(1, Math.min(512, Number(opts.batchSize) || 24));
  let scanned = 0, records = [];
  check(signal);
  const id = q.match(/^(roblox\s+)?(?:fid[\s:#-]*)?(\d+|\d{1,3}(?:,\d{3})+)$/);
  if (id) {
    let fid = Number(id[2].replaceAll(',',''));
    const previous = previousFidMatch(fid);
    if (id[1] && fid > ORIGINAL_LAST && fid < LEGACY) fid = previous;
    const keys = previous && !id[1] ? [fid,previous] : [fid];
    const results = await Promise.all(keys.map(key=>get(key,{signal})));
    yield {records:results.filter(Boolean), scanned:COUNT};
    return;
  }
  const filter = specialMatcher(q,raw);
  const gameOnly = q === 'roblox';
  if (ROBLOX_COUNT) {
    const rows = await rowsFor(gameIndex, signal);
    const match = filter || gameMatcher(q,raw);
    for (let i = rows.length - 1; i >= 0; i--) {
      check(signal);
      const item = gameRecord(rows[i], i);
      scanned++;
      if (gameOnly || match(item)) records.push(item);
      if (records.length >= size && i > 0) {
        yield {records, scanned};
        records = [];
      }
    }
  }
  if (gameOnly) {
    yield {records, scanned:COUNT};
    return;
  }
  if (records.length) {
    yield {records, scanned};
    records = [];
  }
  if (filter) {
    const selected = await rowsFor(special, signal);
    for (const row of selected) {
      check(signal);
      const sep = row.indexOf('|');
      const fid = manifest.expansionFirst + Number(row.slice(0, sep));
      const item = unpack(row.slice(sep+1), fid, true);
      if (filter(item)) records.push(item);
      scanned = ROBLOX_COUNT + GENERATED_LAST - fid + 1;
      if (records.length >= size) {
        yield {records, scanned};
        records = [];
      }
    }
    yield {records, scanned:COUNT};
    return;
  }
  const archivedQuery=q.replaceAll('aluminium','aluminum').replaceAll('caesium','cesium');
  for (const chunk of files) {
    const rows = await rowsFor(chunk, signal);
    for (let i = 0; i < rows.length; i++) {
      if (!(i % 1024)) check(signal);
      scanned++;
      const row = rows[i];
      if (!chunk.compact) {
        const lower=row.toLowerCase();
        if (!lower.includes(q) && (q===archivedQuery || !lower.includes(archivedQuery))) continue;
      }
      const item = unpack(row, chunk.end - i, chunk.compact);
      if (matches(item, q, raw)) records.push(item);
      if (records.length >= size) {
        yield {records, scanned};
        records = [];
      }
    }
    yield {records, scanned};
    records = [];
  }
}
