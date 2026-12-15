# PrivChem

[Open the compound explorer](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/)

PrivChem is a static GitHub Pages site for exploring 10,314,648 fictional chemical structures. Search by FID, name fragment, molecular formula, or SMILES. The special collections include 8,315 salts across 33 metals, 8,315 deuterium labels and 2,494 tritium labels.

## Hosting and ownership

The site is deployed from the root of the main branch. No API key, environment variables, database server, or build service is needed. Source, compact data files, font, and molecule viewer are in this repository. The GitHub repository owner controls updates and Pages settings.

To preview a clone, run `python -m http.server 8080 --bind 127.0.0.1` in the root and open [localhost](http://127.0.0.1:8080/). Use a modern browser with WebAssembly and DecompressionStream support. ES modules and workers require HTTP.

## Data

| Batch | FIDs | Count |
| --- | --- | ---: |
| Original | 2,969–2,002,968 | 2,000,000 |
| Expansion | 2,002,969–10,317,616 | 8,314,648 |

The original trillion-based FIDs can also be looked up. The expansion uses its own sequential web IDs. Player accounts and community records in Roblox DataStore were not copied to this public site.

The first batch uses OpenClatura with OPSIN checks. The expansion uses 56 parent structures with named substituent positions and explicit salt records. Individual OPSIN checks covered each salt, every D/T record and a sample of the other entries. Templates may give alternative systematic names. The catalog makes no claim that a structure has been made, is stable, is safe, or remains absent from PubChem.

The batches were screened by InChIKey connectivity against [PubChem reference data](https://ftp.ncbi.nlm.nih.gov/pubchem/Compound/Extras/) from December 11 and 12, 2026. The expansion was also deduplicated and screened against the original two million entries. Formula displays count all hydrogen isotopes together. SMILES, structure drawings and mass calculations preserve isotope distinctions.

The browser retrieves compressed data chunks as needed. FID lookups and special collections have dedicated fast paths. A rare substring search may download up to the full catalog, about 127 MB. Navigating away stops the search. The compact records and their dictionary in `data/manifest.js` belong together. Back up the complete repository before changing either. The optional exporter in `tools/export.py` reads the original offline databases, which are not needed to run the site.

## Privacy and software

Each catalog record has a dedicated [compound page](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/compound/?fid=2969) with links to individual sections. Names are attributed to their source. The 3D view estimates geometry in the browser for visualization and is unsuitable for quantitative measurements.

Saved and created structures are private to the current browser profile. Export them from Saved before clearing storage. Search history stays in this browser. IUPAC import sends the entered name to [OPSIN](https://www.ebi.ac.uk/opsin/). Choosing “Look up IUPAC name” shares the calculated InChIKey with PubChem and checks the returned structure locally. The site bundles [RDKit.js](vendor/rdkit/LICENSE.txt) and [Lato](vendor/lato/LICENSE). PrivChem is an independent project inspired by [PubChem](https://pubchem.ncbi.nlm.nih.gov/).
