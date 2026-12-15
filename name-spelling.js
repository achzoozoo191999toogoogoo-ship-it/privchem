// Apply the site's spelling to calculated names only. Keep submitted titles.
export function iupacSpelling(value){
  if(typeof value!=='string')return value;
  return value.replace(/aluminum|cesium/gi,word=>word.toLowerCase()==='cesium'?'caesium':'aluminium');
}
export function normalizeNames(record){
  let changed=false;
  for(const key of ['systematicName','componentName']){
    const before=record[key],after=iupacSpelling(before);
    if(before===after)continue;
    if(record.name===before)record.name=after;
    record[key]=after;
    changed=true;
  }
  return changed;
}
