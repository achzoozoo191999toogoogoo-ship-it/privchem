import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {largeStructure,largeInfo} from '../numbers.js';
import {largeSketch} from '../large-layout.js';
import {identity,smilesIdentity} from '../structure-identity.js';

const rd=await init();
const key=smiles=>smilesIdentity(rd,smiles);
const drawing=(atoms,bonds=[],particles=[])=>identity(rd,{diagram:{atoms,bonds,particles}});
assert.equal(key('CCO'),identity(rd,{structureSmiles:'OCC'}));
assert.equal(key('COC'),identity(rd,{smiles:'COC',name:'ethanol',formula:'C2H6O'}));
for(const [a,b] of [
 ['C1=CC=CC=C1','c1ccccc1'],['OC','[OH:33][CH3:9]'],['O','[H]O[H]'],
 ['O.[Na+].[Cl-]','[Cl-].O.[Na+]'],['[Cu+2]<-N','N->[Cu+2]'],
 ['F[C@@H](Cl)Br','Br[C@H](Cl)F']
]){
 assert.ok(key(a),a);
 assert.equal(key(a),key(b),b);
}
for(const [a,b] of [
 ['CCO','COC'],['CC','C=C'],['[13CH4]','C'],['[CH3]','C'],['[Na+]','[Na]'],
 ['F[C@@H](Cl)Br','F[C@H](Cl)Br'],['C/C=C/C','C/C=C\\C'],['C/C=C/C','CC=CC'],
 ['C=C(O)C','CC(=O)C'],['O.O','O'],['[2H]O','O']
]){
 assert.ok(key(a)&&key(b),a);
 assert.notEqual(key(a),key(b),b);
}
for(const s of [undefined,'','not valid','C1','C*','[65536C]','[C+256]','C'.repeat(900)+'N'])assert.equal(key(s),null,s);
const alcohol=[{id:1,element:6},{id:3,element:6},{id:7,element:8}];
const links=[{a:1,b:3,order:1},{a:3,b:7,order:1}];
assert.equal(drawing(alcohol,links),key('CCO'));
assert.equal(drawing(alcohol.slice().reverse(),links.slice().reverse()),key('OCC'));
assert.equal(drawing([{id:4,element:6,radical:1}]),key('[CH3]'));
assert.equal(drawing([{id:4,element:6,isotope:13}]),key('[13CH4]'));
assert.equal(drawing([{id:4,element:17,charge:-1}]),key('[Cl-]'));
assert.equal(drawing(alcohol,[{a:1,b:42}]),null);
assert.equal(drawing(alcohol,[{a:1,b:1}]),null);
assert.equal(drawing(alcohol,[...links,links[0]]),null);
assert.equal(drawing(alcohol,[{a:1,b:3,style:'wedge'}]),null);
assert.equal(drawing([{id:1,element:6},{id:1,element:8}]),null);
assert.equal(drawing([]),null);
const fictional=[{id:8,x:20,element:119},{id:4,x:72,element:6},{id:7,x:130,element:8}];
const edges=[{a:8,b:4,order:1},{a:4,b:7,order:2}];
const f=drawing(fictional,edges);
assert.ok(f?.startsWith('f:'));
assert.equal(f,drawing([{id:32,y:75,element:8},{id:31,y:58,element:6},{id:37,y:10,element:119}],
 [{a:32,b:31,order:2},{a:31,b:37,order:1}]));
for(const mod of [{charge:1},{isotope:311},{element:120},{radical:1}])
 assert.notEqual(f,drawing([{...fictional[0],...mod},...fictional.slice(1)],edges));
assert.notEqual(f,drawing(fictional,[{a:4,b:8,order:2},{a:7,b:4,order:1}]));
assert.notEqual(drawing(fictional,[{a:8,b:4,order:1,style:'dative'}]),
 drawing(fictional,[{a:4,b:8,order:1,style:'dative'}]));
assert.equal(drawing([{id:1,element:1434}]),drawing([{id:4,element:248,isotope:311}]));
assert.equal(drawing([{id:1,element:241,isotope:4271}]),drawing([{id:4,element:241,isotope:300}]));
const neutron={id:101,kind:'neutron'},proton={id:102,kind:'proton'};
const mixed=drawing(alcohol,links,[proton,neutron]);
assert.equal(mixed,identity(rd,{structureSmiles:'OCC',diagram:{particles:[{kind:'neutron',id:19},proton]}}));
assert.notEqual(mixed,key('CCO'));
assert.notEqual(mixed,drawing(alcohol,links,[proton,proton]));
assert.notEqual(mixed,drawing([],[],[neutron,proton]));
const light=(value,unit)=>drawing([],[],[{kind:'photon',wavelength:{value,unit}}]);
assert.ok(light(300,'nm'));
assert.equal(light(300,'nm'),light(.3,'µm'));
assert.equal(light(300,'nm'),drawing([],[],[{kind:'photon-ultraviolet-rays'}]));
assert.notEqual(light(300,'nm'),light(301,'nm'));
const fixed=(kind,value)=>drawing([],[],[{kind,wavelength:{value,unit:'ℓₚ'}}]);
assert.ok(fixed('planck-ray',2));
assert.ok(fixed('ethereal-ray',1));
assert.equal(fixed('planck-ray',1),fixed('planck-ray',2));
assert.notEqual(fixed('planck-ray',2),fixed('ethereal-ray',1));
const infinite=drawing([],[],[{kind:'infinite-ray',wavelength:{value:'∞',unit:'m'}}]);
assert.ok(infinite);
assert.notEqual(infinite,fixed('planck-ray',2));
assert.notEqual(infinite,drawing([],[],[{kind:'photon',wavelength:{value:1e99,unit:'km'}}]));
const nullRay=drawing([],[],[{kind:'null-ray',wavelength:{value:0,unit:'m'}}]);
assert.ok(nullRay);
assert.equal(nullRay,drawing([],[],[{kind:'null-ray'}]));
assert.notEqual(nullRay,infinite);
assert.notEqual(nullRay,fixed('ethereal-ray',1));
assert.equal(light(0,'m'),null);
assert.equal(light(0,'nm'),null);
assert.notEqual(drawing([],[],[proton]),drawing([],[],[proton,proton]));
assert.equal(identity(rd,{diagram:{bonds:{},atoms:[{id:3,element:17,charge:-1},{id:4,element:11,charge:1}],particles:[proton]}}),
 identity(rd,{smiles:'[Na+].[Cl-]',diagram:{particles:[proton]}}));
for(const n of ['kiliane','trili-3-yne','hectamethylcyclohectane']){
 const s=largeStructure(n).smiles;
 const {atoms,bonds}=largeSketch(largeInfo(s));
 const ids=atoms.map((a,i)=>({...a,id:i}));
 assert.ok(key(s)?.startsWith('l:'));
 assert.equal(drawing(ids,bonds),key(s),n);
}
assert.equal(key('C'.repeat(9999)),key('C'.repeat(9999)));
assert.notEqual(key('C'.repeat(1000)),key('C'.repeat(1001)));
assert.equal(key('C'.repeat(1000)+'F'),key('F'+'C'.repeat(1000)));
console.log('Exact stereochemical, isotopic, fictional, particle, drawing and large-chain identities passed');
