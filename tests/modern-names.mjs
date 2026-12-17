import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import init from '../vendor/rdkit/RDKit_minimal.js';
import * as opsin from '../vendor/naming/opsin.js';
import {modernName} from '../modern-names.js';
import {searchNames} from '../name-spelling.js';
import {readFragment,lookupFragment} from '../fragment-names.js';
import parents from '../data/ring-parents.js';

const samples=[
 ['methanoic acid','formic acid'],
 ['ethanoic acid','acetic acid'],
 ['ethanedioic acid','oxalic acid'],
 ['ethanedioyl difluoride','oxalyl difluoride'],
 ['2-chloroethanoyl chloride','2-chloroacetyl chloride'],
 ['2-(methanoyloxy)propanoic acid','2-(formyloxy)propanoic acid'],
 ['4-ethanoylbenzoic acid','4-acetylbenzoic acid'],
 ['2-(4-methoxyphenyl)ethanoic acid','2-(4-methoxyphenyl)acetic acid'],
 ['(13C)methanoic acid','(13C)formic acid'],
 ['methyl methanoate','methyl formate'],
 ['methyl 2-methoxyethanoate','methyl 2-methoxyacetate'],
 ['dimethyl ethanedioate','dimethyl oxalate'],
 ['2-butanol','butan-2-ol'],
 ['1-butene','but-1-ene'],
 ['1,3-butadiene','buta-1,3-diene'],
 ['2-butyne','but-2-yne'],
 ['2-butanone','butan-2-one'],
 ['1,2-ethanediol','ethane-1,2-diol'],
 ['1-propanamine','propan-1-amine'],
 ['1-pentadecanol','pentadecan-1-ol'],
 ['4-hexacosene','hexacos-4-ene'],
 ['2-hexene','hex-2-ene'],
 ['2-cyclohexen-1-ol','cyclohex-2-en-1-ol'],
 ['1,3-cyclohexadiene','cyclohexa-1,3-diene'],
 ['3-buten-2-ol','but-3-en-2-ol'],
 ['2,4-pentanedione','pentane-2,4-dione'],
 ['1,2-ethanediamine','ethane-1,2-diamine'],
 ['1-propanethiol','propane-1-thiol'],
 ['2-pentene-1,5-diol','pent-2-ene-1,5-diol'],
 ['2-hexenoic acid','hex-2-enoic acid'],
 ['2-hexenal','hex-2-enal'],
 ['2-butenamide','but-2-enamide'],
 ['2-methyl-1-propanol','2-methylpropan-1-ol'],
 ['2,3-dimethyl-1-butanol','2,3-dimethylbutan-1-ol'],
 ['3-methyl-2-buten-1-ol','3-methylbut-2-en-1-ol'],
 ['2-chloro-1,3-butadiene','2-chlorobuta-1,3-diene'],
 ['N,N-dimethyl-1-propanamine','N,N-dimethylpropan-1-amine'],
 ['3-methyl-1-cyclohexene','3-methylcyclohex-1-ene'],
 ['(2R,3S)-2,3-butanediol','(2R,3S)-butane-2,3-diol'],
 ['(E)-2-butene','(E)-but-2-ene'],
 ['cis-2-butene','cis-but-2-ene'],
 ['1-cyclohexene','cyclohexene'],
 ['1-propene','propene'],
 ['1-ethanol','ethanol'],
 ['1-cyclohexanol','cyclohexanol'],
 ['(2H1)methane','deuteriomethane'],
 ['(3H1)benzene','tritiobenzene'],
 ['(2H4)methane','tetradeuteriomethane'],
 ['(2H6)benzene','hexadeuteriobenzene'],
 ['(2H2)water','dideuteriooxidane'],
 ['(2H1,3H1)water','deuteriotritiooxidane'],
 ['(1,1-2H2)ethane','1,1-dideuterioethane'],
 ['(1,1,1-2H3,1-3H1)methane','1,1,1-trideuterio-1-tritiomethane'],
 ['(1-2H1,2-3H1)ethane','1-deuterio-2-tritioethane'],
 ['(13C,2H1)methane','deuterio(13C)methane'],
 ['(1-13C,1-2H1)methane','1-deuterio(1-13C)methane'],
 ['(N,N-2H2)acetamide','N,N-dideuterioacetamide'],
 ['(O-2H1)methanol','O-deuteriomethanol'],
 ['(S-3H1)ethanethiol','S-tritioethanethiol'],
 ['(2-2H1)propan-1-ol','2-deuteriopropan-1-ol'],
 ['2-(2H3)methylpropane','2-(trideuteriomethyl)propane'],
 ['(2H1)hydroxybenzene','(deuteriohydroxy)benzene'],
 ['2-(2H1)ethyltoluene','2-(deuterioethyl)toluene']
];

// Read the same OPSIN dictionary used in the naming worker, entirely offline.
const bytes=gunzipSync(readFileSync(new URL('../vendor/naming/opsin-data.bin.gz',import.meta.url)));
const files=new Map();
for(let p=0;;){
 const n=bytes.readUInt16BE(p);p+=2;
 if(!n)break;
 const key=bytes.toString('latin1',p,p+n);p+=n;
 const size=bytes.readUInt32BE(p);p+=4;
 files.set(key,new Int8Array(bytes.buffer,bytes.byteOffset+p,size));p+=size;
}
globalThis.opsinResource=f=>files.get(f)||null;
opsin.init();
const rd=await init();
function canonical(name){
 const smiles=opsin.parseToSmiles(name);
 assert.ok(smiles,name);
 const mol=rd.get_mol(smiles);
 try{
  assert.ok(mol?.is_valid(),name);
  return mol.get_smiles();
 }finally{mol?.delete();}
}
for(const [old,next] of samples){
 assert.equal(modernName(old),next,old);
 assert.equal(modernName(next),next,next);
 assert.equal(canonical(old),canonical(next),old);
}
for(const term of ['acetylene','acetylide','phenylacetylene','methanol','ethanol','methanone',
 'methyl ethanethioate','ethanesulfonic acid','methanediol','methanoylidene','methanoic acid test']){
 assert.equal(modernName(term),term);
 assert.deepEqual(searchNames(term),[term]);
}
const previousParents=[
 [4,'indoline'],
 [9,'benzisoxazole'],
 [10,'benzisothiazole'],
 [11,'1,3-benzoxazol-2(3H)-one'],
 [12,'benzothiazolin-2-one'],
 [15,'chromane'],
 [30,'2H-chromen-2-one'],
 [31,'4H-chromen-4-one'],
 [33,'dibenzo[b,f]oxepine'],
 [34,'dibenzo[b,f]thiepine'],
 [35,'fluorene'],
 [50,'2,3-dihydrobenzofuran'],
 [51,'2,3-dihydrobenzothiophene'],
 [52,'benzothiophene 1,1-dioxide'],
 [53,'isoindolin-1-one'],
 [54,'oxindole'],
 [56,'indan-1-one'],
 [57,'1-tetralone'],
 [58,'2-tetralone'],
 [59,'chroman-4-one'],
 [60,'chroman-2-one'],
 [61,'isochroman-1-one'],
 [62,'thiochromane'],
 [63,'thiochroman-4-one'],
 [64,'xanthene-9-one'],
 [65,'9H-thioxanthen-9-one'],
 [30,'coumarin'],[31,'chromone'],
 [57,'3,4-dihydronaphthalen-1(2H)-one'],[58,'3,4-dihydronaphthalen-2(1H)-one']
];
for(const [i,alias] of previousParents){
 const [template,locants,current]=parents[i];
 const smiles=template.replaceAll('{}','');
 assert.equal(lookupFragment(rd,smiles)?.systematicName,current);
 for(const term of [alias,current]){
  assert.equal(readFragment(term),smiles,term);
  assert.equal(modernName(term),current,term);
  assert.ok(searchNames(current).includes(term),term);
 }
 const substituted=s=>locants[0]+'-fluoro'+(/^\d/.test(s)?'-':'')+s;
 const from=substituted(alias),to=substituted(current);
 assert.equal(modernName(from),to);
 assert.equal(modernName(to),to);
 assert.equal(modernName('argon; '+from+';neutron'),'argon; '+to+';neutron');
 assert.ok(searchNames(to).includes(from),from);
 assert.equal(canonical(alias),canonical(current),alias);
 assert.equal(canonical(from),canonical(to),from);
}
for(const term of ['isoindoline','benzo[b]fluorene','11-tetralone','9H-fluorene',
 '3,4-dihydroisochromen-1-one','indolin-2-yl','2-(9H-fluoren-9-yl)ethanol'])
 assert.equal(modernName(term),term);
assert.equal(modernName('neutron; 2-butanol;1-butene '),'neutron; butan-2-ol;but-1-ene ');
assert.equal(modernName('(1,1,1-²H₃,1-³H₁)methane'),'1,1,1-trideuterio-1-tritiomethane');
assert.equal(modernName('(O-²H₁)methanol'),'O-deuteriomethanol');
assert.equal(modernName('(¹³C,²H₁)methane'),'deuterio(13C)methane');
assert.equal(modernName('(²H₂)water'),'dideuteriooxidane');
const names=['protio','deuterio','tritio','tetrio','pentio','hexio','heptio','octio','enneio','decio'];
for(const [i,prefix] of names.entries())assert.equal(modernName('('+(i+1)+'H1)methane'),prefix+'methane');
const archived=gunzipSync(readFileSync(new URL('../data/archive-search.bin',import.meta.url))).toString().trim().split('\n').map(JSON.parse);
for(const fid of [2500,2794,2820,2831,2879,10317646,10317667]){
 const {systematicName,smiles,isotope}=archived.find(r=>r.fid===fid);
 const revised=modernName(systematicName),mol=rd.get_mol(smiles);
 try{
  assert.ok(revised.includes(isotope===2?'deuterio-(':'tritio-('),revised);
  assert.equal(canonical(revised),mol.get_smiles(),fid);
 }finally{mol.delete();}
}
for(const original of [undefined,null,'','ethanol','acetic acid','isopropanol','1-naphthol',
 '(2H)pyran','2H-pyran','(3H)indole','(13C)methane','(12H1)methane','(1,2-2H1)ethane',
 '(2H5)methane','(2H3)water','(2H0)ethane','[2H]O[3H]','(2H1)','(3H1)hydrogen',
 '(2H2)propane','(2H3)ethanol','(2H6)cyclohexane',
 '1,3-dimethylbenzene','1,2-dibromoethane','cyclohexene','2,3-dimethylbutan-1-ol',
 '1,3,5,7,9-pentaene','3-(2-butenyl)pyridine','2-propanol test','[2H]O[2H]',
 '2,3-butanol','4-butene','0-pentanol','4,4-pentadiene','1,2-pentadiyne','2,3-dimethyl-2-butanone',
 '1-cycloethene','1-butanone','N-methyl-2-butanol','1-propanamine hydrochloride']){
 assert.equal(modernName(original),original);
}
console.log(samples.length+' names, '+previousParents.length+' ring aliases and seven archived isotope records preserved their isomeric structures.');
