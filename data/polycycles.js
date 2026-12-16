// The last field lists the methyl groups already present in each SMILES.
// Merge any additional methyl branches into those locants when naming.
// {} marks the four independent slots in the order of the second field.
export default [
 ["C1(O)C(C)(C)C(O)C{}C2(C)C{}CC6(C)C7(C)CCC8(C)C{}C(C)CCC8(C)C7C{}CC6=C21",[4,5,9,13],"1,2,3,4,4a,5,6,6a,6b,7,8,8a,9,10,11,12,12a,12b,13,14-icosahydropicene-1,3-diol",[2,2,"4a","6a","6b","8a",10,"12a"]],
 ["C1{}CC(=O)C(C)(C)C2(C)C6C{}C{}C(C)CC6(C)C{}CC12(C)",[1,5,6,9],"1,2,3,4,4a,4b,5,6,7,8,8a,9,10,10a-tetradecahydrophenanthren-3-one",[4,4,"4a",7,"8a","10a"]],
 ["C1(O)C{}C(C)CC2(C)C6C{}CC7(C)C(O)C{}C(C)(C)CC7(C)C6C{}CC12(C)",[2,5,8,11],"1,2,3,4,4a,4b,5,6,6a,7,8,9,10,10a,10b,11,12,12a-octadecahydrochrysene-1,7-diol",[3,"4a","6a",9,9,"10a","12a"]],
];
