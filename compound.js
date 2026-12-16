import {get,publish,communityFid} from './publishing.js';
import { draw, identifiers } from './molecule.js';
import { drawDiagram } from './roblox-diagram.js';
import {calculateName,noName} from './naming.js';
import {localRecord,createdRecords,canEdit,storeName} from './local-records.js';
import { $, icon, esc, formula, toID, routeID, read, write, tell, download, mast } from './common.js';

const root=$('#main'), params=new URLSearchParams(location.search);
const local=params.has('local'), id=Number(params.get(local?'local':'fid'));
const key=location.pathname+location.search;
const link=id=>esc(key+'#'+id);
const sections=[['Title-and-Summary','Title and Summary'],['Structures','1 Structures'],['Names-and-Identifiers','2 Names and Identifiers'],['Chemical-and-Physical-Properties','3 Chemical and Physical Properties'],['Record-Information','4 Record Information']];
const section=(level,slug,title)=>'<h'+level+' id="'+slug+'">'+esc(title)+'<a href="'+link(slug)+'" title="Link to section" aria-label="Link to '+esc(title)+'">#</a></h'+level+'>';
const row=(label,value)=>value==null||value===''?'':'<tr><th scope="row">'+esc(label)+'</th><td>'+value+'</td></tr>';
const colors={pubchem:'PubChem',orthonym:'Orthonym',openclatura:'OpenClatura',fullerene:'PrivChem fullerene nomenclature',components:'PrivChem naming convention'};
function naming(r){
 if(r.systematicName)return {name:r.systematicName,source:colors[r.systematicNameSource]||r.systematicNameSource||'PrivChem',cid:r.pubchemNameCid};
 if(r.componentName)return {name:r.componentName,source:r.published?'Community submission · PrivChem naming convention':
  (/component list/i.test(r.componentNameSource)||!r.componentNameSource?'PrivChem naming convention':r.componentNameSource),custom:true};
 if(r.local||r.published||r.robloxFid)return {};
 return {name:r.name,source:r.source==='OPSIN'?'PrivChem metal salt, checked with OPSIN':r.source==='OpenClatura'?'OpenClatura, checked with OPSIN':'PrivChem structure template'};
}
const origin=r=>r.published?'PrivChem community submission':r.local?'Saved in this browser':r.robloxFid?'PrivChem on Roblox':'PrivChem generated catalog';
async function copy(value,target){
 try{await navigator.clipboard.writeText(value);tell('Copied');}
 catch{window.getSelection().selectAllChildren(target);tell('Selected text for copying');}
}
function item(slug,title,value,source){
 if(!value)return '';
 return section(4,slug,title)+'<div class="value"><span>'+esc(value)+'</span><button title="Copy" aria-label="Copy '+esc(title)+'" data-copy>'+icon('copy')+'</button></div><p class="source">'+esc(source)+'</p>';
}
function nameHTML(data){
 return data.name?item('IUPAC-Name','2.1.1 '+nameLabel(data),data.name,data.source)+(data.cid?'<a class="source-link" rel="noreferrer" href="https://pubchem.ncbi.nlm.nih.gov/compound/'+Number(data.cid)+'">PubChem CID '+Number(data.cid)+'</a>':''):
 section(4,'IUPAC-Name','2.1.1 IUPAC Name')+'<p>'+esc(data.message||noName)+'</p>';
}
const nameLabel=data=>data.custom&&data.name?.includes('porphyrinato-κ')?'PrivChem Systematic Name':'IUPAC Name';
function updateName(data){
 $('#name-details').innerHTML=nameHTML(data);
 $('#name-value').closest('tr').querySelector('th').textContent=nameLabel(data);
 $('.toc a.sub').textContent='2.1.1 '+nameLabel(data);
 $('#name-value').textContent=data.name||'Name unavailable';
 $('#name-credit').textContent=data.source||'';
}
function propertyRows(info,r){
 if(!info){
  const n=r.diagram?.atoms?.length,b=r.diagram?.bonds?.length;
  const charge=r.chargeKnown===false?'Unspecified':r.chargeThirds%3?r.chargeThirds+'/3':r.charge;
  return row('Drawn atoms',n)+row('Bonds',b)+row('Free particles',esc(r.particleComposition))+row('Recorded charge',charge);
 }
 const pairs=[
 ['Molecular Weight',info.weight,'g/mol',3],['Exact Mass',info.exactMass,'Da',6],['Formal Charge',info.charge],
 ['Hydrogen Bond Donor Count',info.hbd],['Hydrogen Bond Acceptor Count',info.hba],['Rotatable Bond Count',info.rotatable],
 ['Topological Polar Surface Area',info.tpsa,'Å²',2],['Heavy Atom Count',info.heavyAtoms],['Atom Count',info.atoms],
 ['Ring Count',info.rings],['Calculated LogP (Crippen)',info.logP,'',3]
 ];
 return pairs.filter(([,v])=>Number.isFinite(v)).map(([title,v,u,d])=>row(title,(d?v.toFixed(d):String(v))+(u?' '+u:''))).join('')+
 row('Isotopes',esc(info.isotopes.map(x=>x.massNumber+x.element+' × '+x.count).join(', ')));
}
async function display(r){
 const name=naming(r);
 const title=r.name||name.name||toID(r);
 document.title=title+' | '+toID(r)+' | PrivChem';
 mast({compound:title});
 const created=r.createdAt?new Date(r.createdAt*1000).toISOString().slice(0,10):r.local?new Date(r.local).toISOString().slice(0,10):null;
 const aliases=[...new Set([r.archivedTitle,...r.aliases||[]].filter(s=>s&&s!==name.name&&s!==title))];
 const game=!!r.robloxFid;
 const chemical=!!r.smiles;
 const ownDraft=local&&canEdit(r);
 const ownPublic=r.published&&r.canEdit&&!r.diagramInvalid;
 const editable=ownDraft||ownPublic;
 const editor=ownDraft?'local/'+r.local:ownPublic?'public/'+r.fid:r.fid;
 const desc=r.published?'A fictional compound published by a PrivChem community member.':game?(r.chemistrySource==='drawing'?'A saved structure from the PrivChem drawing editor.':'A community submission from PrivChem on Roblox.'):r.local?'A private draft in this browser. Publishing makes the title and structure public under a permanent FID. Only the publishing account can edit it.':'A fictional compound from the PrivChem catalog. Its connectivity was screened against the '+esc(r.snapshot)+' PubChem snapshot.';
 const menu=sections.map(([s,t])=>'<a href="'+link(s)+'">'+esc(t)+'</a>'+(s==='Names-and-Identifiers'?'<a class="sub" href="'+link('IUPAC-Name')+'">2.1.1 IUPAC Name</a>':'')).join('');
 root.innerHTML='<article id="Title-and-Summary"><div class="kind">'+esc((r.recordType||'Compound').toUpperCase())+'</div><h1 id="molecule-name">'+esc(title)+'</h1>'+
 '<table class="summary"><tbody>'+
 row(r.local?'Local ID':'FID',esc(r.local||r.fid))+
 row('Structure','<div class="thumbs"><a href="'+link('Structure-2D')+'"><canvas id="thumb"></canvas>2D</a>'+(chemical?'<a class="model" href="'+link('Structure-3D')+'"><canvas id="model-thumb"></canvas>3D</a>':'')+'</div>')+
 row(r.diagram&&r.unknownMass&&!chemical?'Drawn Atoms':'Molecular Formula',formula(r.formula))+
 row('Drawing Labels',esc(r.drawingLabels))+
 row('IUPAC Name','<a id="name-value" href="'+link('IUPAC-Name')+'"></a><small id="name-credit"></small>')+
 (game&&title!==name.name?row('Roblox Title',esc(title)):'')+row('Other Names',aliases.slice(0,4).map(esc).join('<br>'))+
 row('Molecular Weight','<span id="weight">Calculating…</span>')+
 row('Particle Composition',esc(r.particleComposition))+
 row('Date Created',esc(created))+
 row('Description',desc)+'</tbody></table>'+
 '<div class="actions">'+(local?'':'<button class="secondary savebtn" id="save"></button>')+
 (ownDraft?'<button class="primary" id="publish-local">Publish to PrivChem</button>':'')+
 ((editable||!local&&(chemical||r.published&&r.diagram))?'<a class="secondary" href="./#create/'+editor+'">'+icon('draw')+(editable?'Edit compound':'Create a copy')+'</a>':'')+
 '<a class="secondary" href="./#explore">Browse compounds</a></div>'+(ownDraft?'<p role="status" id="publication"></p>':'')+
 section(2,...sections[1])+section(3,'Structure-2D','1.1 2D Structure')+
 '<div class="figure planar"><canvas id="structure"></canvas></div><div class="zoom"><button id="out" title="Zoom out" aria-label="Zoom out">−</button><button id="reset" title="Fit structure">Fit</button><button id="in" title="Zoom in" aria-label="Zoom in">+</button></div><p class="source" id="diagram-note"></p>'+
 (chemical?'<div class="model">'+section(3,'Structure-3D','1.2 3D Model')+'<div class="figure"><canvas id="model"></canvas></div><p class="source">Approximate geometry calculated in your browser. Drag to rotate, click and scroll to zoom, or double-click to reset.</p></div>':'')+
 section(2,...sections[2])+section(3,'Computed-Descriptors','2.1 Computed Descriptors')+
 '<div id="name-details"></div>'+(chemical&&(!name.name||name.custom)?'<div id="online"><button id="lookup-name" class="secondary">Look up IUPAC name</button><p class="source">Sends this structure’s InChIKey to PubChem.</p><p role="status"></p></div>':'')+
 '<div id="identifiers"></div>'+section(3,'Molecular-Formula','2.2 Molecular Formula')+'<p>'+ (formula(r.formula)||esc(r.particleComposition)||'No chemical formula recorded')+'</p>'+
 (r.composition&&!name.name?item('Composition','Elemental composition',r.composition,'Atom counts only. The structure is shown above.'):'')+
 (r.inventory&&r.inventory!==r.formula?'<p class="source">Original drawing inventory · '+formula(r.inventory)+'</p>':'')+
 (aliases.length?section(3,'Other-Names','2.3 Other Names')+'<p>'+aliases.map(esc).join('<br>')+'</p>':'')+
 section(2,...sections[3])+section(3,'Computed-Properties',chemical?'3.1 Computed Properties':'3.1 Recorded Properties')+
 '<div id="properties"></div>'+section(2,...sections[4])+'<table class="data"><tbody>'+row('Source',esc(origin(r)))+row('Record type',esc(r.recordType||'Compound'))+
 row('Previous number',game&&r.robloxFid!==r.fid?r.robloxFid:r.legacy)+row('Revision',r.revision)+row('Connectivity screening',esc(r.snapshot))+row('Name source','<span id="provenance">'+esc(name.source||'No systematic name recorded')+'</span>')+
 '</tbody></table><p class="source">Fictional records do not establish experimental stability or safety.</p></article>'+
 '<aside class="toc"><div class="toolbar"><button class="secondary" id="cite">'+icon('quote')+' Cite</button><button class="secondary" id="export">'+icon('export')+' Download</button></div>'+
 '<div class="toc-title">Contents</div><nav>'+menu+'</nav></aside>'+
 '<dialog id="citation"><h2>Cite this compound</h2><p></p><div class="actions"><button class="secondary">Copy citation</button><button class="secondary">Close</button></div></dialog>';
 updateName(name);
 if(!name.name&&r.particleCount&&r.diagram?.atoms?.some(a=>a.symbol==='N'&&!a.charge&&
  r.diagram.bonds?.reduce((n,b)=>n+((a.id===b.a||a.id===b.b)?b.order:0),0)===4)){
  $('#name-details p').textContent='This drawing includes a free particle and a neutral nitrogen with four bond orders. The stored graph does not support an unambiguous systematic name.';
 }
 const citation=$('#citation');
 citation.querySelector('p').textContent='PrivChem. '+title+'. '+toID(r)+'. '+(local?'Local record.':location.origin+key)+' Accessed '+new Date().toISOString().slice(0,10)+'.';
 $('#cite').onclick=()=>citation.showModal();
 citation.querySelector('button').onclick=()=>{const p=citation.querySelector('p');copy(p.textContent,p);};
 citation.querySelector('button:last-child').onclick=()=>citation.close();
 root.addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(b)copy(b.previousElementSibling.textContent,b.previousElementSibling);});
 let info,ids={};
 $('#export').onclick=()=>download({...r,...ids,...(name.name&&!name.custom?{systematicName:name.name,systematicNameSource:name.source}:{}),calculated:info},'privchem-'+(r.local||r.fid)+'.json');
 if(ownDraft)$('#publish-local').onclick=async e=>{
  const b=e.currentTarget,status=$('#publication');
  b.disabled=true;status.textContent='Publishing compound…';
  try{
   const result=await publish(r);
   location.replace(routeID(result));
  }catch(error){status.textContent=error.message;b.disabled=false;}
 };
 if(!local){
  const saved=new Set(read('saved',[]));
  function set(){const yes=saved.has(r.fid);$('#save').innerHTML=icon('bookmark')+(yes?'Saved':'Save');$('#save').classList.toggle('active',yes);$('#save').setAttribute('aria-pressed',String(yes));$('#saved-count').textContent=saved.size+createdRecords().length||'';}
  set();
  $('#save').onclick=()=>{saved.has(r.fid)?saved.delete(r.fid):saved.add(r.fid);try{write('saved',[...saved]);set();}catch{tell('Could not save this bookmark.');}};
 }
 if($('#lookup-name'))$('#lookup-name').onclick=async e=>{
  const b=e.currentTarget;b.disabled=true;const msg=$('#online [role=status]');msg.textContent='Checking for an exact match…';
  try{
   const {lookupName}=await import('./local-namer.js');
   const hit=await lookupName(r.smiles);
   if(!hit){msg.textContent='No exact match with a systematic name was found.';return;}
   Object.assign(name,hit,{custom:false});updateName(name);$('#provenance').textContent=name.source;$('#online').remove();
   if(local&&canEdit(r))storeName(r,{systematicName:hit.name,systematicNameSource:hit.source,pubchemNameCid:hit.cid});
  }catch{msg.textContent='The name lookup failed. Try again later.';}finally{b.disabled=false;}
 };
 const anchors=[...document.querySelectorAll('.toc nav a')];
 function highlight(){
  let position=0;
  for(let i=0;i<anchors.length;i++)if(document.getElementById(anchors[i].hash.slice(1)).getBoundingClientRect().top<=106)position=i;
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-1)position=anchors.length-1;
  anchors.forEach((a,i)=>a.classList.toggle('active',position===i));
 }
 addEventListener('scroll',highlight,{passive:true});highlight();
 const thumb=$('#thumb'),large=$('#structure');
 try{
  if(!chemical)throw Error();
  info=await draw(large,r.smiles,{label:title,lineWidth:2.3});
  await draw(thumb,r.smiles,{label:title,lineWidth:1.2,padding:.035});
  $('#diagram-note').textContent=info.large?'2D structure drawn from the carbon backbone by PrivChem.':r.derived?'2D depiction from drawing connectivity with inferred hydrogens.':'2D depiction calculated from SMILES by RDKit.';
 }catch{
  if(!drawDiagram(large,r.diagram,title)){large.replaceWith('No structure on file');thumb.parentElement.replaceWith('No structure on file');}
  else{drawDiagram(thumb,r.diagram,title);$('#diagram-note').textContent=local?'Original drawing saved in this browser.':r.published?'Original drawing published on PrivChem.':'Drawing as saved in PrivChem on Roblox.';}
 }
 if(r.diagram&&info&&r.chemistrySource==='drawing'){
  const box=document.createElement('details');box.innerHTML='<summary>Original drawing</summary><div class="figure"><canvas></canvas></div>';
  $('#diagram-note').after(box);
  box.ontoggle=()=>{if(box.open)drawDiagram(box.querySelector('canvas'),r.diagram,title);};
 }
 if(info&&chemical){
  try{ids=await identifiers(r.smiles);}catch{}
  if(info.large)$('#model').parentElement.nextElementSibling.prepend('Hydrogens are implicit in this large model. ');
  import('./model3d.js').then(async({renderModel})=>{
   await renderModel($('#model'),r.smiles,title);
   const small=$('#model-thumb');small.width=240;small.height=240;
   const model=$('#model'),scale=240/Math.max(model.width,model.height);
   const width=model.width*scale,height=model.height*scale;
   small.getContext('2d').drawImage(model,(240-width)/2,(240-height)/2,width,height);
  }).catch(()=>document.querySelectorAll('.model').forEach(el=>el.hidden=true));
 }else document.querySelectorAll('.model').forEach(el=>el.hidden=true);
 if(r.unknownMass&&info){delete info.weight;delete info.exactMass;}
 $('#weight').parentElement.parentElement.hidden=!Number.isFinite(info?.weight);
 const engine=info?.large?'PrivChem':'RDKit';
 if(Number.isFinite(info?.weight))$('#weight').innerHTML=info.weight.toFixed(3)+' g/mol<small>Computed by '+engine+'</small>';
 const props=propertyRows(info,r);
 $('#properties').innerHTML=props?'<table class="data"><tbody>'+props+'</tbody></table>'+(info?'<p class="source">Calculated locally by '+engine+(r.derived?' using inferred hydrogens':'')+'.</p>':''):'No computed molecular properties are available for this record.';
 $('#identifiers').innerHTML=item('InChI','2.1.2 InChI',ids.inchi||r.inchi,ids.inchi?'Calculated by RDKit':origin(r))+
 item('InChIKey','2.1.3 InChIKey',ids.inchiKey||r.inchiKey,ids.inchiKey?'Calculated by RDKit':origin(r))+
 item('SMILES','2.1.4 SMILES',r.smiles||r.originalSmiles,r.derived?'Derived from the Roblox drawing':origin(r))+
 (info?.smiles&&info.smiles!==r.smiles?item('Canonical-SMILES','2.1.5 Canonical SMILES',info.smiles,'Calculated by RDKit'):'');
 if(large.isConnected){
  const view=large.parentElement;
  let factor=1;
  function resize(next){
   const center=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth;
   factor=next;large.style.width=(100*factor)+'%';
   view.scrollLeft=view.scrollWidth*center-view.clientWidth/2;
   $('#in').disabled=factor>=8;$('#out').disabled=factor<=1;
   if(info)draw(large,r.smiles,{label:title,lineWidth:2.3,padding:.025,scale:Math.min(2,14000/large.clientWidth)}).catch(()=>drawDiagram(large,r.diagram,title));
   else drawDiagram(large,r.diagram,title);
  }
  $('#out').disabled=true;
  $('#in').onclick=()=>resize(factor*2);
  $('#out').onclick=()=>resize(factor/2);
  $('#reset').onclick=()=>resize(1);
 }else $('.zoom').hidden=true;
 if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
 highlight();
}
async function load(){
 mast();root.textContent='Loading compound…';
 const record=local?localRecord(id):await get(id);
 if(record?.publishedFid){location.replace(routeID({fid:record.publishedFid}));return;}
 if(!record){root.innerHTML='<div><h1>Record unavailable</h1><p>'+esc(local?'This record is available only in the browser where it was saved.':'No public record exists for this FID.')+'</p><a href="./#explore">Browse compounds</a></div>';return;}
 if((local||record.published||record.robloxFid)&&!record.systematicName&&!record.componentName&&!record.diagramInvalid){
  root.textContent='Calculating the name from the saved structure…';
  try{
   const fields=await calculateName(record);
   if(fields.systematicName||fields.componentName||fields.composition){
    Object.assign(record,fields);
    if(local&&canEdit(record))storeName(record,fields);
   }
  }catch{/* A failed calculation must never prevent viewing a record. */}
 }
 await display(record);
}
if(!local&&communityFid(id)){
 addEventListener('privchem-auth',()=>location.reload());
 addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
}
load().catch(error=>{root.innerHTML='<div><h1>Could not load compound</h1><p>'+esc(error.message)+'</p><a href="./#explore">Browse compounds</a></div>';});
