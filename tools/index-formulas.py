"""Build the static exact-formula index from tools/export.py's catalog.

Run python tools/index-formulas.py with Python 3.10+. No database or network
required. The original catalog files are opened read-only.
"""
import gzip
import json
from pathlib import Path
import struct
from time import perf_counter
from zlib import crc32

DATA = Path(__file__).resolve().parents[1] / 'data'
OUT = DATA / 'by-formula'


def load(manifest):
    # Source rows are stored in descending FID order within each file.
    groups = {}
    for name, offset, count, *_ in manifest['files']:
        compact = name.startswith('ext')
        source = 'expansion' if compact else 'original'
        first = manifest[source + 'First'] + offset
        rows = gzip.decompress((DATA / (name + '.bin')).read_bytes()).splitlines()
        if len(rows) != count or not name.startswith(('ext', 'base')):
            raise ValueError(f'Unexpected catalog file: {name}')
        for j, row in enumerate(rows):
            if compact and row[0] != 33:  # not a !-prefixed metal salt
                formula, code = row[5:], row[:5]
            else:
                if compact:
                    formula, smiles, _ = row[1:].split(b'|')
                else:
                    _, formula, smiles, _ = row.split(b'|')
                code = b'!' + smiles + b'\0'
            pair = groups.get(formula)
            if pair is None:
                groups[formula] = pair = (bytearray(), bytearray())
            # Separate the high-entropy IDs from the repetitive SMILES so
            # DEFLATE can reuse substrings across many candidate structures.
            pair[0].extend((first + count - j - 1).to_bytes(3, 'little'))
            pair[1].extend(code)
    return groups


def main():
    start = perf_counter()
    manifest = json.loads((DATA / 'manifest.js').read_text(encoding='ascii')
                          .split('export default ', 1)[1].strip().removesuffix(';'))
    groups = load(manifest)
    total = sum(len(ids) // 3 for ids, _ in groups.values())
    if total != manifest['originalCount'] + manifest['expansionCount']:
        raise ValueError('Missing catalog rows')
    # Formula strings are ASCII Hill notation with D and T counted as H.
    # Isotope labels and salt fragments are retained in the SMILES.
    buckets = [bytearray(b'PCF1') for _ in range(256)]
    for formula, (ids, codes) in sorted(groups.items()):
        bucket = buckets[crc32(formula) & 255]
        bucket.extend(struct.pack('<BHI', len(formula), len(ids) // 3, len(codes)))
        bucket.extend(formula)
        bucket.extend(ids)
        bucket.extend(codes)
    print(f'{total:,} records, {len(groups):,} formulas, '
          f'max {max(len(ids)//3 for ids, _ in groups.values()):,} candidates, '
          f'grouped in {perf_counter()-start:.1f}s', flush=True)
    OUT.mkdir(exist_ok=True)
    sizes = []
    for i, data in enumerate(buckets):
        blob = gzip.compress(data, compresslevel=6, mtime=0)
        if gzip.decompress(blob) != data:
            raise ValueError(f'Invalid compression in bucket {i}')
        (OUT / f'{i:02x}.bin').write_bytes(blob)
        sizes.append(len(blob))
    print(f'{sum(sizes):,} bytes across {len(sizes)} shards, largest '
          f'{max(sizes):,} bytes, built in {perf_counter()-start:.1f}s')


if __name__ == '__main__':
    main()
