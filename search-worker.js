import { search, COUNT } from './catalog.js?v=contains2';
let pages;
onmessage = async ({data}) => {
  try {
    if (data.query) pages = search(data.query, {batchSize: 24,textOnly:data.textOnly===true});
    let matches = [], scanned = 0, start = performance.now(), lastTick=start, done = false;
    while (!done) {
      const step = await pages.next();
      if (step.done) { done = true; break; }
      if(step.value.warning)postMessage({warning:step.value.warning});
      scanned = step.value.scanned;
      matches = step.value.records;
      done = scanned === COUNT;
      if (matches.length || done) break;
      const now=performance.now();
      if(now-start>350){postMessage({scanned,progress:true});start=now;}
      // Let outstanding archive fetches resolve while the expansion streams
      // progress-only batches for selective searches.
      if(now-lastTick>35){await new Promise(resolve=>setTimeout(resolve,0));lastTick=now;}
    }
    // Structured cloning drops non-enumerable properties on archive hits.
    postMessage({matches:matches.map(r=>r.catalogEntry?{fid:r.fid,catalogEntry:true}:r),scanned:done?COUNT:scanned,done});
  } catch (e) {postMessage({error:e.message});}
};
