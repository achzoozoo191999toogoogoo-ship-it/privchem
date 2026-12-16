import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {elements} from '../data/elements.js';
import {porphyrinCore} from '../porphyrin-core.js';
import {porphyrinSmiles,porphyrinName} from '../porphyrin.js';

const rd=await init();
function inspect(s,fn){
 if(!s)return null;
 const mol=rd.get_mol(s);
 if(!mol)return null;
 try{
  const {defaults,molecules:[data]}=JSON.parse(mol.get_json());
  const atoms=data.atoms.map(a=>{
   const t={...defaults.atom,...a};
   return {el:elements[t.z-1].symbol,h:t.impHs,charge:t.chg,iso:t.isotope};
  });
  const bonds=data.bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??defaults.bond.bo}));
  const rings=data.extensions.find(x=>x.atomRings)?.atomRings||[];
  return fn(mol,{atoms,bonds,rings});
 }finally{mol.delete();}
}
// Reference OPSIN outputs for the two parent structures.
const examples=new Map([
 ['porphyrin','C12=CC=C(N1)C=C1C=CC(=N1)C=C1C=CC(N1)=CC=1C=CC(N1)=C2'],
 ['2-methylporphyrin','CC1=C2NC(=C1)C=C1C=CC(=N1)C=C1C=CC(N1)=CC=1C=CC(N1)=C2']
]);
const tools={elements,inspect,parse:s=>examples.get(s)};
for(const [parent,plain] of examples){
 assert.deepEqual(inspect(plain,(_,g)=>porphyrinCore(g).metals),[]);
 const name='[μ-'+parent+'ato-κN21:κN23]dicopper(Cu–Cu)';
 const s=porphyrinSmiles(name,tools);
 assert.ok(s);
 assert.equal(inspect(s,(_,g)=>porphyrinCore(g).metals.length),2);
 assert.equal(inspect(s,(m,g)=>porphyrinName(m,g,tools)),name);
 assert.equal(porphyrinSmiles(name.replace('Cu–Cu','Fe–Fe'),tools),null);
 assert.equal(inspect(s+'.O',(_,g)=>porphyrinCore(g)),null);
}
console.log('Porphyrin numbering, metal bridge, round trips and rejection checks passed');
