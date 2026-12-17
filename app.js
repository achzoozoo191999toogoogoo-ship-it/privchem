import {COUNT,randomFid} from './catalog.js';
import {expansionLast,expansionFirst,expansionCount} from './fid-ranges.js?v=edition3';
import {pageBounds,catalogSlice,latestFid} from './catalog-list.js?v=names21';
import {get,publish} from './publishing.js';
import {listPublic,countPublic} from './remote-records.js';
import {session,requireLogin} from './account.js';
import {renderSearch} from './search-results.js';
import { draw } from './molecule.js';
import { drawDiagram } from './diagram.js';
import {createdRecords,canEdit,saveLocal} from './local-records.js';
import { $, icon, esc, fmt, formula, toID, routeID, read, write, tell, download, mast } from './common.js';
const main=$('#main');
let saved=new Set(read('saved',[])),mine=createdRecords(),view=read('view','list');
let cleanup,version=0,shown=0,context='';
let controller=new AbortController();
const collections=['Expansion','Heterocycles','Alkanes','Alkenes','Alkynes','Large molecules','Mixtures','Main group','Particles','Metals'];
const collectionLinks=collections.map(label=>'<a href="#collection/'+encodeURIComponent(label)+'">'+label+'</a>').join(' · ');
function home(){
 const links=[
 ['help','Learn More',[['About PrivChem','about'],['How to Search','help'],['Search History','history']]],
 ['search','Explore Resources',[['Compound Catalog','explore'],['Community Submissions','community'],['Metal Salts','collection/Metal%20salts'],['Isotopes','collection/Isotopes']]],
 ['export','Access Data',[['Resources & Downloads','resources'],['Saved Compounds','saved'],['My Publications','mine'],['Data Sources','about'],['Random Compound',randomFid()]]],
 ['draw','Create Compounds',[['Draw a Structure','create/draw'],['All drawing items','create/all'],['Components','create/components'],['Particles','create/particles'],['Import a SMILES String','create'],['Import an IUPAC Name','create/iupac']]]
 ];
 main.innerHTML='<section class="intro"><div><h2>What is PrivChem?</h2><p>PrivChem is a searchable collection of fictional chemical compounds. Search by name, molecular formula, SMILES, or fictional ID (FID). Each compound page brings together its structure, names, identifiers, and calculated properties.</p><p>Draw a compound and publish it with your own FID, or save a draft in this browser.</p>'+
 '<p><strong>Browse collections</strong><br>'+collectionLinks+'</p>'+
 '<div class="resources">'+links.map(([glyph,title,items])=>'<section><div class="pic">'+icon(glyph,46)+'</div><div><h3>'+title+'</h3>'+items.map(([name,href])=>'<a href="'+(typeof href==='number'?routeID({fid:href}):'#'+href)+'">'+name+'</a>').join('')+'</div></section>').join('')+'</div></div>'+
 '<aside><a href="#explore"><strong id="total">'+fmt(COUNT)+'</strong>Compounds</a>'+
 '<a href="#explore/expansion"><strong>'+fmt(expansionCount)+'</strong>Expansion records</a></aside></section>';
 const total=$('#total');
 countPublic({signal:controller.signal}).then(n=>{total.textContent=fmt(COUNT+n);}).catch(()=>{});
}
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
 if(context==='saved') render('saved');
 tell(saved.has(id)?'Saved in this browser':'Removed from saved');}
 catch{tell('Allow site storage to save compounds.');}
}
function navigate(hash){
 if(location.hash==='#'+hash) route();else location.hash=hash;
}
const back='<a class="back" href="#explore">'+icon('back',16)+' Explore compounds</a>';
function card(r){
 const calculated=r.systematicName||r.componentName;
 const mixed=r.smiles&&r.particleComposition;
 const el=document.createElement('article');el.className='card';
 el.innerHTML='<span class="fid">'+esc(toID(r))+'</span>'+
 (r.local?'':'<button class="icon bookmark" data-save="'+r.fid+'">'+icon('bookmark',19)+'</button>')+
 '<div class="structure"><canvas aria-label="Loading chemical structure"></canvas></div><div class="cardtext"><h3><a href="'+routeID(r)+'" title="'+esc(r.name)+'">'+esc(r.name)+'</a></h3>'+
 (r.local?'<div class="game-id">Draft · Saved in this browser</div>':r.published?'<div class="game-id">'+(r.canEdit?'Published by you':'Community submission')+'</div>':'')+(calculated&&calculated!==r.name?'<p class="alias">'+esc(calculated)+'</p>':'')+
 (mixed?'<div class="game-id">Free particle · '+esc(mixed)+'<br>Structure, formula and weight show the molecular part only.</div>':'')+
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
  if(weight&&!r.unknownMass&&Number.isFinite(info.weight))weight.textContent=info.weight.toFixed(2)+' g/mol';
 }catch{if(!(r.expansion&&r.particleCount)&&drawDiagram(canvas,r.diagram,r.name))return;canvas.parentElement&&(canvas.parentElement.innerHTML='<span class="fallback">Structure unavailable</span>');}
}
const observer=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);paint(entry.target);}
},{rootMargin:'180px'});
function append(records){
 const cards=$('#cards');if(!cards||!records.length)return;
 cards.append(...records.map(card));
 shown+=records.length;updateSaved();
}
function empty(title,body){
 $('#cards').innerHTML='<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><a class="secondary" href="#explore">Explore compounds</a></div>';
}
function message(text){const status=$('#status');if(status)status.textContent=text;}
function load(label,fn){const b=$('#load');if(b){b.hidden=!fn;b.onclick=fn||null;b.textContent=label;b.disabled=false;}}
async function browse(q,signal){
 const [number,snapshot]=q.split('/').map(Number);
 const batchOnly=q==='expansion'||q.startsWith('expansion/');
 let top=expansionLast,notice='';
 if(!batchOnly){
  try{top=await latestFid(signal);}
  catch(error){
   if(signal.aborted)return;
   notice='Community submissions are unavailable. Showing the catalog through FID '+top+'.';
  }
  if(Number.isSafeInteger(snapshot)&&snapshot>=expansionLast&&snapshot<top)top=snapshot;
 }
 if(signal.aborted)return;
 const bounds=pageBounds(top,batchOnly?Number(q.split('/')[1]):number,batchOnly?expansionFirst:1);
 const {index,pages,total,start,stop}=bounds;
 const dest=n=>batchOnly?'explore/expansion/'+n:n===1?'explore':'explore/'+n+'/'+top;
 const pager='<form class="catalog-pager" aria-label="Catalog pages">'+
   '<button type="button" data-page="1" aria-label="First page" '+(index===1?'disabled':'')+'>«</button>'+
   '<button type="button" data-page="'+(index-1)+'" '+(index===1?'disabled':'')+'>Previous</button>'+
   '<label>Page <input inputmode="numeric" name="page" aria-label="Page number" value="'+index+'"></label> of '+fmt(pages)+
   '<button type="submit">Go</button>'+
   '<button type="button" data-page="'+(index+1)+'" '+(index===pages?'disabled':'')+'>Next</button>'+
   '<button type="button" data-page="'+pages+'" aria-label="Last page" '+(index===pages?'disabled':'')+'>»</button></form>';
 $('#catalog-info').innerHTML='<div class="catalog-links">'+
  (batchOnly?'<a href="#explore">All compounds</a>':'<a href="#explore/expansion">Browse all '+fmt(expansionCount)+' new compounds</a>')+
  '<a href="#community">Community submissions</a><a href="#resources">Download data</a>'+
  (mine.length?'<a href="#saved">My drafts ('+fmt(mine.length)+')</a>':'')+'</div>'+
  '<div class="catalog-line"><strong>'+fmt(start)+'–'+fmt(stop)+' of '+fmt(total)+' compounds</strong>'+pager+'</div>';
 if(notice)$('#catalog-info').append(notice);
 if(batchOnly){$('#filter').value='Expansion';main.querySelector('h2').textContent='Expansion compounds';}
 try{
  const rows=await catalogSlice(bounds,signal);
  if(signal.aborted)return;
  append(rows);message('');
  $('.load').insertAdjacentHTML('beforeend',pager);
 }catch(error){
  if(signal.aborted)return;
  message(error.message);load('Retry',route);
 }
 for(const form of main.querySelectorAll('.catalog-pager')){
  for(const b of form.querySelectorAll('[data-page]'))b.onclick=()=>navigate(dest(Number(b.dataset.page)));
  form.onsubmit=e=>{
   e.preventDefault();
   const field=form.elements.page,n=Number(field.value.replaceAll(',','').trim());
   if(!Number.isInteger(n)||n<1||n>pages){tell('Enter a page from 1 to '+fmt(pages)+'.');field.select();return;}
   navigate(dest(n));
  };
 }
}
async function render(path){
 const v=++version;
 mine=createdRecords();
 cleanup?.();cleanup=null;observer.disconnect();
 controller.abort();controller=new AbortController();
 const signal=controller.signal;
 shown=0;
 let [area,...rest]=path.split('/');let q;
 const browseCollection=area==='collection';
 if(browseCollection)area='search';
 try{q=decodeURIComponent(rest.join('/'));}catch{q='';}
 context=area;
 const own=area==='mine',publicOnly=area==='community'||own;
 const isExplore=area==='explore'||area==='search'||publicOnly;
 mast({home:area==='home',query:area==='search'?q:''});
 if(area==='home'){document.title='PrivChem';home();return;}
 if(area==='resources'){
  document.title='Resources | PrivChem';
  main.textContent='Loading resources…';
  const {renderResources}=await import('./resources.js?v=names21');
  if(!signal.aborted)await renderResources(main,signal);
  return;
 }
 if(area==='social'){
  document.title='Social Media | PrivChem';
  main.innerHTML='<a class="back" href="./">← PrivChem home</a><article class="note"><h2>Social Media</h2><p>No social media links yet.</p></article>';
  return;
 }
 document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===(isExplore?'explore':area))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.title='PrivChem · '+({create:'Create compound',saved:'Saved compounds',about:'About',search:q}[area]||'Compound explorer');
 if(area==='history'){
  document.title='Search History | PrivChem';
  main.innerHTML=back+'<h2>Search History</h2><div class="history">'+(read('history',[]).map(s=>'<a href="#search/'+encodeURIComponent(s)+'">'+esc(s)+'</a>').join('')||'<p>No searches in this browser yet.</p>')+'</div><button id="clear" class="secondary">Clear history</button>';
  $('#clear').onclick=()=>{write('history',[]);render('history');};return;
 }
 if(area==='help'){
  document.title='How to Search | PrivChem';
  main.innerHTML=back+'<article class="note"><h2>How to Search</h2><p>Enter a full or partial chemical name, a formula, or a case-sensitive SMILES fragment. Use <a href="./compound/?fid=2969">FID:2969</a> to open one compound. A bare number also finds text containing those digits. Choose a collection such as <a href="#collection/Metal%20salts">metal salts</a> or <a href="#collection/Isotopes">isotopes</a> to browse it. Search continues past exact matches. Results are ranked as they load. Use Next to continue through large result sets.</p><p>Use ID File to load several FIDs from a text file separated by commas, spaces or new lines. The list stays in this tab. Rare text searches can read the entire compressed catalog. Open a different page to stop a search.</p><p>On each record, use Names and Identifiers to check how the systematic name was determined. Draw opens the sketcher in Create.</p></article>';return;
 }
 if(area==='about'){
  main.innerHTML=back+'<article class="note"><h2>About PrivChem</h2><p>PrivChem is a catalog of fictional molecular structures. Each catalog record has a fictional ID (FID). Search by FID, name, molecular formula or SMILES.</p><h3>What’s in the catalog?</h3>'+
  '<p>The <a href="#explore/expansion">295,000,000-record expansion</a> uses SMILES templates to generate compounds. The site decodes each record on demand. The latest 25 million records combine 352 parent structures with varied side chains. Each block of 250,000 contains one specially selected complex structure. The preceding 124 million records include fused rings, chains, metal salts and <a href="#collection/Mixtures">multi-component structures</a>. A semicolon separates molecular components in their names. The expansion includes 20,000 combinations of a molecule and a free particle. For these combinations the formula, weight, identifiers and 2D and 3D views cover the molecular part alone.</p>'+
  '<p>'+collectionLinks+'</p>'+
  '<p>The original 2,000,000 generated records use OpenClatura names checked with OPSIN. The next 8,314,648 include 8,315 salts across 33 metals, 8,315 molecules containing deuterium and 2,494 containing tritium. Their systematic names come from structure templates. OPSIN checks covered all metal and isotope entries plus a sample of the other structures. Another 3,145 entries preserve submitted records.</p><h3>How to interpret a record</h3><p>The 295,000,000-record expansion has not undergone full PubChem screening. Only the two earlier generated batches were screened for matching connectivity in December 2026 <a href="https://ftp.ncbi.nlm.nih.gov/pubchem/Compound/Extras/">PubChem snapshots</a>. A fictional entry makes no claim of experimental stability, novelty or safety. Molecular weights and descriptors are calculated locally using <a href="https://www.rdkit.org/">RDKit</a>. Formulas count all hydrogen isotopes together. SMILES and isotope labels distinguish them.</p><h3>Your records</h3><p><a href="#create">Create</a> a structure or open an existing draft in <a href="#saved">Saved</a>. Choose Publish to PrivChem to make the title, structure and names publicly available under a permanent FID. Your account can edit that FID from <a href="#mine">My publications</a>. Community submissions are unverified. The public catalog omits your email and account ID.</p><p>Bookmarks and unpublished drafts stay in this browser. Export a backup from Saved before clearing site data. The local naming calculator uses Octet Draw, OPSIN and RDKit alongside PrivChem rules for selected cages, metal complexes and fictional names. The calculator checks the structure independently of your title. Only the creating browser profile can edit a local compound. Everyone who uses that profile shares its access. Publishing automatically compares your structure with PrivChem and sends the InChIKey to PubChem when available. In Create, enable Prefer PubChem IUPAC names to send the InChIKey for an exact structure match during preview. The preference is saved in this browser. Supabase handles accounts and public submissions. Text search checks public submissions in your browser. The archived catalog and molecular viewer run locally.</p><h3>Drawing library</h3><p>Choose <a href="#create/all">All</a> to search every element, component, particle and named isotope together. Use Clean layout to align a drawing, then Undo to restore its positions.</p><p><a href="#create/components">Components</a> adds rings, functional groups and ions to a drawing. Connect them by dragging between atoms. Local naming checks exact structures and tests generated names by parsing them again. Element counts appear separately when a systematic name is unavailable. Fictional particles and elements use PrivChem conventions.</p><p>In <a href="#create/draw">Create → Draw</a>, use the Anti-elements filter to browse antihydrogen through antigalileum. The library includes fictional elements, named isotopes and particles. Some symbols are specific to PrivChem. Choose <a href="#create/rays">Particles → Rays &amp; light</a> to browse 171 entries including historical and disproven names and light with a chosen wavelength. The theoretical rays include Planck rays, ethereal rays, the infinite ray (∞ m) and the null ray (0 m). Band labels follow <a href="https://imagine.gsfc.nasa.gov/science/toolbox/spectrum_chart.html">NASA’s approximate ranges</a>.</p><h3>Credits</h3><p><a href="./vendor/supabase/LICENSE.txt">Supabase Auth license</a></p><p>Octet Draw by Sam Ellis and OPSIN by Daniel Lowe. <a href="./vendor/naming/Octet-Draw-Apache-2.0.txt">Apache 2.0</a> · <a href="./vendor/naming/OPSIN-js-NOTICES.txt">OPSIN notices</a></p><p>Fictional names and symbols adapted from <a href="https://fandomium.fandom.com/wiki/Periodic_table">Fandomium contributors</a> under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. See the <a href="https://github.com/fleroxatin/privchem#drawing-library">drawing library sources</a>.</p><p><a href="./vendor/rdkit/LICENSE.txt">RDKit license</a> · <a href="./vendor/lato/LICENSE">Lato font license</a></p></article>';
  return;
 }
 if(area==='create'){
  const {renderCreate}=await import('./create.js');
  if(v!==version)return;
  main.innerHTML=back+'<div class="heading"><h2>Create compound</h2></div><div id="editor"></div>';
  const editing=q.startsWith('local/'),updating=q.startsWith('public/');
  const target=updating?q.slice(7):q;
  const initial=editing?mine.find(x=>x.local===Number(q.slice(6))):/^\d+$/.test(target)?await get(target,{signal}):undefined;
  if(v!==version)return;
  if(updating&&(!initial?.published||!initial.canEdit||initial.diagramInvalid)){
   main.innerHTML=back+'<h2>Editing unavailable</h2><p>Only the original publisher can edit this compound. Sign in with the account that published it.</p>';return;
  }
  if(editing&&!canEdit(initial)){
   main.innerHTML=back+'<h2>Editing unavailable</h2><p>Only the browser profile that created this record can edit it.</p>';return;
  }
  if(initial)main.querySelector('h2').textContent=updating?'Edit FID '+initial.fid:editing?'Edit draft':'Create a copy';
  let draft=editing?initial:null;
  cleanup=renderCreate($('#editor'),{initial,updating,onSave:async(r,action)=>{
   if(!updating){
    // Persist first so a cancelled login or an interrupted upload is recoverable.
    draft=saveLocal(r,draft);
    mine=createdRecords();updateSaved();
    if(action==='save'){navigate('saved');tell('Draft saved in this browser');return;}
    history.replaceState(null,'','#create/local/'+draft.local);
   }
   const result=await publish(updating?r:draft,{initial:updating?initial:null,signal});
   if(v===version)location.href=routeID(result);
  }});
  if(q==='iupac')main.querySelector('[data-mode="iupac"]').click();
  if(['draw','all','elements','particles','rays','components','isotopes'].includes(q))main.querySelector('[data-mode="draw"]').click();
  if(['all','elements','particles','rays','components','isotopes'].includes(q))main.querySelector('[data-palette="'+(q==='rays'?'particles':q)+'"]').click();
  if(q==='rays')main.querySelector('.spectrum-link').click();
  return;
 }
 if(browseCollection&&q.toLowerCase()==='expansion'){
  history.replaceState(null,'','#explore/expansion');
  return render('explore/expansion');
 }
 if(area==='search'&&q){
  cleanup=renderSearch(main,q,{mine,textOnly:!browseCollection,saved:()=>saved,updateSaved,signal,retry:route});
  return;
 }
 const isSaved=area==='saved';
 const title=area==='file'?'FID file results':own?'My publications':publicOnly?'Community submissions':isSaved?'Saved compounds':'Latest compounds';
 const tabs='<div class="view" aria-label="View"><button aria-label="Grid view" title="Grid view" data-view="grid">'+icon('grid')+'</button><button aria-label="List view" title="List view" data-view="list">'+icon('list')+'</button></div>';
 const mineLink='<a class="smallbtn" href="#mine">My publications</a>';
 const controls=isSaved?mineLink+'<button class="smallbtn" id="backup">'+icon('export',16)+'Export</button>':
 publicOnly?(own?'<a class="smallbtn" href="#community">Community submissions</a>':mineLink):
 '<button class="smallbtn" id="random">'+icon('dice',17)+'Random</button><label class="select"><select id="filter" aria-label="Filter by collection"><option value="">All types</option><option>Metal salts</option><option>Heavy metals</option><option>Deuterium</option><option>Tritium</option></select>'+icon('down',15)+'</label>';
 main.innerHTML=(isSaved||publicOnly?back:'')+'<div class="heading"><h2>'+esc(title)+'</h2><div class="toolset">'+controls+tabs+'</div></div><div id="catalog-info" role="status"></div><div id="cards"></div><div class="load"><div class="status" id="status" role="status">Loading compounds…</div><button id="load" hidden class="secondary"></button></div>';
 const setView=mode=>{
  view=mode;$('#cards').classList.toggle('list',view==='list');
  main.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 };
 setView(view);
 if(!isSaved&&!publicOnly){
  for(const label of collections)$('#filter').add(new Option(label,label));
  $('#filter').add(new Option('Community submissions','community'));
  $('#random').onclick=()=>location.href=routeID({fid:randomFid()});
  const filter=$('#filter');for(const opt of filter.options)if(opt.value.toLowerCase()===q.toLowerCase())opt.selected=true;
  filter.onchange=()=>navigate(filter.value==='community'?'community':filter.value==='Expansion'?'explore/expansion':filter.value?'collection/'+encodeURIComponent(filter.value):'explore');
 }
 main.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
  setView(b.dataset.view);try{write('view',view);}catch{}
  main.querySelectorAll('.structure canvas').forEach(c=>observer.observe(c));
 });
 if(area==='file'){
  const ids=JSON.parse(sessionStorage.getItem('privchem.ids')||'[]');let i=0;
  async function next(){
   load();const batch=await Promise.all(ids.slice(i,i+16).map(id=>get(id,{signal})));
   if(v!==version)return;append(batch.filter(Boolean));i+=batch.length;
   message(fmt(shown)+' found in '+fmt(i)+' FIDs checked');load('Load more',i<ids.length?next:null);
   if(!shown&&i===ids.length)empty('No compounds found','Choose a text file with valid FIDs.');
  }
  await next();return;
 }
 if(isSaved){
  if(mine.some(canEdit))$('#catalog-info').textContent='Open a draft to publish it under a public FID. Unpublished drafts stay in this browser.';
  $('#backup').onclick=async()=>{
   const bookmarks=await Promise.all([...saved].map(id=>get(id).catch(()=>null)));
   if(bookmarks.includes(null))tell('Some bookmarks could only be exported as FIDs.');
   download({created:mine,bookmarks:bookmarks.map((r,i)=>r??{fid:[...saved][i]})},'privchem-saved.json');
  };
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
 if(!publicOnly)return browse(q,signal);
 if(own&&!await session()){
  if(v!==version)return;
  message('Sign in to see and edit the compounds you published.');
  load('Sign in',async()=>{if(await requireLogin()&&v===version)route();});
  return;
 }
 if(v!==version)return;
 let cursor;
 const community=async()=>{
  load();message('Checking community submissions…');
  try{
   const {records,more}=await listPublic({before:cursor,own,signal});
   if(v!==version)return;
   append(records);
   cursor=records.at(-1)?.fid;
   message('');
   if(more){load('Load more compounds',community);return;}
   if(!shown)empty(own?'No publications yet':'No community submissions yet','Publish a compound from Create or open a draft in Saved.');
  }catch(error){
   if(v!==version)return;
   message(error.message);load('Retry',community);
  }
 };
 await community();
}

document.addEventListener('click',e=>{
 const save=e.target.closest('[data-save]');if(save)toggle(Number(save.dataset.save));
});
async function route(){
 const path=location.hash.slice(1)||'home';
 const legacy=path.match(/^(fid|local)\/(\d+)$/);
 if(legacy){location.replace('./compound/?'+legacy[1]+'='+legacy[2]);return;}
 try{window.scrollTo(0,0);await render(path);}
 catch(error){if(error.name!=='AbortError')main.innerHTML=back+'<p>Could not open this view. '+esc(error.message)+'</p>';}
}
addEventListener('hashchange',route);
addEventListener('privchem-auth',()=>{
 if(context==='mine'||location.hash.startsWith('#create/public/'))route();
});
function refreshLocal(){
 saved=new Set(read('saved',[]));mine=createdRecords();
 if(context==='saved')render(context);else updateSaved();
}
addEventListener('pageshow',e=>{if(e.persisted)refreshLocal();});
addEventListener('storage',e=>{if(e.key==='privchem.created'||e.key==='privchem.saved')refreshLocal();});
route();
