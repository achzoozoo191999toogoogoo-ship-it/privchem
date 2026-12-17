import {recordMatcher,recordTerms} from './record-match.js?v=search1';
import {iupacSpelling} from './name-spelling.js?v=names17';

export const compact=s=>s.toLowerCase().replace(/[^a-z0-9;]/g,'');
const unnumbered=s=>compact(s.replace(/\b\d+[a-z]?(?:,\d+[a-z]?)*-/gi,''));
export function generatedTerms(raw,textOnly){
 const {literal,variants,keys}=recordTerms(raw);
 // Keep the typed spelling even when a modern alias is available.
 const terms=[...new Set(variants.flatMap(v=>[v,iupacSpelling(v)]))];
 if(literal==='tetralone')terms.push('3,4-dihydro-2h-naphthalen-1-one','3,4-dihydro-1h-naphthalen-2-one');
 if(!textOnly&&/^[a-z0-9]+$/.test(literal)&&/[a-z]/.test(literal)&&!keys.includes(literal))keys.push(literal);
 const particleMatch=recordMatcher(raw);
 const matches=(row,repeat=false)=>{
  if(row.smiles.includes(raw)||row.formula.toLowerCase().includes(literal))return true;
  if(row.particleCount&&particleMatch(row))return true;
  const name=row.name.toLowerCase();
  if(terms.some(t=>name.includes(t)))return true;
  if(!keys.length)return false;
  const key=compact(name);
  return keys.some(k=>key.includes(k)||repeat&&unnumbered(name).includes(k));
 };
 return {raw,literal,terms,keys,matches};
}

// A formula query may start in the middle of a count or a two-letter
// element and end partway through another. Only eliminate impossible
// orderings. Both Hill orders are used when there are carbon-free rows.
function formulaPossible(query,symbols){
 if(!/^[a-z0-9]+$/.test(query)||/\d{4}/.test(query))return false;
 const positions=new Set([0]);
 for(const symbol of symbols){
  const e=symbol.toLowerCase();
  for(const p of [...positions]){
   for(let i=0;i<=(p===0?e.length:0);i++){
    let k=p,j=i;
    while(j<e.length&&query[k]===e[j]){j++;k++;}
    if(k===query.length)return true;
    if(j!==e.length)continue;
    while(k<query.length&&query[k]>='0'&&query[k]<='9')k++;
    if(k===query.length)return true;
    positions.add(k);
   }
  }
 }
 return false;
}
const tokens=s=>[...new Set(s.match(/[a-z]+|\d+/gi)||[])];

// Edition 1 and 2. A literal token must occur on a core, a branch or a
// free component. The final substituent may run directly into the root.
// Never use a full-element parser to exclude partial formula matches.
export function plan(index,terms,symbols){
 const {groups,components=[],keys,extras}=index;
 const {raw,literal}=terms;
 const byFormula=formulaPossible(literal,symbols)||components.length>0&&formulaPossible(literal,[...symbols].sort());
 const groupNames=groups.map(g=>compact(g.name)),graphs=groups.map(g=>g.branch);
 const checks=(query,name)=>{
  // A SMILES path cannot cross a branch boundary without parentheses.
  // Preserve the bond, ring and charge tokens so e.g. C#C does not
  // force every carbon-containing graph through the decoder.
  const pieces=name?tokens(query):query.split(/[().]/).filter(Boolean);
  const piecesByComponent=pieces.map(t=>new Set(components.filter(c=>name?compact(c.name).includes(t):c.smiles.includes(t))));
  const make=(root,slots,repeat)=>{
   const required=[];
   for(let j=0;j<pieces.length;j++){
    const word=pieces[j];
    if(root.includes(word)||slots.includes(word)||repeat?.some(s=>s.includes(word)))continue;
    const mask=name?groupNames.map(s=>(s+root).includes(word)):graphs.map(s=>s.includes(word));
    const other=piecesByComponent[j];
    if(!other.size&&!mask.some(Boolean))return null;
    required.push({mask,other});
   }
   return (i,n)=>{
    outer:for(const {mask,other} of required){
     for(let h=0;h<n;h++)if(mask[keys[i*4+h]])continue outer;
     if(other.size&&extras[i].some(c=>other.has(c)))continue;
     return false;
    }
    return true;
   };
  };
  return {make,mixture:piecesByComponent.every(c=>c.size>0)};
 };
 // Empty components, repeated locant separators and consecutive bond
 // operators cannot appear in these dictionaries or at their joins.
 const names=[...new Set([...terms.terms,...terms.keys])].filter(t=>
  /^[a-z0-9,.()[\] ;\-]+$/i.test(t)&&!/(?:;;|,,|\.\.|--)/.test(t)).map(t=>checks(t,true));
 const graph=/^[a-zA-Z0-9\[\]#=+().-]+$/.test(raw)&&!/(?:\.\.|##|==|\+\+|--)/.test(raw)&&checks(raw,false);
 const mixture=byFormula||names.some(n=>n.mixture)||graph?.mixture;
 function core(parent){
  const {name,prefix,locants,parts,repeat}=parent;
  const repeated=repeat&&[0,1].map(n=>index.prefixes[repeat.positions.length+n]+groups[repeat.group].name+unnumbered(name));
  const slots=[prefix,...locants,...(repeat?.positions||[])].join(' ');
  const filters=names.map(t=>t.make(compact(name),slots,repeated)).filter(Boolean);
  if(graph){
   const filter=graph.make(parts.join(''),'');
   if(filter)filters.push(filter);
  }
  if(!filters.length)return null;
  return (i,n)=>filters.some(test=>test(i,n));
 }
 return {core,mixture,byFormula};
}
