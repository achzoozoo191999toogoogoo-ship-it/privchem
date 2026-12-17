import { elements, isotopes } from './data/elements.js';
import particles,{antiElements,rays} from './data/particles.js';
import {photonAt,photonCategory,photons,units} from './data/photons.js';
import fragments from './data/fragments.js?v=components9';
import {draw} from './molecule.js';
import {iupacSpelling,plainTerminology} from './name-spelling.js';

const byNumber=new Map(elements.map(e=>[e.number,e]));
const bySymbol=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e]));
const superscript=n=>String(n).replace(/\d/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
const massLabel=(mass,named)=>mass?superscript(mass):named?'⁽?⁾':'';
export const symbolFor=v=>v.kind?v.symbol:massLabel(v.mass,v.isotopeName)+v.symbol;
export const elementNumber=a=>a.element||bySymbol.get(a.symbol)?.number;
export function isotopeName(number,mass){
 return isotopes.find(i=>i.number===number&&i.mass===mass)?.name;
}
const norm=s=>plainTerminology(String(s)).normalize('NFKC').toLowerCase().replace(/[‐‑–−]/g,'-').trim();
const compact=s=>norm(s).replace(/[\s-]+/g,'');
const elementList=elements.map(e=>({...e,category:e.number>118?'Fictional elements':'Standard elements'}));
const particleList=[...particles].sort((a,b)=>a.name.localeCompare(b.name));
const rayFilter='Rays & light';
const isotopeList=isotopes.map(i=>{
 const e=byNumber.get(i.number);
 return {...e,...i,category:i.number===1?'Hydrogen':i.number>118?'Fictional elements':'Other elements',aliases:[e.name+'-'+i.mass,e.symbol+'-'+i.mass,i.mass+e.symbol,i.formerSymbol,...i.aliases||[]]};
});
const pools={elements:elementList,components:fragments,particles:particleList,isotopes:isotopeList};
const entryType=new Map(Object.entries(pools).flatMap(([type,entries])=>entries.map(entry=>[entry,type])));
// Rays and anti-elements are already in the particle list.
pools.all=[...entryType.keys()];
export function speciesPicker(pane,choose,insert){
 const box=pane.querySelector('.species');
 box.innerHTML=
 '<div class="species-tabs" role="group" aria-label="Drawing library"><button data-palette="all">All</button><button data-palette="elements">Elements</button><button data-palette="components">Components</button><button data-palette="particles">Particles</button><button data-palette="isotopes">Isotopes</button></div>'+
 '<div class="species-find"><input id="species-query" type="search" autocomplete="off" spellcheck="false" aria-label="Search drawing library"><select aria-label="Filter drawing library"></select></div>'+
 '<div class="species-list" role="group" aria-label="Drawing choices"></div>'+
 '<div class="species-line"><output aria-live="polite"></output><button type="button" class="spectrum-link" hidden>Rays &amp; light</button></div>'+
 '<div class="photon-controls" hidden><label for="photon-length">Wavelength</label>'+
 '<input id="photon-length" type="number" step="any" placeholder="Optional">'+
 '<select aria-label="Wavelength unit"></select></div>'+
 '<div class="ray-note" role="status" hidden></div>';
 const find=s=>box.querySelector(s),q=find('input'),filter=find('select'),list=find('.species-list'),summary=find('output');
 const link=find('.spectrum-link'),controls=find('.photon-controls'),length=find('#photon-length'),unit=controls.querySelector('select');
 for(const u of Object.keys(units))unit.add(new Option(u,u));
 const validLength=()=>length.valueAsNumber>0||(!length.required&&!length.value&&!length.validity.badInput);
 const prompts={all:'Search the entire library',elements:'Name, symbol or atomic number',particles:'Name, symbol or alias',isotopes:'Isotope name or element-mass',components:'Name, group or SMILES'};
 const thumbnails=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries)if(isIntersecting){
   thumbnails.unobserve(target);
   draw(target,target.dataset.smiles,{width:70,height:52,lineWidth:1.6,padding:.05}).catch(()=>{target.hidden=true;});
  }
 },{root:list,rootMargin:'60px'});
 const rayNote=find('.ray-note');
 let active='elements',selected=elementList.find(e=>e.number===6),selectedMode=active;
 const mass=pane.querySelector('[aria-label="Isotope mass number"]');
 const note=pane.querySelector('.species-current');
 const describe=(v,mode)=>v.wavelength?(v.id==='infinite-ray'?'Theoretical · ':v.fixed?'Fictional · ':'')+v.wavelength.value+' '+v.wavelength.unit:v.id&&v.number?'Anti · #'+v.number:v.id?v.category:mode==='elements'?'#'+v.number:
  byNumber.get(v.number).name+(v.mass?'-'+v.mass:' · unspecified mass');
 function current(){
  const s=selected;
  if(!controls.hidden&&validLength()&&length.value)return photonAt(length.valueAsNumber,unit.value);
  if(selectedMode==='particles')return {kind:s.id,name:s.name,symbol:s.symbol,category:s.category,chargeThirds:s.chargeThirds,wavelength:s.wavelength};
  const n=Number(mass.value)||0;
  const label=selectedMode==='isotopes'&&s.mass==null?s.name:n?isotopeName(s.number,n):undefined;
  return {symbol:s.symbol,element:s.number,mass:n,isotopeName:label};
 }
 function update(){
  const v=current();
  const title=v.name||v.isotopeName||byNumber.get(v.element).name;
  note.textContent=!controls.hidden&&!validLength()?'Enter a positive wavelength':symbolFor(v)+'  '+title+(v.wavelength?'':v.kind?' · free particle':' · #'+v.element);
  mass.hidden=!!v.kind;
  mass.disabled=!!v.kind;
  pane.querySelector('[data-tool="atom"]').textContent=v.kind?'Particle':'Atom';
  choose();
 }
 function pick(entry){
  if(entry.smiles){insert(entry);return;}
  selected=entry;selectedMode=entryType.get(entry);
  controls.hidden=!!entry.fixed||(entry.id!=='photon'&&!entry.wavelength);
  rayNote.hidden=!entry.description;
  rayNote.textContent=entry.description||'';
  length.required=!controls.hidden&&!!entry.wavelength;
  length.placeholder=entry.wavelength?'Required':'Optional';
  length.value=controls.hidden?'':entry.wavelength?.value??'';
  unit.value=controls.hidden?'nm':entry.wavelength?.unit||'nm';
  mass.value=entry.mass||'';
  update();
  for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.entry===entry));
 }
 function render(){
  thumbnails.disconnect();
  const term=iupacSpelling(norm(q.value)), stripped=compact(term);
  const scored=[];
  const showAnti=filter.value==='Anti-elements'||(active==='elements'&&!filter.value&&stripped.startsWith('anti')&&(stripped==='anti'||!'antimony'.startsWith(stripped)));
  const showRays=filter.value===rayFilter;
  const pool=showAnti?antiElements:showRays?rays:filter.value===photonCategory?photons:pools[active];
  link.hidden=active!=='particles';
  link.textContent=showRays?'All particles':rayFilter;
  for(const entry of pool){
   if(filter.value&&!showRays&&filter.value!==entry.category)continue;
   const aliases=[entry.name,entry.symbol,entry.smiles,entry.iupac,...entry.aliases||[]].filter(Boolean);
   if(entry.wavelength)aliases.push('wavelength','wavelengths','photons');
   if(entry.id==='infinite-ray')aliases.push('theoretical ray');
   if(entry.number)aliases.push(String(entry.number),'#'+entry.number,'element '+entry.number);
   if(entry.mass)aliases.push(String(entry.mass));
   if(entryType.get(entry)==='isotopes')aliases.push(byNumber.get(entry.number).name);
   const keys=aliases.map(compact);
   let score=0;
   if(term){
    if(aliases.some(a=>norm(a)===term))score=0;
    else if(stripped&&keys.includes(stripped))score=1;
    else if(stripped&&keys.some(k=>k.startsWith(stripped)))score=2;
    else if(stripped&&(keys.some(k=>k.includes(stripped))||compact(entry.category).includes(stripped)))score=3;
    else if(!stripped&&aliases.some(a=>norm(a).includes(term)))score=4;
    else continue;
   }
   scored.push({entry,score});
  }
  scored.sort((a,b)=>a.score-b.score);
  const frag=document.createDocumentFragment();
  for(const {entry} of scored){
   const b=document.createElement('button'),symbol=document.createElement('strong'),label=document.createElement('span'),extra=document.createElement('small');
   b.className='species-item';b.type='button';b.entry=entry;
   const type=entryType.get(entry);
   if(type==='components'){
    const image=document.createElement('canvas');
    image.dataset.smiles=entry.smiles;image.setAttribute('aria-hidden','true');
    label.textContent=entry.name;extra.textContent=entry.category;
    b.classList.add('fragment-item');b.title='Add '+entry.name+' · '+entry.smiles;
    b.append(image,label,extra);frag.append(b);thumbnails.observe(image);continue;
   }
   b.setAttribute('aria-pressed',String(entry===selected));
   symbol.textContent=(type==='isotopes'?massLabel(entry.mass,true):'')+entry.symbol;
   label.textContent=entry.name;extra.textContent=describe(entry,type);
   b.title=entry.name+' · '+extra.textContent+' · '+symbol.textContent;
   b.append(symbol,label,extra);frag.append(b);
  }
  if(!scored.length){const msg=document.createElement('p');msg.textContent=active==='all'?'No matches in the library.':'No matches in '+active+'.';frag.append(msg);}
  list.replaceChildren(frag);list.scrollTop=0;
  summary.textContent=scored.length+' of '+pool.length+' '+(showAnti?'anti-elements':showRays?'rays and light presets':active==='all'?'items':active);
 }
 function tab(name){
  active=name;q.value='';q.placeholder=prompts[name];
  for(const b of box.querySelectorAll('[data-palette]'))b.setAttribute('aria-pressed',String(b.dataset.palette===active));
  filter.replaceChildren(new Option(name==='all'?'All categories':'All '+name,''));
  if(name==='particles'||name==='all')filter.add(new Option(rayFilter,rayFilter));
  for(const c of [...new Set(pools[name].map(v=>v.category))].sort())filter.add(new Option(c,c));
  if(name==='elements')filter.add(new Option('Anti-elements','Anti-elements'));
  render();
 }
 box.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.palette)tab(b.dataset.palette);
  else if(b.entry)pick(b.entry);
 });
 q.oninput=filter.onchange=render;
 link.onclick=()=>{q.value='';filter.value=filter.value===rayFilter?'':rayFilter;render();};
 length.oninput=unit.onchange=update;
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const first=list.querySelector('button');if(first)pick(first.entry);}};
 mass.oninput=()=>{if(!mass.value||mass.validity.valid)update();};
 tab(active);
 function refreshThumbnails(){
  for(const canvas of list.querySelectorAll('canvas[data-smiles]'))thumbnails.observe(canvas);
 }
 return {current,refreshThumbnails,valid:()=>!controls.hidden?validLength():mass.disabled||mass.checkValidity(),dispose:()=>thumbnails.disconnect()};
}
