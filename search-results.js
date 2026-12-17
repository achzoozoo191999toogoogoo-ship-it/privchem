import {COUNT,get} from './catalog.js';
import {listPublic} from './remote-records.js';
import {compactName as compact,recordMatcher,recordFields as fields} from './record-match.js?v=search1';
import {searchCard,disposeSearchCards} from './search-card.js';
import {esc,fmt,icon,read,download} from './common.js';

const pageSize=10;
const key=r=>r.local?'local-'+r.local:'fid-'+r.fid;
function rank(r,q,k){
 if(r.fid&&String(r.fid)===q.replace(/^fid[\s#:-]*/i,'').replaceAll(',',''))return -1;
 if(r.smiles===q||k&&compact(r.name)===k)return 0;
 const texts=fields(r).map(compact);
 if(k&&texts.includes(k))return 1;
 if(k&&texts.some(s=>s.startsWith(k)))return 2;
 return 3;
}
function table(query,textOnly){
 const history=read('history',[]).filter(s=>s!==query).slice(0,3);
 return '<section class="results-view">'+
 '<h1 class="search-note">'+(textOnly?'Compounds containing “'+esc(query)+'”':'Browse '+esc(query))+'</h1>'+
 '<div id="top-match" hidden><h2 class="results-bar">Best compound match</h2><div id="best-card"></div></div>'+
 '<h2 class="results-bar" id="all-matches">All data collections text search</h2>'+
 '<div class="collection-tabs" role="group" aria-label="Result collections"></div>'+
 '<p class="search-info">'+(textOnly?'Matches include names, aliases, molecular formulas, SMILES and identifiers. SMILES are case-sensitive.':'Showing the selected collection.')+'</p>'+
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

export function renderSearch(main,query,{mine,saved,updateSaved,signal,retry,textOnly=true}){
 main.innerHTML=table(query,textOnly);
 const find=q=>main.querySelector(q),all=q=>main.querySelectorAll(q);
 const results=new Map(),scores=new WeakMap(),k=compact(query);
 const sort=find('#result-sort'),status=find('#status'),more=find('#load'),pageBox=find('#result-page');
 const w=new Worker(new URL('./search-worker.js?v=contains1',import.meta.url),{type:'module'});
 let index=0,collection='Compounds',archiveDone=false,waiting=true,communityDone=false,communityBusy=false,before,failed=false,desired=0;
 let target=pageSize*5,locked=[],within='',refiner,communityFailed=false;
 const warnings=new Set();
 function warn(text){
  warnings.add(text);
  find('#catalog-info').textContent=[...warnings].join(' ');
 }
 const collections={'Compounds':()=>true,'Community':r=>r.published,'Saved':r=>r.local||saved().has(r.fid)};
 let matches=[];
 const sorted=()=>Array.from(results.values()).sort((a,b)=>scores.get(a)-scores.get(b));
 const add=rows=>{for(const r of rows){results.set(key(r),r);scores.set(r,rank(r,query,k));}};
 const totalText=(n,done)=>fmt(n)+(done?'':'+');
 let displayed=[];
 function render(){
  if(signal.aborted)return;
  const complete=archiveDone&&communityDone&&!failed&&!warnings.size;
  const list=sorted();
  const byText=find('#within').value.trim(),hasSmiles=find('#only-smiles').checked,iso=find('#only-isotopes').checked;
  if(byText!==within){within=byText;refiner=within&&recordMatcher(within);}
  const filtered=matches=list.filter(r=>(!refiner||refiner(r))&&(!hasSmiles||r.smiles)&&
   (!iso||r.isotope||/\[\d+[A-Z]/.test(r.smiles)||r.diagram?.atoms?.some(a=>a.isotope)));
  const tabs=find('.collection-tabs');
  tabs.replaceChildren();
  for(const [name,accept] of Object.entries(collections)){
   const n=filtered.filter(accept).length;
   const button=document.createElement('button');button.type='button';
   button.setAttribute('aria-pressed',String(name===collection));
   button.textContent=name+' ('+totalText(n,name==='Community'?communityDone&&!communityFailed:complete)+')';
   button.onclick=()=>{collection=name;refine();};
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
  // A late exact match must not push a previously seen compound onto a
  // second page. Preserve the visited prefix until sort/filter changes.
  if(locked.length){
   const fixed=new Set(locked.map(key));
   displayed=locked.filter(r=>collections[collection](r)).concat(displayed.filter(r=>!fixed.has(key(r))));
  }
  const done=collection==='Community'?communityDone&&!communityFailed:complete;
  const busy=communityBusy||collection!=='Community'&&waiting;
  const count=displayed.length,pages=Math.max(1,Math.ceil(count/pageSize));
  if(desired<pages&&(desired<=index||!busy||count>=(desired+1)*pageSize))index=desired;
  index=Math.max(0,Math.min(index,pages-1));
  if(done||!busy)desired=index;
  const start=index*pageSize;
  find('#result-count').textContent=fmt(count)+(count===1?' result':' results')+(done?'':' loaded');
  find('.search-download').disabled=!count;
  find('.search-download').title='Download all '+fmt(count)+' loaded matches as JSON';
  const rows=displayed.slice(start,start+pageSize);
  find('#cards').replaceChildren(...rows.map((r,i)=>searchCard(r,query,{index:start+i+1,total:done?count:null})));
  const canContinue=!communityDone||collection!=='Community'&&!archiveDone&&!failed;
  find('.result-pages').hidden=pages<=1&&!canContinue;
  pageBox.value=index+1;pageBox.max=pages;
  find('#page-count').textContent='of '+fmt(pages)+(done?'':' loaded');
  for(const b of all('[data-page]')){
   const action=b.dataset.page;
   b.disabled=['prev','first'].includes(action)?!index:action==='next'?
    desired>index||index>=pages-1&&!canContinue:index>=pages-1;
   if(action==='last')b.textContent=done?'Last »':'Last loaded »';
  }
  status.textContent=busy?'Searching the catalog…':!count?(done?'No matches. Try a shorter name or clear the filters.':'No matches among the loaded records.'):'';
  more.hidden=busy||done;
  more.textContent=failed||!canContinue&&warnings.size?'Retry search':'Show more results';
  updateSaved();
 }
 function refine(){locked=[];index=desired=0;render();}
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
  const pages=Math.ceil(displayed.length/pageSize);
  desired=Math.min(Math.max(0,to),Math.max(0,pages-1));
  if(to===index+1&&to>=pages&&displayed.length)desired=to;
  if(!desired)locked=[];
  else if(desired>index)locked=displayed.slice(0,desired*pageSize);
  if(desired>=pages-1&&!failed)requestMore();
  render();find('#all-matches').scrollIntoView({block:'start'});
 };
 pageBox.onchange=()=>go(Math.round(pageBox.valueAsNumber||1)-1);
 for(const b of all('[data-page]'))b.onclick=()=>go(({first:0,prev:index-1,next:index+1,last:displayed.length})[b.dataset.page]);
 function fail(message){
  if(signal.aborted)return;
  waiting=false;failed=true;w.terminate();warn(message);render();
 }
 async function community(){
  if(communityDone||communityBusy)return;
  communityBusy=true;
  try{
   const page=await listPublic({before,query,signal,textOnly,limit:50});
   if(signal.aborted)return;
   add(page.records);before=page.records.at(-1)?.fid;communityDone=!page.more;
  }catch(e){
   if(signal.aborted)return;
   communityDone=communityFailed=true;
   warn('Community results unavailable. '+e.message);
  }finally{communityBusy=false;render();}
 }
 function requestMore(){
  target=Math.max(results.size+pageSize*5,(desired+1)*pageSize+1);
  if(!archiveDone&&!waiting&&collection!=='Community'){waiting=true;w.postMessage({});}
  community();
 }
 more.onclick=()=>{
  if(failed||warnings.size&&communityDone&&(archiveDone||collection==='Community'))return retry();
  requestMore();render();
 };
 w.onmessage=async({data})=>{
  if(signal.aborted)return;
  if(data.error)return fail('Search interrupted. '+data.error);
  if(data.warning){warn(data.warning);return;}
  if(data.progress){if(collection!=='Community')status.textContent='Searched '+fmt(data.scanned)+' of '+fmt(COUNT)+' compounds…';return;}
  try{
   // The compact index omits archived drawings, dates and alternate names.
   const match=[];
   for(const r of data.matches){
    if(signal.aborted)return;
    if(!r.catalogEntry){match.push(r);continue;}
    try{match.push(await get(r.fid,{signal}));}
    catch{
     if(signal.aborted)return;
     warn('Some archived records could not be loaded.');
    }
   }
   if(signal.aborted)return;
   add(match.filter(Boolean));archiveDone=data.done;
   // Keep looking after an exact match or a short batch. Backpressure
   // keeps broad queries from materializing millions of structures.
   waiting=!archiveDone&&results.size<target;
   if(waiting)w.postMessage({});
   if(archiveDone)w.terminate();
   render();
  }catch(e){fail('Could not open the search results. '+e.message);}
 };
 w.onerror=()=>fail('Search could not start.');
 add(mine.filter(recordMatcher(query)));
 render();community();w.postMessage({query,textOnly});
 return ()=>{w.terminate();disposeSearchCards();};
}
