import assert from 'node:assert/strict';
import {listPublic} from '../remote-records.js';
import {recordMatcher} from '../record-match.js';
import {expansionFirst,publicOffset} from '../fid-ranges.js';

const is=(term,row)=>recordMatcher(term)(row);
assert.ok(is('hectenyl coa',{archivedTitle:'Hectenyl-CoA'}));
assert.ok(is('hectenylcoa',{aliases:['Hectenyl-CoA']}));
assert.ok(is('Hectenyl-CoA',{name:'1-hectenyl coa'}));
assert.ok(is('¹²C',{formula:'12C2H4'}));
assert.ok(is('c2h4',{formula:'C2 H4'}));
assert.ok(is('scwfl',{inchiKey:'LFQSCWFLJHTTHZ-UHFFFAOYSA-N'}));
assert.ok(is('h4/h',{inchi:'InChI=1S/CH4/h1H4'}));
assert.ok(is('diazo',{componentName:'1-diazopropane'}));
assert.ok(is('ethanoyl',{systematicName:'3-acetylindole'}));
assert.ok(is('C(=O)',{structureSmiles:'CC(=O)O'}));
assert.ok(is('C#C',{originalSmiles:'CC#C'}));
assert.ok(!is('C#C',{smiles:'c#c',name:'accidental'}));
assert.ok(!is('C(=O)',{name:'cobalt'}));
assert.ok(!is('[Li]',{name:'lithium'}));
assert.ok(!is('C(Br)',{name:'magicbromine'}));
assert.ok(!is('platinum(1-)',{name:'platinum(1+)'}));
assert.ok(!is('1,2',{name:'12-dichlorobenzene'}));
assert.ok(!is('1,2-dichloro',{name:'12-dichlorobenzene'}));
assert.ok(!is('12-dichloro',{name:'1,2-dichlorobenzene'}));
assert.ok(!is('nebu',{name:'ethane;butane'}));
assert.ok(is('ne;bu',{name:'ethane;butane'}));
assert.ok(!is('FID 42',{name:'FID 42',local:42}));
assert.ok(is('42',{name:'Group 42'}));

// Use more than two remote windows, with matches on both sides of the
// community ID boundaries. Only public fields should ever be requested.
const rows=Array.from({length:91},(_,i)=>({
 fid:expansionFirst+80-i,revision:1,title:'Other',formula:'CH4',smiles:'C'
}));
const id=i=>rows[i].fid+publicOffset(rows[i].fid);
rows[0].title='Hectenyl-CoA';
rows[32].systematic_name='hectenyl CoA derivative';
rows[66].component_name='argon;hectenylcoa';
rows[79].title='Hectenyl‑CoA molecule';
rows[80].title='beyond Hectenyl-CoA';
rows[81].title='Nested Hectenyl CoA';
rows[82].formula='C121H232N7O17P3S';
rows[83].smiles='CC(=O)OC';
rows[84].diagram={atoms:[],bonds:[],particles:[{id:1,kind:'electron',x:0,y:0}]};
rows[78].diagram={atoms:[],bonds:[],particles:[{id:1,kind:'infinite-ray',x:0,y:0,wavelength:{value:'∞',unit:'m'}}]};
rows[77].diagram={atoms:[],bonds:[],particles:[{id:1,kind:'null-ray',x:0,y:0,wavelength:{value:0,unit:'m'}}]};
rows[85].title='prefix %_* suffix';
rows[86].systematic_name='2-chloroethanoyl chloride';
rows[87].title='note '+id(80);
const long='[1,2-(hydroxymethyl)]'.repeat(240);
rows[88].systematic_name='sodium '+long;
rows[89].title='platinum(1+)';
rows[90].title='platinum(1-)';

let requests=0;
globalThis.fetch=async(url,options)=>{
 requests++;
 assert.equal(options.method,'GET');
 assert.ok(url.href.length<1024);
 const params=url.searchParams;
 assert.ok(!/creator_id|submission_key/.test(params.get('select')));
 const [op,fid]=params.get('fid')?.split('.')||[];
 const matches=rows.filter(r=>!op||(op==='eq'?r.fid===+fid:r.fid<+fid));
 return Response.json(matches.slice(0,+params.get('limit')));
};
const ids=async(query,opts={})=>(await listPublic({query,textOnly:true,...opts})).records.map(r=>r.fid);
const matching=[0,32,66,79,80,81].map(id);
assert.deepEqual(await ids('HECTENYL COA'),matching);
assert.equal(requests,3);
assert.deepEqual(await ids('hectenyl coa',{offset:2,limit:3}),matching.slice(2,5));
let before;
const hits=[];
for(;;){
 const page=await listPublic({query:'hectenyl coa',textOnly:true,before,limit:2});
 hits.push(...page.records.map(r=>r.fid));
 if(!page.more)break;
 before=page.records.at(-1).fid;
}
assert.deepEqual(hits,matching);
assert.deepEqual(await ids('121'),[id(82)]);
assert.deepEqual(await ids('C(=O)'),[id(83)]);
assert.deepEqual(await ids('electron'),[id(84)]);
assert.deepEqual(await ids('infinite ray'),[id(78)]);
const savedRay=(await listPublic({query:'γ∞',textOnly:true})).records[0];
assert.deepEqual(savedRay.diagram.particles[0].wavelength,{value:'∞',unit:'m'});
assert.deepEqual(await ids('null ray'),[id(77)]);
const savedNull=(await listPublic({query:'γ₀',textOnly:true})).records[0];
assert.equal(savedNull.fid,id(77));
assert.deepEqual(savedNull.diagram.particles[0].wavelength,{value:0,unit:'m'});
assert.deepEqual(await ids('%_*'),[id(85)]);
assert.deepEqual(await ids('acetyl chloride'),[id(86)]);
assert.deepEqual(await ids('ethanoyl chloride'),[id(86)]);
assert.deepEqual(await ids(String(id(80))),[id(80),id(87)]);
assert.deepEqual(await ids('FID: '+id(80)),[id(80)]);
assert.deepEqual(await ids(long),[id(88)]);
assert.deepEqual(await ids('platinum(1-)'),[id(90)]);
await assert.rejects(ids('chloride',{signal:AbortSignal.abort()}),{name:'AbortError'});
console.log('Community and draft substring search verified across text, aliases, SMILES, locants and public FID boundaries.');
