import assert from 'node:assert/strict';
import {searchExpansion,expandedRecord,editionIndex,expansionFirst} from '../expansion.js?v=contains1';
import {searchDiverse,diverseRecord,diverseIndex} from '../diverse.js?v=contains1';
import {searchNovel,novelRecord} from '../novel.js?v=contains1';
import {plan,generatedTerms} from '../generated-match.js?v=contains1';
import {recordMatcher} from '../record-match.js?v=search1';

async function collect(search,term,batchSize=19,until=Infinity){
 const fids=new Set(),match=recordMatcher(term);
 let last=0;
 for await(const {records,scanned} of search(term,{textOnly:true,batchSize})){
  assert.ok(scanned>=last,term);
  last=scanned;
  assert.ok(records.length<=batchSize);
  for(const row of records){
   assert.ok(match(row),term+' did not match '+row.fid);
   assert.ok(!fids.has(row.fid),'Repeated FID '+row.fid);
   fids.add(row.fid);
  }
  if(fids.size>=until)break;
 }
 return fids;
}
for(const search of [searchExpansion,searchDiverse,searchNovel]){
 // Category routing must not suppress ordinary text searches, or cause
 // a broad expansion query when an identical category is typed.
 assert.equal((await collect(search,'expansion')).size,0);
 assert.equal((await collect(search,'305317796')).size,0);
 assert.equal((await collect(search,'++')).size,0);
 for(const q of ['C#C','2-methyl',',2','3']){
  assert.ok((await collect(search,q,8,16)).size>=16,q);
 }
}

// A fragment spanning a semicolon in the middle of the graph index.
// Compare every result, through many batches, with the direct ID stream.
const {stride,particleOffset}=editionIndex;
const boundary=';eleCTRon neU';
const expected=new Set();
for(let i=0;i<20000;i++){
 const fid=expansionFirst+particleOffset+i*stride;
 if(expandedRecord(fid).name.toLowerCase().includes(boundary.toLowerCase()))expected.add(fid);
}
assert.ok(expected.size>100);
assert.deepEqual(await collect(searchExpansion,boundary),expected);
assert.equal((await collect(searchExpansion,'ντ')).size,1250);
const tetralone=await searchExpansion('tetralone',{textOnly:true}).next();
assert.ok(tetralone.value.records.some(row=>row.name.includes('naphthalen-')));

// Include hits far outside the first page even as an exact hit is offered.
for(const [search,row,term] of [
 [searchExpansion,expandedRecord(148392650),'yl)-3-(ethylamino)-2-methylsulfanyl-1H-pyrrolo[2,3-c]'],
 [searchDiverse,diverseRecord(212638977),'lFGeN2O2S'],
 [searchDiverse,diverseRecord(212639132),'dichlorine;ethene;pyridaz'],
 [searchNovel,novelRecord(280317808),novelRecord(280317808).name.slice(3,-2)]
]){
 assert.ok((await collect(search,term)).has(row.fid),term);
}

// Accept a query beginning on the second letter of a symbol and ending
// on the first letter of another. It need not be a complete formula.
for(const fragment of ['rCl','lFGe','eN2O2S','gN','b2Te','C3H4B','iO','l3N2O']){
 const p=plan(diverseIndex,generatedTerms(fragment,true),'C H Ag As B Bi Br Cl Cs F Ga Ge I In K Li N Na O P Rb S Sb Se Si Sn Te Xe'.split(' '));
 assert.equal(p.byFormula,true,fragment);
}
console.log('Generated substring matches passed across all editions, partial formulas, particles, SMILES, mixed case and punctuation.');
