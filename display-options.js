// 2D display preferences never change stored structures or their identifiers.
const key='privchem.hideCarbon';
let hidden=false;
try{hidden=globalThis.localStorage?.getItem(key)==='true';}catch{/* Storage might be blocked. */}
export function hideCarbon(){return hidden;}
export function setHideCarbon(value){
  hidden=!!value;
  try{globalThis.localStorage?.setItem(key,String(hidden));}catch{/* Keep the in-memory preference. */}
}
