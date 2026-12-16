import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {coordinationName,coordinationSmiles} from '../coordination.js';
import {modernName,opsinMetalName} from '../modern-names.js';

const rd=await init();
const examples=[
 ['[Pt-]','platinum(-I)','platinum(1-)'],
 ['[Pt+]','platinum(I)','platinum(1+)'],
 ['[Pt+].[Cl-]','platinum(I) chloride','platinum(1+) chloride'],
 ['[Pt]Cl','chloridoplatinum(I)','chloridoplatinum(1+)'],
 ['[Cu+2].[O-]S(=O)(=O)[O-]','copper(II) sulfate','copper(2+) sulfate'],
 ['[Co+3](<-N)(<-N)(<-N)(<-N)(<-N)<-N','hexaamminecobalt(III)','hexaamminecobalt(3+)'],
 ['Cl[Pt@SP1](Cl)(<-[NH3])<-[NH3]','cis-diamminedichloridoplatinum(II)','cis-diamminedichloridoplatinum(2+)'],
 ['[Fe-4](C#N)(C#N)(C#N)(C#N)(C#N)C#N.[K+].[K+].[K+].[K+]','potassium hexacyanidoferrate(II)','potassium hexacyanidoferrate(2+)'],
 ['[O+]#[C-]->[Ni](<-[C-]#[O+])(<-[C-]#[O+])<-[C-]#[O+]','tetracarbonylnickel(0)','tetracarbonylnickel(0)'],
 ['[O+]#[C-]->[Co-](<-[C-]#[O+])(<-[C-]#[O+])<-[C-]#[O+]','tetracarbonylcobaltate(-I)','tetracarbonylcobaltate(1-)']
];
for(const [smiles,before,after] of examples){
 assert.equal(modernName(before),after);
 const old=after.replace(/(\d)([+-])\)/g,'$2$1)');
 assert.equal(modernName(old),after);
 assert.equal(coordinationSmiles(rd,old),coordinationSmiles(rd,after));
 assert.equal(modernName(after),after);
 assert.equal(opsinMetalName(after),before);
 assert.equal(coordinationName(rd,smiles),after);
 const m=rd.get_mol(smiles);
 try{
  for(const name of [before,after])assert.equal(coordinationSmiles(rd,name),m.get_smiles(),name);
 }finally{m.delete();}
}
assert.equal(modernName('iron(II,III) oxide;Platinum (iv)'),'iron(2+,3+) oxide;Platinum(4+)');
assert.equal(modernName('tetracarbonylcobaltate(−I)'),'tetracarbonylcobaltate(1-)');
assert.equal(modernName('bis(ethane-1,2-diamine)copper(II)'),'bis(ethane-1,2-diamine)copper(2+)');
assert.equal(modernName('(195Pt)platinum(IV);newtonium(II)'),'(195Pt)platinum(4+);newtonium(2+)');
for(const name of [null,undefined,'(I)','(2R,3S)-butane-2,3-diol','(13C)methane','(2H)pyran',
 'platinum(2)','gold(IIIa)','(I)benzene','biotin(I)','hydrogen(I)','ethane(IV)','iron(IIII)','iron(13C)']){
 assert.equal(modernName(name),name);
 assert.equal(opsinMetalName(name),name);
}
assert.equal(coordinationSmiles(rd,'platinum(9+)'),null);
console.log(examples.length+' ions, salts and complexes round-tripped from Roman and signed oxidation states.');
