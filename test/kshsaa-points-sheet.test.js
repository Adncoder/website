// The table the coach's points leaderboard sheet reads: each player's points at
// each tournament, from the saved games. Run with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { headingOf, newSheetKey, pointsCsv, pointsTable, sheetFormula } from '../server/kshsaa/points-sheet.js';
import { CATEGORY_BY_QUESTION } from '../server/kshsaa/round-shape.js';
import { tournamentGame } from '../server/kshsaa/tournament-game.js';

const same = name => name;
// one round, with what each player did on its first questions:
// { Avery: [10, 10], Blake: [-5] }
const round = (players, extra = {}) => {
  const answers = Object.entries(players).flatMap(([player, values]) => values.map(value => ({ player, value })));
  return tournamentGame({
    tournament: 'Hays Varsity',
    date: '2026-11-14',
    level: 'varsity',
    round: '1',
    team: 'Varsity Blue',
    opponent: 'Hays',
    players: Object.keys(players).map(name => ({ name })),
    questions: CATEGORY_BY_QUESTION.map((category, i) => ({ category, us: answers[i] ?? null, them: null })),
    ...extra
  }, same);
};
const totals = (points, extra = {}) => tournamentGame({
  tournament: 'Hays Varsity',
  date: '2026-11-14',
  level: 'varsity',
  team: 'Varsity Blue',
  sheet: 'totals',
  players: Object.entries(points).map(([name, n]) => ({ name, points: n })),
  ...extra
}, same);
const finalScore = (names, extra = {}) => tournamentGame({
  tournament: 'Hays Varsity',
  date: '2026-11-14',
  level: 'varsity',
  round: '1',
  team: 'Varsity Blue',
  opponent: 'Hays',
  opponentMode: 'unrecorded',
  scoresOnly: true,
  ourScore: 100,
  opponentScore: 60,
  players: names.map(name => ({ name })),
  ...extra
}, same);
// { Avery: [25, null] } for a table's players
const byName = table => Object.fromEntries(table.players.map(p => [p.name, p.points]));

test('a column is headed the way the coach writes it', () => {
  const heading = (tournament, level, date) => headingOf({ tournament, level, playedAt: new Date(date + 'T18:00:00Z') });
  assert.equal(heading('Washburn Rural Varsity', 'varsity', '2026-10-22'), 'Washburn Rural Var 10-22');
  assert.equal(heading('Eudora JV', 'jv', '2026-11-04'), 'Eudora JV 11-4');
  assert.equal(heading('  Eudora   Junior Varsity ', 'jv', '2027-01-07'), 'Eudora JV 1-7');
  // a name that leaves the level out gets it, and one that says it once keeps it once
  assert.equal(heading('Hays Invitational', 'varsity', '2026-11-14'), 'Hays Invitational Var 11-14');
  assert.equal(heading('Hays Beginner', 'beginner', '2026-11-14'), 'Hays Beginner 11-14');
  assert.equal(heading('Hays Invitational', null, '2026-11-14'), 'Hays Invitational 11-14');
});

test("a tournament's points are its rounds added up, -5s and playoffs too", () => {
  const table = pointsTable([
    round({ Avery: [10, 10], Blake: [-5] }),
    round({ Avery: [10, -5], Blake: [] }, { round: '2' }),
    round({ Avery: [10], Blake: [10, 10] }, { round: '', stage: 'final' })
  ], '2026-27');
  assert.deepEqual(table.tournaments, ['Hays Var 11-14']);
  assert.deepEqual(byName(table), { Avery: [35], Blake: [15] });
});

test('0 is there without scoring, and null is not there', () => {
  const table = pointsTable([
    // Casey plays round 1 and sits round 2, and Drew is ticked as sitting both
    round({ Avery: [10], Casey: [] }, { bench: ['Drew'] }),
    round({ Avery: [10], Blake: [10] }, { round: '2', bench: ['Drew'] }),
    round({ Blake: [10] }, { tournament: 'Salina Varsity', date: '2026-11-21' })
  ], '2026-27');
  assert.deepEqual(table.tournaments, ['Hays Var 11-14', 'Salina Var 11-21']);
  assert.deepEqual(byName(table), { Avery: [20, null], Blake: [10, 10], Casey: [0, null], Drew: [0, null] });
});

test('two of our teams at one tournament share its column, and two tournaments on one day do not', () => {
  const table = pointsTable([
    round({ Avery: [10] }),
    round({ Blake: [10, 10] }, { team: 'Varsity Crimson' }),
    round({ Casey: [10] }, { tournament: 'Salina Varsity' }),
    // the same name at another level is another tournament
    round({ Drew: [10] }, { tournament: 'Hays JV', level: 'jv' }),
    // and the same one typed with different capitals is not
    round({ Avery: [10] }, { tournament: 'hays varsity', round: '2' })
  ], '2026-27');
  assert.deepEqual(table.tournaments, ['Hays Var 11-14', 'Salina Var 11-14', 'Hays JV 11-14']);
  assert.deepEqual(byName(table), { Avery: [20, null, null], Blake: [20, null, null], Casey: [null, 10, null], Drew: [null, null, 10] });
});

test("a sheet with only each player's total counts, and one with only the final scores does not", () => {
  const table = pointsTable([
    totals({ Avery: 120, Blake: 0, Casey: -5 }),
    finalScore(['Avery', 'Blake'], { tournament: 'Salina Varsity', date: '2026-11-21' }),
    round({ Avery: [10] }, { tournament: 'Colby Varsity', date: '2026-12-05' }),
    finalScore(['Avery', 'Blake'], { tournament: 'Colby Varsity', date: '2026-12-05', round: '2' })
  ], '2026-27');
  assert.deepEqual(table.tournaments, ['Hays Var 11-14', 'Colby Var 12-5']);
  assert.deepEqual(byName(table).Avery, [120, 10]);
  assert.deepEqual(byName(table).Casey, [-5, null]);
});

test('only the school year asked for, and no practice games', () => {
  const games = [
    round({ Avery: [10] }, { date: '2026-02-06' }),
    round({ Avery: [10, 10] }),
    round({ Avery: [10, 10, 10] }, { date: '2027-01-30', tournament: 'Regionals' }),
    { ...round({ Avery: [10] }), kind: 'practice' }
  ];
  assert.deepEqual(pointsTable(games, '2026-27'), {
    tournaments: ['Hays Var 11-14', 'Regionals Var 1-30'],
    players: [{ name: 'Avery', points: [20, 30] }]
  });
  assert.deepEqual(pointsTable(games, '2025-26').tournaments, ['Hays Var 2-6']);
  assert.equal(pointsCsv(pointsTable(games, '2027-28')), 'Player\n');
});

test('a tournament entered late goes last, so the columns before it stay put', () => {
  const first = [round({ Avery: [10] }, { date: '2026-11-14' }), round({ Avery: [10] }, { tournament: 'Salina Varsity', date: '2026-11-21' })];
  const before = pointsTable(first, '2026-27').tournaments;
  const after = pointsTable([...first, round({ Avery: [10] }, { tournament: 'Colby Varsity', date: '2026-10-24' })], '2026-27').tournaments;
  assert.deepEqual(after, [...before, 'Colby Var 10-24']);
});

test('the CSV leaves a blank for not there, and quotes what needs it', () => {
  const csv = pointsCsv({
    tournaments: ['Hays Var 11-14', 'Smith, "Big" Open Var 11-21'],
    players: [{ name: 'Zoë Núñez', points: [0, null] }, { name: "Pat O'Hara, Jr.", points: [null, -5] }]
  });
  assert.equal(csv, 'Player,Hays Var 11-14,"Smith, ""Big"" Open Var 11-21"\nZoë Núñez,0,\n"Pat O\'Hara, Jr.",,-5\n');
});

test('the formula tries each site in turn', () => {
  const link = site => 'IMPORTDATA("' + site + '/kshsaa-tournaments/points.csv?season=2026-27&key=abc")';
  assert.equal(sheetFormula(['https://a.test'], '2026-27', 'abc'), '=' + link('https://a.test'));
  assert.equal(sheetFormula(['https://a.test', 'https://b.test'], '2026-27', 'abc'),
    '=IFERROR(' + link('https://a.test') + ',' + link('https://b.test') + ')');
});

test('a key is long, random, and safe in a link', () => {
  const keys = new Set(Array.from({ length: 50 }, newSheetKey));
  assert.equal(keys.size, 50);
  for (const key of keys) assert.match(key, /^[0-9a-f]{32}$/);
});
