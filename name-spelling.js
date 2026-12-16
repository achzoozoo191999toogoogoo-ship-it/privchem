// Apply the site's spelling to calculated names only. Keep submitted titles.
export function iupacSpelling(value){
  if(typeof value!=='string')return value;
  return value.replace(/aluminum|cesium/gi,word=>word.toLowerCase()==='cesium'?'caesium':'aluminium');
}
export function normalizeNames(record){
  let changed=false;
  // Earlier drafts stored an element inventory in the calculated-name slot.
  // Clear only that fallback so opening the record reruns graph naming.
  const old=record.componentName;
  if(old&&(/composition only/i.test(record.componentNameSource)||old.includes(' · ')||/\b\d+ × [a-z]/i.test(old))){
    if(record.name===old&&record.formula)record.name=record.formula;
    delete record.componentName;
    delete record.componentNameSource;
    changed=true;
  }
  if(record.diagram?.particles?.length&&record.componentName){
    const after=record.componentName.split(';').map(term=>term
      .replace(/^(infrared|ultraviolet) rays(?= \(|$)/,'$1 light')
      .replace(/^n-ray$/,'n-rays').replace(/^caloric ray$/,'caloric rays')).join(';');
    if(record.componentName!==after){
      if(record.name===record.componentName)record.name=after;
      record.componentName=after;
      changed=true;
    }
  }
  for(const key of ['systematicName','componentName']){
    const before=record[key],after=iupacSpelling(before);
    if(before===after)continue;
    if(record.name===before)record.name=after;
    record[key]=after;
    changed=true;
  }
  return changed;
}
