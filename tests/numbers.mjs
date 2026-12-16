import {strict as assert} from 'node:assert';
import {largeName,largeStructure,largeInfo,largeSketchSmiles,multiplier,shortRingTitle} from '../numbers.js';
import {largeSketch,drawLarge} from '../large-layout.js';
const prefixes=new Set();
for(let n=1;n<=9999;n++)prefixes.add(multiplier(n));
assert.equal(prefixes.size,9999);
for(const [n,word] of [[100,'hecta'],[200,'dicta'],[300,'tricta'],[400,'tetracta'],[1000,'kilia'],[2000,'dilia'],[3000,'trilia']])assert.equal(multiplier(n),word);
for(const [name,formula] of [
 ['hectamethylcyclohectane','C200H400'],['hectane','C100H202'],['dictane','C200H402'],['trictane','C300H602'],['tetractane','C400H802'],
 ['kiliane','C1000H2002'],['dili-2-yne','C2000H3998'],['triliane','C3000H6002'],['cyclohectene','C100H198'],
 ['2,7-difluorohecta-1,4-diene','C100H196F2'],['1-bromo-2-chloro-5-methylcyclohectane','C101H200BrCl'],
 ['hect-1-en-4-yne','C100H196'],['hecta-1,5-dien-7,10-diyne','C100H190'],
 ['2-hectene','C100H200'],['cyclononaliane','C9000H18000'],[multiplier(9999)+'ne','C9999H20000']]){
 const result=largeStructure(name);
 assert(result,name);
 if(name==='hectamethylcyclohectane')assert.match(result.note,/one methyl/);
 const info=largeInfo(result.smiles);
 if(name==='hectamethylcyclohectane')assert.equal(shortRingTitle(info.name),name);
 assert.equal(info.formula,formula);
 const sketch=largeSketch(info);
 assert.equal(sketch.atoms.length,info.heavyAtoms);
 assert.equal(sketch.bonds.length,info.heavyAtoms-1+info.rings);
 for(const {a,b} of sketch.bonds){
  const p=sketch.atoms[a],q=sketch.atoms[b];
  assert(Math.abs(Math.hypot(p.x-q.x,p.y-q.y)-48)<.0001);
 }
 assert.equal(largeName(null,largeSketchSmiles(sketch)),info.name);
 assert.equal(largeName(null,largeStructure(info.name).smiles),info.name);
 const canvas={getContext:()=>new Proxy({},{get:()=>()=>{}}),setAttribute(){}};
 assert.equal(drawLarge(canvas,info),info);
 sketch.atoms[0].mass=13;
 assert.equal(largeSketchSmiles(sketch),null);
 console.log(name,formula,'ok');
}
for(const bad of ['100-hectene','hecta-1,2-diyne','1,1,1-trimethylcyclohectane','0-hectyne','hectamethylcyclodictane','hecta-1,2-triene'])assert.equal(largeStructure(bad),null,bad);
