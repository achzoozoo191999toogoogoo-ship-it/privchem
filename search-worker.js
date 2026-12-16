import { search, COUNT } from './catalog.js?v=names10';
let pages;
onmessage = async ({data}) => {
  try {
    if (data.query) pages = search(data.query, {batchSize: 16});
    let matches = [], scanned = 0, start = performance.now(), done = false;
    while (!done && matches.length < 16) {
      const step = await pages.next();
      if (step.done) { done = true; break; }
      scanned = step.value.scanned;
      matches.push(...step.value.records);
      done = scanned === COUNT;
      if (!matches.length && performance.now() - start > 350) {
        postMessage({scanned,progress:true}); start = performance.now();
      }
      if (matches.length && (matches[0].catalogEntry || scanned >= 100000)) break;
    }
    // Structured cloning drops non-enumerable properties on archive hits.
    postMessage({matches:matches.map(r=>r.catalogEntry?{fid:r.fid,catalogEntry:true}:r),scanned,done});
  } catch (e) {postMessage({error:e.message});}
};
