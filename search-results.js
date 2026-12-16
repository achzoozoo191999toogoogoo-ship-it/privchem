import {COUNT,get} from './catalog.js';
import {listPublic} from './remote-records.js';
import {iupacSpelling,searchNames} from './name-spelling.js';
import {searchCard,disposeSearchCards} from './search-card.js';
import {esc,fmt,icon,read,download} from './common.js';

const compact=x=>iupacSpelling(String(x??'').normalize('NFKC').toLowerCase()).replace(/[^\p{L}\p{N}]/gu,'');
const pageSize=10;
const key=r=>r.local?'local-'+r.local:'fid-'+r.fid;
const fields=r=>[r.name,r.systematicName,r.componentName,r.formula,r.structureLabel,r.particleComposition,r.drawingLabels,...(r.aliases||[])].filter(Boolean);
function rank(r,q,k){
 if(r.smiles===q||k&&compact(r.name)===k||r.fid&&String(r.fid)===q.replace(/^fid[\s#:-]*/i,''))return 0;
 const texts=fields(r).map(compact);
 if(k&&texts.includes(k))return 1;
 if(k&&texts.some(s=>s.startsWith(k)))return 2;
 return 3;
}
function table(query){
 const history=read('history',[]).filter(s=>s!==query).slice(0,3);
 return '<section class="results-view">'+
 '<h1 class="search-note">Treating this as a text search.</h1>'+
 '<div id="top-match" hidden><h2 class="results-bar">Best compound match</h2><div id="best-card"></div></div>'+
 '<h2 class="results-bar" id="all-matches">All data collections text search</h2>'+
 '<div class="collection-tabs" role="group" aria-label="Result collections"></div>'+
 '<p class="search-info">Searching compound names, synonyms, molecular formulas, SMILES and identifiers for <strong>“'+esc(query)+'”</strong>.</p>'+
 '<div id="catalog-info" role="status"></div>'+
 '<div class="search-body"><div class="search-main">'+
 '<div class="search-order"><strong id="result-count"></strong><label>Sort by <span class="select"><select id="result-sort"><option value="rank">Relevance</option><option value="new">Highest FID</option><option value="old">Lowest FID</option><option value="name">Name (A–Z)</option></select>'+icon('down',15)+'</span></label></div>'+
 '<div id="cards" class="list"></div><div id="status" role="status"></div>'+
 '<nav class="result-pages" aria-label="Search pages"><button data-page="first">« First</button><button data-page="prev">‹ Previous</button>'+
 '<label>Page <input id="result-page" type="number" min="1" step="1" value="1"></label><span id="page-count"></span>'+
 '<button data-page="next">Next ›</button><button data-page="last">Last »</button></nav>'+
 '<button id="load" class="secondary" hidden></button></div>'+
 '<aside class="search-side" aria-label="Search tools">'+
 '<button class="search-download">'+icon('export')+' Download results</button>'+
 '<details><summary>Refine / Filter '+icon('down',15)+'</summary><div class="refinements"><label>Within results<input type="search" id="within" placeholder="Name or formula"></label>'+
 '<label><input type="checkbox" id="only-smiles"> Has SMILES</label><label><input type="checkbox" id="only-isotopes"> Isotope labels</label><button id="clear-refine">Clear filters</button></div></details>'+
 '<div class="search-panel"><h3>'+icon('history')+' History</h3><a href="./#history">View search history</a>'+
 history.map(s=>'<a href="./#search/'+encodeURIComponent(s)+'">'+esc(s)+'</a>').join('')+'</div>'+
 '<div class="search-panel search-related"><h3>'+icon('draw')+' Related data</h3><a href="./#explore">Compound catalog</a><a href="./#community">Community submissions</a><a href="./#saved">Saved compounds</a><a href="./#create/draw">Draw a structure</a></div>'+
 '</aside></div></section>';
}

export function renderSearch(main,query,{mine,saved,updateSaved,signal,retry}){
 main.innerHTML=table(query);
 const find=q=>main.querySelector(q),all=q=>main.querySelectorAll(q);
 const results=new Map(),scores=new WeakMap(),k=compact(query),terms=searchNames(query).map(compact).filter(Boolean);
 const sort=find('#result-sort'),status=find('#status'),more=find('#load'),pageBox=find('#result-page');
 const w=new Worker(new URL('./search-worker.js?v=edition2',import.meta.url),{type:'module'});
 let index=0,collection='Compounds',archiveDone=false,waiting=true,communityDone=false,communityBusy=false,before,failed=false,desired=0;
 const indexed=/^(?:particles?|isotopes?|deuterium|deuterio|tritium|tritio|metals?|metal salts?|heavy metals?)$/i.test(query);
 const collections={'Compounds':()=>true,'Community':r=>r.published,'Saved':r=>r.local||saved().has(r.fid)};
 let matches=[];
 const sorted=()=>Array.from(results.values()).sort((a,b)=>scores.get(a)-scores.get(b));
 const add=rows=>{for(const r of rows){results.set(key(r),r);scores.set(r,rank(r,query,k));}};
 const totalText=(n,done)=>fmt(n)+(done?'':'+');
 let displayed=[];
 function render(){
  if(signal.aborted)return;
  const complete=archiveDone&&communityDone&&!failed;
  const list=sorted();
  const byText=compact(find('#within').value),hasSmiles=find('#only-smiles').checked,iso=find('#only-isotopes').checked;
  const filtered=matches=list.filter(r=>(!byText||fields(r).some(x=>compact(x).includes(byText)))&&(!hasSmiles||r.smiles)&&
   (!iso||r.isotope||/\[\d+[A-Z]/.test(r.smiles)||r.diagram?.atoms?.some(a=>a.isotope)));
  const tabs=find('.collection-tabs');
  tabs.replaceChildren();
  for(const [name,accept] of Object.entries(collections)){
   const n=filtered.filter(accept).length;
   const button=document.createElement('button');button.type='button';
   button.setAttribute('aria-pressed',String(name===collection));
   button.textContent=name+' ('+totalText(n,name==='Community'?communityDone:complete)+')';
   button.onclick=()=>{collection=name;index=desired=0;render();};
   tabs.append(button);
  }
  displayed=filtered.filter(collections[collection]);
  const best=displayed[0];
  disposeSearchCards();
  find('#top-match').hidden=!best;
  find('#best-card').replaceChildren(...(best?[searchCard(best,query,{best:true})]:[]));
  const by=sort.value;
  if(by==='name')displayed.sort((a,b)=>a.name.localeCompare(b.name));
  if(by==='new'||by==='old')displayed.sort((a,b)=>Number(!a.fid)-Number(!b.fid)||(a.fid-b.fid)*(by==='new'?-1:1));
  const done=collection==='Community'?communityDone:complete;
  const count=displayed.length,pages=Math.max(1,Math.ceil(count/pageSize));
  if(desired<pages)index=desired;
  index=Math.max(0,Math.min(index,pages-1));
  if(done)desired=index;
  const start=index*pageSize;
  find('#result-count').textContent=fmt(count)+(count===1?' result':' results')+(done?'':' loaded');
  find('.search-download').disabled=!count;
  find('.search-download').title='Download all '+fmt(count)+' loaded matches as JSON';
  const rows=displayed.slice(start,start+pageSize);
  find('#cards').replaceChildren(...rows.map((r,i)=>searchCard(r,query,{index:start+i+1,total:done?count:null})));
  find('.result-pages').hidden=pages<=1;
  pageBox.value=index+1;pageBox.max=pages;
  find('#page-count').textContent='of '+fmt(pages)+(done?'':' loaded');
  for(const b of all('[data-page]'))b.disabled=['prev','first'].includes(b.dataset.page)?!index:index>=pages-1;
  status.textContent=waiting||communityBusy?'Searching the catalog…':!count?(done?'No matches. Try a shorter name or clear the filters.':'No matches among the loaded records.'):'';
  more.hidden=waiting||communityBusy||done;
  more.textContent=failed?'Retry search':'Show more results';
  updateSaved();
 }
 function refine(){index=desired=0;render();}
 sort.onchange=refine;
 find('#within').oninput=refine;
 find('#only-smiles').onchange=find('#only-isotopes').onchange=refine;
 find('#clear-refine').onclick=()=>{
  find('#within').value='';find('#only-smiles').checked=find('#only-isotopes').checked=false;refine();
 };
 find('.search-download').onclick=()=>download({query,records:displayed},'privchem-results.json');
 find('.results-view').addEventListener('click',event=>{
  if(event.target.closest('[data-save]'))queueMicrotask(()=>{
   if(signal.aborted)return;
   if(collection==='Saved')render();
   else find('.collection-tabs button:last-child').textContent='Saved ('+totalText(matches.filter(collections.Saved).length,archiveDone&&communityDone)+')';
  });
 });
 const go=to=>{
  desired=Math.min(Math.max(0,to),Math.max(0,Math.ceil(displayed.length/pageSize)-1));
  render();find('#all-matches').scrollIntoView({block:'start'});
 };
 pageBox.onchange=()=>go(Math.round(pageBox.valueAsNumber||1)-1);
 for(const b of all('[data-page]'))b.onclick=()=>go(({first:0,prev:index-1,next:index+1,last:displayed.length})[b.dataset.page]);
 function fail(message){
  if(signal.aborted)return;
  waiting=false;failed=true;w.terminate();render();
  status.textContent=message;more.hidden=false;
 }
 async function community(){
  if(communityDone||communityBusy)return;
  communityBusy=true;
  try{
   const page=await listPublic({before,query,signal});
   if(signal.aborted)return;
   add(page.records);before=page.records.at(-1)?.fid;communityDone=!page.more;
  }catch(e){
   if(signal.aborted)return;
   communityDone=true;
   find('#catalog-info').textContent='Community results unavailable. '+e.message;
  }finally{communityBusy=false;render();}
 }
 more.onclick=()=>{
  if(failed)return retry();
  if(!archiveDone&&collection!=='Community'){waiting=true;w.postMessage({});}
  community();render();
 };
 w.onmessage=async({data})=>{
  if(signal.aborted)return;
  if(data.error)return fail('Search interrupted. '+data.error);
  if(data.progress){status.textContent='Searched '+fmt(data.scanned)+' of '+fmt(COUNT)+' compounds…';return;}
  try{
   // The compact index omits archived drawings, dates and alternate names.
   const match=await Promise.all(data.matches.map(r=>r.catalogEntry?get(r.fid,{signal}):r));
   if(signal.aborted)return;
   add(match.filter(Boolean));archiveDone=data.done;
   waiting=indexed&&!archiveDone&&results.size<pageSize;
   if(waiting)w.postMessage({});
   if(archiveDone)w.terminate();
   render();
  }catch(e){fail('Could not open the search results. '+e.message);}
 };
 w.onerror=()=>fail('Search could not start.');
 add(mine.filter(r=>r.smiles?.includes(query)||fields(r).some(x=>x.includes(query)||terms.some(t=>compact(x).includes(t)))));
 render();community();w.postMessage({query});
 return ()=>{w.terminate();disposeSearchCards();};
}
