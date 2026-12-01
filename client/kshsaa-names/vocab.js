// The name game's words: the subjects, fields, nationalities, and movements a
// person can have, and how the build tool (tools/build-name-game.js) reads the
// first two out of a Wikidata description ("German mathematician and
// astronomer"). Plain data and pure functions, so the page, the build tool,
// and the tests all import it.

/** NAQT's academic categories the game covers, in menu order. */
export const CATEGORIES = ['Literature', 'History', 'Science', 'Fine Arts', 'Religion', 'Philosophy', 'Social Science'];

/**
 * Fields: what a person was. `words` are matched in a description, longest
 * phrase first. A field with `adjective: false` puts a person in its category
 * but is never offered as a round's adjective on its own. `also` adds a wider
 * field (every botanist is a biologist).
 */
export const FIELDS = {
  painter: { label: 'painter', category: 'Fine Arts', words: ['painter', 'portraitist', 'muralist', 'watercolorist', 'miniaturist'] },
  sculptor: { label: 'sculptor', category: 'Fine Arts', words: ['sculptor'] },
  architect: { label: 'architect', category: 'Fine Arts', words: ['architect'] },
  composer: { label: 'composer', category: 'Fine Arts', words: ['composer'] },
  photographer: { label: 'photographer', category: 'Fine Arts', words: ['photographer'] },
  filmmaker: { label: 'filmmaker', category: 'Fine Arts', words: ['film director', 'filmmaker', 'film maker'] },
  performer: { label: 'performer', category: 'Fine Arts', words: ['pianist', 'violinist', 'cellist', 'organist', 'harpsichordist', 'conductor', 'tenor', 'soprano', 'mezzo soprano', 'baritone', 'contralto', 'opera singer', 'operatic', 'jazz'] },
  dancer: { label: 'dancer or choreographer', category: 'Fine Arts', words: ['dancer', 'choreographer', 'ballerina', 'ballet'] },
  printmaker: { label: 'printmaker', category: 'Fine Arts', words: ['printmaker', 'engraver'], adjective: false },
  poet: { label: 'poet', category: 'Literature', words: ['poet', 'poetess'] },
  novelist: { label: 'novelist', category: 'Literature', words: ['novelist'] },
  playwright: { label: 'playwright', category: 'Literature', words: ['playwright', 'dramatist'] },
  writer: { label: 'writer', category: 'Literature', words: ['writer', 'author', 'essayist', 'short story writer', 'man of letters', 'satirist', 'literary critic', 'fabulist', 'diarist', 'memoirist', 'humorist'], adjective: false },
  physicist: { label: 'physicist', category: 'Science', words: ['physicist'] },
  chemist: { label: 'chemist', category: 'Science', words: ['chemist', 'biochemist', 'alchemist'] },
  biologist: { label: 'biologist', category: 'Science', words: ['biologist', 'microbiologist', 'geneticist', 'zoologist', 'naturalist', 'natural historian', 'entomologist', 'ornithologist', 'ecologist', 'physiologist', 'anatomist', 'embryologist', 'paleontologist', 'ethologist', 'primatologist'] },
  botanist: { label: 'botanist', category: 'Science', words: ['botanist', 'mycologist'], also: 'biologist' },
  astronomer: { label: 'astronomer', category: 'Science', words: ['astronomer', 'astrophysicist', 'cosmologist'] },
  mathematician: { label: 'mathematician', category: 'Science', words: ['mathematician', 'statistician'] },
  geologist: { label: 'earth scientist', category: 'Science', words: ['geologist', 'geophysicist', 'mineralogist', 'seismologist', 'oceanographer', 'meteorologist'] },
  physician: { label: 'physician', category: 'Science', words: ['physician', 'surgeon', 'medical doctor', 'neurologist', 'pathologist', 'immunologist', 'bacteriologist', 'epidemiologist', 'pharmacologist', 'virologist', 'medical researcher'] },
  engineer: { label: 'inventor or engineer', category: 'Science', words: ['inventor', 'engineer'] },
  computer: { label: 'computer scientist', category: 'Science', words: ['computer scientist'] },
  scientist: { label: 'scientist', category: 'Science', words: ['scientist', 'natural scientist', 'natural philosopher'], adjective: false },
  philosopher: { label: 'philosopher', category: 'Philosophy', words: ['philosopher', 'logician', 'ethicist', 'metaphysician', 'epistemologist', 'political theorist'], adjective: false },
  economist: { label: 'economist', category: 'Social Science', words: ['economist'] },
  psychologist: { label: 'psychologist', category: 'Social Science', words: ['psychologist', 'psychoanalyst', 'psychoanalysis', 'psychiatrist', 'psychotherapist'] },
  sociologist: { label: 'sociologist', category: 'Social Science', words: ['sociologist', 'social theorist'] },
  anthropologist: { label: 'anthropologist or archaeologist', category: 'Social Science', words: ['anthropologist', 'ethnologist', 'ethnographer', 'archaeologist'] },
  linguist: { label: 'linguist', category: 'Social Science', words: ['linguist', 'philologist', 'grammarian', 'lexicographer'] },
  politicalScientist: { label: 'political scientist', category: 'Social Science', words: ['political scientist'] },
  theologian: { label: 'theologian', category: 'Religion', words: ['theologian', 'church father', 'doctor of the church'] },
  pope: { label: 'pope', category: 'Religion', words: ['pope', 'antipope', 'head of the catholic church'] },
  cleric: { label: 'religious leader', category: 'Religion', words: ['religious leader', 'priest', 'bishop', 'archbishop', 'cardinal', 'rabbi', 'imam', 'missionary', 'preacher', 'protestant reformer', 'prophet', 'mystic', 'monk', 'nun', 'friar', 'abbot', 'abbess', 'saint', 'apostle', 'apostles', 'evangelist', 'guru', 'lama', 'patriarch', 'yogi', 'spiritual leader', 'spiritual master', 'spiritual teacher', 'founder of islam', 'founder of buddhism', 'founder of christianity', 'founder of zoroastrianism', 'founder of sikhism', 'founder of jainism', 'founder of taoism', 'founder of babism', 'founder of manichaeism'], adjective: false },
  ruler: { label: 'ruler', category: 'History', words: ['king', 'queen', 'emperor', 'empress', 'monarch', 'ruler', 'sultan', 'caliph', 'shah', 'tsar', 'czar', 'tsarina', 'pharaoh', 'khan', 'shogun', 'regent', 'chieftain', 'king of', 'queen of', 'grand prince', 'grand duke', 'emir', 'supreme leader'] },
  politician: {
    label: 'politician',
    category: 'History',
    words: ['politician', 'statesman', 'stateswoman', 'president', 'prime minister', 'chancellor', 'dictator', 'governor', 'senator', 'founding father', 'premier', 'chairman', 'first minister', 'party leader', 'mayor', 'first lady', 'secretary of state', 'head of state', 'foreign minister', 'minister of',
      // longer than "general", which would make Kofi Annan and Brezhnev generals
      'secretary general', 'general secretary', 'first secretary', 'foreign secretary', 'secretary of the security council',
      // the office alone, so the "United States" before it still gives the nationality
      'secretary of the treasury', 'secretary of defense', 'secretary of war', 'secretary of the navy', 'secretary of the interior',
      'secretary of commerce', 'secretary of labor', 'secretary of transportation', 'secretary of energy', 'secretary of housing',
      'secretary of agriculture', 'secretary of education', 'secretary of health', 'secretary of homeland security']
  },
  military: { label: 'military leader', category: 'History', words: ['general', 'admiral', 'military leader', 'military commander', 'commander', 'field marshal', 'soldier', 'military officer', 'officer', 'warlord', 'samurai'] },
  explorer: { label: 'explorer', category: 'History', words: ['explorer', 'navigator', 'conquistador', 'aviator', 'astronaut', 'cosmonaut', 'sailor', 'seafarer', 'privateer', 'pirate', 'buccaneer'] },
  activist: { label: 'activist or reformer', category: 'History', words: ['activist', 'abolitionist', 'suffragist', 'suffragette', 'civil rights leader', 'social reformer', 'feminist'] },
  revolutionary: { label: 'revolutionary', category: 'History', words: ['revolutionary'] },
  historian: { label: 'historian', category: 'History', words: ['historian', 'chronicler'], adjective: false }
};

/**
 * Words that say a person is famous for something outside the academic
 * categories. A description with one of these and no field above leaves the
 * person out.
 */
export const NON_ACADEMIC = [
  'actor', 'actress', 'singer', 'rapper', 'footballer', 'association football', 'soccer', 'basketball', 'baseball',
  'american football', 'ice hockey', 'hockey', 'athlete', 'sprinter', 'tennis', 'boxer', 'wrestler', 'racing driver',
  'cyclist', 'swimmer', 'golfer', 'fashion model', 'supermodel', 'television presenter', 'television personality',
  'youtuber', 'comedian', 'disc jockey', 'record producer', 'rock musician', 'rock singer', 'rock guitarist',
  'pop singer', 'pop musician', 'pop star', 'hip hop', 'drummer', 'bassist', 'guitarist', 'songwriter',
  'singer songwriter', 'music producer', 'influencer', 'streamer', 'chess player', 'poker', 'jockey', 'figure skater',
  'skier', 'gymnast', 'martial artist', 'bodybuilder', 'socialite', 'chef', 'cartoonist', 'comics', 'voice actor',
  'presenter', 'broadcaster', 'journalist', 'businessman', 'businesswoman', 'business magnate', 'entrepreneur',
  'investor', 'fashion designer', 'cricketer', 'rugby', 'musician', 'puppeteer', 'screenwriter', 'film producer',
  'television producer', 'illusionist', 'magician', 'stunt', 'stuntman', 'video game', 'game designer', 'spokesperson',
  'television host', 'talk show', 'radio presenter', 'radio host', 'podcaster', 'dj', 'animator', 'industrialist',
  'philanthropist', 'banker', 'financier', 'tycoon', 'entertainer', 'mobster', 'serial killer', 'murderer', 'model',
  'rock and roll', 'personality', 'social media', 'fitness instructor'
];

/**
 * Fame that, named first in a description, puts the academic words after it
 * in doubt: "American actor and filmmaker" is Orson Welles and Jack Nicholson
 * both. The build keeps such people only as the answer to academic questions
 * (keepsEntertainer in tools/build-name-game.js).
 */
const FIRST_FAME_OUT = new Set([
  'actor', 'actress', 'singer', 'rapper', 'footballer', 'association football', 'soccer', 'basketball', 'baseball',
  'american football', 'ice hockey', 'hockey', 'athlete', 'sprinter', 'tennis', 'boxer', 'wrestler', 'racing driver',
  'cyclist', 'swimmer', 'golfer', 'fashion model', 'supermodel', 'television presenter', 'television personality',
  'youtuber', 'comedian', 'disc jockey', 'dj', 'songwriter', 'singer songwriter', 'guitarist', 'drummer', 'bassist',
  'rock musician', 'rock singer', 'rock guitarist', 'pop singer', 'pop musician', 'pop star', 'influencer', 'streamer',
  'cricketer', 'rugby', 'voice actor', 'martial artist', 'stuntman', 'entertainer', 'figure skater', 'skier', 'gymnast',
  'bodybuilder', 'jockey', 'chess player', 'mobster', 'serial killer', 'murderer', 'record producer', 'music producer',
  'television host', 'talk show', 'rock and roll'
]);

/**
 * Nationalities as quizbowl says them. `words` are matched in a description,
 * country names too ("King of France", "president of the United States");
 * "Flemish" and "Bohemian" are what quizbowl calls those painters and writers.
 */
export const NATIONS = {
  us: { label: 'American', words: ['american', 'african american', 'native american', 'united states', 'u s', 'usa', 'new england', 'new mexico'] },
  ar: { label: 'Argentine', words: ['argentine', 'argentinian', 'argentina'] },
  au: { label: 'Australian', words: ['australian', 'australia'] },
  at: { label: 'Austrian', words: ['austrian', 'austro', 'austria'] },
  be: { label: 'Belgian or Flemish', words: ['belgian', 'flemish', 'belgium', 'flanders'] },
  bg: { label: 'Bulgarian', words: ['bulgarian', 'bulgaria'] },
  br: { label: 'Brazilian', words: ['brazilian', 'brazil'] },
  byz: { label: 'Byzantine', words: ['byzantine'] },
  ca: { label: 'Canadian', words: ['canadian', 'canada', 'british columbia'] },
  carthage: { label: 'Carthaginian', words: ['carthaginian', 'carthage'] },
  ch: { label: 'Swiss', words: ['swiss', 'switzerland'] },
  cl: { label: 'Chilean', words: ['chilean', 'chile'] },
  cn: { label: 'Chinese', words: ['chinese', 'china'] },
  co: { label: 'Colombian', words: ['colombian', 'colombia'] },
  cu: { label: 'Cuban', words: ['cuban', 'cuba'] },
  cz: { label: 'Czech or Bohemian', words: ['czech', 'bohemian', 'moravian', 'czechoslovak', 'bohemia', 'czechoslovakia'] },
  de: { label: 'German', words: ['german', 'prussian', 'bavarian', 'germany', 'prussia', 'bavaria'] },
  dk: { label: 'Danish', words: ['danish', 'denmark'] },
  eg: { label: 'Egyptian', words: ['egyptian', 'egypt'] },
  es: { label: 'Spanish', words: ['spanish', 'castilian', 'catalan', 'andalusian', 'aragonese', 'spain', 'castile', 'aragon'] },
  fi: { label: 'Finnish', words: ['finnish', 'finland'] },
  fr: { label: 'French', words: ['french', 'franco', 'france'] },
  gb: { label: 'British', words: ['british', 'english', 'scottish', 'welsh', 'anglo', 'england', 'britain', 'great britain', 'united kingdom', 'scotland', 'wales'] },
  sct: { label: 'Scottish', words: ['scottish'] },
  gr: { label: 'Greek', words: ['greek', 'athenian', 'spartan', 'greece', 'athens', 'sparta', 'macedon'] },
  hr: { label: 'Croatian', words: ['croatian', 'croatia'] },
  hu: { label: 'Hungarian', words: ['hungarian', 'hungary'] },
  ie: { label: 'Irish', words: ['irish', 'ireland'] },
  il: { label: 'Israeli', words: ['israeli', 'israel'] },
  in: { label: 'Indian', words: ['indian', 'bengali', 'mughal', 'india'] },
  ir: { label: 'Persian or Iranian', words: ['persian', 'iranian', 'persia', 'iran'] },
  is: { label: 'Icelandic', words: ['icelandic', 'iceland'] },
  it: { label: 'Italian', words: ['italian', 'florentine', 'venetian', 'genoese', 'milanese', 'neapolitan', 'sicilian', 'tuscan', 'sienese', 'bolognese', 'lombard', 'italy', 'florence', 'venice'] },
  jp: { label: 'Japanese', words: ['japanese', 'japan'] },
  kr: { label: 'Korean', words: ['korean', 'south korean', 'north korean', 'korea', 'joseon'] },
  mx: { label: 'Mexican', words: ['mexican', 'aztec', 'mexico', 'new spain'] },
  ng: { label: 'Nigerian', words: ['nigerian', 'nigeria'] },
  nl: { label: 'Dutch', words: ['dutch', 'netherlands', 'holland'] },
  no: { label: 'Norwegian', words: ['norwegian', 'norway'] },
  nz: { label: 'New Zealander', words: ['new zealand', 'new zealander'] },
  pe: { label: 'Peruvian', words: ['peruvian', 'inca', 'peru'] },
  pl: { label: 'Polish', words: ['polish', 'poland'] },
  pt: { label: 'Portuguese', words: ['portuguese', 'portugal'] },
  ro: { label: 'Romanian', words: ['romanian', 'romania'] },
  rome: { label: 'Roman', words: ['roman'] },
  rs: { label: 'Serbian', words: ['serbian', 'serbia'] },
  ru: { label: 'Russian or Soviet', words: ['russian', 'soviet', 'russia', 'soviet union', 'kievan rus', 'ussr', 'u s s r'] },
  se: { label: 'Swedish', words: ['swedish', 'sweden'] },
  tr: { label: 'Turkish or Ottoman', words: ['turkish', 'ottoman', 'turkey'] },
  ua: { label: 'Ukrainian', words: ['ukrainian', 'ukraine'] },
  arab: { label: 'Arab', words: ['arab', 'arabian'] },
  za: { label: 'South African', words: ['south african', 'south africa'] },
  ve: { label: 'Venezuelan', words: ['venezuelan', 'venezuela'] },
  ni: { label: 'Nicaraguan', words: ['nicaraguan', 'nicaragua'] },
  gt: { label: 'Guatemalan', words: ['guatemalan', 'guatemala'] },
  uy: { label: 'Uruguayan', words: ['uruguayan', 'uruguay'] },
  jm: { label: 'Jamaican', words: ['jamaican', 'jamaica'] },
  ht: { label: 'Haitian', words: ['haitian', 'haiti'] },
  lc: { label: 'Saint Lucian', words: ['saint lucian', 'saint lucia'] },
  sn: { label: 'Senegalese', words: ['senegalese', 'senegal'] },
  gh: { label: 'Ghanaian', words: ['ghanaian', 'ghana'] },
  ke: { label: 'Kenyan', words: ['kenyan', 'kenya'] },
  et: { label: 'Ethiopian', words: ['ethiopian', 'ethiopia'] },
  vn: { label: 'Vietnamese', words: ['vietnamese', 'vietnam'] },
  pk: { label: 'Pakistani', words: ['pakistani', 'pakistan'] },
  am: { label: 'Armenian', words: ['armenian', 'armenia'] },
  ge: { label: 'Georgian', words: ['georgian'] },
  lt: { label: 'Lithuanian', words: ['lithuanian', 'lithuania'] },
  lv: { label: 'Latvian', words: ['latvian', 'latvia'] },
  ee: { label: 'Estonian', words: ['estonian', 'estonia'] },
  sk: { label: 'Slovak', words: ['slovak', 'slovakia'] },
  si: { label: 'Slovenian', words: ['slovene', 'slovenian', 'slovenia'] },
  mn: { label: 'Mongol', words: ['mongol', 'mongolian', 'mongolia'] },
  // the rest rarely make a round, but without them a description's
  // "Albanian" would fall back to an Ottoman citizenship
  al: { label: 'Albanian', words: ['albanian', 'albania'] },
  ba: { label: 'Bosnian', words: ['bosnian', 'bosnia'] },
  yu: { label: 'Yugoslav', words: ['yugoslav', 'yugoslavia'] },
  by: { label: 'Belarusian', words: ['belarusian', 'belarus'] },
  md: { label: 'Moldovan', words: ['moldovan', 'moldova', 'moldavian'] },
  az: { label: 'Azerbaijani', words: ['azerbaijani', 'azerbaijan'] },
  kz: { label: 'Kazakh', words: ['kazakh', 'kazakhstan'] },
  uz: { label: 'Uzbek', words: ['uzbek', 'uzbekistan'] },
  afg: { label: 'Afghan', words: ['afghan', 'afghanistan'] },
  iq: { label: 'Iraqi', words: ['iraqi'] },
  sy: { label: 'Syrian', words: ['syrian'] },
  lb: { label: 'Lebanese', words: ['lebanese', 'lebanon'] },
  jo: { label: 'Jordanian', words: ['jordanian'] },
  ps: { label: 'Palestinian', words: ['palestinian'] },
  tn: { label: 'Tunisian', words: ['tunisian', 'tunisia'] },
  dz: { label: 'Algerian', words: ['algerian', 'algeria'] },
  ma: { label: 'Moroccan', words: ['moroccan', 'morocco'] },
  ly: { label: 'Libyan', words: ['libyan', 'libya'] },
  sd: { label: 'Sudanese', words: ['sudanese', 'sudan'] },
  so: { label: 'Somali', words: ['somali', 'somalia'] },
  cd: { label: 'Congolese', words: ['congolese', 'congo'] },
  ug: { label: 'Ugandan', words: ['ugandan', 'uganda'] },
  tz: { label: 'Tanzanian', words: ['tanzanian', 'tanzania'] },
  zw: { label: 'Zimbabwean', words: ['zimbabwean', 'zimbabwe', 'rhodesian'] },
  zm: { label: 'Zambian', words: ['zambian', 'zambia'] },
  mz: { label: 'Mozambican', words: ['mozambican', 'mozambique'] },
  ao: { label: 'Angolan', words: ['angolan', 'angola'] },
  ml: { label: 'Malian', words: ['malian'] },
  ci: { label: 'Ivorian', words: ['ivorian'] },
  cm: { label: 'Cameroonian', words: ['cameroonian', 'cameroon'] },
  th: { label: 'Thai', words: ['thai', 'siamese', 'thailand', 'siam'] },
  mm: { label: 'Burmese', words: ['burmese', 'myanmar', 'burma'] },
  kh: { label: 'Cambodian', words: ['cambodian', 'khmer', 'cambodia'] },
  my: { label: 'Malaysian', words: ['malaysian', 'malaysia'] },
  sg: { label: 'Singaporean', words: ['singaporean', 'singapore'] },
  id: { label: 'Indonesian', words: ['indonesian', 'indonesia', 'javanese'] },
  ph: { label: 'Filipino', words: ['filipino', 'philippine', 'philippines'] },
  lk: { label: 'Sri Lankan', words: ['sri lankan', 'sri lanka', 'sinhalese'] },
  bd: { label: 'Bangladeshi', words: ['bangladeshi', 'bangladesh'] },
  np: { label: 'Nepali', words: ['nepali', 'nepalese', 'nepal'] },
  tw: { label: 'Taiwanese', words: ['taiwanese'] },
  bol: { label: 'Bolivian', words: ['bolivian', 'bolivia'] },
  ec: { label: 'Ecuadorian', words: ['ecuadorian', 'ecuador'] },
  py: { label: 'Paraguayan', words: ['paraguayan', 'paraguay'] },
  cr: { label: 'Costa Rican', words: ['costa rican', 'costa rica'] },
  pa: { label: 'Panamanian', words: ['panamanian'] },
  sv: { label: 'Salvadoran', words: ['salvadoran', 'el salvador'] },
  hn: { label: 'Honduran', words: ['honduran', 'honduras'] },
  pr: { label: 'Puerto Rican', words: ['puerto rican', 'puerto rico'] },
  tt: { label: 'Trinidadian', words: ['trinidadian', 'trinidad'] },
  lu: { label: 'Luxembourgish', words: ['luxembourgish', 'luxembourg'] },
  mt: { label: 'Maltese', words: ['maltese', 'malta'] },
  cy: { label: 'Cypriot', words: ['cypriot', 'cyprus'] }
};

/**
 * Words that cancel a nationality word: "Roman Catholic", "French-language",
 * "Holy Roman Emperor", "American Indian" (an American). "Greek Orthodox" is
 * still Greek.
 */
const NOT_A_NATION_AFTER = { roman: ['catholic'], french: ['language'], german: ['language'], english: ['language'], spanish: ['language'], greek: ['language'], arab: ['world'], indian: ['ocean'] };
const NOT_A_NATION_BEFORE = { indian: ['american'], roman: ['holy'] };

/**
 * Movements, from Wikidata's "movement" (P135) labels and from descriptions
 * ("Italian Renaissance mathematician"). The first pattern that matches names
 * the movement, so the narrow ones come first.
 */
export const MOVEMENTS = [
  ['Harlem Renaissance', /harlem renaissance/],
  ['Dutch Golden Age', /dutch golden age/],
  ['Post-Impressionism', /post-?impressionis/],
  ['Impressionism', /impressionis/],
  ['Abstract Expressionism', /abstract expressionis/],
  ['Expressionism', /expressionis/],
  ['Neoclassicism', /neoclassic/],
  ['Romanticism', /romantic/],
  ['Baroque', /baroque/],
  ['Renaissance', /renaissance/],
  ['Mannerism', /manneris/],
  ['Rococo', /rococo/],
  ['Classical period (music)', /^classical period/],
  ['Realism', /^realism|^(literary )?realism$/],
  ['Naturalism', /naturalism/],
  ['Surrealism', /surreal/],
  ['Cubism', /cubis/],
  ['Dada', /dada/],
  ['Futurism', /futuris/],
  ['Fauvism', /fauvis/],
  ['Symbolism', /symbolis/],
  ['Art Nouveau', /art nouveau|jugendstil/],
  ['Vienna Secession', /vienna secession/],
  ['Pre-Raphaelites', /pre-?raphaelite/],
  ['Pop art', /pop art/],
  ['Bauhaus', /bauhaus/],
  ['De Stijl', /de stijl/],
  ['Minimalism', /minimalis/],
  ['Hudson River School', /hudson river/],
  ['Modernism', /modernis/],
  ['Postmodernism', /postmodern/],
  ['Existentialism', /existential/],
  ['Transcendentalism', /transcendentalis/],
  ['Enlightenment', /enlightenment/],
  ['Sturm und Drang', /sturm und drang/],
  ['Weimar Classicism', /weimar classicism/],
  ['Stoicism', /stoic/],
  ['Empiricism', /empiricis/],
  ['Rationalism', /rationalis/],
  ['German idealism', /german idealis/],
  ['Utilitarianism', /utilitarian/],
  ['Analytic philosophy', /analytic(al)? philosoph/],
  ['Pre-Socratics', /pre-?socratic/],
  ['Cynicism', /\bcynic/],
  ['Epicureanism', /epicurean/],
  ['Sophists', /\bsophist\b|\bsophists\b/],
  ['Elizabethan', /elizabethan/],
  ['Jacobean', /jacobean/],
  ['Bloomsbury Group', /bloomsbury/],
  ['Phenomenology', /phenomenolog/],
  ['Scholasticism', /scholastic/],
  ['Neoplatonism', /neoplaton/],
  ['Pragmatism', /pragmatis/],
  ['Structuralism', /structuralis/],
  ['Marxism', /marxis/],
  ['Humanism', /humanis/],
  ['Reformation', /reformation/],
  ['Beat Generation', /beat generation/],
  ['Lost Generation', /lost generation/],
  ['Imagism', /imagis/],
  ['Metaphysical poets', /metaphysical poet/],
  ['Second Viennese School', /second viennese|twelve-tone|serialism/]
];

/** A description or name made comparable: lowercase, no accents, letters and spaces only. */
export function plain (text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

// every phrase of every table, longest first, so "film director" beats "director"
function phraseIndex (table) {
  const phrases = [];
  for (const [code, entry] of Object.entries(table)) {
    for (const word of entry.words) { phrases.push({ code, tokens: word.split(' ') }); }
  }
  return phrases.sort((a, b) => b.tokens.length - a.tokens.length);
}

const FIELD_PHRASES = phraseIndex(FIELDS);
const NATION_PHRASES = phraseIndex(NATIONS);
const NON_ACADEMIC_PHRASES = NON_ACADEMIC.map(word => ({ tokens: plain(word).split(' ') })).sort((a, b) => b.tokens.length - a.tokens.length);

function matchAt (tokens, i, phrases) {
  return phrases.find(phrase => phrase.tokens.every((token, j) => tokens[i + j] === token));
}

/**
 * What a Wikidata description says about a person: nationalities in order,
 * their first two fields (with any field those imply), whether it names any
 * non-academic work, and whether the first fame it names is entertainment or
 * sport ("American actor and filmmaker"), which puts the rest in doubt.
 * @param {string} description
 * @returns {{ nations: string[], fields: string[], nonAcademic: boolean, entertainer: boolean }}
 */
export function readDescription (description) {
  const tokens = plain(description).split(' ').filter(Boolean);
  const nations = [];
  const fields = [];
  let nonAcademic = false;
  let first = null; // the first kind of fame named: 'field', 'out' (FIRST_FAME_OUT), or 'other'
  for (let i = 0; i < tokens.length; i++) {
    const nation = matchAt(tokens, i, NATION_PHRASES);
    const field = matchAt(tokens, i, FIELD_PHRASES);
    // the longer phrase wins: a "Saint Lucian poet" is no saint
    if (field && !(nation && nation.tokens.length > field.tokens.length)) {
      if (!fields.includes(field.code) && fields.length < 2) { fields.push(field.code); }
      first ??= 'field';
      i += field.tokens.length - 1;
      continue;
    }
    if (nation) {
      const last = nation.tokens[nation.tokens.length - 1];
      const next = tokens[i + nation.tokens.length];
      const before = tokens[i - 1];
      const cancelled = (NOT_A_NATION_AFTER[last] ?? []).includes(next) || (NOT_A_NATION_BEFORE[last] ?? []).includes(before);
      if (!cancelled) {
        for (const code of nation.code === 'gb' && (last === 'scottish' || last === 'scotland') ? ['gb', 'sct'] : [nation.code]) {
          if (!nations.includes(code)) { nations.push(code); }
        }
      }
      i += nation.tokens.length - 1;
      continue;
    }
    const other = matchAt(tokens, i, NON_ACADEMIC_PHRASES);
    if (other) {
      nonAcademic = true;
      first ??= FIRST_FAME_OUT.has(other.tokens.join(' ')) ? 'out' : 'other';
      i += other.tokens.length - 1;
    }
  }
  for (const code of [...fields]) {
    const wider = FIELDS[code].also;
    if (wider && !fields.includes(wider)) { fields.push(wider); }
  }
  return { nations, fields, nonAcademic, entertainer: first === 'out' };
}

/**
 * The movements a set of Wikidata movement labels comes to.
 * @param {string[]} labels
 * @returns {string[]}
 */
export function movementsOf (labels) {
  const found = [];
  for (const label of labels) {
    const text = String(label).toLowerCase();
    const movement = MOVEMENTS.find(([, pattern]) => pattern.test(text));
    if (movement && !found.includes(movement[0])) { found.push(movement[0]); }
  }
  return found;
}

/**
 * Countries and historical states, as Wikidata labels a citizenship or a
 * birthplace's country, and the nationality each means. The first pattern
 * that matches wins, so the narrow ones come first ("Spanish Netherlands" is
 * Flemish, "New Spain" is Mexican). The Holy Roman Empire says nothing.
 */
const PLACES = [
  [/holy roman empire|francia/, []],
  [/new spain/, ['mx']],
  [/british raj|mughal/, ['in']],
  [/spanish netherlands|austrian netherlands|habsburg netherlands|burgundian netherlands|belgium|flanders|brabant|bishopric of liege|prince-bishopric of liege/, ['be']],
  // other united kingdoms, before Britain's
  [/united kingdom of israel/, ['il']],
  [/united kingdom of the netherlands/, ['nl']],
  [/united kingdom of portugal/, ['pt']],
  [/united kingdom|great britain|england|scotland|wales|british/, ['gb']],
  [/ireland|irish/, ['ie']],
  [/united states|thirteen colonies|confederate states/, ['us']],
  [/austria|cisleithania|habsburg/, ['at']],
  [/hungary/, ['hu']],
  [/bohemia|czech|moravia/, ['cz']],
  [/germany|german|prussia|bavaria|saxony|wurttemberg|hanover|hesse|weimar republic|brandenburg|palatinate|electorate of|free city of|saxe-|mecklenburg|baden|holstein|westphalia|cologne|mainz|trier|nassau|oldenburg|brunswick/, ['de']],
  [/netherlands|dutch republic|holland|batavian/, ['nl']],
  [/france|french|burgundy/, ['fr']],
  [/italy|italian|florence|venice|tuscany|papal states|naples|sicily|milan|genoa|sardinia|modena|parma|mantua|ferrara|siena|lucca|urbino/, ['it']],
  [/spain|castile|aragon|spanish|navarre|catalonia|al-andalus|cordoba/, ['es']],
  [/portugal/, ['pt']],
  [/soviet union|russia|muscovy|novgorod/, ['ru']],
  [/ukraine/, ['ua']],
  [/poland|polish/, ['pl']],
  [/denmark/, ['dk']],
  [/sweden/, ['se']],
  [/norway/, ['no']],
  [/finland/, ['fi']],
  [/iceland/, ['is']],
  [/switzerland|swiss/, ['ch']],
  [/byzantine/, ['byz']],
  [/roman empire|roman republic|ancient rome|roman kingdom/, ['rome']],
  [/greece|athens|sparta|macedon|thebes|corinth|syracuse|ptolemaic|seleucid/, ['gr']],
  [/ottoman|turkey/, ['tr']],
  [/china|qing|ming dynasty|song dynasty|tang dynasty|han dynasty|yuan dynasty|zhou dynasty|taiwan/, ['cn']],
  [/japan/, ['jp']],
  [/korea|joseon|goryeo/, ['kr']],
  [/india|maratha|delhi sultanate/, ['in']],
  [/pakistan/, ['pk']],
  [/iran|persia|safavid|achaemenid|sasanian|qajar|parthian/, ['ir']],
  [/egypt/, ['eg']],
  [/mexico/, ['mx']],
  [/brazil/, ['br']],
  [/argentin/, ['ar']],
  [/chile/, ['cl']],
  [/peru/, ['pe']],
  [/colombia/, ['co']],
  [/cuba/, ['cu']],
  [/canada/, ['ca']],
  [/australia/, ['au']],
  [/new zealand/, ['nz']],
  [/south africa/, ['za']],
  [/nigeria/, ['ng']],
  [/serbia/, ['rs']],
  [/croatia/, ['hr']],
  [/romania/, ['ro']],
  [/bulgaria/, ['bg']],
  [/israel/, ['il']],
  [/armenia/, ['am']],
  [/lithuania/, ['lt']],
  [/latvia/, ['lv']],
  [/estonia/, ['ee']],
  [/slovakia/, ['sk']],
  [/slovenia/, ['si']],
  [/mongol/, ['mn']],
  [/venezuela/, ['ve']],
  [/uruguay/, ['uy']],
  [/guatemala/, ['gt']],
  [/nicaragua/, ['ni']],
  [/jamaica/, ['jm']],
  [/haiti/, ['ht']],
  [/saint lucia/, ['lc']],
  [/senegal/, ['sn']],
  [/ghana/, ['gh']],
  [/kenya/, ['ke']],
  [/ethiopia/, ['et']],
  [/vietnam/, ['vn']],
  [/carthage/, ['carthage']],
  [/kievan rus/, ['ru']],
  [/assyria|babylon|sumer|akkad/, []],
  [/abbasid|umayyad|rashidun|caliphate|saudi arabia|\biraq\b|\bsyria\b/, ['arab']]
];

/**
 * The nationality a Wikidata place label means, if any.
 * @param {string} label - a citizenship, or a birthplace's country
 * @returns {string[]} nation codes
 */
export function nationsOfPlace (label) {
  const text = plain(label);
  const raw = String(label).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const place = PLACES.find(([pattern]) => pattern.test(raw) || pattern.test(text));
  return place ? place[1] : [];
}

/** The categories a person's fields put them in, in CATEGORIES order. */
export function categoriesOf (fields) {
  const categories = new Set(fields.map(code => FIELDS[code]?.category).filter(Boolean));
  return CATEGORIES.filter(category => categories.has(category));
}
