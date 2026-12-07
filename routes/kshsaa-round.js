// Self-serve KSHSAA round generator page for your qbreader fork.
//
// INSTALL (2 steps):
//   1. Save this file as   routes/kshsaa-round.js   in your website folder.
//   2. In app.js, add these two lines (next to the other route imports/uses):
//        import kshsaaRoundRouter from './routes/kshsaa-round.js';
//        app.use('/kshsaa-round', kshsaaRoundRouter);
//
// Then anyone visits  <your-site>/kshsaa-round  , clicks a button, and gets a
// fresh randomized 16-question KSHSAA round: viewable answer key on screen and
// a MODAQ file to download. No terminal, no database access, no accounts.
//
// No `npm run build` needed - the page is plain HTML/JS served by this route.

import { Router } from 'express';
import { randomUUID } from 'crypto';
import { ObjectId } from 'mongodb';
import { answerSet } from '../client/kshsaa/same-answer.js';
import { qbreader } from '../database/databases.js';
import { tossups } from '../database/qbreader/collections.js';
import mathTierOf, { MATH_TIERS, isComputation } from '../server/kshsaa/math-tier.js';
import languageTierOf from '../server/kshsaa/language-tier.js';
import { KSHSAA_HEAD, kshsaaNav, readTabs } from '../server/kshsaa/nav.js';
import { CATEGORIES, CATEGORY_BY_QUESTION, LEVELS, ROUND_SHAPE } from '../server/kshsaa/round-shape.js';

export { CATEGORIES, CATEGORY_BY_QUESTION, LEVELS };

const router = Router();

// One document per question that has been put in a round or come up in an
// arcade game: { _id: tossup id as a string, lastUsed, count }. Round building
// reads it to avoid repeats.
const usage = qbreader.collection('kshsaa_question_usage');
// { _id: 'arcadeHeard', ids }: what arcade games read straight from
// qbreader.org, as 'qb-' and its id there, oldest first. Anyone can post to
// it, so it keeps only the latest.
const settings = qbreader.collection('kshsaa_settings');
const OUTSIDE_KEPT = 5000;
// more than any one game has, bonuses included
const MOST_HEARD = 500;

// A World Language question is the same expression written in all three
// languages, so its text always names all three. 43 of the 653 questions tagged
// as World Language in the archive are actually Language Arts -- Emerson,
// Dickens, subjunctive mood -- and 8 real language questions are tagged as Fine
// Arts or Social Studies. Matching on the text as well as the tag keeps a
// literature question out of slot 1 and a translation out of the other slots,
// without waiting on the data being re-tagged.
const THREE_LANGUAGES = [
  { question: { $regex: 'FRENCH', $options: 'i' } },
  { question: { $regex: 'GERMAN', $options: 'i' } },
  { question: { $regex: 'SPANISH', $options: 'i' } }
];
const IS_LANGUAGE_QUESTION = { $and: THREE_LANGUAGES };
const NOT_A_LANGUAGE_QUESTION = { $nor: [{ $and: THREE_LANGUAGES }] };

// A question with no answer cannot be read. The archive has a few dozen whose
// answer the packet parser lost, and before tools/repair-kshsaa-questions.js
// is run, hundreds more whose answer is still inside the question text.
const ANSWERED = { answer_sanitized: { $nin: [null, ''] } };

// Where each category's questions come from
const FILTER = {
  'World Language': {
    kshsaa_category: { $regex: 'foreign language|world language', $options: 'i' },
    ...IS_LANGUAGE_QUESTION
  },
  'Language Arts': { category: 'Literature', ...NOT_A_LANGUAGE_QUESTION },
  'Science/Health': { category: 'Science', alternate_subcategory: { $ne: 'Math' }, ...NOT_A_LANGUAGE_QUESTION },
  'Social Studies': { category: 'Social Science', ...NOT_A_LANGUAGE_QUESTION },
  Mathematics: { alternate_subcategory: 'Math', ...NOT_A_LANGUAGE_QUESTION },
  'Fine Arts': { category: 'Fine Arts', ...NOT_A_LANGUAGE_QUESTION },
  'Year in Review': { category: 'Current Events', ...NOT_A_LANGUAGE_QUESTION }
};

// [label, count, filter] - the official KSHSAA round shape (round-shape.js), 16 questions
const DISTRIBUTION = ROUND_SHAPE.map(([label, count]) => [label, count, FILTER[label]]);

// Every question these pages use was imported with kshsaaImport: true, and its
// set name says where it came from. Anything without one of these prefixes is
// a real KSHSAA question.
const SET_PREFIX = {
  converted: 'QB Converted',
  generated: 'SJA Generated',
  beginner: 'QB Beginner',
  jv: 'QB JV',
  varsity: 'QB Varsity',
  current: 'QB Current Events'
};

/**
 * @param {string} [setName]
 * @returns {'kshsaa'|'converted'|'generated'|'beginner'|'jv'|'varsity'|'current'}
 */
export function sourceOf (setName) {
  const name = String(setName || '');
  return Object.keys(SET_PREFIX).find(key => name.startsWith(SET_PREFIX[key])) || 'kshsaa';
}

// LEVELS (round-shape.js) holds each level's pools, most preferred first, and
// the math and World Language tiers it reads.

/**
 * The level a Year in Review question was written for, or 'any'.
 * @param {{kshsaa_level?: string}} d
 * @returns {'beginner'|'jv'|'varsity'|'any'}
 */
export const yearInReviewLevelOf = d => (Object.hasOwn(LEVELS, d.kshsaa_level ?? '') ? d.kshsaa_level : 'any');

// Where a question sits by difficulty, for the question bank's counts and
// review queue: math and World Language by tier, Year in Review by the level it
// was written for, everything else by the level whose own pool it comes from.
// Question bank questions outside those three are read at every level.
const LEVEL_OF_TIER = { basic: 'beginner', intermediate: 'jv', advanced: 'varsity' };
const LEVEL_OF_SOURCE = {
  beginner: 'beginner', jv: 'jv', varsity: 'varsity', kshsaa: 'varsity', converted: 'varsity', generated: 'any', current: 'any'
};

/**
 * @param {string} label - the round slot (category label)
 * @param {{question?: string, timed_seconds?: number, set?: {name?: string}, kshsaa_level?: string}} d
 * @returns {'beginner'|'jv'|'varsity'|'any'}
 */
export function difficultyOf (label, d) {
  if (label === 'Mathematics') return LEVEL_OF_TIER[mathTierOf(d.question, d.timed_seconds)];
  if (label === 'World Language') return LEVEL_OF_TIER[languageTierOf(d.question)];
  if (label === 'Year in Review') return yearInReviewLevelOf(d);
  return LEVEL_OF_SOURCE[sourceOf(d.set?.name)] || 'varsity';
}

// "x to the 2th power": the first batch of generated math wrote every ordinal
// with "th". Shown right in rounds rather than rewritten in the database.
const ordinal = n => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
  return n + suffix;
};
const fixOrdinals = text => String(text || '').replace(/\b(\d+)th\b/g, (m, n) => ordinal(Number(n)));

// Current events go stale: Year in Review uses only questions written this year
// or last year, so the cutoff moves forward on its own every January.
const yearInReviewFrom = () => new Date().getFullYear() - 1;

/**
 * The year a question was written for. A season name ("24-25 Regional",
 * "2024-25 State") gives its spring year, when the packets were played;
 * otherwise the latest year in the set name. Imported sets store a placeholder
 * year when their name has none, so the stored year is trusted only for
 * question-bank questions, which record the year they were written (Year in
 * Review ones written by tools/seed-year-in-review.js, the year the event
 * happened, so a January 2025 story leaves rounds in January 2027).
 * @param {{set?: {name?: string, year?: number}, sjaGenerated?: boolean}} doc
 * @returns {?number}
 */
function questionYear (doc) {
  const name = String(doc.set?.name || '');
  const season = name.match(/\b(?:20)?(\d{2})\s*[-\u2013]\s*(?:20)?(\d{2})\b/);
  if (season && (Number(season[1]) + 1) % 100 === Number(season[2])) { return 2000 + Number(season[2]); }
  const years = name.match(/\b20\d{2}\b/g);
  if (years) { return Math.max(...years.map(Number)); }
  return doc.sjaGenerated ? doc.set?.year ?? null : null;
}

// the math dropdown: 'auto' follows the level
const MATH_CHOICES = {
  basic: ['basic'],
  'basic-intermediate': ['basic', 'intermediate'],
  intermediate: ['intermediate'],
  advanced: ['advanced'],
  any: MATH_TIERS
};

/**
 * Limits a query to the sets the given sources live in.
 * @param {string[]} sources
 * @returns {object} a filter on set.name, or {} for everything
 */
function setFilterFor (sources) {
  if (sources.includes('kshsaa')) {
    const unwanted = Object.keys(SET_PREFIX).filter(s => !sources.includes(s)).map(s => SET_PREFIX[s]);
    return unwanted.length ? { 'set.name': { $not: new RegExp('^(' + unwanted.join('|') + ')') } } : {};
  }
  return { 'set.name': { $regex: '^(' + sources.map(s => SET_PREFIX[s]).join('|') + ')' } };
}

function shuffle (list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks questions that have never been read if it can, walking the pools in
 * order of preference, and otherwise the ones read longest ago. That keeps any
 * question from coming back until everything else it competes with has been
 * used -- the longest gap the pool allows, rather than a fixed number of rounds.
 * Nothing picked shares an answer with the round so far, or with another pick.
 * @param {object[]} docs - candidates, already filtered to this slot
 * @param {number} count
 * @param {string[][]} pools - sources, most preferred first
 * @param {Map<string, Date>} lastUsed
 * @param {ReturnType<typeof answerSet>} answers - the round's so far; picks are added
 * @returns {{chosen: object[], repeats: number}}
 */
function pickLeastUsed (docs, count, pools, lastUsed, answers) {
  const chosen = [];
  const take = d => {
    if (answers.has(d.answer_sanitized)) { return; }
    chosen.push(d);
    answers.add(d.answer_sanitized);
  };
  for (const sources of pools) {
    for (const d of shuffle(docs.filter(d => sources.includes(sourceOf(d.set?.name))))) {
      if (chosen.length >= count) { break; }
      if (!lastUsed.has(String(d._id))) { take(d); }
    }
  }
  const unread = chosen.length;
  if (chosen.length < count) {
    const read = shuffle(docs.filter(d => lastUsed.has(String(d._id))))
      .sort((a, b) => lastUsed.get(String(a._id)) - lastUsed.get(String(b._id)));
    for (const d of read) {
      if (chosen.length >= count) { break; }
      take(d);
    }
  }
  return { chosen, repeats: chosen.length - unread };
}

// KSHSAA math is mostly computation. Where a level's math would lean on theory
// (definitions, terms) more than about one question in six, theory is held
// to that; where it is already rarer, as in the archive, picks are left alone.
const THEORY_SHARE = 1 / 6;

/** pickLeastUsed for math, with theory held to about THEORY_SHARE of it. */
function pickMath (docs, count, pools, lastUsed, answers) {
  const theory = docs.filter(d => !isComputation(d.question));
  if (!theory.length || theory.length / docs.length <= THEORY_SHARE) {
    return pickLeastUsed(docs, count, pools, lastUsed, answers);
  }
  const computed = docs.filter(d => isComputation(d.question));
  let wanted = 0;
  for (let i = 0; i < count; i++) { if (Math.random() < THEORY_SHARE) wanted++; }
  const some = pickLeastUsed(theory, wanted, pools, lastUsed, answers);
  const rest = pickLeastUsed(computed, count - some.chosen.length, pools, lastUsed, answers);
  const chosen = some.chosen.concat(rest.chosen);
  let repeats = some.repeats + rest.repeats;
  if (chosen.length < count) {
    // not enough computation: theory fills the rest
    const fill = pickLeastUsed(theory.filter(d => !some.chosen.includes(d)), count - chosen.length, pools, lastUsed, answers);
    chosen.push(...fill.chosen);
    repeats += fill.repeats;
  }
  return { chosen: shuffle(chosen), repeats };
}

// Two tryout rooms generating at the same moment would otherwise both see the
// same questions as unread. Builds are quick, so run them one at a time.
let lastBuild = Promise.resolve();
function oneAtATime (task) {
  const run = lastBuild.then(task, task);
  lastBuild = run.catch(() => {});
  return run;
}

/**
 * Counts questions as read, so nothing picks them again while others are unread.
 * @param {string[]} ids
 */
async function countAsRead (ids) {
  if (!ids.length) { return; }
  const now = new Date();
  await usage.bulkWrite(ids.map(id => ({
    updateOne: { filter: { _id: id }, update: { $set: { lastUsed: now }, $inc: { count: 1 } }, upsert: true }
  })));
}

// what each slot's candidates need for picking, beyond their id: the answer,
// so no answer comes up twice in a round, and whatever their tier is read from
const projectionFor = label => ({
  answer_sanitized: 1,
  ...(label === 'Mathematics'
    ? { set: 1, question: 1, timed_seconds: 1 }
    : label === 'World Language'
      ? { set: 1, question: 1 }
      : label === 'Year in Review' ? { set: 1, sjaGenerated: 1, kshsaa_level: 1 } : { 'set.name': 1 })
});

/**
 * The slots sorted into tiers, with the tier of a candidate and the tiers a
 * round at this level reads (`name` says them in the round's notes).
 * @param {keyof LEVELS} level
 * @param {string[]} mathTiers
 */
const tieredSlots = (level, mathTiers) => ({
  Mathematics: { tierOf: d => mathTierOf(d.question, d.timed_seconds), wanted: mathTiers, what: 'math' },
  'World Language': { tierOf: d => languageTierOf(d.question), wanted: LEVELS[level].language, what: 'World Language' },
  'Year in Review': { tierOf: yearInReviewLevelOf, wanted: [level, 'any'], name: LEVELS[level].label, what: 'Year in Review' }
});

/**
 * @param {object} options
 * @param {keyof LEVELS} options.level
 * @param {string} options.math - a key of MATH_CHOICES, or 'auto'
 * @param {{labels: string[], count: number}} [options.drill] - a practice set
 *   instead of a round: count questions of each category in labels (one for a
 *   study set, several for the Octopus Arcade). Practice sets are not counted
 *   as read, so studying never uses up the questions rounds draw on; the
 *   arcade counts its own as they come up (POST /heard).
 * @param {{label: string, ids: string[]}} [options.replace] - one question for
 *   the slot `label` of a round being read, to take the place of a question
 *   thrown out: never one of `ids` (the round's questions, the thrown-out ones
 *   included), and sharing no answer with them. Counted as read, as the
 *   round's own were.
 * @returns {Promise<{round: object[], short: string[], notes: string[]}>} the
 * round (`heard` on a question already read before), a label for each category
 * the archive could not fill, and anything else worth telling the moderator
 */
async function buildRound ({ level, math, drill, replace }) {
  const { pools } = LEVELS[level];
  const mathTiers = MATH_CHOICES[math] || LEVELS[level].math;
  const tiered = tieredSlots(level, mathTiers);
  const setFilter = setFilterFor([...new Set(pools.flat())]);

  const slots = drill
    ? DISTRIBUTION.filter(([label]) => drill.labels.includes(label)).map(([label, , filter]) => [label, drill.count, filter])
    : replace
      ? DISTRIBUTION.filter(([label]) => label === replace.label).map(([label, , filter]) => [label, 1, filter])
      : DISTRIBUTION;

  const [candidates, usageDocs, inRound] = await Promise.all([
    Promise.all(slots.map(([label, , filter]) => tossups
      .find({ kshsaaImport: true, ...filter, ...setFilter, ...ANSWERED }, { projection: projectionFor(label) })
      .toArray())),
    usage.find({}).toArray(),
    replace
      ? tossups.find({ _id: { $in: replace.ids.map(id => new ObjectId(id)) } }, { projection: { answer_sanitized: 1 } }).toArray()
      : []
  ]);
  const lastUsed = new Map(usageDocs.map(u => [String(u._id), u.lastUsed]));

  // The filters can overlap (a foreign-language question may also be tagged
  // Literature), so drop anything an earlier slot already took.
  const picked = new Set(replace ? replace.ids : []);
  // "William Faulkner" twice in a round is a repeat even from two different
  // questions (same-answer.js)
  const answers = answerSet();
  inRound.forEach(d => answers.add(d.answer_sanitized));
  const plan = [];
  const recentFrom = yearInReviewFrom();
  const short = [];
  const notes = [];
  slots.forEach(([label, count], i) => {
    const docs = candidates[i].filter(d => !picked.has(String(d._id)) &&
      (label !== 'Year in Review' || questionYear(d) >= recentFrom));
    let result;
    const tiers = tiered[label];
    if (tiers) {
      const pick = label === 'Mathematics' ? pickMath : pickLeastUsed;
      const inTier = new Set(docs.filter(d => tiers.wanted.includes(tiers.tierOf(d))));
      result = pick([...inTier], count, pools, lastUsed, answers);
      if (result.chosen.length < count) {
        // a thin tier should not leave the round a question short
        const extra = pick(docs.filter(d => !inTier.has(d)), count - result.chosen.length, pools, lastUsed, answers);
        notes.push(label + ': only ' + result.chosen.length + ' ' + (tiers.name || tiers.wanted.join('/')) +
          ' question(s) available, so ' + extra.chosen.length + ' came from another tier.');
        result = { chosen: result.chosen.concat(extra.chosen), repeats: result.repeats + extra.repeats };
      }
    } else {
      result = pickLeastUsed(docs, count, pools, lastUsed, answers);
    }
    for (const d of result.chosen) {
      picked.add(String(d._id));
      plan.push({ id: d._id, label });
    }
    if (result.repeats) {
      const what = tiers ? (tiers.name || tiers.wanted.join('/')) + ' ' + tiers.what : label;
      notes.push(label + ': ' + result.repeats + ' question(s) repeated - every other ' + what +
        ' question at this level has already been read.');
    }
    if (result.chosen.length < count) {
      const which = label === 'Year in Review' ? `${label} from ${recentFrom} on` : label;
      short.push(`${which} (${result.chosen.length} of ${count})`);
    }
  });

  // a level whose own questions were never imported quietly reads others. One
  // replacement's slot cannot tell: World Language never comes from the imports
  const missing = { beginner: 'import-beginner.js', jv: 'import-jv.js', varsity: 'import-varsity.js' }[level];
  if (missing && !replace && !candidates.some(list => list.some(d => sourceOf(d.set?.name) === level))) {
    notes.push('No ' + LEVELS[level].label + ' questions have been imported yet, so this round used ' +
      (level === 'varsity' ? 'the converted sets and the KSHSAA archive' : 'harder ones') +
      '. Run "node ' + missing + '" from the website folder to add them.');
  }

  const full = await tossups.find({ _id: { $in: plan.map(p => p.id) } }).toArray();
  // Year in Review written for no level in particular has nothing to show
  const tierOf = (label, d) => {
    const tier = tiered[label]?.tierOf(d);
    return tier && tier !== 'any' ? { tier } : {};
  };
  const byId = new Map(full.map(d => [String(d._id), d]));
  const round = plan.map(({ id, label }) => {
    const d = byId.get(String(id));
    const secs = d.timed_seconds || (label === 'Mathematics' ? 30 : null);
    // question bank questions already open with their "[45 sec]"
    const tagged = /^\[\d+\s*sec\]/i.test(d.question);
    const generated = sourceOf(d.set?.name) === 'generated';
    return {
      id: String(d._id),
      category: label,
      question: (secs && !tagged ? `[${secs} sec] ` : '') + (generated ? fixOrdinals(d.question) : d.question),
      answer: generated ? fixOrdinals(d.answer) : d.answer,
      source: `${d.set?.name ?? '?'} ${d.packet?.name ?? ''}`.trim(),
      ...tierOf(label, d),
      ...(lastUsed.has(String(id)) ? { heard: true } : {})
    };
  });

  // counted as read the moment the round exists: a second room generating a
  // minute later must not get the same questions
  if (!drill) { await countAsRead(round.map(q => q.id)); }
  return { round, short, notes };
}

router.get('/generate', async (req, res) => {
  const level = Object.hasOwn(LEVELS, req.query.level) ? req.query.level : 'varsity';
  const math = Object.hasOwn(MATH_CHOICES, req.query.math) ? req.query.math : 'auto';
  // drill may repeat (?drill=Fine%20Arts&drill=Mathematics), and count is per
  // category; a drill naming no real category reads a full round, as before
  const labels = [].concat(req.query.drill ?? []).filter(label => CATEGORIES.includes(label));
  const drill = labels.length
    ? { labels: [...new Set(labels)], count: Math.min(40, Math.max(5, parseInt(req.query.count) || 20)) }
    : null;
  try {
    const { round, short, notes } = await oneAtATime(() => buildRound({ level, math, drill }));
    // identifies this round when its game is saved, so a second save of the
    // same game can be refused rather than counted twice
    res.json({ roundId: randomUUID(), level, round, short, notes });
  } catch (e) {
    console.error('kshsaa-round error', e);
    res.status(500).json({ error: String(e) });
  }
});

// The reader's "Replace question": one question of a category for a round
// already being read. `avoid` repeats once for each question the round has
// had, the thrown-out ones included; the replacement is none of them and
// shares no answer with any.
router.get('/replacement', async (req, res) => {
  const level = Object.hasOwn(LEVELS, req.query.level) ? req.query.level : 'varsity';
  const math = Object.hasOwn(MATH_CHOICES, req.query.math) ? req.query.math : 'auto';
  const label = String(req.query.category ?? '');
  if (!CATEGORIES.includes(label)) {
    return res.status(400).json({ error: 'category must be one of ' + CATEGORIES.join(', ') });
  }
  const ids = [].concat(req.query.avoid ?? []).map(String).filter(id => /^[0-9a-f]{24}$/i.test(id)).slice(0, 60);
  try {
    const { round, notes } = await oneAtATime(() => buildRound({ level, math, replace: { label, ids } }));
    if (!round.length) {
      return res.status(404).json({ error: 'No other ' + label + ' question is left at this level.' });
    }
    res.json({ question: round[0], notes });
  } catch (e) {
    console.error('kshsaa-round replacement error', e);
    res.status(500).json({ error: String(e) });
  }
});

// The Octopus Arcade's questions as they come up, so no game or round reads
// them again while others are unread. `ids` are tossup ids, or 'qb-' and an id
// on qbreader.org for one the arcade read straight from there.
router.post('/heard', async (req, res) => {
  const ids = [].concat(req.body?.ids ?? []).map(String).slice(0, MOST_HEARD);
  const here = ids.filter(id => /^[0-9a-f]{24}$/i.test(id));
  const outside = ids.filter(id => /^qb-[0-9a-f]{24}$/i.test(id));
  if (!here.length && !outside.length) {
    return res.status(400).json({ error: 'ids must list the questions read' });
  }
  const which = [];
  if (here.length) { which.push({ _id: { $in: here.map(id => new ObjectId(id)) } }); }
  // a whole tossup ends with the lines the imports cut from it, so whoever
  // heard it has heard the short version this site holds
  if (outside.length) { which.push({ source_tossup_id: { $in: outside.map(id => id.slice(3)) } }); }
  try {
    const known = await tossups.find({ kshsaaImport: true, $or: which }, { projection: { _id: 1 } }).toArray();
    await oneAtATime(() => countAsRead(known.map(d => String(d._id))));
    if (outside.length) {
      await settings.updateOne(
        { _id: 'arcadeHeard' },
        { $push: { ids: { $each: outside, $slice: -OUTSIDE_KEPT } } },
        { upsert: true }
      );
    }
    res.json({ ok: true });
  } catch (e) {
    console.error('kshsaa-round heard error', e);
    res.status(500).json({ error: String(e) });
  }
});

// The qbreader.org questions the arcade should not read: those its games have
// read, and those a round has read in their short version.
router.get('/heard', async (req, res) => {
  try {
    const [read, arcade] = await Promise.all([
      usage.find({}, { projection: { _id: 1 } }).toArray(),
      settings.findOne({ _id: 'arcadeHeard' })
    ]);
    const cut = await tossups.find(
      { _id: { $in: read.map(u => new ObjectId(u._id)) }, source_tossup_id: { $ne: null } },
      { projection: { source_tossup_id: 1 } }
    ).toArray();
    res.json({ ids: [...new Set((arcade?.ids ?? []).concat(cut.map(d => 'qb-' + d.source_tossup_id)))] });
  } catch (e) {
    console.error('kshsaa-round heard error', e);
    res.status(500).json({ error: String(e) });
  }
});

/**
 * How many questions each category has, by source, and how many of those have
 * never been read; math also by tier, and Year in Review counting only the
 * recent questions rounds will use. For checking the pools without opening the
 * database.
 */
export async function poolSummary () {
  const [candidates, usageDocs] = await Promise.all([
    Promise.all(DISTRIBUTION.map(([label, , filter]) => tossups
      .find({ kshsaaImport: true, ...filter, ...ANSWERED }, { projection: projectionFor(label) })
      .toArray())),
    usage.find({}, { projection: { _id: 1 } }).toArray()
  ]);
  const read = new Set(usageDocs.map(u => String(u._id)));
  const recentFrom = yearInReviewFrom();
  const tally = (into, key, d) => {
    const t = into[key] || (into[key] = { total: 0, unread: 0 });
    t.total++;
    if (!read.has(String(d._id))) t.unread++;
  };
  return {
    questionsEverRead: read.size,
    yearInReviewFrom: recentFrom,
    levels: Object.fromEntries(Object.entries(LEVELS).map(([key, l]) => [key, l.pools])),
    categories: DISTRIBUTION.map(([label, perRound], i) => {
      const bySource = {};
      const byTier = {};
      const byLevel = {};
      let older = 0;
      for (const d of candidates[i]) {
        if (label === 'Year in Review' && !(questionYear(d) >= recentFrom)) { older++; continue; }
        const source = sourceOf(d.set?.name);
        tally(bySource, source, d);
        tally(byLevel, difficultyOf(label, d), d);
        if (label === 'Mathematics') tally(byTier, source + ' ' + mathTierOf(d.question, d.timed_seconds), d);
        if (label === 'World Language') tally(byTier, source + ' ' + languageTierOf(d.question), d);
      }
      return {
        category: label,
        perRound,
        bySource,
        byLevel,
        ...(label === 'Mathematics' || label === 'World Language' ? { byTier } : {}),
        ...(label === 'Year in Review' ? { olderLeftOut: older } : {})
      };
    })
  };
}

/**
 * The level and math controls, shared by this page and the reader so both
 * build rounds the same way. Read them with levelQuery() in the page script.
 * @returns {string} HTML
 */
export function levelControls () {
  return `
    <div class="mb-2">
      <div class="form-label fw-semibold mb-1">Level</div>
      <div class="btn-group" role="group" aria-label="Question level">
        ${Object.keys(LEVELS).map((key, i) => `
        <input type="radio" class="btn-check" name="level" id="level-${key}" value="${key}"${i ? '' : ' checked'}>
        <label class="btn btn-outline-primary btn-sm" for="level-${key}">${LEVELS[key].label}</label>`).join('')}
      </div>
    </div>
    <div class="mb-2">
      <label class="form-label fw-semibold mb-1" for="mathTier">Math</label>
      <select class="form-select form-select-sm" id="mathTier" style="max-width:26rem">
        <option value="auto">Match the level</option>
        <option value="basic">Basic &mdash; arithmetic, fractions, percents</option>
        <option value="basic-intermediate">Basic + intermediate</option>
        <option value="intermediate">Intermediate &mdash; Algebra I, geometry</option>
        <option value="advanced">Advanced &mdash; Algebra II through calculus</option>
        <option value="any">Any</option>
      </select>
    </div>
    <script>
    function levelQuery () {
      return 'level=' + document.querySelector('input[name="level"]:checked').value +
        '&math=' + document.getElementById('mathTier').value;
    }
    </script>`;
}

const PAGE = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Download packet</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
${KSHSAA_HEAD}
<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"></script>
<style>
 @media print{.kshsaa-bar,.no-print{display:none}}
</style>
</head><body class="bg-light">
${kshsaaNav('/kshsaa-play', 900)}
<div class="container pb-4" style="max-width:900px">
  <h1 class="h4" id="title">Read a round</h1>
  ${readTabs('/kshsaa-round')}
  <p class="text-secondary" id="intro">A 16-question round in KSHSAA order, to print or read elsewhere.
  Questions don't repeat until the pool runs out.</p>

  <div class="card mb-3 no-print"><div class="card-body">
    <div class="mb-3">${levelControls()}</div>
    <button class="btn btn-primary" id="go">Generate a round</button>
    <button class="btn btn-outline-secondary" id="pdf" disabled>Download PDF</button>
    <button class="btn btn-outline-secondary" id="txt" disabled>Download text</button>
    <button class="btn btn-outline-secondary" id="dl" disabled>Download for MODAQ</button>
    <button class="btn btn-outline-secondary" id="pr" disabled>Print</button>
    <span class="ms-2 text-secondary" id="status"></span>
  </div></div>

  <div id="notes"></div>
  <div id="out"></div>

  <hr id="howtoRule">
  <p class="small text-secondary mb-1" id="howto">To read it in MODAQ elsewhere: open
  <a href="https://www.quizbowlreader.com" target="_blank" rel="noopener">quizbowlreader.com</a>, start a new game,
  and load the MODAQ file as the packet.</p>
</div>

<script>
// surface any script error on the page itself, so problems are visible
// without opening the browser console
window.onerror = function (msg, src, line) {
  var s = document.getElementById('status');
  if (s) s.innerHTML = '<span class="text-danger">script error: ' + msg + ' (line ' + line + ')</span>';
  return false;
};
</script>
<script>
let current = null;
const $ = id => document.getElementById(id);
document.getElementById('status').textContent = 'ready';

// /kshsaa-round?drill=Fine%20Arts&level=jv opens a practice set of one
// category: the link the Insights page puts in messages to players
const params = new URLSearchParams(location.search);
const DRILL = params.get('drill');
const TITLE = DRILL ? DRILL + ' practice set' : 'KSHSAA practice round';
if (DRILL) {
  document.title = TITLE;
  $('title').textContent = TITLE;
  ['readTabs', 'intro', 'howto', 'howtoRule'].forEach(id => $(id).classList.add('d-none'));
  $('go').textContent = 'New practice set';
  const radio = document.querySelector('input[name="level"][value="' + params.get('level') + '"]');
  if (radio) radio.checked = true;
}

$('go').onclick = async () => {
  $('status').textContent = 'building...';
  $('go').disabled = true;
  try {
    const r = await fetch('/kshsaa-round/generate?' + levelQuery() +
      (DRILL ? '&drill=' + encodeURIComponent(DRILL) : ''));
    const data = await r.json();
    if (data.error) throw new Error(data.error);
    current = data.round;
    render(current);
    $('dl').disabled = false;
    $('pr').disabled = false;
    $('pdf').disabled = false;
    $('txt').disabled = false;
    if (data.short && data.short.length) {
      $('status').innerHTML = '<span class="text-warning-emphasis">' + current.length +
        ' questions - the archive ran short on ' + escapeHtml(data.short.join(', ')) + '</span>';
    } else {
      $('status').textContent = current.length + ' questions';
    }
    $('notes').innerHTML = (data.notes || []).map(n =>
      '<div class="alert alert-warning py-2 small mb-2">' + escapeHtml(n) + '</div>').join('');
  } catch (e) {
    $('status').textContent = 'error: ' + e.message;
  }
  $('go').disabled = false;
};

function render (round) {
  const rows = round.map((q, i) =>
    '<tr><td class="text-secondary">' + (i + 1) + '</td>' +
    '<td class="small text-nowrap text-secondary">' + q.category +
    (q.tier ? '<div>(' + q.tier + ')</div>' : '') + '</td>' +
    '<td>' + escapeHtml(q.question) +
    '<div class="small text-success mt-1">ANSWER: ' + escapeHtml(q.answer) + '</div>' +
    '<div class="small text-secondary">' + escapeHtml(q.source) + '</div></td></tr>').join('');
  $('out').innerHTML =
    '<div class="card"><div class="card-body p-0"><div class="table-responsive">' +
    '<table class="table table-sm mb-0 align-top">' +
    '<thead><tr><th>#</th><th>Category</th><th>Question &amp; answer</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div></div></div>';
}

function escapeHtml (s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

$('dl').onclick = () => {
  const packet = { tossups: current.map(q => ({ question: q.question, answer: q.answer })), bonuses: [] };
  const blob = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'KSHSAA round ' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
};

$('pr').onclick = () => window.print();

function stamp () { return new Date().toISOString().slice(0, 10); }

$('txt').onclick = () => {
  const NL = String.fromCharCode(13, 10);
  let out = TITLE.toUpperCase() + ' - ' + stamp() + NL + NL;
  current.forEach((q, i) => {
    out += (i + 1) + '. [' + q.category + '] ' + q.question + NL;
    out += '   ANSWER: ' + q.answer + NL + NL;
  });
  const blob = new Blob([out], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = TITLE + ' ' + stamp() + '.txt';
  a.click();
};

$('pdf').onclick = () => {
  if (!window.jspdf) { alert('PDF library did not load - use Print and choose "Save as PDF" instead.'); return; }
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
  const M = 54;
  const W = doc.internal.pageSize.getWidth() - M * 2;
  const H = doc.internal.pageSize.getHeight();
  let y = M;

  doc.setFont('helvetica', 'bold').setFontSize(14);
  doc.text(TITLE, M, y);
  doc.setFont('helvetica', 'normal').setFontSize(9);
  doc.text(stamp() + '   -   10 points per correct answer, -5 on a wrong interruption', M, y + 14);
  y += 36;

  current.forEach((q, i) => {
    const qLines = doc.splitTextToSize((i + 1) + '. ' + q.question, W - 10);
    const aLines = doc.splitTextToSize('ANSWER: ' + q.answer, W - 24);
    const needed = 12 + qLines.length * 13 + aLines.length * 12 + 12;
    if (y + needed > H - M) { doc.addPage(); y = M; }

    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(110);
    doc.text(q.category.toUpperCase(), M, y);
    y += 12;

    doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(0);
    doc.text(qLines, M, y);
    y += qLines.length * 13 + 3;

    doc.setFont('helvetica', 'bold').setFontSize(10);
    doc.text(aLines, M + 14, y);
    y += aLines.length * 12 + 14;
  });

  doc.save(TITLE + ' ' + stamp() + '.pdf');
};
if (DRILL) $('go').click();
</script>
</body></html>`;

router.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('html').send(PAGE);
});

export default router;
