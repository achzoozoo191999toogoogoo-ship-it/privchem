// Number the porphyrin ligand according to TP-1. The explicit two-metal
// bridge is a PrivChem extension. Accept a name only after rebuilding the
// complete graph (including the metal bond and all stereochemistry).
// https://iupac.qmul.ac.uk/tetrapyrrole/TP1.html
// https://iupac.qmul.ac.uk/tetrapyrrole/TP8.html
import {porphyrinCore} from './porphyrin-core.js';
import {multiplier} from './numbers.js';
const roots=['','meth','eth','prop','but','pent','hex','hept','oct','non','dec'];
const enclose=s=>/^[a-z]+$/.test(s)?s:'['+s+']';
const alpha=s=>s.replace(/^\([EZ]\)-/,'').replace(/[^a-z]/g,'');
function prefixes(parts){
 const groups=new Map();
 for(const [pos,name] of parts){
  if(!name)return null;
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(pos);
 }
 const order=[...groups.keys()].sort((a,b)=>alpha(a).localeCompare(alpha(b)));
 return order.map(s=>{
  const locs=groups.get(s).sort((a,b)=>a-b);
  const multi=locs.length===1?'':enclose(s)===s?multiplier(locs.length):['','','bis','tris','tetrakis'][locs.length];
  return locs.join(',')+'-'+multi+enclose(s);
 }).join('-');
}
function substituents({atoms,bonds,rings},core){
 const adj=atoms.map(()=>new Map());
 for(const edge of bonds){
  adj[edge.a].set(edge.b,edge);
  adj[edge.b].set(edge.a,edge);
 }
 const used=new Set([...core.ring,...core.nitrogens,...core.metals]);
 const cycle=new Map();
 for(const r of rings){
  if(r.some(id=>used.has(id)))continue;
  if(r.length!==6||r.some(id=>cycle.has(id)))return null;
  for(const id of r)cycle.set(id,r);
 }
 const symbol=i=>atoms[i].el;
 const neighbors=i=>[...adj[i].keys()];
 const val=(a,b)=>adj[a].get(b).order;
 function cyclic(start,parent){
  const ring=cycle.get(start);
  const o=ring.find(i=>symbol(i)==='O');
  const oxane=o!==undefined;
  if(ring.some(i=>i!==o&&symbol(i)!=='C'))return null;
  const origin=oxane?o:start;
  const path=ring.slice(ring.indexOf(origin)).concat(ring.slice(0,ring.indexOf(origin)));
  for(const [i,j] of path.entries()){
   const prev=path[(i+5)%6],next=path[(i+1)%6];
   if(val(prev,j)+val(j,next)!==(oxane?2:3))return null;
   used.add(j);
  }
  const attachments=[];
  for(const i of path)for(const j of neighbors(i)){
   if(ring.includes(j)||j===parent)continue;
   if(val(i,j)!==1)return null;
   attachments.push([i,side(j,i)]);
  }
  const variants=[path,[origin,...path.slice(1).reverse()]].map(ids=>{
   const loc=ids.indexOf(start)+1;
   const parts=attachments.map(([id,s])=>[ids.indexOf(id)+1,s]);
   const pre=prefixes(parts);
   return {loc,order:parts.map(p=>p[0]).sort().join(''),text:pre==null?null:pre+(oxane?'oxan-'+loc+'-yl':'phenyl')};
  });
  return variants.sort((a,b)=>a.loc-b.loc||a.order.localeCompare(b.order))[0].text;
 }
 function carbon(start,parent){
  const chains=[];
  function walk(i,p,path){
   const next=neighbors(i).filter(j=>j!==p&&symbol(j)==='C'&&!cycle.has(j));
   if(!next.length)chains.push(path);
   for(const j of next){
    if(path.includes(j)||used.has(j))throw Error('Unsupported bridge');
    walk(j,i,path.concat(j));
   }
  }
  walk(start,parent,[start]);
  const chain=chains.sort((a,b)=>b.length-a.length)[0];
  const n=chain.length;
  const root=roots[n]||multiplier(n)?.slice(0,-1);
  if(!root)return null;
  const parts=[];
  let ene=0,stereo='';
  for(const [i,id] of chain.entries()){
   used.add(id);
   for(const j of neighbors(id)){
    if(j===parent||j===chain[i-1])continue;
    const order=val(id,j);
    if(j===chain[i+1]){
     if(order===1)continue;
     if(order!==2||ene)return null;
     ene=i+1;
     const cip=adj[id].get(j).cip;
     if(cip)stereo='('+cip+')-';
    }else if(order===2&&['O','N'].includes(symbol(j))&&adj[j].size===1){
     used.add(j);
     parts.push([i+1,symbol(j)==='O'?'oxo':'imino']);
    }else if(order===1)parts.push([i+1,side(j,id)]);
    else return null;
   }
  }
  const pre=prefixes(parts);
  if(pre==null)return null;
  const stem=ene?n===2?'ethenyl':root+'-'+ene+'-enyl':root+'yl';
  return stereo+(n===1?pre.replace(/^1-/,''):pre)+stem;
 }
 function side(i,parent){
  if(used.has(i))return null;
  if(cycle.has(i))return cyclic(i,parent);
  if(symbol(i)==='C')return carbon(i,parent);
  used.add(i);
  const more=neighbors(i).filter(j=>j!==parent);
  if(more.some(j=>val(i,j)!==1))return null;
  if(!more.length)return {O:'hydroxy',N:'amino',F:'fluoro',Cl:'chloro',Br:'bromo',I:'iodo',S:'sulfanyl'}[symbol(i)];
  const subs=more.map(j=>side(j,i));
  if(subs.some(s=>!s))return null;
  const [s]=subs;
  if(symbol(i)==='O'&&more.length===1){
   if(s==='hydroxy')return 'hydroperoxy';
   if(s.endsWith('methyl')&&!s.includes('['))return s.slice(0,-2)+'oxy';
   return enclose(s)+'oxy';
  }
  if(symbol(i)==='N'&&more.length===1)return enclose(s)+'amino';
  if(symbol(i)==='S'&&more.length===2&&atoms[i].h===1){
   const [a,b]=subs.sort();
   return enclose(a)+'('+b+')-λ4-sulfanyl';
  }
  return null;
 }
 const result=core.substituents.map(({locant,root})=>[locant,side(root,core.ring[locant-1])]);
 return used.size===atoms.length&&result.every(p=>p[1])?result:null;
}
function metalName(elements,symbol){
 return elements.find(e=>e.symbol===symbol&&e.number<=118)?.name;
}
// Insert the explicit bridge through a fresh SMILES closure without dropping
// E/Z bonds or silently replacing an N–metal bond by disconnected ions.
export function porphyrinSmiles(input,{parse,inspect,elements}){
 const m=input.match(/^\[μ-(.*)porphyrinato-κN21:κN23\]di([a-z]+)\(([A-Z][a-z]?)–\3\)$/u);
 if(!m||metalName(elements,m[3])!==m[2])return null;
 const ligand=parse(m[1]+'porphyrin');
 if(!ligand)return null;
 return inspect(ligand,(mol,graph)=>{
  const core=porphyrinCore(graph);
  if(!core||core.metals.length)return null;
  const hydrogens=core.nitrogens.filter(i=>graph.atoms[i].h===1);
  if(hydrogens.length!==2)return null;
  let digit=99;
  while(digit>=10&&ligand.includes('%'+digit))digit--;
  if(digit<10)return null;
  const bond='%'+digit;
  let index=0,seen=0;
  const out=ligand.replace(/(\[[^\]]+\]|Cl|Br|[BCNOPSFIbcnops])((?:%\d\d|\d)*)/g,(all,token,links)=>{
   if(!hydrogens.includes(index++))return all;
   seen++;
   const n=token==='[nH]'?'n':'N';
   return n+links+(seen===1?'(['+m[3]+']['+m[3]+']'+bond+')':bond);
  });
  if(index!==graph.atoms.length||seen!==2)return null;
  return inspect(out,m=>m.get_smiles());
 });
}
export function porphyrinName(mol,graph,tools){
 if(graph.atoms.some(a=>a.iso||a.charge||a.cip||a.rad))return null;
 const core=porphyrinCore(graph);
 if(!core)return null;
 const groups=substituents(graph,core);
 if(!groups)return null;
 const ids=core.nitrogens.map((n,i)=>graph.atoms[n].h?i+21:null).filter(Boolean);
 const bound=core.metals.length>0;
 const symbol=bound&&graph.atoms[core.metals[0]].el;
 if(bound&&graph.atoms[core.metals[1]].el!==symbol)return null;
 // OPSIN's porphyrin parent fixes the two pyrrolic nitrogens at 21,23.
 const offset=(bound?core.metalLocants:ids)[0]===21?0:5;
 const choices=[];
 for(const turn of [offset,offset+10])for(const reverse of [false,true]){
  const numbered=groups.map(([i,s])=>{
   const pos=(i-1+turn)%20;
   return [1+(reverse?(23-pos)%20:pos),s];
  });
  const pre=prefixes(numbered);
  const score=numbered.map(p=>String(p[0]).padStart(2,'0')).sort().join('');
  choices.push({score,pre});
 }
 const {pre}=choices.sort((a,b)=>a.score.localeCompare(b.score)||a.pre.localeCompare(b.pre,undefined,{numeric:true}))[0];
 const ligand=pre+'porphyrin';
 if(!bound)return tools.inspect(tools.parse(ligand),m=>m.get_smiles())===mol.get_smiles()?ligand:null;
 const name='[μ-'+ligand+'ato-κN21:κN23]di'+metalName(tools.elements,symbol)+'('+symbol+'–'+symbol+')';
 return porphyrinSmiles(name,tools)===mol.get_smiles()?name:null;
}
