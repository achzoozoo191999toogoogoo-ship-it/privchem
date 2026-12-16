import {largeSketch} from './large-layout.js';
import {elements} from './data/elements.js?v=isotopes5';

const symbols=new Set(elements.filter(e=>e.number<=118).map(e=>e.symbol));
const invalid=()=>Error('Could not arrange this drawing safely. Your drawing is unchanged.');

// Layout is a one-way coordinate transfer, never a SMILES round trip.
// V3000 atom indices follow the original vertex order, including explicit H.
// Temporary carbon stand-ins give fictional elements their bond geometry.
function depict(rd,atoms,ids,edges){
 const rows=['PrivChem','     RDKit          2D','','  0  0  0  0  0  0  0  0  0  0999 V3000'];
 const line=(...args)=>rows.push('M  V30 '+args.join(' '));
 const index=new Map();
 line('BEGIN CTAB');
 line('COUNTS',ids.length,edges.length,0,0,0);
 line('BEGIN ATOM');
 ids.forEach((id,i)=>{
  const {element,symbol,charge}=atoms[id];
  index.set(id,i+1);
  const real=!(element>118)&&symbols.has(symbol);
  line(i+1,real?symbol:'C',0,0,0,0,...(real&&charge?['CHG='+charge]:[]));
 });
 line('END ATOM');
 line('BEGIN BOND');
 edges.forEach(({a,b,order},i)=>line(i+1,order,index.get(a),index.get(b),...(order===2?['CFG=2']:[])));
 line('END BOND');
 line('END CTAB');
 const block=rows.join('\n')+'\nM  END\n';
 // Perceive hybridization first for straight alkynes and cumulenes. An
 // unfinished drawing can still be laid out without valence perception.
 for(const sanitize of [true,false]){
  let mol;
  try{
   mol=rd.get_mol(block,JSON.stringify({sanitize,removeHs:false}));
   if(!mol||mol.get_num_atoms()!==ids.length||!mol.set_new_coords())continue;
   const xy=JSON.parse(mol.get_json()).molecules[0].conformers[0].coords;
   if(xy.length===ids.length&&xy.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)))
    return xy.map(([x,y])=>({x:x*32,y:-y*32}));
  }finally{mol?.delete();}
 }
 throw invalid();
}

// Avoid recursive graph traversal in WASM for very long chains and rings.
// Take one layer of terminal substituents off the path, then put them back
// in the exact order used by largeSketch. Only the coordinates are copied.
function backbone(ids,links){
 const simple=ids.every(i=>links[i].length<=2);
 const middle=simple?ids:ids.filter(i=>links[i].length>1);
 const inner=i=>simple?links[i]:links[i].filter(e=>links[e.to].length>1);
 if(!middle.length||middle.some(i=>inner(i).length>2))return null;
 const end=middle.find(i=>inner(i).length===1);
 const ring=end===undefined;
 const path=[],orders=[];
 let i=end??middle[0],prev;
 do{
  path.push(i);
  const edge=inner(i).find(e=>e.to!==prev);
  if(!edge)break;
  orders.push(edge.order);
  prev=i;i=edge.to;
 }while(i!==path[0]);
 if(path.length!==middle.length||path.length<3)return null;
 const sides=[];
 const branches=path.map(i=>simple?[]:links[i].filter(e=>links[e.to].length===1).map(e=>{
  sides.push(e.to);return 'C';
 }));
 const order=path.concat(sides);
 if(order.length!==ids.length)return null;
 const layout=largeSketch({ring,branches,bonds:orders});
 const byId=new Map(order.map((id,k)=>[id,layout.atoms[k]]));
 return ids.map(id=>byId.get(id));
}

// Rotate each component as a rigid body. Prefer horizontal chains and
// regular bond directions, with no independent x/y stretching.
function orient(ids,points){
 let best;
 for(const degrees of [0,90,30,-30,60,-60]){
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  const xy=points.map(p=>{
   const x=p.x*c-p.y*s,y=p.x*s+p.y*c;
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
   return {x,y};
  });
  const w=r-l,h=b-t,score=(w+48)*(h+48)*(h>w?1.2:1);
  if(!best||score<best.score-.01)best={ids,xy,w,h,l,t,score};
 }
 return best;
}

export function cleanLayout(rd,sketch){
 const next=structuredClone(sketch);
 const {atoms,bonds}=next;
 const links=atoms.map(()=>[]),seen=new Set(),parts=[];
 for(const edge of bonds){
  const {a,b,order}=edge;
  if(a===b||!atoms[a]||!atoms[b]||atoms[a].kind||atoms[b].kind||![1,2,3,9].includes(order))throw invalid();
  links[a].push({to:b,order,edge});
  links[b].push({to:a,order,edge});
 }
 for(let i=0;i<atoms.length;i++){
  if(seen.has(i))continue;
  const ids=[i],edges=[];
  seen.add(i);
  for(const id of ids)for(const {edge,to} of links[id]){
   if(edge.a===id)edges.push(edge);
   if(!seen.has(to)){seen.add(to);ids.push(to);}
  }
  if(ids.length===1){parts.push({ids,xy:[{x:0,y:0}],l:0,t:0,w:0,h:0});continue;}
  ids.sort((a,b)=>a-b);
  const points=ids.length>=100&&backbone(ids,links);
  parts.push(orient(ids,points||depict(rd,atoms,ids,edges)));
 }
 // Pack disconnected fragments and free particles into separate rows.
 // The editor fits the result using one uniform zoom for the whole sheet.
 const gap=62;
 let area=0,extent=0;
 for(const p of parts){
  area+=(p.w+gap)*(p.h+gap);
  extent=Math.max(extent,p.w+gap);
 }
 const limit=Math.max(extent,Math.sqrt(area*1.8));
 const rows=[];
 let row,top=0;
 for(const p of parts.sort((a,b)=>b.h-a.h||b.w-a.w)){
  if(!row||row.width+p.w+gap>limit){
   row={width:0,height:p.h,parts:[],top};
   rows.push(row);top+=p.h+gap;
  }
  row.parts.push(p);row.width+=p.w+gap;
 }
 for(const {width,height,parts,top:y} of rows){
  let x=260-(width-gap)/2;
  for(const p of parts){
   p.ids.forEach((id,k)=>{
    atoms[id].x=x+p.xy[k].x-p.l;
    atoms[id].y=155-(top-gap)/2+y+(height-p.h)/2+p.xy[k].y-p.t;
   });
   x+=p.w+gap;
  }
 }
 return next;
}
