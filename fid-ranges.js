// The first ten public submissions predate this edition. Later submissions
// keep their database keys and use the next free public FID on the website.
export const expansionFirst=10_317_806, firstEditionCount=146_000_000;
export const firstEditionLast=expansionFirst+firstEditionCount-1;
// Public FIDs between releases are fixed, even after a new edition ships.
export const diverseFirst=156_317_807, diverseCount=124_000_000;
export const expansionCount=firstEditionCount+diverseCount;
export const expansionLast=diverseFirst+diverseCount-1;
export const isGenerated=fid=>fid>=expansionFirst&&fid<=firstEditionLast||fid>=diverseFirst&&fid<=expansionLast;
export const publicOffset=id=>id<expansionFirst?0:id<diverseFirst-firstEditionCount?firstEditionCount:expansionCount;
export const internalCutoff=fid=>fid<=expansionFirst?fid:
 fid<=firstEditionLast?expansionFirst:fid<=diverseFirst?fid-firstEditionCount:
 fid<=expansionLast?diverseFirst-firstEditionCount:fid-expansionCount;
export const oldFirst=100_000_000, oldLast=oldFirst+firstEditionCount-1;
// Rotate the original sequence into the gap, preserving all overlapping FIDs.
export const oldToCurrent=fid=>fid>firstEditionLast&&fid<=oldLast?fid-firstEditionCount:fid;
export const missingFid=2821;
export const recordCount=(first,last)=>Math.max(0,last-first+1-Number(first<=missingFid&&last>=missingFid));
