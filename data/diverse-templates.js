import organic from './diverse-parents.js';
import pblock from './pblock-parents.js';

// Four substitution sites on each connected core. A salt retains the
// original acid's locants. Only the one acidic H is replaced by a cation.
const acids=[...organic,...pblock].filter(([s,,name])=>name.endsWith('ic acid')&&
 !name.endsWith('dioic acid')&&(s.startsWith('O=C(O)')||s.endsWith('C(=O)O')));
const metals=[['Li','lithium'],['Na','sodium'],['K','potassium'],
 ['Rb','rubidium'],['Cs','caesium'],['Ag','silver']];
const salts=[0,4,6,7,8,10,12,13,14,15,17,18,19,20].map((acid,i)=>{
 const [s,locants,name]=acids[acid];
 const [ion,label]=metals[i%metals.length];
 const anion=s.replace(/^O=C\(O\)/,'O=C([O-])').replace(/C\(=O\)O$/,'C(=O)[O-]');
 if(anion===s)throw Error('Missing acid group on '+name);
 return ['['+ion+'+].'+anion,locants,name.replace(/ic acid$/,'ate'),'metals',label+' ',ion];
});
export default [...organic,...pblock,...salts];
