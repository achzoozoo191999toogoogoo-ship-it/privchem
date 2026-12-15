# PrivChem

[Open the compound explorer](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/)

PrivChem is a static GitHub Pages site for exploring 10,317,794 fictional chemical records. Search by FID, name fragment, molecular formula, or SMILES. The generated collections include 8,315 salts across 33 metals, 8,315 deuterium labels and 2,494 tritium labels.

## Hosting and ownership

The site is deployed from the root of the main branch. No API key, environment variables, database server, or build service is needed. Source, compact data files, font, and molecule viewer are in this repository. The GitHub repository owner controls updates and Pages settings.

To preview a clone, run `python -m http.server 8080 --bind 127.0.0.1` in the root and open [localhost](http://127.0.0.1:8080/). Use a modern browser with WebAssembly and DecompressionStream support. ES modules and workers require HTTP.

## Data

| Batch | FIDs | Count |
| --- | --- | ---: |
| Early Roblox submissions | 1–2,968 except 2,821 | 2,967 |
| Original | 2,969–2,002,968 | 2,000,000 |
| Expansion | 2,002,969–10,317,616 | 8,314,648 |
| Later Roblox submissions | 10,317,617–10,317,795 | 179 |

The original trillion-based FIDs can also be looked up. The [Roblox collection](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#search/Roblox) is a one-time snapshot of 3,146 public game submissions on December 15, 2026. FID 2,821 was empty. Game FIDs 2,002,969–2,003,147 overlapped existing web records. Search “FID 2003147” to see both matches. Each compound page uses its unique current FID. The two million shared records use the same verified catalog on both platforms. Accounts, creator IDs, private settings and free-text descriptions are excluded.

Roblox records preserve the submitted title, archived structure and available calculated name separately. Some names use the game's component conventions for fictional particles. Missing names were supplemented where OPSIN reproduced the structure or its standard InChIKey. A diagram can have a graph-matching name without being chemically valid. FIDs 3 and 4 retain the original drawings without a verified systematic name. The Roblox files use 128 rows per gzip chunk with a separate compact search index.

The first batch uses OpenClatura with OPSIN checks. The expansion uses 56 parent structures with named substituent positions and explicit salt records. Individual OPSIN checks covered each salt, every D/T record and a sample of the other entries. Templates may give alternative systematic names. The catalog makes no claim that a structure has been made, is stable, is safe, or remains absent from PubChem.

The batches were screened by InChIKey connectivity against [PubChem reference data](https://ftp.ncbi.nlm.nih.gov/pubchem/Compound/Extras/) from December 11 and 12, 2026. The expansion was also deduplicated and screened against the original two million entries. Formula displays count all hydrogen isotopes together. SMILES, structure drawings and mass calculations preserve isotope distinctions.

The browser retrieves compressed data chunks as needed. FID lookups and special collections have dedicated fast paths. A rare substring search may download up to the full catalog, about 127 MB. Navigating away stops the search. The compact records and their dictionary in `data/manifest.js` belong together. Back up the complete repository before changing either. The optional exporter in `tools/export.py` reads the original offline databases, which are not needed to run the site.

## Drawing library

Open [Create → Draw](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#create/draw) and choose Elements, Particles or Isotopes. Filter Elements or Particles by **Anti-elements** to browse antihydrogen through antigalileum in order. Anti-elements use overbars and behave as free particles in the drawing.

Choose [Particles → Rays & light](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#create/rays) and select a preset. You can change the wavelength for radio waves, microwaves, infrared rays, visible light, ultraviolet rays, X-rays and gamma rays. The labels use [NASA’s approximate ranges](https://imagine.gsfc.nasa.gov/science/toolbox/spectrum_chart.html). Visible color presets are examples. Saved drawings preserve the wavelength value and unit.

The cosmic ray (CR) represents an unspecified [high-energy particle from space](https://science.nasa.gov/universe/glossary/). Its charge depends on the particle. The Planck ray (γₚ) is a fictional PrivChem photon with a fixed wavelength of one [Planck length](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=45).

The [element and isotope list](data/elements.js) identifies atoms by number so duplicate game symbols remain distinct. Numbers 293–310 have numeric labels. Waterclosetium has no assigned mass number. The [particle list](data/particles.js) includes real, hypothetical and fictional entries, some with drawing-specific symbols. PrivChem preserves the drawing when a chemical format cannot represent its components.

Fictional names and symbols adapt the game configuration and the [Fandomium periodic table](https://fandomium.fandom.com/wiki/Periodic_table) by Fandomium contributors under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Particle names include entries from the Wikipedia lists of [quasiparticles](https://en.wikipedia.org/wiki/List_of_quasiparticles) and [hypothetical particles](https://en.wikipedia.org/wiki/List_of_hypothetical_particles).

## Local structure naming

All three Create modes calculate the name from the structure before enabling Save. Opening an older unnamed local record retries the calculation. A separate worker runs [Octet Draw](https://github.com/SamChemMan/Octet-Draw) to generate candidate names. PrivChem reads those names back with OPSIN and compares the canonical isomeric SMILES with RDKit. PrivChem also checks exact cage structures and applies rules for selected coordination compounds. Use the arrow tool to draw coordinate bonds in the donor-to-metal direction.

The local calculator covers a subset of structures. It can give different valid names from PubChem. PrivChem marks fictional names and semicolon-separated component labels separately. For example, `tennessanylacetic acid` is the PrivChem convention for `[Ts]CC(=O)O`. An unrecognized graph may have no calculated name. Its user title is never treated as a verified name.

The [browser naming libraries](vendor/naming/) are from [Reactio Draw at d87adeb](https://github.com/Paivel/reactio-draw/tree/d87adebb16531bb541b7dfdb8a1ad5ff8a1f3c17/names), including the Octet Draw naming bundle © 2026 Sam Ellis, [Apache 2.0](vendor/naming/Octet-Draw-Apache-2.0.txt), and OPSIN 2.8.0 © 2017 Daniel Lowe and contributors, compiled with TeaVM ([notices](vendor/naming/OPSIN-js-NOTICES.txt)). The OPSIN resource file is gzip-compressed for distribution.

## Privacy and software

Each catalog record has a dedicated [compound page](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/compound/?fid=2969) with links to individual sections. Names are attributed to their source. The 3D view estimates geometry in the browser for visualization and is unsuitable for quantitative measurements.

Local creations appear first in Compounds and Saved. Only the creating browser profile can edit them through the site. Public records are read-only and can be copied to a new local record. This static site has no user accounts or server-side identity checks. People sharing one browser profile share access to its storage. Older local records are assigned to their existing profile. Export them from Saved before clearing storage.

Search history, name imports and automatic name calculations stay in this browser. Choosing “Look up IUPAC name” shares the calculated InChIKey with PubChem and checks the returned structure locally. The site bundles [RDKit.js](vendor/rdkit/LICENSE.txt) and [Lato](vendor/lato/LICENSE). PrivChem is an independent project inspired by [PubChem](https://pubchem.ncbi.nlm.nih.gov/).
