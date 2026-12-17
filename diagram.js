// Render saved drawings and cleaned previews using their exact coordinates.
import {defaultWavelength,formatWavelength} from './data/photons.js';
import {hideCarbon} from './display-options.js';
const ink = '#1c2e45';
const colors = {H:'#38425a', C:ink, N:'#1f52d4', O:'#d92333', F:'#008a70',
  P:'#ed630a', S:'#c78505', Cl:'#088742', Br:'#b3381a', I:'#7d2eb0'};
const digits = (n, glyphs = '⁰¹²³⁴⁵⁶⁷⁸⁹') => String(n).replace(/\d/g, d => glyphs[d]);

function atomText({symbol, isotope, isotopeName, charge, radical, hydrogens, degree, doubles}, skeletal) {
  // Keep the middle C of C=C=C visible so two straight double bonds
  // cannot be mistaken for one.
  if (symbol === 'C' && degree && doubles < 2 && (skeletal || !hydrogens) && !isotope && !isotopeName && !charge && !radical) return '';
  let text = (isotope ? digits(isotope) : isotopeName ? '⁽?⁾' : '') + (symbol || '?');
  if (hydrogens) text += 'H' + (hydrogens > 1 ? digits(hydrogens, '₀₁₂₃₄₅₆₇₈₉') : '');
  if (charge) text += (Math.abs(charge) > 1 ? digits(Math.abs(charge)) : '') + (charge > 0 ? '⁺' : '⁻');
  return text + (radical ? '·' : '');
}

// Drawings may omit the implicit H field. Only infer familiar valences
// for these atoms, leaving metals and fictional elements as drawn.
function implicitHydrogens({symbol,charge=0,radical,valence}) {
  const target = {B:3-charge,C:4-Math.abs(charge),N:3+charge,O:2+charge,Si:4,P:3,S:2}[symbol];
  const h = target - valence - (radical ? 1 : 0);
  return Number.isInteger(h) && h > 0 ? h : 0;
}

function drawBond(ctx, {a, b, style, order}, size) {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx,dy);
  if (!length) return;
  // Clip to the label rectangles, preserving endpoint order for directed bonds.
  const trim = v => v.text ? Math.min(length*.4, (v.width/2 + 2)*length/Math.abs(dx),
    size*.63*length/Math.abs(dy)) : 0;
  const start = trim(a), end = length - trim(b), gap = Math.min(size*.25, length*.14);
  const line = (x,y,u,v) => {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
  };
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(dy,dx));
  if (style === 'wedge') {
    ctx.beginPath(); ctx.moveTo(start,0); ctx.lineTo(end,gap); ctx.lineTo(end,-gap); ctx.fill();
  } else if (style === 'hashed') {
    for (let i = 1; i <= 7; i++) {
      const x = start + (end-start)*i/8, half = gap*i/7;
      line(x,-half,x,half);
    }
  } else if (style === 'dative') {
    const head = Math.min((end-start)*.35,gap*2);
    line(start,0,end,0);
    line(end,0,end-head,head*.5);
    line(end,0,end-head,-head*.5);
  } else if (style === 'aromatic' || order === 1.5) {
    line(start,-gap/2,end,-gap/2);
    ctx.setLineDash([gap,gap]);
    line(start,gap/2,end,gap/2);
  } else {
    const n = style === 'triple' || order === 3 ? 3 : style === 'double' || order === 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const y = (i - (n-1)/2)*gap;
      line(start,y,end,y);
    }
  }
  ctx.restore();
}

export function drawDiagram(canvas, diagram, label, hydrogens=[]) {
  if (!diagram) return false;
  // Some records store an empty table as {}.
  const list = value => Array.isArray(value) ? value : [];
  const valid = v => Number.isFinite(v?.x) && Number.isFinite(v.y);
  const atoms = new Map();
  for (const [i,v] of list(diagram.atoms).entries()) {
    if (valid(v)) atoms.set(v.id,{...v,hydrogens:hydrogens[i]??v.hydrogens,degree:0,valence:0,doubles:0});
  }
  const bonds = [];
  for (const edge of list(diagram.bonds)) {
    const a = atoms.get(edge.a), b = atoms.get(edge.b);
    if (!a || !b || a === b) continue;
    a.degree++; b.degree++;
    const order = ({aromatic:1.5,double:2,triple:3})[edge.style] ?? edge.order ?? 1;
    if (order === 2) { a.doubles++; b.doubles++; }
    a.valence += edge.style === 'dative' ? 0 : order;
    b.valence += edge.style === 'dative' ? 1 : order;
    bonds.push({...edge,a,b});
  }
  for (const v of atoms.values()) v.hydrogens ??= implicitHydrogens(v);
  // Fold terminal H into its neighbour unless the H or its bond is annotated.
  const lengths = [];
  for (const edge of bonds) {
    const {a,b,style,order} = edge;
    const [h,v] = a.symbol === 'H' ? [a,b] : [b,a];
    if (h.symbol === 'H' && v.symbol !== 'H' && h.degree === 1 && !h.charge && !h.isotope &&
        !h.radical && !h.isotopeName && !h.hydrogens && (!style || style === 'single') && (!order || order === 1)) {
      edge.hidden = true;
      atoms.delete(h.id);
      v.degree--;
      v.hydrogens = (v.hydrogens || 0) + 1;
    } else {
      const length = Math.hypot(a.x-b.x,a.y-b.y);
      if (length) lengths.push(length);
    }
  }
  const points = Array.from(atoms.values());
  const skeletal = hideCarbon();
  for (const v of points) {
    v.text = atomText(v, skeletal);
    v.color = colors[v.symbol] || '#0f7783';
  }
  for (const p of list(diagram.particles)) {
    if (valid(p)) points.push({...p,text:p.symbol || '?', color:'#845421'});
  }
  if (!points.length) return false;

  const width = canvas.clientWidth || canvas.width || 300;
  const height = canvas.clientHeight || canvas.height || 180;
  const ratio = Math.max(2, globalThis.devicePixelRatio || 1);
  canvas.width = Math.ceil(width*ratio);
  canvas.height = Math.ceil(height*ratio);
  if (canvas.clientWidth === canvas.width) canvas.style.width = width + 'px';
  if (canvas.clientHeight === canvas.height) canvas.style.height = height + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity, widest = 0;
  ctx.font = '500 20px Arial, sans-serif';
  for (const v of points) {
    left = Math.min(left,v.x); right = Math.max(right,v.x);
    bottom = Math.min(bottom,v.y); top = Math.max(top,v.y);
    v.width = ctx.measureText(v.text).width;
    if(v.wavelength&&!defaultWavelength(v.wavelength)){
      v.caption=formatWavelength(v.wavelength);
      v.width=Math.max(v.width,ctx.measureText(v.caption).width*.7);
    }
    widest = Math.max(widest,v.width);
  }
  const typical = lengths.sort((a,b) => a-b)[Math.floor(lengths.length/2)] || 1;
  const labelLimit = width * (left === right ? .9 : .56);
  const captions=points.some(v=>v.caption);
  const scale = Math.min(64/typical, Math.max(1,width - Math.min(widest,labelLimit) - 12)/(right-left),
    Math.max(1,height - (captions?60:34))/(top-bottom));
  const size = Math.min(20, scale*typical*.29, labelLimit*20/widest);
  ctx.font = '500 ' + size + 'px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(.75, size*.095);
  ctx.lineCap = 'round';
  for (const v of points) {
    v.x = width/2 + (v.x-(left+right)/2)*scale;
    v.y = height/2 - (captions?6:0) - (v.y-(bottom+top)/2)*scale;
    v.width = Math.min(labelLimit, v.width*size/20);
  }
  for (const edge of bonds) if (!edge.hidden) drawBond(ctx, edge, size);
  for (const v of points) if (v.text) {
    ctx.fillStyle = v.color;
    ctx.fillText(v.text, v.x, v.y, labelLimit);
    if(v.caption){
      ctx.save();
      ctx.font='500 '+size*.7+'px Arial, sans-serif';
      ctx.fillText(v.caption,v.x,v.y+size,labelLimit);
      ctx.restore();
    }
  }
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',label || 'PrivChem 2D chemical structure');
  return true;
}
