import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import init from '../vendor/rdkit/RDKit_minimal.js';

// Run the actual worker offline using the bundled WASM and OPSIN data.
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
async function request(data){
 let reply;
 self.postMessage=message=>reply=message;
 await self.onmessage({data});
 assert.equal(reply.error,undefined);
 return reply.result;
}
const parse=input=>request({input});
const calculate=smiles=>request({smiles});
function canonical(s){
 const mol=rd.get_mol(s);
 try{return mol.get_smiles();}finally{mol.delete();}
}

async function checked(smiles){
 const result=await calculate(smiles);
 assert.ok(result.systematicName,smiles);
 assert.match(result.systematicNameSource,/OPSIN and RDKit/);
 assert.equal(result.structureLabel,undefined);
 const parsed=await parse(result.systematicName);
 assert.equal(canonical(parsed.smiles),canonical(smiles),result.systematicName);
 return result.systematicName;
}
const linked=await parse('piperidinylpiperidine');
assert.equal(canonical(linked.smiles),'C1CCN(N2CCCCC2)CC1');
assert.equal(await checked(linked.smiles),'1-(piperidin-1-yl)piperidine');
const drawing={
 atoms:Array.from('NCCCCCNCCCCC',(symbol,id)=>({id,symbol,element:symbol==='N'?7:6})),
 bonds:Array.from({length:12},(_,a)=>({a,b:a%6===5?a-5:a+1,order:1})).concat({a:0,b:6,order:1})
};
assert.equal((await request({diagram:drawing})).systematicName,'1-(piperidin-1-yl)piperidine');
const seen=new Set();
for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
 // Create all ordered ring positions independently of the name parser.
 const ring='NCCCCC';
 const smiles=ring[0]+'1'+ring.slice(1,a)+'('+ring.slice(b-1,b)+'2'+ring.slice(b)+ring.slice(0,b-1)+'2)'+ring.slice(a)+'1';
 const locants=[a,b].map(n=>Math.min(n,8-n)).sort();
 const key=canonical(smiles);
 seen.add(key);
 const expected=locants[0]+'-(piperidin-'+locants[1]+'-yl)piperidine';
 assert.equal(await checked(smiles),expected);
 assert.equal(await checked(key),expected);
}
assert.equal(seen.size,10);
for(const name of ['1-[(2R)-piperidin-2-yl]piperidine','(2S)-2-(piperidin-4-yl)piperidine',
 '(2R)-2-[(3S)-piperidin-3-yl]piperidine','(2S)-2-[(3S)-piperidin-3-yl]piperidine',
 '2-[(2S)-piperidin-2-yl]piperidine','(2R)-2-[(2S)-piperidin-2-yl]piperidine']){
 const {smiles}=await parse(name);
 await checked(canonical(smiles));
}
for(const smiles of ['[15N]1(CCCCC1)N2CCCCC2','[NH+]1(CCCCC1)N2CCCCC2','C1CCNCC1.N1CCCCC1',
 'N1(CC=CCC1)N2CCCCC2','N1(CCCCC1)CC2CCNCC2','N1(CCCCC1)C2CCCCC2']){
 const result=await calculate(smiles);
 if(result.systematicName)assert.equal(canonical((await parse(result.systematicName)).smiles),canonical(smiles));
 assert.notEqual(result.systematicName,'1-(piperidin-1-yl)piperidine');
}
console.log('Verified directly linked piperidines at all 36 ordered positions, stereochemistry and near misses.');
