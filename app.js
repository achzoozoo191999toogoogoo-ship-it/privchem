import { FIRST, COUNT, LAST, page, get } from './catalog.js';
import { draw } from './molecule.js';
import { renderCreate } from './create.js';
const $=s=>document.querySelector(s);
const main=$('#main'),modal=$('#detail'),box=$('#q');
const small=matchMedia('(max-width:570px)');
function placeholder(){box.placeholder=small.matches?'Name, formula, or FID':'Search by name, formula, SMILES, or FID';}
small.addEventListener('change',placeholder);placeholder();
const paths={
 search:'<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 bookmark:'<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4.5L6 21Z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
 dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.01M12 12h.01M16 16h.01"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/>',
 back:'<path d="M20 12H4m7 7-7-7 7-7"/>',
 export:'<path d="M4 16v4h16v-4M12 3v12M7 10l5 5 5-5"/>'
};
const icon=(name,size=18)=>'<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+paths[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,el.dataset.icon==='search'?22:18));
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-US');
const formula=s=>esc(s).replace(/\d+/g,d=>'<sub>'+d+'</sub>');
const toID=r=>r.local?'Local '+r.local:'FID '+r.fid;
const routeID=r=>r.local?'local/'+r.local:'fid/'+r.fid;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('privchem.'+k))??d;}catch{return d;}};
const write=(k,v)=>localStorage.setItem('privchem.'+k,JSON.stringify(v));
let saved=new Set(read('saved',[])),mine=read('created',[]),view=read('view','grid');
let worker,cleanup,version=0,timer,shown=0,current='',focusBefore,prior='',context='',restore=false;
let controller=new AbortController();
const tell=msg=>{const el=$('#toast');el.hidden=false;el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2400);};
function updateSaved(){
 $('#saved-count').textContent=(saved.size+mine.length)||'';
 document.querySelectorAll('[data-save]').forEach(b=>{
  const yes=saved.has(Number(b.dataset.save));
  b.classList.toggle('active',yes);b.setAttribute('aria-pressed',String(yes));
  const title=yes?'Remove from saved':'Save compound';
  b.setAttribute('aria-label',title+' '+b.dataset.save);b.title=title;
  if(b.classList.contains('savebtn')) b.innerHTML=icon('bookmark')+(yes?'Saved':'Save');
 });
}
function toggle(id){
 const next=new Set(saved);
 if(next.has(id))next.delete(id);else next.add(id);
 try{write('saved',[...next]);saved=next;updateSaved();
 if(context==='saved'&&!modal.open) render('saved');
 if(!modal.open)tell(saved.has(id)?'Saved in this browser':'Removed from saved');}
 catch{tell('Allow site storage to save compounds.');}
}
function newWorker(){
 worker?.terminate();
 worker=new Worker(new URL('./search-worker.js',import.meta.url),{type:'module'});
 return worker;
}
function download(data,name){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);
}
function navigate(hash){
 if(location.hash==='#'+hash) route();else location.hash=hash;
}
$('#lookup').onsubmit=e=>{
 e.preventDefault();const q=box.value.trim();
  if(!q)return navigate('explore');
 const fid=q.match(/^(?:fid[\s:#-]*)?([\d,]+)$/i);
 if(fid) return navigate('fid/'+fid[1].replaceAll(',',''));
 navigate('search/'+encodeURIComponent(q));
};
const back='<a class="back" href="#explore">'+icon('back',16)+' Explore compounds</a>';
function card(r){
 const el=document.createElement('article');el.className='card';
 el.innerHTML='<span class="fid">'+esc(toID(r))+'</span>'+
 (r.local?'':'<button class="icon bookmark" data-save="'+r.fid+'">'+icon('bookmark',19)+'</button>')+
 '<div class="structure"><canvas aria-label="Loading chemical structure"></canvas></div><div class="cardtext"><h3><a href="#'+routeID(r)+'" title="'+esc(r.name)+'">'+esc(r.name)+'</a></h3>'+
 '<div class="foot"><b>'+formula(r.formula)+'</b><span class="weight"></span></div></div>';
 const canvas=el.querySelector('canvas');
 canvas.record=r;observer.observe(canvas);
 return el;
}
async function paint(canvas){
 if(!canvas.isConnected)return;
 const r=canvas.record;
 try{
  const info=await draw(canvas,r.smiles,{lineWidth:1.55,padding:.075,label:r.name});
  const weight=canvas.closest('article')?.querySelector('.weight');
  if(weight&&Number.isFinite(info.weight))weight.textContent=info.weight.toFixed(2)+' g/mol';
 }catch{canvas.parentElement&&(canvas.parentElement.innerHTML='<span class="fallback">Structure unavailable</span>');}
}
const observer=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);paint(entry.target);}
},{rootMargin:'180px'});
function append(records){
 const cards=$('#cards');if(!cards)return;
 cards.append(...records.map(card));shown+=records.length;updateSaved();
}
function empty(title,body){
 $('#cards').innerHTML='<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><a class="secondary" href="#explore">Explore compounds</a></div>';
}
function message(text){const status=$('#status');if(status)status.textContent=text;}
function load(label,fn){const b=$('#load');if(b){b.hidden=!fn;b.onclick=fn||null;b.textContent=label;b.disabled=false;}}
function labelFor(q){
 const titles={'deuterium':'Deuterium compounds','tritium':'Tritium compounds','metal salts':'Metal salts','heavy metals':'Heavy metals'};
 return titles[q.toLowerCase()]||'Results for “'+q+'”';
}
async function render(path){
 const v=++version;
 worker?.terminate();worker=null;cleanup?.();cleanup=null;observer.disconnect();
 controller.abort();controller=new AbortController();
 const signal=controller.signal;
 current=path;shown=0;
 let [area,...rest]=path.split('/');let q;
 try{q=decodeURIComponent(rest.join('/'));}catch{q='';}
 context=area;
 const isExplore=area==='explore'||area==='search';
 $('#hero').hidden=!isExplore;box.value=area==='search'?q:'';
 document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===(isExplore?'explore':area))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.title='PrivChem · '+({create:'Create compound',saved:'Saved compounds',about:'About',search:q}[area]||'Compound explorer');
 if(area==='about'){
  main.innerHTML=back+'<article class="note"><h2>About PrivChem</h2><p>PrivChem is a catalog of fictional molecular structures. Each generated record has a fictional ID (FID), a molecular formula, a name and a SMILES string that describes its structure.</p><h3>What’s in the catalog?</h3><p>The first 2,000,000 records use OpenClatura names checked with OPSIN. The next 8,314,648 include 8,315 salts across 33 metals, 8,315 molecules containing deuterium and 2,494 containing tritium. Their systematic names come from structure templates. OPSIN checks covered all metal and isotope entries plus a sample of the other structures.</p><h3>How to interpret a record</h3><p>The batches were screened for matching connectivity in December 2026 <a href="https://ftp.ncbi.nlm.nih.gov/pubchem/Compound/Extras/">PubChem snapshots</a>. A fictional entry makes no claim of experimental stability, novelty or safety. Molecular weights and descriptors are calculated locally using <a href="https://www.rdkit.org/">RDKit</a>. Formulas count all hydrogen isotopes together. SMILES and isotope labels distinguish them.</p><h3>Your records</h3><p>Bookmarks and created structures are stored in this browser. Export a backup from Saved before clearing your site data. Importing an IUPAC name sends the name to the <a href="https://www.ebi.ac.uk/opsin/">OPSIN</a> service. Catalog searches and drawings stay on this device.</p><h3>Credits</h3><p><a href="./vendor/rdkit/LICENSE.txt">RDKit license</a> · <a href="./vendor/inter/LICENSE">Inter font license</a></p></article>';
  return;
 }
 if(area==='create'){
  main.innerHTML=back+'<div class="heading"><h2>Create compound</h2></div><div id="editor"></div>';
  const local=q.startsWith('local/')?Number(q.slice(6)):null;
  const initial=local?mine.find(x=>x.local===local):q?await get(q,{signal}):undefined;
  if(v!==version)return;
  cleanup=renderCreate($('#editor'),{initial,onSave:r=>{
   const item={...r,local:local||Date.now(),source:'Local record'};
   const updated=[item,...mine.filter(x=>x.local!==item.local)];
   write('created',updated);mine=updated;updateSaved();navigate('saved');
   tell('Saved in this browser');
  }});
  return;
 }
 const isSaved=area==='saved',searching=area==='search'&&q;
 const title=isSaved?'Saved compounds':searching?labelFor(q):'Latest compounds';
 const tabs='<div class="view" aria-label="View"><button aria-label="Grid view" title="Grid view" data-view="grid">'+icon('grid')+'</button><button aria-label="List view" title="List view" data-view="list">'+icon('list')+'</button></div>';
 const controls=isSaved?'<button class="smallbtn" id="backup">'+icon('export',16)+'Export</button>':
 '<button class="smallbtn" id="random">'+icon('dice',17)+'Random</button><label class="select"><select id="filter" aria-label="Filter by collection"><option value="">All types</option><option>Metal salts</option><option>Heavy metals</option><option>Deuterium</option><option>Tritium</option></select>'+icon('down',15)+'</label>';
 main.innerHTML=(isSaved||searching?back:'')+'<div class="heading"><h2>'+esc(title)+'</h2><div class="toolset">'+controls+tabs+'</div></div><div id="cards"></div><div class="load"><div class="status" id="status" role="status">Loading compounds…</div><button id="load" hidden class="secondary"></button></div>';
 const setView=mode=>{
  view=mode;$('#cards').classList.toggle('list',view==='list');
  main.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 };
 setView(view);
 if(!isSaved){
  $('#random').onclick=()=>navigate('fid/'+(FIRST+Math.floor(Math.random()*COUNT)));
  const filter=$('#filter');for(const opt of filter.options)if(opt.value.toLowerCase()===q.toLowerCase())opt.selected=true;
  filter.onchange=()=>navigate(filter.value?'search/'+encodeURIComponent(filter.value):'explore');
 }
 main.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
  setView(b.dataset.view);try{write('view',view);}catch{}
  main.querySelectorAll('.structure canvas').forEach(c=>observer.observe(c));
 });
 if(isSaved){
  $('#backup').onclick=async()=>download({created:mine,bookmarks:await Promise.all([...saved].map(id=>get(id)))},'privchem-saved.json');
  $('#backup').disabled=!mine.length&&!saved.size;
  append(mine);
  const ids=[...saved].reverse();let n=0;
  const next=async()=>{
   load();const batch=await Promise.all(ids.slice(n,n+16).map(id=>get(id,{signal})));
   if(v!==version)return;append(batch.filter(Boolean));n+=16;
   load('Load more',n<ids.length?next:null);
   message(shown?'Saved on this device':'');
   if(!shown)empty('No saved compounds yet','Use the bookmark on any compound or create your own structure.');
  };
  await next();return;
 }
 if(searching){
  const term=q.toLowerCase();
  append(mine.filter(x=>[x.name,x.formula,x.smiles].some(s=>s.toLowerCase().includes(term))));
  const w=newWorker();
  const advance=()=>{load();message('Searching the catalog…');w.postMessage({});};
  w.onmessage=({data})=>{
   if(v!==version)return;
   if(data.error){message('Search interrupted. '+data.error);load('Try again',()=>render(path));return;}
   if(data.progress){message('Searched '+fmt(data.scanned)+' of '+fmt(COUNT)+' records…');return;}
   append(data.matches);
   message(shown?fmt(shown)+' shown'+(data.done?' · Search complete':''):'');
   if(!shown&&data.done)empty('No matches','Try a shorter name, a formula or an FID.');
   if(data.done)w.terminate();else load('Show more results',advance);
  };
  w.onerror=()=>message('Search could not start. Please reload this page.');
  message('Searching the catalog…');w.postMessage({query:q});return;
 }
 let before=null;
 const more=async()=>{
  load();message('Loading compounds…');
  try{
   const batch=await page(before,16,{signal});if(v!==version)return;
   append(batch);before=batch.at(-1)?.fid;message('');
   if(before>FIRST)load('Load more compounds',more);
  }catch(err){if(signal.aborted)return;message('Could not load the catalog. '+err.message);load('Retry',more);}
 };
 await more();
}
async function detail(path){
 const [type,id]=path.split('/');
 const r=type==='local'?mine.find(m=>m.local===Number(id)):await get(id);
 if(location.hash!=='#'+path)return;
 if(!r){modal.innerHTML='<div class="details"><div class="details-top"><h2 id="molecule-name">Record unavailable</h2><button class="icon close" aria-label="Close">'+icon('close')+'</button></div><p class="fine">Catalog FIDs run from '+fmt(FIRST)+' to '+fmt(LAST)+'. Player-created Roblox records are separate.</p></div>';return;}
 document.title=r.name+' · PrivChem';
 const note=r.local?'Created in this browser':r.source==='OPSIN'?'Metal salt · Systematic name checked with OPSIN':r.source==='OpenClatura'?'OpenClatura name checked with OPSIN':'Generated from a PrivChem structure template';
 modal.innerHTML='<div class="details"><div class="details-top"><span class="fid">'+esc(toID(r))+'</span><button class="icon close" aria-label="Close record">'+icon('close',22)+'</button></div><h2 id="molecule-name">'+esc(r.name)+'</h2><div class="pane"><canvas aria-label="2D molecular structure"></canvas><dl class="props"><div><dt>Molecular formula</dt><dd>'+formula(r.formula)+'</dd></div></dl></div><div class="rowactions"><h3>SMILES</h3><button class="smallbtn copy">'+icon('copy',16)+'Copy</button></div><div class="code">'+esc(r.smiles)+'</div><p class="fine">'+esc(note)+(r.snapshot?' · PubChem snapshot '+esc(r.snapshot):'')+'</p><div class="actions">'+(r.local?'':'<button class="primary savebtn" data-save="'+r.fid+'"></button>')+'<a class="secondary" href="#create/'+(r.local?'local/'+r.local:r.fid)+'">'+(r.local?'Edit compound':'Open in Create')+'</a><button class="secondary" id="export">'+icon('export')+'JSON</button></div></div>';
 const label=modal.querySelector('.close');label.focus({preventScroll:true});modal.scrollTop=0;
 updateSaved();
 modal.querySelector('.copy').onclick=async e=>{
   const el=e.currentTarget;
   try{await navigator.clipboard.writeText(r.smiles);el.textContent='Copied';}
   catch{window.getSelection().selectAllChildren(modal.querySelector('.code'));el.textContent='Text selected';}
 };
 let info;
 $('#export').onclick=()=>download({...r,calculated:info},'privchem-'+id+'.json');
 const canvas=modal.querySelector('canvas'),props=modal.querySelector('dl');
 try{
  info=await draw(canvas,r.smiles,{label:r.name,lineWidth:2});
  const pairs=[['Molecular weight',info.weight.toFixed(3)+' g/mol'],['Exact mass',info.exactMass.toFixed(5)+' Da'],['Formal charge',info.charge],['Heavy atoms',info.heavyAtoms],['H-bond donors',info.hbd],['H-bond acceptors',info.hba],['Rotatable bonds',info.rotatable],['Polar surface area',info.tpsa.toFixed(2)+' Å²']];
  if(info.isotopes.length)pairs.unshift(['Isotopes',info.isotopes.map(x=>x.massNumber+x.element+' × '+x.count).join(', ')]);
  for(const [k,val] of pairs)if(val!=null)props.insertAdjacentHTML('beforeend','<div><dt>'+esc(k)+'</dt><dd>'+esc(val)+'</dd></div>');
 }catch(e){canvas.replaceWith('Structure unavailable');}
}
function dismiss(){
 if(restore)history.back();else navigate(prior||'explore');
}
modal.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
document.addEventListener('click',e=>{
 const save=e.target.closest('[data-save]');
 if(save){toggle(Number(save.dataset.save));return;}
 if(e.target.closest('.close')||(e.target===modal&&e.target.getBoundingClientRect().top<e.clientY&&e.target.getBoundingClientRect().bottom>e.clientY&&
 (e.clientX<modal.getBoundingClientRect().left||e.clientX>modal.getBoundingClientRect().right)))dismiss();
 if(e.target.closest('.card a'))focusBefore=e.target.closest('a');
});
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientY<b.top||e.clientY>b.bottom)dismiss();}});
async function route(){
 const path=location.hash.slice(1)||'explore';
 try{
  if(/^(fid|local)\/\d+$/.test(path)){
   const fromView=!!current;
   if(!current)await render('explore');
   restore=fromView;prior=current;
   modal.innerHTML='<div class="details"><h2 id="molecule-name">Loading compound…</h2></div>';
   if(!modal.open)modal.showModal();await detail(path);return;
  }
  const leaving=modal.open;
  if(leaving){modal.close();focusBefore?.focus({preventScroll:true});focusBefore=null;}
  if(leaving&&path===current&&context!=='saved'){document.title='PrivChem · Compound explorer';return;}
  await render(path);
  window.scrollTo(0,0);
 }catch(e){
  if(e.name==='AbortError')return;
  if(modal.open)modal.innerHTML='<div class="details"><button class="secondary close">Back</button><p>Unable to open this record. Please try again.</p></div>';
  else main.innerHTML=back+'<p>Could not open this view. '+esc(e.message)+'</p>';
 }
}
addEventListener('hashchange',route);
updateSaved();route();
