// The works game's rules, with no page attached: points, reading a typed
// title, picking who's next, and playing one person. The page (app.js) and the
// tests (test/kshsaa-works.test.js) share it.
//
// A round is one person: name their works until time runs out. The rarer a
// work is in high school questions, the more it scores.

import { isNumbered, keyOf, keyWords, mainPart, mainsOf, plain } from './titles.js';

export const SUBJECTS = ['Literature', 'Art', 'Music', 'Architecture', 'Film & Dance', 'Philosophy', 'Social Science', 'History & Religion', 'Science'];

/** High school questions it takes to count as one of the most-asked people, and how many works that have come up. */
export const WELL_KNOWN = 25;
export const ENOUGH = 4;

/**
 * Points for a work, by how many high school questions it's in. One that only
 * college and open questions have used is the deepest cut. One no question has
 * used still counts, but only 1, since knowing it won't win a tossup.
 * @param {Work} work
 * @returns {number}
 */
export function pointsFor ({ questions, deep }) {
  if (questions >= 60) { return 1; }
  if (questions >= 20) { return 2; }
  if (questions >= 6) { return 3; }
  if (questions >= 1) { return 4; }
  return deep ? 5 : 1;
}

/** Whether any question has used a work. */
export const cameUp = work => work.questions > 0 || work.deep > 0;

/**
 * @typedef {object} Work
 * @property {string} title
 * @property {string} called - what questions mostly call it, when that's another name: "Sunstone" for Piedra de Sol, "Eroica" for a symphony; or ''
 * @property {number} questions - high school questions that use it
 * @property {number} deep - college and open questions that use it
 * @property {string} wiki - its English Wikipedia article, or ''
 * @property {string[]} forms - other titles that count
 * @property {string[]} strict - the ones that are plain words: in a question they need italics or quotation marks
 * @property {string[]} described - the ones questions write in lower case ("paintings of sunflowers"): they count beside its maker's name
 */

/**
 * @typedef {object} Person
 * @property {string} name
 * @property {string} who - "Norwegian playwright (1828–1906)"
 * @property {string} subject - one of SUBJECTS
 * @property {number} questions - high school questions that use any of their works
 * @property {string} wiki - English Wikipedia article
 * @property {string[]} names - other names questions call them, the family name first
 * @property {string[]} common - the ones too common to be sure it's them: Strauss, French
 * @property {Work[]} works - the most-asked first
 */

const bars = text => String(text ?? '').split('|').map(part => part.trim()).filter(Boolean);

// a work's other titles, as works.js and fixes.js write them: "=" before the
// one questions mostly call it, then "~" before a plain word or "#" before
// one that questions write in lower case. "~" also goes before a common name.
const isCalled = form => form.startsWith('=');
const isStrict = form => /^=?~/.test(form);
const isDescribed = form => /^=?#/.test(form);
const unmarked = form => form.replace(/^=?[~#]?/, '');
const titlesFrom = marked => ({
  called: unmarked(marked.findLast(isCalled) ?? ''),
  forms: marked.map(unmarked),
  strict: marked.filter(isStrict).map(unmarked),
  described: marked.filter(isDescribed).map(unmarked)
});

// "gold foil experiment" is stored as questions write it, and shown with a capital
const capital = title => (/^\p{Ll}{2,}(?![\p{L}])/u.test(title) ? title[0].toUpperCase() + title.slice(1) : title);

/**
 * How the page writes a work's title: by the name questions mostly use, with
 * its own title after it. A numbered piece keeps its number: "Symphony No. 3
 * (Eroica)".
 * @param {Work} work
 * @returns {{ title: string, other: string }}
 */
export function shownTitle ({ title, called }) {
  if (!called) { return { title: capital(title), other: '' }; }
  if (isNumbered(keyWords(title))) { return { title: `${capital(title)} (${capital(called)})`, other: '' }; }
  return { title: capital(called), other: capital(title) };
}

/** The most-asked work first. */
export const mostAsked = (a, b) => b.questions - a.questions || b.deep - a.deep || a.title.localeCompare(b.title);

/**
 * The works.js rows as people, with fixes.js laid over them. A row is
 * [name, who, subject, questions, wiki, names, works], and works has a line
 * apiece: title^questions^deep^wiki^other titles, where wiki is "=" when the
 * article has the work's own title.
 * @param {Array[]} rows
 * @param {object} [fixes] - by person, from fixes.js
 * @returns {Person[]}
 */
export function decode (rows, fixes = {}) {
  const people = [];
  for (const [name, who, subject, questions, wiki, names, lines] of rows) {
    const fix = fixes[name] ?? {};
    if (fix.leaveOut) { continue; }
    const drop = new Set((fix.drop ?? []).map(plain));
    const works = [];
    for (const line of lines.split('\n')) {
      const [title, asked, deep, article, others] = line.split('^');
      if (!title || drop.has(plain(title))) { continue; }
      const renamed = fix.rename?.[title];
      works.push({
        title: renamed ?? title,
        questions: Number(asked) || 0,
        deep: Number(deep) || 0,
        wiki: article === '=' ? title : article ?? '',
        ...titlesFrom([...bars(others), ...bars(fix.forms?.[title]), ...(renamed ? [title] : [])])
      });
    }
    const have = new Set(works.map(work => plain(work.title)));
    for (const title of fix.add ?? []) {
      if (!have.has(plain(title))) { works.push({ title, questions: 0, deep: 0, wiki: '', ...titlesFrom(bars(fix.forms?.[title])) }); }
    }
    works.sort(mostAsked);
    const called = bars(names);
    people.push({
      name,
      who: fix.who ?? who,
      subject,
      questions,
      wiki: wiki || name,
      names: called.map(unmarked),
      common: called.filter(isStrict).map(unmarked),
      works
    });
  }
  return people;
}

// reading a typed title

// How many slips apart: a letter added, dropped, or changed, or two swapped
// ("Macbeht"). Gives up past `max`.
function distance (a, b, max) {
  if (Math.abs(a.length - b.length) > max) { return max + 1; }
  let before = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) { current[j] = Math.min(current[j], before[j - 2] + 1); }
      best = Math.min(best, current[j]);
    }
    if (best > max) { return max + 1; }
    before = previous;
    previous = current;
  }
  return previous[b.length];
}

/** Typos forgiven: none up to 4 letters, one up to 8, two after that. */
const forgiven = length => (length <= 4 ? 0 : length <= 8 ? 1 : 2);

const digits = text => text.replace(/\D+/g, ' ').trim();
const numbers = title => keyOf(title).match(/\d+/g) ?? []; // spelled out or not

/** Two keys that differ only by a typo or two, never by a number. */
function nearly (a, b) {
  const most = Math.min(forgiven(a.length), forgiven(b.length));
  if (!most || digits(a) !== digits(b)) { return most + 1; }
  return distance(a, b, most);
}

/**
 * Everything about the whole list that reading a title needs: whose each
 * title is, and how many people have a title with each word in it.
 * @param {Person[]} people
 */
export function makeLibrary (people) {
  const owners = new Map(); // key -> who has an asked work called that, and how many questions use it
  const uses = new Map(); // word -> how many people have it in a title
  people.forEach((person, i) => {
    const words = new Set();
    for (const work of person.works) {
      if (!cameUp(work)) { continue; }
      for (const form of [work.title, ...work.forms]) {
        const telling = keyWords(form);
        const key = telling.join(' ');
        if (!owners.has(key)) { owners.set(key, new Map()); }
        owners.get(key).set(i, Math.max(owners.get(key).get(i) ?? 0, work.questions + work.deep));
        for (const word of telling) { words.add(word); }
      }
    }
    for (const word of words) { uses.set(word, (uses.get(word) ?? 0) + 1); }
  });
  return { people, owners, uses };
}

// a word in this many people's titles ("night", "portrait") can't stand for one title
const COMMON = 12;
// nor can words that only say what kind of thing it is: "selected poems", "still life", "part one"
const KINDS = new Set(('film movie novel novella play drama poem poems poetry story stories tale tales essay essays letter letters ' +
  'writings work works book volume part act chapter speech lecture lectures opera song songs album painting paintings portrait portraits ' +
  'self still life landscape sculpture statue untitled studies series short selected collected complete new').split(' '));
const isKind = typed => typed.every(word => KINDS.has(word) || /^\d$/.test(word));

/** One person's titles, ready to look a typed one up in. */
export function makeShelf (person) {
  const whole = new Map(); // plain title -> works
  const keys = new Map(); // key -> works
  const add = (map, key, i) => {
    if (!key) { return; }
    if (!map.has(key)) { map.set(key, []); }
    if (!map.get(key).includes(i)) { map.get(key).push(i); }
  };
  const forms = [];
  const main = mainsOf(person.works);
  const names = [person.name, ...person.names].map(plain);
  person.works.forEach((work, i) => {
    // the last is "Symphony No. 9 (Choral)", as the page writes it
    for (const form of new Set([work.title, ...work.forms, shownTitle(work).title])) {
      for (const text of [form, main(work, form)].filter(Boolean)) {
        if (text !== work.title && names.slice(0, 2).includes(plain(text))) { continue; }
        add(whole, plain(text), i);
        const words = keyWords(text);
        add(keys, words.join(' '), i);
        forms.push({ words, i });
      }
    }
  });
  return { person, whole, keys, forms, own: new Set(names.flatMap(name => name.split(' '))) };
}

// the typed words in order inside a title's, or in any order for a numbered piece
function inside (typed, words) {
  if (isNumbered(words)) { return typed.every(word => words.includes(word)); }
  let at = 0;
  let first = -1;
  for (const word of typed) {
    const found = words.indexOf(word, at);
    if (found < 0) { return false; }
    if (first < 0) { first = found; }
    at = found + 1;
  }
  const together = at - first === typed.length;
  return together || typed.length * 2 >= words.length;
}

/**
 * "Ibsen's Ghosts", "Ghosts by Ibsen", and "Ibsen Ghosts" are all "Ghosts" when
 * it's Ibsen's turn, and "Mahler's Fifth" and "Mahler 5" are a symphony.
 */
function withoutOwner (text, person) {
  const typed = plain(text);
  for (const name of [person.name, ...person.names].map(plain)) {
    let rest = '';
    if (typed.startsWith(`${name}s `)) { rest = typed.slice(name.length + 2); } else if (typed.endsWith(` by ${name}`)) { rest = typed.slice(0, -name.length - 4); } else if (typed.startsWith(`${name} `)) { rest = typed.slice(name.length + 1); }
    if (rest) { return /^\d+$/.test(keyOf(rest)) ? `symphony ${keyOf(rest)}` : rest; }
  }
  return null;
}

const PLAYERS = new Set('piano violin viola cello string horn clarinet flute oboe trumpet organ'.split(' '));

/** "Emperor Piano Concerto" is the one nicknamed "Emperor", as long as it's a piano concerto. */
function nicknamed ({ person, whole, keys }, text) {
  const words = plain(text).split(' ');
  const kind = [];
  while (words.length > 1 && (isNumbered(['1', words.at(-1)]) || (kind.length && PLAYERS.has(words.at(-1))))) { kind.push(words.pop()); }
  if (!kind.length) { return []; }
  const name = words.join(' ');
  const isThat = ({ title, forms }) => [title, ...forms].some(form => kind.every(word => keyWords(form).includes(word)));
  return (whole.get(name) ?? keys.get(keyOf(name)) ?? []).filter(i => isThat(person.works[i]));
}

/**
 * Which of a person's works a typed title could be.
 * @returns {{ works: number[], partial: boolean, vague: boolean }} partial: only
 * part of a title was typed; vague: too little of one to say which, like
 * "concerto" or the person's own name
 */
export function lookUp (shelf, library, text) {
  const found = works => ({ works, partial: false, vague: false });
  if (shelf.whole.has(plain(text))) { return found(shelf.whole.get(plain(text))); }
  // their own name is part of plenty of titles, and says nothing about which
  if (plain(text).split(' ').every(word => shelf.own.has(word))) { return { works: [], partial: true, vague: true }; }
  // all of what was typed before its main part: "Henry IV: Part II" isn't just "Henry IV"
  const all = [text, withoutOwner(text, shelf.person)].filter(Boolean);
  const ways = [t => shelf.whole.get(plain(t)), t => shelf.keys.get(keyOf(t)), t => nicknamed(shelf, t)];
  for (const list of [all, [mainPart(text)]]) {
    for (const way of ways) {
      for (const t of list) {
        const works = way(t);
        if (works?.length) { return found(works); }
      }
    }
  }
  const tries = [...new Set([...all, mainPart(text)])];
  for (const t of tries) {
    // a word that's in a title is that word, not a slip for another title:
    // "Vanya" is Chekhov's uncle, never his "Vanka"
    const typed = keyWords(t);
    const real = typed.length === 1 && shelf.forms.some(({ words }) => words.includes(typed[0]));
    // and someone else's title is a slip only by a letter, and not the first:
    // "Candide" may be Shaw's "Candida", but "The Raven" isn't "The Waves"
    const others = library.owners.has(keyOf(t));
    // the closest title within the typos forgiven
    let best = 3;
    let works = [];
    for (const [map, key] of [[shelf.whole, plain(t)], [shelf.keys, keyOf(t)]]) {
      for (const [form, list] of map) {
        const d = nearly(key, form);
        if (d > 2 || d > best || d > forgiven(Math.min(key.length, form.length))) { continue; }
        if (real && key.replace(/s$/, '') !== form.replace(/s$/, '')) { continue; }
        // "sixth" is no slip for "fifth", though "secondd" is one for "second"
        if (map === shelf.whole && numbers(t).some(n => !numbers(form).includes(n))) { continue; }
        if (others && (d > 1 || keyOf(form)[0] !== keyOf(t)[0])) { continue; }
        if (d < best) {
          best = d;
          works = [];
        }
        works = [...new Set([...works, ...list])];
      }
    }
    if (works.length) { return found(works); }
  }
  for (const t of tries) {
    const typed = keyWords(t);
    if (!typed.length) { continue; }
    const vague = isKind(typed) || (typed.length === 1 && (typed[0].length < 4 || (library.uses.get(typed[0]) ?? 0) > COMMON));
    let hits = shelf.forms.filter(form => inside(typed, form.words)).map(form => form.i);
    // "raven" is a word, and no slip for "raves"
    if (!hits.length && typed.length === 1 && !vague && !library.uses.has(typed[0])) {
      hits = shelf.forms.filter(form => form.words.some(word => forgiven(word.length) && nearly(typed[0], word) <= forgiven(Math.min(word.length, typed[0].length)))).map(form => form.i);
    }
    if (hits.length) { return { works: [...new Set(hits)], partial: true, vague }; }
  }
  return found([]);
}

/**
 * Whose a typed title is, when it isn't this person's: their indexes, the
 * most-asked first, without anyone barely asked beside them (Hamlet is
 * Shakespeare's, though Liszt has one). None when too many share it to say, as
 * with "Requiem".
 */
export function ownersOf (library, text) {
  const owners = library.owners.get(keyOf(text)) ?? library.owners.get(keyOf(mainPart(text)));
  if (!owners) { return []; }
  const most = Math.max(...owners.values());
  const likely = [...owners].filter(([, asked]) => asked * 10 >= most).sort((a, b) => b[1] - a[1]);
  return likely.length > 3 ? [] : likely.map(([i]) => i);
}

// who's next

/** People to draw from: by subject, and only the most-asked ones if wanted. */
export function choices (people, { subject = '', wellKnown = false } = {}) {
  const known = ({ questions, works }) => questions >= WELL_KNOWN && works.filter(cameUp).length >= ENOUGH;
  const list = [];
  people.forEach((person, i) => {
    if ((!subject || person.subject === subject) && (!wellKnown || known(person))) { list.push(i); }
  });
  return list;
}

/**
 * Someone at random, likelier the more they're asked, and nobody seen lately
 * while there's anyone else.
 * @param {Person[]} people
 * @param {number[]} from - indexes, from choices()
 * @param {() => number} [rng]
 * @param {string[]} [seen] - names, the latest last
 * @returns {number|null}
 */
export function draw (people, from, rng = Math.random, seen = []) {
  if (!from.length) { return null; }
  const lately = new Set(seen.slice(-Math.floor(from.length * 0.6)));
  const fresh = from.filter(i => !lately.has(people[i].name));
  const pool = fresh.length ? fresh : from;
  const weights = pool.map(i => Math.sqrt(1 + people[i].questions));
  let r = rng() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let k = 0; k < pool.length; k++) {
    r -= weights[k];
    if (r <= 0) { return pool[k]; }
  }
  return pool[pool.length - 1];
}

// playing

/** A round in progress: one person's works, and what's been said so far. */
export function newGame (person) {
  return { person, shelf: makeShelf(person), score: 0, over: false, found: new Map(), wrong: [], unknown: [] };
}

/**
 * A typed title.
 * - right: one of theirs, for its points
 * - repeat: one of theirs already named
 * - which: part of a title that more than one of theirs has, or too little of one
 * - wrong: someone else's, which costs a point and says whose
 * - unknown: a title the game doesn't have; no points, no cost
 * @returns {{ kind: 'right'|'repeat'|'which'|'wrong'|'unknown'|'empty', text: string, work?: number, points?: number, owners?: Person[] }}
 */
export function submit (game, library, text) {
  const shown = String(text ?? '').trim();
  if (game.over || !plain(shown)) { return { kind: 'empty', text: shown }; }
  const { works: hits, partial, vague } = lookUp(game.shelf, library, shown);
  if (vague) { return { kind: 'which', text: shown }; }
  // part of a title means one that has come up, if any with those words has, or
  // if it's someone else's whole title: "Guernica" isn't Wordsworth's "Oak of Guernica"
  const known = hits.filter(i => cameUp(game.person.works[i]));
  const works = partial && (known.length || library.owners.has(keyOf(shown))) ? known : hits;
  const fresh = works.filter(i => !game.found.has(i));
  if (partial && fresh.length > 1) { return { kind: 'which', text: shown }; }
  if (fresh.length) {
    const work = Math.min(...fresh); // works are sorted, the most-asked first
    const points = pointsFor(game.person.works[work]);
    game.found.set(work, points);
    game.score += points;
    return { kind: 'right', work, points, text: shown };
  }
  if (works.length) { return { kind: 'repeat', work: works[0], text: shown }; }
  const owners = ownersOf(library, shown).map(i => library.people[i]);
  const again = list => list.some(entry => plain(entry.text) === plain(shown));
  if (owners.length) {
    if (!again(game.wrong)) {
      game.wrong.push({ text: shown, owners });
      game.score -= 1;
    }
    return { kind: 'wrong', owners, points: -1, text: shown };
  }
  if (!again(game.unknown)) { game.unknown.push({ text: shown }); }
  return { kind: 'unknown', text: shown };
}

/** The end: the score stands and every work is shown. */
export function finish (game) {
  game.over = true;
}
