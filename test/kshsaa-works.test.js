// The works game (client/kshsaa-works/): comparing titles, reading a typed one,
// a round's scoring, counting questions (tools/build-works-game.js), and the
// built list of works in works.js.
// Run with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FIXES } from '../client/kshsaa-works/fixes.js';
import {
  cameUp, choices, decode, draw, finish, lookUp, makeLibrary, makeShelf, newGame, ownersOf, pointsFor, shownTitle, submit, SUBJECTS, WELL_KNOWN
} from '../client/kshsaa-works/game.js';
import { isNumbered, keyOf, keyWords, mainPart, mainsOf, plain } from '../client/kshsaa-works/titles.js';
import { PEOPLE } from '../client/kshsaa-works/works.js';
import { makeCounter, readQuestion, worksFile, writings } from '../tools/build-works-game.js';

// [name, who, subject, questions, wiki, names, works], a line for each work:
// title^high school questions^harder ones^Wikipedia^other titles
const ROWS = [
  ['Henrik Ibsen', 'Norwegian playwright (1828–1906)', 'Literature', 900, '', 'Ibsen', `
A Doll's House^300^300^=^Et dukkehjem|A Doll House
Hedda Gabler^90^90^=
Ghosts^40^60^Ghosts (play)^Gengangere
An Enemy of the People^19^70^=
The Wild Duck^6^90^=^Vildanden
When We Dead Awaken^2^30^=
Catiline^^4^Catiline (play)
The Burial Mound^^^=^The Warrior's Barrow
The Grouse in Justedal`],
  ['Octavio Paz', 'Mexican poet (1914–1998)', 'Literature', 80, '', 'Paz', `
Piedra de Sol^12^40^=^=Sunstone
The Labyrinth of Solitude^30^60^=^El laberinto de la soledad`],
  ['Plutarch', 'Greek biographer (c. 46 – after 119)', 'History & Religion', 60, '', '', `
Parallel Lives^30^60^=
Life of Alexander^3^9^^Alexander
Life of Caesar^2^5^^Caesar`],
  ['Ludwig van Beethoven', 'German composer (1770–1827)', 'Music', 800, '', 'van Beethoven|Beethoven', `
Symphony No. 3^90^60^Symphony No. 3 (Beethoven)^=Eroica|Eroica Symphony
Symphony No. 5^90^40^Symphony No. 5 (Beethoven)
Piano Sonata No. 14^70^40^Piano Sonata No. 14 (Beethoven)^=Moonlight Sonata|Moonlight
Piano Concerto No. 5^20^20^Piano Concerto No. 5 (Beethoven)^=Emperor Concerto|Emperor
Fidelio^30^40^=`],
  ['Franz Schubert', 'Austrian composer (1797–1828)', 'Music', 300, '', 'Schubert', `
Symphony No. 9^20^20^Symphony No. 9 (Schubert)^=~Great
Trout Quintet^60^30^=
Der Erlkönig^25^30^Erlkönig (Schubert)^The Erlking|Erlkönig`],
  ['Carl Friedrich Gauss', 'German mathematician (1777–1855)', 'Science', 300, '', 'Gauss', `
Gauss's law^50^40^=
Gaussian distribution^20^20^Normal distribution
gauss^10^10^Gauss (unit)
heptadecagon^2^9^=
Disquisitiones Arithmeticae^1^12^=`],
  ['Enrico Fermi', 'Italian physicist (1901–1954)', 'Science', 200, '', 'Fermi', `
Fermi–Dirac statistics^8^20^=
fermium^9^9^=
Fermi paradox^9^12^=`],
  ['Paul Dirac', 'English physicist (1902–1984)', 'Science', 100, '', 'Dirac', `
Fermi–Dirac statistics^8^20^=
Dirac equation^9^20^=`],
  ['Richard Strauss', 'German composer (1864–1949)', 'Music', 250, '', 'R. Strauss|~Strauss', `
Also sprach Zarathustra^90^60^=^Thus Spoke Zarathustra
Salome^38^49^Salome (opera)
Tone poems^3^3^Tone poems (Strauss)^#tone poems`],
  ['Gustav Klimt', 'Austrian painter (1862–1918)', 'Art', 90, '', 'Klimt', `
The Kiss^60^40^The Kiss (Klimt)`],
  ['Constantin Brâncuși', 'Romanian sculptor (1876–1957)', 'Art', 60, '', 'Brancusi', `
The Kiss^9^20^The Kiss (Brâncuși sculpture)
Bird in Space^50^40^=`]
];
const people = decode(ROWS);
const library = makeLibrary(people);
const person = name => people.find(p => p.name === name);
const titlesFor = (name, typed) => {
  const { works, partial } = lookUp(makeShelf(person(name)), library, typed);
  const titles = works.map(i => person(name).works[i].title);
  return partial ? { part: titles } : titles;
};

// comparing titles

test('titles compare without case, accents, articles, or British spelling', () => {
  assert.equal(plain('Doña Rosita, or the Language of Flowers'), 'dona rosita or the language of flowers');
  assert.equal(keyOf('The Grey Colour'), keyOf('Gray Color'));
  assert.equal(keyOf('Mr. Bennett and Mrs. Brown'), keyOf('Mr Bennett & Mrs Brown'));
  assert.notEqual(keyOf('The Trial'), keyOf('The Castle'));
});

test('numbers compare however they are written', () => {
  assert.equal(keyOf('Nineteen Eighty-Four'), keyOf('1984'));
  assert.equal(keyOf('One Hundred Years of Solitude'), keyOf('100 Years of Solitude'));
  assert.equal(keyOf('The Thousand and One Nights'.replace('The ', 'One ')), keyOf('1001 Nights'));
  assert.equal(keyOf('Henry IV, Part 1'), keyOf('Henry the Fourth, Part One'));
  assert.equal(keyOf('Federalist No. 70'), keyOf('Federalist 70'));
  assert.notEqual(keyOf('Federalist No. 70'), keyOf('Federalist No. 78'));
});

test('a numbered piece reads the same in any order, with or without its key and opus', () => {
  assert.ok(isNumbered(keyWords('Symphony No. 5')));
  assert.equal(keyOf('Fifth Symphony'), keyOf('Symphony No. 5'));
  assert.equal(keyOf('Symphony No. 5 in C minor, Op. 67'), keyOf('5th symphony'));
  assert.notEqual(keyOf('Symphony No. 5'), keyOf('Symphony No. 7'));
  assert.notEqual(keyOf('Waltz in D-flat major, Op. 64, No. 1'), keyOf('Waltz in C-sharp minor, Op. 64, No. 2'));
  assert.notEqual(keyOf('Mass in A major'), keyOf('Mass in D major'), 'the key is all that tells them apart');
});

test("a title's main part stands alone", () => {
  assert.equal(mainPart("Waverley; or, 'Tis Sixty Years Since"), 'Waverley');
  assert.equal(mainPart('Candide, ou l’Optimisme'), 'Candide');
  assert.equal(mainPart('Walden'), 'Walden');
  const mains = titles => {
    const works = titles.map(title => ({ title, forms: [] }));
    const main = mainsOf(works);
    return works.map(work => main(work, work.title));
  };
  assert.deepEqual(mains(['Frankenstein; or, The Modern Prometheus']), ['Frankenstein']);
  assert.deepEqual(mains(['Nocturne: Blue and Gold', 'Nocturne: Grey and Silver']), [null, null], 'two share it');
  assert.deepEqual(mains(['Hamlet: A Study', 'Hamlet']), [null, null], "another work's own title");
  const roch = { title: 'The Feast Day of Saint Roch', forms: ['Venice: The Feast Day of Saint Roch'] };
  assert.equal(mainsOf([roch])(roch, roch.forms[0]), null, 'a label is no title');
});

// the list as the page reads it

test('works.js rows and fixes.js make people', () => {
  assert.deepEqual(person('Henrik Ibsen').works[0], {
    title: "A Doll's House", questions: 300, deep: 300, wiki: "A Doll's House", called: '', forms: ['Et dukkehjem', 'A Doll House'], strict: [], described: []
  });
  assert.equal(person('Octavio Paz').works[1].called, 'Sunstone');
  const great = person('Franz Schubert').works.find(work => work.title === 'Symphony No. 9');
  assert.deepEqual([great.called, great.forms, great.strict], ['Great', ['Great'], ['Great']]);
  assert.deepEqual([person('Richard Strauss').names, person('Richard Strauss').common], [['R. Strauss', 'Strauss'], ['Strauss']]);
  assert.deepEqual(person('Richard Strauss').works[2].described, ['tone poems']);

  const fixed = decode(ROWS, {
    'Henrik Ibsen': { drop: ['Ghosts'], add: ['Brand'], rename: { Catiline: 'Catilina' }, forms: { Brand: '~Fire' }, who: 'playwright' },
    'Gustav Klimt': { leaveOut: true }
  });
  const ibsen = fixed.find(p => p.name === 'Henrik Ibsen');
  assert.equal(ibsen.who, 'playwright');
  assert.ok(!ibsen.works.some(work => work.title === 'Ghosts'));
  assert.deepEqual(ibsen.works.find(work => work.title === 'Brand').strict, ['Fire']);
  assert.deepEqual(ibsen.works.find(work => work.title === 'Catilina').forms, ['Catiline'], 'the old title still counts');
  assert.ok(!fixed.some(p => p.name === 'Gustav Klimt'));
});

test('the page writes a title by the name questions use', () => {
  const shown = (name, title) => shownTitle(person(name).works.find(work => work.title === title));
  assert.deepEqual(shown('Octavio Paz', 'Piedra de Sol'), { title: 'Sunstone', other: 'Piedra de Sol' });
  assert.deepEqual(shown('Ludwig van Beethoven', 'Symphony No. 3'), { title: 'Symphony No. 3 (Eroica)', other: '' });
  assert.deepEqual(shown('Carl Friedrich Gauss', 'heptadecagon'), { title: 'Heptadecagon', other: '' });
  assert.equal(shownTitle({ title: 'mRNA', called: '' }).title, 'mRNA');
  assert.equal(shownTitle({ title: 'i sing of Olaf glad and big', called: '' }).title, 'i sing of Olaf glad and big');
});

test('works.js comes out as it went in', async () => {
  const text = worksFile(people, '2026-12-30');
  const { BUILT, PEOPLE: rows } = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
  assert.equal(BUILT, '2026-12-30');
  const again = decode(rows);
  assert.deepEqual(again.map(p => p.name), people.map(p => p.name).sort((a, b) => a.localeCompare(b)));
  for (const p of people) { assert.deepEqual(again.find(q => q.name === p.name), p); }
});

// points and typed titles

test('points go up as works get rarer, and one no question has used scores 1', () => {
  const points = (questions, deep = 0) => pointsFor({ questions, deep });
  assert.deepEqual([300, 60, 59, 20, 19, 6, 5, 1].map(n => points(n)), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(points(0, 9), 5, 'only in college and open questions');
  assert.equal(points(0, 0), 1);
  assert.equal(points(3, 500), 4, 'harder questions only matter with no high school ones');
});

test('a typed title: exact, another name, a typo, part of it', () => {
  assert.deepEqual(titlesFor('Henrik Ibsen', 'a dolls house'), ["A Doll's House"]);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'Doll House'), ["A Doll's House"]);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'Heda Gablar'), ['Hedda Gabler']);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'Hedda'), { part: ['Hedda Gabler'] });
  assert.deepEqual(titlesFor('Henrik Ibsen', "Ibsen's Ghosts"), ['Ghosts']);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'The Wild Duck by Ibsen'), ['The Wild Duck']);
  assert.deepEqual(titlesFor('Octavio Paz', 'Sunstone'), ['Piedra de Sol']);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', '5th symphony'), ['Symphony No. 5']);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'Eroica'), ['Symphony No. 3']);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'Symphony 4'), [], 'a number is never a typo');
  assert.deepEqual(titlesFor('Plutarch', 'Alexander'), ['Life of Alexander']);
  assert.deepEqual(titlesFor('Carl Friedrich Gauss', 'Gauss law'), ["Gauss's law"]);
  assert.deepEqual(titlesFor('Carl Friedrich Gauss', "Gauss' law"), ["Gauss's law"]);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'Peer'), []);
  assert.deepEqual(titlesFor('Henrik Ibsen', 'wild duck pond'), []);
});

test('a typed title: with another name in brackets, as the page shows it', () => {
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'Symphony No. 3 (Eroica)'), ['Symphony No. 3']);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'symphony 3 (erocia)'), ['Symphony No. 3']);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'Eroica (Symphony No. 3)'), ['Symphony No. 3']);
  // Schubert's ninth is the "Great", not Dvořák's
  assert.deepEqual(titlesFor('Franz Schubert', 'Symphony No. 9 (From the New World)'), []);
  assert.deepEqual(titlesFor('Ludwig van Beethoven', 'Symphony No. 5 (Eroica)'), []);
});

test('a typed title: a word in one title is no typo for another', () => {
  const chekhov = decode([['Anton Chekhov', '', 'Literature', 9, '', '', '\nUncle Vanya^90\nVanka^4\nThe Bet^9']]);
  const typed = text => lookUp(makeShelf(chekhov[0]), makeLibrary(chekhov), text).works.map(i => chekhov[0].works[i].title);
  assert.deepEqual(typed('Vanya'), ['Uncle Vanya']);
  assert.deepEqual(typed('Vanka'), ['Vanka']);
  assert.deepEqual(typed('Vankas'), ['Vanka']);
});

test("a typed title: the maker's own name, or a word for a kind of work, says nothing about which", () => {
  const made = decode([
    ['Carl Friedrich Gauss', '', 'Science', 9, '', 'Gauss', "\nGauss's law^50^40^^Gauss\nGauss map^1"],
    ['Enrico Fermi', '', 'Science', 9, '', 'Fermi', '\nfermi^1^1\nFermi paradox^9^12'],
    ['Philip Larkin', '', 'Literature', 9, '', 'Larkin', '\nThe Whitsun Weddings^9^9\nPoem about Oxford\nSelected Letters']
  ]);
  const typed = (i, text) => {
    const { works, vague } = lookUp(makeShelf(made[i]), makeLibrary(made), text);
    return vague ? 'vague' : works.map(k => made[i].works[k].title);
  };
  for (const text of ['Gauss', 'Carl Gauss', 'Carl Friedrich Gauss']) { assert.equal(typed(0, text), 'vague', text); }
  assert.deepEqual(typed(0, 'Gauss map'), ['Gauss map']);
  assert.deepEqual(typed(1, 'Fermi'), ['fermi'], 'unless that is the whole title');
  for (const text of ['poem', 'letters']) { assert.equal(typed(2, text), 'vague', text); }
  assert.deepEqual(typed(2, 'Selected Letters'), ['Selected Letters']);
  assert.deepEqual(typed(2, 'Poem about Oxford'), ['Poem about Oxford']);
});

test('a typed title: opus and catalog numbers', () => {
  const composers = decode([
    ['Ludwig van Beethoven', '', 'Music', 9, '', 'Beethoven', '\nSymphony No. 7^90^^^Op. 92\nString Quartet No. 15^9^^^Op. 132'],
    ['Wolfgang Amadeus Mozart', '', 'Music', 9, '', 'Mozart', '\nEine kleine Nachtmusik^90^^^K. 525\nSymphony No. 40^90^^^K. 550']
  ]);
  const typed = (i, text) => lookUp(makeShelf(composers[i]), makeLibrary(composers), text).works.map(k => composers[i].works[k].title);
  for (const text of ['Op. 92', 'opus 92', 'op92', 'Beethoven’s Op. 92']) { assert.deepEqual(typed(0, text), ['Symphony No. 7'], text); }
  for (const text of ['K. 525', 'K525', 'KV 525', 'Köchel 525', 'k 525']) { assert.deepEqual(typed(1, text), ['Eine kleine Nachtmusik'], text); }
  assert.deepEqual(typed(1, 'K. 551'), []);
});

test('a typed title: parts, nicknames with the kind of piece, and symphonies by their number', () => {
  const makers = decode([
    ['William Shakespeare', '', 'Literature', 9, '', 'Shakespeare', '\nHenry IV, Part 1^90^^^Henry IV\nHenry IV, Part 2^60\nTwelfth Night^90'],
    ['Ludwig van Beethoven', '', 'Music', 9, '', 'Beethoven', '\nSymphony No. 5^90^^^Beethoven\'s Fifth\nSymphony No. 6^90^^^Pastoral\nPiano Sonata No. 8^50^^^Pathétique\nPiano Concerto No. 5^50^^^Emperor'],
    ['John Keats', '', 'Literature', 9, '', 'Keats', '\nOde on a Grecian Urn^90']
  ]);
  const typed = (i, text) => lookUp(makeShelf(makers[i]), makeLibrary(makers), text).works.map(k => makers[i].works[k].title);
  assert.deepEqual(typed(0, 'Henry IV: Part II'), ['Henry IV, Part 2']);
  assert.deepEqual(typed(0, 'Henry IV: Part One'), ['Henry IV, Part 1']);
  assert.deepEqual(typed(0, 'Twelfth Night, or What You Will'), ['Twelfth Night']);
  for (const text of ["Beethoven's Sixth", 'Beethoven 6', "Beethoven's 6th", 'Pastoral Symphony', "Beethoven's Pastoral Symphony"]) { assert.deepEqual(typed(1, text), ['Symphony No. 6'], text); }
  assert.deepEqual(typed(1, "Beethoven's Seventh"), []);
  assert.deepEqual(typed(1, 'Pathétique Piano Sonata'), ['Piano Sonata No. 8']);
  assert.deepEqual(typed(1, 'Pathétique Symphony'), [], "that's Tchaikovsky's");
  assert.deepEqual(typed(1, 'Beethoven Emperor Concerto'), ['Piano Concerto No. 5']);
  assert.deepEqual(typed(2, "Keats' Ode on a Grecian Urn"), ['Ode on a Grecian Urn']);
});

test("someone else's title says whose, unless too many share it", () => {
  const names = text => ownersOf(library, text).map(i => people[i].name);
  assert.deepEqual(names('Hedda Gabler'), ['Henrik Ibsen']);
  assert.deepEqual(names('The Kiss').sort(), ['Constantin Brâncuși', 'Gustav Klimt']);
  assert.deepEqual(names('The Burial Mound'), [], 'a work no question has used costs nobody a point');
  const kisses = ['Ann Aa', 'Bob Bb', 'Cat Cc', 'Dan Dd'].map(name => [name, '', 'Art', 9, '', '', '\nThe Kiss^9']);
  assert.deepEqual(ownersOf(makeLibrary(decode(kisses)), 'The Kiss'), []);
  const flutes = [['Ingmar Bergman', 2], ['Wolfgang Amadeus Mozart', 150]].map(([name, n]) => [name, '', 'Music', 9, '', '', `\nThe Magic Flute^${n}`]);
  assert.deepEqual(ownersOf(makeLibrary(decode(flutes)), 'The Magic Flute'), [1], 'Bergman only filmed it');
  const hamlets = [['Franz Liszt', 3], ['William Shakespeare', 180], ['John Everett Millais', 2], ['Pyotr Ilyich Tchaikovsky', 5]].map(([name, n]) => [name, '', 'Music', 9, '', '', `\nHamlet^${n}`]);
  assert.deepEqual(ownersOf(makeLibrary(decode(hamlets)), 'Hamlet'), [1], 'the others are barely asked');
});

test('a typed title: swapped letters are one slip, and a number word can have one', () => {
  const list = decode([['Ann Aa', '', 'Literature', 9, '', '', '\nMacbeth^90\nThe Second Coming^40\nTwelfth Night^30\nFifth Business^9\nSymphony No. 5^9\nSymphony No. 7^9']]);
  const say = text => {
    const { kind, work } = submit(newGame(list[0]), makeLibrary(list), text);
    return work === undefined ? kind : list[0].works[work].title;
  };
  assert.equal(say('Macbeht'), 'Macbeth');
  assert.equal(say('Mcabeht'), 'unknown', 'two slips in a short title');
  assert.equal(say('The Secondd Coming'), 'The Second Coming');
  assert.equal(say('Twefth Night'), 'Twelfth Night');
  assert.equal(say('Sixth Business'), 'unknown');
  assert.equal(say('Symphnoy No. 7'), 'Symphony No. 7');
  assert.equal(say('Symphony No. 8'), 'unknown');
  assert.equal(say('Symphony No.'), 'unknown', 'which one, it doesn\u2019t say');
});

test("someone else's title isn't a loose slip for this person's, or a piece of an obscure one", () => {
  const list = decode([
    ['Virginia Woolf', '', 'Literature', 9, '', '', '\nThe Waves^19\nJacob\u2019s Room^9\nThe Haunted Swan'],
    ['Edgar Allan Poe', '', 'Literature', 9, '', '', '\nThe Raven^100'],
    ['George Bernard Shaw', '', 'Literature', 9, '', '', '\nCandida^5\nSaint Joan^9'],
    ['Voltaire', '', 'Literature', 9, '', '', '\nCandide^90'],
    ['Matthew Bourne', '', 'Film & Dance', 9, '', '', '\nThe Swan^40']
  ]);
  const books = makeLibrary(list);
  const say = (i, text) => {
    const { kind, work } = submit(newGame(list[i]), books, text);
    return work === undefined ? kind : `${kind}: ${list[i].works[work].title}`;
  };
  assert.equal(say(0, 'The Raven'), 'wrong');
  assert.equal(say(0, 'The Wavse'), 'right: The Waves', 'a slip for nobody else\u2019s title');
  assert.equal(say(0, 'The Swan'), 'wrong', 'part of one no question has used');
  assert.equal(say(0, 'Haunted'), 'right: The Haunted Swan');
  assert.equal(say(2, 'Candide'), 'right: Candida', 'one letter off');
  assert.equal(say(2, 'raven'), 'wrong');
});

test('a whole round: points, repeats, wrong answers, unknown titles, and the end', () => {
  const game = newGame(person('Henrik Ibsen'));
  const say = text => submit(game, library, text);
  assert.deepEqual([say("A Doll's House").points, say('Ghosts').points, say('Wild Duck').points, say('Catiline').points], [1, 2, 3, 5]);
  assert.equal(say('The Burial Mound').points, 1);
  assert.equal(game.score, 12);
  assert.equal(say('a doll house').kind, 'repeat');
  const klimt = say('The Labyrinth of Solitude');
  assert.equal(klimt.kind, 'wrong');
  assert.deepEqual(klimt.owners.map(p => p.name), ['Octavio Paz']);
  assert.equal(game.score, 11);
  assert.equal(say('Labyrinth of Solitude').kind, 'wrong');
  say('the labyrinth of solitude');
  assert.equal(game.score, 10, 'the same wrong title is charged once');
  assert.equal(say('Flurbles').kind, 'unknown');
  assert.equal(game.score, 10);
  assert.equal(say('   ').kind, 'empty');
  finish(game);
  assert.equal(say('Hedda Gabler').kind, 'empty', 'nothing counts once it is over');
});

test('part of a title means one that has come up', () => {
  const [author] = decode([['Ann Author', '', 'Literature', 90, '', 'Author', `
The Raven King^40^9
A Raven at Noon
The Raven's Wing
The Silver Castle^3
The Copper Castle^2`]]);
  const shelves = makeLibrary([author]);
  const game = newGame(author);
  const say = text => submit(game, shelves, text);
  assert.equal(author.works[say('raven').work].title, 'The Raven King');
  assert.equal(say('raven').kind, 'repeat', 'not one of the others the second time');
  assert.equal(say('castle').kind, 'which');
  assert.equal(say('silver').kind, 'right');
  assert.equal(author.works[say('castle').work].title, 'The Copper Castle', 'the only one left');
  assert.equal(say('A Raven at Noon').points, 1);

  // "concerto" is a word in many people's titles, and all of one of Stravinsky's
  const composers = decode(['Beethoven', 'Stravinsky', ...'abcdefghijkl'].map(name => [name, '', 'Music', 9, '', '', name === 'Stravinsky' ? '\nConcerto^9' : '\nPiano Concerto No. 1^9']));
  const round = newGame(composers[0]);
  assert.equal(submit(round, makeLibrary(composers), 'concerto').kind, 'which');
  assert.equal(round.score, 0);
});

test("who's next: by subject, the most asked, nobody seen lately", () => {
  assert.deepEqual(choices(people, { subject: 'Art' }).map(i => people[i].name), ['Gustav Klimt', 'Constantin Brâncuși']);
  const four = '\nW^1\nX^1\nY^0^2\nZ^0^1';
  const known = decode([['A', '', 'Art', WELL_KNOWN, '', '', four], ['B', '', 'Art', WELL_KNOWN - 1, '', '', four], ['C', '', 'Art', WELL_KNOWN, '', '', '\nX^99\nY^0^0\nZ^0^0\nW^0^0']]);
  assert.deepEqual(choices(known, { wellKnown: true }), [0], 'nobody with one asked work');
  assert.deepEqual(choices(known), [0, 1, 2]);
  assert.equal(draw(people, []), null);
  const artists = choices(people, { subject: 'Art' });
  for (const r of [0, 0.5, 0.999]) { assert.equal(people[draw(people, artists, () => r, ['Gustav Klimt'])].name, 'Constantin Brâncuși'); }
});

// counting questions

/** Counts some questions, and says how many each work was credited with. */
function count (questions, who = people) {
  const counter = makeCounter(who);
  for (const q of questions) { counter.add({ d: 3, c: 'Literature', a: '', ...q }); }
  const found = {};
  counter.results().forEach((result, i) => result.works.forEach((work, k) => {
    if (work.questions + work.deep) { found[`${who[i].name.split(' ').pop()}: ${who[i].works[k].title}`] = work.questions + work.deep; }
  }));
  return found;
}

test('counting: a title needs capitals, quotes, italics, or to be the answer, and its maker', () => {
  assert.deepEqual(count([{ q: 'This author wrote about Nora Helmer in <i>A Doll’s House</i>.', a: 'Henrik <b><u>Ibsen</u></b>' }]), { "Ibsen: A Doll's House": 1 });
  assert.deepEqual(count([{ q: 'Osvald inherits syphilis in this play by Henrik Ibsen.', a: '<i><b><u>Ghosts</u></b></i>' }]), { 'Ibsen: Ghosts': 1 });
  assert.deepEqual(count([{ q: 'Ibsen’s characters see ghosts everywhere.', a: 'Norway' }]), {}, 'plain ghosts');
  assert.deepEqual(count([{ q: 'He wrote “Ghosts.”', a: 'someone else' }]), {}, 'no maker named');
});

test('counting: a shared title goes to the maker beside it, or the one answered with', () => {
  assert.deepEqual(count([{ q: 'Unlike Brancusi, who carved <i>Bird in Space</i>, Gustav Klimt painted “The Kiss.”', a: 'gold leaf' }]), { 'Brâncuși: Bird in Space': 1, 'Klimt: The Kiss': 1 });
  assert.deepEqual(count([{ q: 'Name this artist of “The Kiss,” who is often compared with Klimt though he worked in stone.', a: 'Constantin <b><u>Brancusi</u></b>' }]), { 'Brâncuși: The Kiss': 1 });
});

test('counting: laws and things need no capitals, and count for everyone they are named for', () => {
  assert.deepEqual(count([{ q: 'Electrons obey Fermi-Dirac statistics.', a: '<b><u>spin</u></b>' }]), { 'Fermi: Fermi–Dirac statistics': 1, 'Dirac: Fermi–Dirac statistics': 1 });
  assert.deepEqual(count([{ q: 'Gauss law gives the flux.', a: 'field' }, { q: "By Gauss's law, it is zero.", a: 'field' }]), { "Gauss: Gauss's law": 2 });
  assert.deepEqual(count([{ q: 'Gauss constructed the heptadecagon.', a: 'compass' }]), { 'Gauss: heptadecagon': 1 });
  assert.deepEqual(count([{ q: 'It has a field of forty gauss.', a: 'magnet' }]), { 'Gauss: gauss': 1 });
  assert.deepEqual(count([{ q: 'Gauss was a child prodigy.', a: 'mathematician' }]), {}, 'the man is not the unit');
  assert.deepEqual(count([{ q: 'A gaussian distribution is bell-shaped.', a: 'normal' }]), { 'Gauss: Gaussian distribution': 1 }, '"Gaussian" names him');
});

test('counting: part of a longer title is not the title, and a plain word needs quotes', () => {
  const quintet = decode([['Franz Schubert', '', 'Music', 1, '', 'Schubert', '\nQuintet^1\nTrout Quintet^1']]);
  assert.deepEqual(count([{ q: 'Schubert wrote the Trout Quintet.', a: 'fish' }], quintet), { 'Schubert: Trout Quintet': 1 });
  assert.deepEqual(count([{ q: 'Schubert was a Great composer.', a: 'song' }]), {});
  assert.deepEqual(count([{ q: 'Schubert wrote a symphony nicknamed “Great.”', a: 'song' }]), { 'Schubert: Symphony No. 9': 1 });
});

/** The same question `n` times, to give a word a life of its own. */
const often = (n, q, a = 'x') => Array.from({ length: n }, () => ({ q, a }));

test('counting: without its maker, a wording counts only if it mostly comes with them', () => {
  const named = { q: 'Ibsen wrote <i>When We Dead Awaken</i>.', a: 'Norway' };
  const alone = { q: 'Rubek appears in <i>When We Dead Awaken</i>.', a: 'Norway' };
  assert.deepEqual(count([named, named, named, alone]), { 'Ibsen: When We Dead Awaken': 4 });
  assert.deepEqual(count([named, alone, alone]), { 'Ibsen: When We Dead Awaken': 1 });
});

test("counting: without its maker, a title others share is nobody's, unless it's nearly always one's", () => {
  const two = decode([
    ['Matthew Arnold', '', 'Literature', 9, '', '', '\nDover Beach^9'],
    ['Samuel Barber', '', 'Music', 9, '', '', '\nDover Beach^9']
  ]);
  const alone = { q: 'Ignorant armies clash by night in “Dover Beach.”', a: 'x' };
  const poem = often(20, 'Matthew Arnold wrote “Dover Beach.”');
  const song = often(3, 'Samuel Barber set “Dover Beach” to music.');
  assert.deepEqual(count([...poem, alone], two), { 'Arnold: Dover Beach': 21 });
  assert.deepEqual(count([...poem, ...song.slice(1), alone], two), { 'Arnold: Dover Beach': 21, 'Barber: Dover Beach': 2 });
  assert.deepEqual(count([...poem, ...song, alone], two), { 'Arnold: Dover Beach': 20, 'Barber: Dover Beach': 3 });
});

test("counting: without its maker, the question's category says whose a title is", () => {
  const edward = decode([['Christopher Marlowe', '', 'Literature', 9, '', 'Marlowe', '\nEdward II^9']]);
  const plays = often(4, 'Marlowe wrote <i>Edward II</i>.');
  const answer = { q: 'He exiles Piers Gaveston.', a: '<b><u>Edward II</u></b>' };
  assert.deepEqual(count([...plays, answer], edward), { 'Marlowe: Edward II': 5 });
  assert.deepEqual(count([...plays, { ...answer, c: 'History' }], edward), { 'Marlowe: Edward II': 4 }, 'the king himself');

  const two = decode([
    ['William Shakespeare', '', 'Literature', 9, '', 'Shakespeare', '\nRomeo and Juliet^9'],
    ['Pyotr Ilyich Tchaikovsky', '', 'Music', 9, '', 'Tchaikovsky', '\nRomeo and Juliet^9']
  ]);
  const named = [...often(4, 'Shakespeare wrote <i>Romeo and Juliet</i>.'), ...often(4, 'Tchaikovsky wrote <i>Romeo and Juliet</i>.').map(q => ({ ...q, c: 'Fine Arts' }))];
  const alone = { q: 'Two families feud in <i>Romeo and Juliet</i>.', a: 'x' };
  assert.deepEqual(count([...named, alone], two), { 'Shakespeare: Romeo and Juliet': 5, 'Tchaikovsky: Romeo and Juliet': 4 });
  assert.deepEqual(count([...named, { ...alone, c: 'Fine Arts' }], two), { 'Shakespeare: Romeo and Juliet': 4, 'Tchaikovsky: Romeo and Juliet': 5 });
});

test('counting: without its maker, one word counts only if it is hardly ever a plain word', () => {
  const two = decode([
    ['Elie Wiesel', '', 'Literature', 9, '', '', '\nNight^9'],
    ['George Eliot', '', 'Literature', 9, '', '', '\nMiddlemarch^9']
  ]);
  const named = [...often(4, 'Elie Wiesel wrote <i>Night</i>.'), ...often(4, 'George Eliot wrote <i>Middlemarch</i>.')];
  const alone = [{ q: 'It appears in <i>Night</i>.', a: 'x' }, { q: 'It appears in <i>Middlemarch</i>.', a: 'x' }];
  assert.deepEqual(count([...named, ...alone, ...often(30, 'He left at night.')], two), { 'Wiesel: Night': 4, 'Eliot: Middlemarch': 5 });
  const answers = [{ q: 'Name this novel.', a: '<b><u>Middlemarch</u></b>' }];
  assert.deepEqual(count([...named, ...answers], two), { 'Wiesel: Night': 4, 'Eliot: Middlemarch': 5 });
  assert.deepEqual(count([...named, ...answers, ...often(9, 'Dorothea lives near Middlemarch.')], two), { 'Wiesel: Night': 4, 'Eliot: Middlemarch': 4 }, 'an answer could be the town');
});

test('counting: words only in capitals need their maker beside them, or mostly around them', () => {
  const two = decode([
    ['Homer', '', 'Literature', 9, '', '', '\nThe Iliad^9'],
    ['José Martí', '', 'Literature', 9, '', 'Martí', '\nCuba^9']
  ]);
  const poet = { q: 'Achilles sulks for most of the Iliad, a poem usually credited to a blind man from Chios or Smyrna.', a: 'Homer' };
  const rebel = { q: 'This poet died fighting for the independence of Cuba at the battle of Dos Ríos, in 1895.', a: 'José Martí' };
  assert.deepEqual(count([poet, rebel, ...often(3, 'Achilles rages in the Iliad.'), ...often(300, 'Cuba is an island.')], two), { 'Homer: The Iliad': 1 });
  assert.deepEqual(count([{ q: 'He translated Martí’s Cuba.', a: 'x' }, ...often(300, 'Cuba is an island.')], two), { 'Martí: Cuba': 1 });
});

test('counting: most of a title has to be in capitals, unless its own spelling has few', () => {
  const debussy = decode([['Claude Debussy', '', 'Music', 9, '', 'Debussy', '\nLa mer^9\nThe Girl with the Flaxen Hair^9']]);
  assert.deepEqual(count([{ q: 'Debussy wrote La mer.', a: 'x' }, { q: 'Debussy wrote The Girl with the Flaxen Hair.', a: 'x' }], debussy), { 'Debussy: La mer': 1, 'Debussy: The Girl with the Flaxen Hair': 1 });
  assert.deepEqual(count([{ q: 'Debussy grew up by la mer.', a: 'x' }, { q: 'Debussy knew the Girl with the flaxen hair.', a: 'x' }], debussy), {});
});

test('counting: numbered pieces, however the number is written', () => {
  const pieces = decode([
    ['Wolfgang Amadeus Mozart', '', 'Music', 9, '', 'Mozart', '\nSymphony No. 1^9\nSymphony No. 31^9'],
    ['Johann Wolfgang von Goethe', '', 'Literature', 9, '', 'Goethe', '\nFaust, Part Two^9'],
    ['Ludwig van Beethoven', '', 'Music', 9, '', 'Beethoven', '\nSymphony No. 7^9^^^Op. 92']
  ]);
  for (const first of ['First Symphony', '1st Symphony', 'Symphony No. 1']) { assert.deepEqual(count([{ q: `Mozart was eight when he wrote his ${first}.`, a: 'x' }], pieces), { 'Mozart: Symphony No. 1': 1 }, first); }
  assert.deepEqual(count([{ q: 'Mozart’s thirty-first symphony is named for Paris.', a: 'x' }], pieces), {}, 'not his first');
  for (const part of ['Part Two', 'Part II', 'Part 2']) { assert.deepEqual(count([{ q: `Goethe wrote <i>Faust, ${part}</i>.`, a: 'x' }], pieces), { 'Goethe: Faust, Part Two': 1 }, part); }
  for (const number of ['Opus 92', 'Op. 92']) { assert.deepEqual(count([{ q: `Beethoven’s ${number} is in A major.`, a: 'x' }], pieces), { 'Beethoven: Symphony No. 7': 1 }, number); }
});

test('counting: a word in a longer title or a phrase is not the title', () => {
  const james = decode([['William James', '', 'Philosophy', 9, '', '', '\nThe Principles of Psychology^9\nPsychology^9\nThe American^9']]);
  assert.deepEqual(count([{ q: 'William James wrote The Principles of Psychology.', a: 'x' }], james), { 'James: The Principles of Psychology': 1 });
  assert.deepEqual(count([{ q: 'Name this American, William James.', a: 'x' }, { q: 'William James left the Republic of Psychology.', a: 'x' }], james), {});
  assert.deepEqual(count([{ q: 'William James wrote The American.', a: 'x' }], james), { 'James: The American': 1 });
});

test('counting: a tie goes to whoever is asked more, in whatever order the list comes', () => {
  const rows = [
    ['Clara Schumann', '', 'Music', 7, '', 'Clara Wieck|~Schumann', '\nPiano Concerto No. 1^1^^^Piano Concerto'],
    ['Robert Schumann', '', 'Music', 111, '', 'Schumann', '\nPiano Concerto^32^\nSymphony No. 1^9^^^Spring']
  ];
  for (const list of [rows, [...rows].reverse()]) {
    assert.deepEqual(count([{ q: 'Schumann’s Piano Concerto is in A minor.', a: 'x' }], decode(list)), { 'Schumann: Piano Concerto': 1 }, 'Robert’s, not Clara’s');
  }
});

test('counting: "A Tempest" needs its article', () => {
  const tempests = decode([
    ['Aimé Césaire', '', 'Literature', 9, '', '', '\nUne Tempête^9^^^A Tempest'],
    ['William Shakespeare', '', 'Literature', 9, '', '', '\nThe Tempest^9']
  ]);
  assert.deepEqual(count([{ q: 'Aimé Césaire answered Shakespeare with <i>A Tempest</i>.', a: 'x' }], tempests), { 'Césaire: Une Tempête': 1 });
  assert.deepEqual(count([{ q: 'William Shakespeare wrote <i>The Tempest</i>, which Aimé Césaire rewrote.', a: 'x' }], tempests), { 'Shakespeare: The Tempest': 1 });
  assert.deepEqual(count([{ q: 'Aimé Césaire moved <i>The Tempest</i> to Haiti.', a: 'x' }], tempests), {});
  const both = [...often(9, 'William Shakespeare wrote <i>The Tempest</i>.'), ...often(9, 'Aimé Césaire wrote <i>A Tempest</i>.')];
  assert.deepEqual(count([...both, { q: 'Prospero is in <i>The Tempest</i>.', a: 'x' }], tempests), { 'Shakespeare: The Tempest': 10, 'Césaire: Une Tempête': 9 });
  assert.deepEqual(count([...both, { q: 'Prospero is in <i>A Tempest</i>.', a: 'x' }], tempests), { 'Shakespeare: The Tempest': 9, 'Césaire: Une Tempête': 10 });
});

test('counting: a common family name needs more than a plain word beside it', () => {
  const salome = often(300, 'Salome danced for Herod.');
  assert.deepEqual(count([{ q: 'Strauss wrote Salome.', a: 'x' }, ...salome]), {});
  assert.deepEqual(count([{ q: 'Richard Strauss wrote Salome.', a: 'x' }, ...salome]), { 'Strauss: Salome': 1 });
  assert.deepEqual(count([{ q: 'Strauss wrote <i>Salome</i>.', a: 'x' }, ...salome]), { 'Strauss: Salome': 1 });
  assert.deepEqual(count([{ q: 'Strauss wrote Also sprach Zarathustra.', a: 'x' }]), { 'Strauss: Also sprach Zarathustra': 1 });
});

test('counting: a work two people made counts for each one named', () => {
  const film = decode([
    ['Luis Buñuel', '', 'Film & Dance', 9, '', 'Buñuel', '\nUn Chien Andalou^9^^='],
    ['Salvador Dalí', '', 'Art', 9, '', 'Dalí', '\nUn Chien Andalou^9^^=']
  ]);
  assert.deepEqual(count([{ q: 'Dalí and Buñuel made <i>Un Chien Andalou</i>.', a: 'x' }], film), { 'Buñuel: Un Chien Andalou': 1, 'Dalí: Un Chien Andalou': 1 });
  assert.deepEqual(count([{ q: 'Dalí helped to make <i>Un Chien Andalou</i>.', a: 'x' }], film), { 'Dalí: Un Chien Andalou': 1 });
});

test('counting: a title questions describe in lower case needs only its maker', () => {
  assert.deepEqual(count([{ q: 'Liszt’s tone poems came before those of Richard Strauss.', a: 'x' }]), { 'Strauss: Tone poems': 1 });
  assert.deepEqual(count([{ q: 'Liszt invented tone poems.', a: 'x' }]), {});
});

test('counting: high school and harder questions are kept apart', () => {
  const counter = makeCounter(people);
  counter.add({ d: 3, q: 'Ibsen wrote <i>Ghosts</i>.', a: 'x' });
  counter.add({ d: 8, q: 'Ibsen wrote <i>Ghosts</i> and <i>Ghosts</i> again.', a: 'x' });
  const ibsen = counter.results()[0];
  const ghosts = ibsen.works[person('Henrik Ibsen').works.findIndex(work => work.title === 'Ghosts')];
  assert.deepEqual(ghosts, { questions: 1, deep: 1 });
  assert.equal(ibsen.questions, 1, 'his high school questions');
});

test('counting: how a question is read', () => {
  const { words, runs, answer, parts } = readQuestion({ q: 'For 10 points each:', p: ['Name this play.'], a: ['<i>Ghosts</i> [prompt on Spirits]'] });
  assert.deepEqual(words, ['for', '10', 'points', 'each', 'name', 'this', 'play', 'ghosts', 'prompt', 'on', 'spirits']);
  assert.deepEqual(answer.slice(7), [true, false, false, false], 'a prompt is no answer');
  assert.ok(runs[7]);
  assert.deepEqual([parts[0], parts[4]], [0, 1]);
  assert.deepEqual(writings('Symphony No. 5'), ['symphony no 5', 'symphony number 5', 'symphony 5', '5th symphony', 'fifth symphony']);
});

// the built list

const built = decode(PEOPLE, FIXES);

test('the list: everyone has a subject, a description, and works to name', () => {
  assert.ok(built.length > 1400, `${built.length} people`);
  assert.equal(new Set(built.map(p => p.name)).size, built.length);
  for (const p of built) {
    assert.ok(SUBJECTS.includes(p.subject), `${p.name}: ${p.subject}`);
    assert.ok(p.who.length > 5, `${p.name} has no description`);
    assert.ok(p.works.filter(cameUp).length >= 1, `${p.name} has no work any question has used`);
    assert.ok(p.works.length >= 4, `${p.name} has ${p.works.length} works`);
  }
  for (const subject of SUBJECTS) { assert.ok(choices(built, { subject, wellKnown: true }).length >= 5, `${subject} has too few of the most asked`); }
});

test('the list: titles are clean, and each is one work', () => {
  for (const p of built) {
    const seen = new Set();
    for (const work of p.works) {
      for (const text of [work.title, ...work.forms]) {
        assert.ok(text && text === text.trim() && !/[\^|\n]|<\w|&\w+;|\[\[|\]\]|''|\s{2}|,,/.test(text), `${p.name}: “${text}”`);
        if (p.name !== 'E. E. Cummings') { assert.equal(text.split('(').length, text.split(')').length, `${p.name}: “${text}”`); }
      }
      const title = plain(work.title);
      assert.ok(title, `${p.name}: “${work.title}”`);
      assert.ok(!seen.has(title), `${p.name} has “${work.title}” twice`);
      seen.add(title);
    }
  }
});

test('the list: typing a title, as listed or as the page shows it, finds that work', () => {
  const all = makeLibrary(built);
  for (const p of built) {
    const shelf = makeShelf(p);
    const names = [p.name, ...p.names].slice(0, 2).map(plain);
    p.works.forEach((work, i) => {
      for (const text of new Set([work.title, ...work.forms, shownTitle(work).title])) {
        if (text !== work.title && names.includes(plain(text))) { continue; } // "Mach" for Mach's number
        assert.ok(lookUp(shelf, all, text).works.includes(i), `${p.name}: “${text}” doesn't find “${work.title}”`);
      }
    });
  }
});

test('the list: famous works are there, and score as they should', () => {
  const works = name => built.find(p => p.name === name).works;
  const find = (name, title) => works(name).find(work => [work.title, ...work.forms].some(form => plain(form) === plain(title)));
  const most = [
    ['Henrik Ibsen', "A Doll's House"], ['Jane Austen', 'Pride and Prejudice'], ['Leonardo da Vinci', 'Mona Lisa'], ['Ludwig van Beethoven', 'Eroica'],
    ['Plato', 'Republic'], ['Adam Smith', 'The Wealth of Nations'], ['Vincent van Gogh', 'The Starry Night'], ['Frank Lloyd Wright', 'Fallingwater']
  ];
  for (const [name, title] of most) { assert.equal(pointsFor(find(name, title) ?? {}), 1, `${name}: ${title}`); }
  assert.ok(find('Bob Dylan', 'Shelter from the Storm'));
  assert.ok(find('Fyodor Dostoevsky', 'The Double').questions < find('Fyodor Dostoevsky', 'Crime and Punishment').questions);
});
