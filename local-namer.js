import {preload} from './molecule.js';
import {iupacSpelling,modernName} from './name-spelling.js?v=names21';
import {largeInfo} from './numbers.js';

// A standard InChIKey can conflate tautomers. Check the isomeric graph too.
function identify(rd, smiles) {
  if (typeof smiles !== 'string' || !smiles || /\s|[>*|]/.test(smiles)||largeInfo(smiles)?.heavyAtoms>=100) return null;
  let mol;
  try {
    mol = rd.get_mol(smiles);
    if (!mol?.is_valid() || !mol.get_num_atoms()) return null;
    const inchi = mol.get_inchi();
    if (!inchi.startsWith('InChI=1S/')) return null;
    const key = rd.get_inchikey_for_inchi(inchi);
    if (!/^[A-Z]{14}-[A-Z]{10}-[A-Z]$/.test(key)) return null;
    return {key, canonical: mol.get_smiles()};
  } catch {
    return null;
  } finally {
    mol?.delete();
  }
}

// Send only the standard InChIKey on an enabled preview, lookup or publication.
// A CID can exist without an IUPAC name.
export async function pubchemMatch(rd,smiles,signal) {
  const input = identify(rd, smiles?.trim());
  if (!input) return {unsupported:true};
  const url = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/inchikey/' +
    input.key + '/property/InChIKey,IUPACName,SMILES/JSON';
  const timeout = AbortSignal.timeout(12000);
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
  });
  if (response.status === 404){
    const fault=(await response.json())?.Fault;
    if(fault?.Code==='PUGREST.NotFound'&&/no cid found/i.test(fault.Message))return null;
  }
  if (!response.ok) throw new Error('PubChem lookup failed (HTTP ' + response.status + ').');
  const rows = (await response.json()).PropertyTable?.Properties;
  if (!Array.isArray(rows)||!rows.length) throw new Error('Unexpected PubChem response.');
  let checked=false;
  for (const row of rows) {
    if (row.InChIKey !== input.key || !Number.isSafeInteger(row.CID) || row.CID <= 0) continue;
    const result = identify(rd, row.SMILES||row.IsomericSMILES);
    if(!result||result.key!==input.key)continue;
    checked=true;
    if (result.canonical === input.canonical) {
      const name=typeof row.IUPACName==='string'?modernName(iupacSpelling(row.IUPACName.trim())):'';
      return {name, source: 'PubChem', cid: row.CID};
    }
  }
  if(!checked)throw Error('No verifiable structures in PubChem response.');
  return null;
}
export async function lookupName(smiles, {signal} = {}) {
  signal?.throwIfAborted();
  const rd = await preload();
  signal?.throwIfAborted();
  const hit=await pubchemMatch(rd,smiles,signal);
  return hit?.name?hit:null;
}
