// Each branch attaches through one single bond to its first atom.
// Local ring numbers 3 and 4 leave the parent's 1 and 2 available.
// Names are substituent prefixes, including delimiters for nested locants.
export default [
 // Hydrocarbons and halogenated groups
 ['C','methyl'],['CC','ethyl'],['CCC','propyl'],['CCCC','butyl'],
 ['C(C)C','(propan-2-yl)'],['CC(C)C','(2-methylpropyl)'],
 ['C(C)(C)C','(2-methylpropan-2-yl)'],['CC(C)(C)C','(2,2-dimethylpropyl)'],
 ['C=C','ethenyl'],['C#C','ethynyl'],['CC=C','(prop-2-enyl)'],['CC#C','(prop-2-ynyl)'],
 ['C3CC3','cyclopropyl'],['C3CCC3','cyclobutyl'],['C3CCCC3','cyclopentyl'],
 ['C3CCCCC3','cyclohexyl'],['C3CCCCCC3','cycloheptyl'],
 ['CC3CC3','(cyclopropylmethyl)'],['CC3CCCCC3','(cyclohexylmethyl)'],
 ['F','fluoro'],['Cl','chloro'],['Br','bromo'],['I','iodo'],
 ['CF','(fluoromethyl)'],['C(F)F','(difluoromethyl)'],['C(F)(F)F','(trifluoromethyl)'],
 ['CCl','(chloromethyl)'],['CC(F)(F)F','(2,2,2-trifluoroethyl)'],

 // Alcohols, ethers, carbonyls and esters
 ['O','hydroxy'],['OC','methoxy'],['OCC','ethoxy'],['OCCC','propoxy'],
 ['OC(C)C','(propan-2-yloxy)'],['OC3CC3','cyclopropoxy'],['OC3CCCCC3','cyclohexyloxy'],
 ['OCC=C','(prop-2-enyloxy)'],['OC(F)F','(difluoromethoxy)'],['OC(F)(F)F','(trifluoromethoxy)'],
 ['CO','(hydroxymethyl)'],['CCO','(2-hydroxyethyl)'],['CC(O)CO','(2,3-dihydroxypropyl)'],
 ['COC','(methoxymethyl)'],['COCC','(ethoxymethyl)'],['CCOC','(2-methoxyethyl)'],
 ['OCCO','(2-hydroxyethoxy)'],['OCCOC','(2-methoxyethoxy)'],
 ['OCCOCCO','[2-(2-hydroxyethoxy)ethoxy]'],['OCC(O)CO','(2,3-dihydroxypropoxy)'],
 ['C=O','formyl'],['C(=O)C','acetyl'],['C(=O)CC','propanoyl'],
 ['C(=O)C3CC3','(cyclopropanecarbonyl)'],['CC(=O)C','(2-oxopropyl)'],
 ['C(=O)O','carboxy'],['CC(=O)O','(carboxymethyl)'],['OCC(=O)O','(carboxymethoxy)'],
 ['C(=O)OC','methoxycarbonyl'],['C(=O)OCC','ethoxycarbonyl'],
 ['CC(=O)OC','(2-methoxy-2-oxoethyl)'],['OC(=O)C','acetyloxy'],
 ['OC(=O)CC','propanoyloxy'],['OC(=O)OC','(methoxycarbonyloxy)'],

 // Amines, amides, nitriles and carbamates
 ['N','amino'],['NC','(methylamino)'],['NCC','(ethylamino)'],['N(C)C','(dimethylamino)'],
 ['N(CC)CC','(diethylamino)'],['NCCO','(2-hydroxyethylamino)'],
 ['CN','(aminomethyl)'],['CCN','(2-aminoethyl)'],['CN(C)C','[(dimethylamino)methyl]'],
 ['CCN(C)C','[2-(dimethylamino)ethyl]'],['OCCN','(2-aminoethoxy)'],
 ['OCCN(C)C','[2-(dimethylamino)ethoxy]'],['C#N','cyano'],['CC#N','(cyanomethyl)'],
 ['C(=O)N','carbamoyl'],['C(=O)NC','(methylcarbamoyl)'],['C(=O)N(C)C','(dimethylcarbamoyl)'],
 ['NC(=O)C','acetamido'],['NC(=O)CC','propanamido'],['NC(=O)N','(carbamoylamino)'],
 ['NC(=O)OC','(methoxycarbonylamino)'],['OC(=O)N','carbamoyloxy'],

 // Aromatic, fused and heterocyclic branches
 ['c3ccccc3','phenyl'],['Cc3ccccc3','benzyl'],['CCc3ccccc3','(2-phenylethyl)'],
 ['Oc3ccccc3','phenoxy'],['OCc3ccccc3','(phenylmethoxy)'],['OCCOc3ccccc3','(2-phenoxyethoxy)'],
 ['Nc3ccccc3','(phenylamino)'],['C(=O)c3ccccc3','benzoyl'],['OC(=O)c3ccccc3','benzoyloxy'],
 ['c3ccc(F)cc3','(4-fluorophenyl)'],['c3ccc(OC)cc3','(4-methoxyphenyl)'],
 ['c3ccc(O)cc3','(4-hydroxyphenyl)'],['c3ccc4ccccc4c3','(naphthalen-2-yl)'],
 ['c3ccncc3','(pyridin-4-yl)'],['c3cccnc3','(pyridin-3-yl)'],['c3ccccn3','(pyridin-2-yl)'],
 ['c3ncccn3','(pyrimidin-2-yl)'],['c3ccco3','(furan-2-yl)'],['c3cccs3','(thiophen-2-yl)'],
 ['c3nccs3','(1,3-thiazol-2-yl)'],['c3ncco3','(1,3-oxazol-2-yl)'],
 ['c3nc4ccccc4s3','(1,3-benzothiazol-2-yl)'],['n3ccnc3','(imidazol-1-yl)'],
 ['N3CCCC3','(pyrrolidin-1-yl)'],['N3CCCCC3','(piperidin-1-yl)'],
 ['N3CCOCC3','(morpholin-4-yl)'],['N3CCNCC3','(piperazin-1-yl)'],
 ['N3CCN(C)CC3','(4-methylpiperazin-1-yl)'],['C3COC3','(oxetan-3-yl)'],
 ['C3CCCO3','(oxolan-2-yl)'],['C3CCOCC3','(oxan-4-yl)'],

 // Sulfur, selenium and tellurium
 ['S','sulfanyl'],['SC','methylsulfanyl'],['SCC','ethylsulfanyl'],
 ['Sc3ccccc3','phenylsulfanyl'],['S(=O)C','methylsulfinyl'],['S(=O)(=O)C','methylsulfonyl'],
 ['S(=O)(=O)CC','ethylsulfonyl'],['S(=O)(=O)c3ccccc3','phenylsulfonyl'],
 ['S(=O)(=O)N','sulfamoyl'],['S(=O)(=O)N(C)C','(dimethylsulfamoyl)'],
 ['S(=O)(=O)O','sulfo'],['NS(=O)(=O)C','(methanesulfonamido)'],
 ['OS(=O)(=O)C','(methylsulfonyloxy)'],['[Se]C','methylselanyl'],['[Se]c3ccccc3','phenylselanyl'],
 ['[Te]C','methyltellanyl'],['[Te]c3ccccc3','phenyltellanyl'],

 // Phosphorus, boron and other main-group elements
 ['P(=O)(O)O','(dihydroxyphosphoryl)'],['OP(=O)(O)O','phosphonooxy'],
 ['CP(=O)(O)O','(phosphonomethyl)'],['COP(=O)(O)O','(phosphonooxymethyl)'],
 ['P(=O)(C)C','(dimethylphosphoryl)'],['P(=O)(OC)OC','(dimethoxyphosphoryl)'],
 ['OP(=O)(OC)OC','(dimethoxyphosphoryloxy)'],['P(C)C','(dimethylphosphanyl)'],
 ['B(O)O','(dihydroxyboranyl)'],['B(OC)OC','(dimethoxyboranyl)'],
 ['B3OC(C)(C)C(C)(C)O3','(4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl)'],
 ['[Si](C)(C)C','trimethylsilyl'],['[Si](CC)(CC)CC','triethylsilyl'],
 ['O[Si](C)(C)C','(trimethylsilyloxy)'],['C[Si](C)(C)C','(trimethylsilylmethyl)'],
 ['[Si](OC)(OC)OC','trimethoxysilyl'],['[Ge](C)(C)C','trimethylgermyl'],
 ['[Sn](C)(C)C','trimethylstannyl'],['[As](C)C','(dimethylarsanyl)'],
 ['[Sb](C)C','(dimethylstibanyl)'],['[Bi](C)C','(dimethylbismuthanyl)']
];
