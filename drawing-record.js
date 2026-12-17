import {elements,unknownMass as lacksMass} from './data/elements.js';
import {elementNumber,isotopeName,symbolFor} from './species.js';

const names=new Map(elements.map(e=>[e.number,e.name]));
const countText=(xs,sep='; ')=>{
 const counts=new Map();
 for(const x of xs)counts.set(x,(counts.get(x)||0)+1);
 return Array.from(counts,([name,n])=>n===1?name:name+' × '+n).join(sep);
};
export function chargeLabel(n){
 if(!Number.isFinite(n))return 'Unspecified';
 const sign=n<0?'−':n>0?'+':'';
 return sign+(n%3?Math.abs(n)+'/3':Math.abs(n)/3);
}

// Particle vertices have positions but never participate in the chemical graph.
export function drawingRecord(sketch){
 const diagram={atoms:[],particles:[],bonds:[]},atoms=[],map=new Map();
 const aliases=new Set(),labels=[],particleNames=[],inventory=new Map();
 let thirds=0,fictional=false,unknownMass=false;
 sketch.atoms.forEach((v,index)=>{
  const point={id:index+1,x:(v.x-260)/52,y:(155-v.y)/52,symbol:v.symbol};
  if(v.kind){
   const particle={...point,kind:v.kind,name:v.name,category:v.category,chargeThirds:v.chargeThirds};
   if(v.wavelength)particle.wavelength={...v.wavelength};
   diagram.particles.push(particle);
   particleNames.push(v.name);aliases.add(v.name);aliases.add(v.symbol);
   thirds=thirds==null||v.chargeThirds==null?null:thirds+v.chargeThirds;
   return;
  }
  const element=elementNumber(v),isotope=v.mass||0;
  const name=v.isotopeName||(isotope?isotopeName(element,isotope):null);
  const label=name||(isotope?names.get(element)+'-'+isotope:names.get(element));
  const atom={...point,element,charge:v.charge||0,isotope};
  if(element===7&&v.autoCharge&&atom.charge===1)atom.autoCharge=true;
  if(name)atom.isotopeName=name;
  if(v.rad)atom.radical=1;
  diagram.atoms.push(atom);map.set(index,atoms.length);
  atoms.push(v);
  if(thirds!=null)thirds+=3*atom.charge;
  fictional ||= element>118;
  unknownMass ||= lacksMass(element,isotope);
  aliases.add(label);aliases.add(names.get(element));
  if(isotope)aliases.add(names.get(element)+'-'+isotope);
  if(name||element>118)labels.push(label+' ('+symbolFor(v)+')');
  const key=element+':'+(name||isotope);
  const row=inventory.get(key)||{symbol:symbolFor(v),count:0};
  row.count++;inventory.set(key,row);
 });
 const bonds=sketch.bonds.map(({a,b,order})=>{
  if(!map.has(a)||!map.has(b))throw Error('Free particles cannot form bonds.');
  diagram.bonds.push(order===9?{a:a+1,b:b+1,order:1,style:'dative'}:{a:a+1,b:b+1,order});
  return {a:map.get(a),b:map.get(b),order};
 });
 const formula=Array.from(inventory.values(),v=>v.symbol+(v.count>1?v.count:'')).join(' ');
 const particleComposition=countText(particleNames);
 const drawingLabels=countText(labels);
 const title=countText([...inventory.keys()].map(k=>{
  const [n,label]=k.split(':');
  return label==='0'?names.get(+n):/^\d+$/.test(label)?names.get(+n)+'-'+label:label;
 }).concat(particleNames),';');
 const record={diagram,chemistrySource:'drawing',aliases:[...aliases],chargeThirds:thirds,
  chargeKnown:thirds!=null,charge:thirds==null?null:thirds/3,formula,smiles:''};
 if(unknownMass)record.unknownMass=true;
 if(drawingLabels)record.drawingLabels=drawingLabels;
 if(particleNames.length)Object.assign(record,{particleNames,particleComposition,particleCount:particleNames.length});
 return {record,atoms,bonds,fictional,title};
}

export function restoreSketch(diagram){
 const atoms=[],bonds=[],ids=new Map();
 const point=v=>({symbol:v.symbol,x:260+52*v.x,y:155-52*v.y});
 for(const a of diagram.atoms||[]){
  ids.set(a.id,atoms.length);
  atoms.push({...point(a),element:a.element,charge:a.charge||0,mass:a.isotope||0,isotopeName:a.isotopeName,rad:!!a.radical,
    ...(a.autoCharge&&a.element===7&&a.charge===1?{autoCharge:true}:{})});
 }
 for(const p of diagram.particles||[]){
  atoms.push({...point(p),kind:p.kind,name:p.wavelength?p.name:p.name.toLowerCase(),category:p.category,chargeThirds:p.chargeThirds,wavelength:p.wavelength});
 }
 for(const b of diagram.bonds||[]){
  if(!ids.has(b.a)||!ids.has(b.b)||![1,2,3].includes(b.order)||b.style&&!['single','double','triple','dative'].includes(b.style)){
   throw Error('The editor cannot preserve these bond annotations.');
  }
  bonds.push({a:ids.get(b.a),b:ids.get(b.b),order:b.style==='dative'?9:b.order});
 }
 return {atoms,bonds};
}
