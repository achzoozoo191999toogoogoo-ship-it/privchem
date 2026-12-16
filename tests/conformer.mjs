import assert from 'node:assert/strict';
import {conformers} from '../conformer.js';

function chain(n){
 const points=Array.from({length:n},(_,i)=>({i,x:1.26*i,y:(i%2)*.84,z:0,num:6,links:[]}));
 const bonds=[];
 function link(i,j,order=1){
  const a=points[i],b=points[j];
  a.links.push({to:b,order});b.links.push({to:a,order});
  bonds.push({a,b,order});
 }
 for(let i=1;i<n;i++)link(i-1,i);
 return {points,bonds,link};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const coords=model=>model.points.map(({x,y,z})=>({x,y,z}));
const model=chain(7),original=coords(model);
const variants=conformers(model);
assert.deepEqual(variants[0],original);
assert.deepEqual(coords(model),original);
assert.ok(variants.length>1&&variants.length<=10);
assert.deepEqual(conformers(model),variants);
for(const [index,xyz] of variants.entries()){
 for(let i=0;i<xyz.length;i++)for(let j=0;j<i;j++){
  const d=distance(xyz[i],xyz[j]);
  if(i-j<=2)assert.ok(Math.abs(d-distance(original[i],original[j]))<1e-9);
  else assert.ok(d>=2.32);
 }
 for(const prev of variants.slice(0,index)){
  assert.ok(xyz.some((p,i)=>xyz.some((q,j)=>Math.abs(distance(p,q)-distance(prev[i],prev[j]))>.22)));
 }
}
const ring=chain(6);ring.link(5,0);
const amide=chain(4);amide.points[0].num=8;amide.points[2].num=7;
amide.bonds[0].order=amide.points[0].links[0].order=amide.points[1].links[0].order=2;
const alkene=chain(4);alkene.bonds[1].order=2;
const terminal=chain(4);terminal.points[0].num=1;
const linear=chain(4);linear.points.forEach(p=>p.y=0);
for(const rigid of [ring,amide,alkene,terminal,linear,chain(2),chain(300)]){
 assert.deepEqual(conformers(rigid),[coords(rigid)]);
}
assert.equal(conformers(chain(25)).length,10);
// Both alternative torsions place the outer heavy atoms too close together.
const crowded=chain(4);
crowded.points.forEach((p,i)=>{p.x=i<2?0:1.54;p.y=[1.4,0,0,-1.4][i];});
assert.equal(conformers(crowded).length,1);
console.log('Conformers preserve input, bond lengths and angles, exclude rigid groups and avoid collisions.');
