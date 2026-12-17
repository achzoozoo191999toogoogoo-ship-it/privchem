import {modernName,opsinMetalName,ringAliases,acidAlias} from './modern-names.js?v=names21';
import {termAliases} from './pubchem-terms.js?v=names21';
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {photonAt,units,photons} from './data/photons.js?v=rays4';
import {alkylName} from './fictional-alkyl.js?v=names10';
export {modernName};
// Normalize words, never particle symbols, user titles or SMILES. Keep
// the angstrom unit intact and handle the traditional oe spelling first.
export function plainTerminology(text){
  if(typeof text!=='string'||!/[\u00c0-\u024f\u0300-\u036f\u1e00-\u1eff]/.test(text))return text;
  return text.normalize('NFC').replace(/(?:\p{Script=Latin}\p{M}*)+/gu,word=>{
    if(word==='Å')return word;
    return word.replace(/röntgen/gi,w=>w[0]+(w[1]==='Ö'?'OE':'oe')+w.slice(2))
      .normalize('NFD').replace(/\p{M}/gu,'');
  });
}
export function searchNames(value){
  const modern=modernName(plainTerminology(value));
  const legacy=modern.replace(/(\d{1,2})([+-])(?=[,)])/g,(text,n,sign,i)=>/[a-z]\([\d+,-]*$/i.test(modern.slice(0,i))?sign+n:text);
  return [...new Set([value,modern,acidAlias(modern),opsinMetalName(modern),legacy,...ringAliases(modern),...termAliases(modern)])];
}
const atomByNumber=new Map(elements.map(e=>[e.number,e]));
const labels=new Map(),isotopeNames=new Map();
for(const {number,mass,name,formerNumber} of isotopes){
  const parent=atomByNumber.get(number);
  labels.set(mass+parent.symbol,name);
  isotopeNames.set(parent.name+'-'+mass,name);
  if(formerNumber)isotopeNames.set(parent.name+'-'+formerNumber,name);
}
export function isotopeLabel({massNumber,element}){
  const label=massNumber+element;
  return labels.has(label)?labels.get(label)+' ('+label+')':label;
}
const lightNames=new Set(photons.map(p=>p.name));
function lightTerm(term){
  const cleaned=term.replace(/^(infrared|ultraviolet) rays(?= \(|$)/,'$1 light')
    .replace(/^n-ray$/,'n-rays').replace(/^caloric ray$/,'caloric rays');
  const match=cleaned.match(/^(.+?) \(([\d.e+\-]+) ([^ )]+)\)$/i);
  if(!match||!lightNames.has(match[1])||!Object.hasOwn(units,match[3])||!(+match[2]>0)||!Number.isFinite(+match[2]))return cleaned;
  return photonAt(+match[2],match[3]).name;
}
// Apply the site's spelling to calculated names only. Keep submitted titles.
export function iupacSpelling(value){
  if(typeof value!=='string')return value;
  return plainTerminology(value).replace(/aluminum|cesium/gi,word=>word.toLowerCase()==='cesium'?'caesium':'aluminium');
}
export function normalizeNames(record,diagram=record.diagram){
  let changed=false;
  // Old drafts may contain a connectivity summary. Discard that cache
  // and let the calculator retry from the actual drawing or SMILES.
  if(record.structureLabel){
    if(record.name===record.structureLabel)record.name=record.systematicName||record.componentName||record.formula||'';
    delete record.structureLabel;
    delete record.namingVersion;
    changed=true;
  }
  // Update generated labels by atomic number. Never reinterpret a saved
  // element 174 drawing as the new Yb-187 isotope with its old name.
  const atoms=record.diagram?.atoms;
  if(Array.isArray(atoms)){
    for(const z of new Set(atoms.map(a=>a.element))){
      const entry=atomByNumber.get(z);
      if(!entry?.previousName&&!entry?.previousSymbol)continue;
      if(entry.previousName&&atoms.some(a=>a.isotopeName===entry.previousName))continue;
      const oldName=entry.previousName||'element '+z;
      for(const field of ['systematicName','componentName','name']){
        const before=record[field];
        if(typeof before!=='string'||!before.includes(oldName))continue;
        const next=before.split(';').map(s=>s===oldName?entry.name:s).join(';');
        if(before!==next){record[field]=next;changed=true;}
      }
      if(Array.isArray(record.aliases)&&record.aliases.includes(oldName)){
        record.aliases=record.aliases.map(a=>a===oldName?entry.name:a);
        changed=true;
      }
      const label=oldName+' ('+(entry.previousSymbol||entry.symbol)+')';
      if(record.drawingLabels?.includes(label)){
        record.drawingLabels=record.drawingLabels.replaceAll(label,entry.name+' ('+entry.symbol+')');
        changed=true;
      }
    }
  }
  const legacy=record.systematicName;
  if(legacy&&(/submitted name|composition only/i.test(record.systematicNameSource)||
      /\[unnamed molecule\b|^not available\b|^unknown molecule\b|\d+ × [a-z]/i.test(legacy))){
    delete record.systematicName;
    delete record.systematicNameSource;
    delete record.pubchemNameCid;
    delete record.namingVersion;
    changed=true;
  }
  // Earlier drafts stored an element inventory in the calculated-name slot.
  // Clear only that fallback so opening the record reruns graph naming.
  const old=record.componentName;
  if(old&&(/composition only/i.test(record.componentNameSource)||old.includes(' · ')||/\b\d+ × [a-z]/i.test(old))){
    if(record.name===old&&record.formula)record.name=record.formula;
    delete record.componentName;
    delete record.componentNameSource;
    delete record.namingVersion;
    changed=true;
  }
  // A custom wavelength can round to the same text as a preset. Regenerate
  // from the saved quantity before interpreting a rounded label as input.
  const waves=new Map();
  for(const p of Array.isArray(diagram?.particles)?diagram.particles:[]){
    const w=p?.wavelength;
    if(!Number.isFinite(w?.value)||w.value<=0||!Object.hasOwn(units,w.unit))continue;
    const label=photonAt(w.value,w.unit).name;
    waves.set(p.name,label);
    waves.set(label,label);
  }
  for(const key of ['systematicName','componentName']){
    const before=record[key];
    if(typeof before!=='string')continue;
    const bare=key==='componentName'&&Array.isArray(record.diagram?.atoms)&&Array.isArray(record.diagram.bonds)&&alkylName(record.diagram);
    const parts=bare?[bare,...(record.diagram.particles||[]).map(p=>p.name)].sort():before.split(';');
    const terms=parts.map(term=>isotopeNames.get(term)||waves.get(term)||lightTerm(term)).join(';');
    const after=modernName(iupacSpelling(terms))
      .replace(/\bukrainium-1434\b/gi,'ukrainium-311').replace(/\bvaticanium-4271\b/gi,'vaticanium-300')
      .replace(/\b1434Uk\b/g,'311Uk').replace(/\b4271Va\b/g,'300Va');
    if(before===after)continue;
    if(record.name===before)record.name=after;
    record[key]=after;
    changed=true;
  }
  return changed;
}
export function installName(record,fields){
  // The systematic, PrivChem and composition fields are mutually exclusive.
  for(const key of ['systematicName','systematicNameSource','pubchemNameCid','componentName','componentNameSource','structureLabel','composition','namingVersion']){
    delete record[key];
  }
  Object.assign(record,fields);
}
