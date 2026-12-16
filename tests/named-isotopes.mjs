import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInThisContext} from 'node:vm';
import {elements,isotopes} from '../data/elements.js';
import {parseExtendedName,extendedName} from '../extended-names.js';
import init from '../vendor/rdkit/RDKit_minimal.js';
import * as opsin from '../vendor/naming/opsin.js';

// Use the same offline calculators as the worker.
const rd=await init();
const vendor=file=>readFileSync(new URL('../vendor/naming/'+file,import.meta.url));
const bytes=gunzipSync(vendor('opsin-data.bin.gz'));
const files=new Map();
for(let p=0;;){
  const n=bytes.readUInt16BE(p);p+=2;
  if(!n)break;
  const path=bytes.toString('latin1',p,p+n);p+=n;
  const size=bytes.readUInt32BE(p);p+=4;
  files.set(path,new Int8Array(bytes.buffer,bytes.byteOffset+p,size));p+=size;
}
globalThis.opsinResource=file=>files.get(file)||null;
opsin.init();
globalThis.window=globalThis;
runInThisContext(vendor('octet-namer.js').toString());
delete globalThis.window;
const parse=name=>opsin.parseToSmiles(name)||null;
function inspect(s,fn){
  const m=s&&rd.get_mol(s);
  try{return m?fn(m):null;}finally{m?.delete();}
}
const canonical=s=>inspect(s,m=>m.get_smiles());
const rawName=s=>inspect(s,m=>{
  const {defaults,molecules:[g]}=JSON.parse(m.get_json());
  const atoms=g.atoms.map(a=>{
    const t={...defaults.atom,...a};
    return {el:elements[t.z-1].symbol,charge:t.chg,h:t.impHs,iso:t.isotope||undefined,rad:t.nRad};
  });
  const bonds=g.bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??defaults.bond.bo}));
  return globalThis.OctetNamer.iupacName({atoms,bonds});
});
function standard(s){
  const name=rawName(s);
  return name&&canonical(parse(name))===canonical(s)?name:null;
}
const read=name=>parseExtendedName(name,parse,rd);
const write=structure=>extendedName(structure,rd,standard,{parse,rawName});

for(const {number,name,symbol} of elements.filter(e=>e.number>118)){
  const record=read(name);
  assert.equal(record?.diagram?.atoms[0].element,number,name);
  assert.equal(record.diagram.atoms[0].symbol,symbol);
  assert.equal(write(record),name);
  assert.deepEqual(read('element '+number),record);
}
assert.equal(read('adamsium').diagram.atoms[0].element,174);
assert.equal(read('austrium').diagram.atoms[0].element,235);
assert.equal(write(read('austrinium')),'austrium');
assert.equal(read('aldebaranium').smiles,'[187Yb]');
assert.equal(read('gadenium').smiles,'[189Sc]');
assert.equal(read('centurium').smiles,'[239Fm]');
assert.equal(read('niton').smiles,'[234Rn]');
assert.equal(read('nitanylmethane'),null);

const prefixes=['protio','deuterio','tritio','tetrio','pentio','hexio','heptio','octio','enneio','decio'];
for(const {name,number,mass,aliases=[],formerSymbol} of isotopes){
  const atom=read(name);
  const parent=elements.find(e=>e.number===number);
  const code=mass+parent.symbol;
  const superscript=String(mass).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  assert.equal(write(atom),name,code);
  for(const term of [parent.name+'-'+mass,parent.symbol+'-'+mass,code,'['+code+']',
                      superscript+parent.symbol,'^'+code,formerSymbol,...aliases]){
    if(term)assert.deepEqual(read(term),atom,term);
  }
  if(number<=118)assert.equal(atom.smiles,'['+code+']');
  else assert.equal(atom.diagram.atoms[0].isotope,mass);
  if(number===86)continue; // RDKit permits standalone Rn, not a neutral Rn-C bond.
  const prefix=number===1?prefixes[mass-1]:name.replace(/(?:ium|um|ine|on)$/,'')+'anyl';
  const compound=prefix+'methane',structure=read(compound);
  assert.ok(structure,compound);
  assert.equal(write(structure),compound,code);
  const drawing={atoms:[{id:1,element:number,symbol:parent.symbol,isotope:mass,isotopeName:name},
                       {id:2,element:6,symbol:'C'}],bonds:[{a:1,b:2,order:1}],particles:[]};
  assert.equal(write({diagram:drawing}),compound,code);
  if(number<=118)assert.equal(canonical(structure.smiles),canonical(atom.smiles+'C'));
  else assert.equal(structure.diagram.atoms.find(a=>a.isotopeName===name).isotope,mass);
}
for(const [smiles,name] of [
  ['[2H][2H]','dideuterium'],['[1H][2H]','protium deuteride'],
  ['[119Nb]N','columbanylazane'],['[55Cl]O','muriatanyloxidane'],
  ['[2H]O[2H]','dideuteriooxidane'],['[1H]O[3H]','protiotritiooxidane'],
  ['[4H]OC','O-tetriomethanol'],['[1H]CCO','2-protioethanol'],
  ['[1H][13CH3]','protio(13C)methane'],['[2H][13CH3]','deuterio(13C)methane'],
  ['[7H]C([7H])([7H])[7H]','tetraheptiomethane'],
  ['[3H]C([2H])([2H])[2H]','1,1,1-trideuterio-1-tritiomethane']
]){
  assert.equal(write({smiles}),name);
  assert.equal(canonical(read(name).smiles),canonical(smiles));
}
for(const name of ['integralanylacetic acid','icebombanylacetic acid'])assert.equal(write(read(name)),name);
assert.equal(write(read('asechinanylmethane')),'aeschinanylmethane');
for(const smiles of ['[11H]C','[11H]','[285Ts]C','[286Og]','[2H+]','[2HH]','[285Og](C)C']){
  assert.equal(write({smiles}),null,smiles);
}
const wrong=read('integralium');
wrong.diagram.atoms[0].isotope=312;
assert.equal(write(wrong),null);
for(const text of ['11H','[11H]','H-11','⁴Na','Na-4','[189Sc+]','[3H-]','[285OgH]'])assert.equal(read(text),null,text);
console.log('Verified',elements.length-118,'fictional elements,',isotopes.length,'named isotopes, terminal groups, mixed labels and rejection cases.');
