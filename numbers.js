// Numerical terms, IUPAC NT-1 (1986) and Blue Book P-14.2.
// https://iupac.qmul.ac.uk/misc/numb.html
// https://iupac.qmul.ac.uk/BlueBook/P1.html
const units=['','hen','do','tri','tetra','penta','hexa','hepta','octa','nona'];
const tens=['','deca','icosa','triaconta','tetraconta','pentaconta','hexaconta','heptaconta','octaconta','nonaconta'];
const hundreds=['','hecta','dicta','tricta','tetracta','pentacta','hexacta','heptacta','octacta','nonacta'];
const thousands=['','kilia','dilia','trilia','tetralia','pentalia','hexalia','heptalia','octalia','nonalia'];
export function multiplier(n){
 if(!Number.isInteger(n)||n<1||n>9999)return null;
 if(n<3)return n===1?'':'di';
 const one=n%10,ten=Math.floor(n/10)%10;
 const low=n%100===11?'undeca':units[one]+(ten===2&&one>1?'cosa':tens[ten]);
 return low+hundreds[Math.floor(n/100)%10]+thousands[Math.floor(n/1000)];
}
const stem=n=>multiplier(n).slice(0,-1);
const counts=new Map([['mono',1]]);
const stems=new Map();
for(let n=1;n<=9999;n++){
 counts.set(multiplier(n),n);
 if(n>=31)stems.set(stem(n),n);
}
const groups={bromo:'Br',chloro:'Cl',fluoro:'F',iodo:'I',methyl:'C'};
const mass={C:12.011,H:1.008,F:18.998403,Cl:35.45,Br:79.904,I:126.90447};
const sign=order=>order===3?'#':order===2?'=':'';
const positions=text=>text.split(',').map(Number);

// Accept modern locants (hect-2-ene), earlier locants (2-hectene),
// and the fully substituted ring shorthand used by PrivChem.
export function largeStructure(input){
 if(typeof input!=='string')return null;
 let text=input.trim().toLowerCase().replace(/[‐‑–−]/g,'-').replace(/\s+/g,'');
 if(!/(?:ane|ene|yne)$/.test(text))return null;
 const subs=[];
 while(text){
  const m=text.match(/^(?:(\d+(?:,\d+)*)-)?([a-z]*?)(bromo|chloro|fluoro|iodo|methyl)-?/);
  if(!m)break;
  const count=counts.get(m[2]);
  if(!count)return null;
  subs.push({at:m[1]?positions(m[1]):null,count,symbol:groups[m[3]],label:m[3]});
  text=text.slice(m[0].length);
 }
 // In an enyne the first suffix drops its terminal e, as in hect-1-en-4-yne.
 const mixed=text.match(/en-(\d+(?:,\d+)*)-([a-z]{0,40})yne$/);
 if(mixed)text=text.slice(0,mixed.index)+'ene';
 const m=text.match(/^(?:(\d+(?:,\d+)*)-)?(cyclo)?([a-z]{1,40}?)(ane|(?:-(\d+(?:,\d+)*)-)?([a-z]{0,40}?)(ene|yne))$/);
 if(!m)return null;
 const ring=!!m[2];
 let n;
 if(m[4]==='ane')n=stems.get(m[3]);
 else{
  const body=m[3]+(m[5]?'':m[6]);
  for(let k=body.length;k>=1;k--){
   const part=body.slice(0,k),multiple=m[5]?m[6]:body.slice(k);
   if(!counts.has(multiple))continue;
   n=stems.get(multiple&&part.endsWith('a')?part.slice(0,-1):part);
   if(n){m[6]=multiple;break;}
  }
 }
 if(!n)return null;
 const orders=Array(ring?n:n-1).fill(1);
 const branches=Array.from({length:n},()=>[]);
 const notes=[];
 if(m[4]!=='ane'){
  if(m[1]&&m[5])return null;
  const count=counts.get(m[6]),order=m[7]==='ene'?2:3;
  if(!count||count>orders.length)return null;
  const loc=m[1]||m[5];
  let at;
  if(loc)at=positions(loc);
  else if(count===1){
   at=[1];
   if(!ring)notes.push('The multiple bond starts at carbon 1 because no position was given.');
  }else if(count*2===n){
   at=Array.from({length:count},(_,i)=>2*i+1);
   notes.push('Assumed alternating single and multiple bonds.');
  }else return null;
  if(at.length!==count)return null;
  for(const i of at){
   if(orders[i-1]!==1)return null;
   orders[i-1]=order;
  }
 }else if(m[1])return null;
 if(mixed){
  const loc=positions(mixed[1]);
  if(loc.length!==counts.get(mixed[2]))return null;
  for(const i of loc){
   if(orders[i-1]!==1)return null;
   orders[i-1]=3;
  }
 }
 for(let {at,count,symbol,label} of subs){
  if(!at){
   if(ring&&count===n){
    at=Array.from({length:n},(_,i)=>i+1);
    notes.push('No positions were specified. PrivChem placed one '+label+' group on each ring carbon.');
   }else if(ring&&count===1&&subs.length===1&&m[4]==='ane')at=[1];
   else return null;
  }
  if(at.length!==count)return null;
  for(const i of at){
   if(!branches[i-1]||branches[i-1].length>=3)return null;
   branches[i-1].push(symbol);
  }
 }
 const smiles=writeGraph({branches,bonds:orders},ring);
 if(!smiles)return null;
 return notes.length?{smiles,note:notes.join(' ')}:{smiles};
}

function writeGraph({branches,bonds:orders},ring){
 const n=branches.length;
 let smiles='';
 for(let i=0;i<n;i++){
  const left=i?orders[i-1]:ring?orders.at(-1):0,right=orders[i]||0;
  if(left+right+branches[i].length>4)return null;
  smiles+='C';
  if(ring&&i===0)smiles+='1';
  if(ring&&i===n-1)smiles+=sign(right)+'1';
  for(const branch of branches[i])smiles+='('+branch+')';
  if(i<n-1)smiles+=sign(right);
 }
 return smiles;
}

// Decode the restricted graph iteratively. Recursing through a multi-thousand
// atom SMILES can exhaust the WebAssembly stack, including on a straight chain.
function readGraph(s){
 const atoms=[],stack=[];
 let current=-1,order=0,open=-1,closed=false,ringDigit,ringOrder;
 function edge(a,b,o){
  if(a<0||a===b||atoms[a].edges.some(e=>e.to===b))return false;
  for(const [id,to] of [[a,b],[b,a]]){
   const v=atoms[id];
   if((v.valence+=o)>(v.symbol==='C'?4:1))return false;
   v.edges.push({to,order:o});
  }
  return true;
 }
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(c==='('){
   if(current<0||order||s[i-1]==='(')return null;
   stack.push(current);
  }else if(c===')'){
   if(!stack.length||order||current===stack.at(-1))return null;
   current=stack.pop();
  }else if('=#-'.includes(c)){
   if(order||current<0)return null;
   order=c==='='?2:c==='#'?3:1;
  }else if(c>='0'&&c<='9'){
   if(closed||current<0||s[i-1]==='(')return null;
   if(open===-1){open=current;ringDigit=c;ringOrder=order;}
   else{
    if(c!==ringDigit||order&&ringOrder&&order!==ringOrder||!edge(current,open,order||ringOrder||1))return null;
    closed=true;
   }
   order=0;
  }else{
   const symbol=s.startsWith('Br',i)||s.startsWith('Cl',i)?s.slice(i,i+2):c;
   i+=symbol.length-1;
   if(!['C','F','Cl','Br','I'].includes(symbol))return null;
   const id=atoms.length;
   atoms.push({symbol,valence:0,edges:[]});
   if(id&&!edge(current,id,order||1))return null;
   current=id;order=0;
  }
 }
 if(order||stack.length||open>=0&&!closed)return null;
 return {atoms,ring:closed};
}

// On a monocycle, prune pendant vertices. For a chain, two breadth-first
// traversals find a longest carbon path, even if a branch comes first.
function backbone(atoms,ring){
 const path=[];
 if(ring){
  const degree=atoms.map(a=>a.edges.length),leaves=[];
  degree.forEach((d,i)=>{if(d===1)leaves.push(i);});
  for(const id of leaves)for(const {to} of atoms[id].edges)if(--degree[to]===1)leaves.push(to);
  let id=degree.findIndex(d=>d===2),prev=-1;
  if(id<0)return null;
  do{
   path.push(id);
   const next=atoms[id].edges.find(e=>e.to!==prev&&degree[e.to]===2);
   if(!next)return null;
   prev=id;id=next.to;
  }while(id!==path[0]);
 }else{
  const parent=new Int32Array(atoms.length);
  function end(start){
   const q=[start];parent[start]=-1;
   for(const id of q)for(const {to} of atoms[id].edges){
    if(to!==parent[id]&&atoms[to].symbol==='C'){parent[to]=id;q.push(to);}
   }
   return q.at(-1);
  }
  const start=atoms.findIndex(a=>a.symbol==='C');
  if(start<0)return null;
  for(let i=end(end(start));i!==-1;i=parent[i])path.push(i);
 }
 if(path.length<31||path.length>9999)return null;
 const main=new Set(path),branches=[],bonds=[];
 for(let i=0;i<path.length;i++){
  const id=path[i],atom=atoms[id],side=[];
  for(const {to,order} of atom.edges){
   if(!main.has(to)){
    if(order!==1||atoms[to].edges.length!==1)return null;
    side.push(atoms[to].symbol);
   }else if(to===path[(i+1)%path.length])bonds.push(order);
  }
  branches.push(side);
 }
 return {branches,bonds};
}

// A smaller locant at the first difference wins. Compare counts at each
// position, choosing a maximal cyclic rotation. Tied rotations are precisely
// the periods of the sequence; only those remain eligible for the next rule.
function rotate(values,offset){return values.slice(offset).concat(values.slice(0,offset));}
function preferred(rows,ring){
 let offset=0,stride=1;
 const n=rows[0].length;
 if(ring)for(const row of rows){
  if(stride===n)break;
  const words=[];
  for(let i=0;i<n;i+=stride){
   let word='';
   for(let j=0;j<stride;j++)word+=row[(offset+i+j)%n];
   words.push(word);
  }
  const size=words.length;
  let a=0,b=1,k=0;
  while(a<size&&b<size&&k<size){
   const x=words[(a+k)%size],y=words[(b+k)%size];
   if(x===y){k++;continue;}
   if(x<y){a+=k+1;if(a===b)a++;}
   else{b+=k+1;if(a===b)b++;}
   k=0;
  }
  offset=(offset+Math.min(a,b)*stride)%n;
  const pi=new Int32Array(size);
  for(let i=1;i<size;i++){
   let j=pi[i-1];
   while(j&&words[j]!==words[i])j=pi[j-1];
   pi[i]=j+(words[i]===words[j]?1:0);
  }
  const period=size-pi[size-1];
  stride*=size%period?size:period;
 }
 return {offset,score:rows.map(r=>rotate(r,offset).join('')).join('')};
}
function orient({bonds,branches},ring){
 const n=branches.length;
 function trial(bs,gs){
  const rows=[[...bs.map(o=>+(o>1)),...ring?[]:[0]],[...bs.map(o=>+(o===2)),...ring?[]:[0]],gs.map(g=>g.length)];
  for(const sym of Object.values(groups))rows.push(gs.map(g=>g.filter(a=>a===sym).length));
  const {offset,score}=preferred(rows,ring);
  return {score,bonds:rotate(bs,offset),branches:rotate(gs,offset)};
 }
 const a=trial(bonds,branches);
 const b=trial(ring?rotate(bonds.slice().reverse(),1):bonds.slice().reverse(),branches.slice().reverse());
 return a.score>=b.score?a:b;
}
function nameOf({bonds,branches},ring){
 const n=branches.length,prefix=[];
 const ene=[],yne=[];
 bonds.forEach((o,i)=>{if(o===2)ene.push(i+1);if(o===3)yne.push(i+1);});
 for(const [label,symbol] of Object.entries(groups)){
  const loc=[];
  branches.forEach((g,i)=>{for(const s of g)if(s===symbol)loc.push(i+1);});
  if(!loc.length)continue;
  const multi=multiplier(loc.length);
  if(multi===null)return null;
  prefix.push(loc.join(',')+'-'+multi+label);
 }
 let parent=(ring?'cyclo':'')+stem(n);
 if(!ene.length&&!yne.length)parent+='ane';
 else{
  if((ene.length||yne.length)>1)parent+='a';
  const simple=ring&&!prefix.length&&ene.length+yne.length===1;
  if(ene.length)parent+=(simple?'':'-'+ene.join(',')+'-')+multiplier(ene.length)+(yne.length?'en':'ene');
  if(yne.length)parent+=(simple?'':'-'+yne.join(',')+'-')+multiplier(yne.length)+'yne';
 }
 return prefix.join('-')+parent;
}
export function largeInfo(smiles){
 if(typeof smiles!=='string'||smiles.length<31||/[^CFlBrI=\-#()0-9]/.test(smiles))return null;
 const graph=readGraph(smiles);
 if(!graph)return null;
 const {atoms,ring}=graph,chain=backbone(atoms,ring);
 if(!chain)return null;
 const {bonds,branches}=orient(chain,ring);
 const name=nameOf({bonds,branches},ring);
 if(!name)return null;
 const counts={C:0,H:0,Br:0,Cl:0,F:0,I:0};
 for(const a of atoms){
  counts[a.symbol]++;
  if(a.symbol==='C')counts.H+=4-a.valence;
 }
 let formula='',weight=0;
 for(const [s,count] of Object.entries(counts))if(count){
  formula+=s+(count===1?'':count);
  weight+=count*mass[s];
 }
 return {smiles,name,formula,weight,atoms:atoms.length+counts.H,heavyAtoms:atoms.length,
  charge:0,isotopes:[],rings:+ring,carbons:counts.C,hydrogens:counts.H,ring,bonds,branches};
}
export function largeName(rd,smiles){
 return largeInfo(smiles)?.name??null;
}

// Use the shorthand for a display title only when every position occurs
// exactly once. Keep the full calculated name available for copying.
export function shortRingTitle(name){
 const match=name?.match(/^(\d+(?:,\d+)+)-([a-z]*?)(bromo|chloro|fluoro|iodo|methyl)cyclo([a-z]+)ane$/);
 if(!match)return name;
 const n=stems.get(match[4]),at=positions(match[1]);
 if(!n||counts.get(match[2])!==n||at.length!==n||!at.every((x,i)=>x===i+1))return name;
 return name.slice(match[1].length+1);
}

// Never discard annotations or a disconnected part when converting an edit.
// Connectedness and edge count also ensure backbone sees a tree or a unicycle.
export function largeSketchSmiles({atoms,bonds}){
 const n=atoms.length;
 if(n<31||bonds.length<n-1||bonds.length>n)return null;
 const graph=[];
 for(const atom of atoms){
  if(atom.charge||atom.kind||atom.mass||atom.rad||atom.radical||atom.isotope||atom.isotopeName||
   !['C','F','Cl','Br','I'].includes(atom.symbol))return null;
  graph.push({symbol:atom.symbol,valence:0,edges:[]});
 }
 for(const {a,b,order,style} of bonds){
  if(a===b||!Number.isInteger(a)||!Number.isInteger(b)||!graph[a]||!graph[b]||style||
    ![1,2,3].includes(order)||graph[a].edges.some(e=>e.to===b))return null;
  for(const [id,to] of [[a,b],[b,a]]){
   const v=graph[id];
   if((v.valence+=order)>(v.symbol==='C'?4:1))return null;
   v.edges.push({to,order});
  }
 }
 const seen=new Set([0]);
 for(const id of seen)for(const edge of graph[id].edges)seen.add(edge.to);
 if(seen.size!==n)return null;
 const ring=bonds.length===n,chain=backbone(graph,ring);
 if(!chain)return null;
 const sorted=orient(chain,ring);
 return nameOf(sorted,ring)?writeGraph(sorted,ring):null;
}
