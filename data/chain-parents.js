// Four independent attachment sites, at least three carbon atoms from either
// chain end. On a reversible alkane, all four lie in the same half or center.
// The optional final entry is the alcohol-derived prefix of an ester.
export default [
 ["CCCCC{}C{}C{}CC{}CCCCCCCC",[5,6,7,9],"heptadecane","alkanes"],
 ["CCCC{}C{}C{}C{}CCCCCCC",[4,5,6,7],"tetradecane","alkanes"],
 ["CCCC{}C{}CC{}C{}CCCCCCCC",[4,5,7,8],"hexadecane","alkanes"],

 ["C=CCC{}C{}C{}C{}CCC",[4,5,6,7],"dec-1-ene","alkenes"],
 ["CC=CC{}C{}CC{}C{}CCC",[4,5,7,8],"undec-2-ene","alkenes"],
 ["CCC=C{}CC{}C{}CC{}CCC",[4,6,7,9],"dodec-3-ene","alkenes"],
 ["C=CC=C{}CC{}CC{}CC{}CCC",[4,6,8,10],"trideca-1,3-diene","alkenes"],
 ["CC=CC{}C=CC{}CC{}CC{}CCC",[4,7,9,11],"tetradeca-2,5-diene","alkenes"],

 ["C#CCC{}C{}C{}C{}CCC",[4,5,6,7],"dec-1-yne","alkynes"],
 ["CC#CC{}CC{}C{}C{}CCC",[4,6,7,8],"undec-2-yne","alkynes"],
 ["CCC#CC{}C{}CC{}C{}CCC",[5,6,8,9],"dodec-3-yne","alkynes"],
 ["C#CCC{}C{}C#CCC{}CC{}CCC",[4,5,9,11],"tetradeca-1,6-diyne","alkynes"],

 ["OCCCC{}C{}C{}C{}CCC",[4,5,6,7],"decan-1-ol","alcohols"],
 ["CC(O)CC{}C{}CC{}C{}CCC",[4,5,7,8],"undecan-2-ol","alcohols"],
 ["CCC(O)C{}CC{}CC{}CC{}CCC",[4,6,8,10],"tridecan-3-ol","alcohols"],
 ["OCC=CC{}C{}CC{}CC{}CCC",[4,5,7,9],"dodec-2-en-1-ol","alcohols"],
 ["OCC(O)CC{}CC{}C{}C{}CCC",[4,6,7,8],"undecane-1,2-diol","alcohols"],

 ["CC(=O)CC{}C{}C{}C{}CCC",[4,5,6,7],"decan-2-one","ketones"],
 ["CCC(=O)C{}CC{}C{}C{}CCC",[4,6,7,8],"undecan-3-one","ketones"],
 ["CC(=O)CC{}CC{}=CCC{}C{}CCC",[4,6,9,10],"tridec-6-en-2-one","ketones"],
 ["CC(=O)CC{}C(=O)C{}CC{}C{}CCC",[4,6,8,9],"dodecane-2,5-dione","ketones"],

 ["O=CCCC{}C{}C{}C{}CCC",[4,5,6,7],"decanal","aldehydes"],
 ["O=CC=CC{}CC{}CC{}C{}CCC",[4,6,8,9],"dodec-2-enal","aldehydes"],

 ["O=C(O)CCC{}CC{}CC{}C{}CCC",[4,6,8,9],"dodecanoic acid","carboxylic acids"],
 ["O=C(O)CCC{}CC{}CC{}CC{}CCC",[4,6,8,10],"tridecanoic acid","carboxylic acids"],
 ["O=C(O)CCC{}CC{}CCC{}CC{}CCC",[4,6,9,11],"tetradecanoic acid","carboxylic acids"],
 ["O=C(O)C=CC{}C{}C{}C{}CCC",[4,5,6,7],"dec-2-enoic acid","carboxylic acids"],
 ["O=C(O)C#CC{}CC{}C{}C{}CCC",[4,6,7,8],"undec-2-ynoic acid","carboxylic acids"],

 ["COC(=O)CCC{}C{}C{}C{}CCC",[4,5,6,7],"decanoate","esters","methyl "],
 ["CCOC(=O)CCC{}CC{}C{}C{}CCC",[4,6,7,8],"undecanoate","esters","ethyl "],
 ["COC(=O)C=CC{}CC{}CC{}C{}CCC",[4,6,8,9],"dodec-2-enoate","esters","methyl "],
 ["CCCOC(=O)CCC{}CC{}CC{}CC{}CCC",[4,6,8,10],"tridecanoate","esters","propyl "],

 ["NC(=O)CCC{}CC{}CC{}C{}CCC",[4,6,8,9],"dodecanamide","amides"],
 ["NC(=O)CCC{}CC{}CC{}CC{}CCC",[4,6,8,10],"tridecanamide","amides"],
 ["NC(=O)C=CC{}C{}CC{}C{}CCC",[4,5,7,8],"undec-2-enamide","amides"],

 ["N#CCCC{}C{}CC{}CC{}CCC",[4,5,7,9],"dodecanenitrile","nitriles"],
 ["N#CCCC{}CC{}CC{}CCC{}CCC",[4,6,8,11],"tetradecanenitrile","nitriles"],

 ["OCCCC{}CCCCC{}CCCCC{}CCCCC{}CCC",[4,9,14,19],"docosan-1-ol","large molecules"],
 ["O=C(O)CCC{}CC=CCC=C{}CC=CCCC{}CCCCC{}CCC",[4,10,16,21],"tetracosa-6,9,12-trienoic acid","large molecules"],
 ["CCOC(=O)CCC{}CCCCCCC{}CCCCCC{}CCCCCC{}CCC",[4,11,17,23],"hexacosanoate","large molecules","ethyl "],
 ["CC(=O)CCC{}CCCCCCC{}CCCCCCC{}CCCCCCC{}CCCC",[5,12,19,26],"triacontan-2-one","large molecules"],
 ["NC(=O)CCCC{}CCCCCCCCC{}CCCCCCCCC{}CCCCCCCCC{}CCCC",[5,14,23,32],"hexatriacontanamide","large molecules"],
];
