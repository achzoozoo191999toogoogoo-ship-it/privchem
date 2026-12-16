// Propose substitutive names from the ring and its attachment points.
// The caller must check each proposal against the full isomeric structure.
const alkyls='- methyl ethyl propyl butyl pentyl hexyl heptyl octyl nonyl decyl undecyl dodecyl'.split(' ');
const terminals={F:'fluoro',Cl:'chloro',Br:'bromo',I:'iodo',N:'amino',O:'hydroxy',S:'sulfanyl'};
const multi=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
function* orientations(ring){
 for(const order of [ring,[...ring].reverse()]){
  for(let i=0;i<ring.length;i++)yield order.slice(i).concat(order.slice(0,i));
 }
}

// Number a pyridine or fused quinoline system from the ring nitrogen.
// In a fused pair the common edge joins 4a and 8a.
function aryl(root,acyl,rings,adj,el){
 const ring=rings.find(r=>r.includes(root));
 if(!ring||ring.length!==6)return;
 const other=rings.find(r=>r!==ring&&r.some(i=>ring.includes(i)));
 const ids=new Set([...ring,...(other||[])]);
 if(other&&(other.length!==6||ids.size!==10))return;
 const n=[...ids].filter(i=>el(i)==='N');
 if(n.length>1||[...ids].some(i=>!['C','N'].includes(el(i))||
    !adj[i].some(e=>e.order===2&&ids.has(e.to))||adj[i].some(e=>!ids.has(e.to)&&i!==root)))return;
 const label=(parent,pos)=>'('+parent+(acyl?'e-':'-')+pos+(acyl?'-carbonyl':'-yl')+')';
 if(!other){
  if(!n.length)return acyl?'benzoyl':'phenyl';
  const d=Math.abs(ring.indexOf(root)-ring.indexOf(n[0]));
  return label('pyridin',1+Math.min(d,6-d));
 }
 const fused=ring.filter(i=>other.includes(i));
 if(!n.length)return label('naphthalen',adj[root].some(e=>fused.includes(e.to))?1:2);
 const [aza,benzo]=ring.includes(n[0])?[ring,other]:[other,ring];
 for(const a of orientations(aza)){
  if(!fused.includes(a[0])||!fused.includes(a[5]))continue;
  const pos=a.indexOf(n[0]);
  if(pos!==1&&pos!==2)continue;
  for(const b of orientations(benzo)){
   if(b[0]!==a[5]||b[5]!==a[0])continue;
   const loc=[...a.slice(1,5),...b.slice(1,5)].indexOf(root)+1;
   if(loc)return label(pos===1?'quinolin':'isoquinolin',loc);
  }
 }
}

export function* piperazineCandidates({atoms,bonds,rings=[]}){
 if(!rings.length||atoms.some(a=>a.iso||a.rad)||bonds.some(b=>b.cip))return;
 const el=i=>atoms[i].el;
 const core=rings.find(r=>r.length===6&&r.some((i,p)=>el(i)==='N'&&el(r[(p+3)%6])==='N')&&
    r.filter(i=>el(i)==='C').length===4);
 if(!core)return;
 const adj=atoms.map(()=>[]);
 for(const {a,b,order} of bonds){
  if(core.includes(a)&&core.includes(b)&&order!==1)return;
  adj[a].push({to:b,order});adj[b].push({to:a,order});
 }
 const cyclic=new Set(rings.flat());
 const rest=(p,i)=>adj[i].filter(e=>e.to!==p);
 function alkyl(p,i){
  for(let size=1;size<alkyls.length;size++){
   if(el(i)!=='C'||cyclic.has(i))return;
   const tail=rest(p,i);
   if(!tail.length)return alkyls[size];
   if(tail.length!==1||tail[0].order!==1)return;
   p=i;i=tail[0].to;
  }
 }
 const groups=[];
 let suffix,ester='';
 for(const id of core)for(const {to:i,order} of adj[id]){
  if(core.includes(i))continue;
  let group;
  const tail=rest(id,i);
  if(!tail.length)group=order===2&&el(i)==='O'?'oxo':order===1&&terminals[el(i)];
  if(order===1&&el(i)==='C'){
   group=alkyl(id,i)||aryl(i,false,rings,adj,el);
   const oxo=tail.find(e=>e.order===2&&el(e.to)==='O'&&adj[e.to].length===1);
   if(oxo&&tail.length===2){
    const next=tail.find(e=>e!==oxo),j=next.to;
    if(next.order!==1)return;
    if(el(j)==='O'||el(j)==='N'&&adj[j].length===1){
     if(suffix)return;
     const extra=rest(i,j);
     if(extra.length){
      if(extra.length!==1||extra[0].order!==1)return;
      const name=alkyl(j,extra[0].to);
      if(!name)return;
      ester=name+' ';
     }
     suffix={id,name:el(j)==='N'?'carboxamide':ester||atoms[j].charge===-1?'carboxylate':'carboxylic acid'};
     continue;
    }
    group=aryl(j,true,rings,adj,el)||({methyl:'acetyl',ethyl:'propanoyl',propyl:'butanoyl'})[alkyl(i,j)];
   }
  }
  if(!group)return;
  groups.push({id,group});
 }
 // First minimize the suffix locant, then all substituent locants, then
 // break ties in alphabetical order. Both nitrogens may be the origin.
 const proposals=[];
 for(const ring of orientations(core)){
  if(el(ring[0])!=='N')continue;
  const at=id=>ring.indexOf(id)+1;
  const sorted=groups.map(({id,group})=>({loc:at(id),group})).sort((a,b)=>a.loc-b.loc);
  const names=[...new Set(sorted.map(g=>g.group))].sort((a,b)=>a.replace('(','').localeCompare(b.replace('(','')));
  const priority=[suffix?at(suffix.id):0,...sorted.map(g=>g.loc)];
  const prefixes=names.map(name=>{
   const locs=sorted.filter(g=>g.group===name).map(g=>g.loc);
   priority.push(...locs);
   const m=name.startsWith('(')&&locs.length>1?['','','bis','tris','tetrakis','pentakis','hexakis','heptakis','octakis','nonakis','decakis'][locs.length]:multi[locs.length];
   return locs.join(',')+'-'+m+name;
  });
  const stereo=ring.flatMap(i=>atoms[i].cip?[at(i)+atoms[i].cip]:[]);
  const name=ester+(stereo.length?'('+stereo.join(',')+')-':'')+prefixes.join('-')+'piperazine'+
    (suffix?'-'+at(suffix.id)+'-'+suffix.name:'');
  proposals.push({name,rank:priority.join('')});
 }
 proposals.sort((a,b)=>a.rank.localeCompare(b.rank));
 yield* new Set(proposals.map(p=>p.name));
}
