// IUPAC Red Book IR-9.2, additive nomenclature for one explicit metal centre.
// https://publications.iupac.org/books/rbook/Red_Book_2005.pdf#page=164
// Do not infer coordination from disconnected ligands or 2D positions.
import {elements,isotopes} from './data/elements.js?v=isotopes5';
import {halides as endings} from './acyl-halides.js?v=names18';
import {metalAnions as anionic,modernName,signedState} from './modern-names.js?v=names10';

const names=new Map(elements.map(e=>[e.number,e.name]));
const fixed={3:1,4:2,11:1,12:2,13:3,19:1,20:2,30:2,37:1,38:2,48:2,55:1,56:2};
const halides=Object.fromEntries([...endings].filter(([z])=>z<=118));
const mult=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca'];
const complexMult=['','','bis','tris','tetrakis','pentakis','hexakis'];
const enclosed=new Set(['ethane-1,2-diamine','oxalato','pyridine','acetonitrile','methanamine','trimethylphosphane']);
const simpleIon={
  '[NH4+]':['ammonium',1], '[OH-]':['hydroxide',-1], '[O-2]':['oxide',-2],
  '[S-2]':['sulfide',-2], '[C-]#N':['cyanide',-1], 'O=[N+]([O-])[O-]':['nitrate',-1],
  'O=S(=O)([O-])[O-]':['sulfate',-2], 'O=C([O-])[O-]':['carbonate',-2],
  'O=P([O-])([O-])[O-]':['phosphate',-3], 'O=Cl(=O)(=O)[O-]':['perchlorate',-1],
  'CC(=O)[O-]':['acetate',-1]
};
function metal(z){return !!(anionic[z]||fixed[z]||(z>=57&&z<=71));}
const metalSymbols=new Set(elements.filter(e=>metal(e.number)).map(e=>e.symbol));
const isotopeCentres=new Map(isotopes.filter(i=>i.mass&&metal(i.number)).map(i=>[i.number+':'+i.mass,i]));
// Restrict the rule set to routine states. Ordinary M-N single bonds give
// NH2 ligands in SMILES, so a drawing that implies Co(IX) must not silently
// become a cobalt(III) ammine complex.
const states={
  21:[3],22:[2,3,4],23:[0,2,3,4,5],24:[0,2,3,4,5,6],25:[-1,0,1,2,3,4,5,6,7],
  26:[-2,0,1,2,3,4,6],27:[-1,0,1,2,3,4],28:[0,1,2,3,4],29:[1,2,3],31:[1,3],
  39:[3],40:[4],41:[3,4,5],42:[0,2,3,4,5,6],43:[0,2,3,4,5,6,7],
  44:[0,2,3,4,6,8],45:[0,1,2,3],46:[0,2,4],47:[1,2,3],49:[1,3],50:[2,4],
  72:[4],73:[3,4,5],74:[0,2,3,4,5,6],75:[0,1,2,3,4,5,6,7],76:[0,2,3,4,6,8],
  77:[0,1,3,4],78:[0,1,2,4,6],79:[1,3],80:[2],81:[1,3],82:[2,4],83:[3,5],
  90:[4],92:[3,4,5,6]
};
function supported(z,state){
  return fixed[z]?state===fixed[z]:states[z]?.includes(state)||(z>=57&&z<=71&&state===3);
}
function monoIon(a){
  if(a.impHs||a.isotope)return null;
  if(a.chg===-1&&halides[a.z])return [halides[a.z],-1];
  if(!metal(a.z)||!a.chg||!(a.chg===-1||supported(a.z,a.chg)))return null;
  return [names.get(a.z)+(fixed[a.z]===a.chg?'':'('+signedState(a.chg)+')'),a.chg];
}
function readGraph(rd,s){
  let m;
  try{
    m=rd.get_mol(s);
    if(!m?.is_valid())return null;
    const {defaults,molecules}=JSON.parse(m.get_json()), graph=molecules[0];
    const atoms=graph.atoms.map(a=>({...defaults.atom,...a,edges:[]}));
    for(const b of graph.bonds){
      const [i,j]=b.atoms,order=b.bo??defaults.bond.bo;
      atoms[i].edges.push({to:atoms[j],order});
      atoms[j].edges.push({to:atoms[i],order:order===17?-17:order});
    }
    return {atoms,canonical:m.get_smiles()};
  }finally{m?.delete();}
}

// Match complete branches, including hydrogen counts, charges and degrees.
// These checks prevent a fragment of a larger ligand from matching a rule.
const atom=(a,z,h,degree,q=0)=>a?.z===z&&a.impHs===h&&a.edges.length===degree&&a.chg===q;
const next=(a,prev,order=1)=>a.edges.find(e=>e.to!==prev&&e.order===order)?.to;
const methyl=a=>atom(a,6,3,1);
function pyridine(a){
  if(!atom(a,7,0,3))return false;
  let v=a,previous=null;
  for(let i=0;i<5;i++){
    [previous,v]=[v,next(v,previous,i%2?1:2)];
    if(!atom(v,6,1,2))return false;
  }
  return next(v,previous)===a;
}
// Return the other donor as item 3 so each chelating ligand is counted once.
function chelate(a,c,order){
  if(order===-17&&atom(a,7,2,2)){
    const b=next(a,c);
    if(!atom(b,6,2,2))return null;
    const d=next(b,a);
    if(!atom(d,6,2,2))return null;
    const e=next(d,b);
    if(atom(e,7,2,2)&&next(e,d,17)===c)return ['ethane-1,2-diamine',0,e];
  }
  const donor=v=>atom(v,8,0,2,order===-17?-1:0);
  const carbonyl=v=>atom(v,6,0,3)&&atom(next(v,null,2),8,0,1);
  if((order===1||order===-17)&&donor(a)){
    const b=next(a,c);
    if(!carbonyl(b))return null;
    const d=next(b,a);
    if(!carbonyl(d))return null;
    const e=next(d,b);
    if(donor(e)&&next(e,d,order===-17?17:1)===c)return ['oxalato',-2,e];
  }
  return null;
}
// Split bonds at the centre. A covalently encoded single bond to a ligand
// contributes one electron pair to that ligand on formal heterolysis. RDKit
// dative bonds already carry the separated charges, so leave those unchanged.
function ligand(edge,c){
  const a=edge.to, h=a.impHs, q=a.chg-(edge.order===-17?0:edge.order);
  if(a.edges.length===1){
    if(!h&&halides[a.z]&&q===-1)return [halides[a.z].slice(0,-1)+'o',-1];
    if(a.z===7){
      if(h===3&&q===0)return ['ammine',0];
      if(h===2&&q===-1)return ['amido',-1];
      if(h===0&&q===-3)return ['nitrido',-3];
    }
    if(a.z===8){
      if(h===2&&q===0)return ['aqua',0];
      if(h===1&&q===-1)return ['hydroxido',-1];
      if(!h&&q===-2)return ['oxido',-2];
    }
    if(a.z===6&&h===3&&q===-1)return ['methyl',-1];
    if(a.z===16&&!h&&q===-2)return ['sulfido',-2];
    if(a.z===1&&!h&&q===-1)return ['hydrido',-1];
  }
  if(a.z===6&&!h&&q===-1&&a.edges.length===2){
    const end=a.edges.find(e=>e.order===3&&e.to.edges.length===1)?.to;
    if(end?.z===7&&!end.impHs&&!end.chg)return ['cyanido',-1];
    if(end?.z===8&&!end.impHs&&end.chg===1)return ['carbonyl',0];
  }
  if(edge.order===-17){
    if(atom(a,7,0,2)){
      const b=next(a,c,3);
      if(atom(b,6,0,2)&&methyl(next(b,a)))return ['acetonitrile',0];
    }
    if(atom(a,7,2,2)&&methyl(next(a,c)))return ['methanamine',0];
    if(atom(a,15,0,4)&&a.edges.every(e=>e.to===c||e.order===1&&methyl(e.to)))return ['trimethylphosphane',0];
    if(pyridine(a))return ['pyridine',0];
  }
  return chelate(a,c,edge.order);
}

function complex(atoms,s){
  const centres=atoms.filter(a=>metal(a.z));
  if(centres.length!==1)return null;
  const c=centres[0], z=c.z, charge=atoms.reduce((v,a)=>v+a.chg,0);
  const iso=isotopeCentres.get(z+':'+c.isotope);
  // A named centre can retain its identity as bonds replace hydrogens.
  // Leave pure hydrides and labelled hydrogen ligands to isotope-hydrides.
  if(atoms.some(a=>a!==c&&a.isotope))return null;
  if(c.isotope&&(!iso||charge<0||!c.edges.some(e=>e.to.z!==1)))return null;
  if(atoms.some(a=>a!==c&&a.nRad)||!c.edges.length&&!c.impHs)return null;
  const ligands=[], seen=new Set();
  let state=charge+c.impHs;
  for(let i=0;i<c.impHs;i++)ligands.push('hydrido');
  for(const edge of c.edges){
    if(![-17,1,2,3].includes(edge.order))return null;
    if(seen.has(edge.to))continue;
    const part=ligand(edge,c);
    if(!part)return null;
    if(part[2])seen.add(part[2]);
    ligands.push(part[0]);state-=part[1];
  }
  if(!supported(z,state)||charge<0&&!anionic[z])return null;
  const counts=new Map();
  for(const l of ligands)counts.set(l,(counts.get(l)||0)+1);
  // Square-planar MA2B2, RDKit permutations U, 4 and Z. Never infer cis/trans
  // when absent or silently drop other stereochemistry.
  let stereo='';
  if(s.includes('@')){
    const sp=s.match(/@SP([123])/);
    if(!sp||c.impHs||ligands.length!==4||seen.size||counts.size!==2||counts.get(ligands[0])!==2)return null;
    const opposite=[0,2,1,3][sp[1]];
    stereo=ligands[0]===ligands[opposite]?'trans-':'cis-';
  }
  if(!iso&&!charge&&counts.size===1&&fixed[z]){
    const anion=[...Object.values(halides),'hydroxide','hydride','oxide','sulfide']
      .find(name=>name.slice(0,-1)+'o'===ligands[0]);
    if(anion)return [names.get(z)+' '+anion,0];
  }
  let prefix='';
  for(const l of [...counts.keys()].sort()){
    const n=counts.get(l),wrapped=enclosed.has(l), multiplier=(wrapped?complexMult:mult)[n];
    if(multiplier==null)return null;
    prefix+=multiplier+(wrapped?'('+l+')':l);
  }
  const suffix='('+signedState(state)+')';
  return [stereo+prefix+(iso?.name||(charge<0?anionic[z]:names.get(z)))+suffix,charge];
}

export function coordinationName(rd,smiles){
  // Only bracketed metal symbols can initiate this path.
  if(typeof smiles!=='string'||!smiles.includes('[')||/[|*\\/\s:]/.test(smiles)||
     smiles.replace(/@SP[123]/g,'').includes('@'))return null;
  if(![...smiles.matchAll(/\[\d*([A-Z][a-z]?)/g)].some(m=>metalSymbols.has(m[1])))return null;
  try{
    const species=new Map();
    let centres=0,total=0;
    for(const fragment of smiles.split('.')){
      let hit=simpleIon[fragment];
      if(!Array.isArray(hit)){
        const graph=readGraph(rd,fragment);
        if(!graph)return null;
        const {atoms,canonical}=graph;
        hit=simpleIon[canonical]||(atoms.length===1?monoIon(atoms[0]):null);
        if(!hit){
          if(++centres>1)return null;
          hit=complex(atoms,fragment);
        }
      }
      if(!hit)return null;
      const [name,charge]=hit;
      species.set(name,charge);total+=charge;
      if(species.size>2)return null;
    }
    if(species.size===1)return smiles.includes('.')?null:species.keys().next().value;
    const [[cation,plus],[anion,minus]]=[...species].sort((a,b)=>b[1]-a[1]);
    return !total&&plus>0&&minus<0?cation+' '+anion:null;
  }catch{return null;}
}

// Inverse of the subset above. Interpret a ligand only as a complete name,
// and require RDKit to reproduce the input from the resulting graph.
const normalize=s=>s.toLowerCase().replace(/\s+/g,'').replace(/[−‐‑–]/g,'-');
const chargeMark=q=>q?(q<0?'-':'+')+(Math.abs(q)===1?'':Math.abs(q)):'';
const centres=[],positive=new Map(),negative=new Map();
for(const [smiles,[name,charge]] of Object.entries(simpleIon)){
  (charge>0?positive:negative).set(name,{smiles,charge});
}
for(const {number:z,symbol,name} of elements){
  if(halides[z])negative.set(halides[z],{smiles:'['+symbol+'-]',charge:-1});
  if(!metal(z))continue;
  centres.push({name,z,symbol});
  if(anionic[z])centres.push({name:anionic[z],z,symbol});
  for(const charge of new Set([-1,...(states[z]||[fixed[z]||3])])){
    const ion=monoIon({z,chg:charge});
    if(ion)(charge>0?positive:negative).set(normalize(ion[0]),{smiles:'['+symbol+chargeMark(charge)+']',charge});
  }
}
for(const {name,number:z,mass} of isotopeCentres.values()){
  centres.push({name,z,symbol:mass+elements.find(e=>e.number===z).symbol});
}
centres.sort((a,b)=>b.name.length-a.name.length);
// Bonded anions are written with covalent bonds and the corresponding
// adjustment to the charge on the centre. Neutral donors use dative bonds.
const ligandTokens=[];
for(const [name,[branch,charge]] of Object.entries({
  ammine:['<-[NH3]',0],aqua:['<-[OH2]',0],carbonyl:['<-[C-]#[O+]',0],
  ...Object.fromEntries(elements.filter(e=>halides[e.number]).map(({number:z,symbol})=>
    [halides[z].slice(0,-1)+'o',[z>53?'['+symbol+']':symbol,-1]])),
  cyanido:['C#N',-1],hydroxido:['O',-1],amido:['N',-1],methyl:['C',-1],
  hydrido:['[H]',-1],oxido:['=O',-2],sulfido:['=S',-2],nitrido:['#N',-3],
  pyridine:['<-n9ccccc9',0],methanamine:['<-NC',0],acetonitrile:['<-N#CC',0],
  trimethylphosphane:['<-P(C)(C)C',0],'ethane-1,2-diamine':['<-NCCN->%',0],
  oxalato:['OC(=O)C(=O)O%',-2]
})){
  const wrap=enclosed.has(name),prefix=wrap?complexMult:mult;
  for(let n=1;n<prefix.length;n++){
    ligandTokens.push({name,branch,charge,n,text:prefix[n]+(wrap?'('+name+')':name)});
  }
}
ligandTokens.sort((a,b)=>b.text.length-a.text.length);
function parseComplex(text){
  const suffix=text.match(/\((0|[1-9]\d?[+-])\)$/);
  if(!suffix)return null;
  const oxidation=parseInt(suffix[1],10)*(suffix[1].endsWith('-')?-1:1);
  text=text.slice(0,-suffix[0].length);
  const centre=centres.find(c=>text.endsWith(c.name));
  if(!centre||!supported(centre.z,oxidation))return null;
  text=text.slice(0,-centre.name.length);
  const stereo=text.startsWith('cis-')?'@SP1':text.startsWith('trans-')?'@SP2':'';
  if(stereo)text=text.slice(stereo==='@SP1'?4:6);
  const branches=[];
  let charge=oxidation,rings='',last='';
  while(text){
    const token=ligandTokens.find(t=>text.startsWith(t.text));
    if(!token||token.name<=last)return null;
    last=token.name;
    text=text.slice(token.text.length);
    charge+=token.charge*token.n;
    for(let i=0;i<token.n;i++){
      let branch=token.branch;
      if(branch.endsWith('%')){
        const id=rings.length+1;
        if(id>=9)return null;
        rings+=id;
        branch=branch.replace('%',id);
      }
      branches.push(branch);
    }
  }
  if(!branches.length||stereo&&(branches.length!==4||rings))return null;
  const lastBranch=branches.pop();
  const smiles='['+centre.symbol+stereo+chargeMark(charge)+']'+rings+
    branches.map(b=>'('+b+')').join('')+lastBranch;
  return {smiles,charge};
}
function salt(cation,anion){
  if(!cation||!anion||cation.charge<=0||anion.charge>=0)return null;
  let a=cation.charge,b=-anion.charge;
  while(b)[a,b]=[b,a%b];
  return [...Array(-anion.charge/a).fill(cation.smiles),...Array(cation.charge/a).fill(anion.smiles)].join('.');
}
export function coordinationSmiles(rd,input){
  if(typeof input!=='string')return null;
  const name=normalize(modernName(input));
  const validate=s=>{
    if(!s)return null;
    try{
      const canonical=readGraph(rd,s)?.canonical;
      return canonical&&normalize(coordinationName(rd,canonical)||'')===name?canonical:null;
    }catch{return null;}
  };
  const single=validate(positive.get(name)?.smiles||negative.get(name)?.smiles||parseComplex(name)?.smiles);
  if(single)return single;
  for(const [prefix,cation] of positive){
    if(!name.startsWith(prefix))continue;
    const rest=name.slice(prefix.length);
    const hit=validate(salt(cation,negative.get(rest)||parseComplex(rest)));
    if(hit)return hit;
  }
  for(const [suffix,anion] of negative){
    if(!name.endsWith(suffix))continue;
    const hit=validate(salt(parseComplex(name.slice(0,-suffix.length)),anion));
    if(hit)return hit;
  }
  return null;
}
