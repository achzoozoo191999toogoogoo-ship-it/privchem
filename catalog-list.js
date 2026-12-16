import {FIRST,LAST,page} from './catalog.js?v=edition2';
import {listPublic} from './remote-records.js?v=edition2';
import {expansionFirst,firstEditionLast,diverseFirst,expansionLast,missingFid,recordCount,isGenerated} from './fid-ranges.js?v=edition2';

export const pageSize=25;

// Pin later pages to the newest FID seen on page 1. A publication in
// another tab shouldn't shift page boundaries halfway through browsing.
export async function latestFid(signal){
 const {records}=await listPublic({limit:1,signal});
 return Math.max(expansionLast,records[0]?.fid||0);
}
export function pageBounds(top,n,first=FIRST){
 const total=recordCount(first,top),pages=Math.ceil(total/pageSize);
 const index=Math.min(pages,Number.isSafeInteger(n)&&n>0?n:1);
 const start=(index-1)*pageSize+1,stop=Math.min(index*pageSize,total);
 const at=i=>{const id=top-i+1;return id<=missingFid?id-1:id;};
 return {index,pages,total,start,stop,high:at(start),low:at(stop)};
}

export async function catalogSlice({high,low},signal){
 const result=[];
 // Each page may cross the edition, community and archive boundaries.
 for(let end=high;end>=low;){
  const community=end>LAST&&!isGenerated(end);
  const floor=end>expansionLast?expansionLast+1:end>=diverseFirst?diverseFirst:
   end>firstEditionLast?firstEditionLast+1:end>=expansionFirst?expansionFirst:end>LAST?LAST+1:FIRST;
  const start=Math.max(low,floor),limit=recordCount(start,end);
  if(limit){
   const rows=community?(await listPublic({before:end+1,limit,signal})).records:await page(end+1,limit,{signal});
   if(rows.length!==limit||rows[0]?.fid!==end||rows.at(-1)?.fid!==start)
    throw Error('Some compounds could not be loaded. Please retry.');
   result.push(...rows);
  }
  end=start-1;
 }
 return result;
}
