import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {acylHalideName,parseAcylHalide,halides} from '../acyl-halides.js';

const rd=await init();
const parse=name=>parseAcylHalide(name,rd);
const describe=value=>acylHalideName(typeof value==='string'?{smiles:value}:value,rd);
let checked=0;
for(const [z,ending] of halides){
 for(const parent of ['formyl','acetyl','benzoyl','propanoyl','decanoyl','2-methylpropanoyl',
  'prop-2-enoyl','2-methylprop-2-enoyl','cyclopropanecarbonyl','cyclohexanecarbonyl',
  'carbonyl di','oxalyl di','propanedioyl di','butanedioyl di']){
  const di=parent.endsWith(' di');
  const name=parent+(di?'':' ')+ending;
  const result=parse(name);
  assert.ok(result,name);
  const ref=parse(parent+(di?'':' ')+'fluoride');
  assert.equal(describe(result),name);
  if(z<=118)assert.ok(result.smiles&&!result.diagram);
  else{
   assert.ok(result.diagram&&!result.smiles);
   assert.equal(result.diagram.atoms.filter(a=>a.element===z).length,di?2:1);
   assert.ok(result.diagram.atoms.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)));
  }
  // Use independently reordered, renumbered, Kekulé-bonded drawings.
  const m=rd.get_mol(ref.smiles);
  const {atoms,bonds}=JSON.parse(m.get_json()).molecules[0];
  m.delete();
  const id=i=>17*(i+2);
  const diagram={atoms:atoms.map((a,i)=>({id:id(i),element:a.z===9?z:a.z??6})).reverse(),
   bonds:bonds.map(({atoms:[a,b],bo})=>({a:id(b),b:id(a),order:bo??1})).reverse(),particles:[]};
  assert.equal(describe({diagram}),name);
  checked++;
 }
}
assert.equal(describe('FC(=O)C(F)=O'),'oxalyl difluoride');
assert.equal(describe('[At]C(=O)C([At])=O'),'oxalyl diastatide');
assert.equal(describe(parse('ethanedioyl dibunsenide')),'oxalyl dibunsenide');
assert.equal(describe(parse('ETHANOYL   PHILIPPIDE')),'acetyl philippide');
assert.equal(describe(parse('methanoyl tennesside')),'formyl tennesside');
assert.equal(describe(parse('hectanoyl chloride')),'hectanoyl chloride');
assert.equal(describe('CC(C)C(=O)Br'),'2-methylpropanoyl bromide');
for(const name of ['oxalyl philippide','oxalyl trifluoride','acetyl dichloride',
 'carbonyl chloride','oxalyl difluoride;argon','unknown fluoride'])assert.equal(parse(name),null);
for(const s of ['O=C(F)C(=O)Cl','O=C(F)C(F)O','[18F]C(=O)C(=O)F','O=[C]Cl','CC(=O)[Cl-]',
 'O=C(Cl)C(=O)Cl.[Cl-]','[2H]C(=O)F','ClC(=O)O','O=C([At])C([Ts])=O','O=C[CH2]F'])
 assert.equal(describe(s),'',s);
for(const change of [{charge:1},{isotope:271},{radical:1},{element:225}]){
 const {diagram}=parse('oxalyl dibunsenide');
 Object.assign(diagram.atoms.find(a=>a.element===171),change);
 assert.equal(describe({diagram}),'');
}
console.log('Verified',checked,'acyl halides in both directions and excluded mixed, labelled and non-neutral near matches.');
