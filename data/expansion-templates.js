// Stable structure vocabulary for the 146M edition. Changing the order
// changes published IDs. New editions must allocate their own ranges.
import rings from './ring-parents.js?v=edition3';
import chains from './chain-parents.js?v=exp1';
import polycycles from './polycycles.js?v=exp1';
export const branches=[
 ['C','methyl'],['CC','ethyl'],['CCC','propyl'],['C(C)C','(propan-2-yl)'],
 ['F','fluoro'],['Cl','chloro'],['Br','bromo'],['I','iodo'],
 ['O','hydroxy'],['OC','methoxy'],['OCC','ethoxy'],['OCCC','propoxy'],
 ['N','amino'],['NC','(methylamino)'],['NCC','(ethylamino)'],['N(C)C','(dimethylamino)'],
 ['CO','(hydroxymethyl)'],['CCO','(2-hydroxyethyl)'],['CN','(aminomethyl)'],['CCN','(2-aminoethyl)'],
 ['OC(C)C','(propan-2-yloxy)'],['COC','(methoxymethyl)'],['COCC','(ethoxymethyl)'],
 ['SC','methylsulfanyl'],['SCC','ethylsulfanyl'],['S(=O)(=O)C','methylsulfonyl'],
 ['C(F)(F)F','(trifluoromethyl)'],['C(F)F','(difluoromethyl)'],['CF','(fluoromethyl)'],
 ['CCl','(chloromethyl)'],['OC(F)(F)F','(trifluoromethoxy)'],['OC(F)F','(difluoromethoxy)'],
 ['C3CC3','cyclopropyl'],['C3CCC3','cyclobutyl'],['C3CCCC3','cyclopentyl'],['C3CCCCC3','cyclohexyl'],
 ['c3ccccc3','phenyl'],['Cc3ccccc3','benzyl'],['Oc3ccccc3','phenoxy'],['c3ccncc3','(pyridin-4-yl)'],
 ['c3cccnc3','(pyridin-3-yl)'],['c3ccccn3','(pyridin-2-yl)'],['c3ccco3','(furan-2-yl)'],
 ['c3cccs3','(thiophen-2-yl)'],['N3CCCC3','(pyrrolidin-1-yl)'],['N3CCCCC3','(piperidin-1-yl)'],
 ['N3CCOCC3','(morpholin-4-yl)'],['C=C','ethenyl'],['C#C','ethynyl'],
 ['NC(=O)C','acetamido'],['OC(=O)C','acetyloxy'],['C(=O)C','acetyl']
];
const salts=[
 ['Na','sodium',0],['K','potassium',1],['Li','lithium',2],
 ['Rb','rubidium',3],['Cs','caesium',4],['Ag','silver',0],
 ['Na','sodium',3],['K','potassium',4]
].map(([ion,label,i])=>{
 const [s,locants,name]=chains.filter(row=>row[3]==='carboxylic acids')[i];
 return ['['+ion+'+].'+s.replace('O=C(O)','O=C([O-])'),locants,name.replace(/oic acid$/,'oate'),'metals',label+' ',ion];
});
// Keep 146 equal strata. The largest five include three polycycles,
// a polyhydroxy ester and a long amide. Repeated groups are explicit
// atoms on the parent and participate in locant sorting.
const large=polycycles.map(([s,sites,name,positions])=>
 [s,sites,name,'large molecules','','',{group:0,positions}]);
const ester=chains.find(row=>row[3]==='large molecules'&&row[4]);
const hydroxyls=[2,3,6,9,15,19];
let carbon=-2;
large.push([ester[0].replace(/C/g,()=>hydroxyls.includes(++carbon)?'C(O)':'C'),
 ...ester.slice(1),'',{group:8,positions:hydroxyls}],chains.at(-1));
export const templates=[...rings,...chains.filter(row=>row[3]!=='large molecules'),...large,...salts];
export const particleIds=['neutron','antineutron','photon','electron-neutrino','muon-neutrino','tauon-neutrino','gluon','z-boson','higgs-boson','graviton','photino','zino','positronium','muonium','pionium','protonium'];
