import {draw,preload} from './molecule.js';

const symbols = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
const colors = {N:'#1653bd', O:'#d23a32', S:'#a37600', P:'#bd5208', Cl:'#077a60', F:'#077a60', Br:'#aa3530'};

// Molfile exchange lets RDKit handle implicit hydrogens, aromaticity and ring closures.
function smilesFor(rd,{atoms,bonds}) {
  const lines=['PrivChem','     RDKit          2D','','  0  0  0  0  0  0  0  0  0  0999 V3000'];
  const row = (...tokens)=>lines.push('M  V30 '+tokens.join(' '));
  row('BEGIN CTAB');
  row('COUNTS',atoms.length,bonds.length,0,0,0);
  row('BEGIN ATOM');
  atoms.forEach(({symbol,x,y,charge,mass,rad},index)=>{
    const flags=[];
    if(charge) flags.push('CHG='+charge);
    if(mass) flags.push('MASS='+mass);
    if(rad) flags.push('RAD=2');
    if(symbol==='H' && !bonds.some(b=>b.a===index || b.b===index)) flags.push('VAL=-1');
    row(index+1,symbol,x/30,-y/30,0,0,...flags);
  });
  row('END ATOM');
  if (bonds.length) {
    row('BEGIN BOND');
    bonds.forEach(({a,b,order},index)=>row(index+1,order,a+1,b+1));
    row('END BOND');
  }
  row('END CTAB');
  const mol = rd.get_mol(lines.join('\n')+'\nM  END\n');
  try {
    if(!mol?.is_valid()) throw Error('Check valences, charges and bond orders.');
    return mol.get_smiles();
  } finally {mol?.delete();}
}

function sketchFor(rd,smiles) {
  if(/[@/\\]/.test(smiles)) throw Error('Keep editing this structure as SMILES to preserve its stereochemistry.');
  const mol=rd.get_mol(smiles);
  try {
    const block=mol.get_v3Kmolblock();
    const atoms=[], bonds=[];
    for(const line of block.split('\n')) {
      const atom=line.match(/^M  V30 \d+ ([A-Z][a-z]?) ([-.\d]+) ([-.\d]+) ([-.\d]+) 0(.*)$/);
      if(atom){
        const flags=atom[5];
        atoms.push({symbol:atom[1],x:Number(atom[2])*32,y:-Number(atom[3])*32,
          mass:Number(flags.match(/MASS=(\d+)/)?.[1]||0),charge:Number(flags.match(/CHG=(-?\d+)/)?.[1]||0),rad:flags.includes('RAD=2')});
      }
      const bond=line.match(/^M  V30 \d+ ([123]) (\d+) (\d+)$/);
      if(bond) bonds.push({order:+bond[1],a:+bond[2]-1,b:+bond[3]-1});
    }
    if(!atoms.length || smilesFor(rd,{atoms,bonds})!==mol.get_smiles()) {
      throw Error('This sketch would lose molecular detail. Keep editing the SMILES to preserve it.');
    }
    const xs=atoms.map(a=>a.x),ys=atoms.map(a=>a.y);
    const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
    for(const a of atoms) {a.x+=260-cx;a.y+=155-cy;}
    return {atoms,bonds};
  } finally {mol?.delete();}
}

function sketchEditor(pane,changed) {
  const canvas=pane.querySelector('canvas'), ctx=canvas.getContext('2d');
  const el=pane.querySelector('select');
  for(const symbol of symbols) el.add(new Option(symbol,symbol));
  el.value='C';
  const mass=pane.querySelector('input');
  const undo=pane.querySelector('[data-tool="undo"]');
  const empty=pane.querySelector('.cr-draw-help');
  let tool='1', sketch={atoms:[],bonds:[]}, zoom=1, down=null, hover=null;
  const history=[];
  const width=520,height=310;
  canvas.width=width*3;canvas.height=height*3;
  function position(e) {
    const rect=canvas.getBoundingClientRect();
    return {x:((e.clientX-rect.left)/rect.width-0.5)*width/zoom+width/2,
      y:((e.clientY-rect.top)/rect.height-0.5)*height/zoom+height/2};
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const near=p=>sketch.atoms.findIndex(a=>distance(a,p)<16/zoom);
  function edge(p) {
    return sketch.bonds.findIndex(({a,b})=>{
      const A=sketch.atoms[a],B=sketch.atoms[b],dx=B.x-A.x,dy=B.y-A.y;
      const t=((p.x-A.x)*dx+(p.y-A.y)*dy)/(dx*dx+dy*dy);
      return t>=0 && t<=1 && distance({x:A.x+dx*t,y:A.y+dy*t},p)<9/zoom;
    });
  }
  function paint() {
    ctx.setTransform(3,0,0,3,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate(width/2,height/2);
    ctx.scale(zoom,zoom);
    ctx.translate(-width/2,-height/2);
    empty.hidden=!!sketch.atoms.length || !!down;
    undo.disabled=!history.length;
    function line(a,b,order,color) {
      const d=distance(a,b);
      if(!d) return;
      ctx.strokeStyle=color;ctx.lineWidth=2.4;
      for(let i=0;i<order;i++) {
        const o=(i-(order-1)/2)*5/d, dx=(a.y-b.y)*o,dy=(b.x-a.x)*o;
        ctx.beginPath();ctx.moveTo(a.x+dx,a.y+dy);ctx.lineTo(b.x+dx,b.y+dy);ctx.stroke();
      }
    }
    for(const b of sketch.bonds) line(sketch.atoms[b.a],sketch.atoms[b.b],b.order,'#193b58');
    if(down && hover && +tool) line(down,hover,+tool,'#145cc5');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 16px Inter, sans-serif';
    for(const {x,y,symbol,mass,charge,rad} of sketch.atoms) {
      const label=(mass||'')+symbol+(charge?(Math.abs(charge)>1?Math.abs(charge):'')+(charge>0?'+':'−'):'')+(rad?'·':'');
      const w=ctx.measureText(label).width+5;
      ctx.fillStyle='#fff';ctx.fillRect(x-w/2,y-11,w,22);
      ctx.fillStyle=colors[symbol]||'#10385f';ctx.fillText(label,x,y+1);
    }
  }
  function commit(next) {
    if(next===sketch) return;
    history.push(sketch);sketch=next;paint();changed();
  }
  function select(next) {
    tool=next;
    pane.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('cr-selected',b.dataset.tool===next));
  }
  el.onchange=()=>{mass.value='';select('atom');};
  mass.oninput=()=>select('atom');
  pane.onclick=e=>{
    const cmd=e.target.closest('[data-tool]')?.dataset.tool;
    if(!cmd) return;
    if(cmd==='undo') {if(history.length) {sketch=history.pop();paint();changed();}}
    else if(cmd==='clear') {if(sketch.atoms.length) commit({atoms:[],bonds:[]});}
    else if(cmd==='in'||cmd==='out') {zoom=Math.min(4,Math.max(.05,zoom*(cmd==='in'?1.25:.8)));paint();}
    else select(cmd);
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    down=position(e);hover=null;paint();
  };
  canvas.onpointermove=e=>{if(down && e.isPrimary){hover=position(e);paint();}};
  canvas.onpointercancel=()=>{down=null;paint();};
  canvas.onpointerup=e=>{
    if(!down||!e.isPrimary) return;
    const p=down,q=position(e);down=null;paint();
    const next=structuredClone(sketch);
    const {atoms,bonds}=next;
    let i=near(p), j=near(q), k=edge(p);
    const element=()=>({symbol:el.value,mass:Math.min(1000,Math.max(0,Math.trunc(Number(mass.value)||0)))});
    if(tool==='erase') {
      if(i>=0) {
        atoms.splice(i,1);
        next.bonds=bonds.filter(b=>b.a!==i&&b.b!==i).map(b=>({...b,a:b.a-(b.a>i),b:b.b-(b.b>i)}));
      } else if(k>=0) bonds.splice(k,1);
      else return;
    } else if(tool==='atom') {
      if(i>=0) Object.assign(atoms[i],element());
      else atoms.push({...p,...element()});
    } else if(tool==='move') {
      if(i<0 || (j>=0 && j!==i)) return;
      Object.assign(atoms[i],q);
    } else if(+tool) {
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
        if(existing) existing.order=+tool;
        else bonds.push({a:i,b:j,order:+tool});
      }
    } else if(i>=0) {
      if(tool==='rad') atoms[i].rad=!atoms[i].rad;
      else atoms[i].charge=(atoms[i].charge||0)+(tool==='plus'?1:-1);
    } else return;
    commit(next);
  };
  select(tool);paint();
  return {
    read(rd){return smilesFor(rd,sketch);},
    get empty(){return !sketch.atoms.length;},
    load(rd,s) {
      const next=sketchFor(rd,s);
      zoom=Math.min(1,...next.atoms.map(a=>Math.min(235/Math.abs(a.x-260),131/Math.abs(a.y-155))));
      commit(next);
    }
  };
}

export function renderCreate(container,{onSave,initial}={}) {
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
            <p>Import sends only the name to EMBL-EBI’s OPSIN service to convert it to a structure.</p>
            <button class="cr-primary" data-action="import">Import name</button>
          </div>
          <div data-pane="draw" hidden>
            <div class="cr-tools">
              <select aria-label="Element"></select><input aria-label="Isotope mass number" type="number" min="1" max="1000" placeholder="Mass">
              <button data-tool="atom">Atom</button>
              <button data-tool="1" title="Single bond">Single</button><button data-tool="2">Double</button><button data-tool="3">Triple</button>
              <button data-tool="plus" aria-label="Increase charge">+</button><button data-tool="minus" aria-label="Decrease charge">−</button>
              <button data-tool="rad" title="Radical" aria-label="Toggle radical">•</button>
              <button data-tool="move">Move</button><button data-tool="erase">Erase</button>
              <button data-tool="undo">Undo</button><button data-tool="clear">Clear</button>
              <button data-tool="out" aria-label="Zoom out">−×</button><button data-tool="in" aria-label="Zoom in">+×</button>
            </div>
            <div class="cr-sketch">
              <canvas aria-label="Draw molecular bonds and atoms"></canvas>
              <div class="cr-draw-help">Drag to draw a carbon bond</div>
            </div>
            <p>Drag between atoms to connect them. Pick an element, then tap an atom to replace it. For D or T, select H and set mass to 2 or 3.</p>
          </div>
          <div class="cr-message" role="status"></div>
          <div class="cr-footer">
            <label>Record title <span>(optional)</span><input type="text" placeholder="Defaults to the formula" autocomplete="off"></label>
            <p>Saved records stay in this browser.</p>
            <button class="cr-primary" data-action="save" disabled>Save compound</button>
          </div>
        </section>
        <section class="cr-box cr-preview">
          <div class="cr-heading">Structure preview</div>
          <div class="cr-view">
            <canvas aria-label="Structure preview" hidden></canvas>
            <div class="cr-empty"><svg viewBox="0 0 88 60" width="80" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 20 28 9l19 11v22L28 53 9 42zM15 23l13-7m13 7v16m-13 7-13-7m32-19 17-10 15 9"/><circle cx="79" cy="19" r="5" fill="white"/></svg><p>Preview a structure to see its properties.</p></div>
          </div>
          <div class="cr-results" hidden>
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
  const preview=find('.cr-view canvas'), result=find('.cr-results'),empty=find('.cr-empty');
  let active=true, mode='smiles', version=0, timer, props, saving=false, request;
  const editor=sketchEditor(find('[data-pane="draw"]'),()=>{if(mode==='draw') schedule();});
  title.value=initial?.name||'';
  smiles.value=initial?.smiles||'';
  function notify(text='',error=false) {message.textContent=text;message.classList.toggle('cr-error',error);}
  function reset() {
    version++;
    clearTimeout(timer);
    request?.abort();
    request=null;
    props=null;
    preview.hidden=result.hidden=save.disabled=true;
    empty.hidden=false;
    notify();
    return version;
  }
  function switchMode(next) {
    mode=next;
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===next)));
    root.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==next);
    schedule();
  }
  function schedule() {
    reset();
    if((mode==='smiles' && smiles.value.trim()) || (mode==='draw' && !editor.empty)) timer=setTimeout(generate,300);
  }
  async function generate() {
    const token=reset();
    const current=()=>active && token===version;
    try {
      let value=smiles.value.trim();
      if(mode==='iupac') {
        const name=iupac.value.trim();
        if(!name) throw Error('Enter an IUPAC name to import.');
        notify('Looking up the structure…');
        const ctrl=request=new AbortController();
        const timeout=setTimeout(()=>ctrl.abort(),18000);
        try {
          const r=await fetch('https://www.ebi.ac.uk/opsin/ws/'+encodeURIComponent(name)+'.json',{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
          if(!r.ok) throw Error(r.status===404||r.status===400?'OPSIN could not parse this name. Check the spelling.':'OPSIN is unavailable. Try again later.');
          const json=await r.json();
          if(!current()) return;
          if(!json.smiles || json.status!=='SUCCESS') throw Error(json.message||'OPSIN could not identify a unique structure.');
          value=json.smiles;
          if(!title.value.trim()) title.value=name;
        } finally {clearTimeout(timeout);}
      } else if(mode==='draw') {
        if(editor.empty) return;
        const rd=await preload();
        if(!current()) return;
        value=editor.read(rd);
      }
      if(!value) throw Error('Enter a structure to preview.');
      if(!current()) return;
      notify('Calculating properties…');
      const tmp=document.createElement('canvas');
      const frame=find('.cr-view');
      const parsed=await draw(tmp,value,{width:frame.clientWidth,height:frame.clientHeight});
      if(!current()) return;
      props=parsed;
      preview.width=tmp.width;preview.height=tmp.height;
      preview.getContext('2d').drawImage(tmp,0,0);
      preview.hidden=result.hidden=false;empty.hidden=true;
      save.disabled=saving;
      const output=[parsed.formula,parsed.weight.toFixed(3)+' g/mol',parsed.charge>0?'+'+parsed.charge:parsed.charge];
      result.querySelectorAll('dd').forEach((el,i)=>el.textContent=output[i]);
      find('.cr-results code').textContent=parsed.smiles;
      find('[data-action="smiles"]').hidden=mode==='smiles';
      find('[data-action="sketch"]').hidden=mode==='draw';
      notify();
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
    if(action==='save') {
      saving=save.disabled=true;
      try {await onSave({name:title.value.trim()||props.formula,smiles:props.smiles,formula:props.formula});}
      catch(err){if(active) notify(err.message||'Could not save this compound in this browser.',true);}
      finally {saving=false;save.disabled=!props;}
    }
  };
  smiles.oninput=iupac.oninput=schedule;
  switchMode('smiles');
  return ()=>{active=false;reset();root.onclick=null;};
}
