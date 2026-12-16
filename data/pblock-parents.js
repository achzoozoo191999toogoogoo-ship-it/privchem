// The four {} slots are independent carbon sites, listed in SMILES order.
// Ring labels 3–7 stay free for branches. Parent names and substituted
// samples round-trip through OPSIN and RDKit. This checks connectivity,
// without predicting the stability of hypothetical main-group structures.
export const extensions=[];
export default [

 // Fused silicon and germanium systems
 ["[SiH]1=[SiH]C{}=C{}C=2C1=C{}[SiH]=[SiH]C2{}",[3,4,8,5],"disilino[3,4-d]disiline","heterocycles"],
 ["[SiH]1=[SiH]C{}=C{}C2=[SiH]C{}=[SiH]C{}=C12",[3,4,6,8],"1,2,5,7-tetrasilanaphthalene","heterocycles"],
 ["[SiH]1=[SiH]C{}=C{}C=2C1=NC{}=C{}C2",[3,4,7,6],"disilino[3,4-b]pyridine","heterocycles"],
 ["C1{}=[SiH][SiH]=C{}C=2C=NC{}=C{}C21",[1,4,7,8],"disilino[4,5-c]pyridine","heterocycles"],
 ["[SiH]1=[SiH]C{}=CC2=C1C{}=CC{}=C2{}",[3,8,6,5],"1,2-benzodisiline","heterocycles"],
 ["[SiH2]1[SiH2]C{}C2=C1C{}=C{}C=C2{}",[3,7,6,4],"1,2-benzodisilolane","heterocycles"],
 ["[SiH]1=[SiH]C{}=CC=2C8=C{}[SiH]=[SiH]C{}=C8C=C{}C12",[3,5,8,10],"1,2,6,7-tetrasilaphenanthrene","heterocycles"],
 ["[GeH2]1[GeH2]C{}C2=C1C{}=C{}C=C2{}",[3,7,6,4],"1,2-benzodigermolane","heterocycles"],
 ["[GeH2]1C{}=CC2=C1C{}=CC{}=C2{}",[2,7,5,4],"1-benzogermole","heterocycles"],
 ["[SnH2]1C{}=CC2=C1C{}=CC{}=C2{}",[2,7,5,4],"1-benzostannole","heterocycles"],
 ["O1C{}=[SiH]C2=C1C{}=C{}C=C2{}",[2,7,6,4],"1,3-benzoxasilole","heterocycles"],

 // Four-membered rings fused to benzene
 ["[In]1=C{}C2=C1C{}=C{}C=C2{}",[2,6,5,3],"1-benzindigete","heterocycles"],
 ["B1=C{}C2=C1C{}=C{}C=C2{}",[2,6,5,3],"1-benzoborete","heterocycles"],
 ["P1=C{}C2=C1C{}=C{}C=C2{}",[2,6,5,3],"1-benzophosphete","heterocycles"],
 ["[Se]1C{}C2=C1C{}=C{}C=C2{}",[2,6,5,3],"1-benzoselenete","heterocycles"],
 ["[Bi]1=C{}C2=C1C{}=C{}C=C2{}",[2,6,5,3],"1-benzobismete","heterocycles"],

 // Chalcogen, pnictogen and boron heterocycles
 ["[Se]1C{}=NC2=C1C{}=C{}C=C2{}",[2,7,6,4],"1,3-benzoselenazole","heterocycles"],
 ["[Se]1C{}=CC2=C1C{}=CC{}=C2{}",[2,7,5,4],"1-benzoselenophene","heterocycles"],
 ["[Te]1C{}=CC2=C1C{}=CC{}=C2{}",[2,7,5,4],"1-benzotellurophene","heterocycles"],
 ["[Se]1C{}=C{}C=2C1=NC{}=C{}C2",[2,3,6,5],"selenolo[2,3-b]pyridine","heterocycles"],
 ["[Te]1C{}=C{}C=2C1=C{}N=C{}C2",[2,3,7,5],"tellurolo[2,3-c]pyridine","heterocycles"],
 ["P1C2=C(C=C1{})C{}=C{}C=C2{}",[2,4,5,7],"1H-benzo[b]phosphole","heterocycles"],
 ["[AsH]1C2=C(C=C1{})C{}=C{}C=C2{}",[2,4,5,7],"1H-benzo[b]arsole","heterocycles"],
 ["[SbH]1C2=C(C=C1{})C{}=C{}C=C2{}",[2,4,5,7],"1H-benzo[b]stibole","heterocycles"],
 ["O1B=NC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxazaborole","heterocycles"],
 ["O1P=NC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxazaphosphole","heterocycles"],
 ["S1B=NC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzothiazaborole","heterocycles"],
 ["O1C{}SC2=C1C{}=C{}C=C2{}",[2,7,6,4],"1,3-benzoxathiole","heterocycles"],
 ["O1[SiH2]SC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxathiasilole","heterocycles"],
 ["O1[AsH]SC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxathiarsolane","heterocycles"],
 ["O1[SnH2]SC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxathiastannole","heterocycles"],
 ["O1[BiH]SC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxathiabismole","heterocycles"],
 ["O1[GaH]SC2=C1C{}=C{}C{}=C2{}",[7,6,5,4],"1,3,2-benzoxathiagallole","heterocycles"],

 // Mixed heterocyclic rings
 ["O1C{}C{}BCC{}C1{}",[2,3,6,7],"1,4-oxaborepane","heterocycles"],
 ["O1C{}[SiH2]C{}C{}C1{}",[2,4,5,6],"1,3-oxasilinane","heterocycles"],
 ["O1C{}[GeH2]C{}C{}C1{}",[2,4,5,6],"1,3-oxagerminane","heterocycles"],
 ["O1C{}C{}[BiH]CC{}C1{}",[2,3,6,7],"1,4-oxabismepane","heterocycles"],
 ["O1C{}C{}[InH]CC{}C1{}",[2,3,6,7],"1,4-oxaindigepane","heterocycles"],
 ["O1C{}[AsH]C{}C{}C1{}",[2,4,5,6],"1,3-oxarsinane","heterocycles"],
 ["S1C{}C{}PCC{}C1{}",[2,3,6,7],"1,4-thiaphosphepane","heterocycles"],
 ["[Se]1C{}NC{}CC{}C1{}",[2,4,6,7],"1,3-selenazepane","heterocycles"],
 ["N1C{}C{}PCC{}C1{}",[2,3,6,7],"1,4-azaphosphepane","heterocycles"],
 ["S1C{}C{}[SnH2]CC{}C1{}",[2,3,6,7],"1,4-thiastannepane","heterocycles"],
 ["N1C{}BC{}C{}C1{}",[2,4,5,6],"1,3-azaborinane","heterocycles"],
 ["O1[SnH2]SC{}C{}C{}C1{}",[4,5,6,7],"1,3,2-oxathiastannepane","heterocycles"],
 ["O1C{}C{}SCC{}NC1{}",[2,3,6,8],"1,4,7-oxathiazocane","heterocycles"],
 ["O1C{}SC{}PCC{}C1{}",[2,4,7,8],"1,3,5-oxathiaphosphocane","heterocycles"],

 // Heterocycles with a carbonyl or carboxyl group
 ["[SiH2]1C{}C(C{}C{}C1{})=O",[2,4,5,6],"silinan-3-one","heterocycles"],
 ["[SnH2]1C{}C(C{}C{}C1{})=O",[2,4,5,6],"stanninan-3-one","heterocycles"],
 ["[Se]1C{}C(C{}C{}C1{})=O",[2,4,5,6],"selenan-3-one","heterocycles"],
 ["S1C{}C(C{}CC{}C1{})=S",[2,4,6,7],"thiepan-3-thione","heterocycles"],
 ["O1C{}C(NC{}C{}C1{})=O",[2,5,6,7],"1,4-oxazepan-3-one","heterocycles"],
 ["N1C(C{}C{}NCC{}C1{})=O",[3,4,7,8],"1,5-diazocan-2-one","heterocycles"],
 ["P1C{}(C{}CC{}C1{})C(=O)O",[2,3,5,6],"phosphinane-2-carboxylic acid","heterocycles"],
 ["[GeH2]1C{}C{}(CC{}C1{})C(=O)O",[2,3,5,6],"germinane-3-carboxylic acid","heterocycles"],

 // Skeletal replacement in chains
 ["CCCC{}BC{}C[SiH2]C{}C{}CCC",[4,6,9,10],"5-bora-8-silatridecane","main group"],
 ["CCCOC{}C{}[Se]CC{}[SiH2]C{}CCC",[5,6,9,11],"4-oxa-7-selena-10-silatetradecane","main group"],
 ["C(CCC{}C{}PCC{}C{}CCC)(=O)O",[4,5,8,9],"6-phosphadodecanoic acid","main group"],
 ["C(CCC{}C{}[SiH2]C{}C{}CCC)(=O)N",[4,5,7,8],"6-silaundecanamide","main group"],
 ["C(CCC{}SC{}C[Se]C{}C{}CCC)#N",[4,6,9,10],"5-thia-8-selenatridecanenitrile","main group"],
];
