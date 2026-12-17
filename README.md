# PrivChem

[Open the compound explorer](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/)

PrivChem combines 305,317,793 catalog records with public community submissions. Search by FID, name fragment, molecular formula or SMILES. [Browse the expansion](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#explore/expansion) or [explore particle combinations](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#collection/Particles).

## Hosting and ownership

GitHub Pages serves the root of the main branch. Supabase handles authentication and community submissions. The archived data, fonts, local naming tools and molecule viewer are in this repository.

The public browser configuration in `supabase-config.js` points to the live database, including when previewing a clone. For a new deployment, run [the schema](database/privchem-setup.sql) **once on an empty project**, replace the browser URL and publishable key, and set the [Auth site URL and redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls) to the deployment root including its trailing slash. Keep all secret keys on the server. Configure [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for public email signups or enable [GitHub sign-in](https://supabase.com/docs/guides/auth/social-login/auth-github) in Supabase.

To preview a clone, run `python -m http.server 8080 --bind 127.0.0.1` in the root and open [localhost](http://127.0.0.1:8080/). Use a modern browser with WebAssembly and DecompressionStream support. ES modules and workers require HTTP.

## Data

| Batch | FIDs | Count |
| --- | --- | ---: |
| Early submissions | 1–2,968 except 4 and 2,821 | 2,966 |
| Original | 2,969–2,002,968 | 2,000,000 |
| Expansion | 2,002,969–10,317,616 | 8,314,648 |
| Later submissions | 10,317,617–10,317,795 | 179 |
| First ten public submissions | 10,317,796–10,317,805 | 10 |
| SMILES edition | 10,317,806–156,317,805 | 146,000,000 |
| Public submission between editions | 156,317,806 | 1 |
| Second SMILES edition | 156,317,807–280,317,806 | 124,000,000 |
| Public submission between editions | 280,317,807 | 1 |
| Third SMILES edition | 280,317,808–305,317,807 | 25,000,000 |
| Subsequent public submissions | 305,317,808 onward | Live |

The 3,145 archived records are included in the total. FID 4 has been retired and FID 2,821 was empty. Some older numbers now refer to two records. Search “FID 2003147” to see both matches. Each page uses its current FID. Search also accepts the original trillion-based FIDs.

Submitted records preserve the title, structure and available calculated name separately. FID 3 retains its original drawing without a verified systematic name. The archive uses 128 rows per gzip chunk with a compact search index.

The first batch uses OpenClatura with OPSIN checks. The 8,314,648-record expansion uses 56 parent structures with named substituent positions and explicit salt records. Individual OPSIN checks covered each salt, every D/T record and a sample of the other entries. Templates may give alternative systematic names. The catalog makes no claim that a structure has been made, is stable, is safe, or remains absent from PubChem.

The first two generated batches were screened by InChIKey connectivity against [PubChem reference data](https://ftp.ncbi.nlm.nih.gov/pubchem/Compound/Extras/) from December 11 and 12, 2026. The second was also deduplicated and screened against the original two million entries. Formula displays count all hydrogen isotopes together. SMILES, structure drawings and mass calculations preserve isotope distinctions.

The first edition’s 146 million records combine 146 SMILES parents with one million ordered substitutions per parent. They include 8 million metal salts of organic acids. Every 7,300th record starting at FID 10,323,150 includes one free particle. Its molecular formula, mass and structure views describe the molecular part. These combinations are fictional. The [exhaustive audit](data/edition-audit.json) checks the mapping, record fields, digests and particle distribution. The edition has no exhaustive chemical deduplication or PubChem screening. Names come from templates with sample OPSIN checks.

The second edition adds 124 million FIDs. It interleaves 198 molecular templates and two sets of standalone mixtures. Each molecular template has 620,000 ordered branch placements from 153 substituents. Some include additional disconnected components from a dictionary of 196 molecules. In total, 16,611,136 new names have semicolon-separated components. Dot-separated SMILES include every molecular component, and the formula counts them all. The [second audit](data/diverse-audit.json) covers all assigned FIDs and includes a sample of RDKit graph, formula and charge checks. Generated names describe template choices and can differ from preferred IUPAC names. Neither an individual chemical stability assessment nor a comprehensive novelty check is implied.

The third edition adds 25 million FIDs. A reversible permutation mixes 1,000 site pairs on 352 parent structures with 25 small substituents and 1,000 modular branches. Each block of 250,000 includes one of 100 individually checked complex structures in place of a regular combination. The [third audit](data/novel-audit.json) covers every ID and reports the number of full name and formula checks. Run `node tools/audit-novel.mjs` to repeat the audit. With RDKit installed, `python tools/verify-novel.py` checks graph uniqueness within this edition by comparing both sides of possible joining bonds. This test treats distinct tautomers as different graphs. It does not establish novelty against public databases.

The [first decoder](expansion.js), [second decoder](diverse.js), [third decoder](novel.js) and the tables listed in the audit encode the catalog without a running service. Keep those tables and their ordering unchanged to preserve FIDs. Run `node tools/audit-edition.mjs` and `node tools/audit-diverse.mjs` to reproduce the audits. The website keeps the first ten public submission IDs unchanged. Submission key 10,317,806 retains its public FID 156,317,806. Key 10,317,807 keeps FID 280,317,807. Later keys have a public offset of 295,000,000. Installations that previously reserved the old range can [restore consecutive database keys](database/reserve-edition.sql). No database change is needed for the original continuous counter.

The [compound list](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#explore) pages through every public FID in descending order. The early block through 10,317,805 includes all but the gaps at FIDs 4 and 2,821. The [edition list](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#explore/expansion) has 11,800,001 pages including the two submissions between editions. The former edition IDs from 156,317,806 through 245,999,999 moved down by 146,000,000. Stored bookmarks migrate once. Reused numbers link to the older record on the summary page.

## Resources

[Resources](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#resources) streams gzip downloads for the full public catalog, any SMILES edition or an inclusive FID range. Supported browsers open a file picker with Downloads as the starting folder. Check the destination and available disk space before saving. The browser generates each file on demand. Keep the tab open until completion. Each UTF-8 line has the FID, a tab, one value and a newline. No header is included. Missing values remain blank. No private drafts or account fields are exported.

Choose FID-IUPAC.gz for systematic names, FID-IUPAC-Purified.gz for lowercase letters without locants, stereochemical markers or fusion descriptors, or FID-SMILES.gz, FID-Formula.gz and FID-Title.gz for the corresponding fields. Purified strings can match multiple compounds. Use the FID as the join key.

[Search results](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#search/hectenyl%20coa) highlight the best match in the loaded records. Sort, filter and download apply to the loaded set. Use **Next** to continue through matches, or **Show more results** to fetch another batch. A bare number searches text as well as the corresponding FID. Use `FID:2969` to request the record directly. Counts marked with a plus sign are lower bounds.

The browser retrieves compressed data chunks as needed. Run `node tools/archive-grams.mjs` after rebuilding the original archive to keep the optional substring index aligned with the source data. FID lookups and special collections have dedicated fast paths. A rare substring search may download up to the full catalog, about 127 MB. Navigating away stops the search. The compact records and their dictionary in `data/manifest.js` belong together. Back up the complete repository before changing either. The optional exporter in `tools/export.py` reads the original offline databases, which are not needed to run the site.

## Drawing library

[Components](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#create/components) contains 554 editable structures in 15 categories, including porphyrin and corrin. Click a template to add it to the canvas. Drag a bond to connect atoms. Clean layout repositions atoms while preserving bonds and labels. Undo restores the previous drawing. Search by name, alias, category or SMILES. The editor adds N⁺ when a neutral nitrogen reaches a bond order total of four. Deleting the fourth bond removes the automatic charge. Manual charges stay in place. **Hide carbon** in the preview switches the 2D views to skeletal notation. The browser remembers this setting. The editor rejects common valence errors. It cannot predict physical stability.

Choose [All](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#create/all) to search elements, components, particles and isotopes together. Rays and anti-elements appear once each. The Anti-elements filter lists antihydrogen through antigalileum. **Hookium** (Hₖ) represents [Hooke’s atom](https://rsc.anu.edu.au/~pgill/papers/091HookCorr.pdf) as a free particle. Find it by either name or by “harmonium”.

Choose [Particles → Rays & light](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/#create/rays) and select a preset. You can change the wavelength for radio waves, microwaves, infrared light, visible light, ultraviolet light, X-rays and gamma rays. The labels use [NASA’s approximate ranges](https://imagine.gsfc.nasa.gov/science/toolbox/spectrum_chart.html). Visible color presets are examples. Saved drawings preserve the wavelength value and unit. Names include the wavelength only for custom values. PrivChem selects a compact unit and displays up to two decimal places. For example, 3003 cm appears as 30.03 m. The drawing retains the exact input for identity checks. The theoretical **infinite ray** (γ∞) has a fixed wavelength of ∞ m. Its symbolic value survives JSON export and import. The picker has 170 entries including historical, disproven, speculative and unofficial labels. The category and description explain their status.

The cosmic ray (CR) represents an unspecified [high-energy particle from space](https://science.nasa.gov/universe/glossary/). Its charge depends on the particle. A full wave of the fictional Planck ray (γₚ) spans two Planck lengths. Its half-wave and a full wave of the ethereal ray (γₑ) each span one [Planck length](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=45).

The [element and isotope list](data/elements.js) identifies atoms by number so entries with the same symbol remain distinct. The fictional isotopes include integralium (ukrainium-311), icebombium (vaticanium-300), waterclosetium (proserpinium-312), aeschinon (oganesson-306) and geigeron (oganesson-285). Elements 322–325 are antarticium (Aq), finlandium (Fd), swissium (Sw) and perserverantium (Pv). Calculated names use aluminium and caesium. Searches also accept aluminum and cesium. The [particle list](data/particles.js) includes real, hypothetical and fictional entries, some with drawing-specific symbols. PrivChem preserves the drawing when a chemical format cannot represent its components.

Fictional names and symbols adapt the original PrivChem configuration and the [Fandomium periodic table](https://fandomium.fandom.com/wiki/Periodic_table) by Fandomium contributors under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Particle names include entries from the Wikipedia lists of [quasiparticles](https://en.wikipedia.org/wiki/List_of_quasiparticles) and [hypothetical particles](https://en.wikipedia.org/wiki/List_of_hypothetical_particles).

## PrivChem elements and isotopes

PrivChem uses fictional names and symbols above element 118. The new scientist names follow the scientist category in [IUPAC’s guidance](https://iupac.org/recommendation/how-to-name-new-chemical-elements/). These choices are specific to this catalog. Element 235 is **austrium** (Ai). Its old spelling still works in search. Element 174 is **adamsium** (Ad), named for John Couch Adams, so **aldebaranium** can identify ytterbium-187. Saved drawings distinguish them by atomic number.

| Number | Symbol | Name | Namesake |
| ---: | --- | --- | --- |
| 293 | Ut | massachusettium | — |
| 294 | We | websterium | — |
| 295 | Nf | norfolkium | — |
| 296 | Ly | libyum | — |
| 297 | Ju | junium | — |
| 298 | Ve | vestium | — |
| 299 | Ss | massalium | — |
| 300 | Rc | herculium | — |
| 301 | Ky | kekrymennium | — |
| 302 | Nt | noetherium | Emmy Noether |
| 303 | Wi | wignerium | Eugene Wigner |
| 304 | Fo | fockium | Vladimir Fock |
| 305 | Yk | yukawium | Hideki Yukawa |
| 306 | Bg | betelgeusium | Betelgeuse |
| 307 | Hh | herschelium | Caroline Herschel |
| 308 | Lt | leavittium | Henrietta Swan Leavitt |
| 309 | Py | paynium | Cecilia Payne-Gaposchkin |
| 310 | Jn | janssenium | Pierre Janssen |

### Named isotopes

These labels and mass numbers are fictional catalog entries. The [IAEA nuclide data](https://www-nds.iaea.org/relnsd/vcharthtml/api_v0_guide.html) served as a reference for choosing unspecified masses. A mass number identifies an isotope and does not supply a measured atomic weight. Search the drawing library by name or by a label such as `119Nb`. PrivChem uses **protiolithium** for a single bond between hydrogen-1 and lithium.

| Name | Parent and mass number | Label |
| --- | --- | --- |
| glucinium | beryllium-18 | 18Be |
| muriatine | chlorine-55 | 55Cl |
| gadenium | scandium-189 | 189Sc |
| columbium | niobium-119 | 119Nb |
| pelopium | niobium-120 | 120Nb |
| masurium | technetium-125 | 125Tc |
| danubium | technetium-126 | 126Tc |
| melinum | cadmium-137 | 137Cd |
| tyrium | neodymium-166 | 166Nd |
| florentium | promethium-168 | 168Pm |
| illinium | promethium-169 | 169Pm |
| odinium | samarium-171 | 171Sm |
| aldebaranium | ytterbium-187 | 187Yb |
| spectrium | ytterbium-188 | 188Yb |
| cassiopeium | lutetium-191 | 191Lu |
| jargonium | hafnium-193 | 193Hf |
| norwegium | hafnium-194 | 194Hf |
| norium | hafnium-195 | 195Hf |
| helvetine | astatine-232 | 232At |
| alabamine | astatine-233 | 233At |
| niton | radon-234 | 234Rn |
| virginium | francium-236 | 236Fr |
| masrium | radium-237 | 237Ra |
| brevium | protactinium-242 | 242Pa |
| meitnium | protactinium-243 | 243Pa |
| klaprothium | uranium-258 | 258U |
| ausonium | neptunium-247 | 247Np |
| extremium | plutonium-250 | 250Pu |
| esperium | plutonium-251 | 251Pu |
| athenium | einsteinium-260 | 260Es |
| centurium | fermium-239 | 239Fm |
| phoenicium | fermium-262 | 262Fm |
| joliotium | nobelium-265 | 265No |
| kurchatovium | rutherfordium-270 | 270Rf |
| hahnium | meitnerium-285 | 285Mt |
| messalinium | meitnerium-286 | 286Mt |

## Local structure naming

All three Create modes calculate the name from the structure before enabling Save. Opening an older draft, community record or archived submission refreshes its calculated name from the saved structure. Recalculation preserves custom titles and writes back only to drafts owned by the current browser profile. Display conventions include butan-2-ol, deuterio and tritio groups, metal labels such as platinum(1+) and platinum(1-), and methylgalileum for the fictional G–C structure. A separate worker runs [Octet Draw](https://github.com/SamChemMan/Octet-Draw) to generate candidate names. PrivChem reads those names back with OPSIN and compares the canonical isomeric SMILES with RDKit. PrivChem also checks exact cage structures and applies rules for selected coordination compounds. Use the arrow tool to draw coordinate bonds in the donor-to-metal direction.

A semicolon separates components. The calculator tries whole salts and complexes first. When needed, it tries alternative atom numbering, parent acids for anions and substituted piperazine ring names, then checks the candidate by reconstructing the molecule. It retains repeated components. The calculator accepts a final chain or ring proposal only if it reproduces the structure. Named isotope hydrides such as glucinium dihydride use PrivChem conventions.

All 325 elements can be read and named as individual atoms. Enter a charge explicitly, for example `lithium(1+)`. Acyl halides with identical terminal halogens support fluoride, chloride, bromide, iodide, astatide, tennesside, bunsenide and philippide. PrivChem checks the structure before assigning a name such as `oxalyl diastatide`. Fictional elements use the drawing format to preserve their atomic numbers.

The local calculator includes 1,664 PubChem CID matches across [drawing components](data/fragments.js) and [additional structures](data/pubchem-names.js). It uses the IUPACName field, so ammonia gives [azane](https://pubchem.ncbi.nlm.nih.gov/compound/222) and ammonium gives [azanium](https://pubchem.ncbi.nlm.nih.gov/compound/223). Common spellings still work on import. Run `node tools/check-pubchem-names.mjs` to compare the stored names, structures and InChIKeys against [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest). This optional audit sends the bundled public CIDs only.

For structures outside the table, the local calculator also tries structure-derived names for chains, rings and substituted azanium ions. It cannot guarantee a preferred IUPAC name for every structure. The source line distinguishes PrivChem conventions, such as `tennessanylacetic acid` for `[Ts]CC(=O)O`. A title or elemental composition alone cannot verify connectivity. The calculator never substitutes the user title for a calculated name.

[Large numerical prefixes](https://iupac.qmul.ac.uk/misc/numb.html) through 9,999 work for long carbon chains and single rings with single, double or triple bonds and supported methyl and halogen substituents. In Create, `hectamethylcyclohectane` places one methyl group at each position as an explicit PrivChem assumption. Specify locants for a different arrangement. Large structures use a separate layout and mass calculation with implicit hydrogens. These structures do not generate an InChI.

Indigete, indigetane and bismolane are available in Components. The [ring rules](heterocycles.js) cover selected three- to ten-membered rings with one heteroatom. Selected [porphyrin](https://iupac.qmul.ac.uk/tetrapyrrole/TP1.html) derivatives include a PrivChem extension for a bonded pair of identical metals between two ring nitrogens. The calculator requires the name to reconstruct the same isomeric SMILES before showing it.

Run `node tests/numbers.mjs`, `node tests/heterocycles.mjs`, `node tests/porphyrin.mjs` and `node tests/rays.mjs` with a recent Node.js release for local checks.

The [browser naming libraries](vendor/naming/) are from [Reactio Draw at d87adeb](https://github.com/Paivel/reactio-draw/tree/d87adebb16531bb541b7dfdb8a1ad5ff8a1f3c17/names), including the Octet Draw naming bundle © 2026 Sam Ellis, [Apache 2.0](vendor/naming/Octet-Draw-Apache-2.0.txt), and OPSIN 2.8.0 © 2017 Daniel Lowe and contributors, compiled with TeaVM ([notices](vendor/naming/OPSIN-js-NOTICES.txt)). The OPSIN resource file is gzip-compressed for distribution.

## Privacy and software

Each catalog record has a dedicated [compound page](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/compound/?fid=2969) with links to individual sections. Names are attributed to their source. The [3D Conformer](https://achzoozoo191999toogoogoo-ship-it.github.io/privchem/compound/?fid=2969#Structure-3D) viewer estimates geometry in the browser. It offers four display styles, optional hydrogens, rotation, PNG images and 3D SDF coordinates. Eligible flexible structures have up to ten illustrative conformers, including the initial geometry. Rigid structures and models above 256 atoms retain the initial geometry. The coordinates are approximate and have no energy ranking. Use the source SMILES for specified stereochemistry.

Choose **Save draft** to keep a creation in this browser. People sharing a browser profile share access to local data. Export from Saved before clearing storage. Open a draft under Saved or use Create and choose **Publish to PrivChem** to share the title, names and structure permanently. Public records are unverified. The server assigns consecutive submission keys and the site maps each key to its public FID. Each publication uses a stable retry key. Only its publisher can edit it, and updates retain the FID. See **Saved → My publications** on any signed-in device. The public view omits emails, account IDs and retry keys. Archived records remain read-only.

**Publish to PrivChem** automatically checks for duplicate structures, including when publishing a saved draft. The browser downloads a formula index shard from [the generated archive](tools/index-formulas.py), checks the archived submissions and asks the public view for community candidates by formula or drawing type. Matching uses graph identity, including charge, isotopes and specified stereochemistry. For eligible structures the browser sends the standard InChIKey to PubChem and compares returned structures. Fictional elements, particle drawings and structures without a supported standard key use PrivChem alone. Matches and failed lookups stop publication. A private draft can still be saved. This browser check cannot guarantee uniqueness across simultaneous submissions or unreadable legacy drawings.

Text search matches public Supabase submissions in the browser. Name imports and calculations run locally by default. Create recognizes verified PubChem names for selected structures offline, including [oxalyl difluoride](https://pubchem.ncbi.nlm.nih.gov/compound/9668). Enabling **Prefer PubChem IUPAC names** in Create or choosing **Look up IUPAC name** on a compound shares the InChIKey with PubChem and checks the returned structure locally. The preview preference persists in this browser. The site bundles [Supabase Auth](vendor/supabase/LICENSE.txt), [RDKit.js](vendor/rdkit/LICENSE.txt) and [Lato](vendor/lato/LICENSE). PrivChem is an independent project inspired by [PubChem](https://pubchem.ncbi.nlm.nih.gov/).
