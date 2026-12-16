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

export function photonAt(value,unit){
  const nm=value*units[unit];
  const band=nm>1e8?0:nm>=1e6?1:nm>700?2:nm>=400?3:nm>=10?4:nm>=0.01?5:6;
  const color=band===3&&colors.find(([,sample])=>sample===nm);
  const label=color?color[0]+' light':bands[band][0];
  return {kind:'photon',symbol:'γ',name:label+' ('+value+' '+unit+')',
    category:photonCategory,chargeThirds:0,wavelength:{value,unit}};
}
