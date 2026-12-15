// Fast checks for the drawing editor, including mixed drawings that RDKit
// cannot parse. Only constrain the light elements with strict valence limits.
// RDKit handles the wider valence rules for metals and heavier main groups.
// https://www.rdkit.org/docs/RDKit_Book.html#valence-calculation-and-allowed-valences
const numbers={H:1,B:5,C:6,N:7,O:8,F:9};

export function checkSketch({atoms,bonds}){
  // drawingRecord has already removed free particles and renumbered the
  // bonded atoms. Here bond endpoints are zero-based indices, not display IDs.
  const totals=new Array(atoms.length).fill(0);
  const seen=new Set(),nitrogenCleanup=new Set();
  for(const {a,b,order} of bonds){
    if(!atoms[a]||!atoms[b]||a===b||![1,2,3,9].includes(order))
      throw Error('Each bond must connect two different atoms. Redraw the invalid bond.');
    const key=Math.min(a,b)+':'+Math.max(a,b);
    if(seen.has(key))throw Error('Atoms '+(a+1)+' and '+(b+1)+' already share a bond. Change its order instead.');
    seen.add(key);
    // A coordinate bond contributes one at its acceptor, zero at its donor.
    totals[a]+=order===9?0:order;
    totals[b]+=order===9?1:order;
    // RDKit rewrites neutral N=O and N≡N in nitro and azide groups into
    // charge-separated forms before checking valence.
    if(order===2||order===3){
      const left=atoms[a].symbol,right=atoms[b].symbol;
      if(left==='N'&&right===(order===2?'O':'N'))nitrogenCleanup.add(a);
      if(right==='N'&&left===(order===2?'O':'N'))nitrogenCleanup.add(b);
    }
  }
  atoms.forEach(({symbol,element,charge=0,rad},i)=>{
    const z=numbers[symbol];
    if(!z||element&&element!==z)return;
    const total=totals[i];
    if(z===7&&!charge&&total===5&&nitrogenCleanup.has(i))return;
    // A charged light atom follows the valence of its isoelectronic neighbour.
    const max=z===1?1:Math.max(0,4-Math.abs(z-6-charge));
    const limit=rad&&!charge?Math.max(0,max-1):max;
    if(total<=limit)return;
    const hint=z===7&&!charge&&total===4?' If this is a positive nitrogen, add a + charge.':'';
    throw Error('Atom '+(i+1)+' ('+symbol+') has a bond order total of '+total+
      '. The maximum here is '+limit+'. Reduce a bond order or remove a bond.'+hint);
  });
}
