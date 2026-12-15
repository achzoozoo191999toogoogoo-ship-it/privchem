// Compare complete, canonical isomeric graphs. A formula or a cage substructure
// alone cannot identify a particular fullerene isomer or substitution pattern.
// https://iupac.qmul.ac.uk/BlueBook/P2.html
// https://iupac.qmul.ac.uk/fullerene2/21.html
// https://iupac.qmul.ac.uk/fullerene/Fu06.html
const cube='C12C3C4C1C5C2C3C45';
// Reference connectivity: XMWRBQBLMFGWIX (Ih) and ATLMFJTZZPOKLC (D5h).
const c60='c12c3c4c5c2c2c6c7c1c1c8c3c3c9c4c4c%10c5c5c2c2c6c6c%11c7c1c1c7c8c3c3c8c9c4c4c9c%10c5c5c2c2c6c6c%11c1c1c7c3c3c8c4c4c9c5c2c2c6c1c3c42';
const c70='C12=C3C4=C5C6=C7C8=C9C%10=C%11C%12=C%13C%10=C%10C8=C5C1=C%10C1=C%13C5=C8C1=C2C1=C3C2=C3C%10=C%13C%14=C3C1=C8C1=C3C5=C%12C5=C8C%11=C%11C9=C7C7=C9C6=C4C2=C2C%10=C4C(=C29)C2=C6C(=C8C8=C9C6=C4C%13=C9C(=C%141)C3=C85)C%11=C27';
const ih='(C60-Ih)[5,6]fullerene', d5h='(C70-D5h(6))[5,6]fullerene';
const references=new Map();
const byName=new Map();
const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,'');
function aliases(smiles,...titles){
  for(const title of titles)byName.set(normalized(title),smiles);
}
// The C60 and C70 shorthand names select the common isomers in the name
// input only. Structure-based naming still requires the exact cage graph.
export function cageSmiles(input){
  return typeof input==='string'?byName.get(normalized(input))??null:null;
}
function add(smiles,name){
  aliases(smiles,name);
  const count=smiles.match(/Cl|Br|[A-Zc]/g).length;
  if(!references.has(count))references.set(count,[]);
  references.get(count).push([smiles,name]);
}
add(cube,'cubane');
add('C1C2CC3CC1CC(C2)C3','adamantane');
add(c60,ih);
add(c70,d5h);
aliases(c60,'buckminsterfullerene','buckyball','[60-Ih]fullerene');
aliases(c70,'[70-D5h]fullerene','(C70-D5h)[5,6]fullerene');
for(const [size,s] of [[60,c60],[70,c70]]){
  aliases(s,'C'+size,'C-'+size,'C'+size+' fullerene','fullerene C'+size,
    'fullerene-C'+size,'[C'+size+']fullerene','['+size+']fullerene');
}
add(c60.toUpperCase(),ih.replace('fullerene','fullerane'));
add(c70.replaceAll('=',''),d5h.replace('fullerene','fullerane'));

const prefixes={F:'fluoro',Cl:'chloro',Br:'bromo',I:'iodo',C:'methyl',CC:'ethyl',CO:'methoxy'};
// Every vertex of the parent cube is equivalent. For two identical groups,
// the second vertex is one edge, a face diagonal or a body diagonal away.
for(const [group,prefix] of Object.entries(prefixes)){
  add(group+cube,'1-'+prefix+'cubane');
  aliases(group+cube,prefix+'cubane');
  for(const [locant,ring] of [[2,'C3'],[3,'C4'],[4,'C45']]){
    const branch=group==='CO'?'OC':group;
    add(group+cube.replace(ring,ring+'('+branch+')'),'1,'+locant+'-di'+prefix+'cubane');
  }
}
for(const [group,name] of [
  ['O','cuban-1-ol'],['N','cuban-1-amine'],['S','cubane-1-thiol'],
  ['C(=O)O','cubane-1-carboxylic acid'],['C(=O)N','cubane-1-carboxamide'],
  ['C#N','cubane-1-carbonitrile'],['C=O','cubane-1-carbaldehyde']
])add(cube+group,name);
aliases(cube+'O','cubanol','hydroxycubane');
aliases(cube+'N','aminocubane');
aliases(cube+'C(=O)O','cubanecarboxylic acid');

// Ring closure 1 here joins the two hexagons at the 1,9 bond. Saturate
// both endpoints so a single attached group leaves a hydrogen on the other.
const dihydro=c60.replace('c12c3c4c5c2c2c6c7c1','C12c3c4c5c2c2c6c7C1');
add(dihydro,'1,9-dihydro'+ih);
add('O'+dihydro,ih.slice(0,-1)+'-1(9H)-ol');
add('N'+dihydro,ih.slice(0,-1)+'-1(9H)-amine');
add('FC(F)(F)'+dihydro,'1-(trifluoromethyl)-1,9-dihydro'+ih);
for(const [group,prefix] of Object.entries(prefixes)){
  add(group+dihydro,'1-'+prefix+'-1,9-dihydro'+ih);
  const branch=group==='CO'?'OC':group;
  add(group+dihydro.replace('c7C1','c7C1('+branch+')'),'1,9-di'+prefix+'-1,9-dihydro'+ih);
}

const cache=new WeakMap();
export function cageName(rd,smiles){
  // The smallest ring count here is adamantane's three closures.
  if(typeof smiles!=='string'||/[.\s>*|]/.test(smiles)||(smiles.match(/\d/g)||[]).length<6)return null;
  let mol;
  try{
    mol=rd.get_mol(smiles);
    if(!mol?.is_valid())return null;
    const n=mol.get_num_atoms();
    if(!references.has(n))return null;
    const key=mol.get_smiles();
    if(!cache.has(rd))cache.set(rd,new Map());
    const bySize=cache.get(rd);
    if(!bySize.has(n)){
      const names=new Map();
      for(const [s,name] of references.get(n)){
        const reference=rd.get_mol(s);
        try{if(reference?.is_valid())names.set(reference.get_smiles(),name);}
        finally{reference?.delete();}
      }
      bySize.set(n,names);
    }
    return bySize.get(n).get(key)??null;
  }catch{return null;}
  finally{mol?.delete();}
}
