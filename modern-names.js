import {elements} from './data/elements.js?v=isotopes5';
import {pubchemTerms} from './pubchem-terms.js?v=names21';

// PrivChem displays magnitude first for ions and metal states. Keep
// the original sign and distinguish the centre from the net graph charge.
export const metalAnions={
  4:'beryllate',12:'magnesate',13:'aluminate',20:'calciate',
  21:'scandate',22:'titanate',23:'vanadate',24:'chromate',25:'manganate',
  26:'ferrate',27:'cobaltate',28:'nickelate',29:'cuprate',30:'zincate',31:'gallate',
  39:'yttrate',40:'zirconate',41:'niobate',42:'molybdate',43:'technetate',
  44:'ruthenate',45:'rhodate',46:'palladate',47:'argentate',48:'cadmate',
  49:'indate',50:'stannate',72:'hafnate',73:'tantalate',74:'tungstate',
  75:'rhenate',76:'osmate',77:'iridate',78:'platinate',79:'aurate',80:'mercurate',
  81:'thallate',82:'plumbate',83:'bismuthate',90:'thorate',92:'uranate'
};
const metalNames=elements.filter(({number:z,name})=>
 [3,4,11,12,13].includes(z)||z>=19&&z<=31||z>=37&&z<=50||
 z>=55&&z<=84||z>=87&&z<=116||z>118&&/^[a-z]+$/i.test(name)
).map(e=>e.name).concat('aluminum','cesium',Object.values(metalAnions));
// Recognize bare centres and concatenated ligands. Avoid matching the
// "tin" in biotin or converting ordinary parenthetical labels elsewhere.
const centre=new RegExp('(?:^|ido|ato|ito|yl|aqua|amm?ine|chloro|bromo|fluoro|iodo|oxo|hydroxo|cyano|di|tri|tetra|penta|hexa|hepta|octa|nona|deca)(?:'+metalNames.join('|')+')$','i');
const roman=['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
export const signedState=n=>n?Math.abs(n)+(n>0?'+':'-'):'0';
function oxidationNames(name,reverse){
 return name.replace(/\b([a-z]+) *\(([ivx\d+−,-]+(?: [ivx\d+−,-]+)*)\)/gi,(original,word,states)=>{
  if(!centre.test(word))return original;
  const values=[];
  for(const term of states.split(/, ?/)){
   if(term==='0'){values.push(term);continue;}
   const negative=/[−-]/.test(term);
   const signed=/^(?:[+−-][1-9]\d?|[1-9]\d?[+−-])$/.test(term);
   if(!signed&&(reverse||!/^[-+−]?[ivx]{1,4}$/i.test(term)))return original;
   const value=term.replace(/[+−-]/,'');
   const n=signed?Number(value):roman.indexOf(value.toUpperCase());
   if(n<1||n>=roman.length)return original;
   values.push(reverse?(negative?'-':'')+roman[n]:signedState(negative?-n:n));
  }
  return word+'('+values.join(',')+')';
 });
}
export function opsinMetalName(name){
 return typeof name==='string'&&/\((?:[+−-]\d|\d\d?[+−-])/.test(name)?oxidationNames(name,true):name;
}

// Place locants next to the feature they describe, IUPAC P-14.3.2.
// https://iupac.qmul.ac.uk/BlueBook/P1.html
// Only a complete, recognized parent can be rewritten. A number before
// an arbitrary fragment could instead belong to an attached substituent.
const roots='- meth eth prop but pent hex hept oct non dec undec dodec tridec tetradec pentadec hexadec heptadec octadec nonadec icos henicos docos tricos tetracos pentacos hexacos heptacos octacos nonacos triacont'.split(' ');
const multi=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
const positions='[1-9]\\d?(?:,[1-9]\\d?){0,9}';
// Match "pentadec" before "pent", and likewise for the longer parents.
const front=new RegExp('^('+positions+')-(cyclo)?('+roots.slice(2).reverse().join('|')+')(.+)$','i');
const stereo=/^(?:\((?:\d*[RESZ])(?:,\d*[RESZ])*\)|cis|trans)-/i;
const branch=/^((?:[1-9]\d?|N)(?:,(?:[1-9]\d?|N)){0,9})-(di|tri|tetra|penta|hexa|hepta|octa|nona|deca)?(methyl|ethyl|propyl|butyl|methoxy|ethoxy|fluoro|chloro|bromo|iodo|hydroxy|amino|oxo|nitro|phenyl|benzyl)-/i;
const suffix=/^an(e?)([a-z]*?)(ol|one|amine|thiol)$/;
const multiple=/^(a?)([a-z]*?)(en|yn)(e|oic acid|al|amide|e?-[\d,]+-[a-z]+)$/;
const second=new RegExp('^e?-('+positions+')-([a-z]*?)(ol|one|amine|thiol)$');

function component(input){
 let text=input.trim();
 const start=text.match(stereo)?.[0]||'';
 text=text.slice(start.length);
 let prefix='',match;
 const attachments=[];
 while((match=text.match(branch))){
  const [,loc,m='',group]=match;
  const ids=loc.split(',');
  if(m.toLowerCase()!==multi[ids.length])return input;
  attachments.push([ids,group.toLowerCase()]);
  prefix+=match[0];
  text=text.slice(match[0].length);
 }
 const parent=text.match(front);
 if(!parent)return input;
 const [,loc,cyclic,stem,ending]=parent;
 const root=stem.toLowerCase(),n=roots.indexOf(root),ring=!!cyclic;
 if(ring&&n<3)return input;
 const ids=loc.split(',').map(Number);
 const count=multi[ids.length];
 const tail=ending.toLowerCase();
 const group=tail.match(suffix),bond=tail.match(multiple);
 if(!group&&!bond)return input;
 const slots=Array(n+1).fill(2);
 if(!ring){slots[1]++;slots[n]++;}
 const consume=(i,amount)=>i>=1&&i<=n&&(slots[i]-=amount)>=0;
 const addSuffix=(ids,type)=>ids.every(i=>
  (type!=='one'||ring||i>1&&i<n)&&consume(i,type==='one'?2:1));
 const endingGroup=group||bond[4].match(second);
 let nitrogen=0;
 for(const [indices,type] of attachments)for(const i of indices){
  if(i==='N'){
   if(endingGroup?.[3]!=='amine'||++nitrogen>2)return input;
  }else if(!consume(+i,type==='oxo'?2:1))return input;
 }
 const base=start+prefix.slice(0,-1)+(ring?'cyclo':'')+root;
 const omit=!prefix&&!start&&loc==='1';
 let result;
 if(group){
  const [,e,m,type]=group;
  const vowel=m||type==='thiol'?'e':'';
  if(e!==vowel||m!==count||!addSuffix(ids,type))return input;
  result=base+'an'+e+(omit&&(ring||n===2)?'':'-'+loc+'-')+m+type;
 }else{
  const [,a,m,type,rest]=bond;
  if(m!==count||a!==(m?'a':'')||new Set(ids).size!==ids.length)return input;
  const cost=type==='yn'?2:1;
  for(const i of ids){
   if(!consume(i,cost)||!consume(ring&&i===n?1:i+1,cost))return input;
  }
  let final=rest;
  if(rest.includes('-')){
   if(!endingGroup)return input;
   const [,positions,mult,fn]=endingGroup,sites=positions.split(',').map(Number);
   if(mult!==multi[sites.length]||!addSuffix(sites,fn))return input;
   final=(mult||fn==='thiol'?'e':'')+'-'+positions+'-'+mult+fn;
  }else if(rest!=='e'&&(ring||!consume(1,rest==='al'?2:3)))return input;
  result=base+a+(omit&&rest==='e'&&(ring||n<=3)?'':'-'+loc+'-')+m+type+final;
 }
 return input.replace(input.trim(),result);
}

// An explicit hydrogen isotope count distinguishes the isotope notation
// from an indicated hydrogen (1H-imidazole, 2H-pyran). H4–H10 use PrivChem names.
const hydrogen=['','protio','deuterio','tritio','tetrio','pentio','hexio','heptio','octio','enneio','decio'];
const descriptors=/(\([a-z\d,-]*phenyl\))?\(([^()]+)\)([a-z]+)/g;
const isotope=/((?:(?:[1-9]\d*|[NOS]),)*(?:[1-9]\d*|[NOS])-)?([1-9]\d*)([A-Z][a-z]?)(\d*)(?:,|$)/y;
const substituent=/^(methyl|ethyl|propyl|butyl|methoxy|ethoxy|phenyl|hydroxy|amino)/;
function hydrogenNames(name){
 return name.replace(descriptors,(original,aryl,body,tail,offset,source)=>{
  if(!/H[0-9₀-₉]/.test(body))return original;
  const parts=body.normalize('NFKC');
  const retained=[],prefix=[];
  let total=0,unlocated=false;
  isotope.lastIndex=0;
  while(isotope.lastIndex<parts.length){
   const hit=isotope.exec(parts);
   if(!hit)return original;
   const [,loc='',mass,element,count]=hit;
   if(element!=='H'){retained.push(loc+mass+element+count);continue;}
   if(!hydrogen[mass]||!(+count>0)||multi[count]==null||loc&&loc.split(',').length!==+count)return original;
   total+=+count;
   if(!loc)unlocated=true;
   prefix.push((prefix.length&&loc?'-':'')+loc+multi[count]+hydrogen[mass]);
  }
  if(!prefix.length||parts.endsWith(','))return original;
  const label=prefix.join(''),other=retained.length?'('+retained.join(',')+')':'';
  // Keep the labeled carbon outside the phenyl ring, as in PubChem
  // https://pubchem.ncbi.nlm.nih.gov/compound/126485625
  if(aryl){
   if(!/^meth(yl|ane|oxy)$/.test(tail)||total>(tail==='methane'?3:2))return original;
   return label+(/\d/.test(aryl)?'-':'')+aryl+other+tail;
  }
  const group=tail.match(substituent)?.[1];
  if(tail==='water')tail='oxidane';
  if(tail==='ammonia')tail='azane';
  const sites={methyl:3,methoxy:3,hydroxy:1,amino:2,methane:4,oxidane:2,azane:3,phosphane:3,sulfane:2};
  const capacity=sites[group||tail];
  if(total>capacity||tail==='benzene'&&total>6)return original;
  // OPSIN may distribute an unlocated isotope count differently after
  // conversion (e.g. two hydrogens on propane). Do not invent positions.
  if(unlocated&&total>1&&!capacity&&!(tail==='benzene'&&total===6))return original;
  if(group){
   // A preceding locant belongs to the group as a whole. Group it to
   // distinguish 2-(deuterioethyl)toluene from 2-deuterioethyltoluene.
   if(group!==tail)return '('+label+other+group+')'+tail.slice(group.length);
  }
  if(tail==='hydrogen'||tail==='hydride')return original;
  const separator=offset&&/[a-z]/.test(source[offset-1])&&/^(?:\d|[NOS]-)/.test(label)?'-':'';
  return separator+label+other+tail;
 });
}

// PubChem's computed parent names and their older spellings in saved
// structures, the catalogue, and the local name calculators. All pairs
// retain the same attachment locants. Match the longest complete ending
// so that e.g. thiochromane cannot be interpreted as a chromane.
const ringNames=[
 ["2,3-dihydro-1H-indole","indoline"],
 ["1,2-benzoxazole","benzisoxazole"],
 ["1,2-benzothiazole","benzisothiazole"],
 ["3H-1,3-benzoxazol-2-one","1,3-benzoxazol-2(3H)-one"],
 ["3H-1,3-benzothiazol-2-one","benzothiazolin-2-one"],
 ["3,4-dihydro-2H-chromene","chromane"],
 ["chromen-2-one","2H-chromen-2-one","coumarin"],
 ["chromen-4-one","4H-chromen-4-one","chromone"],
 ["benzo[b][1]benzoxepine","dibenzo[b,f]oxepine"],
 ["benzo[b][1]benzothiepine","dibenzo[b,f]thiepine"],
 ["9H-fluorene","fluorene"],
 ["2,3-dihydro-1-benzofuran","2,3-dihydrobenzofuran"],
 ["2,3-dihydro-1-benzothiophene","2,3-dihydrobenzothiophene"],
 ["1-benzothiophene 1,1-dioxide","benzothiophene 1,1-dioxide"],
 ["2,3-dihydroisoindol-1-one","isoindolin-1-one"],
 ["1,3-dihydroindol-2-one","oxindole"],
 ["2,3-dihydroinden-1-one","indan-1-one"],
 ["3,4-dihydro-2H-naphthalen-1-one","1-tetralone","3,4-dihydronaphthalen-1(2H)-one"],
 ["3,4-dihydro-1H-naphthalen-2-one","2-tetralone","3,4-dihydronaphthalen-2(1H)-one"],
 ["2,3-dihydrochromen-4-one","chroman-4-one"],
 ["3,4-dihydrochromen-2-one","chroman-2-one"],
 ["3,4-dihydroisochromen-1-one","isochroman-1-one"],
 ["3,4-dihydro-2H-thiochromene","thiochromane"],
 ["2,3-dihydrothiochromen-4-one","thiochroman-4-one"],
 ["xanthen-9-one","xanthene-9-one"],
 ["thioxanthen-9-one","9H-thioxanthen-9-one"],
 ["3,4-dihydro-1H-isochromene","isochromane","isochroman"],
 ["isochromen-1-one","isocoumarin","1H-isochromen-1-one"],
 ["phenoxathiine","phenoxathiin"],
];
const ringByName=new Map();
for(const forms of ringNames)for(const term of forms)ringByName.set(term.toLowerCase(),forms);
const escapePattern=word=>word.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&');
const ending=new RegExp('(-?)('+[...ringByName.keys()].sort((a,b)=>b.length-a.length)
 .map(escapePattern).join('|')+')(?=\\s*(?:;|$))','gi');
function ringForm(name,index){
 return name.replace(ending,(match,dash,term,i,source)=>{
  const forms=ringByName.get(term.toLowerCase());
  const next=forms[index]||forms[0];
  if(term===next)return match;
  const front=source.slice(0,i);
  // Ignore longer ring names and locants such as isoindoline, benzo[b]fluorene
  // and 11-tetralone. Hyphenate numeric parents only after a substituent.
  if(!dash&&/(?:iso|benzo|naphtho|aza|oxa|thia|selena|thio|hydro|\[[a-z,\d]+]|\dH|\d)$/i.test(front))return match;
  const separator=i&&!/[\s;]/.test(front.at(-1))&&/^\d/.test(next)?'-':'';
  return separator+next;
 });
}
export function ringAliases(name){
 return [ringForm(name,1),ringForm(name,2)];
}

// Retained acid and acyl names (IUPAC P-65.1.1.1, P-65.1.7.2.1).
// Match methanoyl in one pass so its ethanoyl suffix never becomes "macetyl".
// Acyl groups can also appear in the middle of a name (e.g. acetyloxy).
const retained=[
 ['methanoic acid','formic acid'],['ethanoic acid','acetic acid'],['ethanedioic acid','oxalic acid'],
 ['methanoate','formate'],['ethanoate','acetate'],['ethanedioate','oxalate'],
 ['methanoyl','formyl'],['ethanoyl','acetyl'],['ethanedioyl','oxalyl']
];
function acidForms(from){
 const terms=new Map(retained.map(pair=>[pair[from],pair[1-from]]));
 const pattern=new RegExp([...terms.keys()].map(word=>word+
  (word.endsWith('yl')?'(?!ene|ide|idene|enic)':'(?=\\s*(?:;|$|[)\\]}]))')).join('|'),'gi');
 return value=>value.replace(pattern,word=>terms.get(word.toLowerCase()));
}
export const retainedName=acidForms(0);
export const acidAlias=acidForms(1);

// Parent ring locants from exact PubChem matches. Try them on substituted
// rings too, but reject a different tautomer or attachment position.
const heteroParents=new Map([
 ['indole','1H-indole'],['isoindole','2H-isoindole'],['pyrrole','1H-pyrrole'],
 ['imidazole','1H-imidazole'],['pyrazole','1H-pyrazole'],
 ['oxazole','1,3-oxazole'],['isoxazole','1,2-oxazole'],
 ['thiazole','1,3-thiazole'],['isothiazole','1,2-thiazole'],
 ['benzofuran','1-benzofuran'],['isobenzofuran','2-benzofuran'],
 ['benzothiophene','1-benzothiophene'],['benzoxazole','1,3-benzoxazole'],
 ['benzothiazole','1,3-benzothiazole'],['phenoxazine','10H-phenoxazine'],
 ['phenothiazine','10H-phenothiazine']
]);
const heteroEnd=new RegExp('('+[...heteroParents.keys()].sort((a,b)=>b.length-a.length).join('|')+
 ')(?=$|-\\d+(?:,\\d+)*-(?:carboxylic acid|carboxamide|carbaldehyde|carbonitrile|sulfonamide)$)');

// Proposals for the local structure namer. Accept them only after checking
// the complete graph with OPSIN and RDKit, never by rewriting a user title.
export function organicTerms(name,graph){
 let next=name.replace(/ethan-1-(ol|one|amine)$/,'ethan$1')
  .replace(/benzene-1-sulfonamide$/,'benzenesulfonamide')
  .replace(/(^|\d-)\(((?:methyl|ethyl|propyl)sulfanyl|propan-2-yl|pyridin-[234]-yl|methoxymethyl|propan-2-ylidene)\)/g,'$1$2')
  .replace(/(^|\d-)\(methanesulf(on|in)yl\)/g,'$1methylsulf$2yl')
  .replace(/^(methylsulf(?:on|in)yl)ethane$/,'1-$1ethane')
  .replace(/^((?:methyl |ethyl )?)(fluoro|chloro|bromo|iodo|methoxy|ethoxy|propoxy|hydroxy|phenyl|cyclopropyl|\(methylamino\)|(?:methyl|ethyl|propyl)sulfanyl|methylsulfinyl|methylsulfonyl)(acetic acid|acetate)$/,
   (_,ester,group,acid)=>ester+'2-'+group+acid)
  .replace(/\[(\d-(?:pyridin-[234]-yl|propan-2-yl)phenyl)\]/g,'($1)')
  .replace(heteroEnd,(word,ring,pos,text)=>{
   const prefix=text.slice(0,pos);
   if(prefix&&!/(?:yl|oxy|fluoro|chloro|bromo|iodo|amino|nitro|cyano|hydroxy|[)\]])$/.test(prefix))return word;
   return (prefix?'-':'')+heteroParents.get(ring);
  });
 if(/^\(\d+[EZ]\)-/.test(next)&&graph.bonds.filter(b=>b.order===2&&
   graph.atoms[b.a].el==='C'&&graph.atoms[b.b].el==='C').length===1){
  next=next.replace(/^\(\d+([EZ])\)-/,'($1)-');
 }
 return next;
}

export function modernName(name){
 if(typeof name!=='string')return name;
 name=pubchemTerms(name);
 if(/ethan(?:edi)?o/i.test(name))name=retainedName(name);
 name=ringForm(name,0);
 if(/\((?:[+−-]?[ivx]|[+−-]\d|\d\d?[+−-])/i.test(name))name=oxidationNames(name,false);
 if(/H[0-9₀-₉]/.test(name)&&name.includes('('))name=hydrogenNames(name);
 if(!/\d-(?:cyclo)?[a-z]{2,}(?:en|an|yn)(?:e|ol|one|al|oic acid|amine|amide|e?-\d)/i.test(name))return name;
 return name.includes(';')?name.split(';').map(component).join(';'):component(name);
}
