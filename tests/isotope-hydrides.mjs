import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {elements,isotopes} from '../data/elements.js';
import {isotopeHydrideName,parseIsotopeHydride} from '../isotope-hydrides.js';

const rd=await init();
const read=text=>parseIsotopeHydride(text,rd);
const write=data=>isotopeHydrideName(data,rd);
const examples=[
 ['[1H][Li]','protiolithium'],
 ['[Na][2H]','deuteriosodium'],
 ['[1H][Mg][2H]','deuterioprotiomagnesium'],
 ['[1H][Mg][H]','hydridoprotiomagnesium'],
 ['[2H][Mg][2H]','dideuteriomagnesium'],
 ['[1H][Al]([1H])[3H]','diprotiotritioaluminium'],
 ['[3H][Cs]','tritiocaesium'],
 ['[5H]Cl','pentiochlorine'],
 ['[10H][7Li]','decio(7Li)lithium'],
 ['[18BeH2]','glucinium dihydride'],
 ['[H][18Be][H]','glucinium dihydride'],
 ['[18BeH]','glucinium monohydride'],
 ['[189ScH3]','gadenium trihydride'],
 ['[55ClH]','muriatine monohydride'],
 ['[2H][18BeH]','deuteriohydridoglucinium'],
 ['[3H][18Be]','tritioglucinium'],
 ['[1H][119Nb]','protiocolumbium'],
 ['[7H][189Sc]','heptiogadenium'],
 ['[1H][285Og]','protiogeigeron']
];
for(const [smiles,name] of examples){
 assert.equal(write({smiles}),name,smiles);
 const molecule=rd.get_mol(smiles);
 try{assert.equal(read(name)?.smiles,molecule.get_smiles(),name);}
 finally{molecule.delete();}
}
assert.deepEqual(read('ProtioDeuterioMagnesium'),read('deuterioprotiomagnesium'));
assert.deepEqual(read('Glucinium hydride'),{smiles:'[18BeH2]'});
assert.equal(write({diagram:{atoms:[{element:4,isotope:18,id:9},{element:1,id:2},{element:1,id:8}],
 bonds:[{a:2,b:9,order:1},{a:9,b:8,order:1}]}}),'glucinium dihydride');
for(const entry of isotopes.filter(e=>e.number>118)){
 const name=entry.name+' trihydride';
 assert.equal(write(read(name)),name);
}
assert.equal(read('protio(⁷Li)lithium').smiles,'[1H][7Li]');
assert.equal(write(read('tritioasechinon')),'tritioaeschinon');
for(const name of ['diprotioiron','trideuterioiron','tetratritioiron','tetriolithium','pentiolithium',
 'hexiolithium','heptiolithium','octiolithium','enneiolithium','deciolithium']){
 assert.equal(write(read(name)),name);
}
const sketch={atoms:[{id:14,element:1,isotope:1},{id:8,element:3}],bonds:[{a:8,b:14,order:1}]};
assert.equal(write({diagram:sketch}),'protiolithium');
for(const entry of [...elements,...isotopes].filter(e=>e.number>118)){
 const name='dideuterioprotio'+entry.name;
 const {diagram}=read(name);
 assert.equal(diagram.atoms[0].element,entry.number,name);
 assert.equal(diagram.atoms[0].isotope,entry.mass||0,name);
 assert.deepEqual(diagram.atoms.slice(1).map(a=>a.isotope),[2,2,1],name);
 diagram.atoms.reverse();
 for(const edge of diagram.bonds)[edge.a,edge.b]=[edge.b,edge.a];
 assert.equal(write({diagram}),name);
}
// Do not steal parent hydrides, erase a charge, or invent a bond.
for(const smiles of ['[18Be]','[18BeH+]','[9BeH2]','[18BeH]Cl','[2H]O[2H]','[1H]N','[1H]C','[2H][1H]','[H][Li]','[11H][Li]',
 '[1H][Li+]','[1H-].[Li+]','[2H][Na].O','[1H][Li]Cl','[1H]->[Li]']){
 assert.equal(write({smiles}),null,smiles);
}
for(const text of ['glucinium trihydride','beryllium hydride','glucinium','glucinium dihydride ion',
 'dideuteriooxidane','deuteriooxygen','protiomethane','hydridolithium',
 'protio(7Na)lithium','protio(65537Li)lithium','protioniton','trideuterioberyllium',
 'protiolithium chloride','protioprotioiron','[1H][Li]','',undefined]){
 assert.equal(read(text),null,text);
}
for(const change of [{order:2},{style:'dative'},{stereo:1},{b:8},{a:42}]){
 assert.equal(write({diagram:{...sketch,bonds:[{...sketch.bonds[0],...change}]}}),null);
}
const mixed=read('dideuteriogalileum');
mixed.diagram.bonds[1]={...mixed.diagram.bonds[0]};
assert.equal(write(mixed),null);
console.log('Labelled terminal hydrogens round-trip on metals, named isotopes and all fictional centres.');
