import { elements, isotopes } from './data/elements.js';
import particles,{antiElements} from './data/particles.js';

const byNumber=new Map(elements.map(e=>[e.number,e]));
const bySymbol=new Map(elements.filter(e=>e.number<=118).map(e=>[e.symbol,e]));
const superscript=n=>String(n).replace(/\d/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
const massLabel=(mass,named)=>mass?superscript(mass):named?'⁽?⁾':'';
export const symbolFor=v=>v.kind?v.symbol:massLabel(v.mass,v.isotopeName)+v.symbol;
export const elementNumber=a=>a.element||bySymbol.get(a.symbol)?.number;
export function isotopeName(number,mass){
 return isotopes.find(i=>i.number===number&&i.mass===mass)?.name;
}
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[‐‑–−]/g,'-').trim();
const compact=s=>norm(s).replace(/[\s-]+/g,'');
const elementList=elements.map(e=>({...e,category:e.number>118?'Fictional elements':'Standard elements'}));
const particleList=[...particles].sort((a,b)=>a.name.localeCompare(b.name));
const isotopeList=isotopes.map(i=>{
 const e=byNumber.get(i.number);
 return {...e,...i,category:i.number===1?'Hydrogen':'Other elements',aliases:i.mass?[e.name+'-'+i.mass,e.symbol+'-'+i.mass,i.mass+e.symbol]:[e.name]};
});
const key='privchem.customParticles';
function readCustom(){
 try{
  const list=JSON.parse(localStorage.getItem(key)||'[]');
  return list.filter(e=>e.id?.startsWith('custom-')&&typeof e.name==='string'&&typeof e.symbol==='string');
 }catch{return [];}
}
export function speciesPicker(pane,choose){
 const box=pane.querySelector('.species');
 box.innerHTML=
 '<div class="species-tabs" role="group" aria-label="Drawing library"><button data-palette="elements">Elements</button><button data-palette="particles">Particles</button><button data-palette="isotopes">Isotopes</button></div>'+
 '<div class="species-find"><input id="species-query" type="search" autocomplete="off" spellcheck="false" aria-label="Search drawing library"><select aria-label="Filter drawing library"></select></div>'+
 '<div class="species-list" role="group" aria-label="Drawing choices"></div>'+
 '<div class="species-line"><output aria-live="polite"></output><button type="button" class="new-particle" hidden>+ Custom particle</button></div>'+
 '<div class="species-custom" hidden><input placeholder="Particle name" aria-label="Particle name"><input placeholder="Symbol" aria-label="Particle symbol"><button>Add</button><p role="status"></p></div>';
 const find=s=>box.querySelector(s),q=find('input'),filter=find('select'),list=find('.species-list'),summary=find('output');
 const customForm=find('.species-custom'), create=find('.new-particle');
 const customParticles=readCustom();
 const pools={elements:elementList,particles:[...customParticles,...particleList],isotopes:isotopeList};
 const prompts={elements:'Name, symbol or atomic number',particles:'Name, symbol or alias',isotopes:'Isotope name or element-mass'};
 let active='elements',selected=elementList.find(e=>e.number===6),selectedMode=active;
 const mass=pane.querySelector('[aria-label="Isotope mass number"]');
 const note=pane.querySelector('.species-current');
 const describe=(v,mode)=>v.id&&v.number?'Anti · #'+v.number:mode==='particles'?v.category:mode==='elements'?'#'+v.number:
  byNumber.get(v.number).name+(v.mass?'-'+v.mass:' · unspecified mass');
 function current(){
  const s=selected;
  if(selectedMode==='particles')return {kind:s.id,name:s.name,symbol:s.symbol,category:s.category,chargeThirds:s.chargeThirds};
  const n=Number(mass.value)||0;
  const label=selectedMode==='isotopes'&&s.mass==null?s.name:n?isotopeName(s.number,n):undefined;
  return {symbol:s.symbol,element:s.number,mass:n,isotopeName:label};
 }
 function update(){
  const v=current();
  const title=v.name||v.isotopeName||byNumber.get(v.element).name;
  note.textContent=symbolFor(v)+'  '+title+(v.kind?' · free particle':' · #'+v.element);
  mass.disabled=!!v.kind;
  pane.querySelector('[data-tool="atom"]').textContent=v.kind?'Particle':'Atom';
  choose();
 }
 function pick(entry){
  selected=entry;selectedMode=entry.id?'particles':active;
  mass.value=entry.mass||'';
  update();
  for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.entry===entry));
 }
 function render(){
  const term=norm(q.value), stripped=compact(term);
  const scored=[];
  const showAnti=filter.value==='Anti-elements'||(active==='elements'&&!filter.value&&stripped.startsWith('anti')&&(stripped==='anti'||!'antimony'.startsWith(stripped)));
  const pool=showAnti?antiElements:pools[active];
  for(const entry of pool){
   if(filter.value&&filter.value!==entry.category)continue;
   const aliases=[entry.name,entry.symbol,...entry.aliases||[]];
   if(entry.number)aliases.push(String(entry.number),'#'+entry.number,'element '+entry.number);
   if(entry.mass)aliases.push(String(entry.mass));
   if(active==='isotopes')aliases.push(byNumber.get(entry.number).name);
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
   b.setAttribute('aria-pressed',String(entry===selected));
   symbol.textContent=(active==='isotopes'?massLabel(entry.mass,true):'')+entry.symbol;
   label.textContent=entry.name;extra.textContent=describe(entry,active);
   b.title=entry.name+' · '+extra.textContent+' · '+symbol.textContent;
   b.append(symbol,label,extra);frag.append(b);
  }
  if(!scored.length){const msg=document.createElement('p');msg.textContent='No matches in '+active+'.';frag.append(msg);}
  list.replaceChildren(frag);list.scrollTop=0;
  summary.textContent=scored.length+' of '+pool.length+' '+(showAnti?'anti-elements':active);
 }
 function tab(name){
  active=name;q.value='';q.placeholder=prompts[name];customForm.hidden=true;create.hidden=name!=='particles';
  for(const b of box.querySelectorAll('[data-palette]'))b.setAttribute('aria-pressed',String(b.dataset.palette===active));
  filter.replaceChildren(new Option('All '+name,''));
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
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const first=list.querySelector('button');if(first)pick(first.entry);}};
 mass.oninput=()=>{if(!mass.value||mass.validity.valid)update();};
 create.onclick=()=>{customForm.hidden=!customForm.hidden;if(!customForm.hidden){customForm.querySelector('input').value=q.value;customForm.querySelector('input').focus();}};
 customForm.querySelector('button').onclick=()=>{
  const [nameField,symbolField]=customForm.querySelectorAll('input');
  const name=nameField.value.trim().toLowerCase(),symbol=symbolField.value.trim();
  const warn=customForm.querySelector('p');
  if(!name||!symbol){warn.textContent='Enter both a name and a symbol.';return;}
  const existing=pools.particles.find(p=>p.name===name);
  const added=existing||{id:'custom-'+crypto.randomUUID(),name,symbol,category:'Custom particles'};
  if(!existing){
   try{localStorage.setItem(key,JSON.stringify([added,...customParticles]));}
   catch{warn.textContent='Could not save this particle in this browser.';return;}
   customParticles.unshift(added);pools.particles.unshift(added);
  }
  tab('particles');q.value=name;symbolField.value='';warn.textContent='';render();pick(added);
 };
 tab(active);
 return {current,valid:()=>mass.disabled||mass.checkValidity()};
}
