// IUPAC TP-1 numbering: four successive C-C-C-C units with one meso
// carbon after each, and N21..24 connecting the ends of the units.
const metals = new Set(('Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv').split(' '));

// Every carbon and each imine N must contribute exactly one double bond.
// Preserve fixed Kekulé orders, solving only bonds marked as aromatic.
function conjugated(adj, core, pyrrole) {
 const unmatched = new Set([...core].filter(i => !pyrrole.has(i)));
 for (const i of core) {
  for (const [j,order] of adj[i]) {
   if (i >= j || !core.has(j)) continue;
   if (order === 2) {
    if (!unmatched.delete(i) || !unmatched.delete(j)) return false;
   } else if (order !== 1 && order !== 1.5) return false;
  }
 }
 function match() {
  if (!unmatched.size) return true;
  const i = unmatched.values().next().value;
  unmatched.delete(i);
  for (const [j,order] of adj[i]) {
   if (order !== 1.5 || !unmatched.delete(j)) continue;
   if (match()) return true;
   unmatched.add(j);
  }
  unmatched.add(i);
  return false;
 }
 return match();
}

export function porphyrinCore({atoms,bonds}) {
 if (atoms.length < 24 || atoms.filter(a => a.el === 'N').length < 4) return null;
 const adj = atoms.map(() => new Map());
 for (const {a,b,order} of bonds) {
  if (a === b || !adj[a] || !adj[b] || adj[a].has(b)) return null;
  adj[a].set(b,order);
  adj[b].set(a,order);
 }
 const plain = i => !atoms[i].charge && !atoms[i].iso && !atoms[i].cip && !atoms[i].rad;
 const carbon = i => atoms[i].el === 'C' && plain(i) && adj[i].size + (atoms[i].h || 0) === 3;
 const runs = new Map();
 // Enumerate directed five-membered pyrroles rather than all 20-cycles.
 for (let n = 0; n < atoms.length; n++) {
  if (atoms[n].el !== 'N' || !plain(n) || ![2,3].includes(adj[n].size)) continue;
  const ends = [...adj[n].keys()].filter(carbon);
  if (ends.length !== 2) continue;
  const [a,d] = ends;
  for (const b of adj[a].keys()) {
   if (!carbon(b) || b === d) continue;
   for (const c of adj[d].keys()) {
    if (c === a || !carbon(c) || !adj[b].has(c)) continue;
    for (const path of [[a,b,c,d],[d,c,b,a]]) {
     if (!runs.has(path[0])) runs.set(path[0],[]);
     runs.get(path[0]).push({n,path});
    }
   }
  }
 }
 if (runs.size < 8) return null;

 let best = null;
 function consider(ring,nitrogens) {
  const core = new Set([...ring,...nitrogens]);
  if (core.size !== 24) return;
  const pyrrole = new Set(), bridge = [], metalLocants = [], substituents = [];
  for (const [index,n] of nitrogens.entries()) {
   const external = [...adj[n].keys()].filter(j => !core.has(j));
   const h = atoms[n].h || 0;
   if (adj[n].size - external.length !== 2 || h + external.length > 1) return;
   if (h || external.length) pyrrole.add(n);
   if (external.length) {
    const [m] = external;
    if (!metals.has(atoms[m].el) || !plain(m) || atoms[m].h || adj[m].size !== 2 || adj[n].get(m) !== 1) return;
    bridge.push(m);
    metalLocants.push(21 + index);
   }
  }
  const [n1,n2] = pyrrole;
  if (pyrrole.size !== 2 || nitrogens.indexOf(n2) - nitrogens.indexOf(n1) !== 2) return;
  if (bridge.length && (bridge.length !== 2 || adj[bridge[0]].get(bridge[1]) !== 1)) return;
  for (const [index,i] of ring.entries()) {
   const external = [...adj[i].keys()].filter(j => !core.has(j));
   const alpha = index % 5 === 0 || index % 5 === 3;
   if (adj[i].size - external.length !== (alpha ? 3 : 2)) return;
   if (external.length) {
    const [root] = external;
    if (adj[i].get(root) !== 1 || atoms[root].el === 'H') return;
    substituents.push({locant:index + 1,root});
   }
  }
  if (!conjugated(adj,core,pyrrole)) return;

  // Exclude fused systems, substituents spanning multiple positions and
  // disconnected spectators. No atom can disappear from the result.
  const seen = new Set([...core,...bridge]);
  for (const {root} of substituents) {
   if (seen.has(root)) return;
   const stack = [root];
   seen.add(root);
   while (stack.length) {
    for (const j of adj[stack.pop()].keys()) {
     if (!seen.has(j)) { seen.add(j); stack.push(j); }
    }
   }
  }
  if (seen.size !== atoms.length) return;
  const candidate = {ring,nitrogens,metals:bridge,metalLocants,substituents};
  if (best) {
   const diff = substituents.findIndex((s,i) => s.locant !== best.substituents[i]?.locant);
   if (diff >= 0 ? substituents[diff].locant > best.substituents[diff].locant
                 : nitrogens.indexOf(n1) >= best.nitrogens.findIndex(i => pyrrole.has(i))) return;
  }
  best = candidate;
 }

 function extend(start,ring,nitrogens) {
  for (const {n,path} of runs.get(start) || []) {
   if (nitrogens.includes(n) || path.some(i => ring.includes(i))) continue;
   const nextN = [...nitrogens,n];
   for (const meso of adj[path[3]].keys()) {
    if (!carbon(meso) || path.includes(meso) || ring.includes(meso)) continue;
    const next = [...ring,...path,meso];
    if (nextN.length === 4) {
     if (adj[meso].has(next[0])) consider(next,nextN);
    } else {
     for (const j of adj[meso].keys()) if (runs.has(j) && !next.includes(j)) extend(j,next,nextN);
    }
   }
  }
 }
 for (const start of runs.keys()) extend(start,[],[]);
 return best;
}
