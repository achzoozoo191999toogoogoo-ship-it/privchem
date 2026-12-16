// The first ten public submissions predate this edition. Later submissions
// keep their database keys and use the next free public FID on the website.
export const expansionFirst=10_317_806, expansionCount=146_000_000;
export const expansionLast=expansionFirst+expansionCount-1;
export const oldFirst=100_000_000, oldLast=oldFirst+expansionCount-1;
// Rotate the original sequence into the gap, preserving all overlapping FIDs.
export const oldToCurrent=fid=>fid>expansionLast&&fid<=oldLast?fid-expansionCount:fid;
export const missingFid=2821;
export const recordCount=(first,last)=>Math.max(0,last-first+1-Number(first<=missingFid&&last>=missingFid));
