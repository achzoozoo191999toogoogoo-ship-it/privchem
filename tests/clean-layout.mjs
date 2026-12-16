import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {cleanLayout} from '../clean-layout.js';
import {sketchFor} from '../create.js';
import {smilesFor} from '../sketch-smiles.js';
import library from '../data/fragments.js';

const rd=await init();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const withoutPositions=sketch=>({...sketch,atoms:sketch.atoms.map(({x,y,...atom})=>atom)});
function check(sketch){
 const original=structuredClone(sketch);
 const next=cleanLayout(rd,sketch);
 assert.deepEqual(sketch,original);
 assert.deepEqual(withoutPositions(next),withoutPositions(original));
 assert.deepEqual(cleanLayout(rd,next),next);
 for(const atom of next.atoms)assert.ok(Number.isFinite(atom.x)&&Number.isFinite(atom.y));
 return next;
}
function arrange(smiles){
 const sketch=sketchFor(rd,smiles);
 const canonical=smilesFor(rd,sketch);
 for(const a of sketch.atoms){a.x=0;a.y=0;}
 const next=check(sketch);
 assert.equal(smilesFor(rd,next),canonical,smiles);
 return next;
}
function near(x,y){assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);}
for(const [smiles,angle] of [['CCC',120],['C=C=C',180],['CC#N',180],['C#CC',180],['C=C=C=C',180]]){
 const {atoms:[a,b,c]}=arrange(smiles);
 near(distance(a,b),48);near(distance(b,c),48);
 near(distance(a,c),96*Math.sin(angle*Math.PI/360));
}
for(const smiles of ['c1cccc2ccccc12','C1CC2CCCC2C1','CC(=C)CCC#N','[1H][Li]','C1CCCCC1']){
 const {atoms,bonds}=arrange(smiles);
 for(const {a,b} of bonds)near(distance(atoms[a],atoms[b]),48);
}
for(const smiles of ['N->[Cu]<-N','[2H]C(C)OC','[Na+].[Cl-]','C'.repeat(3000),'C1'+'C'.repeat(1000)+'1'])arrange(smiles);
const mixed={
 atoms:[
  {element:120,symbol:'G',charge:1},{element:293,symbol:'Ut',rad:true},
  {symbol:'H',mass:3},{symbol:'O',charge:-1},{symbol:'H'},
  {kind:'photon',symbol:'γ',wavelength:{value:531,unit:'nm'}},
  {kind:'neutron',symbol:'n'},{kind:'neutron',symbol:'n'}
 ].map(a=>({...a,x:42,y:33})),
 bonds:[{a:1,b:0,order:1},{a:2,b:3,order:1},{a:3,b:4,order:1}]
};
const {atoms}=check(mixed);
for(const [k,center] of [['x',260],['y',155]]){
 const coords=atoms.map(a=>a[k]);
 near((Math.min(...coords)+Math.max(...coords))/2,center);
}
for(const [i,a] of atoms.entries())for(const b of atoms.slice(i+1))assert.ok(distance(a,b)>40);
assert.throws(()=>cleanLayout(rd,{...mixed,bonds:[{a:1,b:5,order:1}]}),/unchanged/);
for(const {smiles} of library)arrange(smiles);
console.log('Cleaned all '+library.length+' components, rings, cumulenes, isotope labels, free particles and long chains without changing connectivity.');
