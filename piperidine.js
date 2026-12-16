// A pair of piperidines can attach at either nitrogen or any ring carbon.
// Propose a name only for two complete, neutral, directly linked rings.
// The worker still re-parses it and compares the full isomeric structure.
export function* piperidineCandidates({atoms,bonds,rings=[]}){
 if(atoms.length!==12||bonds.length!==13||rings.length!==2||
    rings.some(r=>r.length!==6)||new Set(rings.flat()).size!==12||
    atoms.some(a=>a.charge||a.iso||a.rad||!['C','N'].includes(a.el))||
    bonds.some(b=>b.order!==1))return;
 const links=bonds.filter(({a,b})=>rings[0].includes(a)!==rings[0].includes(b));
 if(links.length!==1)return;
 const {a,b}=links[0],parts=[];
 for(const ring of rings){
  const nitrogen=ring.filter(i=>atoms[i].el==='N');
  if(nitrogen.length!==1)return;
  const site=ring.includes(a)?a:b;
  const steps=Math.abs(ring.indexOf(site)-ring.indexOf(nitrogen[0]));
  const locant=1+Math.min(steps,6-steps);
  const cip=atoms[site].cip;
  if(cip&&(!['R','S'].includes(cip)||![2,3].includes(locant)))return;
  parts.push({locant,stereo:cip?'('+locant+cip+')-':''});
 }
 // The lower attachment locant is the parent. Resolve equivalent rings
 // deterministically even if the supplied SMILES starts on the other one.
 parts.sort((x,y)=>x.locant-y.locant||x.stereo.localeCompare(y.stereo));
 const [parent,side]=parts;
 const group='piperidin-'+side.locant+'-yl';
 yield parent.stereo+parent.locant+'-'+(side.stereo?'['+side.stereo+group+']':'('+group+')')+'piperidine';
}
