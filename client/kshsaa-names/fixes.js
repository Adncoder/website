// Hand fixes to the name game's people, by Wikidata id, for wherever
// Wikidata or the build's reading of it is wrong.
//
// - `key`: the name to count someone's questions by, when quizbowl calls them
//   something other than their family name ("Dante", not "Alighieri"). Only
//   the build tool (tools/build-name-game.js) reads it, so rebuild after
//   changing one.
// - `keep: true`: keep an actor, singer, or athlete the build would leave out
//   for being the answer to too few academic questions. Also build-only.
// - Everything else the page lays over people.js as it loads, so no rebuild:
//   `nations` and `fields` (space-separated codes from vocab.js),
//   `movements` ('|'-separated), `born`, `died`, `hint` ('ancient' or
//   'medieval', for someone with no dates), `forms` ('|'-separated extra names
//   that count), or `drop: true` to leave someone out.

export const FIXES = {
  Q1067: { key: 'Dante' },
  Q307: { key: 'Galileo' },
  Q762: { key: 'Leonardo', forms: 'Leonardo|da Vinci' },
  // "reputed author of the Iliad and the Odyssey", with no dates
  Q6691: { nations: 'gr', hint: 'ancient' },
  // "Queen of England and Ireland": English, for quizbowl
  Q7207: { nations: 'gb' },
  // "Nobel" is nearly always the prize, not the man
  Q23810: { key: 'Alfred Nobel' },
  // "led the Israelites out of Egypt" made him Egyptian
  Q9077: { nations: '', hint: 'ancient' },
  // Claude Michel, the sculptor everyone calls Clodion
  Q2979538: { key: 'Clodion', forms: 'Clodion' },
  // the name and numeral questions use, though other rulers share it
  Q102140: { key: 'Henry II' }, // of England, Becket's king
  Q185126: { key: 'Mithridates VI' },
  // the name questions use, where the title's is longer or another's
  Q43063: { key: 'Franz Ferdinand' },
  Q166092: { key: 'Cavour' },
  Q60429: { key: 'Raman' },
  Q44091: { key: 'Saint Dominic' },
  Q133060: { key: 'Barents' },
  Q310146: { key: "Charles d'Orléans" },
  // the last word is mostly something else: Santo Domingo, the Island of
  // Doctor Moreau, Santa Cruz
  Q130853: { key: 'Plácido Domingo' },
  Q203828: { key: 'Gustave Moreau' },
  Q183074: { key: 'Juana Inés de la Cruz' },

  // Actors first, but asked as filmmakers and writers: two answers each, in
  // film and literature questions, against the build's three.
  Q271967: { keep: true }, // Greta Gerwig
  Q55407: { keep: true }, // Raj Kapoor
  Q311068: { keep: true }, // Wallace Shawn, playwright
  Q272088: { keep: true }, // Anita Loos, Gentlemen Prefer Blondes

  // Stars the questions ask about as stars, not as what their descriptions
  // add: they would score as rare filmmakers, writers, or activists.
  Q39792: { drop: true }, // Jack Nicholson
  Q40026: { drop: true }, // Sylvester Stallone
  Q131324: { drop: true }, // Janet Jackson, a "dancer"
  Q4109: { drop: true }, // Chris Rock
  Q16397: { drop: true }, // Bruce Lee
  Q55800: { drop: true }, // Oprah Winfrey, a "writer"
  Q211987: { drop: true }, // Jon Stewart
  Q36268: { drop: true }, // Brigitte Bardot
  Q106275: { drop: true }, // Juliette Binoche, a "dancer"
  // the answers counted for them are someone else's
  Q488603: { drop: true }, // Scott Walker the singer: the questions are the governor
  Q537190: { drop: true }, // David Keith: the questions are David Keith Lynch
  // athletes from before records, which keepsEntertainer keeps for performers
  Q313443: { drop: true }, // Alfréd Hajós, swimmer
  Q76558: { drop: true }, // Siegbert Tarrasch, chess player
  // legends, not people, filed under the wrong field
  Q743170: { drop: true }, // Hua Mulan, a "poet"
  Q188044: { drop: true }, // Merlin, a "religious leader"
  // famous for no academic field: the build gave them one from Wikidata's list
  Q3218882: { drop: true }, // Larry Fink, CEO of BlackRock, a "politician"
  Q230677: { drop: true }, // Madame du Barry, a "performer"
  Q463653: { drop: true }, // Marie-Thérèse Walter, Picasso's model, a "painter"
  Q271543: { drop: true }, // Effie Gray, Millais's wife and model, a "painter"
  Q426999: { drop: true }, // Frances Bean Cobain, a "painter"
  Q345231: { drop: true }, // Evel Knievel, a "painter"
  Q76433: { drop: true }, // Eva Braun, a "photographer"
  Q57214: { drop: true }, // Traudl Junge, Hitler's secretary, a "painter"
  Q75789: { drop: true }, // Cosima Wagner, a "composer"
  Q437559: { drop: true }, // Armand Van Helden, DJ
  Q68543: { drop: true }, // Clarence Clemons, rock saxophonist
  Q501296: { drop: true }, // Andrew Fletcher of Depeche Mode
  Q352460: { drop: true }, // Todd McFarlane, comics, a "sculptor"
  Q208582: { drop: true }, // Akira Toriyama, manga, a "filmmaker"
  Q57155: { drop: true }, // Adolf Anderssen, chess champion, a "mathematician"
  Q506649: { drop: true }, // Masaaki Hatsumi, martial artist, a "painter"
  Q76918: { drop: true }, // Johann Georg Faust, magician, a "chemist"

  // Fields the description put wrong, or a general word filled from
  // Wikidata's occupations
  Q207478: { fields: 'psychologist' }, // Alfred Binet: "inventor of the first usable intelligence test"
  Q1470: { fields: 'painter printmaker' }, // M. C. Escher, a "graphic artist"
  Q633: { fields: 'composer' }, // Neil Young: "singer, songwriter and filmmaker"
  Q157191: { fields: 'performer' }, // Marcel Marceau: "mime artist" made him a painter
  Q337325: { fields: 'mathematician' }, // Sam Loyd: "chess composer" made him a composer
  Q172248: { fields: 'politician' }, // Marcus Junius Brutus, a "poet and philosopher"
  Q80823: { fields: 'ruler' }, // Anne Boleyn, a "composer"
  Q721295: { fields: 'ruler' }, // Jezebel, queen of Israel
  Q209152: { fields: 'politician cleric' }, // William Penn, founder of Pennsylvania, Quaker
  Q180123: { fields: 'cleric' }, // Fatima, a "poet"
  Q4730963: { fields: 'cleric' }, // Aisha, a "poet"
  Q1111386: { fields: 'politician architect' }, // Robert Moses, urban planner
  Q191798: { fields: 'politician architect' }, // Georges-Eugène Haussmann, urban planner
  Q228564: { fields: 'philosopher' }, // Aspasia, a "politician"
  Q78512: { fields: 'physician psychologist' }, // Hans Asperger, pediatrician
  Q558104: { fields: 'anthropologist' }, // Alan Lomax, folklorist, a "composer"
  Q439245: { fields: 'computer psychologist' }, // Allen Newell, a "physicist"
  Q315000: { fields: 'historian writer poet' }, // Jean Froissart, chronicler
  Q373097: { fields: 'astronomer geologist' }, // John Michell, "English philosopher"
  Q94608: { fields: 'writer' }, // William Caxton, printer and translator, a "linguist"
  Q184267: { fields: 'politician' }, // Andrei Gromyko, "Soviet diplomat", an "economist"
  Q312469: { fields: 'politician' }, // Alexander Yakovlev, "Soviet diplomat", an "economist"
  Q160499: { fields: 'politician cleric' }, // Talleyrand, "French diplomat", a "writer"
  Q200947: { fields: 'explorer anthropologist' }, // Ahmad ibn Fadlan, traveller
  Q216092: { fields: 'activist writer poet' }, // Louise Michel, anarchist
  Q250545: { fields: 'filmmaker' }, // Baz Luhrmann, a "writer"
  Q159700: { fields: 'politician economist' }, // Jean Monnet: "architect of European unity"
  Q76543: { fields: 'revolutionary writer' }, // Ulrike Meinhof
  Q275013: { fields: 'anthropologist politician' }, // Austen Henry Layard, who dug up Nineveh
  Q436738: { fields: 'poet playwright' }, // Gian Giorgio Trissino, a "philosopher"
  Q180339: { fields: 'explorer anthropologist' }, // Giovanni Battista Belzoni, a "novelist"
  Q78484: { fields: 'philosopher' }, // Rudolf Steiner, an "activist"
  Q49086: { fields: 'activist' }, // Simon Wiesenthal, Nazi hunter, an "architect"
  Q4510: { fields: 'poet composer' }, // Bertran de Born, troubadour
  Q599838: { fields: 'cleric' }, // Budai, Buddhist monk, a "poet and philosopher"
  Q684978: { fields: 'writer' }, // Clive Bell, art critic, a "painter"
  Q677769: { fields: 'sociologist' }, // Gilberto Freyre, a "politician"
  Q816459: { fields: 'physician politician' }, // Ben Carson, neurosurgeon
  Q455072: { fields: 'activist' }, // Kate Sheppard, suffragist, an "economist"
  Q60758: { fields: 'anthropologist architect' }, // Ludwig Borchardt, Egyptologist
  Q335080: { fields: 'filmmaker' }, // Makoto Shinkai, anime director, a "novelist"
  Q207660: { fields: 'composer military' }, // Rouget de Lisle, La Marseillaise
  Q983654: { fields: 'politician' }, // Sergei Naryshkin, an "economist"
  Q252041: { fields: 'engineer' }, // Wolfgang von Kempelen, the Mechanical Turk
  Q467395: { fields: 'cleric' }, // Daisaku Ikeda, Buddhist leader, a "philosopher"
  Q704378: { fields: 'filmmaker' }, // Emmanuel Lubezki, cinematographer, a "painter"
  Q310158: { fields: 'politician' }, // Palmiro Togliatti, a "philosopher"
  Q152923: { fields: 'ruler' }, // Rudolf, Crown Prince of Austria, a "biologist"
  Q27764: { fields: 'revolutionary politician' }, // Saint-Just
  Q123939: { fields: 'politician' }, // Alain Berset, an "economist"
  Q188954: { fields: 'computer' }, // Eric S. Raymond, programmer, an "anthropologist"
  Q367132: { fields: 'politician economist' }, // Francesco Saverio Nitti, prime minister
  Q177059: { fields: 'cleric painter' }, // Hakuin Ekaku, Zen master
  Q649627: { fields: 'anthropologist historian' }, // Julio Caro Baroja, a "painter"
  Q378036: { fields: 'revolutionary' }, // Li Dazhao, a "philosopher"
  Q53039: { fields: 'filmmaker writer' }, // Lina Wertmüller: "film writer and director"
  Q421675: { fields: 'filmmaker engineer' }, // Louis Le Prince, cinema pioneer, a "chemist"
  Q269002: { fields: 'anthropologist' }, // Tatiana Proskouriakoff, Mayanist, an "architect"
  Q167846: { fields: 'ruler', nations: 'arab' }, // Zayed bin Sultan, Sheikh of Abu Dhabi, a "poet"
  Q29297: { fields: 'geologist' }, // Carl Ritter, geographer, a "botanist"
  Q120411: { fields: 'cleric' }, // Inayat Khan, Sufi teacher
  Q2734012: { fields: 'anthropologist printmaker' }, // Comte de Caylus, antiquarian
  Q335112: { fields: 'philosopher' }, // 3rd Earl of Shaftesbury, a "politician"
  Q316045: { fields: 'writer' }, // Georg Brandes, critic
  Q379964: { fields: 'ruler poet' }, // Nezahualcóyotl
  Q46809: { fields: 'politician revolutionary' }, // Raúl Castro
  Q263725: { fields: 'economist politician' }, // Janet Yellen
  Q36620: { fields: 'astronomer' }, // Tycho Brahe: "and alchemist" made him a chemist
  Q80956: { fields: 'chemist physicist' }, // Svante Arrhenius, "astronomer, chemist and physicist"
  Q273849: { fields: 'architect' }, // André Le Nôtre: "gardener of King Louis XIV" made him a ruler
  Q44838: { fields: 'explorer' }, // Martin Behaim: "geographer to the King of Portugal"
  Q191039: { fields: 'military' }, // Germanicus, general, never emperor
  Q2268637: { drop: true }, // Princess Christina of Sweden: her questions are Queen Christina's
  Q8409: { nations: 'gr' }, // Alexander the Great: "conqueror of Achaemenid Persia" made him Persian
  Q81422: { nations: '' }, // Noah, an "Arab"
  // Assyrians and Babylonians, "Arabs" by a birthplace in modern Iraq
  Q36359: { nations: '' }, // Hammurabi
  Q171191: { nations: '' }, // Ashurbanipal
  Q12591: { nations: '' }, // Nebuchadnezzar II
  Q208336: { nations: '' }, // Sargon II
  Q207140: { nations: '' }, // Sennacherib
  Q191787: { nations: '' }, // Ezra
  Q1981722: { nations: '' }, // Nahum
  Q127417: { nations: 'us' }, // Douglas MacArthur: "general in WWI, WWII and Korea"
  Q7523: { nations: 'mn cn' }, // Kublai Khan, Mongol emperor of Yuan China
  Q27695: { nations: 'za' }, // Shaka Zulu
  Q3301: { nations: 'fr' }, // Charles Martel, Frankish, a "Belgian"
  Q41866: { nations: 'byz rome' }, // Justinian I
  Q38823: { fields: 'cleric politician' }, // Ruhollah Khomeini, ayatollah
  Q30487: { fields: 'politician' }, // Mikhail Gorbachev, an "economist"
  Q76420: { fields: 'mathematician' }, // Georg Cantor: "inventor of set theory"
  Q774847: { fields: 'philosopher', hint: 'medieval' }, // Kumārila Bhaṭṭa: his description is someone else's

  // Years from the opening of the English Wikipedia article, where Wikidata's
  // differ and Wikipedia's categories or the description agree with it.
  Q75655: { born: 1601 }, // Pierre de Fermat
  Q180967: { born: 700, died: 750 }, // Ādi Shankara: Wikidata has the traditional 788-820
  Q10261: { born: -570, died: -495 }, // Pythagoras: Wikidata has no birth
  Q102822: { died: 1911 }, // Jacobus Henricus van 't Hoff
  Q180374: { born: 1929 }, // Frank Gehry
  Q193800: { died: 128 }, // Juvenal
  Q41523: { born: 46 }, // Plutarch
  Q205485: { born: 1757 }, // George Vancouver
  Q43107: { born: 244, died: 311 }, // Diocletian
  Q8778: { died: 216 }, // Galen
  Q177847: { born: 125, nations: 'sy gr' }, // Lucian of Samosata, who wrote in Greek
  Q37151: { born: -544, died: -496 }, // Sun Tzu
  Q153238: { born: 1898 }, // Leó Szilárd
  Q238960: { born: 1788, died: 1812 }, // Sacagawea
  Q313270: { born: 1885 }, // Jerome Kern
  Q128358: { born: 1360 }, // Bayezid I
  Q182874: { born: 1710, died: 1765 }, // Cao Xueqin
  Q5664: { born: 1395 }, // Fra Angelico
  Q201315: { born: 1580 }, // Francisco Quevedo
  Q354431: { died: 181 }, // Aelius Aristides
  Q174929: { born: 155, died: 220 }, // Tertullian
  Q134646: { born: 1230 }, // Boniface VIII
  Q470765: { born: 1755 }, // James Hoban
  Q311031: { born: 1290, died: 1348 }, // Andrea Pisano
  Q164797: { died: 1997 }, // Paulo Freire
  Q231300: { died: 543 }, // Scholastica
  Q461116: { born: 1300 }, // Thomas Bradwardine
  Q109598: { born: -55, died: -19 }, // Tibullus
  Q317089: { died: -314 }, // Aeschines
  Q185718: { born: 1874 }, // Alexander Kolchak
  Q150712: { born: 839 }, // Charles the Fat
  Q171001: { born: 1130 }, // Clement III
  Q860949: { born: 1435 }, // Giovanni Santi
  Q124745907: { born: 1050, nations: 'ir' }, // Hasan-i Sabbah, Persian
  Q723234: { died: 1886 }, // Henry Hobson Richardson
  Q209102: { born: 250, died: 325 }, // Lactantius
  Q312615: { born: 1490 }, // Adrian Willaert
  Q317267: { died: 1306 }, // Jacopone da Todi
  Q185073: { born: 386 }, // Nestorius
  Q234908: { died: 1209 }, // Nizami Ganjavi
  Q2066867: { died: 1586 }, // Pedro de Campaña
  Q132984: { born: 1160 }, // Shota Rustaveli
  Q47149: { died: 335 }, // Sylvester I
  Q229351: { born: 1894 }, // Tamara de Lempicka
  Q348024: { died: 1495 }, // Carlo Crivelli
  Q326403: { died: 1210 }, // Gottfried von Strassburg
  Q298071: { born: -480 }, // Hippodamus of Miletus
  Q170248: { died: 973 }, // Hrotsvitha
  Q5260: { born: null, died: 1147 }, // Jaufré Rudel: Wikidata has him born in 1000
  Q380427: { died: 217 }, // Judah ha-Nasi
  Q200977: { born: 330, died: 405 }, // Moses the Black
  Q222890: { born: 200 }, // Novatian
  Q62852: { born: 1937 }, // Ted Nelson: Wikidata has 2011
  Q1824525: { died: 1690 }, // Abraham Brueghel
  Q11133: { born: 1029 }, // al-Zarqālī
  Q601707: { born: 1688 }, // Antonio Corradini
  Q299271: { died: 438 }, // Bahram V
  Q4885605: { born: 1917 }, // Ben Enwonwu
  Q170389: { born: 1285 }, // Benedict XII
  Q103314: { born: 664 }, // Pope Constantine
  Q334457: { died: 115 }, // Dio Chrysostom
  Q173071: { born: 1060 }, // Honorius II
  Q251259: { born: 1105, nations: 'arab es' }, // Ibn Tufayl, of al-Andalus
  Q123088: { born: 1537 }, // Ismail II
  Q221522: { born: 1345 }, // John of Nepomuk
  Q172916: { born: 1215 }, // John XXI
  Q692098: { died: 1957 }, // Lasar Segall
  Q740332: { born: 1140, died: 1210 }, // Liang Kai
  Q6765578: { born: 1926 }, // Marisa Merz
  Q170859: { born: 1225 }, // Nicholas III
  Q1414249: { died: 1205 }, // Nicholas of Verdun
  Q2548030: { died: 1544 }, // Nilakantha Somayaji
  Q266637: { born: 1731 }, // Paul Sandby
  Q333534: { born: 1552 }, // Petrus Plancius: Wikidata has 1522
  Q243187: { born: 815, died: 893 }, // Photios I
  Q83198: { died: 154 }, // Pius I
  Q314275: { born: 1466 }, // Quinten Massijs
  Q469439: { born: 1642 }, // Shitao
  Q357027: { born: 373 }, // Synesius of Cyrene
  Q81647: { died: 137 }, // Telesphorus
  Q354384: { died: 405 }, // Theon of Alexandria
  Q858348: { born: 505, died: 587 }, // Varāhamihira
  Q2142351: { born: 1860 }, // Waldemar Haffkine
  Q209535: { born: 1582 }, // False Dmitriy I
  Q337126: { born: 1040 }, // Al-Bakri

  // No years, and no word in the description that dates them
  Q9181: { hint: 'ancient' }, // Abraham
  Q63070: { hint: 'ancient', fields: 'cleric' }, // Mary Magdalene, no "theologian"
  Q35811: { hint: 'ancient', nations: 'ir' }, // Zoroaster
  Q715607: { hint: 'ancient', nations: 'in' }, // Valmiki
  Q192358: { hint: 'ancient' }, // Hermes Trismegistus
  Q199461: { hint: 'ancient', nations: '' }, // Sargon of Akkad, an "Arab"
  Q103960: { hint: 'ancient' }, // Semiramis
  Q312916: { hint: 'ancient' }, // Nonnus of Panopolis
  Q232505: { hint: 'ancient' }, // Enheduanna
  Q3286634: { hint: 'ancient' }, // Theodorus of Samos
  Q949770: { hint: 'ancient' }, // Euphranor
  Q5959: { hint: 'ancient' }, // Quintus Curtius Rufus
  Q335114: { hint: 'ancient' }, // Apollos
  Q380234: { hint: 'ancient' }, // Vātsyāyana
  Q305567: { hint: 'ancient' }, // Abaris the Hyperborean
  Q59087: { hint: 'ancient' }, // Hemiunu
  Q316094: { hint: 'ancient' }, // Tyrtaeus
  Q383259: { hint: 'ancient' }, // Amenhotep, son of Hapu
  Q325026: { hint: 'ancient' }, // Anacharsis
  Q219809: { hint: 'ancient' }, // Scorpion II
  Q530048: { hint: 'ancient' }, // Vulca
  Q1771062: { hint: 'medieval', nations: 'in' }, // Gaudapada

  // Nationalities as quizbowl gives them, where the description named a
  // place or an enemy ("against the Italian occupation") or nothing at all
  Q79789: { nations: 'de' }, // Frederick Barbarossa, a "Frenchman"
  Q3044: { nations: 'fr de' }, // Charlemagne
  Q71231: { nations: 'fr' }, // Charles the Bald, king of West Francia, a "German"
  Q152463: { nations: 'de' }, // Louis the German
  Q82339: { nations: 'fr' }, // Clovis I
  Q172383: { nations: 'fr' }, // Sylvester II, Gerbert of Aurillac
  Q58559: { nations: 'de' }, // Leo IX, a "Frenchman"
  Q57087: { nations: 'nl' }, // Adrian VI, the Dutch pope, an "Italian"
  Q11608: { nations: 'us gb' }, // Anne Hutchinson, of Massachusetts Bay
  Q313073: { nations: 'us' }, // Jonathan Edwards, of Connecticut, a "Briton"
  Q161167: { nations: 'gb' }, // Princess Louise, a "Canadian"
  Q375172: { nations: 'gb' }, // John Goodricke, English, born in Groningen
  Q43939: { nations: 'it gb' }, // Anselm of Canterbury, born in Aosta, a "Frenchman"
  Q229286: { nations: 'fr' }, // Jeanne d'Albret, queen of Navarre
  Q152428: { nations: 'at fr' }, // Eugene of Savoy, Austria's general
  Q32500: { nations: 'es be', key: 'Charles V' }, // Charles V, king of Spain, born in Ghent; not Charles V of France
  Q34943: { nations: 'gr rome' }, // Ptolemy
  Q168261: { nations: 'gr eg' }, // Ptolemy I Soter, Macedonian
  Q298860: { nations: 'gr' }, // Hippasus, an "Italian"
  Q235426: { nations: 'gr' }, // Theano, an "Italian"
  Q172353: { nations: 'gr' }, // Pyrrhus of Epirus
  Q128538: { nations: 'gr' }, // Luke the Evangelist, a "Turk"
  Q191734: { nations: 'gr' }, // Gregory of Nyssa, a "Turk"
  Q192371: { nations: 'gr' }, // Polycarp, a "Turk"
  Q201346: { nations: 'gr' }, // Marcion of Sinope, a "Turk"
  Q162593: { nations: 'gb' }, // Pelagius, the British monk
  Q51676: { nations: '' }, // Aaron, an "Egyptian", as Moses was
  Q234166: { nations: 'it es' }, // Adelina Patti, Italian soprano born in Madrid
  Q214312: { nations: 'gb de' }, // Gustav Metzger
  Q353633: { nations: 'fr' }, // Gersonides, of Provence, a "Spaniard"
  Q330110: { nations: 'il' }, // Abraham Isaac Kook: "British Mandatory Palestine"
  Q83322: { nations: 'in' }, // Guru Nanak, a "Pakistani"
  Q335353: { nations: 'in' }, // Guru Ram Das, a "Pakistani"
  Q189725: { nations: 'in' }, // Panini, a "Pakistani"
  Q231582: { nations: 'in' }, // Padmasambhava
  Q574355: { nations: 'in' }, // Kapila
  Q208468: { nations: 'bd' }, // Taslima Nasrin, a "Pakistani"
  Q2443222: { nations: 'bd' }, // Zainul Abedin
  Q80492: { nations: 'ba rs' }, // Gavrilo Princip, Bosnian Serb
  Q93167: { nations: 'ba rs' }, // Ratko Mladić, Bosnian Serb
  Q337614: { nations: 'al' }, // Jeton Kelmendi, Kosovar Albanian, a "Serb"
  Q11826: { nations: 'ir' }, // al-Biruni, an "Arab"
  Q336550: { nations: 'ir' }, // al-Farghani, an "Arab"
  Q334854: { nations: 'arab' }, // Ibn al-Athir, a "Turk"
  Q2821724: { nations: 'iq' }, // Abu Bakr al-Baghdadi
  Q3986360: { nations: 'iq' }, // Louis Raphaël I Sako
  Q546590: { nations: 'sy' }, // Anicetus, of Emesa, an "Arab"
  Q310987: { nations: 'sy' }, // Simeon Stylites, an "Arab"
  Q212388: { nations: 'ly' }, // Omar al-Mukhtar: "against the Italian occupation"
  Q208135: { nations: 'ly' }, // Saif al-Islam Gaddafi, an "Italian"
  Q380452: { nations: 'ng' }, // Uthman dan Fodio, an "Arab"
  Q7331: { nations: 'ma' }, // Ibn Battuta
  Q9294: { nations: 'tn arab' }, // Ibn Khaldun
  Q1264: { nations: 'mm' }, // U Thant
  Q276283: { nations: 'pa' }, // Martín Torrijos
  Q433778: { nations: 'cm ci' }, // Werewere Liking
  Q200029: { nations: 'afg' }, // Ahmad Shah Massoud
  Q466654: { nations: 'ph' }, // Pacita Abad
  Q57413: { nations: 'ci' }, // Alassane Ouattara
  Q36760: { nations: 'ge' }, // David IV of Georgia
  Q485131: { nations: 'kr' }, // Queen Seondeok of Silla
  Q57655: { nations: 'arab' }, // Mohammed bin Rashid Al Maktoum
  Q930085: { nations: 'ca us' }, // Manly P. Hall
  Q567959: { nations: 'ua ro' }, // Peter Mogila, Metropolitan of Kyiv, a "Pole"

  // Found 2026-12-14 against Wikipedia's categories and opening lines: a
  // second country the description leaves out, or the wrong one
  Q80900: { nations: 'us' }, // Pearl S. Buck, a "Chinese" Nobel winner
  Q3847080: { nations: 'tw' }, // Lai Ching-te
  Q233984: { nations: 'tw' }, // Tsai Ing-wen
  Q223542: { nations: 'za us' }, // Allan Cormack
  Q188120: { nations: 'jp us' }, // Yoichiro Nambu
  Q181369: { nations: 'cn us' }, // Chen-Ning Yang
  Q204078: { nations: 'gb sct us' }, // Angus Deaton
  Q3109110: { nations: 'us' }, // Gloria Anzaldúa, a Chicana writer, "Mexican"
  Q214407: { nations: 'ci' }, // Félix Houphouët-Boigny, a "Frenchman"
  Q192780: { nations: 'jo' }, // Abdullah I of Jordan, a "Turk"
  Q294365: { nations: 'jo' }, // Talal of Jordan, a "Turk"
  Q146906: { nations: 'jo' }, // Hussein of Jordan
  Q84423: { nations: 'at il' }, // Martin Buber, a "German"
  Q367635: { nations: 'ru us' }, // Otto Struve
  Q57222: { nations: 'de' }, // Georg Wilhelm Steller, German in Russia's service
  Q447071: { nations: 'fi se' }, // Anders Johan Lexell, Finnish-Swedish, a "Russian"
  Q159933: { nations: 'ro md' }, // Dimitrie Cantemir, Prince of Moldavia, a "Russian"
  Q229875: { nations: 'fr' }, // Hortense de Beauharnais, a "Dutch" queen
  Q5351: { nations: 'fr' }, // William IX of Aquitaine
  Q353: { nations: 'fr es' }, // Blanche of Castile
  Q360366: { nations: 'gr sy' }, // Nicomachus
  Q436634: { nations: 'gr sy' }, // Cassius Longinus
  Q190368: { nations: 'gr rome' }, // Appian, a Greek historian of Rome
  Q185223: { nations: 'gr rome' }, // Cassius Dio
  Q134189: { nations: 'gr rome' }, // Plotinus
  Q170472: { nations: 'gr eg' }, // Origen
  Q310173: { nations: 'gr eg' }, // Ammonius Saccas
  Q2274948: { nations: 'gr rome' }, // Philostratus
  Q370077: { nations: 'gb ie' }, // John Stewart Bell, from Belfast
  Q78504: { nations: 'at gb' }, // Ernst Gombrich
  Q113775: { nations: 'at us' }, // Frederick Kiesler
  Q213637: { nations: 'at us' }, // Herbert Bayer
  Q535833: { nations: 'pl us' }, // Samuel Eilenberg
  Q92628: { nations: 'lv us' }, // Juris Hartmanis
  Q66162: { nations: 'hu us' }, // Thomas Szasz
  Q70532: { nations: 'de us' }, // Hans Dehmelt
  Q17520: { nations: 'ie us' }, // Kathleen Antonelli, of the ENIAC
  Q285062: { nations: 'gb us' }, // M. Stanley Whittingham
  Q562952: { nations: 'gb au' }, // Michael Halliday
  Q380207: { nations: 'pt us' }, // António Damásio
  Q313852: { nations: 'bg fr' }, // Tzvetan Todorov
  Q188570: { nations: 'ru pl' }, // Felix Dzerzhinsky
  Q358885: { nations: 'ru' }, // Maximilian Voloshin, a Russian poet, "Ukrainian"
  Q435709: { nations: 'ru ua' }, // Nikolay Zelinsky
  Q116309: { nations: 'ge ru' }, // Nikolai Marr
  Q1358703: { nations: 'ge ru' }, // Zurab Tsereteli
  Q255253: { nations: 'ua ru fr' }, // Marie Bashkirtseff
  Q362081: { nations: 'rs' }, // Petar II Petrović-Njegoš, Montenegro's poet-prince
  Q470795: { nations: 'arab es' }, // al-Bitruji, of al-Andalus
  Q455925: { nations: 'ma' }, // Ibn Tumart, a Berber
  Q307365: { nations: 'ir' }, // Abdul Qadir Gilani, from Gilan
  Q558205: { nations: 'ir' }, // Khwaja Abdullah Ansari, of Herat
  Q347871: { nations: 'ch at' }, // Sigismond Thalberg
  Q710381: { nations: 'gb sct au' }, // Robert McNaught
  Q363965: { nations: 'gb za' }, // Robert Innes
  Q16864498: { nations: 'in us' } // Zarina Hashmi
};
