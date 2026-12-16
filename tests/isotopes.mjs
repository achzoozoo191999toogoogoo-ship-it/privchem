import assert from 'node:assert/strict';
import {upgradeIsotope,upgradeSmiles} from '../data/elements.js';
import {parseExtendedName,extendedName} from '../extended-names.js';
import {createdRecords} from '../local-records.js';

const rows=[];
for(const [name,parent,element,symbol,isotope,old] of [
 ['integralium','ukrainium',248,'Uk',311,1434],
 ['icebombium','vaticanium',241,'Va',300,4271]
]){
 const {diagram}=parseExtendedName(name);
 assert.deepEqual(parseExtendedName(parent+'-'+isotope),{diagram});
 assert.equal(extendedName({diagram}),name);
 const current=diagram.atoms[0];
 assert.equal(current.isotope,isotope);
 assert.equal(current.element,element);
 assert.equal(current.symbol,symbol);
 assert.equal(upgradeIsotope(current),current);
 for(const legacy of [
  {...current,element:old,isotope:0},
  {...current,isotope:old},
  {...current,isotope:0},
  {...current,isotopeName:undefined},
  {...current,isotopeName:undefined,isotope:old}
 ])assert.deepEqual(upgradeIsotope(legacy),current);
 const other={element:6,isotope:old,symbol:'C'};
 assert.equal(upgradeIsotope(other),other);
 const legacy={...diagram,atoms:[{...current,isotope:old}]};
 rows.push({local:element,diagram:legacy,name:'My '+name,formula:'old',creatorId:'owner'});
 rows.push({local:old,diagram:legacy,name:'old',formula:'old',creatorId:'owner'});
 rows.push({local:isotope,diagram:legacy,name,formula:'old',creatorId:'someone else'});
 assert.equal(upgradeSmiles('['+old+symbol+'+]'),'['+isotope+symbol+'+]');
 assert.equal(upgradeSmiles('['+old+'C]'),'['+old+'C]');
}
assert.equal(upgradeSmiles('[7652Og]C[1742Og]'),'[285Og]C[306Og]');
const store=new Map([['privchem.created',JSON.stringify(rows)],['privchem.creatorId','owner']]);
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)
}});
const drafts=createdRecords();
assert.deepEqual(createdRecords(),drafts);
assert.deepEqual(drafts,JSON.parse(store.get('privchem.created')));

// Stub the public view before importing the client. No external requests.
globalThis.fetch=async url=>{
 const fid=Number(new URL(url).searchParams.get('fid').slice(3));
 const source=rows.find(r=>r.local===fid);
 return Response.json([{...source,title:source.name,fid,revision:1}]);
};
const {getPublic}=await import('../remote-records.js');
for(const [i,label,alias] of [[0,'³¹¹Uk','ukrainium-311'],[3,'³⁰⁰Va','vaticanium-300']]){
 const old=rows[i],name=old.diagram.atoms[0].isotopeName;
 assert.equal(drafts[i].name,old.name);
 assert.equal(drafts[i+1].name,name);
 assert.deepEqual(drafts[i+2],rows[i+2]);
 for(const item of [drafts[i],drafts[i+1],await getPublic(old.local)]){
  assert.equal(item.formula,label);
  assert.ok(item.aliases.includes(alias));
  assert.equal(item.drawingLabels,name+' ('+label+')');
  assert.equal(extendedName(item),name);
 }
}
console.log('Isotope naming, legacy IDs, masses, local ownership and public read migration passed.');
