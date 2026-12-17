import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {search,COUNT,get,page,archivedRecords} from '../catalog.js';
import manifest from '../data/manifest.js';

const fetched=[];
const read=async url=>{
 assert.equal(url.protocol,'file:');
 fetched.push(url.pathname.split('/').at(-1));
 return new Response(readFileSync(url));
};
globalThis.fetch=read;
async function results(q,until=()=>false,find=search){
 const matches=new Map();
 let scanned=0;
 for await(const page of find(q,{batchSize:16,textOnly:true})){
  assert.ok(!page.warning,page.warning);
  assert.ok(page.scanned>=scanned&&page.scanned<=COUNT);
  scanned=page.scanned;
  for(const row of page.records){
   assert.ok(!matches.has(row.fid),'Repeated FID '+row.fid);
   matches.set(row.fid,row);
  }
  if(until(matches))return matches;
 }
 assert.equal(scanned,COUNT);
 return matches;
}
const archive=await archivedRecords();
for(const [term,fid] of [['hectenyl coa',2275],['ctenYL-CO',2275],['hect-3-enoyl',2275],['wrjhbjwpzsjooh-wpct',2275],
 ['pentasodium',27],['(4-iodophenyl)(2H1)methyl',2794],['1-INDACYCLOBUT',1]]){
 assert.ok((await results(term,rows=>rows.has(fid))).has(fid),term);
}
assert.ok((await results('sodium',rows=>rows.has(27))).has(27),'pentasodium is a substring match');
const missing=await results('NoSuchNameMissingFromAllPages');
assert.equal(missing.size,0);
assert.equal(fetched.filter(path=>/^(?:ext|base)\d+\.bin$/.test(path)).length,0);
const platinum=await results('platinum');
assert.ok([...platinum.values()].every(r=>r.name.toLowerCase().includes('platinum')));
assert.equal(platinum.size,manifest.metals.Pt+archive.filter(row=>/platinum/i.test(row.name)).length);
assert.ok(fetched.includes('special.bin'));
assert.ok(fetched.includes('archive-grams.bin'));
assert.equal(fetched.filter(path=>/^(?:ext|base)\d+\.bin$/.test(path)).length,0);
const tritium=await results('tritium');
assert.equal(tritium.size,manifest.tritium+archive.filter(row=>row.isotope===3).length);
const seven=await results('7',rows=>rows.size>25);
assert.equal(seven.keys().next().value,7);
assert.deepEqual([...(await results('FID 7')).keys()],[7]);
const name=(await get(10_317_616)).name;
assert.ok((await results(name.slice(2),rows=>rows.has(10_317_616))).has(10_317_616));

// A new parent locant can span a substituent/parent boundary or be
// partially included in the query. All spellings resolve to the same FID.
const updates=[
 [10_317_573,'1,3-benzoxazole-2-carboxylic acid','7-(hydroxymethyl)'],
 [10_317_566,'1H-indole-2-carboxylic acid','6-(propan-2-yloxy)'],
 [10_317_546,'1-benzothiophene-2-carboxylic acid','4-phenoxy'],
 [10_317_491,'1H-indole-2-carboxamide','6-sulfamoyl'],
 [10_317_441,'1,3-benzothiazole-2-carboxylic acid','4-(hydroxymethyl)'],
 [10_312_477,'1H-indole-2-carboxamide','5-tritio']
];
for(const [fid,stem,group] of updates){
 const r=await get(fid);
 assert.equal(r.name.endsWith(group+'-'+stem),true);
 assert.deepEqual(r.aliases,[r.name.slice(0,-stem.length-1)+r.family]);
 assert.deepEqual((await page(fid+1,1))[0],r);
 for(const query of [r.name,r.aliases[0]]){
  const hit=(await results(query,rows=>rows.has(fid))).get(fid);
  assert.deepEqual(hit,r,query);
 }
}
for(const [q,fid] of [['3-benzoxazole-2',10_317_573],['h-indol',10_312_477],
 ['6-(propan-2-yloxy)-1H',10_317_566],['5-tritio-1H-ind',10_312_477]]){
 assert.ok((await results(q,rows=>rows.has(fid))).has(fid),q);
}

// Read the public index independently and confirm every sampled substring
// in both archive layouts could pass the filter, including the last slot.
const table=new Uint32Array(gunzipSync(readFileSync(new URL('../data/archive-grams.bin',import.meta.url))).buffer);
assert.equal(table[0],0x50434732);
assert.equal(table[1],manifest.files.length+1);
const width=1+Math.ceil(table[1]/32),grams=new Map();
for(let k=2;k<table.length;k+=width)grams.set(table[k],k+1);
for(const i of [0,30,31,32,207,208,209,255,256,401,407]){
 const [file,offset,n]=manifest.files[i];
 const first=(file.startsWith('ext')?manifest.expansionFirst:manifest.originalFirst)+offset;
 const r=await get(first+Math.floor(n/2));
 const slot=r.metal||r.isotope?manifest.files.length:i;
 // The frozen index stores the old spelling. Catalog search also adds
 // its key whenever a query overlaps an inserted parent locant.
 for(const field of [r.aliases?.[0]||r.name,r.formula,r.smiles]){
  const chars=field.toLowerCase().replace(/[^a-z0-9]/g,'');
  for(const [size,base] of [[3,0],[4,36**3],[6,36**3+36**4]]){
   for(let end=size;end<=chars.length;end++){
    const id=base+parseInt(chars.slice(end-size,end),36);
    assert.ok(table[grams.get(id)+(slot>>>5)]&(1<<(slot%32)),field);
   }
  }
 }
}
const offline=await import('../catalog.js?test=archive-offline');
globalThis.fetch=async()=>new Response(null,{status:503});
const generated=await get(305_317_807);
let warning=false,found=false;
for await(const page of offline.search(generated.name,{textOnly:true})){
 warning||=!!page.warning;
 found||=page.records.some(r=>r.fid===generated.fid);
 if(warning&&found)break;
}
assert.ok(warning&&found,'Archive failure should surface while generated matches remain available');
const fallback=await import('../catalog.js?test=without-index');
globalThis.fetch=async url=>url.pathname.includes('archive-grams')?new Response(null,{status:404}):read(url);
assert.ok((await results(name,rows=>rows.has(10_317_616),fallback.search)).has(10_317_616));
console.log('Archive substring matches, compact names, aliases, direct IDs, special records and index fallback passed.');
