// PubChem IUPACName, not the record title. The first column is the source CID.
// https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/222,223,962,123332,25517/property/IUPACName,SMILES/CSV
// Match complete chemical components. Substring replacement would turn e.g.
// "diammonium" into "diazanium", which OPSIN parses as a bonded N–N ion.
const entries=[
 [222,'azane','ammonia'],
 [223,'azanium','ammonium'],
 [962,'oxidane','water'],
 [123332,'oxidanium','hydronium','oxonium'],
 [933,'hydroxyazanium','hydroxylammonium','hydroxyammonium'],
 [87681,'aminoazanium','hydrazinium'],
 [644041,'methylazanium','methylammonium','methanaminium','monomethylammonium'],
 [3614769,'dimethylazanium','dimethylammonium','N-methylmethanaminium'],
 [3782034,'trimethylazanium','trimethylammonium','N,N-dimethylmethanaminium'],
 [6380,'tetramethylazanium','tetramethylammonium'],
 [3427831,'ethylazanium','ethylammonium','ethanaminium'],
 [3793118,'diethylazanium','diethylammonium','N-ethylethanaminium'],
 [1385867,'triethylazanium','triethylammonium','N,N-diethylethanaminium'],
 [5413,'tetraethylazanium','tetraethylammonium'],
 [3483736,'propylazanium','propylammonium','propan-1-aminium'],
 [14004325,'dimethyloxidanium','dimethyloxonium'],
 [93245,'trimethyloxidanium','trimethyloxonium'],
 [24404,'phosphane','phosphine'],
 [5460504,'phosphanium','phosphonium'],
 [164912,'tetraphenylphosphanium','tetraphenylphosphonium'],
 [164911,'tetraphenylphosphanium chloride','tetraphenylphosphonium chloride'],
 [23969,'arsane','arsine'],
 [9359,'stibane','stibine'],
 [9242,'bismuthane','bismuthine','trihydridobismuth(3+)'],
 [123161,'stannane','tetrahydridotin(4+)'],
 [123278,'plumbane','tetrahydridolead(4+)'],
 [402,'sulfane','hydrogen sulfide'],
 [3015009,'sulfanium','sulfonium'],
 [5047209,'sulfanide','hydrosulfide','hydrogensulfide(1−)','hydrogensulfide(1-)'],
 [533,'selane','hydrogen selenide'],
 [21765,'tellane','hydrogen telluride'],
 [14917,'fluorane','hydrogen fluoride'],
 [313,'chlorane','hydrogen chloride'],
 [260,'bromane','hydrogen bromide'],
 [24841,'iodane','hydrogen iodide'],
 [23996,'astatane','hydrogen astatide'],
 [768,'formonitrile','hydrogen cyanide','methanenitrile'],
 [28123,'boranuide','tetrahydroborate','borohydride'],
 [4148881,'lithium boranuide','lithium tetrahydroborate','lithium borohydride'],
 [4311764,'sodium boranuide','sodium tetrahydroborate','sodium borohydride'],
 [4192641,'potassium boranuide','potassium tetrahydroborate','potassium borohydride'],
 [783,'molecular hydrogen','dihydrogen'],
 [947,'molecular nitrogen','dinitrogen'],
 [977,'molecular oxygen','dioxygen'],
 [24524,'molecular fluorine','difluorine'],
 [24526,'molecular chlorine','dichlorine'],
 [24408,'molecular bromine','dibromine'],
 [807,'molecular iodine','diiodine'],
 [24655,'azanium hydrogen sulfate','ammonium hydrogensulfate','ammonium hydrogen sulfate','ammonium bisulfate'],
 [10441651,'azanium hydrogen sulfite','ammonium hydrogensulfite','ammonium hydrogen sulfite','ammonium bisulfite'],
 [14013,'azanium hydrogen carbonate','ammonium hydrogencarbonate','ammonium hydrogen carbonate','ammonium bicarbonate'],
 [24402,'azanium dihydrogen phosphate','ammonium dihydrogenphosphate','ammonium dihydrogen phosphate'],
 [25515,'azanium sulfanide','ammonium sulfanide','ammonium hydrosulfide'],
 [2724268,'azanium 2,2,2-trifluoroacetate','ammonium 2,2,2-trifluoroacetate','ammonium trifluoroacetate']
];
// Restrict salts to verified one-to-one pairs. A hydrate, a neutral acid/base
// mixture and a salt don't necessarily have the same explicit charges.
for(const [cid,anion] of [
 [25516,'fluoride'],[25517,'chloride'],[25514,'bromide'],[25487,'iodide'],
 [14923,'hydroxide'],[22985,'nitrate'],[26004,'nitrite'],[159440,'cyanide'],
 [2723923,'formate'],[517165,'acetate'],[15830,'benzoate'],[517232,'carbamate'],
 [24639,'perchlorate'],[23293222,'perbromate'],[12043351,'chlorite'],
 [11679808,'chlorate'],[61691,'bromate'],[166805,'iodate'],[15666,'thiocyanate'],
 [9793912,'hexafluorophosphate'],[9964072,'tetrafluoroborate']
])entries.push([cid,'azanium '+anion,'ammonium '+anion]);

const index=new Map();
let width=0;
for(const [, ...forms] of entries){
 for(const name of forms){
  index.set(name.toLowerCase(),forms);
  width=Math.max(width,name.length);
 }
}

function lookup(part){
 const word=part.trim();
 if(!word)return;
 let forms=word.length<=width&&index.get(word.toLowerCase());
 let isotope='';
 // Preserve an explicit isotope on the single parent atom. Leave composite
 // descriptors, labelled hydrogen counts and isotope locants to modernName.
 if(!forms&&word[0]==='('){
  const match=word.match(/^\([0-9⁰¹²³⁴⁵⁶⁷⁸⁹]+([NO])\)([a-z]+)$/i);
  if(!match)return;
  forms=index.get(match[2].toLowerCase());
  if(!forms||!(match[1].toUpperCase()==='N'?['azane','azanium']:['oxidane','oxidanium']).includes(forms[0]))return;
  isotope=word.slice(0,-match[2].length);
 }
 if(forms)return forms.map(form=>part.replace(word,isotope+form));
}

export function pubchemTerms(name){
 if(typeof name!=='string'||!name)return name;
 if(!name.includes(';'))return lookup(name)?.[0]??name;
 return name.split(';').map(part=>lookup(part)?.[0]??part).join(';');
}

// Return whole-name variants for searching older records and parsing old
// spellings. Pair the alternatives by index to avoid a Cartesian product
// when a drawing contains many repeated components.
export function termAliases(name){
 if(typeof name!=='string'||!name)return [];
 const parts=name.split(';').map(part=>lookup(part)??[part]);
 const variants=new Set();
 const count=parts.reduce((n,forms)=>Math.max(n,forms.length),1);
 for(let i=0;i<count;i++)variants.add(parts.map(forms=>forms[i]??forms[0]).join(';'));
 variants.delete(name);
 return [...variants];
}
