import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {elements} from '../data/elements.js';
import {piperazineCandidates} from '../piperazine.js';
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
const parse=name=>opsin.parseToSmiles(name)||null;
function inspect(s,fn){
  const m=s&&rd.get_mol(s);
  try{return m?fn(m):null;}finally{m?.delete();}
}
const canonical=s=>inspect(s,m=>m.get_smiles());
function graph(s){
 return inspect(s,m=>{
  const {defaults,molecules:[g]}=JSON.parse(m.get_json());
  const atoms=g.atoms.map(a=>{
   const t={...defaults.atom,...a};
   return {el:elements[t.z-1].symbol,charge:t.chg,h:t.impHs,iso:t.isotope||undefined,rad:t.nRad};
  });
  const bonds=g.bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??defaults.bond.bo}));
  const rings=g.extensions.find(x=>x.atomRings)?.atomRings||[];
  for(const [i,value] of JSON.parse(m.get_stereo_tags()).CIP_atoms||[])if(/^\([RS]\)$/.test(value))atoms[i].cip=value[1];
  return {atoms,bonds,rings};
 });
}

const examples=[
 ['propylquinolinecarbonylpiperazinecarboxylate','2-propyl-2-(quinoline-2-carbonyl)piperazine-1-carboxylate'],
 ['propylmethylpiperazinecarboxylate','2-methyl-2-propylpiperazine-1-carboxylate'],
 ['propylpiperazinecarboxylate','propyl piperazine-1-carboxylate'],
 ...['ethyl 2-methylpiperazine-1-carboxylate','4-ethyl-2-propylpiperazine-1-carboxylic acid',
    'piperazine-1-carboxylate','2-(quinoline-4-carbonyl)piperazine-1-carboxylate',
    '2-(isoquinoline-1-carbonyl)piperazine-1-carboxylate','2-benzoylpiperazine-1-carboxylate',
    '4-acetyl-3,3-dimethylpiperazine-1-carboxylate','(2R)-2-methylpiperazine-1-carboxylate',
    '2-(pyridine-3-carbonyl)piperazine-1-carboxylate','2-ethyl-2-methylpiperazine-1-carboxamide',
    '2-(quinoline-7-carbonyl)piperazine-1-carboxylate'].map(name=>[name,name])
];
for(const [input,expected] of examples){
 const smiles=parse(input),canonicalSMILES=canonical(smiles);
 assert.ok(canonicalSMILES,input);
 for(const s of [smiles,canonicalSMILES]){
  const [result]=piperazineCandidates(graph(s));
  assert.equal(result,expected);
  assert.equal(canonical(parse(result)),canonicalSMILES);
 }
}
for(const s of ['O=C([O-])N1CCCCC1','O=C([O-])N1CCOCC1','[13CH3]C1CNCCN1C(=O)[O-]','n1ccncc1']){
 assert.deepEqual([...piperazineCandidates(graph(s))],[]);
}
console.log('Verified',examples.length,'piperazine names and their ring locants through OPSIN and RDKit.');
