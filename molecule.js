// Local RDKit.js 2026.09.3 (BSD-3-Clause). All resources resolve relative
// to this module so a GitHub Pages project path works without a base tag.
import {largeInfo} from './numbers.js';
import {drawLarge} from './large-layout.js';
import {prepareDepiction} from './depiction.js';
import {unknownMass} from './data/elements.js?v=isotopes5';
const base = new URL('./vendor/rdkit/', import.meta.url);
const symbols = ('* H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ');
let pending;
const jobs = new WeakMap();

export function preload() {
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    if (globalThis.initRDKitModule) return resolve(globalThis.initRDKitModule);
    const script = document.createElement('script');
    script.src = new URL('RDKit_minimal.js', base).href;
    script.onload = () => resolve(globalThis.initRDKitModule);
    script.onerror = () => reject(new Error('Could not load the local structure viewer.'));
    document.head.appendChild(script);
  }).then(init => init({locateFile: file => new URL(file, base).href}))
    .catch(error => { pending = undefined; throw error; });
  return pending;
}

export function properties(mol) {
  const data = JSON.parse(mol.get_json());
  const counts = new Map(), labels = new Map();
  let charge = 0, massKnown = true;
  function add(symbol, n) {
    if (n) counts.set(symbol, (counts.get(symbol) || 0) + n);
  }
  for (const atom of data.molecules[0].atoms) {
    const symbol = symbols[atom.z ?? data.defaults.atom.z];
    if (!symbol || symbol === '*') throw new Error('Use specific elements instead of wildcards.');
    add(symbol, 1);
    add('H', atom.impHs);
    charge += atom.chg || 0;
    if (atom.isotope) {
      if(unknownMass(atom.z??data.defaults.atom.z,atom.isotope))massKnown=false;
      const key = atom.isotope + symbol;
      const entry = labels.get(key) || {element:symbol, massNumber:atom.isotope, count:0};
      entry.count++;
      labels.set(key, entry);
    }
  }
  // The catalog counts D and T in total hydrogen, with isotope labels retained
  // in SMILES and their precise masses accounted for by RDKit.
  const order = [...counts.keys()].sort();
  if (counts.has('C')) {
    if (counts.has('H')) order.unshift(...order.splice(order.indexOf('H'), 1));
    order.unshift(...order.splice(order.indexOf('C'), 1));
  }
  const formula = order.map(s => s + (counts.get(s) === 1 ? '' : counts.get(s))).join('');
  const d = JSON.parse(mol.get_descriptors());
  return {
    smiles: mol.get_smiles(), formula, charge, isotopes: [...labels.values()],
    ...(massKnown?{weight:d.amw,exactMass:d.exactmw}:{}),heavyAtoms: d.NumHeavyAtoms, atoms: d.NumAtoms,
    hbd: d.NumHBD, hba: d.NumHBA, rotatable: d.NumRotatableBonds,
    tpsa: d.tpsa, rings: d.NumRings, logP: d.CrippenClogP
  };
}

async function inspect(smiles, action) {
  const value = typeof smiles === 'string' ? smiles.trim() : '';
  if (!value || /[\s<>|*]/.test(value.replace(/->|<-/g,''))) throw new Error('Enter a single SMILES string with no title or reaction arrows.');
  const rd = await preload();
  let mol;
  try {
    mol = rd.get_mol(value);
    if (!mol?.is_valid() || !mol.get_num_atoms()) throw new Error('Invalid SMILES. Check symbols, brackets, bonds and ring closures.');
    return action(mol);
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error('Unable to read this structure. Check the SMILES syntax.');
  } finally {
    mol?.delete();
  }
}

function longBackbone(smiles){
  if(typeof smiles!=='string'||smiles.length<31)return null;
  const info=largeInfo(smiles.trim());
  if(!info||info.heavyAtoms<100)return null;
  return info;
}
function longProperties({bonds,branches,name,ring,carbons,hydrogens,...props}){
  return {...props,large:true,hbd:0,hba:0,tpsa:0};
}
export async function describe(smiles) {
  const info=longBackbone(smiles);
  return info?longProperties(info):inspect(smiles, properties);
}

export async function identifiers(smiles) {
  if(longBackbone(smiles))return {};
  const rd = await preload();
  return inspect(smiles, mol => {
    const inchi = mol.get_inchi();
    if (!inchi?.startsWith('InChI=')) return {};
    return {inchi, inchiKey:rd.get_inchikey_for_inchi(inchi)};
  });
}

const palette = {
  1:[0.22,0.26,0.35], 6:[0.11,0.18,0.27], 7:[0.12,0.32,0.83], 8:[0.85,0.14,0.20],
  9:[0.0,0.54,0.44], 15:[0.93,0.39,0.04], 16:[0.78,0.52,0.02], 17:[0.03,0.53,0.26],
  35:[0.70,0.22,0.10], 53:[0.49,0.18,0.69]
};

export async function draw(canvas, smiles, options = {}) {
  const job = Symbol();
  jobs.set(canvas, job);
  const long=longBackbone(smiles);
  if(long){
    drawLarge(canvas,long,options);
    return longProperties(long);
  }
  const width = Math.round(options.width || canvas.clientWidth || canvas.width || 300);
  const height = Math.round(options.height || canvas.clientHeight || canvas.height || 180);
  const size = Math.min(width, height);
  const {svg, props} = await inspect(smiles, mol => {
    const props=properties(mol);
    const layout=prepareDepiction(mol);
    const svg=mol.get_svg_with_highlights(JSON.stringify({
      width, height, rotate:layout?.degrees??0, clearBackground: false, atomColourPalette: options.palette || palette,
      bondLineWidth: options.lineWidth ?? Math.max(1, Math.min(2.6, size * 0.011)),
      padding: options.padding ?? 0.075,
      maxFontSize: Math.max(12, Math.min(32, Math.round(size * 0.19))),
      minFontSize: Math.max(5, Math.min(12, Math.round(size * 0.05))),
      fixedBondLength: options.bondLength ?? 58
    }));
    return {svg,props};
  });
  if (jobs.get(canvas) !== job) return props;
  const url = URL.createObjectURL(new Blob([svg], {type:'image/svg+xml'}));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (jobs.get(canvas) !== job) return props;
    const scale = options.scale || Math.max(2, globalThis.devicePixelRatio || 1);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    // Preserve dimensions for canvases using only their intrinsic width/height.
    if (canvas.clientWidth === canvas.width && canvas.clientWidth !== width) canvas.style.width = width + 'px';
    if (canvas.clientHeight === canvas.height && canvas.clientHeight !== height) canvas.style.height = height + 'px';
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', options.label || '2D chemical structure of ' + props.formula);
    return props;
  } finally {
    URL.revokeObjectURL(url);
  }
}
