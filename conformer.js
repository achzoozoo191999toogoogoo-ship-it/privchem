// Approximate rotamers of the relaxed geometry, not energy minima.
// Rotate one intact side of a bridge, preserving bond lengths, angles,
// ring geometry, and the handedness of every stereocentre.
const distance2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
const subtract=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const heavy=(a,b)=>a.links.find(e=>e.to!==b&&e.to.num!==1)?.to;
const pi=a=>a.links.some(e=>e.order>1);
// Exclude restricted single bonds to carbonyl, imine and sulfonyl groups.
const restricted=(a,b)=>[7,8,16].includes(a.num)&&[6,15,16].includes(b.num)&&
 b.links.some(e=>e.order===2&&[7,8,16].includes(e.to.num));

function movable(a,b){
 const side=new Set([b]);
 for(const p of side)for(const {to} of p.links){
  if(to===a){
   if(p===b)continue;
   return null; // Another path around a ring.
  }
  side.add(to);
 }
 return side;
}

function* rotors({bonds}){
 for(const {a,b,order,aromatic} of bonds){
  if(order!==1||aromatic||![a,b].every(p=>[6,7,8,14,15,16].includes(p.num)))continue;
  if(restricted(a,b)||restricted(b,a))continue;
  if([a,b].some(p=>p.links.some(e=>e.order===3)))continue;
  const l=heavy(a,b),r=heavy(b,a);
  if(!l||!r)continue;
  const side=movable(a,b);
  if(!side)continue;
  const axis=subtract(b,a),length=Math.sqrt(dot(axis,axis));
  if(length<1e-6)continue;
  const u={x:axis.x/length,y:axis.y/length,z:axis.z/length};
  const v=cross(u,subtract(l,a)),w=cross(u,subtract(r,b));
  if(dot(v,v)<.01||dot(w,w)<.01)continue;
  const torsion=Math.atan2(dot(u,cross(v,w)),dot(v,w));
  const angles=pi(a)&&pi(b)?[45,-45,135,-135]:[180,60,-60];
  yield {a,b,u,side,angles:angles.map(d=>d*Math.PI/180-torsion)};
 }
}

function rotate(original,{a,b,u,side},angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 const result=original.map(p=>({...p}));
 for(const point of side){
  if(point===b)continue;
  const p=subtract(point,a),q=cross(u,p),k=dot(u,p)*(1-c);
  const out=result[point.i];
  for(const axis of ['x','y','z'])out[axis]=a[axis]+c*p[axis]+s*q[axis]+k*u[axis];
 }
 return result;
}

function clashes(points,xyz,{a,b,side}){
 // Only distances across the split can change. Ignore pre-existing close
 // contacts unless a rotation makes them worse.
 for(const p of side)if(p!==b)for(const q of points){
  if(side.has(q)||q===a)continue;
  const min=(p.num===1?.73:1.16)+(q.num===1?.73:1.16);
  const d=distance2(xyz[p.i],xyz[q.i]);
  if(d<min*min&&d+.01<distance2(p,q))return true;
 }
 return false;
}

function distinct(atoms,a,b){
 // Distances are insensitive to camera rotations, translation and motion
 // of hydrogens alone. Tolerate small variations in the starting geometry.
 for(let i=0;i<atoms.length;i++)for(let j=0;j<i;j++){
  const u=atoms[i].i,v=atoms[j].i;
  if(Math.abs(Math.sqrt(distance2(a[u],a[v]))-Math.sqrt(distance2(b[u],b[v])))>.22)return true;
 }
 return false;
}

export function conformers(model){
 const {points}=model;
 const original=points.map(({x,y,z})=>({x,y,z}));
 const result=[original];
 // Keep the viewer responsive for large models and long implicit-H chains.
 if(points.length>256||points.length<4)return result;
 const atoms=points.filter(p=>p.num!==1);
 if(atoms.length<4)return result;
 let tries=0;
 for(const rotor of rotors(model))for(const angle of rotor.angles){
  if(++tries>60)return result;
  if(Math.cos(angle)>.96)continue;
  const xyz=rotate(original,rotor,angle);
  if(clashes(points,xyz,rotor)||result.some(prev=>!distinct(atoms,xyz,prev)))continue;
  for(const key of ['x','y','z']){
   const values=xyz.map(p=>p[key]);
   const centre=(Math.min(...values)+Math.max(...values))/2;
   for(const p of xyz)p[key]-=centre;
  }
  result.push(xyz);
  if(result.length===10)return result;
 }
 return result;
}
