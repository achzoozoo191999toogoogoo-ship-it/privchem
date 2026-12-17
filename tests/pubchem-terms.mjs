import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {pubchemTerms,termAliases} from '../pubchem-terms.js';

// Exercise the actual import path, which handles metal states and HAt before OPSIN.
const rd=await init();
globalThis.self=globalThis;
globalThis.location=new URL('../naming-worker.js',import.meta.url);
const asset=path=>readFileSync(new URL(path,location));
globalThis.fetch=async path=>new Response(asset(path));
globalThis.importScripts=path=>{
 if(path.endsWith('RDKit_minimal.js'))globalThis.initRDKitModule=async()=>rd;
 else runInThisContext(asset(path).toString());
};
await import('../naming-worker.js');
function canonical(smiles){
 const mol=rd.get_mol(smiles);
 try{return mol.get_smiles();}finally{mol?.delete();}
}
async function parse(input){
 let reply;
 self.postMessage=message=>reply=message;
 await self.onmessage({data:{input}});
 assert.ok(reply.result?.smiles,input);
 return canonical(reply.result.smiles);
}

// Representative PubChem IUPACName and SMILES pairs. Check both directions,
// including implicit hydrogens, ionic fragments and labelled central atoms.
const pairs=[
 ['ammonia','azane','N'],
 ['ammonium','azanium','[NH4+]'],
 ['water','oxidane','O'],
 ['hydronium','oxidanium','[OH3+]'],
 ['hydroxylammonium','hydroxyazanium','[NH3+]O'],
 ['hydrazinium','aminoazanium','[NH3+]N'],
 ['methylammonium','methylazanium','C[NH3+]'],
 ['tetramethylammonium','tetramethylazanium','C[N+](C)(C)C'],
 ['N-ethylethanaminium','diethylazanium','CC[NH2+]CC'],
 ['phosphonium','phosphanium','[PH4+]'],
 ['hydrogen sulfide','sulfane','S'],
 ['hydrogensulfide(1−)','sulfanide','[SH-]'],
 ['hydrogen fluoride','fluorane','F'],
 ['hydrogen chloride','chlorane','Cl'],
 ['hydrogen bromide','bromane','Br'],
 ['hydrogen iodide','iodane','I'],
 ['hydrogen astatide','astatane','[AtH]'],
 ['trihydridobismuth(3+)','bismuthane','[BiH3]'],
 ['tetrahydridolead(4+)','plumbane','[PbH4]'],
 ['sodium tetrahydroborate','sodium boranuide','[Na+].[BH4-]'],
 ['dihydrogen','molecular hydrogen','[H][H]'],
 ['dinitrogen','molecular nitrogen','N#N'],
 ['dioxygen','molecular oxygen','O=O'],
 ['ammonium chloride','azanium chloride','[NH4+].[Cl-]'],
 ['ammonium nitrate','azanium nitrate','[NH4+].[O-][N+](=O)[O-]'],
 ['ammonium acetate','azanium acetate','[NH4+].CC(=O)[O-]'],
 ['ammonium hydroxide','azanium hydroxide','[NH4+].[OH-]'],
 ['ammonium bisulfate','azanium hydrogen sulfate','[NH4+].OS(=O)(=O)[O-]'],
 ['ammonium hydrogencarbonate','azanium hydrogen carbonate','[NH4+].OC(=O)[O-]'],
 ['ammonium dihydrogenphosphate','azanium dihydrogen phosphate','[NH4+].OP(=O)(O)[O-]'],
 ['(¹⁵N)ammonium','(¹⁵N)azanium','[15NH4+]'],
 ['(18O)water','(18O)oxidane','[18OH2]'],
 ['ammonia;water;water','azane;oxidane;oxidane','N.O.O']
];
for(const [older,next,smiles] of pairs){
 assert.equal(pubchemTerms(older),next);
 assert.equal(pubchemTerms(next),next);
 assert.ok(termAliases(next).includes(older),older);
 assert.ok(termAliases(older).includes(next),next);
 for(const name of [next,...termAliases(next)])assert.equal(await parse(name),canonical(smiles),name);
}

assert.equal(pubchemTerms('Water;  AMMONIUM CHLORIDE ;neutron'),'oxidane;  azanium chloride ;neutron');
assert.equal(pubchemTerms('ammonium;ammonium;chloride;chloride'),'azanium;azanium;chloride;chloride');
assert.equal(pubchemTerms('platinum(1-);glucinium dihydride;ammonia'),'platinum(1-);glucinium dihydride;azane');
for(const name of [
 undefined,null,'','hydrogen','oxygen','nitrogen','hydrogen peroxide','phosphoric acid',
 'diammonium sulfate','diazanium;sulfate','triammonium phosphate','ammonium hydrogen phosphate',
 'ammonia monohydrate','tetramethylammoniumyl','dimethylaminomethane','trimethylphosphine',
 '3-azaniumylpropanoate','2-amino-3-hydroxypropanoic acid','(2H3)water','(²H₂)water',
 'dideuteriooxidane','(¹⁵N)tetramethylammonium','[15NH4+]','hydrogen tennesside',
 'aluminium tribunsenide','caesium(1+)','oxalyl diastatide','acetyl chloride','formic acid'
]){
 assert.equal(pubchemTerms(name),name);
 assert.deepEqual(termAliases(name),[]);
}
console.log(pairs.length+' PubChem terms and their aliases preserve structures, charge and isotopes.');
