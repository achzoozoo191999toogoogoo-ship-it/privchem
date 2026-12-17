import {describe,draw,preload} from './molecule.js';
import {prepareDepiction} from './depiction.js';
import {largeInfo,shortRingTitle} from './numbers.js';
import {largeSketch} from './large-layout.js';
import {calculateName,parseName,noName} from './naming.js';
import {installName} from './name-spelling.js';
import {lookupName} from './local-namer.js';
import {smilesFor} from './sketch-smiles.js';
import {checkSketch,resolveNitrogen} from './structure-check.js';
import {hideCarbon,setHideCarbon} from './display-options.js';
import fragments from './data/fragments.js?v=components9';

import { speciesPicker, symbolFor } from './species.js';
import { drawDiagram } from './diagram.js';
import {defaultWavelength,formatWavelength} from './data/photons.js';
import {checkMessage} from './duplicate-check.js';
import { drawingRecord, restoreSketch, chargeLabel } from './drawing-record.js';
const colors = {N:'#1653bd', O:'#d23a32', S:'#a37600', P:'#bd5208', Cl:'#077a60', F:'#077a60', Br:'#aa3530'};
const nightColors = {N:'#8ab4ff', O:'#ff8078', S:'#ffdc70', P:'#ffab68', Cl:'#65e3b9', F:'#6ae5c0', Br:'#ff9478', I:'#d7adff'};


export function sketchFor(rd,smiles) {
  const large=largeInfo(smiles);
  if(large?.heavyAtoms>=100)return largeSketch(large);
  if(/[@/\\]/.test(smiles)) throw Error('Keep editing this structure as SMILES to preserve its stereochemistry.');
  const mol=rd.get_mol(smiles);
  try {
    const layout=prepareDepiction(mol);
    const block=mol.get_v3Kmolblock();
    const atoms=[], bonds=[];
    for(const line of block.split('\n')) {
      const atom=line.match(/^M  V30 \d+ ([A-Z][a-z]?) ([-.\d]+) ([-.\d]+) ([-.\d]+) 0(.*)$/);
      if(atom){
        const flags=atom[5];
        atoms.push({symbol:atom[1],x:Number(atom[2])*32,y:-Number(atom[3])*32,
          mass:Number(flags.match(/MASS=(\d+)/)?.[1]||0),charge:Number(flags.match(/CHG=(-?\d+)/)?.[1]||0),rad:flags.includes('RAD=2')});
      }
      // An unspecified double-bond configuration still carries connectivity.
      const bond=line.match(/^M  V30 \d+ ([1239]) (\d+) (\d+)(?: CFG=2)?$/);
      if(bond) bonds.push({order:+bond[1],a:+bond[2]-1,b:+bond[3]-1});
    }
    if(!atoms.length || smilesFor(rd,{atoms,bonds})!==mol.get_smiles()) {
      throw Error('This sketch would lose molecular detail. Keep editing the SMILES to preserve it.');
    }
    if(layout&&layout.xy.length===atoms.length)atoms.forEach((a,i)=>Object.assign(a,layout.xy[i]));
    const xs=atoms.map(a=>a.x),ys=atoms.map(a=>a.y);
    const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
    for(const a of atoms) {a.x+=260-cx;a.y+=155-cy;}
    return {atoms,bonds};
  } finally {mol?.delete();}
}

function sketchEditor(pane,changed) {
  const paper=pane.querySelector('.cr-sketch');
  const canvas=paper.querySelector('canvas'),ctx=canvas.getContext('2d');
  const grid=pane.querySelector('.cr-grid'),cursor=paper.querySelector('.cr-crosshair'),ghost=paper.querySelector('.cr-ghost line');
  const gridKey='privchem.drawingGrid';
  function setGrid(show){
    paper.classList.toggle('dotted',show);
    grid.setAttribute('aria-pressed',String(show));
    grid.title=show?'Hide dot grid':'Show dot grid';
  }
  try{setGrid(localStorage.getItem(gridKey)!=='false');}catch{setGrid(true);}
  grid.onclick=()=>{
    const show=!paper.classList.contains('dotted');
    setGrid(show);
    try{localStorage.setItem(gridKey,String(show));}catch{/* Still usable for this session. */}
  };
  const picker=speciesPicker(pane,()=>select('atom'),insert);
  const undo=pane.querySelector('[data-tool="undo"]');
  const clean=pane.querySelector('[data-tool="clean"]');
  let cleaning=false;
  const empty=pane.querySelector('.cr-draw-help');
  let tool='1', sketch={atoms:[],bonds:[]}, zoom=1, down=null;
  const history=[];
  const width=520,height=310;
  canvas.width=width*3;canvas.height=height*3;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const near=p=>{
    let closest=-1,limit=Math.min(24,16/zoom);
    sketch.atoms.forEach((a,i)=>{const d=distance(a,p);if(d<limit){closest=i;limit=d;}});
    return closest;
  };
  function edge(p) {
    return sketch.bonds.findIndex(({a,b})=>{
      const A=sketch.atoms[a],B=sketch.atoms[b],dx=B.x-A.x,dy=B.y-A.y;
      const t=((p.x-A.x)*dx+(p.y-A.y)*dy)/(dx*dx+dy*dy);
      return t>=0 && t<=1 && distance({x:A.x+dx*t,y:A.y+dy*t},p)<9/zoom;
    });
  }
  function paint() {
    const dark=document.documentElement.classList.contains('dark');
    const palette=dark?nightColors:colors;
    ctx.setTransform(3,0,0,3,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate(width/2,height/2);
    ctx.scale(zoom,zoom);
    ctx.translate(-width/2,-height/2);
    empty.hidden=!!sketch.atoms.length || !!down;
    undo.disabled=!history.length;
    clean.disabled=cleaning||!sketch.atoms.length;
    function line(a,b,order,color) {
      const d=distance(a,b);
      if(!d) return;
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(2.4,.5/zoom);
      if(order===9){
        const x=(b.x-a.x)/d,y=(b.y-a.y)/d,tip=Math.max(d/2,d-14);
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        for(const side of [-1,1]){
          ctx.moveTo(a.x+x*tip,a.y+y*tip);
          ctx.lineTo(a.x+x*(tip-7)-side*y*4,a.y+y*(tip-7)+side*x*4);
        }
        ctx.stroke();return;
      }
      for(let i=0;i<order;i++) {
        const o=(i-(order-1)/2)*5/d, dx=(a.y-b.y)*o,dy=(b.x-a.x)*o;
        ctx.beginPath();ctx.moveTo(a.x+dx,a.y+dy);ctx.lineTo(b.x+dx,b.y+dy);ctx.stroke();
      }
    }
    const skeletal=hideCarbon(),connected=skeletal?new Set():null,doubles=skeletal?new Map():null;
    for(const b of sketch.bonds){
      const a=sketch.atoms[b.a],v=sketch.atoms[b.b];
      line(a,v,b.order,dark?'#d1e4fa':'#193b58');
      if(skeletal)for(const atom of [a,v]){
        connected.add(atom);
        if(b.order===2)doubles.set(atom,(doubles.get(atom)||0)+1);
      }
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 16px Lato, "Segoe UI Symbol", sans-serif';
    for(const v of sketch.atoms) {
      const {x,y,symbol,charge,rad}=v;
      if(symbol==='C'&&(!v.element||v.element===6)&&!v.kind&&!v.mass&&!v.isotopeName&&!charge&&!rad&&
         (skeletal?connected.has(v)&&!(doubles.get(v)>1):zoom<.3))continue;
      const label=symbolFor(v)+(charge?(Math.abs(charge)>1?Math.abs(charge):'')+(charge>0?'+':'−'):'')+(rad?'·':'');
      const w=ctx.measureText(label).width+5;
      ctx.fillStyle=dark?'#000':'#fff';ctx.fillRect(x-w/2,y-11,w,22);
      ctx.fillStyle=v.kind?(dark?'#ffac79':'#9c3900'):v.element>118?(dark?'#68dfd4':'#00736e'):palette[symbol]||(dark?'#f1f6ff':'#10385f');
      ctx.fillText(label,x,y+1);
      if(v.wavelength&&!defaultWavelength(v.wavelength)){
        ctx.save();
        ctx.font='600 11px Lato, sans-serif';
        ctx.fillText(formatWavelength(v.wavelength),x,y+17,76);
        ctx.restore();
      }
    }
  }
  function commit(next) {
    if(next===sketch) return;
    history.push(sketch);sketch=resolveNitrogen(next);paint();changed();
    if(sketch!==next&&sketch.atoms.some(a=>a.autoCharge))notice.textContent='A fourth bond gives nitrogen a +1 formal charge. Removing the bond removes the automatic charge.';
  }
  function select(next) {
    tool=next;
    pane.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('cr-selected',b.dataset.tool===next));
    if(next==='9')empty.textContent='Drag from a donor atom to a metal center';
    else if(next!=='atom')empty.textContent=+next?'Drag to draw a carbon bond':'Select an atom or particle';
    else empty.textContent='Tap to place '+pane.querySelector('.species-current').textContent.split(' · ')[0];
  }
  const notice=pane.querySelector('.cr-tip');
  const tip=notice.textContent;
  const quick=pane.querySelector('.cr-fragments');
  for(const name of ['benzene','cyclopropane','cyclobutane','cyclopentane','cyclohexane']){
    const entry=fragments.find(f=>f.name.toLowerCase()===name);
    if(!entry)continue;
    const b=document.createElement('button');
    b.type='button';b.dataset.fragment=name;b.title='Add '+name;
    const n=name==='benzene'?6:['cyclopropane','cyclobutane','cyclopentane','cyclohexane'].indexOf(name)+3;
    const points=Array.from({length:n},(_,k)=>[10+8*Math.sin(2*Math.PI*k/n),10-8*Math.cos(2*Math.PI*k/n)].join(',')).join(' ');
    b.innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><polygon points="'+points+'"/>'+(name==='benzene'?'<circle cx="10" cy="10" r="4"/>':'')+'</svg>';
    b.append(name);b.onclick=()=>insert(entry);quick.append(b);
  }
  // Add a disconnected component in open space. Keep every existing position
  // intact. The new atoms can be connected, moved or removed like hand-drawn ones.
  async function insert(entry){
    try{
      const rd=await preload();
      if(!canvas.isConnected||canvas.closest('[inert]'))return;
      const part=sketchFor(rd,entry.smiles);
      const offset=sketch.atoms.length;
      if(offset){
        const bounds=atoms=>atoms.reduce((b,a)=>({
          l:Math.min(b.l,a.x),r:Math.max(b.r,a.x),t:Math.min(b.t,a.y),b:Math.max(b.b,a.y)
        }),{l:Infinity,r:-Infinity,t:Infinity,b:-Infinity});
        const a=bounds(sketch.atoms),b=bounds(part.atoms);
        const spots=[[a.r+65-b.l,0],[a.l-65-b.r,0],[0,a.b+65-b.t],[0,a.t-65-b.b]];
        const size=([x,y])=>Math.max(Math.abs(b.l+x-260)/235,Math.abs(b.r+x-260)/235,
          Math.abs(b.t+y-155)/131,Math.abs(b.b+y-155)/131);
        const [x,y]=spots.sort((p,q)=>size(p)-size(q))[0];
        for(const atom of part.atoms){atom.x+=x;atom.y+=y;}
      }
      const next={atoms:sketch.atoms.concat(part.atoms),
        bonds:sketch.bonds.concat(part.bonds.map(b=>({...b,a:b.a+offset,b:b.b+offset})))};
      fit(next);commit(next);select('1');
      notice.textContent='Added '+entry.name+'. Drag between atoms to join components, or use Undo to remove it.';
    }catch(error){notice.textContent=error.message||'Could not place this component.';}
  }
  async function organize(){
    if(cleaning||!sketch.atoms.length)return;
    const original=sketch;
    cleaning=clean.disabled=true;
    notice.textContent='Arranging the drawing…';
    try{
      const [rd,{cleanLayout}]=await Promise.all([preload(),import('./clean-layout.js?v=names10')]);
      if(!canvas.isConnected||canvas.closest('[inert]')||original!==sketch)return;
      const layout=cleanLayout(rd,original);
      if(layout?.atoms?.length!==original.atoms.length)throw Error();
      // Only accept coordinates, never replacement atoms or bonds.
      const atoms=original.atoms.map((atom,i)=>{
        const {x,y}=layout.atoms[i];
        if(!Number.isFinite(x)||!Number.isFinite(y))throw Error();
        return {...atom,x,y};
      });
      const next={...original,atoms};
      fit(next);
      if(atoms.some((a,i)=>a.x!==original.atoms[i].x||a.y!==original.atoms[i].y)){
        commit(next);
        notice.textContent='Layout cleaned. Use Undo to restore the previous positions.';
      }else{
        paint();
        notice.textContent='The drawing is already aligned.';
      }
    }catch{
      notice.textContent='Could not clean this layout. The original drawing is unchanged.';
    }finally{cleaning=false;clean.disabled=!sketch.atoms.length;}
  }
  pane.onclick=e=>{
    const cmd=e.target.closest('[data-tool]')?.dataset.tool;
    if(!cmd) return;
    if(cmd==='clean')return organize();
    if(cmd==='undo') {if(history.length) {sketch=history.pop();fit(sketch);paint();notice.textContent=tip;changed();}}
    else if(cmd==='clear') {if(sketch.atoms.length) commit({atoms:[],bonds:[]});}
    else if(cmd==='in'||cmd==='out') {zoom=Math.min(4,Math.max(.0001,zoom*(cmd==='in'?1.25:.8)));paint();}
    else select(cmd);
  };
  // The crosshair and bond preview are overlays. Moving the pointer never
  // reads back canvas pixels or redraws every atom in the molecule.
  const theme=new MutationObserver(paint);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  let lastPointer;
  function hideCursor(){paper.classList.remove('tracking');lastPointer=null;}
  function trackScroll(){if(lastPointer)pointer(lastPointer);}
  function pointer(e){
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    if(e.pointerType==='touch'||x<0||x>=rect.width||y<0||y>=rect.height)hideCursor();
    else{
      lastPointer={clientX:e.clientX,clientY:e.clientY,pointerType:e.pointerType};
      cursor.style.transform='translate('+Math.round(x-13)+'px,'+Math.round(y-13)+'px)';
      if(!paper.classList.contains('tracking'))paper.classList.add('tracking');
    }
    const u=x*width/rect.width,v=y*height/rect.height;
    if(down&&+tool){
      ghost.setAttribute('x2',u);ghost.setAttribute('y2',v);
    }
    return {x:(u-width/2)/zoom+width/2,y:(v-height/2)/zoom+height/2};
  }
  function finish(){
    down=null;ghost.style.display='none';
    empty.hidden=!!sketch.atoms.length;
  }
  function cancel(){finish();hideCursor();}
  canvas.onpointerenter=canvas.onpointermove=e=>{if(e.isPrimary)pointer(e);};
  canvas.onpointerleave=hideCursor;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    down=pointer(e);empty.hidden=true;
    if(+tool){
      const x=(down.x-width/2)*zoom+width/2,y=(down.y-height/2)*zoom+height/2;
      ghost.setAttribute('x1',x);ghost.setAttribute('y1',y);
      ghost.setAttribute('x2',x);ghost.setAttribute('y2',y);
      ghost.style.display='';
    }
  };
  canvas.onpointercancel=cancel;
  canvas.onlostpointercapture=()=>{if(down)cancel();};
  window.addEventListener('blur',cancel);
  window.addEventListener('scroll',trackScroll,true);
  canvas.onpointerup=e=>{
    if(!down||!e.isPrimary) return;
    const p=down,q=pointer(e);finish();
    const next=structuredClone(sketch);
    const {atoms,bonds}=next;
    let i=near(p), j=near(q), k=edge(p);
    notice.textContent=tip;
    if(tool==='erase') {
      if(i>=0) {
        atoms.splice(i,1);
        next.bonds=bonds.filter(b=>b.a!==i&&b.b!==i).map(b=>({...b,a:b.a-(b.a>i),b:b.b-(b.b>i)}));
      } else if(k>=0) bonds.splice(k,1);
      else return;
    } else if(tool==='atom') {
      if(!picker.valid())return;
      const vertex=picker.current();
      if(i>=0){
        if(vertex.kind&&bonds.some(b=>b.a===i||b.b===i)){
          notice.textContent='Place a free particle on an empty spot or erase the bonds first.';return;
        }
        const {x,y,charge=0,rad,autoCharge}=atoms[i];
        atoms[i]=vertex.kind?{x,y,...vertex}:{x,y,charge:autoCharge?0:charge,rad,...vertex};
      }else atoms.push({...p,...vertex});
    } else if(tool==='move') {
      if(i<0 || (j>=0 && j!==i)) return;
      Object.assign(atoms[i],q);
    } else if(+tool) {
      if(tool==='9'&&(i<0||j<0||i===j)){
        notice.textContent='For a coordinate bond, drag from the donor atom to the metal center.';return;
      }
      if(atoms[i]?.kind||atoms[j]?.kind){
        notice.textContent='Particles stay free. Choose two atoms to connect.';return;
      }
      if(i<0 && k>=0 && distance(p,q)<12/zoom) bonds[k].order=+tool;
      else {
        if(i<0) i=atoms.push({...p,symbol:'C'})-1;
        if(distance(p,q)<12/zoom || i===j) {
          const origin=atoms[i];
          const angles=[-30,30,-150,150,90,-90,0,180];
          const dest=angles.map(a=>({x:origin.x+52*Math.cos(a*Math.PI/180),y:origin.y+52*Math.sin(a*Math.PI/180)}))
            .find(a=>near(a)<0 && Math.abs(a.x-260)<247/zoom && Math.abs(a.y-155)<144/zoom);
          if(!dest) return;
          j=atoms.push({...dest,symbol:'C'})-1;
        } else if(j<0) j=atoms.push({...q,symbol:'C'})-1;
        const existing=bonds.find(b=>(b.a===i&&b.b===j)||(b.a===j&&b.b===i));
        if(existing) Object.assign(existing,{a:i,b:j,order:+tool});
        else bonds.push({a:i,b:j,order:+tool});
      }
    } else if(i>=0) {
      if(atoms[i].kind){notice.textContent='Charge and radical tools apply to atoms.';return;}
      if(tool==='rad') atoms[i].rad=!atoms[i].rad;
      else if(atoms[i].autoCharge){
        if(tool==='minus'){notice.textContent='Nitrogen needs +1 for four ordinary bonds. Remove a bond or lower its order first.';return;}
        delete atoms[i].autoCharge;
        notice.textContent='The +1 charge is set manually and will stay if you remove a bond.';
      }else atoms[i].charge=(atoms[i].charge||0)+(tool==='plus'?1:-1);
    } else return;
    commit(next);
  };
  select(tool);paint();
  return {
    dispose(){
      theme.disconnect();picker.dispose();
      window.removeEventListener('blur',cancel);
      window.removeEventListener('scroll',trackScroll,true);
    },
    read(){return drawingRecord(sketch);},
    previewDiagram(rd,cleanLayout){
      return drawingRecord(cleanLayout(rd,sketch)).record.diagram;
    },
    get empty(){return !sketch.atoms.length;},
    refreshDisplay(){paint();picker.refreshThumbnails();},
    restore(diagram){sketch=resolveNitrogen(restoreSketch(diagram));fit(sketch);paint();},
    importParts(rd,{smiles,diagram,free=[],pieces}){
      const next=diagram?restoreSketch(diagram):smiles?sketchFor(rd,smiles):{atoms:[],bonds:[]};
      if(pieces){
        let left=0;
        for(const piece of pieces){
          const part=piece.diagram?restoreSketch(piece.diagram):sketchFor(rd,piece.smiles);
          const shift=next.atoms.length,dx=left-Math.min(...part.atoms.map(a=>a.x));
          for(const atom of part.atoms)next.atoms.push({...atom,x:atom.x+dx});
          for(const edge of part.bonds)next.bonds.push({...edge,a:edge.a+shift,b:edge.b+shift});
          left=80+dx+Math.max(...part.atoms.map(a=>a.x));
        }
        for(const a of next.atoms)a.x+=260-(left-80)/2;
      }
      const right=next.atoms.reduce((max,a)=>Math.max(max,a.x),180);
      free.forEach((p,i)=>next.atoms.push({...p,x:right+72+80*(i%3),y:155+60*Math.floor(i/3)}));
      fit(next);commit(next);
    },
    load(rd,s) {
      const next=sketchFor(rd,s);
      fit(next);
      commit(next);
    }
  };
  function fit(next){
    zoom=1;
    for(const a of next.atoms)zoom=Math.min(zoom,235/Math.abs(a.x-260),131/Math.abs(a.y-155));
  }
}

export function renderCreate(container,{onSave,initial,updating=false}={}) {
  container.innerHTML=`
    <div class="creator">
      <div class="cr-tabs" role="group" aria-label="Input method">
        <button data-mode="smiles">SMILES</button><button data-mode="iupac">IUPAC name</button><button data-mode="draw">Drawing</button>
      </div>
      <div class="cr-columns">
        <section class="cr-box">
          <div data-pane="smiles">
            <label>SMILES string<textarea class="cr-code" rows="4" placeholder="Enter a structure, e.g. CC(=O)O" autocomplete="off" spellcheck="false"></textarea></label>
            <div class="cr-flex"><button class="cr-primary" data-action="preview">Preview structure</button><button data-action="example">Try an example</button></div>
          </div>
          <div data-pane="iupac" hidden>
            <label>IUPAC name<textarea rows="3" placeholder="e.g. 2-hydroxypropanoic acid" spellcheck="false"></textarea></label>
            <p>PrivChem reads the name locally with OPSIN and its own naming rules, then calculates a name from the structure.</p>
            <button class="cr-primary" data-action="import">Import name</button>
          </div>
          <div data-pane="draw" hidden>
            <div class="species"></div>
            <div class="cr-tools cr-fragments" role="group" aria-label="Quick components"></div>
            <div class="cr-tools cr-active">
              <button data-tool="atom">Atom</button><strong class="species-current">C  carbon · #6</strong>
              <input aria-label="Isotope mass number" type="number" min="1" step="1" placeholder="Mass">
            </div>
            <div class="cr-tools">
              <button data-tool="1" title="Single bond">Single</button><button data-tool="2">Double</button><button data-tool="3">Triple</button>
              <button data-tool="9" title="Coordinate bond from donor to metal" aria-label="Coordinate bond">→</button>
              <button data-tool="plus" aria-label="Increase charge">+</button><button data-tool="minus" aria-label="Decrease charge">−</button>
              <button data-tool="rad" title="Radical" aria-label="Toggle radical">•</button>
              <button data-tool="move">Move</button><button data-tool="erase">Erase</button>
              <button data-tool="clean" title="Reposition atoms without changing bonds">Clean layout</button>
              <button data-tool="undo">Undo</button><button data-tool="clear">Clear</button>
              <button data-tool="out" aria-label="Zoom out">−×</button><button data-tool="in" aria-label="Zoom in">+×</button>
              <button class="cr-grid" type="button" aria-pressed="true"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1h2v2H1zM6 1h2v2H6zM11 1h2v2h-2zM1 6h2v2H1zM6 6h2v2H6zM11 6h2v2h-2zM1 11h2v2H1zM6 11h2v2H6zM11 11h2v2h-2z"/></svg>Dot grid</button>
            </div>
            <div class="cr-sketch">
              <canvas aria-label="Draw molecular bonds and atoms"></canvas>
              <div class="cr-draw-help">Drag to draw a carbon bond</div>
              <svg class="cr-ghost" viewBox="0 0 520 310" preserveAspectRatio="none" aria-hidden="true"><line style="display:none"/></svg>
              <svg class="cr-crosshair" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M12 1h2v9h-2zM12 16h2v9h-2zM1 12h9v2H1zM16 12h9v2h-9zM12 12h2v2h-2z"/></svg>
            </div>
            <p class="cr-tip" role="status">Select a symbol and tap to place it. Use a bond tool to connect atoms. Particles stay free.</p>
          </div>
          <div class="cr-preference">
            <label><input type="checkbox" name="preferPubChem" aria-describedby="cr-lookup-detail"> Prefer PubChem IUPAC names</label>
            <p id="cr-lookup-detail">Sends the structure’s InChIKey to PubChem for an exact match. PrivChem calculates the name locally when no match is available.</p>
          </div>
          <div class="cr-message" role="status"></div>
          <div class="cr-footer">
            <label>Record title <span>(optional)</span><input type="text" placeholder="Defaults to the formula" autocomplete="off"></label>
            <p>${updating?'Your changes will be public under the same FID.':'Publish your title and structure for everyone to see under a permanent FID. Only your account can edit it. Drafts stay in this browser.'}</p>
            <button class="cr-primary" data-action="publish" disabled>${updating?'Update FID '+initial.fid:'Publish to PrivChem'}</button>
            <button data-action="save" ${updating?'hidden':''} disabled>Save draft</button>
            <p class="cr-check-result" role="status"></p>
            <p>Publishing checks PrivChem for duplicates and sends the InChIKey to PubChem when available.</p>
          </div>
        </section>
        <section class="cr-box cr-preview">
          <div class="cr-flex cr-preview-head">
            <div class="cr-heading">Structure preview</div>
            <label title="Use skeletal lines for bonded carbons in 2D views. Keep isotope, charge and radical labels."><input type="checkbox" name="hideCarbon"> Hide carbon</label>
          </div>
          <div class="cr-view">
            <canvas aria-label="Structure preview" hidden></canvas>
            <div class="cr-empty"><svg viewBox="0 0 88 60" width="80" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 20 28 9l19 11v22L28 53 9 42zM15 23l13-7m13 7v16m-13 7-13-7m32-19 17-10 15 9"/><circle cx="79" cy="19" r="5" fill="white"/></svg><p>Preview a structure to see its properties.</p></div>
          </div>
          <div class="cr-results" hidden>
            <div class="cr-name" role="status"><strong></strong><div></div><small></small></div>
            <dl><div><dt>Formula</dt><dd></dd></div><div><dt>Molecular weight</dt><dd></dd></div><div><dt>Charge</dt><dd></dd></div></dl>
            <div class="cr-heading">Canonical SMILES</div>
            <code></code>
            <div class="cr-flex"><button data-action="smiles">Edit SMILES</button><button data-action="sketch">Open in drawing</button></div>
          </div>
        </section>
      </div>
    </div>`;
  const root=container.querySelector('.creator');
  const find=s=>root.querySelector(s);
  const smiles=find('[data-pane="smiles"] textarea'), iupac=find('[data-pane="iupac"] textarea');
  const title=find('.cr-footer input'),message=find('.cr-message'),save=find('[data-action="save"]');
  const publish=find('[data-action="publish"]');
  const status=find('.cr-check-result');
  let duplicate=false;
  function showCheck(match){
    duplicate=!!(match.fid||match.cid);
    status.textContent=checkMessage(match);
    for(const [id,base,label] of [[match.fid,'./compound/?fid=','PrivChem'],[match.cid,'https://pubchem.ncbi.nlm.nih.gov/compound/','PubChem']]){
      if(!Number.isSafeInteger(id)||id<=0)continue;
      const link=document.createElement('a');
      link.textContent='View in '+label;link.href=base+id;link.target='_blank';link.rel='noopener noreferrer';
      status.append(' ',link);
    }
  }
  const preview=find('.cr-view canvas'), result=find('.cr-results'),empty=find('.cr-empty');
  let active=true, mode='smiles', version=0, timer, props, saving=false, pendingNote;
  const prefer=find('[name="preferPubChem"]'),preferenceKey='privchem.preferPubChemIUPAC';
  let lookup;
  try{prefer.checked=localStorage.getItem(preferenceKey)==='true';}catch{}
  prefer.onchange=()=>{
    try{localStorage.setItem(preferenceKey,String(prefer.checked));}catch{}
    if(mode==='iupac'&&iupac.value.trim())generate();
    else schedule();
  };
  const editor=sketchEditor(find('[data-pane="draw"]'),()=>{if(mode==='draw') schedule();});
  let redrawPreview;
  const carbon=find('[name="hideCarbon"]');
  carbon.checked=hideCarbon();
  carbon.onchange=()=>{
    setHideCarbon(carbon.checked);
    editor.refreshDisplay();
    redrawPreview?.();
  };
  title.value=initial?.name||'';
  smiles.value=initial?.smiles||'';
  function notify(text='',error=false) {message.textContent=text;message.classList.toggle('cr-error',error);}
  function reset() {
    version++;
    redrawPreview=undefined;
    lookup?.abort();
    lookup=undefined;
    duplicate=false;status.textContent='';
    clearTimeout(timer);
    props=null;
    preview.hidden=result.hidden=publish.disabled=save.disabled=true;
    empty.hidden=false;
    notify();
    return version;
  }
  function switchMode(next) {
    mode=next;
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===next)));
    root.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==next);
    schedule();
    if(next==='draw'&&root.getBoundingClientRect().top>100)root.scrollIntoView({block:'start'});
  }
  function schedule() {
    reset();
    if((mode==='smiles' && smiles.value.trim()) || (mode==='draw' && !editor.empty)) timer=setTimeout(generate,300);
  }
  async function generate() {
    const token=reset();
    const current=()=>active && token===version;
    try {
      let value=smiles.value.trim(),drawing,importNote=pendingNote;
      const hydrogens=[];
      pendingNote=undefined;
      if(mode==='iupac') {
        const name=iupac.value.trim();
        if(!name) throw Error('Enter an IUPAC name to import.');
        notify('Reading the name locally…');
        const imported=await parseName(name);
        if(!current())return;
        if(!imported)throw Error('The local parser could not resolve this name. Check the spelling or enter the structure.');
        if(imported.diagram||imported.pieces||imported.free?.length){
          const rd=await preload();
          if(!current())return;
          editor.importParts(rd,imported);
          pendingNote=imported.note;
          switchMode('draw');return;
        }
        value=imported.smiles;
        importNote=imported.note;
      } else if(mode==='draw') {
        if(editor.empty) return;
        drawing=editor.read();
        checkSketch(drawing);
        value='';
        if(!drawing.fictional&&drawing.atoms.length){
          const rd=await preload();
          if(!current())return;
          value=smilesFor(rd,drawing,hydrogens);
        }
      }
      if(!value&&!drawing) throw Error('Enter a structure to preview.');
      if(!current()) return;
      notify('Calculating properties…');
      let tmp,parsed;
      const skeletal=hideCarbon();
      if(drawing){
        parsed=value?await describe(value):{};
      }else{
        tmp=document.createElement('canvas');
        const frame=find('.cr-view');
        parsed=await draw(tmp,value,{width:frame.clientWidth,height:frame.clientHeight});
      }
      if(!current()) return;
      const record=drawing?.record||{smiles:parsed.smiles,formula:parsed.formula};
      const diagramOnly=!!(drawing&&(drawing.fictional||record.particleCount));
      if(parsed.formula){
        record.formula=parsed.formula;
        if(!diagramOnly)record.smiles=parsed.smiles;
        else record.structureSmiles=parsed.smiles;
      }
      preview.hidden=result.hidden=false;empty.hidden=true;
      if(drawing){
        // Use the Clean layout coordinates for every preview, keeping the
        // original sketch, its atom order and its undo history untouched.
        let diagram=record.diagram;
        try{
          const [rd,{cleanLayout}]=await Promise.all([preload(),import('./clean-layout.js?v=names10')]);
          if(!current())return;
          diagram=editor.previewDiagram(rd,cleanLayout);
        }catch{
          if(!current())return;
          importNote='Showing the original positions because automatic layout was unavailable.';
        }
        redrawPreview=()=>drawDiagram(preview,diagram,drawing.title,hydrogens);
        redrawPreview();
      }
      else{
        preview.width=tmp.width;preview.height=tmp.height;
        preview.getContext('2d').drawImage(tmp,0,0);
        preview.setAttribute('aria-label','Structure preview');
        redrawPreview=()=>{
          const target=document.createElement('canvas'),frame=find('.cr-view'),hidden=hideCarbon();
          draw(target,value,{width:frame.clientWidth,height:frame.clientHeight}).then(()=>{
            if(!current()||hidden!==hideCarbon())return;
            preview.width=target.width;preview.height=target.height;
            preview.getContext('2d').drawImage(target,0,0);
          }).catch(()=>{if(current())notify('Could not redraw this preview.',true);});
        };
        if(skeletal!==hideCarbon())redrawPreview();
      }
      find('.cr-name strong').textContent='Calculating name…';
      find('.cr-name div').textContent=find('.cr-name small').textContent='';
      const moleculeWithParticles=!!(record.particleCount&&parsed.smiles);
      const weight=(!diagramOnly||moleculeWithParticles)&&!record.unknownMass&&Number.isFinite(parsed.weight)?parsed.weight.toFixed(3)+' g/mol':'Unavailable';
      const output=[record.formula||'—',weight,chargeLabel(drawing?record.chargeThirds:parsed.charge*3)];
      const [formulaTitle,weightTitle]=result.querySelectorAll('dt');
      formulaTitle.textContent=drawing?.fictional?'Drawn atoms':moleculeWithParticles?'Formula (molecule only)':'Formula';
      weightTitle.textContent=moleculeWithParticles?'Weight (molecule only)':'Molecular weight';
      result.querySelectorAll('dd').forEach((el,i)=>el.textContent=output[i]);
      find('.cr-results .cr-heading').textContent=diagramOnly?'Drawing components':parsed.large?'SMILES':'Canonical SMILES';
      find('.cr-results code').textContent=diagramOnly?[record.drawingLabels,record.particleComposition].filter(Boolean).join('; '):parsed.smiles;
      find('[data-action="smiles"]').hidden=find('[data-action="sketch"]').hidden=true;
      notify();
      try{Object.assign(record,await calculateName(record));}catch{/* Keep the structure available without a name. */}
      if(!current())return;
      if(prefer.checked&&!diagramOnly&&record.smiles&&!record.pubchemNameCid){
        find('.cr-name strong').textContent='Checking PubChem…';
        lookup=new AbortController();
        try{
          const hit=await lookupName(record.smiles,{signal:AbortSignal.any([lookup.signal,AbortSignal.timeout(5000)])});
          if(!current())return;
          if(hit)installName(record,{systematicName:hit.name,systematicNameSource:hit.source,pubchemNameCid:hit.cid});
        }catch{
          if(!current())return;
          importNote='PubChem could not be reached. Showing the local calculation.';
        }
      }
      const calculated=record.systematicName||record.componentName;
      find('.cr-name strong').textContent='IUPAC name';
      find('.cr-name div').textContent=calculated||noName;
      find('.cr-name small').textContent=record.systematicNameSource||record.componentNameSource||'';
      const suggested=diagramOnly||drawing?.atoms.length===1&&record.drawingLabels?drawing.title:record.formula;
      props={...record,defaultName:(parsed.large?shortRingTitle(calculated):calculated)||suggested};
      publish.disabled=save.disabled=saving;
      find('[data-action="smiles"]').hidden=mode==='smiles'||diagramOnly;
      find('[data-action="sketch"]').hidden=mode==='draw';
      title.placeholder='Defaults to '+props.defaultName;
      notify(importNote||(drawing?'Preview arranged automatically. Your drawing keeps its original positions.':record.drawingLabels||''));
    } catch(err) {
      if(current()) notify(err.name==='AbortError'?'The name lookup timed out. Please retry.':err.message||'Unable to read the drawing. Check the bonds.',true);
    }
  }
  root.onclick=async e=>{
    const b=e.target.closest('button');
    if(!b||saving) return;
    if(b.dataset.mode) {switchMode(b.dataset.mode);return;}
    const action=b.dataset.action;
    if(action==='preview'||action==='import') return generate();
    if(action==='example') {smiles.value='O=C(O)c1ccccc1O';return generate();}
    if(!props) return;
    if(action==='smiles') {smiles.value=props.smiles;switchMode('smiles');}
    if(action==='sketch') {
      const parsed=props;
      try {
        const rd=await preload();
        if(!active || parsed!==props) return;
        editor.load(rd,parsed.smiles);switchMode('draw');
      } catch(err) {notify(err.message||'Use SMILES to preserve this structure.',true);}
    }
    if(action==='publish'||(action==='save'&&!updating)) {
      status.textContent='';
      root.inert=saving=publish.disabled=save.disabled=true;
      notify(action==='publish'?'Checking for duplicates before publishing…':'Saving draft…');
      const {defaultName,...fields}=props;
      try {await onSave({...fields,name:title.value.trim()||defaultName},action);}
      catch(err){
        if(active&&err.match){notify();showCheck(err.match);}
        else if(active)notify(err.message||'Could not save this compound in this browser.',true);
      }
      finally {root.inert=saving=false;publish.disabled=duplicate||!props;save.disabled=!props;}
    }
  };
  smiles.oninput=iupac.oninput=schedule;
  if(initial?.expansion&&initial.particleCount){
    // The expansion stores the chemical graph as SMILES and only the free
    // particle metadata in its diagram. Neither field on its own is a copy.
    smiles.value='';
    switchMode('draw');
    root.inert=true;
    notify('Opening the molecule and free particle…');
    preload().then(rd=>{
      if(!active)return;
      const free=initial.diagram?.particles;
      if(!initial.smiles||free?.length!==initial.particleCount||free.some(p=>!p.kind||!p.name||!p.symbol))
        throw Error('Incomplete particle or molecule data.');
      // sketchFor checks isomeric SMILES round-trip before importParts commits.
      editor.importParts(rd,{smiles:initial.smiles,free});
    }).catch(err=>{
      if(!active)return;
      title.value='';
      notify('Could not copy the entire compound. '+(err.message||'The editor could not preserve all components.'),true);
    }).finally(()=>{if(active)root.inert=false;});
  }else if(initial?.diagram&&(initial.local||initial.published)){
    editor.restore(initial.diagram);
    switchMode('draw');
  }else switchMode('smiles');
  return ()=>{active=false;editor.dispose();reset();root.onclick=null;};
}
