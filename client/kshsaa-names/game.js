// The name game's rules, with no page attached: who fits a round's
// adjectives, reading a typed name, points, making rounds, and playing one.
// The page (app.js) and the tests (test/kshsaa-names.test.js) share it.
//
// A round is a list of stages, each adding adjectives: "Science, 16th
// century", then "German", then "botanist". Players name everyone who fits.
// At each new adjective they tick which of their names still fit, then name
// more.

import { CATEGORIES, FIELDS, NATIONS, categoriesOf, plain } from './vocab.js';

/**
 * Points for naming someone, by how many high school questions they're in:
 * each step down is about three times rarer. Someone in none but a college or
 * open question is the deepest cut (Pierre Puget) and scores the most; someone
 * in no question at all still counts, but only 1, since knowing them won't
 * win a tossup.
 * @param {number} questions - high school questions
 * @param {number} [deep] - college and open questions, for someone in no high
 *   school one; -1 when a one-word name they share can't be counted (Myron,
 *   whose name is also Myron Scholes's), which makes a deep cut too
 * @returns {number}
 */
export function rarity (questions, deep = 0) {
  if (questions >= 100) { return 1; }
  if (questions >= 30) { return 2; }
  if (questions >= 10) { return 3; }
  if (questions >= 1) { return 4; }
  return deep ? 4 : 1;
}

const words = text => String(text ?? '').split(' ').filter(Boolean);
const bars = text => String(text ?? '').split('|').filter(Boolean);

/**
 * @typedef {object} Person
 * @property {string} id - Wikidata id
 * @property {string} name
 * @property {string} description
 * @property {number|null} born
 * @property {number|null} died
 * @property {string[]} nations - nation codes from vocab.js
 * @property {string[]} loose - citizenships, birthplaces, and fields that spare a wrong answer its point
 * @property {string[]} fields - field codes from vocab.js
 * @property {string[]} categories
 * @property {string[]} movements
 * @property {number} questions - high school questions naming them
 * @property {number} deep - college and open questions naming them, for someone in no high school one (-1: can't be counted)
 * @property {string[]} forms - other names that count
 * @property {string} wiki - English Wikipedia title
 * @property {string} hint - "ancient" or "medieval" when the description says so
 * @property {string} key - the name their questions were counted by
 */

/**
 * The people.js rows as people, with fixes.js laid over them.
 * @param {Array[]} rows
 * @param {object} [fixes]
 * @returns {Person[]}
 */
export function decode (rows, fixes = {}) {
  const people = [];
  for (const [number, name, description, born, died, nations, loose, fields, movements, questions, forms, wiki, hint, key, deep] of rows) {
    const id = `Q${number}`;
    const fix = fixes[id] ?? {};
    if (fix.drop) { continue; }
    const person = {
      id,
      name,
      description,
      born: fix.born !== undefined ? fix.born : born,
      died: fix.died !== undefined ? fix.died : died,
      nations: words(fix.nations ?? nations),
      loose: words(loose),
      fields: words(fix.fields ?? fields),
      categories: [],
      movements: bars(fix.movements ?? movements),
      questions,
      deep: Number(deep) || 0,
      forms: [...bars(forms), ...bars(fix.forms)],
      wiki: wiki || name.replace(/ /g, '_'),
      hint: fix.hint ?? hint ?? '',
      key: key || name
    };
    person.categories = categoriesOf(person.fields);
    if (person.categories.length) { people.push(person); }
  }
  return people;
}

const THIS_YEAR = new Date().getFullYear();

/**
 * The years someone was working: from about 20 (or halfway through a short
 * life) until they died, or until now for someone born since 1900.
 * @param {Person} person
 * @returns {{ from: number, to: number } | null}
 */
export function workingYears (person, now = THIS_YEAR) {
  const { born, died } = person;
  if (born === null || born === undefined) {
    return died === null || died === undefined ? null : { from: died - 40, to: died };
  }
  const end = died ?? (born >= 1900 ? now : born + 70);
  return { from: born + Math.min(20, Math.max(0, (end - born) / 2)), to: end };
}

/** A century's first and last year: 16 is 1501-1600, -5 is 500-401 BC. */
function centuryYears (century) {
  return century > 0
    ? { start: 100 * (century - 1) + 1, end: 100 * century }
    : { start: 100 * century, end: 100 * (century + 1) - 1 };
}

// at least ten working years in the span (counting both ends: Kepler's
// 1591-1600 is ten), or a whole short career inside it; loosely, any working
// year in it at all
function during (span, start, end, loose) {
  const shared = Math.min(span.to, end) - Math.max(span.from, start) + 1;
  if (loose) { return shared >= 1; }
  return shared >= 10 || (span.from >= start && span.to <= end + 1);
}

/**
 * Whether someone worked in an era: a century, 'ancient' (done by 500), or
 * 'medieval' (500 to 1450).
 * @param {Person} person
 * @param {number|string} era
 * @param {boolean} [loose]
 */
export function eraFits (person, era, loose = false) {
  const span = workingYears(person);
  if (era === 'ancient') { return span ? span.to <= 500 : person.hint === 'ancient'; }
  if (era === 'medieval') {
    if (!span) { return person.hint === 'medieval'; }
    return span.from < 1450 && during(span, 500, 1450, loose);
  }
  if (!span) { return false; }
  const { start, end } = centuryYears(era);
  return during(span, start, end, loose);
}

function ordinal (n) {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const last = n % 100;
  return n + (suffixes[(last - 20) % 10] || suffixes[last] || suffixes[0]);
}

/** "16th century", "5th century BC", "Ancient", "Medieval" */
export function eraLabel (era) {
  if (era === 'ancient') { return 'Ancient'; }
  if (era === 'medieval') { return 'Medieval'; }
  return era > 0 ? `${ordinal(era)} century` : `${ordinal(-era)} century BC`;
}

/**
 * @typedef {object} Adjective
 * @property {'category'|'era'|'nation'|'field'|'movement'} type
 * @property {string|number} value
 * @property {number[]} [members] - indexes of the people who fit, once counted
 */

/** What a player sees for an adjective. */
export function labelOf (adjective) {
  const { type, value } = adjective;
  if (type === 'era') { return eraLabel(value); }
  if (type === 'nation') { return NATIONS[value]?.label ?? value; }
  if (type === 'field') { return FIELDS[value]?.label ?? value; }
  return String(value);
}

/**
 * Whether a person fits an adjective. Loosely, a citizenship or birthplace
 * counts as a nationality, any working year in an era counts, and so does a
 * field only Wikipedia and Wikidata add: that spares a wrong answer its point
 * without scoring it.
 */
export function fits (person, adjective, loose = false) {
  const { type, value } = adjective;
  if (type === 'category') { return person.categories.includes(value) || (loose && categoriesOf(person.loose).includes(value)); }
  if (type === 'era') { return eraFits(person, value, loose); }
  if (type === 'nation') { return person.nations.includes(value) || (loose && person.loose.includes(value)); }
  if (type === 'field') { return person.fields.includes(value) || (loose && person.loose.includes(value)); }
  if (type === 'movement') { return person.movements.includes(value); }
  return false;
}

export function fitsAll (person, adjectives, loose = false) {
  return adjectives.every(adjective => fits(person, adjective, loose));
}

/** "1571–1630", "born 1946", or '' */
export function yearsOf (person) {
  const year = y => (y < 0 ? `${-y} BC` : String(y));
  if (person.born !== null && person.died !== null) {
    return person.born < 0 && person.died < 0 ? `${-person.born}–${-person.died} BC` : `${year(person.born)}–${year(person.died)}`;
  }
  if (person.born !== null) { return `born ${year(person.born)}`; }
  if (person.died !== null) { return `died ${year(person.died)}`; }
  return '';
}

/** Who someone was, in a line: their description, with their years if it has none. */
export function whoWas (person) {
  const years = yearsOf(person);
  let line = person.description;
  if (!line) {
    const nations = person.nations.map(code => NATIONS[code]?.label).filter(Boolean).join(', ');
    const fields = person.fields.map(code => FIELDS[code]?.label).filter(Boolean).join(', ');
    line = [nations, fields].filter(Boolean).join(' ');
  }
  return years && !/\d{3}/.test(line) ? `${line} (${years})` : line;
}

/** Why someone was left out loosely but not strictly: they're listed some other way. */
export function whyLoose (person, adjectives) {
  const failed = adjectives.find(adjective => !fits(person, adjective));
  if (failed?.type === 'nation') {
    const listed = person.nations.map(code => NATIONS[code]?.label).filter(Boolean).join(' and ') || 'another nationality';
    return `${person.name} counts as ${listed} here, not ${labelOf(failed)}`;
  }
  if (failed?.type === 'field' || failed?.type === 'category') {
    const listed = person.fields.map(code => FIELDS[code]?.label).filter(Boolean).join(', ');
    return `${person.name} is listed as ${listed} here, not mainly ${failed.type === 'field' ? 'a ' : ''}${labelOf(failed)}`;
  }
  return `${person.name} (${yearsOf(person)}) worked mostly outside the ${labelOf(failed)}`;
}

// typed-name lookup

const NOT_A_NAME = new Set(['great', 'elder', 'younger', 'saint', 'pope', 'king', 'queen', 'emperor', 'empress', 'the', 'of', 'jr', 'sr']);

/**
 * Every name that counts for someone, made comparable: whole names, family
 * names, Wikidata's other names, a last name when the whole name ends in one
 * ("Thomas Aquinas" is "Aquinas"), and a first name nobody else has ("Tycho").
 * @param {Person[]} people
 */
export function makeIndex (people) {
  const forms = new Map();
  const add = (text, i) => {
    const key = plain(text);
    if (key.length < 2) { return; }
    if (!forms.has(key)) { forms.set(key, []); }
    const list = forms.get(key);
    if (!list.includes(i)) { list.push(i); }
  };
  const usable = word => word.length >= 4 && !NOT_A_NAME.has(word) && !/^[ivxlc]+$/.test(word);
  const firsts = new Map();
  for (const person of people) {
    const first = plain(person.name).split(' ')[0];
    firsts.set(first, (firsts.get(first) ?? 0) + 1);
  }
  people.forEach((person, i) => {
    add(person.name, i);
    add(person.name.replace(/\s*\(.*\)$/, ''), i);
    for (const form of person.forms) { add(form, i); }
    const parts = plain(person.name).split(' ');
    if (parts.length > 1) {
      if (usable(parts[parts.length - 1])) { add(parts[parts.length - 1], i); }
      if (usable(parts[0]) && firsts.get(parts[0]) === 1) { add(parts[0], i); }
    }
  });
  return { forms, list: [...forms.keys()] };
}

// Levenshtein distance, giving up past `max`
function distance (a, b, max) {
  if (Math.abs(a.length - b.length) > max) { return max + 1; }
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, current[j]);
    }
    if (best > max) { return max + 1; }
    previous = current;
  }
  return previous[b.length];
}

/** Typos forgiven: none up to 4 letters, one up to 8, two after that. */
const forgiven = length => (length <= 4 ? 0 : length <= 8 ? 1 : 2);

/**
 * Who a typed name could be. Exact matches first; failing those, the
 * closest names within the typos forgiven.
 * @returns {{ exact: boolean, matches: number[] }}
 */
export function lookUp (index, text) {
  const key = plain(text);
  if (key.length < 2) { return { exact: false, matches: [] }; }
  if (index.forms.has(key)) { return { exact: true, matches: [...index.forms.get(key)] }; }
  const most = forgiven(key.length);
  if (!most) { return { exact: false, matches: [] }; }
  let best = most + 1;
  let matches = [];
  for (const form of index.list) {
    const limit = Math.min(most, forgiven(form.length));
    if (!limit) { continue; }
    const d = distance(key, form, limit);
    if (d > limit || d > best) { continue; }
    if (d < best) {
      best = d;
      matches = [];
    }
    for (const i of index.forms.get(form)) { if (!matches.includes(i)) { matches.push(i); } }
  }
  return { exact: false, matches };
}

// rounds

/**
 * Every adjective with enough people, each with who fits it.
 * @param {Person[]} people
 * @param {number} [fewest] - people an adjective needs to be offered
 */
export function makeAdjectives (people, fewest = 4) {
  const all = CATEGORIES.map(value => ({ type: 'category', value }));
  for (let century = -8; century <= 21; century++) {
    if (century !== 0) { all.push({ type: 'era', value: century }); }
  }
  all.push({ type: 'era', value: 'ancient' }, { type: 'era', value: 'medieval' });
  for (const value of Object.keys(NATIONS)) { all.push({ type: 'nation', value }); }
  for (const [value, field] of Object.entries(FIELDS)) {
    if (field.adjective !== false) { all.push({ type: 'field', value }); }
  }
  for (const value of new Set(people.flatMap(person => person.movements))) { all.push({ type: 'movement', value }); }
  for (const adjective of all) {
    adjective.members = [];
    people.forEach((person, i) => { if (fits(person, adjective)) { adjective.members.push(i); } });
  }
  return all.filter(adjective => adjective.members.length >= fewest);
}

// the people in a list who fit an adjective as well
function within (list, adjective) {
  adjective.set ??= new Set(adjective.members);
  return list.filter(i => adjective.set.has(i));
}

/** A small seeded random number generator (mulberry32), for repeatable rounds. */
export function seeded (seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How big each stage may be: [fewest, most, most as a share of the stage before]. */
export const STAGE_SIZES = [[12, 100, 1], [4, 30, 0.6], [2, 12, 0.7]];

/**
 * A random round of three stages. The first is a subject plus an era or a
 * nationality, or both when one leaves too many (or what the player chose);
 * each later stage adds one adjective of a kind not yet used, narrowing the
 * field.
 * @param {Person[]} people
 * @param {Adjective[]} adjectives - from makeAdjectives
 * @param {() => number} rng
 * @param {{ category?: string, starts?: Adjective[] }} [choice] - a subject, and an era or nationality (or both) to start from
 * @returns {{ stages: Adjective[][], sizes: number[] } | null}
 */
export function makeRound (people, adjectives, rng = Math.random, choice = {}) {
  const starts = choice.starts ?? [];
  const asked = (n, members) => members.filter(i => people[i].questions > 0).length >= n;
  const pick = options => {
    // likelier the more of its people come up in high school questions
    const weights = options.map(option => Math.sqrt(1 + option.members.filter(i => people[i].questions > 0).length));
    let r = rng() * weights.reduce((sum, w) => sum + w, 0);
    for (let i = 0; i < options.length; i++) {
      r -= weights[i];
      if (r <= 0) { return options[i]; }
    }
    return options[options.length - 1];
  };
  // an era or a nationality, and when that still leaves too many (19th-century
  // literature), both: 19th-century French literature
  const firsts = new Map();
  const firstOptions = (category, type) => {
    const key = `${category.value}|${type}`;
    if (firsts.has(key)) { return firsts.get(key); }
    const other = type === 'era' ? 'nation' : 'era';
    const [fewest, most] = STAGE_SIZES[0];
    const fine = members => members.length >= fewest && members.length <= most && asked(8, members);
    const options = [];
    for (const a of adjectives.filter(a => a.type === type)) {
      const members = within(category.members, a);
      if (members.length > most) {
        for (const b of adjectives.filter(b => b.type === other)) {
          const narrower = within(members, b);
          if (fine(narrower)) { options.push({ adjectives: [category, a, b], members: narrower }); }
        }
      } else if (fine(members)) {
        options.push({ adjectives: [category, a], members });
      }
    }
    firsts.set(key, options);
    return options;
  };
  const categories = adjectives.filter(a => a.type === 'category' && (!choice.category || a.value === choice.category));
  for (let attempt = 0; attempt < 200 && categories.length; attempt++) {
    const category = categories[Math.floor(rng() * categories.length)];
    let first;
    if (starts.length) {
      const members = starts.reduce((list, adjective) => within(list, adjective), category.members);
      if (members.length < 4) { continue; }
      first = { adjectives: [category, ...starts], members };
    } else {
      const options = firstOptions(category, rng() < 0.5 ? 'era' : 'nation');
      if (!options.length) { continue; }
      first = pick(options);
    }
    const stages = [first];
    for (const [fewest, most, share] of STAGE_SIZES.slice(1)) {
      const before = stages[stages.length - 1];
      const used = new Set(stages.flatMap(stage => stage.adjectives).map(a => a.type));
      const options = adjectives
        .filter(a => !used.has(a.type))
        .map(a => ({ adjectives: [a], members: within(before.members, a) }))
        .filter(option => option.members.length >= fewest && option.members.length <= Math.min(most, Math.floor(before.members.length * share)) && asked(2, option.members));
      if (!options.length) { break; }
      stages.push(pick(options));
    }
    if (stages.length === STAGE_SIZES.length) {
      return { stages: stages.map(stage => stage.adjectives), sizes: stages.map(stage => stage.members.length) };
    }
  }
  return null;
}

// a round as text, for a link the whole team can play: "c:Science,e:16/n:de/f:botanist"
const TYPE_LETTERS = { category: 'c', era: 'e', nation: 'n', field: 'f', movement: 'm' };
const LETTER_TYPES = Object.fromEntries(Object.entries(TYPE_LETTERS).map(([type, letter]) => [letter, type]));

export function roundCode (round) {
  return round.stages.map(stage => stage.map(a => `${TYPE_LETTERS[a.type]}:${a.value}`).join(',')).join('/');
}

/**
 * The round a code names, using the adjectives makeAdjectives counted, or
 * null when the code names an adjective this list doesn't have.
 */
export function roundFromCode (code, adjectives) {
  const stages = [];
  for (const part of String(code).split('/')) {
    const stage = [];
    for (const item of part.split(',')) {
      const [letter, ...rest] = item.split(':');
      const type = LETTER_TYPES[letter];
      const text = rest.join(':');
      const adjective = adjectives.find(a => a.type === type && String(a.value) === text);
      if (!adjective) { return null; }
      stage.push(adjective);
    }
    stages.push(stage);
  }
  if (!stages.length) { return null; }
  let members = null;
  const sizes = [];
  for (const stage of stages) {
    for (const adjective of stage) { members = members ? within(members, adjective) : adjective.members; }
    sizes.push(members.length);
  }
  return { stages, sizes };
}

// playing

/**
 * A game in progress. `mine` holds the names still in play; `named` keeps
 * everyone ever named, for the end.
 */
export function newGame (round, people) {
  return {
    round,
    people,
    stage: 0,
    phase: 'add',
    score: 0,
    mine: [],
    named: new Map(),
    dropped: [],
    wrong: [],
    unsure: [],
    unknown: [],
    sorted: null
  };
}

/** Every adjective up to and including a stage. */
export function adjectivesAt (game, stage = game.stage) {
  return game.round.stages.slice(0, stage + 1).flat();
}

/** Indexes of everyone who fits a stage, most-asked first. */
export function fittingAt (game, stage = game.stage) {
  const adjectives = adjectivesAt(game, stage);
  const found = [];
  game.people.forEach((person, i) => { if (fitsAll(person, adjectives)) { found.push(i); } });
  return found.sort((a, b) => game.people[b].questions - game.people[a].questions || game.people[a].name.localeCompare(game.people[b].name));
}

/**
 * A typed name. Someone who fits scores their rarity. Someone who doesn't
 * costs a point and says why, unless they fit loosely (no points, no cost),
 * or the name was only a near miss of theirs. A name nobody has is set aside.
 * @returns {{ kind: 'right'|'wrong'|'loose'|'unknown'|'repeat'|'empty', person?: number, points?: number, why?: string, text: string }}
 */
export function submit (game, index, text) {
  const shown = String(text ?? '').trim();
  if (game.phase !== 'add' || plain(shown).length < 2) { return { kind: 'empty', text: shown }; }
  const { exact, matches } = lookUp(index, shown);
  if (!matches.length) {
    game.unknown.push({ text: shown, stage: game.stage });
    return { kind: 'unknown', text: shown };
  }
  const taken = new Set([
    ...game.mine.map(entry => entry.person),
    ...game.dropped.map(entry => entry.person),
    ...game.wrong.map(entry => entry.person),
    ...game.unsure.map(entry => entry.person)
  ]);
  const fresh = matches.filter(i => !taken.has(i));
  if (!fresh.length) { return { kind: 'repeat', person: matches[0], text: shown }; }
  const adjectives = adjectivesAt(game);
  const byQuestions = list => [...list].sort((a, b) => game.people[b].questions - game.people[a].questions)[0];
  const right = fresh.filter(i => fitsAll(game.people[i], adjectives));
  if (right.length) {
    const person = byQuestions(right);
    const points = rarity(game.people[person].questions, game.people[person].deep);
    game.score += points;
    game.mine.push({ person, stage: game.stage, points });
    game.named.set(person, { stage: game.stage, points });
    return { kind: 'right', person, points, text: shown };
  }
  const loose = fresh.filter(i => fitsAll(game.people[i], adjectives, true));
  if (loose.length) {
    const person = byQuestions(loose);
    const why = whyLoose(game.people[person], adjectives);
    game.unsure.push({ person, stage: game.stage, why });
    return { kind: 'loose', person, why, text: shown };
  }
  if (!exact) {
    game.unknown.push({ text: shown, stage: game.stage });
    return { kind: 'unknown', text: shown };
  }
  const person = byQuestions(fresh);
  const why = `${game.people[person].name}: ${whoWas(game.people[person])}`;
  game.score -= 1;
  game.wrong.push({ person, stage: game.stage, why });
  return { kind: 'wrong', person, points: -1, why, text: shown };
}

/** The next stage: sort the names first if there are any. */
export function nextAdjective (game) {
  if (game.phase === 'over' || game.stage >= game.round.stages.length - 1) { return; }
  game.stage++;
  game.phase = game.mine.length ? 'sort' : 'add';
  game.sorted = null;
}

/**
 * The player's ticks on their names after a new adjective: +1 for each
 * ticked name that still fits, -1 for each ticked one that doesn't. A name
 * left unticked leaves play, and one that still fit is dropped for good.
 * @param {Set<number>} ticked - person indexes
 */
export function sortNames (game, ticked) {
  if (game.phase !== 'sort') { return []; }
  const adjectives = adjectivesAt(game);
  const results = [];
  const kept = [];
  for (const entry of game.mine) {
    const person = game.people[entry.person];
    const fit = fitsAll(person, adjectives);
    const tick = ticked.has(entry.person);
    if (tick && fit) {
      game.score += 1;
      entry.points += 1;
      kept.push(entry);
      results.push({ person: entry.person, outcome: 'kept', points: 1 });
    } else if (tick) {
      const why = `${person.name}: ${whoWas(person)}`;
      game.score -= 1;
      game.wrong.push({ person: entry.person, stage: game.stage, why, sorted: true });
      results.push({ person: entry.person, outcome: 'wrong', points: -1, why });
    } else if (fit) {
      game.dropped.push({ person: entry.person, stage: game.stage });
      results.push({ person: entry.person, outcome: 'dropped', points: 0 });
    } else {
      results.push({ person: entry.person, outcome: 'out', points: 0, why: `${person.name}: ${whoWas(person)}` });
    }
  }
  game.mine = kept;
  game.phase = 'add';
  game.sorted = results;
  return results;
}

/** The end: the score stands and everyone who fit is shown. */
export function finish (game) {
  game.phase = 'over';
}
