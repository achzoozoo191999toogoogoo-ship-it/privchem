// Use the same basis for RDKit's SVG output and the drawing editor. Implicit
// SVG coordinates otherwise align the principal axis, tilting ordinary bonds.
export function prepareDepiction(mol){
 if(!mol.set_new_coords())return null;
 // Rotate the entire structure, including wedges and rings. Never round
 // individual atom coordinates or change the angles within a ring.
 if(mol.get_num_bonds())mol.straighten_depiction(true);
 const graph=JSON.parse(mol.get_json()).molecules[0];
 const coords=graph.conformers?.[0]?.coords;
 if(!coords||coords.length!==mol.get_num_atoms()||
    !coords.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)))return null;
 const points=coords.map(([x,y])=>({x:x*32,y:-y*32}));
 // For a bare pair of fused rings the shared bond is the natural axis.
 // Five-membered rings cannot put all their bonds on the 30-degree grid.
 const rings=graph.extensions?.find(e=>e.atomRings)?.atomRings??[];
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
