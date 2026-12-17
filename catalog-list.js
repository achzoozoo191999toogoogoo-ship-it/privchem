import {FIRST,LAST,page} from './catalog.js?v=contains2';
import {listPublic} from './remote-records.js?v=contains2';
import {expansionLast,missingFids,recordCount,sourceRange} from './fid-ranges.js?v=edition3';

export const pageSize=25;

// Pin later pages to the newest FID seen on page 1. A publication in
// another tab shouldn't shift page boundaries halfway through browsing.
export async function latestFid(signal){
 const {records}=await listPublic({limit:1,signal});
 return Math.max(expansionLast,records[0]?.fid||0);
}
export function pageBounds(top,n,first=FIRST){
 const total=recordCount(first,top),pages=Math.ceil(total/pageSize);
 if(!total)return {index:0,pages,total,start:0,stop:0,high:first-1,low:first};
 const index=Math.min(pages,Number.isSafeInteger(n)&&n>0?n:1);
 const start=(index-1)*pageSize+1,stop=Math.min(index*pageSize,total);
 const at=i=>{
  let id=top-i+1;
  for(const gap of missingFids)if(gap<=top&&id<=gap)id--;
  return id;
 };
 return {index,pages,total,start,stop,high:at(start),low:at(stop)};
}

export async function catalogSlice({high,low},signal){
 const result=[];
 // A custom range can begin or end with a retired number.
 while(missingFids.includes(high))high--;
 while(missingFids.includes(low))low++;
 // Each page may cross the edition, community and archive boundaries.
 for(let end=high;end>=low;){
  const {community,first:floor}=sourceRange(end,LAST);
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
