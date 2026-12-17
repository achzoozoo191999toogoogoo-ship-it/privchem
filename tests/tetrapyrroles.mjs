import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import library from '../data/fragments.js';
import {readFragment,lookupFragment} from '../fragment-names.js';
import {sketchFor} from '../create.js';
import {smilesFor} from '../sketch-smiles.js';
import {checkSketch} from '../structure-check.js';
import {drawingRecord,restoreSketch} from '../drawing-record.js';

const rd=await init();
// Independent parent SMILES emitted by the local OPSIN bundle.
for(const [name,formula,atoms,bonds,parent] of [
  ['porphyrin','C20H14N4',24,28,'C12=CC=C(N1)C=C1C=CC(=N1)C=C1C=CC(N1)=CC=1C=CC(N1)=C2'],
  ['corrin','C19H22N4',23,27,'C12CCC(=N1)C=C1CCC(=N1)C=C1CCC(=N1)C=C1CCC2N1']
]){
  const entry=library.find(item=>item.name===name);
  assert.equal(entry.category,'Tetrapyrroles');
  for(const alias of [name,...entry.aliases])assert.equal(readFragment(alias.toUpperCase()),entry.smiles);
  const mol=rd.get_mol(parent);
  try{
    assert.equal(mol.get_smiles(),entry.smiles);
    assert.equal(mol.get_inchi().split('/')[1],formula);
  }finally{mol.delete();}
  const preferred=name==='porphyrin'?'21,23-dihydroporphyrin':name;
  assert.equal(lookupFragment(rd,parent).systematicName,preferred);
  assert.equal(readFragment(preferred),entry.smiles);
  const drawing=sketchFor(rd,entry.smiles);
  checkSketch(drawing);
  assert.equal(drawing.atoms.length,atoms);
  assert.equal(drawing.bonds.length,bonds);
  const {record}=drawingRecord(drawing);
  const restored=restoreSketch(record.diagram);
  for(const atom of restored.atoms)atom.x*=-1;
  const smiles=smilesFor(rd,restored);
  assert.equal(smiles,entry.smiles);
  assert.equal(lookupFragment(rd,smiles).systematicName,preferred);
}
// The editor may import unspecified double bonds but must never silently
// discard explicit E/Z descriptors.
assert.equal(smilesFor(rd,sketchFor(rd,'CC=CC')),'CC=CC');
assert.throws(()=>sketchFor(rd,'C/C=C/C'),/stereochemistry/);
console.log('Porphyrin and corrin templates, aliases, connectivity and drawing round trips passed.');
