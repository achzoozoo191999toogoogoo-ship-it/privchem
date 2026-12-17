import {iupacSpelling,searchNames} from './name-spelling.js?v=names17';

const fold=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-');
export const compactName=value=>iupacSpelling(fold(value)).replace(/[^\p{L}\p{N}]/gu,'');
const strings=values=>values.filter(value=>typeof value==='string'&&value.length);
const array=values=>Array.isArray(values)?values:[];
function names(r){
 const fields=[r.name,r.title,r.archivedTitle,r.systematicName,r.componentName,r.structureLabel,
  r.particleComposition,r.drawingLabels,...array(r.aliases),...array(r.particleNames)];
 // Some older drawings stored labels on the diagram without an alias list.
 for(const particle of array(r.diagram?.particles))fields.push(particle?.name,particle?.symbol);
 if(!r.aliases?.length)for(const atom of array(r.diagram?.atoms))fields.push(atom?.isotopeName);
 return strings(fields);
}
export function recordFields(r){
 return strings([...names(r),r.formula,r.inchiKey,r.inchi]);
}

// Test literal text before trying alternate names. Do not strip chemistry
// operators, charge signs or wildcards into accidental one-letter queries.
export function recordTerms(query){
 const raw=String(query??'').trim();
 const literal=fold(raw);
 const variants=[...new Set(searchNames(raw).map(fold).filter(Boolean))];
 const keys=[...new Set(variants.filter(s=>/^[\p{L}\s]+(?:-[\p{L}\s]+)*$/u.test(s))
  .map(compactName).filter(Boolean))];
 return {raw,literal,variants,keys};
}
export function recordMatcher(query){
 const {raw,literal,variants,keys}=recordTerms(query);
 if(!raw)return ()=>true;
 const number=literal.match(/^(fid[\s:#-]*)?(\d+|\d{1,3}(?:,\d{3})+)$/);
 const id=number?Number(number[2].replaceAll(',','')):null;
 if(number?.[1])return r=>r.fid===id;
 return r=>{
  if(id!==null&&(r.fid===id||r.local===id))return true;
  // Lowercasing a SMILES string can change the graph (C versus c).
  if([r.smiles,r.originalSmiles,r.structureSmiles].some(s=>typeof s==='string'&&s.includes(raw)))return true;
  if([r.formula,r.inchiKey,r.inchi].some(s=>s&&fold(s).includes(literal)))return true;
  if(r.formula&&fold(r.formula).replace(/\s+/g,'').includes(literal))return true;
  return names(r).some(s=>{
   const value=fold(s);
   if(variants.some(term=>value.includes(term)))return true;
   if(!keys.length)return false;
   return value.split(';').some(component=>{
    const key=compactName(component);
    return keys.some(term=>key.includes(term));
   });
  });
 };
}
