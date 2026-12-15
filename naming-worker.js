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
 return input=>{try{return opsin.parseToSmiles(input)||null;}catch{return null;}};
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
  return {el:elements[t.z-1]?.symbol,charge:t.chg||0,h:t.impHs||0,iso:t.isotope||undefined};
 });
 const bonds=data.bonds.map(b=>({a:b.atoms[0],b:b.atoms[1],order:b.bo??defaults.bond.bo}));
 for(const [i,value] of stereo.CIP_atoms||[]){
  if(/^\([RS]\)$/.test(value))atoms[i].cip=value[1];
 }
 for(const [i,j,value] of stereo.CIP_bonds||[]){
  const bond=bonds.find(b=>b.a===i&&b.b===j||b.b===i&&b.a===j);
  if(bond&&/^\([EZ]\)$/.test(value))bond.cip=value[1];
 }
 return {atoms,bonds};
}
const verified='Octet Draw · structure checked with OPSIN and RDKit';
const exclusive='PrivChem naming convention';
const parts=exclusive;
const asName=(name,source)=>({systematicName:name,systematicNameSource:source});
const asGame=(name,source=exclusive)=>({componentName:name,componentNameSource:source});
const cache=new Map();
async function compute({smiles,diagram,input}){
 const [rd,cages,coord,extended,{elements}]=await tools;
 const canonical=s=>withMol(rd,s,m=>m.get_smiles());
 const cage=s=>cages.cageName(rd,s);
 const coordination=s=>coord.coordinationName(rd,s);
 const particles=Array.isArray(diagram?.particles)?diagram.particles.map(p=>p.name):[];
 if(!input&&!smiles&&!diagram?.atoms?.length)return particles.length?asGame(particles.join(';'),parts):{};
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
  if(metal)return asName(metal,'PrivChem · coordination and ion rules');
 };
 const mixed=hit=>particles.length?asGame([hit.systematicName||hit.componentName,...particles].sort().join(';'),hit.componentNameSource||parts):hit;
 const known=smiles&&!input&&special(smiles);
 if(known)return mixed(known);
 if(input){
  const s=cages.cageSmiles(input)||coord.coordinationSmiles(rd,input);
  if(s)return {smiles:s};
 }
 const parse=await (parser??=initParser());
 const {lookupFragment,readFragment}=await load('fragment-names.js');
 if(input){
  const read=name=>{
   const s=cages.cageSmiles(name)||coord.coordinationSmiles(rd,name)||readFragment(name);
   if(s)return {smiles:s};
   const game=extended.parseExtendedName(name,parse,rd);
   if(game)return game;
   const parsed=parse(name);
   return parsed?{smiles:parsed}:null;
  };
  const {default:library}=await load('data/particles.js');
  const fragments=input.split(';').map(x=>x.trim());
  const free=[],structures=[];
  for(const term of fragments){
   if(!term)return null;
   const p=library.find(e=>e.name===term.toLowerCase());
   if(p)free.push({name:p.name,kind:p.wavelength&&!p.fixed?'photon':p.id,symbol:p.symbol,category:p.category,chargeThirds:p.chargeThirds,wavelength:p.wavelength});
   else structures.push(term);
  }
  if(!free.length){
   const single=read(input);
   if(single||structures.length===1)return single;
  }
  const parsed=structures.map(read);
  if(parsed.some(r=>!r))return null;
  if(parsed.length===1&&parsed[0].diagram)return {...parsed[0],free};
  if(!parsed.every(r=>r.smiles))return null;
  return {smiles:parsed.map(r=>r.smiles).join('.'),free};
 }
 octet??=initOctet();
 const {graphCandidates}=await load('graph-fallback.js');
 const standard=s=>{
  if(!s)return null;
  if(cache.has(s))return cache.get(s);
  const name=withMol(rd,s,mol=>{
   const candidate=octet.iupacName(toGraph(mol,elements));
   if(!candidate)return null;
   const check=canonical(parse(candidate));
   return check&&check===mol.get_smiles()?candidate:null;
  });
  if(cache.size>=512)cache.clear();
  cache.set(s,name);
  return name;
 };
 const identify=(s,d)=>{
  if(s==='[CH2]')return asName('methanediyl','PrivChem · exact radical structure');
  const known=s&&s!==smiles&&special(s);
  if(known)return known;
  const fragment=s&&lookupFragment(rd,s);
  if(fragment)return fragment;
  const game=extended.extendedName({smiles:s,diagram:d&&{...d,particles:[]}},rd,standard);
  if(game)return asGame(game);
  const name=standard(s);
  if(name)return asName(name,verified);
  if(!s||s.includes('.'))return null;
  return withMol(rd,s,mol=>{
   const expected=mol.get_smiles();
   for(const candidate of graphCandidates(toGraph(mol,elements))){
    if(canonical(parse(candidate))===expected)return asName(candidate,'PrivChem · graph rules checked with OPSIN and RDKit');
   }
   return null;
  });
 };
 let hit=identify(smiles,diagram);
 if(!hit){
  const {fromMol,separate}=await load('composition.js');
  const composition=info=>info&&asGame(info.name,info.kind+' · composition only, connectivity unspecified');
  const join=arr=>{
   if(!arr.length||!arr.every(Boolean))return null;
   if(arr.length===1)return arr[0];
   const partial=arr.some(c=>c.componentNameSource?.includes('composition only'));
   return asGame(arr.map(c=>c.systematicName||c.componentName).sort().join(';'),
    partial?'PrivChem · includes composition only for unresolved structures':parts);
  };
  if(smiles){
   hit=join(smiles.split('.').map(s=>(s!==smiles&&identify(s))||composition(withMol(rd,s,fromMol))));
  }else if(diagram?.atoms?.length){
   const groups=separate(diagram),results=[];
   for(const group of groups){
    const resolved=groups.length>1?await compute({diagram:group.diagram}):null;
    results.push(resolved?.systematicName||resolved?.componentName?resolved:composition(group.composition));
   }
   hit=join(results);
  }
 }
 return hit?mixed(hit):{};
}
self.onmessage=async({data})=>{
 try{self.postMessage({id:data.id,result:await compute(data)});}
 catch(error){self.postMessage({id:data.id,error:String(error?.message||error)});}
};
