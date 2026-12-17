import {exportGzip} from './resource-export.js?v=contains1';

// Keep at most one pending write. Combine the small chunks emitted by gzip
// so a large download does not require hundreds of thousands of messages.
const blockSize=256*1024;
let acknowledge,running=false;
function send(chunk){
 return new Promise(resolve=>{
  acknowledge=resolve;
  postMessage({chunk},[chunk.buffer]);
 });
}
async function download({field,first,last}){
 let rows=0,reported=0,block=new Uint8Array(blockSize),used=0;
 function progress(n){
  rows=n;
  if(performance.now()-reported>=150){
   postMessage({rows});
   reported=performance.now();
  }
 }
 for await(const bytes of exportGzip({field,first,last},progress)){
  for(let offset=0;offset<bytes.length;){
   const count=Math.min(blockSize-used,bytes.length-offset);
   block.set(bytes.subarray(offset,offset+count),used);
   used+=count;
   offset+=count;
   if(used===blockSize){
    await send(block);
    block=new Uint8Array(blockSize);
    used=0;
   }
  }
 }
 if(used)await send(block.subarray(0,used));
 postMessage({done:true,rows});
}
globalThis.onmessage=async({data})=>{
 if(data.ack){acknowledge?.();acknowledge=null;return;}
 if(running)return;
 running=true;
 try{await download(data);}
 catch(error){postMessage({error:error.message||'Could not export this resource.'});}
 finally{running=false;}
};
