// The name game (client/kshsaa-names/): reading Wikidata descriptions, who
// fits an adjective, reading typed names, a whole round's scoring, and the
// built list of people in people.js.
// Run with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXES } from '../client/kshsaa-names/fixes.js';
import {
  decode, eraFits, finish, fits, fittingAt, lookUp, makeAdjectives, makeIndex, makeRound, newGame, nextAdjective,
  rarity, roundCode, roundFromCode, seeded, sortNames, STAGE_SIZES, submit, workingYears
} from '../client/kshsaa-names/game.js';
import { PEOPLE } from '../client/kshsaa-names/people.js';
import { CATEGORIES, FIELDS, MOVEMENTS, NATIONS, movementsOf, nationsOfPlace, readDescription } from '../client/kshsaa-names/vocab.js';
import { addCategoryFields, assignKeys, categoryFields, checkKeys, classify, dropBorrowedForms, englishName, eraHint, keepsEntertainer, yearsInDescription } from '../tools/build-name-game.js';

// [number, name, description, born, died, nations, loose, fields, movements, questions, forms, wiki, hint, key]
const ROWS = [
  [8963, 'Johannes Kepler', 'German mathematician and astronomer', 1571, 1630, 'de', '', 'mathematician astronomer', '', 224, 'Kepler', '', '', 'Kepler'],
  [307, 'Galileo Galilei', 'Italian polymath', 1564, 1642, 'it', '', 'astronomer physicist mathematician', '', 118, 'Galilei|Galileo', '', '', 'Galileo'],
  [619, 'Nicolaus Copernicus', 'Polish mathematician and astronomer', 1473, 1543, 'pl', '', 'mathematician astronomer', '', 31, 'Copernicus', '', '', ''],
  [36620, 'Tycho Brahe', 'Danish astronomer', 1546, 1601, 'dk', 'se', 'astronomer', '', 54, 'Brahe|Tycho', '', '', 'Brahe'],
  [70906, 'Leonhart Fuchs', 'German physician and botanist', 1501, 1566, 'de', '', 'physician botanist biologist', '', 0, 'Fuchs', '', '', 'Fuchs'],
  [71330, 'Otto Brunfels', 'German theologian and botanist', 1488, 1534, 'de', '', 'theologian botanist biologist', '', 2, 'Brunfels', '', '', ''],
  [935, 'Isaac Newton', 'English mathematician and physicist', 1643, 1727, 'gb', '', 'mathematician physicist', '', 400, 'Newton', '', '', ''],
  [255, 'Ludwig van Beethoven', 'German composer (1770–1827)', 1770, 1827, 'de', 'at', 'composer', 'Romanticism|Classical period (music)', 876, 'van Beethoven|Beethoven', '', '', 'Beethoven'],
  [937, 'Albert Einstein', 'German-born theoretical physicist', 1879, 1955, 'de', 'ch us at', 'physicist', '', 500, 'Einstein', '', '', ''],
  [57196, 'Klaus Fuchs', 'German theoretical physicist and spy', 1911, 1988, 'de', 'gb', 'physicist', '', 15, 'Fuchs', '', '', 'Klaus Fuchs'],
  [7226, 'Joan of Arc', 'French military leader and saint', 1412, 1431, 'fr', '', 'military cleric', '', 50, '', '', '', ''],
  [913, 'Socrates', 'ancient Greek philosopher', -470, -399, 'gr', '', 'philosopher', '', 300, '', '', 'ancient', ''],
  [7349, 'Joseph Haydn', 'Austrian composer', 1732, 1809, 'at', '', 'composer', 'Classical period (music)', 195, 'Haydn', '', '', '']
];
const people = decode(ROWS);
const byName = name => people.findIndex(person => person.name === name);
const person = name => people[byName(name)];

test('a description gives nationalities and the first two fields', () => {
  const read = text => readDescription(text);
  assert.deepEqual(read('German mathematician and astronomer'), { nations: ['de'], fields: ['mathematician', 'astronomer'], nonAcademic: false, entertainer: false });
  assert.deepEqual(read('Flemish painter (1577–1640)').nations, ['be']);
  assert.deepEqual(read('German-born theoretical physicist'), { nations: ['de'], fields: ['physicist'], nonAcademic: false, entertainer: false });
  assert.deepEqual(read('Polish-French physicist and chemist').nations, ['pl', 'fr']);
  assert.deepEqual(read('Russian writer of Ukrainian origin').nations, ['ru', 'ua']);
  assert.deepEqual(read('Scottish economist and philosopher'), { nations: ['gb', 'sct'], fields: ['economist', 'philosopher'], nonAcademic: false, entertainer: false });
  assert.deepEqual(read('German writer, artist, natural scientist and politician').fields, ['writer', 'scientist']);
  assert.deepEqual(read('German physician and botanist').fields, ['physician', 'botanist', 'biologist']);
  assert.deepEqual(read('Spanish film director').fields, ['filmmaker']);
});

test('words that only look like nationalities are skipped', () => {
  assert.deepEqual(readDescription('Roman Catholic priest').nations, []);
  assert.deepEqual(readDescription('French-language Belgian writer').nations, ['be']);
  assert.deepEqual(readDescription('ancient Roman poet').nations, ['rome']);
  assert.deepEqual(readDescription('American Indian leader').nations, ['us']);
  assert.deepEqual(readDescription('king of Franks, regarded as the first Holy Roman Emperor'), { nations: [], fields: ['ruler'], nonAcademic: false, entertainer: false });
  assert.deepEqual(readDescription('first Roman emperor').nations, ['rome']);
  assert.deepEqual(readDescription('leader of the U.S.S.R.').nations, ['ru']);
  assert.deepEqual(readDescription('Puritan minister in New England').nations, ['us']);
});

test('country names count, as in "King of France" and "president of the United States"', () => {
  assert.deepEqual(readDescription('King of France and Navarre from 1643 to 1715'), { nations: ['fr'], fields: ['ruler'], nonAcademic: false, entertainer: false });
  assert.deepEqual(readDescription('president of the United States from 1861 to 1865'), { nations: ['us'], fields: ['politician'], nonAcademic: false, entertainer: false });
  assert.deepEqual(readDescription('1st chairman of the Chinese Communist Party').fields, ['politician']);
  assert.deepEqual(readDescription('Soviet and Russian cosmonaut').fields, ['explorer']);
});

test('non-academic fame is noticed, but an academic field still counts', () => {
  assert.deepEqual(readDescription('American singer-songwriter'), { nations: ['us'], fields: [], nonAcademic: true, entertainer: true });
  assert.deepEqual(readDescription('English footballer').fields, []);
  const robeson = readDescription('American singer and civil rights activist');
  assert.deepEqual(robeson.fields, ['activist']);
  assert.ok(readDescription('American actor and filmmaker').entertainer, 'an actor first, whatever follows');
  assert.ok(!readDescription('American visual artist and leader of the pop art movement').entertainer, 'pop art is art');
  assert.deepEqual(readDescription('American radio astronomer'), { nations: ['us'], fields: ['astronomer'], nonAcademic: false, entertainer: false });
  assert.ok(!readDescription('American film and television director').nonAcademic);
});

test('places and historical states give nationalities', () => {
  assert.deepEqual(nationsOfPlace('Spanish Netherlands'), ['be']);
  assert.deepEqual(nationsOfPlace('Holy Roman Empire'), []);
  assert.deepEqual(nationsOfPlace('United Kingdom of Great Britain and Ireland'), ['gb']);
  assert.deepEqual(nationsOfPlace('Kingdom of Ireland'), ['ie']);
  assert.deepEqual(nationsOfPlace('Cisleithania'), ['at']);
  assert.deepEqual(nationsOfPlace('Kingdom of Prussia'), ['de']);
  assert.deepEqual(nationsOfPlace('Grand Duchy of Tuscany'), ['it']);
  assert.deepEqual(nationsOfPlace('Denmark–Norway'), ['dk']);
  assert.deepEqual(nationsOfPlace('Soviet Union'), ['ru']);
});

test('movements are named once each', () => {
  assert.deepEqual(movementsOf(['Post-impressionism', 'cubism', 'surrealism']), ['Post-Impressionism', 'Cubism', 'Surrealism']);
  assert.deepEqual(movementsOf(['Jugendstil', 'Symbolism', 'Art Nouveau']), ['Art Nouveau', 'Symbolism']);
  assert.deepEqual(movementsOf(['Classical period', 'Romantic music']), ['Classical period (music)', 'Romanticism']);
  assert.deepEqual(movementsOf(['Harlem Renaissance']), ['Harlem Renaissance']);
  // descriptions too
  assert.deepEqual(movementsOf(['Italian Renaissance mathematician, physician, astrologer (1501-1576)']), ['Renaissance']);
  assert.deepEqual(movementsOf(['Pre-Socratic Greek philosopher']), ['Pre-Socratics']);
  assert.deepEqual(movementsOf(['Italian Mannerist painter']), ['Mannerism']);
  assert.deepEqual(movementsOf(['English humanitarian']), []);
});

test('points go up as names get rarer, and someone in no question scores 1', () => {
  assert.deepEqual([400, 100, 99, 30, 29, 10, 9, 1, 0].map(questions => rarity(questions)), [1, 1, 2, 2, 3, 3, 4, 4, 1]);
  assert.equal(rarity(0, 8), 4, 'only in college and open questions: a deep cut, worth the most');
  assert.equal(rarity(0, 0), 1, 'in no question at all');
  assert.equal(rarity(0, -1), 4, 'a one-word name others share, which can\'t be counted (Myron)');
  assert.equal(rarity(12, 0), 3, 'college questions only matter with no high school ones');
});

test('eras count ten working years, or a whole short career', () => {
  assert.ok(eraFits(person('Johannes Kepler'), 16), 'Kepler worked 1591-1600 in the 16th century');
  assert.ok(eraFits(person('Johannes Kepler'), 17));
  assert.ok(eraFits(person('Nicolaus Copernicus'), 16));
  assert.ok(!eraFits(person('Nicolaus Copernicus'), 15), 'only 8 working years in the 15th century');
  assert.ok(eraFits(person('Nicolaus Copernicus'), 15, true), 'but loosely he was working then');
  assert.ok(eraFits(person('Joan of Arc'), 15));
  assert.ok(eraFits(person('Joan of Arc'), 'medieval'));
  assert.ok(eraFits(person('Socrates'), -5));
  assert.ok(!eraFits(person('Socrates'), -4));
  assert.ok(eraFits(person('Socrates'), 'ancient'));
  assert.ok(eraFits(person('Joseph Haydn'), 18));
  assert.ok(!eraFits(person('Joseph Haydn'), 19), 'died 1809: 9 years');
  const living = { born: 1950, died: null };
  assert.deepEqual(workingYears(living, 2026), { from: 1970, to: 2026 });
});

test('typed names: exact, a typo, a shared family name', () => {
  const index = makeIndex(people);
  assert.deepEqual(lookUp(index, 'Tycho').matches, [byName('Tycho Brahe')]);
  assert.deepEqual(lookUp(index, 'brahe').matches, [byName('Tycho Brahe')]);
  assert.deepEqual(lookUp(index, 'Keplar'), { exact: false, matches: [byName('Johannes Kepler')] });
  assert.deepEqual(lookUp(index, 'Fuchs').matches.sort(), [byName('Leonhart Fuchs'), byName('Klaus Fuchs')].sort());
  assert.deepEqual(lookUp(index, 'Joan of Arc').matches, [byName('Joan of Arc')]);
  assert.deepEqual(lookUp(index, 'Kant').matches, [], 'four letters: no typos forgiven');
  assert.deepEqual(lookUp(index, 'Leonhart').matches, [byName('Leonhart Fuchs')], 'a first name nobody else has');
  assert.deepEqual(lookUp(index, 'Albert').matches, [byName('Albert Einstein')]);
});

test('a whole round: naming, sorting, wrong answers, and the score', () => {
  const index = makeIndex(people);
  const adjectives = makeAdjectives(people, 0);
  const round = roundFromCode('c:Science,e:16/n:de/f:botanist', adjectives);
  assert.deepEqual(round.sizes, [6, 3, 2]);
  assert.equal(roundCode(round), 'c:Science,e:16/n:de/f:botanist');
  const game = newGame(round, people);
  assert.deepEqual(fittingAt(game).map(i => people[i].name), ['Johannes Kepler', 'Galileo Galilei', 'Tycho Brahe', 'Nicolaus Copernicus', 'Otto Brunfels', 'Leonhart Fuchs']);

  const say = text => submit(game, index, text);
  assert.equal(say('Kepler').points, 1);
  assert.equal(say('galileo').kind, 'right');
  const newton = say('Newton');
  assert.equal(newton.kind, 'wrong');
  assert.match(newton.why, /English mathematician and physicist \(1643–1727\)/);
  assert.equal(say('Beethoven').kind, 'wrong', 'a composer is not a scientist');
  assert.equal(say('Copernicus').points, 2);
  assert.equal(say('Keplar').kind, 'repeat');
  const fuchs = say('Fuchs');
  assert.equal(people[fuchs.person].name, 'Leonhart Fuchs', 'the Fuchs who fits');
  assert.equal(say('Qwertyuiop').kind, 'unknown');
  assert.equal(say('Newtn').kind, 'repeat', 'a typo of a wrong answer is not charged twice');
  assert.equal(game.score, 1 + 1 - 1 - 1 + 2 + 1);

  nextAdjective(game);
  assert.equal(game.phase, 'sort');
  const results = sortNames(game, new Set([byName('Johannes Kepler'), byName('Galileo Galilei'), byName('Leonhart Fuchs')]));
  assert.deepEqual(results.map(r => [people[r.person].name, r.outcome]), [
    ['Johannes Kepler', 'kept'], ['Galileo Galilei', 'wrong'], ['Nicolaus Copernicus', 'out'], ['Leonhart Fuchs', 'kept']
  ]);
  assert.equal(game.score, 3 + 1 - 1 + 1);
  assert.equal(say('Brunfels').points, 4);
  assert.equal(say('Brahe').kind, 'wrong', 'Danish');
  assert.equal(game.score, 4 + 4 - 1);

  nextAdjective(game);
  sortNames(game, new Set([byName('Leonhart Fuchs')]));
  assert.deepEqual(game.mine.map(entry => people[entry.person].name), ['Leonhart Fuchs']);
  assert.equal(game.dropped.length, 1, 'Brunfels still fit but was left unticked');
  assert.equal(say('Brunfels').kind, 'repeat');
  assert.equal(game.score, 7 + 1);
  finish(game);
  assert.equal(game.phase, 'over');
  assert.equal(say('Kepler').kind, 'empty', 'nothing counts once it is over');
});

test('a citizenship spares a wrong answer its point without scoring it', () => {
  const index = makeIndex(people);
  const round = roundFromCode('c:Science,e:20/n:us', makeAdjectives(people, 0));
  const game = newGame(round, people);
  nextAdjective(game);
  assert.equal(game.phase, 'add', 'no names to sort');
  const einstein = submit(game, index, 'Einstein');
  assert.equal(einstein.kind, 'loose');
  assert.match(einstein.why, /counts as German here, not American/);
  assert.equal(game.score, 0);
});

test('fixes lay over the built rows', () => {
  const fixed = decode(ROWS, { Q255: { nations: 'de at' }, Q913: { drop: true } });
  assert.deepEqual(fixed.find(p => p.id === 'Q255').nations, ['de', 'at']);
  assert.equal(fixed.find(p => p.id === 'Q913'), undefined);
  assert.ok(fits(fixed.find(p => p.id === 'Q255'), { type: 'nation', value: 'at' }));
});

// the build tool's reading of Wikidata

const raw = (name, description, extra = {}) => ({
  name, description, wiki: '', born: null, died: null, citizenship: [], birthplace: [], movements: [], family: [], aliases: [], ...extra
});

test('build: a general word takes the fields Wikidata gives in its subject', () => {
  const galileo = classify('Q307', { links: 271, groups: ['physicist', 'astronomer', 'mathematician', 'inventor', 'engineer', 'philosopher', 'politician'] },
    raw('Galileo Galilei', 'Italian polymath (1564–1642)'));
  assert.deepEqual(galileo.fields, ['physicist', 'astronomer', 'mathematician', 'engineer', 'philosopher'], 'a polymath, but no politician');
  const michelangelo = classify('Q5592', { links: 250, groups: ['painter', 'sculptor', 'architect', 'poet'] },
    raw('Michelangelo', 'Italian artist and architect (1475-1564)'));
  assert.deepEqual(michelangelo.fields, ['architect', 'painter', 'sculptor']);
  const tolstoy = classify('Q7243', { links: 200, groups: ['writer', 'novelist', 'playwright', 'philosopher'] },
    raw('Leo Tolstoy', 'Russian author (1828–1910)'));
  assert.deepEqual(tolstoy.fields, ['writer', 'novelist', 'playwright']);
});

test('build: pop musicians stay out, a composer who plays stays in', () => {
  assert.equal(classify('Q1', { links: 150, groups: ['composer', 'pianist'] }, raw('Elton John', 'English singer, songwriter and pianist')), null);
  assert.equal(classify('Q2', { links: 90, groups: ['composer'] }, raw('Eric Clapton', 'British musician')), null);
  const liszt = classify('Q41309', { links: 150, groups: ['composer', 'pianist'] }, raw('Franz Liszt', 'Hungarian composer and pianist (1811–1886)'));
  assert.deepEqual(liszt.fields, ['composer', 'performer']);
});

test('build: nationality from the description first, then citizenship', () => {
  const lincoln = classify('Q91', { links: 300, groups: ['politician'] },
    raw('Abraham Lincoln', 'president of the United States from 1861 to 1865', { citizenship: ['United States'] }));
  assert.deepEqual(lincoln.nations, ['us']);
  const augustine = classify('Q8018', { links: 200, groups: ['theologian', 'philosopher'] },
    raw('Augustine of Hippo', 'Christian theologian, philosopher, and saint (354–430)', { citizenship: ['Roman Empire'] }));
  assert.deepEqual(augustine.nations, ['rome']);
  const einstein = classify('Q937', { links: 323, groups: ['physicist'] },
    raw('Albert Einstein', 'German-born theoretical physicist (1879–1955)', { citizenship: ['Germany', 'Switzerland', 'United States', 'Cisleithania'] }));
  assert.deepEqual(einstein.nations, ['de']);
  assert.deepEqual(einstein.loose, ['ch', 'us', 'at']);
});

test("build: a description's years beat Wikidata's converted calendar", () => {
  const kepler = classify('Q8963', { links: 188, groups: ['astronomer'] },
    raw('Johannes Kepler', 'German mathematician and astronomer (1571–1630)', { born: 1572, died: 1630 }));
  assert.equal(kepler.born, 1571);
  assert.deepEqual(yearsInDescription('German composer (1770–1827)'), { born: 1770, died: 1827 });
  assert.deepEqual(yearsInDescription('Greek philosopher (c. 495 – c. 430 BC)'), { born: -495, died: -430 });
  assert.equal(yearsInDescription('American poet (born 1946)'), null);
  assert.equal(yearsInDescription('King of Assyria (8th century BCE – 669 BCE)'), null, '"8th" is no year');
  assert.deepEqual(yearsInDescription('Emperor of the Carolingian Empire (839-888) (r. 881-887)'), { born: 839, died: 888 }, 'not the reign');
  assert.equal(yearsInDescription('Pope and bishop of Rome (tenure 296-304)'), null);
  assert.equal(yearsInDescription('Jewish preacher (4 BC – AD 30)'), null);
  const tut = classify('Q12154', { links: 150, groups: ['pharaoh'] },
    raw('Tutankhamun', '14th century BCE (18th dynasty) Egyptian pharaoh', { born: -1323, died: -1342 }));
  assert.deepEqual([tut.born, tut.died, tut.hint], [-1342, -1323, 'ancient']);
});

test('build: where the description and Wikidata disagree, Wikidata stands', () => {
  const sultan = classify('Q134817', { links: 90, groups: ['monarch'] },
    raw('Abdul Hamid II', 'Sultan of the Ottoman Empire (1876–1909)', { born: 1842, died: 1918 }));
  assert.deepEqual([sultan.born, sultan.died], [1842, 1918], 'the description gives his reign');
  const siqueiros = classify('Q315647', { links: 60, groups: ['painter'] },
    raw('David Alfaro Siqueiros', 'Mexican painter and muralist (1908–1974)', { born: 1896, died: 1974 }));
  assert.equal(siqueiros.born, 1896, 'his description is wrong');
  const kern = classify('Q313270', { links: 60, groups: ['composer'] },
    raw('Jerome Kern', 'American composer of musical theater and popular music (1885–1945)', { born: 1855, died: 1945 }));
  assert.equal(kern.born, 1855, 'Wikidata is wrong here, so fixes.js has it');
  assert.equal(decode(PEOPLE, FIXES).find(p => p.id === 'Q313270').born, 1885);
  // a missing year is filled from a lifespan, never from a reign
  const sappho = classify('Q17892', { links: 150, groups: ['poet'] }, raw('Sappho', 'ancient Greek poet from Lesbos (c. 630-c. 570 BC)', { died: -569 }));
  assert.deepEqual([sappho.born, sappho.died], [-630, -570]);
  const dmitriy = classify('Q209535', { links: 60, groups: ['monarch'] }, raw('False Dmitriy I', 'Tsar of Russia (1605–1606)', { died: 1606 }));
  assert.deepEqual([dmitriy.born, dmitriy.died], [null, 1606]);
  const heo = classify('Q379655', { links: 20, groups: ['politician', 'poet'] },
    raw('Heo Mok', 'Korean politician, poet and scholar (1595-1682)', { born: 2026, died: 1682 }));
  assert.deepEqual([heo.born, heo.died], [1595, 1682], 'a birth after the death is no date');
});

test('build: someone with no years is placed by the words of the description', () => {
  assert.equal(eraHint('ancient Greek poet'), 'ancient');
  assert.equal(eraHint('biblical prophet associated with the Book of Haggai'), 'ancient');
  assert.equal(eraHint('Vedic sage'), 'ancient');
  assert.equal(eraHint('2nd-century Greek philosopher'), 'ancient');
  assert.equal(eraHint('4th/5th century Indian Buddhist monk'), 'ancient');
  assert.equal(eraHint('6th-century Greek traveller and merchant'), 'medieval');
  assert.equal(eraHint('legendary British leader of the late 5th and early 6th centuries'), 'medieval');
  assert.equal(eraHint('19th-century American painter'), '');
  assert.equal(eraHint('American biblical scholar', false), '', 'someone with years needs no hint');
});

test('build: an actor first stays only as the answer to academic questions', () => {
  const welles = classify('Q24829', { links: 120, groups: ['film director'] }, raw('Orson Welles', 'American actor and filmmaker (1915–1985)', { born: 1915, died: 1985 }));
  assert.ok(welles.entertainer);
  assert.deepEqual(welles.fields, ['filmmaker']);
  assert.ok(keepsEntertainer(welles, 46));
  assert.ok(!keepsEntertainer(welles, 2), 'two answers are too few');
  const garrick = classify('Q222390', { links: 60, groups: ['playwright'] },
    raw('David Garrick', 'British actor, playwright, theatre manager and producer (1717–1779)', { born: 1717, died: 1779 }));
  assert.ok(keepsEntertainer(garrick, 0), 'a performer from before film and records');
  const gerwig = classify('Q271967', { links: 80, groups: ['film director'] }, raw('Greta Gerwig', 'American actress and filmmaker (born 1983)', { born: 1983 }));
  assert.ok(keepsEntertainer(gerwig, 2), 'kept by fixes.js');
  const wyler = classify('Q51495', { links: 72, groups: ['film director'] }, raw('William Wyler', 'Swiss-German-American director and producer (1902–1981)'));
  assert.ok(!wyler.entertainer && keepsEntertainer(wyler, 0), 'a director first is no actor');
});

test('build: which name questions are counted by', () => {
  const people = [
    { id: 'Q1339', name: 'Johann Sebastian Bach', links: 200, family: ['Bach'] },
    { id: 'Q76428', name: 'Carl Philipp Emanuel Bach', links: 60, family: ['Bach'] },
    { id: 'Q3', name: 'Richard Strauss', links: 100, family: ['Strauss'] },
    { id: 'Q4', name: 'Johann Strauss II', links: 100, family: ['Strauss'] },
    { id: 'Q9381', name: 'Adam Smith', links: 180, family: ['Smith'] },
    { id: 'Q5592', name: 'Michelangelo', links: 250, family: ['Buonarroti'] },
    { id: 'Q1067', name: 'Dante Alighieri', links: 270, family: ['Alighieri'] },
    { id: 'Q5', name: 'Heinrich Cornelius Agrippa', links: 60, family: ['Agrippa'] },
    { id: 'Q6', name: 'Marcus Vipsanius Agrippa', links: 130, family: [] },
    { id: 'Q619', name: 'Nicolaus Copernicus', links: 230, family: ['Kopernikus'] },
    { id: 'Q7207', name: 'Elizabeth I of England', links: 194, family: ['Tudor'] },
    { id: 'Q5816', name: 'Mao Zedong', links: 250, family: ['Mao'] },
    { id: 'Q7226', name: 'Joan of Arc', links: 200, family: [] },
    { id: 'Q8027', name: 'Martin Luther King Jr.', links: 250, family: ['King'] },
    { id: 'Q152463', name: 'Louis the German', links: 60, family: [] },
    { id: 'Q296', name: 'Claude Monet', links: 200, family: ['Monet'] },
    { id: 'Q151027', name: 'Albert Claude', links: 60, family: ['Claude'] },
    { id: 'Q181685', name: 'Anatole France', links: 120, family: ['France'] },
    { id: 'Q312295', name: 'Philip Glass', links: 90, family: ['Glass'] },
    { id: 'Q254', name: 'Wolfgang Amadeus Mozart', links: 275, family: ['Mozart'] },
    { id: 'Q1336', name: 'Rambo Amadeus', links: 40, family: ['Amadeus'] },
    { id: 'Q132797', name: 'Mark', links: 40, family: [] },
    { id: 'Q11', name: 'Mark Twain', links: 200, family: ['Twain'] }
  ];
  assignKeys(people, new Set(['glass']));
  assert.ok(people.find(p => p.name === 'Mark').uncountable, '"Mark" is Mark Twain\'s first name, the Gospel of Mark...');
  assert.ok(!people.find(p => p.name === 'Kepler')?.uncountable);
  assert.deepEqual(people.map(p => p.key), [
    'Bach', // twice as famous as the other Bach
    'Carl Philipp Emanuel Bach',
    'Richard Strauss', // two equally famous Strausses
    'Johann Strauss II',
    'Adam Smith', // too common a name
    'Michelangelo', // known by one name
    'Dante', // fixes.js
    'Heinrich Cornelius Agrippa', // Marcus Agrippa is twice as famous
    'Agrippa',
    'Copernicus', // the English name, not Wikidata's "Kopernikus"
    'Elizabeth I', // a ruler, by what comes before "of"
    'Mao', // family name first
    'Joan of Arc', // "Joan" alone is too short to be hers
    'Martin Luther King', // questions often leave off "Jr."
    'Louis the German', // "German" is every German's
    'Monet',
    'Albert Claude', // "Claude" is Monet's first name
    'Anatole France', // a country
    'Philip Glass', // an ordinary word, as qbreader shows it
    'Mozart',
    'Rambo Amadeus', // "Amadeus" is Mozart's
    'Mark',
    'Twain'
  ]);
  const drake = classify('Q1', { links: 100, groups: ['explorer', 'engineer'] }, raw('Francis Drake', 'English sailor and privateer (c. 1540 – 1596)'));
  assert.deepEqual(drake.fields, ['explorer'], 'a sailor, not an engineer');
});

test('build: names come from the English Wikipedia title', () => {
  assert.equal(englishName('A. Kollontaĭ', 'Alexandra_Kollontai'), 'Alexandra Kollontai');
  assert.equal(englishName('Kuan Yew Lee', 'Lee_Kuan_Yew'), 'Lee Kuan Yew');
  assert.equal(englishName('Giovanni Antonio Canal', 'Canaletto'), 'Canaletto');
  assert.equal(englishName('Alexander III', 'Pope_Alexander_III'), 'Pope Alexander III');
  assert.equal(englishName('Henry IV', 'Henry_IV,_Holy_Roman_Emperor'), 'Henry IV, Holy Roman Emperor');
  assert.equal(englishName('Edward I of England', 'Edward_I'), 'Edward I of England', 'the label only adds the country');
  assert.equal(englishName('Ludwig von Köchel', 'Ludwig_Ritter_von_Köchel'), 'Ludwig von Köchel', 'the title only adds a name');
  assert.equal(englishName('Clement', 'Clement_of_Rome'), 'Clement of Rome', 'one name needs its place');
  assert.equal(englishName('Sébastien Le Prestre de Vauban', 'Sébastien_Le_Prestre,_Marquis_of_Vauban'), 'Sébastien Le Prestre de Vauban');
  assert.equal(englishName('Horatio Nelson', 'Horatio_Nelson,_1st_Viscount_Nelson'), 'Horatio Nelson');
  assert.equal(englishName('Le Duc Tho', 'Lê_Đức_Thọ'), 'Le Duc Tho', 'Đ could not be typed');
});

test('build: a pope leaves a shared name and numeral to the ruler', () => {
  const people = [
    { id: 'Q1', name: 'Pope Alexander III', links: 80, family: [] },
    { id: 'Q2', name: 'Alexander III of Russia', links: 90, family: [] },
    { id: 'Q3', name: 'Pope Gregory VII', links: 90, family: [] }
  ];
  assignKeys(people);
  assert.deepEqual(people.map(p => p.key), ['Pope Alexander III', 'Alexander III', 'Gregory VII']);
});

test('build: Wikipedia and Wikidata together add fields, fully only in a subject already theirs', () => {
  assert.deepEqual([...categoryFields(['19th-century_German_astronomers', 'People_from_Brunswick', 'Fellows_of_the_Royal_Society', 'English_dramatists_and_playwrights'])], ['astronomer', 'playwright']);
  const gauss = { id: 'Q6722', fields: ['mathematician', 'physicist'], loose: [], groupFields: ['physicist', 'astronomer', 'mathematician'], filled: [] };
  const democritus = { id: 'Q41980', fields: ['philosopher'], loose: [], groupFields: ['philosopher', 'mathematician'], filled: [] };
  const camus = { id: 'Q34670', fields: ['philosopher', 'writer', 'poet', 'novelist'], loose: [], groupFields: ['writer', 'poet', 'novelist', 'philosopher'], filled: ['poet', 'novelist'] };
  addCategoryFields([gauss, democritus, camus], {
    Q6722: ['German_astronomers', 'German_mathematicians'],
    Q41980: ['Ancient_Greek_mathematicians', 'Atomists'],
    Q34670: ['French_novelists', 'French_philosophers']
  });
  assert.deepEqual(gauss.fields, ['mathematician', 'physicist', 'astronomer']);
  assert.deepEqual([democritus.fields, democritus.loose], [['philosopher'], ['mathematician']], 'not a scientist first');
  assert.deepEqual([camus.fields, camus.loose], [['philosopher', 'writer', 'novelist'], ['poet']], 'an "author" Wikipedia never calls a poet');
});

test('build: a one-word other name that is someone else\'s name is dropped', () => {
  const christie = { name: 'Agatha Christie', label: 'Agatha Christie', forms: ['Christie', 'Miller', 'Mary Westmacott'] };
  const miller = { name: 'Arthur Miller', label: 'Arthur Miller', forms: ['Miller'] };
  dropBorrowedForms([christie, miller]);
  assert.deepEqual(christie.forms, ['Christie', 'Mary Westmacott']);
  assert.deepEqual(miller.forms, ['Miller']);
});

test('a field only Wikipedia and Wikidata add spares a wrong answer its point', () => {
  const rows = [[41980, 'Democritus', 'Greek philosopher', -460, -370, 'gr', 'mathematician', 'philosopher', '', 60, '', '', 'ancient', '']];
  const all = [...people, ...decode(rows)];
  const round = { stages: [[{ type: 'category', value: 'Science' }, { type: 'era', value: 'ancient' }]] };
  const game = newGame(round, all);
  const democritus = submit(game, makeIndex(all), 'Democritus');
  assert.equal(democritus.kind, 'loose');
  assert.match(democritus.why, /listed as philosopher here/);
  assert.equal(game.score, 0);
});

test('build: a one-word key whose whole name is rare in its questions is something else', async () => {
  const shiva = { id: 'Q9', name: 'Vandana Shiva', key: 'Shiva' };
  const kepler = { id: 'Q8963', name: 'Johannes Kepler', key: 'Kepler' };
  const gibbs = { id: 'Q7', name: 'Josiah Willard Gibbs', key: 'Gibbs' };
  // every count is already there, so nothing is fetched
  const counts = { Shiva: 308, 'Vandana Shiva': 3, Kepler: 188, 'Johannes Kepler': 59, Gibbs: 369, 'Josiah Willard Gibbs': 22, 'Josiah Gibbs': 2 };
  await checkKeys([shiva, kepler, gibbs], counts);
  assert.deepEqual([shiva.key, kepler.key, gibbs.key], ['Vandana Shiva', 'Kepler', 'Gibbs']);
});

// the real list

const all = decode(PEOPLE, FIXES);
const allAdjectives = makeAdjectives(all);
const MOVEMENT_NAMES = new Set(MOVEMENTS.map(([name]) => name));

test('people.js: every row is whole and uses known words', () => {
  assert.ok(all.length > 1000, `only ${all.length} people`);
  const ids = new Set();
  for (const row of PEOPLE) {
    assert.equal(row.length, 15, `row ${row[1]}`);
    assert.ok(!ids.has(row[0]), `${row[1]} twice`);
    ids.add(row[0]);
  }
  for (const p of all) {
    assert.ok(p.categories.length, `${p.name} has no subject`);
    for (const code of p.nations) { assert.ok(NATIONS[code], `${p.name}: nation ${code}`); }
    for (const code of p.loose) { assert.ok(NATIONS[code] || FIELDS[code], `${p.name}: loose ${code}`); }
    for (const code of p.fields) { assert.ok(FIELDS[code], `${p.name}: field ${code}`); }
    for (const movement of p.movements) { assert.ok(MOVEMENT_NAMES.has(movement), `${p.name}: movement ${movement}`); }
    assert.ok(Number.isInteger(p.questions) && p.questions >= 0, `${p.name}: questions`);
    if (p.born !== null && p.died !== null) { assert.ok(p.born <= p.died, `${p.name}: born after dying`); }
  }
  // the build leaves out whoever fixes.js drops
  for (const [id, fix] of Object.entries(FIXES)) {
    if (!fix.drop) { assert.ok(ids.has(Number(id.slice(1))), `fixes.js names ${id}, who isn't in people.js`); }
  }
});

test('people.js: people we know come out right', () => {
  const find = id => all.find(p => p.id === id);
  const kepler = find('Q8963');
  assert.ok(kepler.nations.includes('de') && kepler.fields.includes('astronomer') && eraFits(kepler, 16) && eraFits(kepler, 17));
  assert.ok(find('Q34661').nations.includes('at') && find('Q34661').fields.includes('painter'), 'Klimt');
  assert.ok(find('Q255').nations.includes('de') && find('Q255').fields.includes('composer'), 'Beethoven');
  assert.ok(find('Q5599').nations.includes('be'), 'Rubens is Flemish');
  assert.ok(find('Q36620').nations.includes('dk'), 'Brahe is Danish');
  assert.ok(find('Q307').categories.includes('Science') && !find('Q307').categories.includes('History'), 'Galileo is no politician');
});

test('people.js: every subject makes rounds that narrow as they should', () => {
  for (const category of CATEGORIES) {
    for (let seed = 1; seed <= 5; seed++) {
      const round = makeRound(all, allAdjectives, seeded(seed * 7919), { category });
      assert.ok(round, `no ${category} round from seed ${seed}`);
      assert.equal(round.stages.length, STAGE_SIZES.length);
      round.sizes.forEach((size, i) => {
        const [fewest, most, share] = STAGE_SIZES[i];
        assert.ok(size >= fewest && size <= most, `${category} stage ${i + 1} has ${size}`);
        if (i) { assert.ok(size <= round.sizes[i - 1] * share, `${category} stage ${i + 1} narrows too little`); }
      });
      assert.deepEqual(roundFromCode(roundCode(round), allAdjectives).sizes, round.sizes);
    }
  }
});

test('people.js: your examples, 16th-century science and Austrian fine arts', () => {
  const era16 = allAdjectives.find(a => a.type === 'era' && a.value === 16);
  const science = makeRound(all, allAdjectives, seeded(1), { category: 'Science', starts: [era16] });
  assert.ok(science);
  const names = new Set(fittingAt(newGame(science, all), 0).map(i => all[i].name));
  for (const name of ['Johannes Kepler', 'Galileo Galilei', 'Nicolaus Copernicus', 'Tycho Brahe']) { assert.ok(names.has(name), name); }
  const austrian = allAdjectives.find(a => a.type === 'nation' && a.value === 'at');
  const arts = makeRound(all, allAdjectives, seeded(2), { category: 'Fine Arts', starts: [austrian] });
  assert.ok(arts);
  const artists = new Set(fittingAt(newGame(arts, all), 0).map(i => all[i].name));
  for (const name of ['Gustav Klimt', 'Egon Schiele', 'Wolfgang Amadeus Mozart', 'Gustav Mahler']) { assert.ok(artists.has(name), name); }
});
