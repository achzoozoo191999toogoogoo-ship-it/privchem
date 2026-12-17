// Run graph analysis and the local name parser away from the drawing canvas.
importScripts('./vendor/rdkit/RDKit_minimal.js');
const toolkit=initRDKitModule({locateFile:file=>new URL('./vendor/rdkit/'+file,location.href).href});
const version=new URL(location.href).search;
const load=file=>import('./'+file+version);
const tools=Promise.all([toolkit,load('cages.js'),load('coordination.js'),load('extended-names.js'),load('data/elements.js')]);
let parser,octet;
async function initParser(){
 const [res,opsin]=await Promise.all([fetch('./vendor/naming/opsin-data.bin.gz'),import('./vendor/naming/opsin.js')]);
 if(!res.ok)throw Error('Local OPSIN resource unavailable');
 const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const dv=new DataView(bytes),decoder=new TextDecoder('latin1'),files=new Map();
 let offset=0;
 while(true){
  const n=dv.getUint16(offset);offset+=2;
  if(!n)break;
  const key=decoder.decode(new Uint8Array(bytes,offset,n));offset+=n;
  const size=dv.getUint32(offset);offset+=4;
  files.set(key,new Int8Array(bytes,offset,size));offset+=size;
 }
 self.opsinResource=name=>files.get(name)||null;
 opsin.init();
 const {opsinMetalName}=await load('modern-names.js');
 const parse=text=>{try{return opsin.parseToSmiles(text)||null;}catch{return null;}};
 return input=>{
  const parsed=parse(input);
  if(parsed||!/\((?:[+−-]\d|\d\d?[+−-])/.test(input))return parsed;
  const roman=opsinMetalName(input);
  return roman===input?null:parse(roman);
 };
}
function initOctet(){
 // The unmodified browser bundle attaches its API to window.
 self.window=self;
 try{importScripts('./vendor/naming/octet-namer.js');return self.OctetNamer;}
 finally{delete self.window;}
}
function withMol(rd,smiles,fn){
 if(!smiles)return null;
 let mol;
 try{mol=rd.get_mol(smiles);return mol?.is_valid()&&mol.get_num_atoms()?fn(mol):null;}
 catch{return null;}finally{mol?.delete();}
}
function toGraph(mol,elements){
 const {defaults,molecules:[data]}=JSON.parse(mol.get_json());
 const stereo=JSON.parse(mol.get_stereo_tags());
 const atoms=data.atoms.map(a=>{
  const t={...defaults.atom,...a};
  return {el:elements[t.z-1]?.symbol,charge:t.chg||0,h:t.impHs||0,iso:t.isotope||undefined,rad:t.nRad||0};
 });
 const bonds=data.bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??defaults.bond.bo}));
 for(const [i,value] of stereo.CIP_atoms||[]){
  if(/^\([RS]\)$/.test(value))atoms[i].cip=value[1];
 }
 for(const [i,j,value] of stereo.CIP_bonds||[]){
  const bond=bonds.find(b=>b.a===i&&b.b===j||b.b===i&&b.a===j);
  if(bond&&/^\([EZ]\)$/.test(value))bond.cip=value[1];
 }
 return {atoms,bonds,rings:data.extensions?.find(e=>e.atomRings)?.atomRings||[]};
}
const verified='Octet Draw · structure checked with OPSIN and RDKit';
const exclusive='PrivChem naming convention';
const parts=exclusive;
const asName=(name,source)=>({systematicName:name,systematicNameSource:source});
const asGame=(name,source=exclusive)=>({componentName:name,componentNameSource:source});
const cache=new Map();
function combine(records){
 if(!records.length||records.some(r=>!r))return null;
 if(records.length===1)return records[0];
 const values=records.map(r=>r.systematicName||r.componentName);
 if(values.some(x=>!x))return null;
 const text=values.sort().join(';');
 if(records.some(r=>r.componentName))return asGame(text);
 return asName(text,'PrivChem · named separately from each connected structure');
}
async function compute({smiles,diagram,input}){
 const [rd,cages,coord,extended,{elements}]=await tools;
 const canonical=s=>withMol(rd,s,m=>m.get_smiles());
 const cage=s=>cages.cageName(rd,s);
 const coordination=s=>coord.coordinationName(rd,s);
 const particles=Array.isArray(diagram?.particles)?diagram.particles.map(p=>p.name):[];
 if(!input&&!smiles&&!diagram?.atoms?.length)return particles.length?asGame(particles.join(';'),parts):{};
 const {largeStructure,largeInfo}=await load('numbers.js');
 const {alkylDiagram,alkylName}=await load('fictional-alkyl.js');
 const {parseIsotopeHydride,isotopeHydrideName}=await load('isotope-hydrides.js');
 const {lookupFragment,readFragment}=await load('fragment-names.js');
 const {pubchemTerms}=await load('pubchem-terms.js');
 // A free element and its common cation are distinct. Resolve bare element
 // names before the salt parser can add the cation's usual charge.
 const singleAtom=name=>/^[a-z]+$/i.test(name)&&extended.parseExtendedName(name);
 if(input){
  const parsed=singleAtom(input)||largeStructure(input)||alkylDiagram(input);
  if(parsed)return parsed;
  // Resolve complete names (including salts and hydrates) before splitting.
  const known=readFragment(input)||readFragment(pubchemTerms(input));
  if(known)return {smiles:known};
 }
 // Older particle drawings stored only Cartesian atoms and bonds.
 if(!smiles&&diagram?.atoms?.length&&diagram.atoms.every(a=>a.element<=118)){
  const {smilesFor}=await load('sketch-smiles.js');
  const ids=new Map(diagram.atoms.map((a,i)=>[a.id,i]));
  const atoms=diagram.atoms.map(a=>({...a,mass:a.isotope,rad:a.radical}));
  const bonds=diagram.bonds.map(b=>({a:ids.get(b.a),b:ids.get(b.b),order:b.style==='dative'?9:b.order}));
  try{smiles=smilesFor(rd,{atoms,bonds});}catch{return {};}
 }
 const special=s=>{
  const c=cage(s);
  if(c)return asName(c,'PrivChem · exact cage structure');
  const metal=coordination(s);
  if(metal&&/\[\d+/.test(s))return asGame(metal);
  if(metal&&!/^\[[A-Z][a-z]?\+\d*\]$/.test(s))return asName(metal,'PrivChem · coordination and ion rules');
 };
 const mixed=hit=>particles.length?combine([hit,...particles.map(p=>asGame(p))]):hit;
 const numerical=s=>{
  const info=largeInfo(s);
  return info&&asName(info.name,'PrivChem · numerical prefixes and carbon backbone');
 };
 const known=smiles&&!input&&(numerical(smiles)||lookupFragment(rd,smiles)||special(smiles));
 if(known)return mixed(known);
 const {heterocycleName,heterocycleSmiles}=await load('heterocycles.js');
 if(input){
  const s=cages.cageSmiles(input)||coord.coordinationSmiles(rd,input)||heterocycleSmiles(rd,input);
  if(s)return {smiles:s};
 }
 const parse=await (parser??=initParser());
 const porTools={parse,elements,inspect:(s,fn)=>withMol(rd,s,m=>fn(m,toGraph(m,elements)))};
 const {porphyrinName,porphyrinSmiles}=await load('porphyrin.js');
 const {acylHalideName,parseAcylHalide}=await load('acyl-halides.js');
 const {elementHalideName,parseElementHalide}=await load('element-halides.js');
 if(input){
  const read=name=>{
   if(name.startsWith('[μ-')){
    const structure=porphyrinSmiles(name,porTools);
    if(structure)return {smiles:structure};
   }
   const large=singleAtom(name)||largeStructure(name)||alkylDiagram(name);
   if(large)return large;
   const hydride=parseIsotopeHydride(name,rd);
   if(hydride)return hydride;
   const s=readFragment(name)||readFragment(pubchemTerms(name))||cages.cageSmiles(name)||coord.coordinationSmiles(rd,name)||heterocycleSmiles(rd,name);
   if(s)return {smiles:s};
   const halide=parseAcylHalide(name,rd)||parseElementHalide(name,rd);
   if(halide)return halide;
   const game=extended.parseExtendedName(name,parse,rd);
   if(game)return game;
   const parsed=parse(extended.expandIsotopeNames(name));
   return parsed?{smiles:parsed}:null;
  };
  const {default:library,rays}=await load('data/particles.js');
  const {photonAt,units}=await load('data/photons.js');
  const norm=s=>s.trim().toLowerCase().replace(/[‐‑–−]/g,'-');
  const aliasedParticles=[...rays,library.find(e=>e.id==='hookium')];
  const fragments=input.split(';').map(x=>x.trim());
  const free=[],structures=[];
  for(const term of fragments){
   if(!term)return null;
   const wave=term.match(/^(.+?)\s*\(([\d.]+(?:e[+-]?\d+)?)\s*([a-zµÅ]+)\)$/i);
   const key=norm(wave?wave[1]:term);
   const matching=aliasedParticles.filter(e=>e.aliases?.some(a=>norm(a)===key));
   const p=library.find(e=>norm(e.name)===key)||(matching.length===1&&matching[0]);
   if(wave&&p&&(p.wavelength&&!p.fixed||p.id==='photon')){
    const value=Number(wave[2]),unit=wave[3];
    if(!Object.hasOwn(units,unit)||!(value>0)||!Number.isFinite(value))return null;
    free.push(photonAt(value,unit));
   }
   else if(wave)structures.push(term);
   else if(p?.wavelength&&!p.fixed)free.push(photonAt(p.wavelength.value,p.wavelength.unit));
   else if(p)free.push({name:p.name,kind:p.id,symbol:p.symbol,category:p.category,chargeThirds:p.chargeThirds,wavelength:p.wavelength});
   else structures.push(term);
  }
  if(!free.length){
   const single=read(input);
   if(single||structures.length===1)return single;
  }
  const parsed=structures.map(read);
  if(parsed.some(r=>!r))return null;
  if(parsed.length===1&&parsed[0].diagram)return {...parsed[0],free};
  if(parsed.some(r=>r.diagram))return {pieces:parsed,free};
  if(!parsed.every(r=>r.smiles))return null;
  return {smiles:parsed.map(r=>r.smiles).join('.'),free,note:parsed.map(r=>r.note).filter(Boolean).join(' ')};
 }
 octet??=initOctet();
 const {azaniumName}=await load('azanium.js');
 const [{graphCandidates},{piperazineCandidates},{searchGraph},{graphLabel},{retainedName,organicTerms}]=await Promise.all([
  load('graph-fallback.js'),load('piperazine.js'),load('name-search.js'),load('graph-label.js'),load('modern-names.js')
 ]);
 const deadline=performance.now()+1800;
 const preferredName=(candidate,graph,expected)=>{
  const retained=retainedName(candidate);
  const organic=organicTerms(retained,graph);
  for(const name of new Set([organic,retained,candidate])){
   if(canonical(parse(name))===expected)return name;
  }
  return null;
 };
 const standard=s=>{
  if(!s)return null;
  if(cache.has(s))return cache.get(s);
  const name=withMol(rd,s,mol=>{
   const graph=toGraph(mol,elements);
   const azanium=azaniumName(graph);
   if(azanium&&canonical(parse(azanium))===mol.get_smiles())return azanium;
   const candidate=octet.iupacName(graph);
   if(!candidate)return null;
   return preferredName(candidate,graph,mol.get_smiles());
  });
  if(cache.size>=512)cache.clear();
  cache.set(s,name);
  return name;
 };
 const identify=(s,d)=>{
  if(s==='[CH2]')return asName('methanediyl','PrivChem · exact radical structure');
  const known=s&&s!==smiles&&(numerical(s)||lookupFragment(rd,s)||special(s));
  if(known)return known;
  const atomic=extended.atomName({smiles:s,diagram:d});
  if(atomic)return (atomic.fictional?asGame:asName)(atomic.name,atomic.fictional?exclusive:'PrivChem · element and ion names');
  const halide=acylHalideName({smiles:s,diagram:d},rd)||elementHalideName({smiles:s,diagram:d},rd);
  if(halide)return s?asName(halide,'PrivChem · halide naming rule'):asGame(halide);
  const ring=s&&heterocycleName(rd,s);
  if(ring)return asName(ring,'PrivChem · Hantzsch–Widman ring rules');
  if(s?.length>=24&&!s.includes('.')&&(s.match(/[nN]/g)||[]).length>=4){
   const porphyrin=porTools.inspect(s,(mol,graph)=>porphyrinName(mol,graph,porTools));
   if(porphyrin)return porphyrin.startsWith('[μ-')?
    asGame(porphyrin,'PrivChem · porphyrin ligand and explicit metal bridge checked against the structure'):
    asName(porphyrin,'PrivChem · porphyrin checked with OPSIN and RDKit');
  }
  const game=(!s&&alkylName(d))||extended.extendedName({smiles:s,diagram:d&&{...d,particles:[]}},rd,standard,
   {parse,rawName:s=>withMol(rd,s,m=>octet.iupacName(toGraph(m,elements)))})||
   isotopeHydrideName({smiles:s,diagram:d},rd);
  if(game)return asGame(game);
  const name=standard(s);
  if(name)return asName(name,verified);
  if(!s||s.includes('.'))return null;
  return withMol(rd,s,mol=>{
   const expected=mol.get_smiles();
   const graph=toGraph(mol,elements);
   const verify=name=>canonical(parse(name))===expected;
   let candidate=searchGraph(graph,{
    suggest:g=>octet.iupacName(g),verify,
    candidates:[piperazineCandidates,graphCandidates],deadline
   });
   // A simple ring or chain proposal is useful only if the parser can
   // reconstruct this entire graph, including charges and isotope masses.
   if(!candidate){
    const proposal=graphLabel(graph);
    if(proposal&&!/[|→←…]/.test(proposal)&&verify(proposal))candidate=proposal;
   }
   if(!candidate)return null;
   const chosen=preferredName(candidate,graph,expected)||candidate;
   return asName(chosen,'PrivChem · graph rules checked with OPSIN and RDKit');
  });
 };
 // Prefer a whole salt or complex. Retain duplicate fragments, but do
 // the expensive parent and locant search only once per distinct graph.
 if(smiles){
  const whole=identify(smiles,diagram);
  if(whole)return mixed(whole);
  if(!smiles.includes('.'))return {};
  const unique=new Map(),results=[];
  for(const s of smiles.split('.')){
   if(!unique.has(s))unique.set(s,identify(s));
   results.push(unique.get(s));
  }
  const hit=combine(results);
  return hit?mixed(hit):{};
 }
 const {separate}=await load('composition.js');
 const groups=separate(diagram),results=[];
 for(const group of groups){
  const found=groups.length>1?await compute({diagram:group.diagram}):identify(null,group.diagram);
  if(!found?.systematicName&&!found?.componentName)return {};
  results.push(found);
 }
 return mixed(combine(results))||{};
}
self.onmessage=async({data})=>{
 try{self.postMessage({id:data.id,result:await compute(data)});}
 catch(error){self.postMessage({id:data.id,error:String(error?.message||error)});}
};
