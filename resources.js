import {fmt,icon} from './common.js';
import {latestFid} from './catalog-list.js?v=ring15';
import {expansionFirst,expansionLast,recordCount} from './fid-ranges.js';

const files=[
 ['iupac','IUPAC','IUPAC names','Systematic names, including PrivChem names for fictional structures.',13.2],
 ['purified','IUPAC-Purified','Purified IUPAC names','Lowercase letters only. Removes locants, stereochemical markers, fusion descriptors and punctuation.',9.2],
 ['smiles','SMILES','SMILES','Structure strings for the molecular part of each compound.',11.7],
 ['formula','Formula','Molecular formulas','Element symbols and atom counts as recorded in the catalog.',5.9],
 ['title','Title','Compound titles','Displayed titles, including names chosen by contributors.',13.2]
];
function size(n){
 const u=n>=1e9?3:n>=1e6?2:n>=1e3?1:0;
 return (n/1000**u).toFixed(u?1:0)+' '+['B','KB','MB','GB'][u];
}
function downloadBlob(file,name,remove){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(file);a.download=name;a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);remove?.();},120000);
}

// Use a native file stream for GB-sized downloads. On browsers without
// that picker, use a temporary disk file instead of a multi-GB JS array.
async function output(name,rows){
 if(rows<=500000){
  const chunks=[];
  return {write:b=>chunks.push(b),abort:()=>{chunks.length=0;},
   close:()=>downloadBlob(new Blob(chunks,{type:'application/gzip'}),name)};
 }
 if(window.showSaveFilePicker){
  const handle=await window.showSaveFilePicker({suggestedName:name,
   types:[{description:'Gzip archive',accept:{'application/gzip':['.gz']}}]});
  return handle.createWritable();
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
 '<label class="select"><select id="scope" aria-label="Records to download"><option value="all">All public compounds</option><option value="batch">146 million expansion</option><option value="range">Custom FID range</option></select>'+icon('down',15)+'</label>'+
 '<label>First FID <input id="lo" inputmode="numeric" value="1" readonly></label>'+
 '<label>Last FID <input id="hi" inputmode="numeric" readonly></label>'+
 '<strong id="range-count" aria-live="polite">Checking catalog…</strong></fieldset>'+
 '<p>Full exports can take several minutes. Keep this page open until your download is ready. File sizes are estimates.</p>'+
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
  scope.options[0].disabled=true;scope.value='batch';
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
   estimates[i].textContent=rows?'≈ '+size(rows*files[i][4]):'';
  });
  return {first,last,rows};
 }
 function select(){
  const custom=scope.value==='range';
  lo.readOnly=hi.readOnly=!custom;
  lo.value=scope.value==='batch'?expansionFirst:1;
  hi.value=scope.value==='batch'?expansionLast:custom?Math.min(top,1000):top;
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
   addEventListener('beforeunload',preventClose);
   worker=new Worker(new URL('./resource-worker.js?v=ring15',import.meta.url),{type:'module'});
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
