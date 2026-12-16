// Exact-formula candidate index for the two generated catalog ranges.
// See tools/index-formulas.py for the on-disk format. A formula is only a
// filter. The caller checks each full structure, including isotope labels.
import manifest from './data/manifest.js';

const parents=manifest.parents.map(([s])=>s.split('{}'));
const branches=manifest.groups.map(([s])=>s?'('+s+')':'');
const alphabet=manifest.alphabet;
const decoder=new TextDecoder('utf-8',{fatal:true});
const cache=new Map();

function bucket(formula){
  // Low byte of CRC32, matching Python zlib.crc32 on ASCII Hill formulas.
  let crc=-1;
  for(let i=0;i<formula.length;i++){
    crc^=formula.charCodeAt(i);
    for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return ((~crc)&255).toString(16).padStart(2,'0');
}

async function readShard(key,signal){
  if(cache.has(key))return cache.get(key);
  const response=await fetch(new URL('./data/by-formula/'+key+'.bin',import.meta.url),{signal});
  if(!response.ok)throw Error('Formula index returned HTTP '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  signal?.throwIfAborted();
  if(decoder.decode(bytes.subarray(0,4))!=='PCF1')throw Error('Invalid formula index');
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(key,bytes);
  return bytes;
}

// All generated formulas follow molecule.js: Hill order, D and T included
// in total H. Each query needs one shard, never a fetch per candidate.
export async function archiveMatch(formula,matches,signal){
  signal?.throwIfAborted();
  if(!formula)return null;
  const bytes=await readShard(bucket(formula),signal);
  const view=new DataView(bytes.buffer);
  let pos=4;
  const invalid=()=>Error('Incomplete formula index');
  while(pos<bytes.length){
    const size=bytes[pos],count=view.getUint16(pos+1,true),length=view.getUint32(pos+3,true);
    const ids=pos+7+size,structures=ids+count*3,end=structures+length;
    if(end>bytes.length)throw invalid();
    if(size!==formula.length||decoder.decode(bytes.subarray(pos+7,ids))!==formula){
      pos=end;
      continue;
    }
    pos=structures;
    for(let i=ids;i<structures;i+=3){
      signal?.throwIfAborted();
      let smiles;
      if(bytes[pos]===33){ // ! + NUL-terminated explicit SMILES (base and salts)
        const terminator=bytes.indexOf(0,pos+1);
        if(terminator<0||terminator>=end)throw invalid();
        smiles=decoder.decode(bytes.subarray(pos+1,terminator));
        pos=terminator+1;
      }else{
        if(pos+5>end)throw invalid();
        const parts=parents[alphabet.indexOf(String.fromCharCode(bytes[pos++]))];
        smiles=parts[0];
        for(let j=1;j<=4;j++){
          const group=alphabet.indexOf(String.fromCharCode(bytes[pos++]));
          if(group<0||group>=branches.length)throw invalid();
          smiles+=branches[group]+parts[j];
        }
      }
      if(matches(smiles))return {fid:view.getUint16(i,true)+bytes[i+2]*65536};
    }
    if(pos!==end)throw invalid();
    return null;
  }
  return null;
}
