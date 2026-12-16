import assert from 'node:assert/strict';
import {alkylName,alkylDiagram} from '../fictional-alkyl.js';
import {normalizeNames} from '../name-spelling.js';
import {createdRecords} from '../local-records.js';
import {needsNameRefresh,refreshedFields,namingVersion} from '../naming.js';

for(const text of ['methylgalileum','ethylgalileum','dimethylgalileum','ethylmethylgalileum','methylintegralium','propylnewtonium']){
 const {diagram}=alkylDiagram(text);
 assert.equal(alkylName(diagram),text);
 diagram.atoms.reverse();
 for(const b of diagram.bonds)[b.a,b.b]=[b.b,b.a];
 assert.equal(alkylName(diagram),text);
}
const {diagram}=alkylDiagram('methylgalileum');
assert.equal(diagram.atoms[0].element,120);
assert.equal(alkylName({...diagram,bonds:[{a:1,b:2,order:2}]}),null);
assert.equal(alkylName({...diagram,atoms:[diagram.atoms[0],{...diagram.atoms[1],radical:1}]}),null);
assert.equal(alkylDiagram('methylmethane'),null);
const old='galileanylmethane;green light (530 nm)';
const prior={local:1,diagram:{...diagram,particles:[{name:'green light (530 nm)',kind:'photon',wavelength:{value:530,unit:'nm'}}]},name:old,componentName:old};
const title={...prior,name:'My custom title'};
assert.ok(normalizeNames(title));
assert.equal(title.name,'My custom title');
assert.equal(title.componentName,'green light;methylgalileum');
assert.ok(needsNameRefresh(title));
assert.equal(refreshedFields(title,{namingVersion,composition:'only counts'}),null);
assert.equal(needsNameRefresh({...title,namingVersion}),false);
const fixed={local:2,name:'planck rays',diagram:{particles:[{kind:'planck-ray',name:'planck rays',wavelength:{value:1,unit:'ℓₚ'}}]}};
const store=new Map([['privchem.created',JSON.stringify([prior,fixed])]]);
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const [a,b]=createdRecords();
assert.equal(a.name,'green light;methylgalileum');
assert.equal(a.diagram.particles[0].name,'green light');
assert.equal(b.diagram.particles[0].wavelength.value,2);
assert.deepEqual(createdRecords(),[a,b]);
console.log('Alkyl parents, title preservation, legacy photons and planck rays passed.');
