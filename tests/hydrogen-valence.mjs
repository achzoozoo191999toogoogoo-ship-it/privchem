import assert from 'node:assert/strict';
import {checkSketch} from '../structure-check.js';

const H=(charge=0)=>({element:1,symbol:'H',charge});
const edge=(a,b,order=1)=>({a,b,order});
const triangle=[edge(0,1),edge(1,2),edge(2,0)];
const check=(atoms,bonds)=>checkSketch({atoms,bonds});
const separate=[H(1),H(1),H(1)];
assert.throws(()=>check(separate,triangle),/Three H⁺ ions.*\+3.*no electrons.*Erase all three.*H₃⁺.*\+1.*two electrons.*three-center/);
assert.throws(()=>check([H(),H(1),H()],triangle),/^Error: H₃⁺.*\+1.*two electrons.*three-center.*three single bonds/);
assert.throws(()=>check([H(),H(),...separate],[edge(0,1),edge(3,2),edge(4,2),edge(4,3)]),/Three H⁺ ions/);
assert.doesNotThrow(()=>check(separate,[]));
assert.doesNotThrow(()=>check([H(),H()],[edge(0,1)]));
assert.doesNotThrow(()=>check([{symbol:'O'},H(),H()],[edge(0,1),edge(0,2)]));
for(const [atoms,bonds] of [
  [[H(),H(),H()],triangle],
  [separate,triangle.slice(0,2)],
  [separate,[edge(0,1),edge(1,2,2),edge(2,0)]],
  [[H(1),H(),{symbol:'O'}],triangle],
  [[...separate,{symbol:'O'}],[...triangle,edge(2,3)]],
  [[H(),{symbol:'C'}],[edge(0,1,2)]]
])assert.throws(()=>check(atoms,bonds),/bond order total/);
assert.throws(()=>check(separate,[...triangle,edge(1,0)]),/already share a bond/);
console.log('Hydrogen triangles, isolated ions and ordinary bond validation passed.');
