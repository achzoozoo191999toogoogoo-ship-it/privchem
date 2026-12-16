"""Build static GitHub Pages chunks with Python 3.10+ (no dependencies).

Run python tools/export.py --source <directory containing Studio-1.7.1 and Expansion-8314648>.
The original data sources and screening filters stay outside the website.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sqlite3

DATA = Path(__file__).resolve().parents[1] / 'data'
CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
OLD_FIRST, OLD_SIZE, NEW_SIZE = 2969, 2_000_000, 8_314_648


def digest(b):
    return sha256(b).hexdigest()


def package(name, raw):
    compressed = gzip.compress(raw, compresslevel=5, mtime=0)
    if gzip.decompress(compressed) != raw:
        raise ValueError(f'Compression verification failed for {name}')
    (DATA / (name + '.bin')).write_bytes(compressed)
    return len(compressed)


def original(root, manifest, save):
    db_path = root / 'Studio-1.7.1' / 'PrivChem-IUPAC.sqlite'
    db = sqlite3.connect(db_path.as_uri() + '?mode=ro&immutable=1', uri=True)
    meta = dict(db.execute('SELECT key,value FROM meta'))
    assert int(meta['verified_names']) == OLD_SIZE and meta['status'] == 'ready'
    manifest['originalSnapshot'] = meta['snapshot_date']
    manifest['originalId'] = meta['verified_catalog_id']
    cursor = db.execute('SELECT fid,formula,smiles,name,identity FROM catalog ORDER BY fid')
    signature = sha256()
    start = 0
    while batch := cursor.fetchmany(10000):
        lines = []
        for legacy, formula, smiles, name, identity in batch:
            signature.update(f"{legacy}\t{identity}\t{smiles}\n".encode())
            line = f'{legacy - 10**12}|{formula}|{smiles}|{name}\n'
            assert line.count('|') == 3 and line.count('\n') == 1
            lines.append(line)
        save(f'base{start // 10000:03}', start, ''.join(reversed(lines)).encode('ascii'), len(batch),
             batch[0][0] - 10**12, batch[-1][0] - 10**12)
        start += len(batch)
    db.close()
    assert start == OLD_SIZE and signature.hexdigest() == manifest['originalId']


def expansion(root, manifest, save):
    src = root / 'Expansion-8314648'
    ready = json.loads((src / 'ready.json').read_text())
    audit = json.loads((src / 'audit.json').read_text())
    settings = (src / 'settings.json').read_bytes()
    hashes = (src / 'hashes.txt').read_bytes()
    assert ready['catalogId'] == audit['catalogId'] == digest(hashes)
    assert audit['screened'] and digest(settings) == ready['settings']
    assert audit['count'] == ready['count'] == NEW_SIZE
    params = json.loads(settings)
    manifest.update(groups=params['groups'], parents=params['parents'], alphabet=CODE,
                    expansionSnapshot=ready['snapshotDate'], expansionId=ready['catalogId'],
                    metals=audit['metalCounts'], deuterium=audit['deuterium'], tritium=audit['tritium'])
    start = 0
    pages, indexed = [], []
    for i in range(len(hashes) // 64):
        page = (src / 'pages' / f'x{i:04}').read_bytes()
        assert digest(page).encode() == hashes[i*64:i*64+64]
        rows = page.splitlines()
        assert len(rows) == min(ready['chunkSize'], NEW_SIZE - i*ready['chunkSize'])
        for j, row in enumerate(rows):
            if row.startswith(b'!') or b'q' in row[1:5] or b'r' in row[1:5]:
                offset = i*ready['chunkSize'] + len(rows) - j - 1
                indexed.append((offset, row))
        pages.insert(0, page)
        if len(pages) == 2 or i == len(hashes) // 64 - 1:
            raw = b''.join(pages)
            n = raw.count(b'\n')
            save(f'ext{start // 40000:03}', start, raw, n)
            start += n
            pages = []
    assert start == NEW_SIZE
    assert len(indexed) == ready['metals'] + ready['deuterium'] + ready['tritium']
    raw = b''.join(str(i).encode() + b'|' + s + b'\n' for i, s in sorted(indexed, reverse=True))
    manifest['specialCount'] = len(indexed)
    package('special', raw)
    package('newest', b''.join(rawrow + b'\n' for rawrow in page.splitlines()[:128]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path)
    parser.add_argument('--first', type=int, default=OLD_FIRST + OLD_SIZE, help='First FID of the expansion')
    args = parser.parse_args()
    if args.first < OLD_FIRST + OLD_SIZE:
        parser.error('The new range would overlap existing FIDs')
    if args.source is None:
        folder = Path.home() / '.codex/artifacts'
        candidates = [p.parent for p in folder.glob('PrivChem*/Expansion-8314648')
                      if (p.parent / 'Studio-1.7.1/PrivChem-IUPAC.sqlite').is_file()]
        if len(candidates) != 1:
            parser.error('Specify the catalog directory with --source')
        args.source = candidates[0]
    root = args.source.resolve()
    DATA.mkdir(parents=True, exist_ok=True)
    manifest = dict(version=1, originalFirst=OLD_FIRST, originalCount=OLD_SIZE,
                    expansionFirst=args.first, expansionCount=NEW_SIZE, files=[])
    pending = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        def save(name, start, raw, n, *aliases):
            pending.append(pool.submit(package, name, raw))
            manifest['files'].append([name, start, n, *aliases])
            if len(pending) % 50 == 0:
                print(len(pending), 'chunks prepared', flush=True)
        expansion(root, manifest, save)
        original(root, manifest, save)
        size = sum(p.result() for p in pending)
    assert sum(f[2] for f in manifest['files']) == OLD_SIZE + NEW_SIZE
    (DATA / 'manifest.js').write_text('// Generated by tools/export.py\nexport default ' +
        json.dumps(manifest, separators=(',', ':')) + ';\n', encoding='ascii')
    print('Verified', len(pending), 'chunks,', size, 'bytes,', OLD_SIZE + NEW_SIZE, 'records.')


if __name__ == '__main__':
    main()
