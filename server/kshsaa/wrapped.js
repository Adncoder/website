// The Wrapped (/kshsaa-wrapped): a school year of the team's numbers for the
// end-of-year banquet slideshow, the way Spotify Wrapped sums up a year of
// listening. Team totals from Anki, practice, and tournaments, a few awards,
// and each senior's best numbers. The page draws the cards
// (client/kshsaa/wrapped/); this works out what goes on them. npm test runs
// it without a database, so it imports nothing that touches one.

import { answerOnly, answerWords } from '../../client/kshsaa/same-answer.js';
import { addDays, counted, todayKey } from './anki-board.js';
import { celerityOf, kindOf, playersInGame, resultOf, scoresOnly, wholeTournament } from './game-stats.js';
import { schoolOf } from './insights.js';
import { reboundsIn } from './rebounds.js';
import { tournamentOf } from './room-model.js';
import { CATEGORIES } from './round-shape.js';
import { pointsIn, satOut } from './tournament-game.js';

// Teachers play practice games under their titles ("Mr. King"), and the
// coach is on the roster as one. Neither wins an award or gets a card.
const TITLE = /^(?:mr|mrs|ms|miss|dr|coach)\b/i;
// right answers needed before accuracy or how early someone buzzes means much
const MIN_ANSWERS = 30;
// highlights on a senior's card, and how many may come from one part of the year
const HIGHLIGHTS = 4;
const PER_GROUP = 2;
// the order a senior's highlights go in when they rank alike
const ORDER = ['answers', 'category', 'fastest', 'cards', 'points', 'bestTournament', 'streak', 'studyDays',
  'bestDay', 'bestRound', 'early', 'accuracy', 'tournaments', 'games', 'first'];
// the fastest buzzes listed, one per player
const FASTEST = 5;
// answers named after the answer of the year; one more is sent, to tell a tie
const RUNNERS_UP = 3;

const dayOf = date => todayKey(new Date(date));
const keyOf = name => String(name ?? '').trim().toLowerCase();

/**
 * The school year a day falls in, written the way tournaments write it
 * (2026-27). It starts on August 1.
 * @param {string} day - YYYY-MM-DD
 * @returns {string}
 */
export function schoolYearOf (day) {
  const [y, m] = day.split('-').map(Number);
  const start = m >= 8 ? y : y - 1;
  return start + '-' + String((start + 1) % 100).padStart(2, '0');
}

/**
 * A school year's first and last days.
 * @param {string} year - 2026-27
 * @returns {{from: string, to: string}}
 */
export function yearDays (year) {
  const start = Number(year.slice(0, 4));
  return { from: start + '-08-01', to: (start + 1) + '-07-31' };
}

/**
 * An answer line as a card shows it: the answer alone, without what is in
 * brackets, notes to the moderator, or the parentheses around part of a name
 * ("(Salvador) Dali").
 * @param {?string} line
 * @returns {?string}
 */
export function displayAnswer (line) {
  // "Fruit Fly or Drosophila melanogaster" shows the first way
  const first = answerOnly(line).split(/\s+or\s+/i)[0];
  return first.replace(/[()]/g, '').replace(/\s+/g, ' ').replace(/\s+([,;:])/g, '$1').replace(/[\s,;:]+$/, '')
    // a sentence's period goes, an abbreviation's stays: "one second.", "D.C."
    .replace(/\b([A-Za-z]{4,})\.$/, '$1').trim() || null;
}

// what brackets and parentheses say before another way to write the answer
const LEADS = /^(?:or|accept|also accept|accept either|either)\s+/i;
// what they say before something that is no way to write it
const NOT_A_WAY = /^(?:prompt|anti-?prompt|do not|don't|dont|reject|note|read|pronounced|be generous)\b/i;
// where a condition starts: "accept C before it is read"
const CONDITION = /\s(?:before|until|after|when|once|if|but|since|while)\s.*$/i;
const keyOfWords = words => [...words].sort().join(' ');

/**
 * Every way an answer line writes its answer, as word lists: the answer, the
 * answer without its optional parts ("(Salvador) Dali" is "Dali" too), and
 * each alternative it accepts ("[accept Dali]", "The Scream or Skrik").
 * Prompts and rejected answers are not among them.
 * @param {string} line
 * @returns {string[]} each a sorted word list joined by spaces
 */
export function namesOf (line) {
  const text = String(line || '').replace(/<[^>]*>/g, '');
  const main = answerOnly(text);
  const ways = [main, main.replace(/\([^)]*\)/g, ' ')];
  // "The Scream or Skrik" writes it two ways
  if (/\sor\s/i.test(main)) ways.push(...main.split(/\s+or\s+/i));
  for (const [, square, round] of text.matchAll(/\[([^\]]*)\]|\(([^)]*)\)/g)) {
    // parentheses that open with neither "or" nor "accept" are part of the answer
    if (square == null && !LEADS.test(round.trim())) continue;
    for (let piece of (square ?? round).split(';')) {
      piece = piece.trim();
      while (LEADS.test(piece)) piece = piece.replace(LEADS, '').trim();
      if (!piece || NOT_A_WAY.test(piece)) continue;
      for (const way of piece.replace(CONDITION, '').split(/\s+or\s+|,\s+/)) ways.push(way.replace(LEADS, '').replace(/["“”]/g, ''));
    }
  }
  return [...new Set(ways.map(way => keyOfWords(answerWords(way))).filter(Boolean))];
}

/**
 * The answers heard most often in a year, each question read counted once.
 * Two answer lines are one answer when they write it alike, or when one
 * accepts the other ("Salvador Dali [accept Dali]", "(Salvador) Dali"). An
 * answer that only contains another stays apart: "Republic of India" is not
 * "The Republic", nor "carbon dioxide" "carbon". Math and World Language
 * answers (numbers and sentences) are left out, and so is anything heard only
 * once.
 * @param {string[]} read - the ids of the questions read
 * @param {Map<string, {answer: string, plain: boolean}>} answers - each question's answer line,
 *   and whether it can count (plain: not math or World Language)
 * @param {number} count - how many to return
 * @returns {{answer: string, times: number}[]} - most heard first
 */
export function mostHeard (read, answers, count) {
  const items = [];
  for (const id of new Set(read.map(String))) {
    const a = answers.get(id);
    if (!a?.plain) continue;
    const words = answerWords(a.answer);
    const text = displayAnswer(a.answer);
    if (!words.size || !text || [...words].every(w => /^[0-9]/.test(w))) continue;
    items.push({ main: keyOfWords(words), names: namesOf(a.answer), text });
  }
  // lines linked by the ways they write the answer make one group
  const parent = items.map((item, i) => i);
  const root = i => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const first = new Map();
  items.forEach((item, i) => { if (!first.has(item.main)) first.set(item.main, i); });
  items.forEach((item, i) => {
    for (const name of item.names) if (first.has(name)) parent[root(i)] = root(first.get(name));
  });
  const groups = new Map();
  items.forEach((item, i) => groups.set(root(i), (groups.get(root(i)) || []).concat(item.text)));
  // an answer is shown the way it was written most often, then the shortest way
  const nameOf = texts => {
    const ways = new Map();
    for (const t of texts) ways.set(t.toLowerCase(), (ways.get(t.toLowerCase()) || []).concat(t));
    return [...ways.values()].sort((a, b) => b.length - a.length || a[0].length - b[0].length)[0][0];
  };
  return [...groups.values()]
    .filter(texts => texts.length > 1)
    .map(texts => ({ answer: nameOf(texts), times: texts.length }))
    .sort((a, b) => b.times - a.times || a.answer.localeCompare(b.answer))
    .slice(0, count);
}

/**
 * The roster's seniors: grade 12, and not the coach or a teacher.
 * @param {{name: string, grade?: *, coach?: boolean}[]} roster
 * @returns {string[]} their names, in order
 */
export function seniorsIn (roster) {
  return roster
    .filter(r => Number(r.grade) === 12 && !r.coach && !TITLE.test(String(r.name).trim()))
    .map(r => r.name.trim())
    .sort((a, b) => a.localeCompare(b));
}

/**
 * How far the team went at a tournament, from its furthest playoff game and
 * how that came out, in the Tournaments tab's words.
 * @param {object[]} games - a tournament's games
 * @returns {string} '' when it played no playoff game
 */
export function finishOf (games) {
  const at = {};
  for (const g of games) if (g.stage) at[g.stage] = resultOf(g);
  if ('final' in at) return at.final === 'win' ? 'champion' : at.final === 'loss' ? 'runner-up' : 'made the final';
  if ('third' in at) return at.third === 'win' ? 'third place' : at.third === 'loss' ? 'fourth place' : 'played for third';
  if ('semifinal' in at) return at.semifinal === 'win' ? 'made the final' : 'semifinalist';
  if ('quarterfinal' in at) return at.quarterfinal === 'win' ? 'made the semifinals' : 'quarterfinalist';
  return '';
}

/** The longest run of days in a row. @param {Set<string>} days */
function longestRun (days) {
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of [...days].sort()) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/**
 * Where values stand among everyone's: the best, who has it, and how many
 * have less than a given value. Nobody with 0 or less counts.
 * @param {Map<string, number>} values - player key to value
 */
function standings (values) {
  const list = [...values.values()].filter(v => v > 0).sort((a, b) => b - a);
  return {
    of: list.length,
    best: list[0] ?? 0,
    leaders: [...values].filter(([, v]) => v > 0 && v === list[0]).map(([k]) => k),
    below: v => list.filter(x => x < v).length
  };
}

function person (name) {
  return {
    name,
    anki: { cards: 0, seconds: 0, days: new Set(), best: null },
    games: 0,
    right: 0,
    wrong: 0,
    celeritySum: 0,
    timed: 0,
    fastest: null,
    first: null,
    byCategory: {},
    tournamentRight: 0,
    points: 0,
    rounds: 0,
    events: new Set(),
    byEvent: new Map(),
    bestRound: null
  };
}

/**
 * @typedef {object} Highlight - one of a senior's best numbers
 * @property {string} kind - answers, games, points, tournaments, bestTournament, bestRound,
 *   cards, studyDays, streak, bestDay, category, fastest, accuracy, early, or first
 * @property {?number} value - the number the card shows big, if any
 * @property {boolean} top - most on the team (a tie for it too)
 */

/**
 * Everything the Wrapped shows for one school year.
 * @param {object} data
 * @param {object[]} data.games - stored games of every kind, oldest first
 * @param {{name: string, grade?: *, coach?: boolean}[]} data.roster
 * @param {{_id: *, name: string}[]} data.ankiPlayers
 * @param {{player: string, day: string, reviews: number, seconds?: number, newCards?: number}[]} data.ankiDays
 * @param {string[]} data.read - ids of the questions counted as read in the year
 * @param {Map<string, {answer: string, plain: boolean}>} data.answers - answer lines by question id,
 *   for those questions and for the ones practice games read (questionIds)
 * @param {string} year - 2026-27
 * @param {string} today - YYYY-MM-DD
 */
export function wrappedOf ({ games, roster, ankiPlayers, ankiDays, read, answers }, year, today) {
  const { from, to } = yearDays(year);
  const inYear = day => day >= from && day <= to;
  const onRoster = new Map(roster.map(r => [keyOf(r.name), r]));
  const isStaff = name => TITLE.test(String(name).trim()) || Boolean(onRoster.get(keyOf(name))?.coach);
  const isPlayer = name => onRoster.has(keyOf(name)) && !isStaff(name);
  const people = new Map();
  const personFor = name => {
    const k = keyOf(name);
    if (!people.has(k)) people.set(k, person(onRoster.get(k)?.name ?? String(name).trim()));
    return people.get(k);
  };
  const answerAt = (g, b) => {
    const id = g.questionIds?.[b.questionNumber - 1];
    return id ? displayAnswer(answers.get(String(id))?.answer) : null;
  };

  // ---------- Anki ----------
  const ankiName = new Map(ankiPlayers.map(p => [String(p._id), p.name]));
  const anki = { cards: 0, hours: 0, newCards: 0, studyDays: 0, players: 0, bestDay: null };
  const teamDays = new Map();
  let seconds = 0;
  const studied = new Set();
  for (const d of ankiDays) {
    const name = ankiName.get(String(d.player));
    // a removed player's leftover days count nowhere, as on the board
    if (!name || !(d.reviews > 0) || !inYear(d.day)) continue;
    const { reviews, newCards } = counted(d);
    anki.cards += reviews;
    anki.newCards += newCards;
    anki.studyDays++;
    seconds += d.seconds || 0;
    studied.add(keyOf(name));
    teamDays.set(d.day, (teamDays.get(d.day) || 0) + reviews);
    const p = personFor(name).anki;
    p.cards += reviews;
    p.seconds += d.seconds || 0;
    p.days.add(d.day);
    if (!p.best || reviews > p.best.cards) p.best = { day: d.day, cards: reviews };
  }
  anki.hours = Math.round(seconds / 360) / 10;
  anki.players = studied.size;
  for (const [day, cards] of teamDays) {
    if (!anki.bestDay || cards > anki.bestDay.cards) anki.bestDay = { day, cards };
  }

  // ---------- practice ----------
  const played = games.filter(g => g.playedAt && inYear(dayOf(g.playedAt)));
  const practice = { games: 0, days: 0, tossups: 0, words: 0, right: 0, negs: 0 };
  const practiceDays = new Set();
  for (const g of played) {
    if (kindOf(g) === 'tournament') continue;
    practice.games++;
    practiceDays.add(dayOf(g.playedAt));
    practice.tossups += g.tossupsRead || 0;
    if (Array.isArray(g.wordCounts)) {
      practice.words += g.wordCounts.slice(0, g.tossupsRead ?? g.wordCounts.length).reduce((s, n) => s + (Number(n) || 0), 0);
    }
    for (const name of playersInGame(g).keys()) personFor(name).games++;
    const rebounds = reboundsIn(g);
    for (const b of g.buzzes || []) {
      if (!b.player) continue;
      const p = personFor(b.player);
      if (!(b.value > 0)) {
        p.wrong++;
        if (b.value < 0) practice.negs++;
        continue;
      }
      practice.right++;
      p.right++;
      if (CATEGORIES.includes(b.category)) p.byCategory[b.category] = (p.byCategory[b.category] || 0) + 1;
      const answer = answerAt(g, b);
      const when = new Date(g.playedAt).getTime() + (b.questionNumber || 0);
      if (answer && (!p.first || when < p.first.when)) p.first = { when, answer, day: dayOf(g.playedAt) };
      const c = rebounds.has(b) ? null : celerityOf(b.wordIndex, b.wordCount);
      if (c == null) continue;
      p.celeritySum += c;
      p.timed++;
      if (!p.fastest || c > p.fastest.celerity) {
        p.fastest = { celerity: c, word: b.wordIndex + 1, of: b.wordCount, answer, category: b.category, day: dayOf(g.playedAt) };
      }
    }
  }
  practice.days = practiceDays.size;

  // ---------- tournaments ----------
  const tournamentGames = played.filter(g => kindOf(g) === 'tournament');
  const sat = satOut(tournamentGames);
  const events = new Map();
  for (const g of tournamentGames) {
    const t = tournamentOf(g);
    if (!events.has(t.key)) events.set(t.key, { name: t.name, level: g.level || null, day: dayOf(g.playedAt), games: [] });
    const event = events.get(t.key);
    if (!wholeTournament(g)) event.games.push(g);
    const ours = (g.teams || []).find(x => !x.opponent) || { players: [] };
    for (const name of ours.players || []) {
      const p = personFor(name);
      const points = pointsIn(g, name);
      p.points += points;
      p.events.add(t.key);
      p.byEvent.set(t.key, (p.byEvent.get(t.key) || 0) + points);
      if (wholeTournament(g)) continue;
      p.rounds++;
      if (!scoresOnly(g) && (!p.bestRound || points > p.bestRound.points)) {
        p.bestRound = { points, tournament: t.name, opponent: g.opponent || null, stage: g.stage || null, round: g.round || null };
      }
    }
    for (const name of sat.get(g) || []) personFor(name).events.add(t.key);
    for (const b of g.buzzes || []) {
      if (!b.player || !(b.value > 0)) continue;
      const p = personFor(b.player);
      p.tournamentRight++;
      if (CATEGORIES.includes(b.category)) p.byCategory[b.category] = (p.byCategory[b.category] || 0) + 1;
    }
  }
  const tournaments = { count: events.size, win: 0, loss: 0, tie: 0, chairs: 0, points: 0, schools: 0, titles: [], list: [] };
  const schools = new Set();
  let bigWin = null;
  let closeWin = null;
  for (const [key, event] of events) {
    const record = { win: 0, loss: 0, tie: 0 };
    for (const g of event.games) {
      const result = resultOf(g);
      if (result === 'chair') tournaments.chairs++;
      if (record[result] != null) { record[result]++; tournaments[result]++; }
      const us = (g.teams || []).find(x => !x.opponent)?.score;
      const them = (g.teams || []).find(x => x.opponent)?.score;
      if (us != null) tournaments.points += us;
      const school = schoolOf(g);
      if (school) schools.add(school.split('|')[0]);
      if (result === 'chair' || us == null || them == null || us <= them) continue;
      const game = { us, them, opponent: g.opponent, tournament: event.name, stage: g.stage || null, round: g.round || null, day: dayOf(g.playedAt) };
      if (!bigWin || us - them > bigWin.us - bigWin.them) bigWin = game;
      if (!closeWin || us - them < closeWin.us - closeWin.them) closeWin = game;
    }
    const finish = finishOf(event.games);
    if (finish === 'champion') tournaments.titles.push(event.name);
    tournaments.list.push({ key, name: event.name, level: event.level, day: event.day, ...record, finish });
  }
  tournaments.schools = schools.size;
  tournaments.list.sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
  const champions = new Set(tournaments.list.filter(t => t.finish === 'champion').map(t => t.key));
  tournaments.list.forEach(t => delete t.key);

  // ---------- players: awards, leaders, seniors ----------
  const players = [...people.entries()].filter(([, p]) => isPlayer(p.name));
  const metric = f => new Map(players.map(([k, p]) => [k, f(p)]));
  const m = {
    answers: metric(p => p.right + p.tournamentRight),
    games: metric(p => p.games),
    points: metric(p => p.points),
    tournaments: metric(p => p.events.size),
    bestTournament: metric(p => Math.max(0, ...p.byEvent.values())),
    bestRound: metric(p => p.bestRound?.points ?? 0),
    cards: metric(p => p.anki.cards),
    hours: metric(p => p.anki.seconds),
    studyDays: metric(p => p.anki.days.size),
    streak: metric(p => longestRun(p.anki.days)),
    bestDay: metric(p => p.anki.best?.cards ?? 0),
    fastest: metric(p => p.fastest?.celerity ?? 0),
    accuracy: metric(p => (p.right >= MIN_ANSWERS ? p.right / (p.right + p.wrong) : 0)),
    early: metric(p => (p.timed >= MIN_ANSWERS ? p.celeritySum / p.timed : 0))
  };
  const byCategory = Object.fromEntries(CATEGORIES.map(c => [c, metric(p => p.byCategory[c] || 0)]));
  const ranked = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, standings(v)]));
  const rankedCategory = Object.fromEntries(CATEGORIES.map(c => [c, standings(byCategory[c])]));
  const nameOf = k => people.get(k).name;
  const percent = x => Math.round(x * 100);

  const award = (key, value, extra = () => ({})) => {
    const s = ranked[key];
    if (!s.best) return null;
    return { key, names: s.leaders.map(nameOf).sort(), value: value(s.best), ...(s.leaders.length === 1 ? extra(people.get(s.leaders[0])) : {}) };
  };
  const awards = [
    award('cards', v => v),
    award('hours', v => Math.round(v / 360) / 10),
    award('studyDays', v => v),
    award('streak', v => v),
    award('bestDay', v => v, p => ({ day: p.anki.best.day })),
    award('answers', v => v),
    award('points', v => v),
    award('bestRound', v => v, p => ({ tournament: p.bestRound.tournament, opponent: p.bestRound.opponent })),
    award('accuracy', percent)
  ].filter(Boolean);

  const categories = CATEGORIES.map(category => {
    const s = rankedCategory[category];
    return s.best ? { category, names: s.leaders.map(nameOf).sort(), answers: s.best } : null;
  }).filter(Boolean);

  // an answer at the last word is no fast buzz, however few others there are
  const fastest = players
    .filter(([, p]) => p.fastest?.celerity > 0)
    .sort((a, b) => b[1].fastest.celerity - a[1].fastest.celerity || a[1].name.localeCompare(b[1].name))
    .slice(0, FASTEST)
    .map(([, p]) => ({ name: p.name, word: p.fastest.word, of: p.fastest.of, answer: p.fastest.answer, category: p.fastest.category, day: p.fastest.day }));

  const staff = [...people.values()]
    .filter(p => isStaff(p.name) && p.right > 0)
    .map(p => ({ name: p.name, answers: p.right }))
    .sort((a, b) => b.answers - a.answers || a.name.localeCompare(b.name));

  /**
   * A senior's best numbers. A number counts only when it beats at least
   * half of everyone else who has one, so a card never shows a low number,
   * and a tie with everybody beats nobody. Most on the team comes first, then
   * how many it beats, then ORDER. At most PER_GROUP come from one part of
   * the year while another part has any, so a card is not all Anki, and the
   * first right answer of the year fills in when nothing else does.
   * @returns {Highlight[]}
   */
  const highlightsOf = k => {
    const p = people.get(k);
    const found = [];
    const add = (kind, group, values, standing, extra = {}) => {
      const value = values.get(k);
      const others = standing.of - 1;
      if (!(value > 0) || !others) return;
      const below = standing.below(value);
      if (below < others / 2) return;
      const top = value === standing.best;
      found.push({ kind, group, weight: top ? 2 : below / others, top, ...extra });
    };
    const has = (kind, group, value, extra = {}) => add(kind, group, m[kind], ranked[kind], { value, ...extra });
    has('answers', 'buzzer', m.answers.get(k));
    has('games', 'buzzer', p.games);
    // one tournament's points are its best tournament's, which names it
    if (p.events.size > 1) has('points', 'tournament', p.points);
    has('tournaments', 'tournament', p.events.size);
    const best = [...p.byEvent].sort((a, b) => b[1] - a[1])[0];
    if (best) has('bestTournament', 'tournament', best[1], { tournament: events.get(best[0]).name });
    if (p.bestRound && p.rounds > 1) has('bestRound', 'tournament', p.bestRound.points, { tournament: p.bestRound.tournament, opponent: p.bestRound.opponent });
    has('cards', 'anki', p.anki.cards, { hours: Math.round(p.anki.seconds / 360) / 10 });
    has('studyDays', 'anki', p.anki.days.size);
    has('streak', 'anki', m.streak.get(k));
    if (p.anki.best) has('bestDay', 'anki', p.anki.best.cards, { day: p.anki.best.day });
    const category = CATEGORIES.filter(c => p.byCategory[c]).sort((a, b) => p.byCategory[b] - p.byCategory[a])[0];
    if (category) add('category', 'buzzer', byCategory[category], rankedCategory[category], { value: p.byCategory[category], category });
    if (p.fastest) has('fastest', 'buzzer', p.fastest.word, { of: p.fastest.of, answer: p.fastest.answer });
    if (p.right >= MIN_ANSWERS) has('accuracy', 'buzzer', percent(m.accuracy.get(k)));
    // how early is no number to show, so only the earliest says so
    const early = found.length;
    if (p.timed >= MIN_ANSWERS) has('early', 'buzzer', null);
    if (found[early] && !found[early].top) found.pop();
    if (p.first) found.push({ kind: 'first', group: 'buzzer', weight: 0, top: false, value: null, answer: p.first.answer, day: p.first.day });
    found.sort((a, b) => b.weight - a.weight || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    const picked = [];
    const groups = {};
    for (const h of found) {
      if (picked.length < HIGHLIGHTS && (groups[h.group] || 0) < PER_GROUP) {
        picked.push(h);
        groups[h.group] = (groups[h.group] || 0) + 1;
      }
    }
    for (const h of found) if (picked.length < HIGHLIGHTS && !picked.includes(h)) picked.push(h);
    // the first right answer only fills in for a senior with one number or none
    const numbers = picked.filter(h => h.kind !== 'first').length;
    return picked
      .filter(h => h.kind !== 'first' || numbers < 2)
      .sort((a, b) => b.weight - a.weight || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
      .map(({ group, weight, ...h }) => h);
  };
  const seniors = seniorsIn(roster)
    .map(name => {
      const k = keyOf(name);
      const p = people.get(k);
      return {
        name,
        highlights: p ? highlightsOf(k) : [],
        // titles go on a ribbon of their own: a team's, not one player's
        titles: p ? [...p.events].filter(e => champions.has(e)).map(e => events.get(e).name) : []
      };
    });

  return {
    year,
    from,
    to: today < to ? today : to,
    anki,
    practice,
    questions: { read: new Set(read.map(String)).size },
    answers: mostHeard(read, answers, RUNNERS_UP + 2),
    tournaments,
    bigWin,
    closeWin,
    fastest,
    awards,
    categories,
    staff,
    seniors
  };
}
