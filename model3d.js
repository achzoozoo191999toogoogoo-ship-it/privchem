// An approximate geometry, built entirely in the browser. RDKit supplies the
// molecular graph and a 2D seed. The relaxed model is never a measured conformer.
import {preload} from './molecule.js';
import {largeInfo} from './numbers.js';
import {largeSketch} from './large-layout.js';

const colors = {1:0xf5f7ff,5:0xf9ad93,6:0x485466,7:0x3267f5,8:0xff3833,9:0x75dd50,
  11:0x9c65ed,12:0x8ee435,14:0xdca771,15:0xff8a21,16:0xffd72c,17:0x39c842,
  19:0x9b4dd7,20:0x69db51,26:0xde701c,29:0xc87d47,35:0xb1372b,53:0x9349bd};
const radii = {1:.32,5:.84,6:.76,7:.71,8:.66,9:.57,14:1.11,15:1.07,16:1.05,17:1.02,35:1.2,53:1.39};

// A planar layout of fullerenes typically folds back on itself. Seed a carbon
// cage from the three slowest nonconstant modes of its adjacency matrix.
function cage(points) {
  const n = points.length;
  let axes = [1,2,3].map(k => points.map(p => Math.sin((p.i+1)*(1.3+k))));
  for (let t=0;t<110;t++) {
    const next = [];
    for (const v of axes) {
      const axis = points.map(p => v[p.i] + p.links.reduce((s,e)=>s+v[e.to.i],0));
      const mean = axis.reduce((a,b)=>a+b)/n;
      for (let i=0;i<n;i++) axis[i] -= mean;
      for (const u of next) {
        const dot = axis.reduce((s,x,i)=>s+x*u[i],0);
        for (let i=0;i<n;i++) axis[i] -= dot*u[i];
      }
      const norm = Math.hypot(...axis);
      if (norm < 1e-8) return;
      next.push(axis.map(x=>x/norm));
    }
    axes = next;
  }
  const scale = Math.sqrt(n/3)*3.6;
  for (const p of points) [p.x,p.y,p.z] = axes.map(axis=>axis[p.i]*scale);
}

// Project a signed-volume constraint on four ordered neighbours at stereocenters.
function orient({vertices:[a,b,c,d],sign}) {
  const sub = p => [p.x-d.x,p.y-d.y,p.z-d.z];
  const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
  const u=sub(a),v=sub(b),w=sub(c),g=cross(v,w);
  const volume = u[0]*g[0]+u[1]*g[1]+u[2]*g[2];
  if (sign*volume > 1) return;
  const h=cross(w,u), k=cross(u,v), l=g.map((x,i)=>-x-h[i]-k[i]);
  const delta = (sign-volume)/([g,h,k,l].flat().reduce((s,x)=>s+x*x,.01));
  const move=(p,r)=>{p.x+=delta*r[0];p.y+=delta*r[1];p.z+=delta*r[2];};
  move(a,g);move(b,h);move(c,k);move(d,l);
}

function constrain(a,b,length,strength) {
  const x=b.x-a.x, y=b.y-a.y, z=b.z-a.z;
  const d=Math.sqrt(x*x+y*y+z*z);
  if (d<1e-8) return;
  const f=(d-length)*.5*strength/d;
  a.x+=f*x;a.y+=f*y;a.z+=f*z;
  b.x-=f*x;b.y-=f*y;b.z-=f*z;
}

function geometry(mol) {
  const coords = mol.conformers[0].coords;
  const ext = mol.extensions?.find(e=>e.name==='rdkitRepresentation');
  const aromatic = new Set(ext?.aromaticBonds);
  const points = mol.atoms.map((atom,i)=>{
    const num=atom.z ?? 6;
    if (!num) throw new Error('No element for wildcard atom');
    const color = num===1 && atom.isotope>=2 ? (atom.isotope===2?0xb5e2ff:0x7ac4f5) : colors[num] || 0x7ca3bb;
    return {i,num,x:coords[i][0],y:coords[i][1],z:.38*Math.sin((i+1)*2.32),
      color,r:num===1 ? .255 : num>16 ? .52 : .41, cov:radii[num] || 1.24, links:[], near:new Set()};
  });
  const angles=[], chiral=[], planar=[], straight=[];
  const bonds=mol.bonds.map(({atoms:[i,j],bo=1},k)=>{
    const a=points[i], b=points[j], order=aromatic.has(k)?1.5:bo;
    const length=a.cov+b.cov-(order===1.5 ? .12 : order===2 ? .16 : order===3 ? .3 : 0);
    a.links.push({to:b,length,order});b.links.push({to:a,length,order});
    a.near.add(b);b.near.add(a);
    return {a,b,length,order:bo,aromatic:order===1.5};
  });
  for (const p of points) {
    const links=p.links;
    const stereo=mol.atoms[p.i].stereo;
    if (links.length===4 && (stereo==='cw'||stereo==='ccw')) {
      chiral.push({vertices:links.map(e=>e.to),sign:stereo==='ccw'?1:-1});
    }
    const pi=links.filter(e=>e.order>1);
    const linear=links.length===2 && (pi.some(e=>e.order===3)||pi.length===2&&pi.every(e=>e.order===2));
    if (linear) straight.push(p);
    const amide=p.num===7&&links.some(e=>e.to.links.some(x=>x.order===2&&x.to.num===8));
    const trigonal=links.length<=3 && (pi.length || amide || p.num===5 || p.num===6&&links.length===3&&!mol.implicitH);
    const squarePlanar=links.length===4 && [46,78,79].includes(p.num);
    const cos=linear?-1:trigonal?-.5:links.length>4?0:p.num===8?-.25:p.num===7&&links.length===3?-.29:-1/3;
    for (let i=0;i<links.length;i++) for (let j=0;j<i;j++) {
      const {to:a,length:x}=links[i], {to:b,length:y}=links[j];
      // Three- and four-membered rings cannot adopt ideal tetrahedral angles.
      if (a.links.some(e=>e.to===b)) continue;
      const square=a.links.some(e=>e.to!==p && e.to.links.some(f=>f.to===b));
      const target=squarePlanar ? ((a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y)<-1?-1:0) : square?0:cos;
      const length=Math.sqrt(x*x+y*y-2*x*y*target);
      angles.push({a,b,length});
      a.near.add(b);b.near.add(a);
    }
  }
  // Constrain the separation across each double or aromatic bond using the
  // cis/trans orientation in RDKit's depiction.
  for (const {a,b,length,order,aromatic} of bonds) {
    if (!aromatic && order!==2) continue;
    const side=p=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
    for (const l of a.links) for (const r of b.links) {
      if (l.to===b || r.to===a || l.to===r.to || l.to.near.has(r.to)) continue;
      const x=l.length,y=r.length;
      planar.push({a:l.to,b:r.to,length:Math.hypot(length+(x+y)*.5,.866*(side(l.to)*side(r.to)>0?x-y:x+y))});
    }
  }
  const carbonCage=[60,70].includes(points.length) && points.every(p=>p.num===6 && p.links.length===3);
  if (carbonCage) {
    cage(points);
    planar.length=0; // A curved cage cannot also satisfy planar ring constraints.
  }
  for (const ring of ext?.atomRings || []) {
    if (ring.length===6 && ring.every(i=>points[i].links.length===4)) {
      ring.forEach((i,j)=>{
        const p=points[i], z=j%2 ? .3 : -.3;
        p.z=z;
        const hs=p.links.filter(e=>e.to.num===1);
        // Seed alternating axial hydrogens for chair-like conformations.
        if (hs.length===2) {
          const h=hs[0].to;
          h.x=p.x;h.y=p.y;h.z=z+Math.sign(z);
          hs[1].to.z=z-Math.sign(z)*.3;
        }
      });
    }
  }
  // Keep distant atoms apart. Sorting along x avoids a complete all-pairs
  // scan on every pass for extended structures.
  const sorted=points.slice();
  for (let pass=0;pass<90;pass++) {
    if (pass<78 && !(pass%2)) {
      sorted.sort((a,b)=>a.x-b.x);
      for (let i=0;i<sorted.length;i++) {
        const a=sorted[i];
        for (let j=i+1;j<sorted.length;j++) {
          const b=sorted[j];
          if (b.x-a.x>3) break;
          if (a.near.has(b)) continue;
          const min=1.1+(a.r+b.r)*1.9;
          if ((b.x-a.x)**2+(b.y-a.y)**2+(b.z-a.z)**2 < min*min) constrain(a,b,min,.38);
        }
      }
    }
    for (const c of chiral) orient(c);
    for (const t of planar) constrain(t.a,t.b,t.length,.2);
    for (const t of angles) constrain(t.a,t.b,t.length,.46);
    for (const t of bonds) constrain(t.a,t.b,t.length,.96);
    // A distance target alone becomes ill-conditioned near 180 degrees.
    for (const p of straight) {
      const [{to:a,length:u},{to:b,length:v}]=p.links;
      for (const axis of ['x','y','z']) {
        const delta=(p[axis]-(v*a[axis]+u*b[axis])/(u+v))/3;
        p[axis]-=2*delta;a[axis]+=delta;b[axis]+=delta;
      }
    }
  }
  for (const axis of ['x','y','z']) {
    let lo=Infinity,hi=-Infinity;
    for (const p of points) {lo=Math.min(lo,p[axis]-p.r);hi=Math.max(hi,p[axis]+p.r);}
    for (const p of points) p[axis]-=(lo+hi)*.5;
  }
  return {points,bonds};
}

// Orthographic sphere/cylinder intersections with a shared depth buffer. Unlike
// painting whole bonds back-to-front, this also handles crossed and end-on bonds.
function paint(ctx, model, scale, pixels, depth) {
  const {width:w,height:h,data}=pixels;
  data.fill(0);
  depth.fill(-Infinity);
  function shade(i,z,x,y,n,color) {
    if (z<=depth[i]) return;
    depth[i]=z;
    const diffuse=Math.max(0,-.38*x-.52*y+.764*n);
    const light=.46+.64*diffuse;
    const gloss=Math.max(0,-.202*x-.277*y+.94*n);
    const g=gloss*gloss, g4=g*g, g8=g4*g4, g16=g8*g8;
    const spec=112*g16*g16+16*g8+16*(1-n)*(1-n);
    const k=i*4;
    data[k]=(color>>16)*light+spec;
    data[k+1]=((color>>8)&255)*light+spec;
    data[k+2]=(color&255)*light+spec;
    data[k+3]=255;
  }
  for (const p of model.points) {
    const x=p.u=w/2+p.x*scale, y=p.v=h/2-p.y*scale, r=p.r*scale, z=p.z*scale;
    const right=Math.min(w-1,x+r),bottom=Math.min(h-1,y+r);
    for (let j=Math.max(0,Math.ceil(y-r));j<=bottom;j++) {
      const dy=(j-y)/r;
      for (let i=Math.max(0,Math.ceil(x-r));i<=right;i++) {
        const dx=(i-x)/r, d=1-dx*dx-dy*dy;
        if (d<=0) continue;
        const nz=Math.sqrt(d);
        shade(j*w+i,z+nz*r,dx,dy,nz,p.color);
      }
    }
  }
  for (const {a,b,order} of model.bonds) {
    const dx=b.u-a.u,dy=b.v-a.v,dz=(b.z-a.z)*scale,len=Math.hypot(dx,dy);
    if (len<.1) continue;
    const ux=dx/len,uy=dy/len,d=Math.hypot(len,dz),sin=dz/d,cos=len/d;
    const count=order===2||order===3?order:1;
    const r=Math.max(.65,scale*(count===1 ? .123 : .076));
    for (let k=0;k<count;k++) {
      const off=(k-(count-1)/2)*r*2.55;
      const x=a.u-uy*off,y=a.v+ux*off;
      const left=Math.max(0,Math.ceil(x+Math.min(0,dx)-r)),right=Math.min(w-1,x+Math.max(0,dx)+r);
      const top=Math.max(0,Math.ceil(y+Math.min(0,dy)-r)),bottom=Math.min(h-1,y+Math.max(0,dy)+r);
      for (let j=top;j<=bottom;j++) for (let i=left;i<=right;i++) {
        const across=(-(i-x)*uy+(j-y)*ux)/r;
        if (Math.abs(across)>1) continue;
        const high=Math.sqrt(1-across*across), along=(i-x)*ux+(j-y)*uy + high*r*sin;
        if (along<0 || along>len) continue;
        const z=a.z*scale+along*dz/len+high*r*cos;
        shade(j*w+i,z,-sin*high*ux-uy*across,-sin*high*uy+ux*across,
          high*cos,along<len*.5?a.color:b.color);
      }
    }
  }
  ctx.putImageData(pixels,0,0);
}

function viewer(canvas, model, label) {
  const ctx=canvas.getContext('2d');
  const controller=new AbortController(), pointers=new Map();
  const on=(type,handler,options)=>canvas.addEventListener(type,handler,{signal:controller.signal,...options});
  const previous={cursor:canvas.style.cursor,touchAction:canvas.style.touchAction};
  const oldAttrs=['aria-label','role','tabindex'].map(k=>[k,canvas.getAttribute(k)]);
  let pixels,depth,zoom=1,frame=0;
  let fitX,fitY;
  function draw() {
    frame=0;
    const w=canvas.clientWidth||360,h=canvas.clientHeight||260;
    const ratio=Math.min(2.5,Math.max(2,globalThis.devicePixelRatio||1),Math.sqrt(1.6e6/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if (!pixels || width!==pixels.width || height!==pixels.height) {
      canvas.width=width;canvas.height=height;
      if (canvas.clientWidth===width) canvas.style.width=w+'px';
      if (canvas.clientHeight===height) canvas.style.height=h+'px';
      pixels=ctx.createImageData(width,height);
      depth=new Float32Array(width*height);
    }
    // Keep the same scale on rotation unless a long end would be clipped.
    let scale=Math.min(130*ratio,.44*width/fitX,.43*height/fitY);
    for (const p of model.points) {
      scale=Math.min(scale,.48*width/(Math.abs(p.x)+p.r),.48*height/(Math.abs(p.y)+p.r));
    }
    paint(ctx,model,zoom*scale,pixels,depth);
  }
  function schedule() { if (!frame) frame=requestAnimationFrame(draw); }
  function rotate(dx,dy) {
    const c=Math.cos(dx),s=Math.sin(dx),u=Math.cos(dy),v=Math.sin(dy);
    for (const p of model.points) {
      const z=c*p.z-s*p.x;
      p.x=c*p.x+s*p.z;
      p.z=u*z+v*p.y;
      p.y=u*p.y-v*z;
    }
  }
  function initialView() {
    // Orient the long axis horizontally before tilting the structure.
    let xx=0,yy=0,xy=0;
    for (const {x,y} of model.points) {xx+=x*x;yy+=y*y;xy+=x*y;}
    const angle=-.5*Math.atan2(2*xy,xx-yy);
    const c=Math.cos(angle),s=Math.sin(angle);
    for (const p of model.points) [p.x,p.y]=[c*p.x-s*p.y,s*p.x+c*p.y];
    // Choose an initial projection in which nearby atoms obscure each other
    // as little as possible. Keep the long axis close to horizontal.
    const base=model.points.map(({x,y,z})=>({x,y,z}));
    const ordered=model.points.slice();
    let best=Infinity, view;
    for (const [dx,dy] of [[-.29,.43],[.25,.28],[-.08,-.36],[.08,.56],[.36,-.19],[-.46,-.5],[0,0]]) {
      model.points.forEach((p,i)=>Object.assign(p,base[i]));
      rotate(dx,dy);
      let score=0;
      ordered.sort((a,b)=>a.x-b.x);
      for (let i=0;i<ordered.length && score<best;i++) {
        const p=ordered[i];
        for (let j=i+1;j<ordered.length;j++) {
          const q=ordered[j];
          if (q.x-p.x>1.1) break;
          score+=Math.max(0,1-((p.x-q.x)**2+(p.y-q.y)**2)/(p.r+q.r)**2);
        }
      }
      if (score<best) {
        best=score;
        view=model.points.map(({x,y,z})=>({x,y,z}));
        if (!score) break;
      }
    }
    if (!view) throw new Error('Could not generate finite coordinates.');
    return view;
  }
  const home=initialView();
  function reset() {
    zoom=1;
    model.points.forEach((p,i)=>Object.assign(p,home[i]));
    fitX=fitY=0;
    for (const p of model.points) {
      fitX=Math.max(fitX,Math.abs(p.x)+p.r);fitY=Math.max(fitY,Math.abs(p.y)+p.r);
    }
  }
  function magnify(by) {
    zoom=Math.min(6,Math.max(.35,zoom*by));
    schedule();
  }
  function pinch() {
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  }
  canvas.style.touchAction='none';
  canvas.style.cursor='grab';
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',(label || 'Approximate 3D model')+'. Drag or use arrow keys to rotate. Pinch or use plus and minus to zoom. Double-click or press Home to reset.');
  on('pointerdown',e=>{
    if (e.button!==0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    canvas.style.cursor='grabbing';
  });
  on('pointermove',e=>{
    const prev=pointers.get(e.pointerId);
    if (!prev) return;
    const before=pointers.size>1 && pinch();
    pointers.set(e.pointerId,e);
    if (before) magnify(pinch()/before);
    else rotate((e.clientX-prev.clientX)*.012,(e.clientY-prev.clientY)*.012);
    schedule();
  });
  const release=e=>{
    pointers.delete(e.pointerId);
    if (!pointers.size) canvas.style.cursor='grab';
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) on(event,release);
  on('wheel',e=>{
    if (document.activeElement!==canvas && !e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0016)));
  },{passive:false});
  on('dblclick',()=>{reset();schedule();});
  on('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey) return;
    switch(e.key) {
      case 'ArrowLeft': rotate(-.15,0); break;
      case 'ArrowRight': rotate(.15,0); break;
      case 'ArrowUp': rotate(0,-.15); break;
      case 'ArrowDown': rotate(0,.15); break;
      case '+': case '=': magnify(1.15); break;
      case '-': magnify(1/1.15); break;
      case 'Home': reset(); break;
      default: return;
    }
    e.preventDefault();
    schedule();
  });
  const observer=new ResizeObserver(schedule);
  function cleanup() {
    observer.disconnect();
    controller.abort();
    cancelAnimationFrame(frame);
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    Object.assign(canvas.style,previous);
    for (const [key,value] of oldAttrs) {
      if (value==null) canvas.removeAttribute(key);
      else canvas.setAttribute(key,value);
    }
  }
  try {
    reset();
    draw();
    observer.observe(canvas);
    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}

export async function renderModel(canvas,smiles,label) {
  if (!smiles || /[\s|*>]/.test(smiles)) throw new Error('A molecular SMILES is required.');
  const large=largeInfo(smiles);
  if(large?.heavyAtoms>=100){
    // Seed the existing 3D solver directly for long chains and macrocycles.
    // Keep hydrogen implicit so the viewer scales to thousands of carbons.
    const {atoms,bonds}=largeSketch(large);
    const atomic={C:6,F:9,Cl:17,Br:35,I:53};
    const model=geometry({
      atoms:atoms.map(a=>({z:atomic[a.symbol]})),
      bonds:bonds.map(b=>({atoms:[b.a,b.b],bo:b.order})),
      conformers:[{coords:atoms.map(a=>[(a.x-260)/32,(155-a.y)/32])}],implicitH:true
    });
    return viewer(canvas,model,label);
  }
  const rd=await preload();
  let mol,model;
  try {
    mol=rd.get_mol(smiles);
    if (!mol?.is_valid() || !mol.get_num_atoms()) throw new Error('Unsupported structure.');
    mol.add_hs_in_place();
    if (!mol.set_new_coords()) throw new Error('No initial geometry.');
    model=geometry(JSON.parse(mol.get_json()).molecules[0]);
  } finally {
    mol?.delete();
  }
  return viewer(canvas,model,label);
}
