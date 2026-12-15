import {preload} from './molecule.js';
import {iupacSpelling} from './name-spelling.js';

// A standard InChIKey can conflate tautomers. Check the isomeric graph too.
function identify(rd, smiles) {
  if (typeof smiles !== 'string' || !smiles || /\s|[>*|]/.test(smiles)) return null;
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

// Only invoke in response to a request for an online name lookup.
// No locally chosen title, FID or SMILES leaves the browser.
export async function lookupName(smiles, {signal} = {}) {
  signal?.throwIfAborted();
  const rd = await preload();
  signal?.throwIfAborted();
  const input = identify(rd, smiles?.trim());
  if (!input) return null;
  const url = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/inchikey/' +
    input.key + '/property/InChIKey,IUPACName,SMILES/JSON';
  const timeout = AbortSignal.timeout(12000);
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('PubChem lookup failed (HTTP ' + response.status + ').');
  const rows = (await response.json()).PropertyTable?.Properties;
  if (!Array.isArray(rows)) throw new Error('Unexpected PubChem response.');
  for (const row of rows) {
    if (row.InChIKey !== input.key || !Number.isSafeInteger(row.CID) || row.CID <= 0 ||
        typeof row.IUPACName !== 'string' || !row.IUPACName.trim()) continue;
    const result = identify(rd, row.SMILES);
    if (result?.canonical === input.canonical && result.key === input.key) {
      return {name: iupacSpelling(row.IUPACName.trim()), source: 'PubChem', cid: row.CID};
    }
  }
  return null;
}
