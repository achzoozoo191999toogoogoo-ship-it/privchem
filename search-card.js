import {fmt,icon,routeID,toID} from './common.js';
import {draw,identifiers} from './molecule.js';
import {drawDiagram} from './diagram.js';
import {modernName,plainTerminology} from './name-spelling.js';

function node(tag,cls,text){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
const compact=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N};]/gu,'');
const nameKey=s=>/^[\p{L}\s]+(?:-[\p{L}\s]+)*$/u.test(s)?compact(s):'';
// Keep source offsets so a normalized match highlights the original spelling,
// including intervening hyphens, without treating the query as code or HTML.
function highlighted(value,query,formula=false,smiles=false){
 const text=String(value),out=document.createDocumentFragment();
 const lower=smiles?text:text.toLowerCase();
 const literal=smiles?query:lower.includes(query.toLowerCase())?query.toLowerCase():plainTerminology(query).toLowerCase();
 const exact=literal&&lower.includes(literal);
 const key=exact?literal:smiles?'':nameKey(query);
 const offsets=[];
 let match=lower;
 if(!exact&&key&&compact(text).includes(key)){
  match='';
  let index=0;
  for(const char of text){
   const token=compact(char);
   for(let i=0;i<token.length;i++)offsets.push(index);
   match+=token;index+=char.length;
  }
 }else if(!exact)match='';
 function add(parent,s){
  if(!formula){parent.append(s);return;}
  for(const part of s.split(/(\d+)/))if(part)parent.append(/^\d/.test(part)?node('sub','',part):part);
 }
 let pos=0;
 if(key)for(let m=match.indexOf(key);m!==-1;m=match.indexOf(key,m+key.length)){
  const start=exact?m:offsets[m],last=exact?m+key.length-1:offsets[m+key.length-1];
  const end=last+(text.codePointAt(last)>0xffff?2:1);
  if(start<pos)continue;
  add(out,text.slice(pos,start));
  const mark=node('mark');add(mark,text.slice(start,end));out.append(mark);
  pos=end;
 }
 add(out,text.slice(pos));
 return out;
}
const views=new WeakMap();
const observer=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting||!target.isConnected)continue;
  observer.unobserve(target);
  const paint=views.get(target);
  views.delete(target);
  if(paint)paint();
 }
},{rootMargin:'180px'});
export function disposeSearchCards(){observer.disconnect();}

export function searchCard(r,query,{best=false,index=1,total=null}={}){
 query=String(query||'').trim();
 const base=routeID(r);
 const mixed=!!(r.smiles&&r.particleComposition);
 const link=(text,section='')=>{
  const el=node('a','',text);el.href=base+(section?'#'+section:'');return el;
 };
 const card=node('article','search-card'+(best?' search-card-best':''));
 const thumbnail=link('','Structure-2D'),canvas=node('canvas');
 thumbnail.className='search-thumbnail';
 thumbnail.setAttribute('aria-label',(mixed?'Molecular part of ':'2D structure of ')+(r.name||toID(r)));
 thumbnail.append(canvas);
 const text=node('div','search-details');
 card.append(thumbnail,text);
 if(!r.local){
  const button=node('button','icon bookmark');
  button.type='button';button.dataset.save=r.fid;
  button.setAttribute('aria-label','Save compound '+r.fid);
  button.innerHTML=icon('bookmark',19);card.append(button);
 }
 if(!best)text.append(node('div','search-position',fmt(index)+(total==null?'':' of '+fmt(total))));
 const title=r.name||r.systematicName||r.componentName||toID(r);
 const heading=node('h3'),main=link('');
 // User drawings also index individual atoms as aliases. Those are search
 // terms for the drawing, not synonyms for the full compound.
 const aliases=Array.isArray(r.aliases)?r.aliases:[];
 const drawn=r.diagram&&!r.catalogEntry;
 const names=[...new Set([title,r.archivedTitle,...(drawn?[]:aliases)].filter(Boolean).map(s=>s===title?title:modernName(s)))];
 const shown=names.slice(0,5);
 const term=nameKey(query);
 const matches=s=>s.toLowerCase().includes(query.toLowerCase())||term&&compact(s).includes(term);
 const hit=query&&names.slice(5).find(matches);
 if(hit)shown[4]=hit;
 for(const name of shown){
  if(main.childNodes.length)main.append('; ');
  main.append(highlighted(name,query));
 }
 if(names.length>shown.length)main.append('; …');
 heading.append(main);text.append(heading);
 function field(parent,label,section='',hint=''){
  const row=node('div','search-field'),key=node('strong','',label+':');
  const content=node('span','search-value');
  row.append(key);
  if(hint&&section){
   const help=link('',section);help.className='search-help';
   help.title=hint;help.setAttribute('aria-label',hint);
   help.innerHTML=icon('help',15);row.append(help);
  }
  row.append(' ',content);parent.append(row);
  return data=>{
   row.hidden=data==null||data==='';
   if(!row.hidden)content.replaceChildren(data instanceof Node?data:highlighted(data,query,false,label==='SMILES'));
  };
 }
 const id=link('');
 id.append(highlighted(r.local||r.fid,query.replace(/^fid[\s:#-]*/i,'').replaceAll(',','')));
 field(text,r.local?'Draft ID':'Compound FID')(id);
 if(mixed){
  field(text,'Free particle')(r.particleComposition);
  text.append(node('div','search-position','Structure, formula, weight and identifiers describe the molecular part only.'));
 }
 const stats=node('div','search-stats');text.append(stats);
 if(r.formula){
  const mf=link('','Molecular-Formula');
  mf.title=r.unknownMass&&!r.smiles?'Drawn atoms':'Molecular formula';
  mf.append(highlighted(r.formula,query,true));
  field(stats,r.unknownMass&&!r.smiles?'Drawn atoms':'MF')(mf);
 }
 const weight=field(stats,'MW');
 const showWeight=w=>weight(!r.unknownMass&&Number.isFinite(w)?w.toFixed(2)+' g/mol':null);
 showWeight(r.weight);
 const calculated=r.systematicName||r.componentName||(!r.local&&!r.published&&!r.catalogEntry&&r.snapshot?r.name:null);
 if(r.structureLabel)field(text,'PrivChem structure label')(r.structureLabel);
 else if(calculated)field(text,'IUPAC Name','IUPAC-Name','Name and naming source')(calculated);
 if(r.smiles||r.originalSmiles)field(text,'SMILES','SMILES','Molecular structure in line notation')(r.smiles||r.originalSmiles);
 const showKey=field(text,'InChIKey','InChIKey','Hashed International Chemical Identifier');
 const showID=field(text,'InChI','InChI','International Chemical Identifier');
 showKey(r.inchiKey);showID(r.inchi);
 const created=r.createdAt?new Date(r.createdAt*1000):r.local?new Date(r.local):null;
 if(created&&Number.isFinite(created.getTime()))field(text,'Create Date')(created.toISOString().slice(0,10));
 if(!mixed&&r.particleComposition)field(text,'Particles')(r.particleComposition);
 if(r.drawingLabels)field(text,'Drawing labels')(r.drawingLabels);
 if(drawn&&query){
  const terms=aliases.filter(s=>matches(s)&&!names.includes(s)&&!r.drawingLabels?.includes(s)&&!r.particleComposition?.includes(s));
  if(terms.length)field(text,'Drawing terms')(terms.join(', '));
 }
 const links=node('div','search-links');
 links.append(link('Summary'));
 if(r.smiles||r.diagram)links.append(link('2D Structure','Structure-2D'));
 if(r.smiles)links.append(link('3D Conformer','Structure-3D'));
 links.append(link('Names and Identifiers','Names-and-Identifiers'),link('Properties','Computed-Properties'));
 text.append(links);
 views.set(card,async()=>{
  try{
   const info=await draw(canvas,r.smiles,{lineWidth:1.45,padding:.07,label:title});
   if(!card.isConnected)return;
   showWeight(info.weight);
  }catch{
   if(card.isConnected&&(mixed||!drawDiagram(canvas,r.diagram,title)))thumbnail.replaceWith(node('span','search-unavailable','Structure unavailable'));
   return;
  }
  if(r.inchiKey&&r.inchi)return;
  try{
   const ids=await identifiers(r.smiles);
   if(!card.isConnected)return;
   showKey(ids.inchiKey||r.inchiKey);showID(ids.inchi||r.inchi);
  }catch{/* Some drawings do not have a standard InChI. */}
 });
 observer.observe(card);
 return card;
}
