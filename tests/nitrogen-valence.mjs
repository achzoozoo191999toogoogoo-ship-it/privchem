import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {resolveNitrogen,checkSketch} from '../structure-check.js';
import {drawingRecord,restoreSketch} from '../drawing-record.js';
import {smilesFor} from '../sketch-smiles.js';
import {cleanLayout} from '../clean-layout.js';

const rd=await init();
const build=(symbols,orders=symbols.map(()=>1),extra={})=>({
 atoms:[{symbol:'N',element:7,...extra},...symbols.map(symbol=>({symbol}))].map((a,i)=>({...a,x:i*20,y:0})),
 bonds:orders.map((order,i)=>({a:0,b:i+1,order}))
});
const charge=sketch=>resolveNitrogen(sketch).atoms[0].charge||0;
for(const [symbols,orders,expected] of [
 [['C','C','C','C'],undefined,'C[N+](C)(C)C'],
 [['H','H','H','H'],undefined,'[NH4+]'],
 [['C','C','C'],[2,1,1],'C=[N+](C)C']
]){
 const original=build(symbols,orders);
 const sketch=resolveNitrogen(original);
 assert.equal(original.atoms[0].charge,undefined);
 assert.equal(charge(sketch),1);
 for(const s of [sketch,cleanLayout(rd,sketch)]){
  const drawing=drawingRecord(s);
  checkSketch(drawing);
  const {record}=drawing;
  assert.equal(record.chargeThirds,3);
  const m=rd.get_mol(smilesFor(rd,drawing));
  try{assert.equal(m.get_smiles(),expected);}finally{m.delete();}
  const restored=restoreSketch(record.diagram);
  assert.equal(charge(restored),1);
  restored.bonds.pop();
  assert.equal(charge(restored),0);
 }
}
const manual=build(['C','C','C','C'],undefined,{charge:1});
manual.bonds.pop();
assert.equal(charge(manual),1);
for(const atom of [{charge:-1},{rad:true},{element:200},{kind:'particle'}]){
 const s=build(['C','C','C','C'],undefined,atom);
 assert.equal(charge(s),atom.charge||0);
}
const excessive=resolveNitrogen(build(['C','C','C','C','C']));
assert.throws(()=>checkSketch(excessive),/bond order total/);
const nitro=build(['C','O','O'],[1,2,2]);
assert.equal(charge(nitro),0);
assert.doesNotThrow(()=>checkSketch(nitro));
const donor=build(['C','C','C','Cu'],[1,1,1,9]);
assert.equal(charge(donor),0);
assert.doesNotThrow(()=>checkSketch(donor));
console.log('Nitrogen auto-charge, explicit and inferred H, coordinate bonds, editing and drawing restoration passed.');
