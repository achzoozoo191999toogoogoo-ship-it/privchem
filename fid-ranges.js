// The first ten public submissions predate this edition. Later submissions
// keep their database keys and use the next free public FID on the website.
export const expansionFirst=10_317_806, firstEditionCount=146_000_000;
export const firstEditionLast=expansionFirst+firstEditionCount-1;
// Public FIDs between releases are fixed, even after a new edition ships.
export const diverseFirst=156_317_807, diverseCount=124_000_000;
export const diverseLast=diverseFirst+diverseCount-1;
export const novelFirst=280_317_808, novelCount=25_000_000;
export const expansionCount=firstEditionCount+diverseCount+novelCount;
export const expansionLast=novelFirst+novelCount-1;
const editions=[
 {first:expansionFirst,last:firstEditionLast},
 {first:diverseFirst,last:diverseLast},
 {first:novelFirst,last:expansionLast}
];
export const isGenerated=fid=>editions.some(e=>fid>=e.first&&fid<=e.last);
// Count only editions preceding this submission in the *public* sequence.
export function publicOffset(id){
 let offset=0;
 for(const {first,last} of editions){
  if(id+offset<first)break;
  offset+=last-first+1;
 }
 return offset;
}
// Convert a public cursor into the upper bound for a submission query.
// A cursor inside any static edition stops just before that entire edition.
export function internalCutoff(fid){
 let offset=0;
 for(const {first,last} of editions){
  if(fid<first)break;
  if(fid<=last)return first-offset;
  offset+=last-first+1;
 }
 return fid-offset;
}
// Both paging directions must stop before changing between static and live data.
export function sourceRange(fid,archiveLast){
 if(fid<=archiveLast)return {first:1,last:archiveLast};
 let start=archiveLast+1;
 for(const edition of editions){
  if(fid<edition.first)return {first:start,last:edition.first-1,community:true};
  if(fid<=edition.last)return edition;
  start=edition.last+1;
 }
 return {first:start,last:Number.MAX_SAFE_INTEGER,community:true};
}
export const oldFirst=100_000_000, oldLast=oldFirst+firstEditionCount-1;
// Rotate the original sequence into the gap, preserving all overlapping FIDs.
export const oldToCurrent=fid=>fid>firstEditionLast&&fid<=oldLast?fid-firstEditionCount:fid;
// Descending order lets the pager skip holes without renumbering other FIDs.
export const missingFids=Object.freeze([2821,4]);
export function recordCount(first,last){
 let count=last-first+1;
 for(const gap of missingFids)if(first<=gap&&last>=gap)count--;
 return Math.max(0,count);
}
