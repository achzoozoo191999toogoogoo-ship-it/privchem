// PrivChem extensions, not official substituent names or assumed valence states.
// A supported -anyl prefix represents a single terminal atom. Verify each
// substitution by reconstructing the original atom, position and bond.
// Use an absent halogen as a reversible label while naming the parent structure.
// No proxy atom, formula or molecular weight is returned to the caller.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {modernName,signedState} from './modern-names.js?v=names10';
import {halides} from './acyl-halides.js?v=names18';

const byNumber=new Map(elements.map(e=>[e.number,e]));
const bySymbol=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e]));
const names=new Map(),prefixes=new Map(),byIdentity=new Map();
const labels=[['iodo',53],['bromo',35],['chloro',17],['fluoro',9]];
const stem=name=>name.replace(/(?:ium|um|ine|on)$/,'');
const key=(number,mass)=>number+':'+(mass||0);
const nameKey=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[‐‑–−]/g,'-');
function register(element,iso){
  const name=iso?.name||element.name;
  const base=stem(name);
  const entry={...element,name,mass:iso?.mass||0,isotopeName:iso?.name,prefix:base+(element.number===1?'io':'anyl')};
  names.set(nameKey(name),entry);
  if(!iso)for(const alias of element.aliases||[])names.set(nameKey(alias),entry);
  // Keep the old numbered placeholders searchable. Former symbols can
  // now belong to different elements, so never infer identity from them.
  if(!iso&&element.number>118)names.set('element '+element.number,entry);
  // All elements can occur on their own. Keep standard parent atoms out
  // of the proxy substitution table used for fictional end groups.
  if(!iso&&element.number<85)return;
  if(iso){
    // Always retain the element identity, even for a fictional isotope.
    // ¹⁸⁹Sc, [189Sc], Sc-189 and scandium-189 refer to the same atom.
    const code=iso.mass+element.symbol;
    for(const alias of [element.name+'-'+iso.mass,element.symbol+'-'+iso.mass,
        code,'['+code+']','^'+code,iso.formerSymbol,...iso.aliases||[]]){
      if(alias)names.set(nameKey(alias),entry);
    }
  }
  if(!iso||iso.mass)byIdentity.set(key(entry.number,entry.mass),entry);
  // RDKit rejects the single-bond model for radon, so keep it standalone.
  if(!name.includes(' ')&&element.number!==86){
    prefixes.set(entry.prefix,entry);
    for(const alias of (iso||element).aliases||[]){
      if(/^[a-z]{4,}$/i.test(alias))prefixes.set(stem(nameKey(alias))+(element.number===1?'io':'anyl'),entry);
    }
    // Preserve the two older PrivChem spelling aliases.
    if(!iso&&(element.number===117||element.number===118))prefixes.set(base+'io',entry);
  }
}
for(const e of elements)register(e);
for(const iso of isotopes)register(byNumber.get(iso.number),iso);
const pattern=new RegExp([...prefixes.keys()].sort((a,b)=>b.length-a.length).join('|'),'gi');
const token=e=>'['+(e.mass||'')+e.symbol+']';
// OPSIN treats several historical names as ordinary elements, notably
// columbium as niobium. Supply the isotope explicitly inside longer names.
const expansions=new Map(isotopes.filter(i=>i.fictional).map(({number,mass,name})=>{
  const e=byNumber.get(number);
  return [name,'('+mass+e.symbol+')'+e.name];
}));
const embedded=new RegExp('(?:'+[...expansions.keys()].join('|')+')\\b','gi');
export function expandIsotopeNames(input){
  return input.replace(embedded,n=>expansions.get(n.toLowerCase()));
}
// H–H needs a separate rule: replacing both hydrogens by placeholders
// would name an interhalogen instead of a hydrogen isotopologue.
const hydrogenPairs=new Map();
const hydrogen=[{name:'hydrogen',symbol:'H'},...isotopes.filter(i=>i.number===1).map(i=>names.get(i.name))];
for(const [i,a] of hydrogen.entries()){
  for(const b of hydrogen.slice(i||1)){
    const title=a===b?'di'+a.name:a.name+' '+stem(b.name)+'ide';
    hydrogenPairs.set(title,token(a)+token(b));
  }
}
const vertex=(e,id,x,y)=>({id,x,y,symbol:e.symbol,element:e.number,charge:0,isotope:e.mass||0,
  ...(e.isotopeName?{isotopeName:e.isotopeName}:{})});
const anions=new Map([...halides].map(([z,name])=>[name,byNumber.get(z)]));
// Match a complete atom only. Never flatten hydrides, isotope labels,
// charge-separated salts or atoms with an explicit radical annotation.
export function atomName({smiles,diagram}){
  let e,q;
  if(smiles){
    const match=/^\[([A-Z][a-z]?)(?:([+-])([1-9]\d?)?)?\]$/.exec(smiles);
    if(!match)return null;
    e=bySymbol.get(match[1]);
    q=match[2]?Number(match[2]+(match[3]||'1')):0;
  }else{
    if(diagram?.atoms?.length!==1||diagram.bonds?.length)return null;
    const a=diagram.atoms[0];
    if(a.isotope||a.isotopeName||a.radical||a.rad||a.hydrogens)return null;
    e=byNumber.get(a.element);
    q=a.charge||0;
  }
  if(!e||!Number.isInteger(q)||Math.abs(q)>99||q>e.number)return null;
  const name=q===-1&&halides.has(e.number)?halides.get(e.number):e.name+(q?'('+signedState(q)+')':'');
  return {name,fictional:e.number>118};
}
function lookup(a){
  const n=a.element||bySymbol.get(a.symbol)?.number;
  if(a.isotopeName){
    const named=names.get(nameKey(a.isotopeName));
    if(named?.number===n&&named.mass===(a.isotope||0))return named;
    return null;
  }
  return byIdentity.get(key(n,a.isotope));
}
function withMol(rd,text,run){
  let m;
  try{
    m=rd.get_mol(text);
    if(!m?.is_valid())return null;
    return run(m,JSON.parse(m.get_json()).molecules[0]);
  }finally{m?.delete();}
}
function terminal(graph,index,entry){
  const edges=graph.bonds.filter(b=>b.atoms.includes(index));
  if(edges.length!==1||(edges[0].bo||1)!==1)return false;
  const other=edges[0].atoms.find(i=>i!==index);
  const z=graph.atoms[other].z||6;
  return entry.number===1||z===6||entry.isotopeName&&z!==1;
}
function bondList(graph){
  return graph.bonds.map(({atoms:[a,b],bo})=>({a:a+1,b:b+1,order:bo||1}));
}

export function parseExtendedName(input,parseStandard,rd){
  const text=input.trim().replace(/[‐‑–−]/g,'-');
  const normalized=nameKey(text);
  const ion=normalized.match(/^([a-z]+)\(([1-9]\d?)([+-])\)$/);
  const single=names.get(ion?.[1]||normalized)||anions.get(normalized);
  if(single){
    const charge=ion?Number(ion[3]+ion[2]):anions.has(normalized)?-1:0;
    if(charge>single.number||ion&&single.mass)return null;
    const mark=charge?(charge>0?'+':'-')+(Math.abs(charge)===1?'':Math.abs(charge)):'';
    return single.number<=118?{smiles:token(single).slice(0,-1)+mark+']'}:
      {diagram:{atoms:[{...vertex(single,1,0,0),charge}],bonds:[],particles:[]}};
  }
  const pair=hydrogenPairs.get(text.toLowerCase());
  if(pair)return {smiles:pair};
  // OPSIN already understands deuterio/tritio, including locants on
  // heteroatoms. Keep those labels intact when other prefixes coexist.
  const native=new Set();
  const assigned=new Map(),available=labels.filter(([p])=>!text.toLowerCase().includes(p));
  const parent=text.replace(pattern,match=>{
    const e=prefixes.get(match.toLowerCase());
    if(e.number===1&&(e.mass===2||e.mass===3)){
      native.add(token(e));
      return match;
    }
    if(!assigned.has(e))assigned.set(e,available.shift());
    return assigned.get(e)?.[0]||match;
  });
  if(!(assigned.size||native.size)||[...assigned.values()].includes(undefined)||!parseStandard)return null;
  const s=parseStandard(parent);
  if(!s||[...native].some(marker=>!s.includes(marker)))return null;
  if(!assigned.size)return {smiles:s};
  const sub=new Map([...assigned].map(([e,[,z]])=>[z,e]));
  if(!rd)return null;
  // Changing substituent priorities can change R/S and E/Z descriptors.
  if(/[@/\\.*>]/.test(s))return null;
  return withMol(rd,s,(mol,g)=>{
    const seen=new Set(),replacements=new Map();
    for(const [i,a] of g.atoms.entries()){
      const e=sub.get(a.z);
      if(!e)continue;
      if(a.chg||a.isotope||a.impHs||a.nRad||!terminal(g,i,e))return null;
      seen.add(e);
      replacements.set(byNumber.get(a.z).symbol,e);
    }
    if(seen.size!==assigned.size)return null;
    if([...seen].every(e=>e.number<=118)){
      const smiles=s.replace(/\[[^\]]+\]|Br|Cl|[A-Z]/g,t=>{
        const e=replacements.get(t.replace(/^\[|\]$/g,''));
        return e?token(e):t;
      });
      return withMol(rd,smiles,(_,result)=>result.atoms.length===g.atoms.length&&result.atoms.every((a,i)=>{
        const e=sub.get(g.atoms[i].z);
        return e?a.z===e.number&&(a.isotope||0)===e.mass:a.z===g.atoms[i].z&&a.isotope===g.atoms[i].isotope;
      })?{smiles}:null);
    }
    if(g.atoms.some(a=>a.nRad)||g.bonds.some(b=>b.bo>3))return null;
    mol.set_new_coords();
    const coords=JSON.parse(mol.get_json()).molecules[0].conformers[0].coords;
    const atoms=g.atoms.map((a,i)=>{
      const e=sub.get(a.z)||byIdentity.get(key(a.z,a.isotope))||byNumber.get(a.z||6);
      return {...vertex(e,i+1,...coords[i]),charge:a.chg||0,isotope:e.mass||a.isotope||0};
    });
    return {diagram:{atoms,bonds:bondList(g),particles:[]}};
  });
}

// Diagrams can contain symbols unknown to RDKit, including reused symbols.
// Preserve the atomic number until a distinct label is assigned to each kind.
function proxyBlock(atoms,bonds,marks){
  const ids=new Map(atoms.map((a,i)=>[a.id,i+1]));
  const lines=['PrivChem','     RDKit          2D','','  0  0  0  0  0  0  0  0  0  0999 V3000'];
  const row=(...args)=>lines.push('M  V30 '+args.join(' '));
  row('BEGIN CTAB');row('COUNTS',atoms.length,bonds.length,0,0,0);row('BEGIN ATOM');
  atoms.forEach((a,i)=>{
    const e=marks.get(i);
    const symbol=e?byNumber.get(e[1]).symbol:byNumber.get(a.element)?.symbol||a.symbol;
    const flags=[];
    if(!e&&a.isotope)flags.push('MASS='+a.isotope);
    if(a.charge)flags.push('CHG='+a.charge);
    row(i+1,symbol,0,0,0,0,...flags);
  });
  row('END ATOM');row('BEGIN BOND');
  bonds.forEach((b,i)=>row(i+1,b.order||1,ids.get(b.a),ids.get(b.b)));
  row('END BOND');row('END CTAB');
  return lines.join('\n')+'\nM  END\n';
}
function fromDiagram({atoms,bonds,particles},rd,nameStandard){
  if(!atoms?.length||particles?.length||!bonds)return null;
  const taken=new Set(atoms.map(a=>a.element||bySymbol.get(a.symbol)?.number));
  if(![...taken].some(n=>n>=85)&&!atoms.some(a=>a.isotope))return null;
  if(atoms.some(a=>a.radical)||bonds.some(b=>b.style&&!['single','double','triple'].includes(b.style)))return null;
  const available=labels.filter(([,z])=>!taken.has(z));
  const assigned=new Map(),marks=new Map();
  for(const [i,a] of atoms.entries()){
    const e=lookup(a);
    if(!e){
      if((a.element||bySymbol.get(a.symbol)?.number)>=85||a.isotopeName)return null;
      continue;
    }
    if(a.charge||a.hydrogens)return null;
    if(atoms.length===1&&!bonds.length)return e.name;
    if(prefixes.get(e.prefix)!==e)return null;
    const edges=bonds.filter(b=>b.a===a.id||b.b===a.id);
    if(edges.length!==1||(edges[0].order||1)!==1)return null;
    const other=atoms.find(v=>v.id===(edges[0].a===a.id?edges[0].b:edges[0].a));
    if(!other)return null;
    const otherZ=other.element||bySymbol.get(other.symbol)?.number;
    if(e.number!==1&&otherZ!==6&&(!e.isotopeName||otherZ===1))return null;
    if(!assigned.has(e)){
      if(!available.length)return null;
      assigned.set(e,available.shift());
    }
    marks.set(i,assigned.get(e));
  }
  if(!marks.size)return null;
  const ordinary=atoms.filter((_,i)=>!marks.has(i));
  if(ordinary.length===1&&assigned.size===1){
    const [entry]=assigned.keys(),parent=ordinary[0];
    const root=({7:'azane',8:'oxidane',15:'phosphane',16:'sulfane',14:'silane'})[parent.element];
    if(root&&entry.isotopeName&&entry.number!==1&&!parent.charge&&!parent.isotope&&marks.size<=4)
      return ['','','di','tri','tetra'][marks.size]+entry.prefix+root;
  }
  return withMol(rd,proxyBlock(atoms,bonds,marks),m=>{
    const s=m.get_smiles();
    if(s.includes('.'))return null;
    let name=nameStandard(s);
    if(!name)return null;
    for(const [e,[label]] of assigned){
      if(!name.includes(label))return null;
      name=name.replaceAll(label,e.prefix);
      if(name==='2-'+e.prefix+'acetic acid'||name==='2-'+e.prefix+'ethanoic acid')name=e.prefix+'acetic acid';
    }
    return name;
  });
}

function hydrogenName(mol,atoms,rd,{parse,rawName}){
  const attached=atoms.filter(a=>a.element===1);
  const labeled=attached.filter(a=>a.isotope);
  if(!labeled.length||labeled.some(a=>!lookup(a)||a.charge||a.hydrogens))return null;
  const canonical=mol.get_smiles();
  if(atoms.length===2&&attached.length===2){
    for(const [name,s] of hydrogenPairs)if(s===canonical)return name;
    return null;
  }
  if(!parse)return null;
  // Octet can locate H1 and H4–H10 even when OPSIN does not support
  // their numeric descriptors. Verify the new spelling, including any
  // other isotope labels, against the entire original structure.
  const check=name=>{
    if(!name)return null;
    const s=parseExtendedName(name,parse,rd)?.smiles;
    return s&&withMol(rd,s,m=>m.get_smiles()===canonical)?name:null;
  };
  const raw=rawName?.(canonical);
  const converted=raw&&modernName(raw);
  const hit=converted!==raw&&check(converted);
  if(hit)return hit;
  // Mixed labels on a single parent atom can lack an Octet name.
  const parent=atoms.filter(a=>a.element!==1);
  if(parent.length!==1||labeled.length>4)return null;
  const parentName=({6:'methane',7:'azane',8:'oxidane',15:'phosphane',16:'sulfane'})[parent[0].element];
  if(!parentName)return null;
  const terms=new Map();
  for(const a of labeled){
    const prefix=lookup(a).prefix;
    terms.set(prefix,(terms.get(prefix)||0)+1);
  }
  const prefix=[...terms].sort().map(([p,n])=>['','','di','tri','tetra'][n]+p).join('');
  return check(prefix+parentName);
}

export function extendedName({smiles,diagram},rd,nameStandard,tools={}){
  if(!smiles)return diagram?fromDiagram(diagram,rd,nameStandard):null;
  if(!smiles.includes('[')||/[.*>]/.test(smiles))return null;
  return withMol(rd,smiles,(mol,g)=>{
    // RDKit can infer unpaired electrons on a terminal isotope (e.g. Be).
    // Only registered labels are eligible. Reject radicals on the parent.
    if(g.atoms.some(a=>a.nRad&&g.atoms.length>1&&!byIdentity.has(key(a.z||6,a.isotope))))return null;
    const atoms=g.atoms.map((a,i)=>({id:i+1,element:a.z||6,isotope:a.isotope,charge:a.chg,hydrogens:a.impHs}));
    const hydrogen=hydrogenName(mol,atoms,rd,tools);
    if(hydrogen)return hydrogen;
    if(/[@/\\]/.test(smiles))return null;
    const name=fromDiagram({atoms,bonds:bondList(g)},rd,nameStandard);
    if(name&&tools.parse){
      const rebuilt=parseExtendedName(name,tools.parse,rd)?.smiles;
      if(!rebuilt||!withMol(rd,rebuilt,m=>m.get_smiles()===mol.get_smiles()))return null;
    }
    return name;
  });
}
