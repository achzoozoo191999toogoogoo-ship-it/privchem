// Molfile exchange lets RDKit handle implicit hydrogens, aromaticity and ring closures.
import {largeSketchSmiles} from './numbers.js';
export function smilesFor(rd,{atoms,bonds},hydrogens) {
  const large=atoms.length>=100&&largeSketchSmiles({atoms,bonds});
  if(large)return large;
  const lines=['PrivChem','     RDKit          2D','','  0  0  0  0  0  0  0  0  0  0999 V3000'];
  const row = (...tokens)=>lines.push('M  V30 '+tokens.join(' '));
  row('BEGIN CTAB');
  row('COUNTS',atoms.length,bonds.length,0,0,0);
  row('BEGIN ATOM');
  atoms.forEach(({symbol,x,y,charge,mass,rad},index)=>{
    const flags=[];
    if(charge) flags.push('CHG='+charge);
    if(mass) flags.push('MASS='+mass);
    if(rad) flags.push('RAD=2');
    if(symbol==='H' && !bonds.some(b=>b.a===index || b.b===index)) flags.push('VAL=-1');
    row(index+1,symbol,x/30,-y/30,0,0,...flags);
  });
  row('END ATOM');
  if (bonds.length) {
    row('BEGIN BOND');
    // Drawings do not encode E/Z. Keep it unspecified so RDKit does not
    // assign stereochemistry from the layout of macrocycles such as corrin.
    bonds.forEach(({a,b,order},index)=>row(index+1,order,a+1,b+1,...(order===2?['CFG=2']:[])));
    row('END BOND');
  }
  row('END CTAB');
  const mol = rd.get_mol(lines.join('\n')+'\nM  END\n');
  try {
    if(!mol?.is_valid()) throw Error('Check valences, charges and bond orders.');
    // Read these before serializing. Canonical SMILES can change atom order
    // and explicit hydrogens have to stay distinct from implicit counts.
    if(hydrogens){
      const {molecules,defaults}=JSON.parse(mol.get_json());
      if(molecules[0].atoms.length===atoms.length){
        for(const atom of molecules[0].atoms)hydrogens.push(atom.impHs??defaults.atom.impHs??0);
      }
    }
    return mol.get_smiles();
  } finally {mol?.delete();}
}
