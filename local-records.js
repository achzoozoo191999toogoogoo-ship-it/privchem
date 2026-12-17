import {elements,upgradeIsotope,upgradeSmiles} from './data/elements.js';
import {normalizeNames,installName,plainTerminology} from './name-spelling.js';
import {drawingRecord,restoreSketch} from './drawing-record.js';
import {photonAt,photonCategory,units,fixedWavelength} from './data/photons.js';

// Browser-profile ownership is a local editing guard, not authentication.
// The creator ID is a random public label. No credentials go into a record.
const listKey='privchem.created', profileKey='privchem.creatorId';
const local=r=>Number.isSafeInteger(r?.local)&&r.local>0&&r.fid==null&&!r.catalogEntry;
const atomNames=new Map(elements.map(e=>[e.number,e.name]));
const previousNames=new Map(elements.filter(e=>e.previousSymbol||e.previousName)
  .map(e=>[e.number,e.previousName||'element '+e.number]));
function profile(){
  let id=localStorage.getItem(profileKey);
  if(!id){
    id=crypto.randomUUID();
    localStorage.setItem(profileKey,id);
  }
  return id;
}
function grouped(names,separator){
  const counts=new Map();
  for(const name of names)counts.set(name,(counts.get(name)||0)+1);
  return [...counts].map(([s,n])=>n===1?s:s+' × '+n).join(separator);
}
function updateIsotopes(r){
  const original=r.diagram?.atoms;
  if(!Array.isArray(original))return false;
  const atoms=original.map(upgradeIsotope);
  if(atoms.every((a,i)=>a===original[i]))return false;
  const diagram={...r.diagram,atoms};
  let record,title;
  try{({record,title}=drawingRecord(restoreSketch(diagram)));}catch{return false;}
  // Preserve custom draft titles. Older versions used either the raw
  // isotope formula or a list of element names as the default title.
  const labels=original.map(a=>a.isotopeName||(previousNames.get(a.element)||atomNames.get(a.element))+(a.isotope?'-'+a.isotope:''));
  const oldTitle=grouped([...new Set(labels),...r.diagram.particles?.map(p=>p.name)||[]],';');
  if(!r.name||r.name===oldTitle||r.name===r.formula)r.name=title;
  for(const k of ['aliases','drawingLabels','unknownMass'])r[k]=record[k];
  if(!r.smiles&&!r.structureSmiles)r.formula=record.formula;
  r.diagram=diagram;
  return true;
}
function updateLabels(r){
  const ps=r.diagram?.particles;
  if(!Array.isArray(ps)||!ps.length)return false;
  const names=ps.map(p=>p.name),renamed=new Map();
  let migrated=false;
  for(const p of ps){
    const w=p.wavelength;
    const fixed=fixedWavelength(p.kind);
    if(fixed&&p.category!=='Theoretical rays'){
      p.category='Theoretical rays';
      migrated=true;
    }
    if(fixed&&(fixed.value!==w?.value||fixed.unit!==w?.unit)){
      p.wavelength=fixed;
      migrated=true;
    }
    let name=plainTerminology(p.name);
    if(p.kind==='cosmic-ray')name='cosmic rays';
    if(p.kind==='planck-ray')name='planck rays';
    if(p.kind==='ethereal-ray')name='ethereal rays';
    if(p.kind==='infinite-ray')name='infinite ray';
    if(p.kind==='null-ray')name='null ray';
    if(p.kind==='caloric-ray')name='caloric rays';
    if(p.kind==='n-ray')name='n-rays';
    if(p.kind==='photon'&&w?.value>0&&Object.hasOwn(units,w.unit)){
      name=photonAt(w.value,w.unit).name;
      p.category=photonCategory;
    }
    if(name!==p.name){renamed.set(p.name,name);p.name=name;}
  }
  if(!renamed.size)return migrated;
  // Only replace an exact match for the old generated title.
  const atoms=[...new Set((r.diagram.atoms||[]).map(a=>a.isotopeName||
    atomNames.get(a.element)+(a.isotope?'-'+a.isotope:'')))];
  r.particleNames=ps.map(p=>p.name);
  if(r.name===grouped(atoms.concat(names),';'))r.name=grouped(atoms.concat(r.particleNames),';');
  r.particleComposition=grouped(r.particleNames,'; ');
  if(Array.isArray(r.aliases))r.aliases=r.aliases.map(s=>renamed.get(s)||s);
  return true;
}
function readRows(){
  const rows=JSON.parse(localStorage.getItem(listKey)??'[]');
  if(!Array.isArray(rows))throw Error('Could not read saved structures.');
  return rows;
}
function load(){
  const rows=readRows();
  let owner=localStorage.getItem(profileKey);
  let changed=false;
  for(const r of rows){
    if(!local(r))continue;
    if(r.creatorId==null){r.creatorId=owner||=profile();changed=true;}
    if(r.creatorId===owner&&!r.submissionKey){r.submissionKey=crypto.randomUUID();changed=true;}
    if(r.creatorId===owner){
      for(const key of ['smiles','structureSmiles']){
        const value=upgradeSmiles(r[key]);
        if(value!==r[key]){r[key]=value;changed=true;}
      }
      if(normalizeNames(r))changed=true;
    }
    if(r.creatorId===owner&&updateIsotopes(r))changed=true;
    if(r.creatorId===owner&&updateLabels(r))changed=true;
  }
  if(changed)localStorage.setItem(listKey,JSON.stringify(rows));
  return rows;
}
function allRecords(){
  try{return load();}
  catch{
    // Retain read access if storage is already full during migration.
    try{return readRows();}catch{return [];}
  }
}
export const createdRecords=()=>allRecords().filter(r=>!r.publishedFid);
export const localRecord=id=>allRecords().find(r=>r.local===id);
export function canEdit(record){
  if(!local(record)||record.publishedFid)return false;
  try{
    const id=localStorage.getItem(profileKey);
    return !!id&&record.creatorId===id;
  }catch{return false;}
}
function current(rows,initial){
  if(!canEdit(initial))return null;
  const item=rows.find(r=>r?.local===initial.local);
  if(!canEdit(item)||item.creatorId!==initial.creatorId||
    item.revision!==initial.revision||item.smiles!==initial.smiles||
    JSON.stringify(item.diagram)!==JSON.stringify(initial.diagram))return null;
  return item;
}
export function saveLocal(fields,initial){
  // Read again after editing so unrelated changes in other tabs are retained.
  const rows=load();
  const old=initial==null?null:current(rows,initial);
  if(initial!=null&&(!old||old.name!==initial.name)){
    throw Error('This record changed or belongs to a different browser profile. Reopen it before editing.');
  }
  let id=old?.local??Date.now();
  if(!old)while(rows.some(r=>r?.local===id))id++;
  const item={...fields,local:id,creatorId:profile(),revision:(old?.revision||0)+1,source:'Local record',
    submissionKey:old?.submissionKey||crypto.randomUUID()};
  if(!local(item))throw Error('Public catalog records cannot be edited.');
  if(old)rows.splice(rows.indexOf(old),1);
  rows.unshift(item);
  localStorage.setItem(listKey,JSON.stringify(rows));
  return item;
}
export function checkDraft(record){
  const item=current(load(),record);
  if(!item||!item.submissionKey||item.submissionKey!==record.submissionKey||item.name!==record.name)
    throw Error('This draft changed. Reopen it from Saved before publishing.');
  return item;
}
export function linkDraft(record,fid){
  const rows=load(),item=current(rows,record);
  if(!item||item.submissionKey!==record.submissionKey)return;
  // Preserve the original drawing and let old local links follow the public FID.
  item.publishedFid=fid;
  localStorage.setItem(listKey,JSON.stringify(rows));
}
export function storeName(record,fields){
  const rows=load(),item=current(rows,record);
  if(!item||item.name!==record.name)return null;
  if(item.pubchemNameCid&&!fields.pubchemNameCid)return null;
  installName(item,fields);
  localStorage.setItem(listKey,JSON.stringify(rows));
  return item;
}
