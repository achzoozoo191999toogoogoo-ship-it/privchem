// Local exact-match keys. Names, display coordinates and formula are not
// identifiers. Never treat two null keys as a match.
import {elements,upgradeIsotope,upgradeSmiles} from './data/elements.js?v=isotopes5';
import {photons,wavelengthKey} from './data/photons.js?v=rays4';
import {largeInfo,largeSketchSmiles} from './numbers.js';
import {smilesFor} from './sketch-smiles.js?v=names10';

const byNumber=new Map(elements.map(e=>[e.number,e.symbol]));
const bySymbol=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e.number]));
const presets=new Map(photons.map(p=>[p.id,p.wavelength]));
const token=/\[[^\]]+\]|Cl|Br|[BCNOPSFIbcnops]/g;
// The browser build of RDKit can exhaust the WASM stack on long paths.
// Handle multi-thousand-atom chains and single rings with the iterative
// backbone parser. Fail closed on other huge, unverified graphs.
const wasmDepth=384;
function backboneKey(s){
 const info=largeInfo(s);
 if(!info||info.heavyAtoms<100)return null;
 return 'l:'+JSON.stringify([info.ring,info.bonds,info.branches.map(b=>b.sort().join(''))]);
}

export function smilesIdentity(rd,smiles){
 if(typeof smiles!=='string')return null;
 const raw=smiles.trim();
 if(!raw||/[\s|*]/.test(raw))return null;
 // Atom-map numbers describe a correspondence, not different chemistry.
 const s=raw.includes('[')?upgradeSmiles(raw).replace(/:\d+\]/g,']'):raw;
 if(s.length>=100){
  const large=backboneKey(s);
  if(large)return large;
  if(s.length>wasmDepth&&(s.match(token)||[]).length>wasmDepth)return null;
 }
 // Prevent loss of identity when integer fields would wrap in RDKit.
 if(s.includes('[')&&([...s.matchAll(/\[(\d{5,})/g)].some(m=>+m[1]>65535)
   ||[...s.matchAll(/[+-](\d{3,})\]/g)].some(m=>+m[1]>127)))return null;
 let mol;
 try{
  mol=rd.get_mol(s);
  if(!mol?.is_valid()||!mol.get_num_atoms())return null;
  const canonical=mol.get_smiles();
  if(!canonical)return null;
  // Explicit H or redundant bracket notation may have hidden a long chain.
  return (canonical.length>=100&&backboneKey(canonical))||'s:'+canonical;
 }catch{return null;}
 finally{mol?.delete();}
}

// Dummy atoms give RDKit an unconstrained graph to canonicalize. A sorted
// dictionary preserves every original atom label outside the molfile, even
// for fictional elements with reused symbols. No substitute leaves this file.
function fictionalKey(rd,atoms,bonds){
 const labels=atoms.map(a=>JSON.stringify([a.element,a.mass,a.charge,a.rad,a.hydrogens??null]));
 const table=[...new Set(labels)].sort();
 const indices=new Map(table.map((label,i)=>[label,i+1]));
 const vertices=labels.map(label=>({symbol:'R',mass:indices.get(label),x:0,y:0}));
 const graph=smilesFor(rd,{atoms:vertices,bonds});
 if(!graph||graph.match(/\[\d+\*\]/g)?.length!==atoms.length)return null;
 return 'f:'+JSON.stringify([table,graph]);
}

function diagramKey(rd,vertices,edges){
 const ids=new Map(),atoms=[],bonds=[],seen=new Set();
 let fictional=false;
 for(const input of vertices){
  const a=upgradeIsotope(input);
  if(a.id==null||ids.has(a.id)||a.stereo)return null;
  ids.set(a.id,atoms.length);
  const element=a.element??bySymbol.get(a.symbol),symbol=byNumber.get(element);
  const charge=a.charge??0,mass=a.isotope??0,rad=a.radical??0;
  if(!symbol||!Number.isSafeInteger(mass)||mass<0||!Number.isSafeInteger(charge)||
     ![0,1,false,true].includes(rad))return null;
  fictional||=element>118;
  // No E/Z inference from drawing positions. Explicit SMILES stereochemistry
  // takes precedence whenever the record contains the chemical graph.
  atoms.push({symbol,element,mass,charge,rad:!!rad,hydrogens:a.hydrogens,x:0,y:0});
 }
 for(const edge of edges){
  const a=ids.get(edge.a),b=ids.get(edge.b);
  if(a==null||b==null||a===b||edge.stereo)return null;
  const pair=Math.min(a,b)+':'+Math.max(a,b);
  if(seen.has(pair))return null;
  seen.add(pair);
  const expected={single:1,double:2,triple:3,aromatic:1.5,dative:1};
  const order=edge.order??expected[edge.style]??1;
  if(![1,2,3,1.5,9].includes(order)||edge.style&&expected[edge.style]!==order)return null;
  bonds.push({a,b,order:edge.style==='dative'?9:order===1.5?4:order});
 }
 if(atoms.length>wasmDepth){
  if(fictional)return null;
  const large=largeSketchSmiles({atoms,bonds});
  return large?backboneKey(large):null;
 }
 if(fictional)return fictionalKey(rd,atoms,bonds);
 if(atoms.some(a=>a.mass>65535||Math.abs(a.charge)>127))return null;
 return smilesIdentity(rd,smilesFor(rd,{atoms,bonds}));
}

function particleKey(p){
 const kind=p.kind;
 if(typeof kind!=='string'||!kind)return null;
 const wave=p.wavelength??presets.get(kind);
 if(!wave)return kind;
 if(kind==='planck-ray'||kind==='ethereal-ray'||kind==='infinite-ray')return kind;
 if(kind!=='photon'&&!presets.has(kind))return null;
 const length=wavelengthKey(wave);
 return length?'photon:'+length:null;
}

// Older records occasionally stored an empty array as {} or omitted it.
function list(value){
 if(value==null||typeof value==='object'&&!Object.keys(value).length)return [];
 return Array.isArray(value)?value:null;
}
export function identity(rd,record){
 if(!record||record.diagramInvalid)return null;
 const s=record.smiles||record.structureSmiles;
 if(!record.diagram)return record.particleCount||record.particleNames?.length?null:smilesIdentity(rd,s);
 try{
  const diagram=record.diagram;
  const atoms=list(diagram.atoms),bonds=list(diagram.bonds),particles=list(diagram.particles);
  if(!atoms||!bonds||!particles||(!atoms.length&&bonds.length))return null;
  if(!particles.length&&(record.particleCount||record.particleNames?.length))return null;
  const free=particles.map(particleKey);
  if(free.some(p=>!p))return null;
  let key=null;
  if(s&&!atoms.some(a=>a.element>118))key=smilesIdentity(rd,s);
  else if(atoms.length)key=diagramKey(rd,atoms,bonds);
  if(!key&&(s||atoms.length))return null;
  return free.length?'p:'+JSON.stringify([key,free.sort()]):key;
 }catch{return null;}
}
