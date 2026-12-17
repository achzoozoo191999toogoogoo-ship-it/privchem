import {multiplier} from './numbers.js';
const roots=['','meth','eth','prop','but','pent','hex','hept','oct','non'];
const stem=n=>roots[n]||multiplier(n)?.slice(0,-1);
const ends={O:'hydroxy',N:'amino',F:'fluoro',Cl:'chloro',Br:'bromo',I:'iodo',S:'sulfanyl'};

// Propose azanium names for a positively charged nitrogen with independent
// alkyl arms. In particular this works for new combinations and chain lengths
// absent from the CID table. OPSIN must still reconstruct the full structure.
export function azaniumName({atoms,bonds}){
 const n=atoms.findIndex(a=>a.el==='N'&&a.charge===1);
 if(n<0||atoms.some((a,i)=>a.iso||a.rad||a.cip||(i!==n&&a.charge)))return;
 const neighbours=atoms.map(()=>[]);
 for(const {a,b,order} of bonds){
  if(order!==1)return;
  neighbours[a].push(b);neighbours[b].push(a);
 }
 if(atoms[n].h+neighbours[n].length!==4)return;
 const seen=new Set([n]),groups=new Map();
 for(let p of neighbours[n]){
  let length=0,ending='',previous=n;
  while(true){
   if(seen.has(p))return; // Bridged or cyclic nitrogen needs a different parent.
   seen.add(p);
   const atom=atoms[p],next=neighbours[p].filter(i=>i!==previous);
   if(atom.el==='C'){
    if(next.length>1)return;
    length++;
   }else if(next.length)return;
   else if(atom.el==='H'&&!length)break;
   else if(Object.hasOwn(ends,atom.el))ending=ends[atom.el];
   else return;
   if(!next.length)break;
   previous=p;p=next[0];
  }
  if(!length&&!ending)continue;
  const root=stem(length);
  if(length&&!root)return;
  const group=(ending&&length>1?length+'-':'')+ending+(length?root+'yl':'');
  groups.set(group,(groups.get(group)||0)+1);
 }
 if(seen.size!==atoms.length)return;
 const sorted=Array.from(groups).sort(([a],[b])=>a.replace(/^\d+-/,'').localeCompare(b.replace(/^\d+-/,''),'en'));
 const parts=sorted.map(([name,count],i)=>{
  if(count>1&&/^\d/.test(name))return ['','','bis','tris','tetrakis'][count]+'('+name+')';
  if(i&&sorted.length>2&&/^\d/.test(name))return '('+name+')';
  return multiplier(count)+name;
 });
 return (parts.length===2?parts[0]+'('+parts[1]+')':parts.join('-'))+'azanium';
}
