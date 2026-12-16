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
 const rings=graph.extensions?.find(e=>e.atomRings)?.atomRings;
 if(rings?.length===2&&rings[0].length+rings[1].length===points.length+2){
  const shared=rings[0].filter(i=>rings[1].includes(i));
  if(shared.length===2&&graph.bonds.some(b=>b.atoms.every(i=>shared.includes(i)))){
   const [a,b]=shared.map(i=>points[i]);
   const offset=90-Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
   return orient(points,[offset-Math.round(offset/180)*180]);
  }
 }
 return orient(points);
}

// Prefer a horizontal bounding box across thumbnails and full size views.
// The area term keeps long chains extended along the page, not diagonally.
export function orient(points,angles=[0,90,30,-30,60,-60]){
 let best;
 for(const degrees of angles){
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const p of points){
   const x=p.x*c-p.y*s,y=p.x*s+p.y*c;
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
  }
  const w=r-l,h=b-t;
  const score=Math.max((w+48)/1.6,h+48)+.5*Math.sqrt((w+48)*(h+48));
  if(!best||score<best.score-.01)best={degrees,w,h,l,t,score,c,s};
 }
 const {c,s}=best;
 best.xy=points.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c}));
 return best;
}
