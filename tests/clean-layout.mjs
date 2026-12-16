import assert from 'node:assert/strict';
import init from '../vendor/rdkit/RDKit_minimal.js';
import {cleanLayout} from '../clean-layout.js';
import {prepareDepiction,depictionSVG} from '../depiction.js';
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
const gridError=angle=>Math.abs(angle-30*Math.round(angle/30));
function svgAngles(mol,rotate){
 const svg=mol.get_svg_with_highlights(JSON.stringify({width:700,height:300,rotate}));
 const paths=svg.matchAll(/class='bond-[^']*' d='M ([\d.]+),([\d.]+) L ([\d.]+),([\d.]+)/g);
 return [...paths].map(([,x,y,u,v])=>Math.atan2(y-v,u-x)*180/Math.PI);
}
// Both atom orders of 1-methyl-2-(2-methylpropyl)cyclohexane previously
// rendered 5.87 degrees off the grid in the preview, even after cleanup.
const cyclohexanes=['CC1CCCCC1CC(C)C','CC(C)CC1CCCCC1C'];
for(const s of [...cyclohexanes,'CC(=C)CCC#N','CCCC','C=C=C','c1cccc2ccccc12']){
 const mol=rd.get_mol(s);
 try{
  const initial=svgAngles(mol,0);
  const {degrees}=prepareDepiction(mol);
  const final=svgAngles(mol,degrees);
  assert.ok(final.length>=mol.get_num_bonds());
  assert.ok(final.every(a=>gridError(a)<.3),s+' '+final);
  if(cyclohexanes.includes(s)){
   assert.ok(initial.every(a=>gridError(a)>5));
   assert.ok(final.some(a=>Math.abs(Math.abs(a)-90)<.1));
  }
 }finally{mol.delete();}
 const {atoms,bonds}=arrange(s);
 for(const {a,b} of bonds){
  const angle=Math.atan2(atoms[b].y-atoms[a].y,atoms[b].x-atoms[a].x)*180/Math.PI;
  assert.ok(gridError(angle)<.001,s+' '+angle);
 }
}
// The pentagonal bridge should not distort the planar fused hexagons.
// Check the actual SVG as well as the imported and cleaned drawings.
for(const s of ['c1cc2c3c(cccc3c1)CC2','C1CC2=C3C1=CC=CC3=CC4=CC=CC=C24','c1ccc2c3c4c(cccc4cc2c1)CC3']){
 const mol=rd.get_mol(s);
 try{
  const original=mol.get_smiles();
  const {xy,customCoords}=prepareDepiction(mol);
  assert.ok(customCoords);
  const graph=JSON.parse(mol.get_json()).molecules[0];
  const {atomRings,aromaticAtoms}=graph.extensions.find(e=>e.atomRings);
  const bridge=xy.filter((p,i)=>!aromaticAtoms.includes(i));
  near(bridge[0].y,bridge[1].y);near(bridge[0].x,-bridge[1].x);
  const hex=atomRings.filter(r=>r.length===6);
  for(const ring of hex){
   near(ring.reduce((y,i)=>y+xy[i].y,0)/6,24);
   for(let i=0;i<3;i++)near(distance(xy[ring[i]],xy[ring[i+3]]),96);
  }
  for(const {atoms:[a,b]} of graph.bonds)near(distance(xy[a],xy[b]),48);
  for(const {atoms} of [sketchFor(rd,s),arrange(s)]){
   for(const [i,p] of xy.entries())for(const axis of ['x','y'])
    near(p[axis]-xy[0][axis],atoms[i][axis]-atoms[0][axis]);
  }
  const svg=depictionSVG(rd,mol,{width:740,height:510});
  const paths=svg.matchAll(/class='bond-(\d+) [^']*' d='M ([\d.]+),([\d.]+) L ([\d.]+),([\d.]+)/g);
  const checked=new Set();
  for(const [,id,x,y,u,v] of paths){
   const [a,b]=graph.bonds[id].atoms.map(i=>xy[i]);
   const error=Math.abs((u-x)*(b.y-a.y)-(v-y)*(b.x-a.x))/48;
   assert.ok(error<.2,'SVG bridge orientation differs from editor '+s);
   checked.add(id);
  }
  assert.equal(checked.size,graph.bonds.length);
  assert.equal(mol.get_smiles(),original);
 }finally{mol.delete();}
}
// FID 10317803: keep the hexagon and linker on the grid and the two
// rings nearly level, independent of the input's atom numbering.
const mixedRings=['O=C1N=C(C(=O)NCc2cccc(Cl)c2)CS1','Clc1cccc(CNC(=O)C2=NC(=O)SC2)c1','O=C(NCc1cccc(Cl)c1)C1=NC(=O)SC1'];
for(const s of mixedRings){
 const mol=rd.get_mol(s);
 try{
  const {xy,degrees}=prepareDepiction(mol);
  const graph=JSON.parse(mol.get_json()).molecules[0];
  const rings=graph.extensions.find(e=>e.atomRings).atomRings;
  const hex=rings.find(r=>r.length===6),pent=rings.find(r=>r.length===5);
  for(const points of [xy,arrange(s).atoms]){
   const center=(r,k)=>r.reduce((sum,i)=>sum+points[i][k],0)/r.length;
   assert.ok(center(hex,'x')<center(pent,'x'));
   assert.ok(Math.abs(center(hex,'y')-center(pent,'y'))<5);
   for(const {atoms:[a,b]} of graph.bonds){
    const dx=points[b].x-points[a].x,dy=points[b].y-points[a].y;
    near(Math.hypot(dx,dy),48);
    if(!pent.includes(a)&&!pent.includes(b))assert.ok(gridError(Math.atan2(dy,dx)*180/Math.PI)<.001);
   }
  }
  const svg=mol.get_svg_with_highlights(JSON.stringify({width:740,height:510,rotate:degrees}));
  const paths=svg.matchAll(/class='bond-(\d+) [^']*' d='M ([\d.]+),[\d.]+ L ([\d.]+),/g);
  const vertical=new Set();
  for(const [,i,x,u] of paths){
   if(graph.bonds[i].atoms.every(a=>hex.includes(a))&&Math.abs(x-u)<.2)vertical.add(i);
  }
  assert.equal(vertical.size,2,'Expected vertical sides on the hexagon');
 }finally{mol.delete();}
}
for(const s of [...mixedRings,'C[C@H](O)Cl','F/C=C\\F','C/C=C/C','C1CCCC1','C1CC2CCCC2C1','[2H]C(C)OC',
 'Cc1cc2c3c(cccc3c1)CC2','C1CC2C3C(CCCC3C1)CC2','c1cc2c3c(cccc3c1)CC2.O']){
 const mol=rd.get_mol(s);
 try{
  const original=mol.get_smiles();
  mol.set_new_coords();
  const before=JSON.parse(mol.get_json()).molecules[0].conformers[0].coords;
  const {xy,customCoords}=prepareDepiction(mol);
  assert.ok(!customCoords);
  if(s==='C1CC2CCCC2C1')near(xy[2].x,xy[6].x);
  assert.equal(mol.get_smiles(),original);
  // Rigid motion preserves all pair distances, including the diagonals
  // of five-membered rings whose angles must stay off the 30-degree grid.
  for(const [i,[x,y]] of before.entries())for(let j=0;j<i;j++)
   near(distance(xy[i],xy[j]),32*Math.hypot(x-before[j][0],y-before[j][1]));
 }finally{mol.delete();}
}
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
