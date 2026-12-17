"""Exhaustively check edition 3 graph uniqueness using marked bridge cuts.

Run python tools/verify-novel.py with RDKit and Node installed. Canonical
SMILES compare element, isotope, charge and bond labels including aromaticity.
This is not tautomer standardization, a stability test or a PubChem search.

Every ordinary structure joins two marked graphs through a single bridge.
If two structures are isomorphic, their joining bridges either coincide
(including swapped halves), or cutting both leaves two ends and a middle.
In the latter case, each end must itself be an allowed marked graph, and
the same middle occurs in both extended halves with its ports reversed.
This reduces an all-pairs test to a dictionary lookup per internal bridge.
"""
from collections import defaultdict
from itertools import combinations
import json
from pathlib import Path
import subprocess

from rdkit import Chem, rdBase
from rdkit.Chem.rdMolDescriptors import CalcMolFormula


def node(script, payload=None):
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", script],
        cwd=Path(__file__).resolve().parents[1],
        input=json.dumps(payload).encode()))


def load():
    return node("""
        import {parents,small,groups,exceptions} from './novel.js';
        import {novelCount} from './fid-ranges.js';
        console.log(JSON.stringify([
          parents.map(p=>[p.template,p.smallFirst]),small.map(s=>s.smiles),
          groups.map(g=>g.smiles),[...exceptions.values()].map(e=>[e.fid,e.smiles,e.formula]),
          novelCount]));
    """)


def mol(smiles):
    m = Chem.MolFromSmiles(smiles)
    if not m or "." in smiles or m.GetNumAtoms() == 0:
        raise ValueError(smiles)
    return m


def cuts(m):
    for b in m.GetBonds():
        if b.GetBondType() != Chem.BondType.SINGLE or b.IsInRing():
            continue
        parts = Chem.FragmentOnBonds(m, [b.GetIdx()], dummyLabels=[(0, 0)])
        yield Chem.GetMolFrags(parts, asMols=True, sanitizeFrags=False)


def halves(parents, small, groups):
    for p, (template, small_first) in enumerate(parents):
        a, b, c = template.split("{}")
        for s, smile in enumerate(small):
            x, y = (smile, "*") if small_first else ("*", smile)
            yield (p, s), f"{a}({x}){b}({y}){c}"
    for g, smile in enumerate(groups):
        yield (g,), "*"+smile


def collisions(dictionary, exception_rows):
    # A (p, s) is a core with a simple branch. A (g,) is a modular group.
    # Same-side duplicates would repeat every pairing on the opposite side.
    index = defaultdict(list)
    for ident, smiles in dictionary.items():
        key = Chem.MolToSmiles(mol(smiles))
        if any(len(prev) == len(ident) for prev in index[key]):
            raise ValueError(f"Duplicate marked half at {ident} and {index[key]}: {key}")
        index[key].append(ident)

    # If the joining edges coincide, only a swap can cause a collision.
    overlaps = [v for v in index.values() if len(v) == 2]
    for ((a, b), (c, d)) in combinations(overlaps, 2):
        yield a + d, c + b

    # For different joining edges, split every half into an allowed end
    # and a middle. Mark the old port [1*] and the newly cut port [*].
    links = defaultdict(list)
    for extended, smiles in dictionary.items():
        m = mol(smiles)
        port, = [a for a in m.GetAtoms() if a.GetAtomicNum() == 0]
        port.SetIsotope(1)
        for left, right in cuts(m):
            if left.GetNumAtoms() == 2 or right.GetNumAtoms() == 2:
                # Neither library contains one-atom ends. A 2-atom middle
                # is just the old port plus a dummy from cutting its bond.
                continue
            if any(a.GetAtomicNum() == 0 and a.GetIsotope() for a in left.GetAtoms()):
                middle, end = left, right
            else:
                middle, end = right, left
            ends = index.get(Chem.MolToSmiles(end))
            if not ends:
                continue
            forward = Chem.MolToSmiles(middle)
            for a in middle.GetAtoms():
                if a.GetAtomicNum() == 0:
                    a.SetIsotope(1 - a.GetIsotope())
            reverse = Chem.MolToSmiles(middle)
            for outer in ends:
                for other, opposite in links.get(reverse, []):
                    if len(extended) == len(opposite) or len(other) == len(outer):
                        continue
                    first = extended + opposite if len(extended) == 2 else opposite + extended
                    second = other + outer if len(other) == 2 else outer + other
                    if first != second:
                        yield first, second
                links[forward].append((extended, outer))
    print("Marked graphs", len(index), "shared ends", len(overlaps),
          "eligible re-cuts", sum(map(len, links.values())))

    # An exceptional graph need not follow the joining rule. Try every
    # possible joining bridge directly, plus equality with other exceptions.
    special = {}
    for fid, smiles, formula in exception_rows:
        m = mol(smiles)
        if CalcMolFormula(m) != formula:
            raise ValueError(f"Incorrect formula at FID {fid}")
        key = Chem.MolToSmiles(m)
        if key in special:
            raise ValueError(f"Identical exceptions at FIDs {fid} and {special[key]}")
        special[key] = fid
        for left, right in cuts(m):
            for a in index.get(Chem.MolToSmiles(left), []):
                for b in index.get(Chem.MolToSmiles(right), []):
                    if len(a) != len(b):
                        yield (fid,), a+b if len(a) == 2 else b+a


def main():
    parents, small, groups, special, count = load()
    if len(parents)*len(small)*len(groups) != count or len(special) != 100:
        raise ValueError("Unexpected dictionary size")
    print("RDKit", rdBase.rdkitVersion, "ordinary slots", count, "exceptions", len(special), flush=True)
    dictionary = dict(halves(parents, small, groups))
    candidates = list(collisions(dictionary, special))
    conflicts = node("""
        import {novelFid,novelRecord,exceptions} from './novel.js';
        import {readFileSync} from 'node:fs';
        const pairs=JSON.parse(readFileSync(0,'utf8'));
        function resolve(id){
          const fid=id.length===1?id[0]:novelFid(...id);
          if(id.length!==1&&exceptions.has(fid))return null;
          return {id,fid,smiles:novelRecord(fid).smiles};
        }
        console.log(JSON.stringify(pairs.map(pair=>pair.map(resolve)).filter(pair=>pair.every(Boolean))));
    """, candidates)
    for a, b in conflicts:
        if Chem.MolToSmiles(mol(a["smiles"])) != Chem.MolToSmiles(mol(b["smiles"])):
            raise ValueError(f"Bridge reconstruction mismatch {a} {b}")
    if conflicts:
        print(json.dumps(conflicts[:10], indent=2))
        print("Groups", sorted({r["id"][2] for pair in conflicts for r in pair if len(r["id"]) == 3}))
        raise SystemExit(f"{len(conflicts)} repeated structure pairs")
    print(f"No repeated graphs across {count:,} edition 3 assignments.")


if __name__ == "__main__":
    main()
