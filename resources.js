import {fmt,icon} from './common.js';
import {latestFid} from './catalog-list.js?v=contains1';
import {expansionFirst,firstEditionLast,diverseFirst,diverseLast,novelFirst,expansionLast,recordCount} from './fid-ranges.js?v=edition3';

const files=[
 ['iupac','IUPAC','IUPAC names','Systematic names, including PrivChem names for fictional structures.',[12.15,13.33,15.12,13.42]],
 ['purified','IUPAC-Purified','Purified IUPAC names','Lowercase letters only. Removes locants, stereochemical markers, fusion descriptors and punctuation.',[8.89,9.31,12.17,9.84]],
 ['smiles','SMILES','SMILES','Structure strings for the molecular part of each compound.',[9.96,11.75,14.45,11.88]],
 ['formula','Formula','Molecular formulas','Element symbols and atom counts as recorded in the catalog.',[5.48,5.96,6.97,5.64]],
 ['title','Title','Compound titles','Displayed titles, including names chosen by contributors.',[12.15,13.33,15.12,13.42]]
];
// Gzip bytes per row measured over contiguous 40,000-FID windows in
// the archive and each expansion. Use the archive rate for submissions.
function estimatedBytes(first,last,[archive,original,diverse,novel]){
 const earlier=recordCount(Math.max(first,expansionFirst),Math.min(last,firstEditionLast));
 const second=recordCount(Math.max(first,diverseFirst),Math.min(last,diverseLast));
 const third=recordCount(Math.max(first,novelFirst),Math.min(last,expansionLast));
 return (recordCount(first,last)-earlier-second-third)*archive+earlier*original+second*diverse+third*novel;
}
function size(n){
 const u=n>=1e9?3:n>=1e6?2:n>=1e3?1:0;
 return (n/1000**u).toFixed(u?1:0)+' '+['B','KB','MB','GB'][u];
}
function downloadBlob(file,name,remove){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(file);a.download=name;a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);remove?.();},120000);
}

// Omitting a picker ID lets startIn take priority over a remembered path.
// The browser and user have the final say on the destination.
async function output(name,rows){
 if(window.showSaveFilePicker){
  const handle=await window.showSaveFilePicker({startIn:'downloads',suggestedName:name,
   types:[{description:'Gzip archive',accept:{'application/gzip':['.gz']}}]});
  const stream=await handle.createWritable();
  return {name:handle.name,write:b=>stream.write(b),abort:()=>stream.abort(),close:()=>stream.close()};
 }
 // Without a native picker, use a temporary disk file for large exports.
 if(rows<=500000){
  const chunks=[];
  return {write:b=>chunks.push(b),abort:()=>{chunks.length=0;},
   close:()=>downloadBlob(new Blob(chunks,{type:'application/gzip'}),name)};
 }
 const dir=await navigator.storage?.getDirectory?.();
 if(!dir)throw Error('Choose a smaller range or open Resources in desktop Chrome or Edge for large downloads.');
 const temp='privchem-'+crypto.randomUUID()+'.gz';
 const file=await dir.getFileHandle(temp,{create:true});
 const remove=()=>dir.removeEntry(temp).catch(()=>{});
 let stream;
 try{stream=await file.createWritable();}
 catch{await remove();throw Error('Choose a smaller range or use desktop Chrome or Edge for direct file downloads.');}
 return {write:b=>stream.write(b),
  async abort(){await stream.abort().catch(()=>{});await remove();},
  async close(){await stream.close();downloadBlob(await file.getFile(),name,remove);}};
}

export async function renderResources(root,signal){
 root.innerHTML='<div class="heading"><h2>Resources</h2><a href="#explore">Browse compounds</a></div>'+
 '<section class="downloads"><h3>Compound downloads</h3>'+
 '<p>Each gzip file contains two tab-separated columns, the FID and the selected value. Rows are in ascending FID order, in UTF-8 without a header. Missing values are blank.</p>'+
 '<fieldset class="download-range" disabled><legend>Choose records</legend>'+
 '<label class="select"><select id="scope" aria-label="Records to download"><option value="all">All public compounds</option><option value="batch">All expansion ranges</option><option value="novel">New 25 million</option><option value="diverse">Second 124 million</option><option value="original">Original 146 million</option><option value="range">Custom FID range</option></select>'+icon('down',15)+'</label>'+
 '<label>First FID <input id="lo" inputmode="numeric" value="1" readonly></label>'+
 '<label>Last FID <input id="hi" inputmode="numeric" readonly></label>'+
 '<strong id="range-count" aria-live="polite">Checking catalog…</strong></fieldset>'+
 '<p>'+(window.showSaveFilePicker?
 'In the save dialog, choose your local <strong>Downloads</strong> folder and check that the path is outside OneDrive.':
 'Your browser controls where files go. Check that its <strong>Downloads</strong> folder is outside OneDrive. Large files also need temporary disk space.')+
 ' Leave extra space beyond the estimated size, or choose <strong>Custom FID range</strong> for smaller files. Keep this page open until the export finishes.</p>'+
 '<div class="download-job" role="status" hidden><div><strong id="filename"></strong><p id="job-info"></p></div>'+
 '<button class="secondary" id="cancel">Cancel</button><progress aria-label="Export progress"></progress></div>'+
 '<div class="datasets">'+files.map(([field,name,title,desc])=>
 '<div class="dataset"><div><h4>'+title+'</h4><p>'+desc+'</p><code>FID-'+name+'.gz</code></div>'+
 '<span class="estimate"></span><button class="primary" data-field="'+field+'" disabled aria-label="Download '+title+'">'+icon('export',16)+'Download</button></div>').join('')+'</div>'+
 '<details open><summary>What does “purified” mean?</summary><p><code>3-cyclohexyl-2-(ethylamino)-7-ethynyl-5-methylfuro[2,3-c]pyridine</code> becomes <code>cyclohexylethylaminoethynylmethylfuropyridine</code>.</p>'+
 '<p>Different structures can share a purified name. Use the FID to match records between downloads.</p></details>'+
 '<p>Downloads include public submissions and catalog records. Drafts and account information stay private. <a href="#about">About the data</a></p></section>';
 const $=s=>root.querySelector(s),lo=$('#lo'),hi=$('#hi'),scope=$('#scope'),count=$('#range-count');
 const range=$('fieldset'),job=$('.download-job'),info=$('#job-info'),cancel=$('#cancel'),bar=$('progress');
 const buttons=[...root.querySelectorAll('[data-field]')],estimates=[...root.querySelectorAll('.estimate')];
 let top=expansionLast,busy=false,known=true;
 try{top=await latestFid(signal);}
 catch{
  if(signal.aborted)return;
  known=false;
  scope.options[0].disabled=true;scope.options[1].disabled=true;scope.value='novel';
  range.insertAdjacentHTML('beforebegin','<p>Community submissions could not be checked. <button class="secondary" id="retry-resources">Retry</button></p>');
  $('#retry-resources').onclick=()=>location.reload();
 }
 if(signal.aborted)return;
 const parse=field=>/^\d+$/.test(field.value.trim().replaceAll(',',''))?Number(field.value.trim().replaceAll(',','')):NaN;
 function update(){
  const first=parse(lo),last=parse(hi);
  const rows=first>0&&first<=last&&last<=top?recordCount(first,last):0;
  count.textContent=rows?fmt(rows)+' compounds':'Choose a valid range between 1 and '+fmt(top)+'.';
  buttons.forEach((b,i)=>{
   b.disabled=busy||!rows;
   estimates[i].textContent=rows?'≈ '+size(estimatedBytes(first,last,files[i][4])):'';
  });
  return {first,last,rows};
 }
 function select(){
  const custom=scope.value==='range';
  lo.readOnly=hi.readOnly=!custom;
  const ranges={all:[1,top],batch:[expansionFirst,expansionLast],novel:[novelFirst,expansionLast],diverse:[diverseFirst,diverseLast],
   original:[expansionFirst,firstEditionLast],range:[1,Math.min(top,1000)]};
  [lo.value,hi.value]=ranges[scope.value];
  update();
 }
 range.disabled=false;
 scope.onchange=select;lo.oninput=hi.oninput=update;select();
 function preventClose(event){event.preventDefault();event.returnValue=true;}
 async function start(field){
  const {first,last,rows}=update();
  if(!rows||busy)return;
  const base=files.find(x=>x[0]===field)[1];
  const name='FID-'+base+(known&&first===1&&last===top?'':'-'+first+'-'+last)+'.gz';
  busy=true;range.disabled=true;update();
  job.hidden=false;cancel.hidden=false;bar.hidden=false;bar.max=rows;bar.value=0;
  $('#filename').textContent=name;info.textContent='Preparing download…';
  let sink,worker,stop,received=0,cancelled=false;
  const abort=()=>{cancelled=true;worker?.terminate();stop?.(new DOMException('Cancelled','AbortError'));};
  cancel.onclick=abort;
  signal.addEventListener('abort',abort,{once:true});
  try{
   sink=await output(name,rows);
   if(cancelled)throw new DOMException('Cancelled','AbortError');
   $('#filename').textContent=sink.name||name;
   addEventListener('beforeunload',preventClose);
   worker=new Worker(new URL('./resource-worker.js?v=contains1',import.meta.url),{type:'module'});
   await new Promise((resolve,reject)=>{
    stop=reject;
    worker.onerror=()=>reject(Error('The export worker could not start. Reload this page and try again.'));
    worker.onmessage=async({data})=>{
     try{
      if(data.error)throw Error(data.error);
      if(data.chunk){
       await sink.write(data.chunk);
       received+=data.chunk.byteLength;
       if(!cancelled)worker.postMessage({ack:true});
      }
      if(data.rows!=null){
       bar.value=data.rows;
       info.textContent=fmt(data.rows)+' of '+fmt(rows)+' rows · '+size(received);
      }
      if(data.done){
       if(data.rows!==rows)throw Error('This download is incomplete. Please retry.');
       resolve();
      }
     }catch(error){reject(error);}
    };
    worker.postMessage({field,first,last});
   });
   cancel.hidden=true;
   await sink.close();
   info.textContent='Download ready · '+fmt(rows)+' rows · '+size(received);
  }catch(error){
   try{await sink?.abort();}catch{}
   bar.hidden=true;
   info.textContent=error.name==='AbortError'?'Download canceled.':error.name==='QuotaExceededError'?
    'There is not enough disk space. Try a smaller FID range.':error.message;
  }finally{
   worker?.terminate();signal.removeEventListener('abort',abort);removeEventListener('beforeunload',preventClose);
   cancel.hidden=true;busy=false;range.disabled=false;
   if(!signal.aborted)update();
  }
 }
 buttons.forEach(b=>b.onclick=()=>start(b.dataset.field));
}
