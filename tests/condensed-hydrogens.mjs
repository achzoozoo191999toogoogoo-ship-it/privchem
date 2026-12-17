import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {depictionSVG} from '../depiction.js';
import {drawDiagram} from '../diagram.js';
import {drawLarge} from '../large-layout.js';
import {smilesFor} from '../sketch-smiles.js';
import {drawingRecord} from '../drawing-record.js';
import {cleanLayout} from '../clean-layout.js';
import {setHideCarbon} from '../display-options.js';

const rd=await init();
function labels(smiles){
 const mol=rd.get_mol(smiles);
 try{
  const before=mol.get_smiles();
  const svg=depictionSVG(rd,mol,{noFreetype:true,width:640,height:360});
  if(mol.get_num_bonds())assert.match(svg,/class='bond-/);
  assert.equal(mol.get_smiles(),before);
  const items=[];
  for(const [,index,text] of svg.matchAll(/class='atom-(\d+)'[^>]*>(.)<\/text>/g)){
   items[index]=(items[index]||'')+text;
  }
  return items;
 }finally{mol.delete();}
}
assert.deepEqual(labels('[H]N([H])[H]'),['NH3']);
assert.deepEqual(labels('[NH4+]'),['NH4+']);
assert.deepEqual(labels('CCC'),['H3C','CH2','CH3']);
assert.deepEqual(labels('c1ccccc1'),Array(6).fill('CH'));
assert.equal(labels('C[13CH2]C')[1],'13CH2');
assert.equal(labels('C[CH-]C')[1],'CH-');
assert.equal(labels('C[C@H](F)O')[1],'CH');
assert.deepEqual(labels('[2H]C([H])([H])O'),['2H','CH2','OH']);
assert.deepEqual(labels('[H][H]'),['H','H']);
assert.deepEqual(labels('[H-]'),['H-']);

const text=[];
const ctx=new Proxy({fillText:t=>text.push(t),measureText:t=>({width:t.length*10})},
 {get:(obj,key)=>obj[key]??(()=>{})});
const canvas={clientWidth:700,clientHeight:360,getContext:()=>ctx,setAttribute(){}};
const diagram={
 atoms:[{symbol:'C'},{symbol:'C'},{symbol:'N'},{symbol:'H'},{symbol:'H',isotope:2},
  {symbol:'H',charge:1},{symbol:'H'},{symbol:'C',hydrogens:0},{symbol:'N',charge:1}]
  .map((v,id)=>({...v,id,x:id*48,y:0})),
 bonds:[{a:0,b:1},{a:1,b:2},{a:2,b:3},{a:1,b:4}]
};
const copy=structuredClone(diagram);
drawDiagram(canvas,diagram);
assert.deepEqual(diagram,copy);
assert.deepEqual(text,['CH₃','CH','NH₂','²H','H⁺','H','C','NH₄⁺']);
text.length=0;
drawLarge(canvas,{branches:[[],[],[],[],['Cl']],bonds:[1,1,2,1]});
assert.deepEqual(text,['CH₃','CH₂','CH','CH','CH₂','Cl']);
// Preview runs Clean layout on a copy. The hydrogens still belong to the
// atoms in drawing order, including an isolated isotope and an explicit H.
const sketch={
 atoms:[{symbol:'Be',mass:18},{symbol:'N'},{symbol:'H'},{symbol:'C'},{symbol:'O'}]
  .map(v=>({...v,x:0,y:0})),
 bonds:[{a:1,b:2,order:1},{a:1,b:3,order:1},{a:3,b:4,order:1}]
};
const original=structuredClone(sketch),hydrogens=[];
const smiles=smilesFor(rd,drawingRecord(sketch),hydrogens);
assert.ok(smiles.includes('[18BeH2]'));
assert.deepEqual(hydrogens,[2,1,0,2,1]);
const cleaned=drawingRecord(cleanLayout(rd,sketch));
assert.equal(smilesFor(rd,cleaned),smiles);
assert.deepEqual(sketch,original);
const snapshot=structuredClone(cleaned.record.diagram);
text.length=0;
drawDiagram(canvas,cleaned.record.diagram,cleaned.title,hydrogens);
assert.deepEqual(text,['¹⁸BeH₂','NH₂','CH₂','OH']);
assert.deepEqual(cleaned.record.diagram,snapshot);
// Skeletal mode drops ordinary CH groups. Bonds, standalone methane and
// labelled carbons remain meaningful, including when explicit H folds away.
setHideCarbon(true);
assert.deepEqual(labels('CCC'),[]);
assert.deepEqual(labels('c1ccccc1'),[]);
assert.deepEqual(labels('C.CC'),['CH4']);
assert.equal(labels('C[13CH2]C')[1],'13CH2');
assert.equal(labels('C[CH-]C')[1],'CH-');
assert.equal(labels('[CH2]C')[0],'CH2');
assert.equal(labels('CO')[1],'OH');
text.length=0;
drawDiagram(canvas,diagram);
assert.deepEqual(text,['NH₂','²H','H⁺','H','C','NH₄⁺']);
assert.deepEqual(diagram,copy);
text.length=0;
drawDiagram(canvas,{
 atoms:[{symbol:'C',isotope:13},{symbol:'C',charge:-1},{symbol:'C',radical:1},{symbol:'C'},{symbol:'H'}]
  .map((v,id)=>({...v,id,x:id*48,y:0})),
 bonds:[{a:0,b:1},{a:1,b:2},{a:3,b:4}]
});
assert.deepEqual(text,['¹³CH₃','CH⁻','CH₂·','CH₄']);
text.length=0;
drawLarge(canvas,{branches:[[],[],[],[],['Cl']],bonds:[1,1,2,1]});
assert.deepEqual(text,['Cl']);
assert.equal(labels('C=C=C')[1],'C');
text.length=0;
drawLarge(canvas,{branches:[[],[],[]],bonds:[2,2]});
assert.deepEqual(text,['C']);
text.length=0;
drawDiagram(canvas,{
 atoms:[0,1,2].map(id=>({symbol:'C',id,x:id*48,y:0})),
 bonds:[{a:0,b:1,order:2},{a:1,b:2,style:'double'}]
});
assert.deepEqual(text,['C']);
setHideCarbon(false);
assert.deepEqual(labels('CCC'),['H3C','CH2','CH3']);
console.log('Condensed 2D hydrogen labels passed.');
