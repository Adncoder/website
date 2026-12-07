// Where the arcade's questions come from: the round builder's practice sets
// (/kshsaa-round/generate with a drill per category), which pick by level and
// math tier, unread ones first. Drawing a game counts nothing as read. The
// console tells the site about each question as it comes up (heardIn in
// engine.js), so a game that ends early uses up only what it read. Sports,
// Pop Culture, and everything in Quizbowl come from qbreader.org instead
// (qbreader.js); this file mixes and picks from both.

import { answerSet } from '../same-answer.js';

/** The most of one category the practice-set builder hands out at once. */
const MOST_PER_CATEGORY = 40;
/** What counts as short enough for Lightning Round. */
const SHORT_WORDS = 30;
const DEFAULT_SECONDS = 10;

/**
 * How big a part of a game each category is, next to the others: as in a
 * KSHSAA round (ROUND_SHAPE in server/kshsaa/round-shape.js), so games use up
 * no category faster than rounds do. Rounds have no Sports or Pop Culture;
 * those count like Fine Arts.
 */
export const SHARES = {
  'World Language': 1,
  'Language Arts': 3,
  'Science/Health': 3,
  'Social Studies': 3,
  Mathematics: 3,
  'Fine Arts': 2,
  'Year in Review': 1,
  Sports: 2,
  'Pop Culture': 2
};

/**
 * The time limit a question carries in its "[30 sec]" marker, else 10 seconds.
 * @param {string} text
 * @returns {number}
 */
export function secondsFor (text) {
  const marker = /^\s*\[(\d+)\s*sec\]/i.exec(String(text || ''));
  return marker ? Number(marker[1]) : DEFAULT_SECONDS;
}

/**
 * How many of each category to ask for: twice the biggest share of the game,
 * so the others can fill in for a category with nothing new left, and three
 * times for Lightning Round, so there are short ones to choose from.
 * @param {number} wanted - questions needed in all
 * @param {string[]} categories - what they come from
 * @param {boolean} short
 * @returns {number}
 */
export function perCategory (wanted, categories, short) {
  const shares = categories.map(c => SHARES[c]);
  const biggest = wanted * Math.max(...shares) / shares.reduce((a, b) => a + b, 0);
  return Math.min(MOST_PER_CATEGORY, Math.max(5, Math.ceil(biggest * (short ? 3 : 2))));
}

/**
 * @param {{level: string, math: string, categories: string[], count: number}} options
 * @returns {string}
 */
export function questionsUrl ({ level, math, categories, count }) {
  const params = new URLSearchParams({ level, math, count: String(count) });
  for (const category of categories) params.append('drill', category);
  return '/kshsaa-round/generate?' + params;
}

function shuffle (list, random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const wordCount = text => String(text).split(' ').filter(Boolean).length;

/**
 * Takes questions one at a time, each from the category furthest behind its
 * share, so when one runs out the others fill in, still in proportion. Within
 * a category they go in the order given: the sources put the level's own first.
 * @param {object[]} questions
 * @param {number} wanted
 * @returns {object[]}
 */
function inProportion (questions, wanted) {
  const lists = new Map();
  for (const q of questions) {
    if (!lists.has(q.category)) lists.set(q.category, { share: SHARES[q.category] || 1, taken: 0, questions: [] });
    lists.get(q.category).questions.push(q);
  }
  const reached = list => (list.taken + 0.5) / list.share;
  const picked = [];
  while (picked.length < wanted) {
    const open = [...lists.values()].filter(list => list.taken < list.questions.length);
    if (!open.length) break;
    const next = open.reduce((a, b) => reached(b) < reached(a) ? b : a);
    picked.push(next.questions[next.taken++]);
  }
  return picked;
}

/**
 * The questions whose answer was heard lately, or comes earlier in the list.
 * At Beginner length two questions with one answer are nearly the same
 * question. Math does not count: its answers are mostly numbers.
 * @param {object[]} questions
 * @param {{category: string, answer: string}[]} recent
 * @returns {Set<object>}
 */
function sameAnswers (questions, recent) {
  const answers = answerSet();
  const again = new Set();
  for (const q of recent) {
    if (q.category !== 'Mathematics') answers.add(q.answer);
  }
  for (const q of questions) {
    if (q.category === 'Mathematics') continue;
    if (answers.has(q.answer)) again.add(q);
    else answers.add(q.answer);
  }
  return again;
}

/**
 * Turns the questions on offer into a game's: nothing the game already has,
 * shuffled, with the categories in their SHARES. One the team has heard before
 * (`heard`) comes in only once nothing new is left, and then at the end of the
 * game; one whose answer was heard lately, only just before those. Lightning
 * Round takes the shortest of each category, and its timed math and World
 * Language (which is held up rather than read) only once the rest run out.
 * @param {object[]} round - questions as /kshsaa-round/generate returns them
 * @param {object} options
 * @param {number} options.wanted
 * @param {boolean} [options.short]
 * @param {string[]} [options.exclude] - ids the game already has
 * @param {{category: string, answer: string}[]} [options.recent] - questions heard lately
 * @param {() => number} [options.random]
 * @returns {import('./engine.js').Question[]}
 */
export function pickQuestions (round, { wanted, short = false, exclude = [], recent = [], random = Math.random }) {
  const seen = new Set(exclude);
  const pool = round.filter(q => !seen.has(q.id) && seen.add(q.id));
  const slow = q => short && (secondsFor(q.question) > DEFAULT_SECONDS || q.category === 'World Language');
  // short enough is short enough; past that, the shorter the better
  const length = q => wordCount(q.question) <= SHORT_WORDS ? 0 : q.question.length;
  if (short) pool.sort((a, b) => length(a) - length(b));
  const again = sameAnswers(pool, recent);
  const rank = q => (again.has(q) ? 1 : 0) + (slow(q) ? 2 : 0) + (q.heard ? 4 : 0);
  const picked = [];
  for (let r = 0; r < 8; r++) {
    picked.push(...shuffle(inProportion(pool.filter(q => rank(q) === r), wanted - picked.length), random));
  }
  return picked.map(q => ({
    id: String(q.id),
    category: q.category,
    question: q.question,
    answer: q.answer,
    source: q.source || '',
    ...(q.tier ? { tier: q.tier } : {}),
    ...(q.bonus ? { bonus: q.bonus } : {}),
    ...(q.heard ? { heard: true } : {})
  }));
}

/**
 * What to tell the moderator when a pick had to repeat questions.
 * @param {{heard?: boolean}[]} questions - as pickQuestions returns them, repeats last
 * @returns {string[]} one note, or none if they are all new
 */
export function heardNotes (questions) {
  const n = questions.filter(q => q.heard).length;
  if (!n) return [];
  const which = n === questions.length
    ? 'All ' + n + ' questions have'
    : n === 1 ? 'The last question has' : 'The last ' + n + ' questions have';
  return [which + ' been read before. These categories have no more new ones at this level.'];
}
