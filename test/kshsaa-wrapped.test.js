// The Wrapped's numbers: a school year of Anki, practice, and tournaments,
// the awards, and each senior's best numbers. Run with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CATEGORY_BY_QUESTION } from '../server/kshsaa/round-shape.js';
import { tournamentGame } from '../server/kshsaa/tournament-game.js';
import { cardsOf, listOf, slugOf } from '../client/kshsaa/wrapped/cards.js';
import { crc32, zipOf } from '../client/kshsaa/wrapped/zip.js';
import { slidesOf } from '../client/kshsaa/wrapped/slides.js';
import { displayAnswer, finishOf, mostHeard, namesOf, schoolYearOf, seniorsIn, wrappedOf, yearDays } from '../server/kshsaa/wrapped.js';

const same = name => name;

// A round typed in from a sheet. us: question number -> [player, +10 or -5];
// them: question number -> +10. The regular order reads World Language at 1,
// Language Arts at 2-4, and Science/Health at 5-7.
function round (opponent, { n = '1', stage = '', mode = 'recorded', players = ['Avery', 'Blake'], us = {}, them = {}, tournament = 'Hays JV', date = '2026-11-14', level = 'jv' } = {}) {
  return tournamentGame({
    tournament,
    date,
    level,
    round: n,
    stage,
    team: 'SJA',
    opponent,
    opponentMode: mode,
    players: players.map(name => ({ name })),
    questions: CATEGORY_BY_QUESTION.map((category, i) => ({
      category,
      us: us[i + 1] ? { player: us[i + 1][0], value: us[i + 1][1] } : null,
      them: them[i + 1] ?? null
    }))
  }, same);
}

// A practice game read on the site: teams of names, and buzzes as
// [player, team, question number, value, word index, category]
function practice (date, teams, buzzes, { words = [20, 10, 30, 40], ids = ['q1', 'q2', 'q3', 'q4'] } = {}) {
  return {
    kind: 'practice',
    level: 'varsity',
    playedAt: new Date(date + 'T22:00:00Z'),
    tossupsRead: words.length,
    wordCounts: words,
    questionIds: ids,
    teams: Object.entries(teams).map(([name, players]) => ({ name, players })),
    buzzes: buzzes.map(([player, team, questionNumber, value, wordIndex, category]) => ({
      player, team, questionNumber, value, wordIndex, wordCount: words[questionNumber - 1], category
    }))
  };
}

const roster = [
  { name: 'Avery', grade: 12 },
  { name: 'Blake', grade: '12' },
  { name: 'Casey', grade: 11 },
  { name: 'Drew', grade: 9 },
  { name: 'Coach Pat', coach: true }
];
const ankiPlayers = [{ _id: 'a', name: 'Avery' }, { _id: 'c', name: 'Casey' }];
const ankiDays = [
  { player: 'a', day: '2026-12-01', reviews: 100, seconds: 1000 },
  { player: 'a', day: '2026-12-02', reviews: 50, seconds: 600 },
  { player: 'a', day: '2026-12-04', reviews: 30, seconds: 300 },
  // clicked through: 1,500 cards in 17 minutes count one per 3 seconds
  { player: 'c', day: '2026-12-01', reviews: 1500, seconds: 1020, newCards: 300 },
  { player: 'c', day: '2026-12-02', reviews: 10, seconds: 100 },
  { player: 'c', day: '2026-12-03', reviews: 10, seconds: 100 },
  // last school year, and a player who was removed
  { player: 'c', day: '2026-07-30', reviews: 999, seconds: 9990 },
  { player: 'gone', day: '2026-12-01', reviews: 500, seconds: 5000 }
];
const games = [
  round('Hays', { us: { 2: ['Avery', 10], 3: ['Blake', 10] }, them: { 1: 10 } }),
  round('Spring Hill', { n: '2', us: { 2: ['Avery', 10], 5: ['Avery', 10], 6: ['Avery', 10] }, them: { 1: 10 } }),
  round('', { n: '3', mode: 'chair', players: ['Avery'], us: { 2: ['Avery', 10] } }),
  round('Springhill', { stage: 'final', us: { 2: ['Avery', 10], 3: ['Blake', 10], 4: ['Avery', 10] }, them: { 1: 10 } }),
  round('Lawrence', { tournament: 'Lawrence Varsity', date: '2026-11-18', level: 'varsity', players: ['Casey'], us: { 2: ['Casey', -5] }, them: { 1: 10, 2: 10 } }),
  practice('2026-12-03', { A: ['Avery', 'Mr. Teach'], B: ['Blake', 'Drew'] }, [
    ['Avery', 'A', 1, 10, 1, 'Language Arts'],
    ['Blake', 'B', 2, -5, 3, 'Language Arts'],
    // after the other team missed: a rebound, which says nothing about speed
    ['Mr. Teach', 'A', 2, 10, 9, 'Language Arts'],
    ['Drew', 'B', 3, 10, 29, 'Science/Health']
  ]),
  practice('2026-12-05', { A: ['Avery'], B: ['Casey'] }, [
    ['Avery', 'A', 1, 10, 5, 'Language Arts'],
    ['Casey', 'B', 2, 10, 2, 'Mathematics']
  ], { words: [10, 10], ids: ['q5', 'q6'] }),
  // next school year
  practice('2027-08-20', { A: ['Avery'] }, [['Avery', 'A', 1, 10, 0, 'Language Arts']])
];
const answers = new Map([
  ['q1', { answer: 'Holes [accept Holes by Louis Sachar]', plain: true }],
  ['q5', { answer: 'The Last Supper', plain: true }],
  ['q6', { answer: '42', plain: false }]
]);
const W = wrappedOf({ games, roster, ankiPlayers, ankiDays, read: ['q1', 'q5', 'q6', 'q5'], answers }, '2026-27', '2026-12-16');

test('a school year runs from August 1, and covers today when it is the current one', () => {
  assert.equal(schoolYearOf('2026-08-01'), '2026-27');
  assert.equal(schoolYearOf('2027-07-31'), '2026-27');
  assert.equal(schoolYearOf('2027-08-01'), '2027-28');
  assert.equal(schoolYearOf('2099-12-31'), '2099-00');
  assert.deepEqual(yearDays('2026-27'), { from: '2026-08-01', to: '2027-07-31' });
  assert.equal(W.from, '2026-08-01');
  assert.equal(W.to, '2026-12-16');
});

test('Anki counts the year\'s days as the board does, fast days capped', () => {
  // Avery 180; Casey 340 of the clicked-through 1,500 plus 20
  assert.equal(W.anki.cards, 540);
  assert.equal(W.anki.studyDays, 6);
  assert.equal(W.anki.players, 2);
  assert.equal(W.anki.hours, 0.9);
  // the new cards shrink by the same share: 300 x 340 / 1,500
  assert.equal(W.anki.newCards, 68);
  assert.deepEqual(W.anki.bestDay, { day: '2026-12-01', cards: 440 });
});

test('practice counts games, days, tossups, words read, and right answers', () => {
  assert.deepEqual(W.practice, { games: 2, days: 2, tossups: 6, words: 120, right: 5, negs: 1 });
  assert.equal(W.questions.read, 3);
});

test('tournaments: the record leaves out chairs, titles come from the final, schools are counted once', () => {
  const t = W.tournaments;
  assert.equal(t.count, 2);
  assert.deepEqual([t.win, t.loss, t.tie, t.chairs], [3, 1, 0, 1]);
  // 20 + 30 + 10 (the chair) + 30, and -5 at Lawrence
  assert.equal(t.points, 85);
  // Spring Hill and Springhill are one school
  assert.equal(t.schools, 3);
  assert.deepEqual(t.titles, ['Hays JV']);
  assert.deepEqual(t.list.map(x => [x.name, x.win, x.loss, x.finish]), [['Hays JV', 3, 0, 'champion'], ['Lawrence Varsity', 0, 1, '']]);
  assert.deepEqual([W.bigWin.us, W.bigWin.them, W.bigWin.opponent], [30, 10, 'Spring Hill']);
  assert.deepEqual([W.closeWin.us, W.closeWin.them, W.closeWin.opponent], [20, 10, 'Hays']);
});

test('how far the team went reads the furthest playoff game', () => {
  const g = (stage, result) => ({ kind: 'tournament', stage, result, teams: [] });
  assert.equal(finishOf([g('semifinal', 'win'), g('final', 'loss')]), 'runner-up');
  assert.equal(finishOf([g('semifinal', 'loss'), g('third', 'win')]), 'third place');
  assert.equal(finishOf([g('quarterfinal', 'loss')]), 'quarterfinalist');
  assert.equal(finishOf([g(null, 'win')]), '');
});

test('awards go to roster players, never to teachers or the coach', () => {
  const award = key => W.awards.find(a => a.key === key);
  assert.deepEqual(award('cards'), { key: 'cards', names: ['Casey'], value: 360 });
  assert.deepEqual(award('hours'), { key: 'hours', names: ['Avery'], value: 0.5 });
  assert.deepEqual(award('studyDays'), { key: 'studyDays', names: ['Avery', 'Casey'], value: 3 });
  assert.deepEqual(award('streak'), { key: 'streak', names: ['Casey'], value: 3 });
  assert.deepEqual(award('bestDay'), { key: 'bestDay', names: ['Casey'], value: 340, day: '2026-12-01' });
  // 2 in practice and 7 at Hays JV
  assert.deepEqual(award('answers'), { key: 'answers', names: ['Avery'], value: 9 });
  assert.deepEqual(award('points'), { key: 'points', names: ['Avery'], value: 70 });
  assert.equal(award('bestRound').value, 30);
  // nobody has 30 right answers yet
  assert.equal(award('accuracy'), undefined);
  assert.deepEqual(W.staff, [{ name: 'Mr. Teach', answers: 1 }]);
  assert.deepEqual(W.categories.find(c => c.category === 'Language Arts'), { category: 'Language Arts', names: ['Avery'], answers: 7 });
  assert.deepEqual(W.categories.find(c => c.category === 'Mathematics'), { category: 'Mathematics', names: ['Casey'], answers: 1 });
});

test('the fastest buzzes leave out rebounds and last-word answers', () => {
  assert.deepEqual(W.fastest.map(f => [f.name, f.word, f.of, f.answer]), [['Avery', 2, 20, 'Holes'], ['Casey', 3, 10, '42']]);
});

test('a senior\'s card shows only numbers that beat half of the others, and titles apart', () => {
  const [avery, blake] = W.seniors;
  assert.equal(avery.name, 'Avery');
  assert.deepEqual(avery.titles, ['Hays JV']);
  assert.deepEqual(avery.highlights.map(h => [h.kind, h.value, h.top]), [
    ['answers', 9, true],
    ['category', 7, true],
    ['bestTournament', 70, true],
    ['bestRound', 30, true]
  ]);
  // Blake's one tournament ties everyone's, and his 20 points there beat
  // nobody's, so they are not on his card; his 2 right answers beat two of three
  assert.deepEqual(blake.titles, ['Hays JV']);
  assert.deepEqual(blake.highlights.map(h => [h.kind, h.value, h.top]), [['answers', 2, false]]);
});

test('seniors are the roster\'s grade 12, never the coach or a teacher', () => {
  assert.deepEqual(seniorsIn([...roster, { name: 'Mr. Old', grade: 12 }, { name: 'Coach Senior', grade: 12, coach: true }, { name: ' Zed ', grade: '12' }]), ['Avery', 'Blake', 'Zed']);
});

test('the first right answer of the year fills in for a senior with little else', () => {
  const quiet = wrappedOf({
    games: [practice('2026-12-03', { A: ['Avery', 'Blake'] }, [['Blake', 'A', 1, 10, 19, 'Language Arts']])],
    roster,
    ankiPlayers: [],
    ankiDays: [],
    read: [],
    answers
  }, '2026-27', '2026-12-16');
  const blake = quiet.seniors.find(s => s.name === 'Blake');
  assert.deepEqual(blake.highlights.map(h => [h.kind, h.answer, h.day]), [['first', 'Holes', '2026-12-03']]);
  // and a senior with nothing at all still gets a card
  assert.deepEqual(quiet.seniors.find(s => s.name === 'Avery'), { name: 'Avery', highlights: [], titles: [] });
});

test('the most-heard answers group the ways one answer is written and accepted, but not longer answers that contain it', () => {
  const lines = new Map(Object.entries({
    a: 'Salvador Dali [accept Dali]',
    b: '(Salvador) Dali',
    c: 'Dali',
    d: 'United States',
    e: 'United States Secretary of State',
    f: 'United States (accept USA)',
    g: '42',
    h: 'Japan',
    k: 'The Republic [or Plato\'s Republic; or Politeia]',
    l: 'Republic of India',
    m: 'Republic of India [or Bharat Ganarajya]',
    n: 'carbon [accept C before it is read]',
    o: 'carbon dioxide [or CO2 before mentioned]',
    p: 'carbon (accept C before it is read)',
    q: 'kinetic energy [or KE; prompt on energy]',
    r: 'energy',
    s: 'The Scream (or Skrik; or The Scream of Nature)',
    t: 'The Scream of Nature',
    u: 'The Scream or Skrik'
  }).map(([id, answer]) => [id, { answer, plain: true }]));
  lines.set('i', { answer: 'Translation: I saw her', plain: false });
  lines.set('j', { answer: 'Translation: I saw her', plain: false });
  assert.deepEqual(mostHeard([...lines.keys()], lines, 9), [
    { answer: 'Salvador Dali', times: 3 },
    { answer: 'The Scream', times: 3 },
    { answer: 'carbon', times: 2 },
    { answer: 'Republic of India', times: 2 },
    { answer: 'United States', times: 2 }
  ]);
  assert.deepEqual(namesOf('Salvador Dali [accept Dali; prompt on Salvador]'), ['dali salvador', 'dali']);
  assert.deepEqual(namesOf('(Salvador) Dali'), ['dali salvador', 'dali']);
  assert.deepEqual(namesOf('Japan (accept Nihon or Nippon; do not accept China)'), ['japan', 'nihon', 'nippon']);
  assert.deepEqual(W.answers, []);
});

test('answers show the first way they are written, without brackets or notes to the moderator', () => {
  assert.equal(displayAnswer('<b>Mount Everest</b> (accept Chomolungma)'), 'Mount Everest');
  assert.equal(displayAnswer('(William) Faulkner [or William Cuthbert Faulkner]'), 'William Faulkner');
  assert.equal(displayAnswer('DNA'), 'DNA');
  assert.equal(displayAnswer('Fruit Fly or D. Melanogaster or Drosophila melanogaster'), 'Fruit Fly');
  assert.equal(displayAnswer('Moby-Dick ; or, The Whale'), 'Moby-Dick; or, The Whale');
  assert.equal(displayAnswer('One second.'), 'One second');
  assert.equal(displayAnswer('Washington, D.C.'), 'Washington, D.C.');
  assert.equal(displayAnswer('Martin Luther King Jr.'), 'Martin Luther King Jr.');
  assert.equal(displayAnswer(''), null);
  assert.equal(displayAnswer(null), null);
});

// ---------- the cards ----------

test('the deck has a card for each part of the year with something in it', () => {
  const cards = cardsOf({ ...W, years: ['2026-27'] });
  assert.deepEqual(cards.map(c => c.name), [
    'cover', 'anki-days', 'anki-cards', 'anki-best-day', 'practice', 'words', 'questions', 'tournaments', 'season', 'wins',
    'fastest-buzzes', 'awards-anki', 'awards-buzzer', 'categories', 'teachers', 'seniors', 'senior-avery', 'senior-blake', 'end'
  ]);
  assert.equal(cards[0].file, '01-cover.png');
  assert.equal(cards[18].file, '19-end.png');
  const card = name => cards.find(c => c.name === name);
  assert.equal(card('cover').sub, 'Aug 1 – Dec 16');
  assert.equal(card('cover').year, '2026–27');
  assert.deepEqual([card('anki-days').value, card('anki-days').line, card('anki-days').sub], [6, 'days of studying', 'across 2 players']);
  assert.equal(card('anki-best-day').sub, 'Tuesday, December 1');
  assert.deepEqual([card('tournaments').text, card('tournaments').line, card('tournaments').sub], ['3–1', 'at 2 tournaments', '1 title · 85 points · 3 schools played']);
  assert.deepEqual(card('season').rows, [
    { left: 'Nov 14', main: 'Hays JV', right: '3–0', badge: 'Champion', accent: true },
    { left: 'Nov 18', main: 'Lawrence Varsity', right: '0–1', badge: '', accent: false }
  ]);
  assert.deepEqual(card('wins').halves, [
    { label: 'Biggest win', score: '30–10', line: 'vs Spring Hill', sub: 'Hays JV · round 2' },
    { label: 'Closest win', score: '20–10', line: 'vs Hays', sub: 'Hays JV · round 1' }
  ]);
  // Casey has the most cards and Avery the most hours, so each gets a tile
  assert.deepEqual(card('awards-anki').tiles.map(t => [t.label, t.who, t.value]), [
    ['Most cards', 'Casey', 360], ['Most hours', 'Avery', 0.5], ['Most days', 'Avery and Casey', 3],
    ['Longest streak', 'Casey', 3], ['Biggest day', 'Casey', 340]
  ]);
  assert.equal(card('awards-anki').tiles[4].sub, 'Tuesday, December 1');
  assert.deepEqual(card('teachers').rows, [{ main: 'Mr. Teach', right: '1 right answer' }]);
  assert.deepEqual(card('seniors').names, ['Avery', 'Blake']);
  const avery = card('senior-avery');
  assert.deepEqual([avery.tag, avery.title, avery.ribbon], ['Class of 2027', 'Avery', 'Hays JV']);
  assert.deepEqual(avery.tiles[0], { value: 9, line: 'right answers', top: true });
  assert.deepEqual(avery.tiles[2], { value: 70, line: 'points at Hays JV', top: true });
});

test('a senior\'s statement is a card of its own, right after their numbers', () => {
  const seniors = W.seniors.map(x => (x.name === 'Avery' ? { ...x, statement: 'Thanks, team.' } : x));
  const cards = cardsOf({ ...W, seniors });
  const at = cards.findIndex(c => c.name === 'senior-avery');
  const words = cards[at + 1];
  assert.deepEqual([words.name, words.layout, words.text, words.who, words.tag, words.file],
    ['senior-avery-words', 'quote', 'Thanks, team.', 'Avery', 'Class of 2027', '18-senior-avery-words.png']);
  assert.equal(cards[at + 2].name, 'senior-blake');
});

test('an empty year is just the cover and the end, and a long season takes two cards', () => {
  const empty = {
    year: '2026-27',
    from: '2026-08-01',
    to: '2026-08-02',
    anki: { cards: 0 },
    practice: { games: 0 },
    questions: { read: 0 },
    answers: [],
    tournaments: { count: 0, titles: [], list: [] },
    bigWin: null,
    closeWin: null,
    fastest: [],
    awards: [],
    categories: [],
    staff: [],
    seniors: []
  };
  assert.deepEqual(cardsOf(empty).map(c => c.name), ['cover', 'end']);
  const list = Array.from({ length: 12 }, (_, i) => ({ name: 'T' + i, level: 'jv', day: '2026-10-' + String(i + 10), win: 1, loss: 0, tie: 0, finish: '' }));
  const busy = cardsOf({ ...empty, tournaments: { count: 12, win: 12, loss: 0, tie: 0, chairs: 0, points: 0, schools: 0, titles: [], list } });
  assert.deepEqual(busy.map(c => c.name), ['cover', 'tournaments', 'season-1', 'season-2', 'end']);
  assert.equal(busy[2].rows.length, 10);
  const heard = cardsOf({ ...empty, answers: [{ answer: 'The Last Supper', times: 9 }, { answer: 'Japan', times: 8 }, { answer: 'Dali', times: 8 }] });
  assert.deepEqual([heard[1].text, heard[1].line, heard[1].sub], ['The Last Supper', 'came up 9 times', 'then Japan and Dali, 8 times each']);
  // a tie past the third runner-up leaves that tie out
  const tied = [9, 8, 7, 6, 6].map((times, i) => ({ answer: 'A' + i, times }));
  assert.equal(cardsOf({ ...empty, answers: tied })[1].sub, 'then A1\u00a0(8) and A2\u00a0(7)');
});

test('names join and become file names', () => {
  assert.equal(listOf(['A']), 'A');
  assert.equal(listOf(['A', 'B', 'C']), 'A, B and C');
  assert.equal(slugOf('Isabella O’Shea'), 'isabella-o-shea');
  assert.equal(slugOf('José Núñez'), 'jose-nunez');
});

// ---------- saving every card at once ----------

test('the browser\'s zip writer makes a zip that reads back', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926, 'the standard CRC-32 check value');
  const files = [{ name: '01-cover.png', bytes: new Uint8Array([137, 80, 78, 71, 0, 255]) }, { name: 'é.txt', bytes: new TextEncoder().encode('ünïcode') }];
  const zip = Buffer.from(zipOf(files, new Date(2027, 2, 2, 19, 30, 10)));
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.equal(zip.readUInt16LE(end + 10), 2);
  let at = zip.readUInt32LE(end + 16);
  for (const file of files) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    assert.equal(zip.readUInt16LE(at + 10), 0, 'stored');
    const nameLength = zip.readUInt16LE(at + 28);
    assert.equal(zip.toString('utf8', at + 46, at + 46 + nameLength), file.name);
    const local = zip.readUInt32LE(at + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + zip.readUInt16LE(local + 26);
    const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
    assert.deepEqual([...data], [...file.bytes]);
    assert.equal(crc32(data), zip.readUInt32LE(at + 16));
    at += 46 + nameLength;
  }
  assert.equal(zipOf([]).length, 22);
});

// ---------- the slideshow file ----------

// tags open and close in order
const balanced = xml => {
  const open = [];
  for (const [, close, tag, self] of xml.replace(/<\?[^?]*\?>/g, '').matchAll(/<(\/?)([\w:]+)(?:\s[^>]*?)?(\/?)>/g)) {
    if (self) continue;
    if (!close) open.push(tag);
    else if (open.pop() !== tag) return false;
  }
  return open.length === 0;
};

test('the slideshow file has a slide for each card, and every part is listed and linked', () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  const files = slidesOf([{ png, alt: 'Cover & <more>' }, { png, alt: 'That’s a wrap 🎉' }],
    { title: 'Scholar’s Bowl Wrapped · 2026–27', date: new Date(Date.UTC(2027, 2, 2, 19, 30)) });
  const names = files.map(f => f.name);
  assert.equal(names[0], '[Content_Types].xml', 'listed first, as Office writes it');
  const text = name => new TextDecoder().decode(files.find(f => f.name === name).bytes);
  const types = text('[Content_Types].xml');
  for (const name of names.filter(n => n.endsWith('.xml') && n !== '[Content_Types].xml')) {
    assert.ok(types.includes('PartName="/' + name + '"'), name + ' has a content type');
  }
  for (const name of names.filter(n => /\.(xml|rels)$/.test(n))) assert.ok(balanced(text(name)), name + ' is well formed');
  // every relationship points at a part in the file
  for (const name of names.filter(n => n.endsWith('.rels'))) {
    const dir = name.replace(/_rels\/[^/]+$/, '');
    for (const [, target] of text(name).matchAll(/Target="([^"]+)"/g)) {
      const path = [];
      for (const part of (dir + target).split('/')) {
        if (part === '..') path.pop();
        else if (part) path.push(part);
      }
      assert.ok(names.includes(path.join('/')), name + ' points at ' + target);
    }
  }
  assert.match(text('ppt/presentation.xml'), /<p:sldIdLst><p:sldId id="256" r:id="rId6"\/><p:sldId id="257" r:id="rId7"\/><\/p:sldIdLst>/);
  assert.match(text('ppt/_rels/presentation.xml.rels'), /Id="rId7" Type="[^"]+\/slide" Target="slides\/slide2.xml"/);
  assert.match(text('ppt/slides/slide1.xml'), /descr="Cover &amp; &lt;more&gt;"/);
  assert.match(text('ppt/slides/slide2.xml'), /descr="That’s a wrap 🎉"/);
  assert.match(text('docProps/core.xml'), /<dc:title>Scholar’s Bowl Wrapped · 2026–27<\/dc:title>/);
  assert.match(text('docProps/core.xml'), />2027-03-02T19:30:00Z</);
  assert.deepEqual(files.find(f => f.name === 'ppt/media/card2.png').bytes, png);
  assert.equal(slidesOf([]).filter(f => f.name.startsWith('ppt/slides/')).length, 0);
});
