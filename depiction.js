import {hideCarbon} from './display-options.js';

// Use the same basis for RDKit's SVG output and the drawing editor. Implicit
// SVG coordinates otherwise align the principal axis, tilting ordinary bonds.
export function prepareDepiction(mol,onGraph){
 if(!mol.set_new_coords())return null;
 // Preserve RDKit's angles unless the full graph matches a planar template.
 if(mol.get_num_bonds())mol.straighten_depiction(true);
 const graph=JSON.parse(mol.get_json()).molecules[0];
 onGraph?.(graph);
 const coords=graph.conformers?.[0]?.coords;
 if(!coords||coords.length!==mol.get_num_atoms()||
    !coords.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)))return null;
 const points=coords.map(([x,y])=>({x:x*32,y:-y*32}));
 // For a bare pair of fused rings the shared bond is the natural axis.
 // Five-membered rings cannot put all their bonds on the 30-degree grid.
 const rings=graph.extensions?.find(e=>e.atomRings)?.atomRings??[];
 const acene=bridgedAcene(graph,rings);
 if(acene)return {...orient(acene,[0]),customCoords:true};
 if(rings.length===2&&rings[0].length+rings[1].length===points.length+2){
  const shared=rings[0].filter(i=>rings[1].includes(i));
  if(shared.length===2&&graph.bonds.some(b=>b.atoms.every(i=>shared.includes(i)))){
   const [a,b]=shared.map(i=>points[i]);
   const offset=90-Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
   return orient(points,[offset-Math.round(offset/180)*180]);
  }
 }
 // Use the actual edges of a regular hexagon as the reference. RDKit's
 // straightening can otherwise choose a bond in a different ring system.
 const hex=rings.find(r=>r.length===6&&regularHexagon(r,points));
 if(!hex)return orient(points);
 const [a,b]=hex.map(i=>points[i]);
 const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
 const offset=30*Math.round(angle/30)-angle;
 const centers=[];
 // A salt's disconnected fragments have independent coordinate systems.
 if(rings.length>1&&graph.bonds.length-points.length+1===rings.length){
  for(const ring of rings){
   let x=0,y=0;
   for(const i of ring){x+=points[i].x;y+=points[i].y;}
   centers.push({x:x/ring.length,y:y/ring.length});
  }
 }
 const layout=orient(points,rotations.map(d=>d+offset),centers);
 // Keep the hexagon on the same side for equivalent atom orderings.
 if(centers.length===2&&rings.some(r=>r.length!==6)){
  const i=rings.indexOf(hex),left=centers[i],right=centers[1-i];
  if((left.x-right.x)*layout.c>(left.y-right.y)*layout.s)
   return orient(points,[layout.degrees+180]);
 }
 return layout;
}

// Acenaphthene and aceanthrene. Placing a regular pentagon first skews
// the aromatic rings. Lay out the linear acene first, then close its
// symmetric two-carbon bridge with three bonds of the same length.
function bridgedAcene(graph,rings){
 const n=rings.length-1;
 if(n<2||graph.atoms.length!==4*n+4||graph.bonds.length!==5*n+4)return;
 const pent=rings.find(r=>r.length===5),hexes=rings.filter(r=>r.length===6);
 if(!pent||hexes.length!==n||graph.atoms.some(a=>(a.z??6)!==6||a.stereo||a.chg||a.nRad)||
    graph.bonds.some(b=>b.stereo||![1,2].includes(b.bo??1)))return;
 const aromatic=new Set(graph.extensions?.find(e=>e.aromaticAtoms)?.aromaticAtoms);
 if(!hexes.every(r=>r.every(i=>aromatic.has(i))))return;
 const pair=hexes.filter(r=>pent.filter(i=>r.includes(i)).length===2);
 if(pair.length!==2)return;
 const shared=pair[0].filter(i=>pair[1].includes(i));
 const top=shared.find(i=>pent.includes(i)),bottom=shared.find(i=>!pent.includes(i));
 if(shared.length!==2||top==null||bottom==null)return;
 const xy=Array(graph.atoms.length).fill(null),placed=new Set();
 const L=48,h=Math.sqrt(3)*L/2,y=-L/2-Math.sqrt(L*L-(h-L/2)**2);
 // Walk outwards from the shared vertical edge. A further hexagon must
 // attach at the opposite edge, so angular and cross-linked systems fail.
 for(const [side,first] of pair.entries()){
  const sign=side?1:-1;
  let a=top,b=bottom,ring=first,x=0;
  while(ring){
   const k=ring.indexOf(a),step=ring[(k+1)%6]===b?-1:1;
   const ids=Array.from({length:6},(_,i)=>ring[(k+i*step+6)%6]);
   if(ids[5]!==b||ids.slice(1,5).some(i=>xy[i]))return;
   const middle=x+sign*h,end=x+sign*2*h;
   const coords=[[x,0],[middle,-L/2],[end,0],[end,L],[middle,1.5*L],[x,L]];
   ids.forEach((id,i)=>{const [x,y]=coords[i];xy[id]={x,y};});
   if(ring===first){
    if(!pent.includes(ids[1]))return;
    const bridge=pent.find(i=>i!==top&&!ring.includes(i)&&graph.bonds.some(bond=>
     bond.atoms.includes(i)&&bond.atoms.includes(ids[1])));
    if(bridge==null||xy[bridge])return;
    xy[bridge]={x:sign*L/2,y};
   }
   placed.add(ring);
   x=end;a=ids[2];b=ids[3];
   ring=hexes.find(r=>!placed.has(r)&&r.includes(a)&&r.includes(b));
  }
 }
 if(placed.size!==n||xy.some(p=>!p))return;
 // Keep the longer end on the left when canonicalization reverses the
 // ring order. This template only handles graphs without stereochemistry.
 if(xy.reduce((sum,p)=>sum+p.x,0)>L)for(const p of xy)p.x=-p.x;
 if(graph.bonds.every(({atoms:[i,j]})=>Math.abs(Math.hypot(xy[i].x-xy[j].x,xy[i].y-xy[j].y)-L)<1e-6))return xy;
}

// RDKit groups H on heteroatoms and, with explicitMethyl, terminal carbons.
// Internal carbons need labels too. Use the molecule's actual H counts
// so isotopic H, radicals and stereochemical bonds are never redrawn as H.
function carbonLabels({atoms,bonds},skeletal){
 const degree=new Uint32Array(atoms.length);
 for(const {atoms:[i,j]} of bonds){degree[i]++;degree[j]++;}
 const labels={};
 atoms.forEach(({z=6,impHs,isotope,chg,nRad},i)=>{
  if(z!==6)return;
  // RDKit's skeletal mode hides the hydrogen counts on annotated carbons
  // too. Keep their complete labels and leave lone atoms to RDKit.
  if(skeletal){
   if(!degree[i]||!(isotope||chg||nRad))return;
  }else if(!impHs||degree[i]<2)return;
  const mass=isotope?'<sup>'+isotope+'</sup>':'';
  const count=impHs>1?'<sub>'+impHs+'</sub>':'';
  const charge=chg?'<sup>'+(Math.abs(chg)>1?Math.abs(chg):'')+(chg>0?'+':'-')+'</sup>':'';
  labels[i]=mass+'C'+(impHs?'H'+count:'')+charge;
 });
 return labels;
}

// RDKit's SVG writer takes its coordinates from a conformer. Use a
// short-lived V3000 copy with only the x/y columns changed, checking the
// complete isomeric SMILES before drawing. Never edit the original molecule.
export function depictionSVG(rd,mol,options){
 let atomLabels;
 const skeletal=hideCarbon();
 const layout=prepareDepiction(mol,graph=>{atomLabels=carbonLabels(graph,skeletal);});
 const render=(m,rotate)=>m.get_svg_with_highlights(JSON.stringify({
  explicitMethyl:!skeletal,atomLabels,baseFontSize:.4,...options,rotate
 }));
 if(!layout?.customCoords)return render(mol,layout?.degrees??0);
 let copy;
 try{
  const block=mol.get_v3Kmolblock().replace(/^(M  V30 (\d+) C )\S+ \S+ /gm,(_,prefix,index)=>{
   const {x,y}=layout.xy[index-1];
   return prefix+(x/32).toFixed(8)+' '+(-y/32).toFixed(8)+' ';
  });
  copy=rd.get_mol(block);
  if(copy?.is_valid()&&copy.get_smiles()===mol.get_smiles())return render(copy,0);
 }catch{/* Keep the original depiction on any exchange failure. */}
 finally{copy?.delete();}
 return render(mol,0);
}

function regularHexagon(ring,points){
 // Exclude distorted or bridged cycles with six atoms but no hexagonal grid.
 return ring.every((i,k)=>{
  const a=points[ring[(k+5)%6]],b=points[i],c=points[ring[(k+1)%6]];
  const ux=a.x-b.x,uy=a.y-b.y,vx=c.x-b.x,vy=c.y-b.y;
  return Math.abs((ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy))+.5)<.0001;
 });
}

// Prefer a horizontal bounding box across thumbnails and full size views.
// The area term keeps long chains extended along the page, not diagonally.
const rotations=[0,90,30,-30,60,-60];
export function orient(points,angles=rotations,centers=[]){
 let best;
 for(const degrees of angles){
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const p of points){
   const x=p.x*c-p.y*s,y=p.x*s+p.y*c;
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
  }
  const w=r-l,h=b-t;
  // Prefer level ring centers over a slightly more compact bounding box.
  let top=Infinity,bottom=-Infinity;
  for(const p of centers){
   const y=p.x*s+p.y*c;
   top=Math.min(y,top);bottom=Math.max(y,bottom);
  }
  const spread=centers.length?bottom-top:0;
  const score=Math.max((w+48)/1.6,h+48)+.5*Math.sqrt((w+48)*(h+48))+.5*spread;
  if(!best||score<best.score-.01)best={degrees,w,h,l,t,score,c,s};
 }
 const {c,s}=best;
 best.xy=points.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c}));
 return best;
}
