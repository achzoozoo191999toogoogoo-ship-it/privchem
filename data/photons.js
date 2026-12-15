// Vacuum wavelength in nanometers per displayed unit. The band boundaries
// follow https://imagine.gsfc.nasa.gov/science/toolbox/spectrum_chart.html
// and are approximate. Presets are examples, not distinct particle species.
export const units={fm:1e-6,pm:1e-3,'Å':0.1,nm:1,'µm':1e3,mm:1e6,cm:1e7,m:1e9,km:1e12};
export const photonCategory='Photon wavelengths';
const bands=[
  ['radio wave',3,'m',['radio','radio waves','radio photon','rf']],
  ['microwave',3,'cm',['microwaves','microwave radiation']],
  ['infrared',10,'µm',['ir','infrared light','thermal infrared']],
  ['visible light',550,'nm',['visible','optical','light','visible spectrum']],
  ['ultraviolet',300,'nm',['uv','ultraviolet light','uv light']],
  ['x-ray',100,'pm',['x-rays','x radiation','roentgen']],
  ['gamma ray',1,'pm',['gamma rays','gamma radiation','gamma photon','γ rays']]
];
const colors=[['red',650],['orange',610],['yellow',580],['green',530],['blue',470],['indigo',440],['violet',410]];
export const photons=[...bands,...colors.map(([name,value])=>[name+' light',value,'nm',[name,name+' photon','visible light']])]
  .map(([name,value,unit,aliases])=>({
    id:'photon-'+name.replaceAll(' ','-'),name:name+' photon',symbol:'γ',category:photonCategory,
    chargeThirds:0,wavelength:{value,unit},aliases:[name,...aliases,'photon '+name,'spectrum','electromagnetic spectrum',value+' '+unit]
  }));

export function photonAt(value,unit){
  const nm=value*units[unit];
  const band=nm>1e8?0:nm>=1e6?1:nm>700?2:nm>=400?3:nm>=10?4:nm>=0.01?5:6;
  const color=band===3&&colors.find(([,sample])=>sample===nm);
  const label=color?color[0]+' light':bands[band][0];
  return {kind:'photon',symbol:'γ',name:label+' photon ('+value+' '+unit+')',
    category:photonCategory,chargeThirds:0,wavelength:{value,unit}};
}
