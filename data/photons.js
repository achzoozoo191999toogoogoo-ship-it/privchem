// Vacuum wavelength in nanometers per displayed unit. The band boundaries
// follow https://imagine.gsfc.nasa.gov/science/toolbox/spectrum_chart.html
// and are approximate. Presets are examples, not distinct particle species.
export const units={fm:1e-6,pm:1e-3,'Å':0.1,nm:1,'µm':1e3,mm:1e6,cm:1e7,m:1e9,km:1e12};
export const photonCategory='Electromagnetic spectrum';
// The optional last field keeps the original particle ID across display renames.
const bands=[
  ['radio waves',3,'m',['radio','radio wave','radio wave photon','radio photon','rf']],
  ['microwaves',3,'cm',['microwave','microwave photon','microwave radiation']],
  ['infrared light',10,'µm',['ir','infrared','infrared photon','infrared rays','infra-red rays','thermal infrared','ir rays','ir light'],'photon-infrared-rays'],
  ['visible light',550,'nm',['visible','optical','light','visible spectrum','visible rays']],
  ['ultraviolet light',300,'nm',['uv','uv rays','ultraviolet','ultraviolet photon','ultraviolet rays','ultra-violet rays','uv light'],'photon-ultraviolet-rays'],
  ['x-rays',100,'pm',['x-ray','x-ray photon','x radiation','x-radiation','roentgen','roentgen rays','röntgen rays']],
  ['gamma rays',1,'pm',['gamma ray','gamma ray photon','gamma radiation','gamma photon','γ rays','γ-rays','γ-rays (gamma rays)','gamma-rays']]
];
const colors=[['red',650],['orange',610],['yellow',580],['green',530],['blue',470],['indigo',440],['violet',410]];
export const photons=[...bands,...colors.map(([name,value])=>[name+' light',value,'nm',[name,name+' photon',name+' rays','visible light']])]
  .map(([name,value,unit,aliases,id])=>({
    id:id??'photon-'+name.replaceAll(' ','-'),name,symbol:'γ',category:photonCategory,
    chargeThirds:0,wavelength:{value,unit},aliases:[...aliases,name+' photon','photon '+name,'spectrum','electromagnetic spectrum',value+' '+unit]
  }));

// Unit scales are powers of ten. Shift the decimal exponent rather than
// rounding a value such as 0.53 µm when comparing it with 530 nm.
export function wavelengthKey(wavelength){
  const {value,unit}=wavelength||{};
  if(!Number.isFinite(value)||value<=0||!Object.hasOwn(units,unit))return null;
  const [mantissa,power]=value.toExponential().split('e');
  return mantissa+'e'+(+power+Math.log10(units[unit]));
}
const presets=new Map(photons.map(p=>[wavelengthKey(p.wavelength),p.name]));
// Fixed theoretical rays are identified by their kind, including older
// drawings where planck-ray was stored with a wavelength of one unit.
const planckUnits=new Map([['ethereal-ray',1],['planck-ray',2]]);
export function fixedWavelength(kind){
  if(kind==='null-ray')return {value:0,unit:'m'};
  // JSON converts numeric Infinity to null. Preserve infinity symbolically
  // and never round or reclassify this fictional ray as a radio wave.
  if(kind==='infinite-ray')return {value:'∞',unit:'m'};
  const value=planckUnits.get(kind);
  if(value)return {value,unit:'ℓₚ'};
}
export function defaultWavelength(wavelength){
  if(wavelength?.unit==='m'&&(wavelength.value==='∞'||wavelength.value===0))return true;
  if(wavelength?.unit==='ℓₚ')return wavelength.value===1||wavelength.value===2;
  return presets.has(wavelengthKey(wavelength));
}

// Display only. Keep the input quantity for band selection, preset matching,
// duplicate checks and saved drawings. Å remains available for input.
const scales=['km','m','cm','mm','µm','nm','pm','fm'].map(unit=>[unit,Math.log10(units[unit])]);
const decimal=new Intl.NumberFormat('en',{maximumFractionDigits:2,useGrouping:false});
export function formatWavelength(wavelength){
  if(wavelength?.unit==='m'&&(wavelength.value==='∞'||wavelength.value===0))return wavelength.value+' m';
  const key=wavelengthKey(wavelength);
  if(!key)return wavelength?.unit==='ℓₚ'?wavelength.value+' ℓₚ':'';
  // Shift the exponent before rounding so small inputs never underflow.
  const [digits,power]=key.split('e');
  let i=scales.findIndex(([,exponent])=>+power>=exponent);
  if(i<0)i=scales.length-1;
  const shift=+power-scales[i][1];
  if(shift < -2 || shift >= 6){
    const rounded=decimal.format(digits);
    return (rounded==='10'?'1e'+(shift+1):rounded+'e'+shift)+' '+scales[i][0];
  }
  const shown=decimal.format(digits+'e'+shift);
  if(i>0&&+shown>=10**(scales[i-1][1]-scales[i][1]))return '1 '+scales[i-1][0];
  return shown+' '+scales[i][0];
}

export function photonAt(value,unit){
  const wavelength={value,unit};
  const nm=value*units[unit];
  const band=nm>1e8?0:nm>=1e6?1:nm>700?2:nm>=400?3:nm>=10?4:nm>=0.01?5:6;
  const name=presets.get(wavelengthKey(wavelength))??bands[band][0]+' ('+formatWavelength(wavelength)+')';
  return {kind:'photon',symbol:'γ',name,category:photonCategory,chargeThirds:0,wavelength};
}
