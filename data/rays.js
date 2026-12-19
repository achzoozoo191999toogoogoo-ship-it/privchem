// Each entry is a selectable drawing label. Synonyms can describe the same
// physical phenomenon. Symbols are compact PrivChem abbreviations. For particle
// streams a charge, if given, is for one representative particle in thirds of e.
// Historical and unofficial labels do not imply a new particle or wavelength.
const rays=[];
function group(category,rows){
  for(const [id,name,symbol,description,aliases=[],chargeThirds] of rows){
    rays.push({id,name,symbol,category,description,aliases,
      ...(chargeThirds==null?{}:{chargeThirds})});
  }
}

// https://www.orau.org/health-physics-museum/articles/selected-radiological-nuclear-terms.html
// https://iopscience.iop.org/book/mono/978-0-7503-5032-7/chapter/bk978-0-7503-5032-7ch1
group('Particle radiation',[
  ['alpha-ray','alpha rays','α','Helium nuclei emitted in alpha decay.',['α-rays','alpha radiation','alpha particle beam'],6],
  ['beta-ray','beta rays','β','Electrons or positrons emitted in beta decay.',['β-rays','beta radiation']],
  ['beta-minus-ray','beta-minus rays','β⁻','Electrons from beta-minus decay.',['β− rays','beta negative','negative beta rays'],-3],
  ['beta-plus-ray','beta-plus rays','β⁺','Positrons from beta-plus decay.',['β+ rays','beta positive','positive beta rays'],3],
  ['delta-ray','delta rays','δ','Energetic secondary electrons knocked out by passing charged particles.',['δ-rays','δ-rays (Delta rays)','knock-on electrons'],-3],
  ['cathode-ray','cathode rays','e⁻','Electrons travelling from a cathode.',['cathode ray beam','cathodic rays'],-3],
  ['canal-ray','canal rays','I⁺','Positive ions in a gas discharge. Also called anode rays or positive rays.',['canal rays (anode rays)','anode rays','positive rays','positive ion beam','kanalstrahlen']],
  ['electron-ray','electron rays','e⁻','A beam of electrons.',['electron beam','electron radiation'],-3],
  ['positron-ray','positron rays','e⁺','A beam of positrons.',['positron beam','antielectron rays'],3],
  ['neutron-ray','neutron rays','n⁰','A beam of neutrons.',['neutron beam','neutron radiation'],0],
  ['proton-ray','proton rays','p⁺','A beam of protons.',['proton beam','proton radiation'],3],
  ['muon-ray','muon rays','μ±','A beam or stream of muons. The charge sign depends on the muons.',['muon beam','muon radiation']],
  ['neutrino-ray','neutrino rays','ν','A stream of neutrinos.',['neutrino beam','neutrino radiation'],0],
  ['meson-ray','meson rays','M','A general label for a stream of mesons.',['meson beam']],
  ['pion-ray','pion rays','π','A stream of pions.',['pion beam']],
  ['kaon-ray','kaon rays','K','A stream of kaons.',['kaon beam']],
  ['ion-beam','ion beam','I±','A stream of charged atoms or molecules.',['ionic rays','ion rays']],
  ['heavy-ion-beam','heavy ion beam','HI','A stream of heavy ions.',['heavy ion rays','heavy ion radiation']],
  ['deuteron-beam','deuteron beam','d⁺','A beam of deuterium nuclei.',['deuteron rays'],3],
  ['antiproton-beam','antiproton beam','p̄','A beam of antiprotons.',['antiproton rays'],-3],
  ['secondary-cathode-ray','secondary cathode rays','e₂⁻','An older term for electrons released when a primary beam strikes matter.',[],-3],
  ['corpuscular-ray','corpuscular rays','Cp','Historical term for streams of material particles.',['corpuscular radiation']],
  ['secondary-corpuscular-ray','secondary corpuscular rays','Cp₂','Particles produced through interactions of primary radiation.'],
  ['photoelectric-ray','photoelectric rays','eₚ⁻','Here used for electrons emitted when light releases them from matter.',['photoelectrons'],-3],
  ['auger-electrons','auger electrons','eₐ⁻','Electrons ejected when an atom relaxes after an inner-shell vacancy forms.',['auger rays'],-3],
]);

// https://web.lemoyne.edu/giunta/ea/CURIEann.HTML
// https://en.wikipedia.org/wiki/Radon#History
group('Radioactive sources',[
  ['becquerel-ray','becquerel rays','Bqʳ','Historical collective name for emissions from radioactive material.',['becquerel radiations','becquerel radiation']],
  ['uranium-ray','uranium rays','Uʳ','Historical source label for emissions from uranium.',['uranium radiations','uranic rays','uranium radiation']],
  ['radium-ray','radium rays','Raʳ','Emissions associated with radium and its decay products.',['radium radiations','radium radiation']],
  ['polonium-ray','polonium rays','Poʳ','A source label for radiation from polonium.'],
  ['thorium-ray','thorium rays','Thʳ','A source label for radiation from thorium.'],
  ['actinium-ray','actinium rays','Acʳ','A source label for radiation from actinium.'],
  ['radium-emanation-ray','radium emanation rays','Rnʳ','Historical description of radiation from radon and its decay products.'],
]);
group('Related historical terms',[
  ['thorium-emanation','thorium emanation','²²⁰Rn','Old name for the gas radon-220, also known as thoron. This label denotes the source.',['thoron','radon-220']],
  ['radium-emanation','radium emanation','²²²Rn','Old name for the gas radon-222. This label denotes the source.',['radon-222']],
  ['actinium-emanation','actinium emanation','²¹⁹Rn','Old name for the gas radon-219, also known as actinon. This label denotes the source.',['actinon','radon-219']],
]);

// https://www.pmodwrc.ch/en/world-radiation-center-2/wcc-uv/history/
// https://jamanetwork.com/journals/jamadermatology/article-abstract/509939
// https://www.nature.com/articles/025274a0
group('Historical rays',[
  ['tithonic-ray','tithonic rays','Tiʳ','John William Draper’s historical term for chemically active light, especially ultraviolet light.',['tithonic radiation'],0],
  ['lenard-ray','lenard rays','Leʳ','Historical name for cathode rays studied beyond a discharge tube.',['lenard radiation'],-3],
  ['crookes-ray','crookes rays','Ckʳ','Older name for cathode rays associated with Crookes tubes.',['crookes radiation'],-3],
  ['goldstein-ray','goldstein rays','Goʳ','Eponym for the positive-ion canal rays studied by Eugen Goldstein.'],
  ['hertzian-ray','hertzian rays','Hzʳ','Early terminology for electromagnetic waves, especially radio waves.',['hertzian waves'],0],
  ['villard-ray','villard rays','Viʳ','Historical reference to the penetrating radiation Paul Villard observed, later called gamma rays.',[],0],
  ['ritter-ray','ritter rays','Riʳ','Historical reference to ultraviolet light beyond the violet end of the spectrum.',['ritterian rays'],0],
  ['dorno-ray','dorno rays','Doʳ','An older term for biologically active solar ultraviolet light.',['dorno radiation'],0],
  ['grenz-ray','grenz rays','Gz','Very soft X-rays. The name refers to their position near the ultraviolet boundary.',['bucky rays','border rays','grenz radiation'],0],
  ['infrarontgen-ray','infraroentgen rays','iX','An older term for very soft X-rays, also called Grenz rays.',['infrarontgen rays','infra-roentgen rays','infraröntgen rays','infraroentgen radiation','infraröntgen radiation'],0],
  ['caloric-ray','caloric rays','Cr','Old terminology associated with theories of heat.',['caloric ray']],
  ['calorific-ray','calorific rays','Cfʳ','An older description of rays distinguished by their heating effect.'],
  ['chemical-ray','chemical rays','Chʳ','Early term for light identified by its chemical effects, especially ultraviolet light.',[],0],
  ['luminous-ray','luminous rays','Luʳ','An earlier name for the visible portion of light.',[],0],
  ['obscure-ray','obscure rays','Obʳ','Historical expression for radiation invisible to the eye.'],
  ['obscure-heat-ray','obscure heat rays','Obʰ','Early expression for invisible heat radiation.',[],0],
  ['dark-ray','dark rays','Dr','Historical description of invisible radiation.'],
  ['black-ray','black rays','Brʳ','An ambiguous historical label for invisible radiation. See also Le Bon’s black rays.'],
  ['ultra-red-ray','ultra-red rays','UR','Older wording for infrared light.',[],0],
  ['extra-red-ray','extra-red rays','ER','Older wording for light beyond the red end of the spectrum.',[],0],
  ['extra-violet-ray','extra-violet rays','EV','Older wording for light beyond the violet end of the spectrum.',[],0],
  ['solar-chemical-ray','solar chemical rays','Sᶜ','Historical expression for photochemically active sunlight.',[],0],
  ['solar-beyond-violet','solar rays beyond violet','Sᵛ','An early description of solar ultraviolet light.',[],0],
  ['solar-beyond-red','solar rays beyond red','Sʳ','An early description of solar infrared light.',[],0],
  ['invisible-light-ray','invisible light rays','Inv','A broad term for radiation outside the visible spectrum.',[],0],
]);

// The existence of a label in a historical list need not establish a distinct
// physical phenomenon. Ambiguous expressions are searchable as informal names.
group('Unofficial ray names',[
  ['orpiment-ray','orpiment rays','Opʳ','PrivChem uses this ray name without a fixed wavelength.',['orpiment ray']],
  ['gyge-ray','gyge rays','Gyʳ','PrivChem uses this ray name without a fixed wavelength.',['gyge ray']],
  ['curie-ray','curie rays','Cuʳ','Informal name associated with the Curies’ research on radioactivity.'],
  ['wiedemann-ray','wiedemann rays','Wiʳ','Unofficial label associated with gas discharge experiments.'],
  ['plucker-ray','plucker rays','Plʳ','Unofficial label associated with early discharge tubes.',['plücker rays','pluecker rays']],
  ['hittorf-ray','hittorf rays','Htʳ','Unofficial reference to Hittorf’s discharge tube experiments.'],
  ['glass-ray','glass rays','Glʳ','Informal description of emissions from glass in discharge tubes.'],
  ['niewenglowski-ray','niewenglowski rays','Nwʳ','Name linked to reported photographic effects of phosphorescent materials. The interpretation is uncertain.',["niewenglowski's rays",'niewenglowski’s rays']],
  ['d-ray','d-rays','Dʳ','Unverified ray label with no single accepted physical meaning.'],
  ['k-ray','k-rays','Kʳ','An ambiguous label. See K-series X-rays for the defined spectral lines.'],
  ['z-ray','z-rays','Zʳ','An unofficial ray name with no single accepted physical meaning.'],
  ['ultraray','ultrarays','Ulʳ','A broad informal label with no fixed spectral range.',['ultra rays']],
  ['cold-ray','cold rays','Coʳ','An informal name with no agreed wavelength or particle type.'],
  ['electric-ray','electric rays','Elʳ','Here used as an informal label for emissions from electrical discharges.'],
  ['discharge-ray','discharge rays','Dsʳ','A broad label for emissions associated with electrical discharges.'],
  ['gifford-ray','gifford rays','Giʳ','An unverified eponym with no established radiation category.'],
  ['biometric-ray','biometric rays','Bmʳ','An unofficial expression with no established radiation category.'],
  ['magnetic-ray','magnetic rays','Mgʳ','An ambiguous label without a specific wavelength or particle type.'],
  ['diacathodic-ray','diacathodic rays','Diʳ','Obscure terminology associated with cathode rays. Its scope is uncertain.'],
  ['paracathodic-ray','paracathodic rays','Paʳ','Obscure terminology associated with discharge tubes. Its scope is uncertain.'],
  ['magnesium-ray','magnesium rays','Mgˡ','A descriptive name for light from burning magnesium.',[],0],
  ['phosphorus-ray','phosphorus rays','Pˡ','Informal description of light associated with phosphorus.',[],0],
  ['firefly-ray','firefly rays','Ff','An informal name for the light from firefly bioluminescence.',[],0],
  ['platinum-ray','platinum rays','Ptʳ','An informal example with no fixed spectral meaning.'],
]);

// https://www.aps.org/apsnews/2007/08/robert-wood-debunks-nrays
// https://phsc.ca/camera/wp-content/uploads/2019/07/Encyclopedia-of-19th-Century-Photography.pdf#page=1558
// https://www.nature.com/articles/1401007c0
group('Disproven rays',[
  ['n-ray','n-rays','Nr','Blondlot’s proposed radiation. Controlled tests exposed the reported effect as an illusion.',['n ray','n-ray','nancy rays']],
  ['blondlot-ray','blondlot rays','Blʳ','Another name for the discredited N-rays.'],
  ['charpentier-ray','charpentier rays','Chᶰ','Informal name for claims of N-rays from living tissue. The claims failed verification.'],
  ['n1-ray','n₁-rays','N₁','A proposed second kind of N-rays, part of the same discredited theory.',['n1-rays','n-1 rays','n₁ rays']],
  ['le-bon-black-ray',"le bon's black rays",'LB','A rejected claim that black rays were a distinct kind of radiation.',['le bon’s black rays','le bon black rays','gustave le bon']],
]);
// https://jamanetwork.com/journals/jama/article-abstract/463702
// https://journals.sagepub.com/doi/10.1177/030631277600600303
group('Speculative rays',[
  ['i-ray','i-rays','Iʳ','A proposed radiation discussed alongside N-rays in 1904. The claim remains unverified.'],
  ['j-ray','j-rays','Jʳ','A historical proposal for a series of X-rays beyond the K series, later abandoned.',['J series','Barkla rays','J phenomenon']],
  ['odic-ray','odic rays','Od','Associated with the proposed odic force. No such physical force is established.',['od rays','odic force']],
  ['vital-ray','vital rays','Vt','A speculative vitalist label with no established physical counterpart.'],
  ['mitogenetic-ray','mitogenetic rays','Mtʳ','Historical claim that weak emissions could induce cell division. The claimed effect is disputed.',['gurwitsch rays','mitogenetic radiation']],
  ['orgone-ray','orgone rays','Orʳ','An unofficial label for the unverified concept of orgone energy.',['orgone radiation']],
  ['scalar-ray','scalar rays','Scʳ','An unofficial term for speculative radiation claims. It has no defined wavelength.',['scalar radiation']],
]);

// https://goldbook.iupac.org/terms/view/C00985
// https://physics.nist.gov/PhysRefData/XrayTrans/Html/search.html
group('X-ray radiation',[
  ['secondary-x-ray','secondary x-rays','X₂','X-rays produced when primary radiation interacts with matter.',[],0],
  ['characteristic-x-ray','characteristic x-rays','Xᶜ','X-rays with energies characteristic of a particular element.',['characteristic radiations','characteristic radiation'],0],
  ['fluorescent-x-ray','fluorescent x-rays','XF','X-rays emitted after excitation by incident radiation.',['x-ray fluorescence','XRF'],0],
  ['scattered-x-ray','scattered x-rays','Xₛ','X-rays redirected through interactions with matter.',[],0],
  ['soft-x-ray','soft x-rays','sX','The lower-energy portion of the X-ray spectrum.',[],0],
  ['hard-x-ray','hard x-rays','hX','The higher-energy portion of the X-ray spectrum.',[],0],
  ['k-series-x-ray','k-series x-rays','Xᴋ','Characteristic X-rays emitted as a vacancy in the K shell is filled.',['K-shell X-rays'],0],
  ['k-alpha-x-ray','k-alpha x-rays','Kα','Characteristic emission from an L to K shell transition.',['Kα rays','K alpha rays'],0],
  ['k-beta-x-ray','k-beta x-rays','Kβ','A group of characteristic K lines including M to K shell transitions.',['Kβ rays','K beta rays'],0],
  ['l-series-x-ray','l-series x-rays','Xʟ','Characteristic X-rays associated with filling vacancies in the L shell.',['L-shell X-rays'],0],
  ['m-series-x-ray','m-series x-rays','Xᴍ','Characteristic X-rays associated with filling vacancies in the M shell.',['M-shell X-rays'],0],
]);

// https://science.nasa.gov/ems/07_infraredwaves/
// https://science.nasa.gov/ems/10_ultravioletwaves/
// https://www.weather.gov/media/chs/newsletters/StormCourier_2010.pdf#page=6
group('Light and optics',[
  ['actinic-ray','actinic rays','Acʳ','Light capable of driving a photochemical change.',['actinic waves','actinic radiation'],0],
  ['heat-ray','heat rays','Ht','Traditional term for radiant heat, often infrared light.',['radiant heat'],0],
  ['thermal-ray','thermal rays','Th','Electromagnetic radiation associated with an object’s temperature.',['thermal radiation'],0],
  ['black-light','black light','BL','A common name for long-wave ultraviolet light, often with some visible violet light.',['blacklight'],0],
  ['luminous-fluorescence','fluorescent rays','Flʳ','Light emitted by fluorescence.',['fluorescence radiations','fluorescence radiation'],0],
  ['phosphorescent-ray','phosphorescent rays','Phʳ','Light from phosphorescence, which can persist after excitation ends.',[],0],
  ['terahertz-ray','terahertz radiation','THz','Radiation between the microwave and infrared regions.',['T-rays','T ray','terahertz rays','terahertz waves'],0],
  ['near-infrared','near-infrared light','NIR','Infrared light near the red end of visible light.',['near infrared rays','near IR'],0],
  ['mid-infrared','mid-infrared light','MIR','Light in the middle part of the infrared range.',['mid infrared rays','middle infrared light'],0],
  ['far-infrared','far-infrared light','FIR','Light in the long-wavelength part of the infrared range.',['far infrared rays'],0],
  ['near-uv','near-ultraviolet light','NUV','Ultraviolet light near the violet end of the visible spectrum.',['near UV','near ultraviolet rays'],0],
  ['far-uv','far-ultraviolet light','FUV','Short-wavelength ultraviolet radiation.',['far UV','far ultraviolet rays'],0],
  ['extreme-uv','extreme ultraviolet light','EUV','Very short-wavelength ultraviolet radiation bordering soft X-rays.',['extreme UV','XUV','extreme ultraviolet rays'],0],
  ['uv-a','ultraviolet a','UVA','Long-wave ultraviolet light.',['UVA rays','UV-A light','ultraviolet A rays'],0],
  ['uv-b','ultraviolet b','UVB','Medium-wave ultraviolet light.',['UVB rays','UV-B light','ultraviolet B rays'],0],
  ['uv-c','ultraviolet c','UVC','Short-wave ultraviolet light.',['UVC rays','UV-C light','ultraviolet C rays'],0],
  ['crepuscular-ray','crepuscular rays','Crʳ','Sunbeams that appear to fan out from behind clouds.',['sunbeams','god rays','twilight rays'],0],
  ['anticrepuscular-ray','anticrepuscular rays','ACʳ','Sunbeams that seem to meet opposite the Sun.',['antisolar rays','anti-crepuscular rays'],0],
  ['ordinary-optical-ray','ordinary ray','oʳ','One of the two rays in a uniaxial birefringent material.',['ordinary rays','o-ray'],0],
  ['extraordinary-optical-ray','extraordinary ray','eʳ','The ray whose effective refractive index varies with direction in a uniaxial crystal.',['extraordinary rays','e-ray'],0],
  ['evanescent-wave','evanescent wave','Ev','An optical field that decays rapidly away from a surface.',['evanescent rays','evanescent light'],0],
]);

// https://science.gsfc.nasa.gov/attic/cosmicopia.gsfc.nasa.gov/cosmic.html
// https://fermi.gsfc.nasa.gov/science/eteu/tgfs/
// https://science.nasa.gov/universe/glossary/
group('Astronomy and atmosphere',[
  ['solar-ray','solar rays','S☉','Radiation from the Sun.',['solar radiation','sun rays','sunlight'],0],
  ['stellar-ray','stellar rays','S✦','Radiation from stars.',['starlight','stellar radiation'],0],
  ['galactic-cosmic-ray','galactic cosmic rays','GCR','Energetic particles from outside the solar system, within our galaxy.',['galactic cosmic radiation']],
  ['extragalactic-cosmic-ray','extragalactic cosmic rays','EG','Cosmic rays originating beyond our galaxy.'],
  ['solar-cosmic-ray','solar cosmic rays','SCR','Energetic particles from the Sun.',['solar energetic particles','SEP']],
  ['anomalous-cosmic-ray','anomalous cosmic rays','ACR','A cosmic-ray population linked to neutral interstellar atoms entering the heliosphere.'],
  ['ultra-high-energy-ray','ultra-high-energy cosmic rays','UHE','Cosmic rays at the highest measured particle energies.',['UHECR']],
  ['secondary-cosmic-ray','secondary cosmic rays','CR₂','Particles generated when cosmic rays interact with matter, such as Earth’s atmosphere.',['cosmic ray showers','air showers']],
  ['terrestrial-gamma-flash','terrestrial gamma-ray flash','TGF','A brief burst of gamma rays associated with a thunderstorm.',['terrestrial gamma-ray flashes','lightning gamma rays'],0],
  ['gamma-ray-burst','gamma-ray burst','GRB','A transient astronomical burst of gamma radiation.',['gamma ray bursts'],0],
  ['cosmic-microwave-background','cosmic microwave background','CMB','Microwave radiation left over from the early universe.',['relic radiation','cosmic background radiation'],0],
  ['cosmic-x-ray-background','cosmic x-ray background','CXB','Diffuse X-ray glow across the sky from many sources.',['x-ray background'],0],
]);
group('Radiation processes',[
  ['penetrating-ray','penetrating rays','Pnʳ','A general label for radiation that travels through matter.'],
  ['primary-ray','primary rays','R₁','Radiation coming directly from a source.',['primary radiation']],
  ['secondary-ray','secondary rays','R₂','Radiation generated by primary radiation interacting with matter.',['secondary radiation']],
  ['tertiary-ray','tertiary rays','R₃','Radiation generated by a further interaction of secondary radiation.',['tertiary radiation']],
  ['scattered-ray','scattered rays','Rₛ','Radiation whose direction has changed through an interaction.',['scattered radiation']],
  ['bremsstrahlung','bremsstrahlung','Brγ','Radiation from accelerated or decelerated charged particles, often electrons near nuclei.',['braking radiation','braking rays','continuous x-rays'],0],
  ['cherenkov-radiation','cherenkov radiation','Čγ','Light emitted when a charged particle travels faster than the phase velocity of light in a medium.',['čerenkov radiation','cerenkov radiation','cherenkov rays','cherenkov light'],0],
  ['synchrotron-radiation','synchrotron radiation','Syγ','Radiation from relativistic charged particles moving along curved paths.',['synchrotron rays','synchrotron light'],0],
  ['cyclotron-radiation','cyclotron radiation','Cyγ','Radiation from charged particles spiralling in a magnetic field.',['cyclotron rays'],0],
  ['transition-radiation','transition radiation','Trγ','Radiation produced when a charged particle crosses a boundary between different media.',[],0],
  ['annihilation-radiation','annihilation radiation','γγ','Here used for photons from electron–positron annihilation.',['annihilation rays','annihilation gamma rays'],0],
  ['raman-radiation','raman scattering','Raγ','Light scattered with an energy change due to interactions with matter.',['raman rays','raman radiation'],0],
  ['rayleigh-radiation','rayleigh scattering','Ryγ','Light scattered elastically by particles much smaller than the wavelength.',['rayleigh rays','rayleigh radiation'],0],
  ['compton-radiation','compton scattering','Coγ','A photon exchanges energy and momentum with an electron.',['compton rays','compton radiation'],0],
]);

export default rays;
