import {mountAccount} from './account.js';
import {previousFidMatch} from './catalog.js';
import {oldToCurrent} from './fid-ranges.js?v=edition3';
const paths={
 draw:'<path d="M12 2 21 7v10l-9 5-9-5V7Z"/>',
 file:'<path fill="currentColor" d="M12 3l7 7h-5v7h-4v-7H5Z"/><path d="M5 21h14"/>',
 history:'<path d="M2 10a10 10 0 1 1 3 9M2 4v6h6M12 6v7l4 2"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2.3L12 13v1m0 3v.1"/>',
 top:'<circle cx="12" cy="12" r="10"/><path d="M8 11l4-4 4 4m-4-4v10"/>',
 sun:'<circle cx="12" cy="12" r="5"/><path d="M2 12h2m16 0h2M12 2v2m0 16v2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 quote:'<path fill="currentColor" d="M3 5h7v9l-4 5H4l3-6H3zm11 0h7v9l-4 5h-2l3-6h-4z"/>',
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
export const icon=(name,size=18)=>'<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+paths[name]+'</svg>';
export const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=n=>Number(n).toLocaleString('en-US');
export const formula=s=>esc(s).replace(/\d+/g,d=>'<sub>'+d+'</sub>');
export const toID=r=>r.local?'Local '+r.local:'FID '+r.fid;
export const routeID=r=>'./compound/?'+(r.local?'local='+r.local:'fid='+r.fid);
export const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('privchem.'+k))??d;}catch{return d;}};
export const write=(k,v)=>localStorage.setItem('privchem.'+k,JSON.stringify(v));
// Only the original bookmarks above the new range moved. Run once so
// future publications with those numbers remain valid bookmarks.
try{
 if(!read('savedIds2',false)){
  const existing=read('saved',[]),mapped=[...new Set(existing.map(oldToCurrent))];
  if(mapped.some((fid,i)=>fid!==existing[i]))write('saved',mapped);
  write('savedIds2',true);
 }
 const bookmarks=read('saved',[]);
 if(bookmarks.some(id=>Number(id)===4))write('saved',bookmarks.filter(id=>Number(id)!==4));
}catch{}

export const $=s=>document.querySelector(s);
let timer;
export const tell=msg=>{const el=$('#toast');el.hidden=false;el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2400);};
export function download(data,name){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000);
}

export const brand='<a class="brand" href="./" aria-label="PrivChem home">Priv<svg viewBox="0 0 52 58" aria-hidden="true"><path class="hex" stroke-width="3.6" fill="none" d="M26 3 49 16v26L26 55 3 42V16Z"/><path fill="none" stroke="currentColor" stroke-width="5.5" d="M36 22a12.5 12.5 0 1 0 0 14"/></svg>hem</a>';
export function track(term){
 try{write('history',[term,...read('history',[]).filter(s=>s!==term)].slice(0,40));}catch{}
}
function submit(q){
 q=q.trim();
 if(!q){location.href='./#explore';return;}
 track(q);
 const fid=q.match(/^fid[\s:#-]*(\d+|\d{1,3}(?:,\d{3})+)$/i);
 const number=fid?.[1].replaceAll(',','');
 location.href=number&&!previousFidMatch(number)?'./compound/?fid='+number:'./#search/'+encodeURIComponent(q);
}
function theme(){
 document.documentElement.classList.toggle('dark',read('dark',false));
}
theme();
export function mast({home=false,query='',compound=''}={}){
 const host=$('#mast'),results=!!query,wide=home||results;
 host.className=results?'home search-mast':home?'home':'';
 const inputs='<a href="./#create/draw" title="Draw structure" aria-label="Draw structure">'+icon('draw',21)+'<span>Draw</span></a>'+
 '<label title="Load a list of FIDs" for="file">'+icon('file',20)+'<span>ID File</span><input id="file" type="file" accept=".txt,.csv,.tsv" aria-label="Open ID file"></label>';
 const search='<form role="search" id="lookup"><input id="q" type="search" aria-label="Search PrivChem" autocomplete="off" spellcheck="false" placeholder="'+(home?'':results?'Search PrivChem':'Quick Search PrivChem')+'" value="'+esc(query)+'">'+
 (results?'<button type="button" id="clear-search" title="Clear search" aria-label="Clear search">'+icon('close',26)+'</button>':inputs)+
 '<button type="submit" aria-label="Submit search">'+icon('search',44)+'</button></form>'+
 (home?'<div class="examples">Try <a href="./#search/hectenyl%20coa">Hectenyl-CoA</a><a href="./#collection/deuterium">deuterium</a><a href="./compound/?fid=2969">FID:2969</a><a href="./#search/benzamide">benzamide</a><a href="./#search/platinum">platinum</a><a href="./#collection/tritium">tritium</a><a href="./#search/C12H17">C12H17</a><a href="./#search/OC%28%3DO%29">OC(=O)</a></div>':'')+
 '<div class="tools"><details><summary>Advanced Search '+icon('down')+'</summary><div class="menu"><a href="./#explore">All compounds</a><a href="./#community">Community submissions</a><a href="./#mine">My publications</a><a href="./#collection/Metal%20salts">Metal salts</a><a href="./#collection/Heavy%20metals">Heavy metals</a><a href="./#collection/Isotopes">Isotopes</a><a href="./#create/iupac">Import IUPAC name</a>'+(results?inputs:'')+'</div></details><a href="./#history">Search History '+icon('history')+'</a><a href="./#help">'+(wide?'How to Search':'Help')+' '+icon('help')+'</a></div>';
 host.innerHTML='<div class="band"><div class="wrap"><a href="./">'+icon('draw',29)+'<span>PrivChem <small>Fictional Chemical Database</small></span></a><div id="account-slot"></div></div></div>'+
 '<div class="wrap bar">'+brand+'<nav aria-label="Main"><a href="./#about">About</a><a href="./#explore">Compounds</a><a href="./#create">Create</a><a href="./#resources">Resources</a><a href="./#saved">Saved<span id="saved-count"></span></a>'+(wide?'<a href="./#social">Social Media</a>':'')+'<button id="theme" aria-label="Toggle light and dark theme" title="Theme">'+icon('sun',31)+'</button></nav><div class="quick">'+(home?'<h1>Quickly find chemical information</h1>':'')+search+'</div></div>'+
 '<div id="pin" hidden><div class="wrap">'+brand+(compound?'<span class="pin-title">'+esc(compound)+' (Compound)</span>':'<form>'+(results?'<button type="submit" aria-label="Submit quick search">'+icon('search',23)+'</button>':icon('search',23))+'<input type="search" aria-label="Quick search" value="'+esc(query)+'"></form>')+'<button>'+icon('top',20)+'Top</button></div></div>';
 mountAccount();
 $('#saved-count').textContent=read('saved',[]).length+read('created',[]).filter(r=>!r.publishedFid).length||'';
 $('#theme').onclick=()=>{try{write('dark',!read('dark',false));theme();}catch{tell('Site storage is disabled.');}};
 const field=$('#q'),pinned=$('#pin input');
 field.form.onsubmit=e=>{e.preventDefault();submit(field.value);};
 if(pinned)pinned.form.onsubmit=e=>{e.preventDefault();submit(pinned.value);};
 if(results){
  const clear=$('#clear-search');
  const sync=value=>{field.value=pinned.value=value;clear.hidden=!value;};
  field.oninput=pinned.oninput=e=>sync(e.target.value);
  clear.onclick=()=>{sync('');field.focus();};
 }
 $('#pin .wrap>button').onclick=()=>window.scrollTo(0,0);
 $('#file').onchange=async(e)=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const list=(await file.text()).replace(/\bfids?\b/ig,'').trim().split(/[\s,;:#]+/).filter(Boolean);
   if(!list.length||!list.every(s=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s))))throw Error('Use a text file of FIDs separated by spaces, commas or lines.');
   sessionStorage.setItem('privchem.ids',JSON.stringify([...new Set(list.map(Number))]));
   if(location.hash==='#file')location.reload();else location.href='./#file';
  }catch(error){tell(error.message);}
  e.target.value='';
 };
 updatePin();
}
function updatePin(){
 const pin=$('#pin');
 if(pin)pin.hidden=$('#mast').getBoundingClientRect().bottom>0;
}
addEventListener('scroll',updatePin,{passive:true});
addEventListener('resize',updatePin);
document.addEventListener('click',e=>{if(!e.target.closest('.tools details'))$('#mast details')?.removeAttribute('open');});
$('#footer').innerHTML='<div class="wrap">'+brand+'<a href="./#resources">Resources</a><a href="./#about">About the data</a><a href="./#help">Help</a><a href="https://github.com/achzoozoo191999toogoogoo-ship-it/privchem">GitHub</a></div>';
