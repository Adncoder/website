// Counts how many questions use each work in the works game and writes the
// counts into client/kshsaa-works/works.js. It only reads from qbreader.org
// and never touches this site's database. From the repo root:
//
//   node tools/build-works-game.js             count, reusing the downloaded questions
//   node tools/build-works-game.js --refresh   download the questions again first
//
// The first run downloads qbreader.org's literature, arts, social science,
// philosophy, religion, history, mythology, and science questions, about
// 300,000 of them, into .works-game-cache/ (gitignored). That takes about ten
// minutes; counting takes about one.
//
// The lists of works themselves aren't built here. They were gathered once
// from Wikidata, Wikipedia, and the questions, then read through by hand, so
// works.js is where they live. To add or correct a work or a person, edit
// client/kshsaa-works/fixes.js and run this: it counts the new titles and
// writes everything in fixes.js into works.js, after which the fix can go.

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';

import { decode, mostAsked } from '../client/kshsaa-works/game.js';
import { mainPart, mainsOf, plain } from '../client/kshsaa-works/titles.js';

const CACHE = new URL('../.works-game-cache/questions/', import.meta.url);
const OUT = new URL('../client/kshsaa-works/works.js', import.meta.url);
const QBREADER = 'https://www.qbreader.org/api/query';
const AGENT = 'WorksGameBuilder/1.0';
const CATEGORIES = ['Literature', 'Fine Arts', 'Social Science', 'Philosophy', 'Religion', 'Science', 'History', 'Mythology', 'Other Academic'];
const PAGE = 1000;
const WORKERS = 3;
const PAUSE = 200; // ms between one worker's requests: well under qbreader's 20 a second

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// questions

async function page ({ category, type, difficulty }, number) {
  const params = new URLSearchParams({
    queryString: '',
    categories: category,
    difficulties: String(difficulty),
    questionType: type,
    maxReturnLength: String(PAGE),
    tossupPagination: String(number),
    bonusPagination: String(number)
  });
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${QBREADER}?${params}`, { headers: { 'User-Agent': AGENT } });
      if (!response.ok) { throw new Error(String(response.status)); }
      const data = await response.json();
      return type === 'tossup' ? data.tossups : data.bonuses;
    } catch (error) {
      if (attempt >= 5) { throw new Error(`qbreader.org: ${error.message}`); }
      await sleep(4000 * attempt);
    }
  }
}

/** Downloads whatever of the questions isn't in the cache yet, a file per category, type, and difficulty. */
async function download () {
  await mkdir(CACHE, { recursive: true });
  const have = new Set(await readdir(CACHE));
  const jobs = [];
  for (const category of CATEGORIES) {
    for (const type of ['tossup', 'bonus']) {
      for (let difficulty = 2; difficulty <= 10; difficulty++) {
        const file = `${category.replace(/ /g, '-')}-${type}-${difficulty}.json.gz`;
        if (!have.has(file)) { jobs.push({ category, type, difficulty, file }); }
      }
    }
  }
  if (jobs.length) { console.log(`Downloading ${jobs.length} groups of questions from qbreader.org`); }
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (jobs.length) {
      const job = jobs.shift();
      const questions = [];
      let count = Infinity;
      for (let number = 1; (number - 1) * PAGE < count; number++) {
        const result = await page(job, number);
        count = result.count;
        for (const q of result.questionArray) {
          questions.push({ d: q.difficulty, c: q.category, ...(job.type === 'tossup' ? { q: q.question, a: q.answer } : { q: q.leadin, p: q.parts, a: q.answers }) });
        }
        if (!result.questionArray.length) { break; }
        await sleep(PAUSE);
      }
      await writeFile(new URL(job.file, CACHE), await promisify(gzip)(JSON.stringify(questions)));
      console.log(`  ${job.category}, difficulty ${job.difficulty}, ${job.type}: ${questions.length}`);
    }
  }));
}

/** The cached questions, a file at a time: { d: difficulty, q, a, p? }. */
export async function * cachedQuestions () {
  for (const file of await readdir(CACHE)) {
    if (!/-(?:[2-9]|10)\.json\.gz$/.test(file)) { continue; }
    yield JSON.parse(await promisify(gunzip)(await readFile(new URL(file, CACHE))));
  }
}

// reading a question

const SMALL = new Set('a an the of in on at to for from by with and or as la le les l de du des d et un une el los las y il lo gli i e der die das von van ein eine und'.split(' '));
const OF = new Set('of in at on for to from de du della di'.split(' '));
const ENTITIES = { amp: '&', quot: '"', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', nbsp: ' ', ndash: '–', mdash: '—' };
const TOKEN = /<(\/?)(\w+)[^<>]*>|[“”"]|\d{1,3}(?:,\d{3})+|[\p{L}\p{N}\p{M}]+(?:[’'‘][\p{L}\p{M}]+)*[’'‘]?|[^\s\p{L}\p{N}]/gu;

// "Avignon", "d'Avignon", or "1812"
const isCapital = token => /^(?:\p{L}{1,4}[’'‘])?[\p{Lu}\p{N}]/u.test(token);

/**
 * A question as a list of words, with what the count needs to know about
 * each: whether it's capitalized, whether it starts a sentence, which run of
 * italics, quotation marks, or answer line it's in (0 for none), whether
 * punctuation follows it, and which part of a bonus it's in.
 * @param {{ q: string, a: string|string[], p?: string[] }} question
 */
export function readQuestion ({ q, a, p }) {
  const out = { words: [], bases: [], caps: [], firsts: [], runs: [], breaks: [], answer: [], parts: [] };
  let runs = 0;
  let here = 0; // the part of a bonus being read
  const read = (html, inAnswer) => {
    const text = String(html ?? '')
      .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? ' ')
      .replace(/\(\*\)|\[\*\]/g, ' ')
      .replace(/[([]["“][^)\]]{1,80}[)\]]/g, ' '); // ("pronunciation guides")
    let italic = 0; // the italic run in progress
    let quote = 0;
    let ended = null; // an italic run just closed, which may carry on
    let segment = inAnswer ? ++runs : 0; // one answer in an answer line
    let skipping = false; // "prompt on ..." isn't an answer
    let first = true; // the next word starts a sentence
    const stop = () => { if (out.breaks.length) { out.breaks[out.breaks.length - 1] = true; } };
    stop();
    for (const match of text.matchAll(TOKEN)) {
      const [token, closing, tag] = match;
      if (tag) {
        if (/^(i|em)$/i.test(tag)) {
          if (closing) {
            ended = italic;
            italic = 0;
          } else {
            italic = ended || ++runs;
          }
        }
        continue;
      }
      if (/^[“”"]$/.test(token)) {
        quote = token === '“' || (token === '"' && !quote) ? ++runs : 0;
        stop();
        continue;
      }
      if (!/[\p{L}\p{N}]/u.test(token)) {
        if (inAnswer && /[[\](;,/]/.test(token)) { segment = ++runs; }
        if (token === '&') {
          push('and', 'and', false);
        } else if (!/[-‐’'‘]/.test(token)) {
          // "J. Alfred Prufrock": an initial's period ends nothing
          const before = out.words[out.words.length - 1] ?? '';
          if (!(token === '.' && (before.length === 1 || /^(no|st|mr|mrs|dr|op|vs)$/.test(before)))) {
            stop();
            first ||= /[.?!:;]/.test(token);
          }
        }
        continue;
      }
      const word = plain(token);
      if (!word) { continue; }
      if (inAnswer) {
        if (/^(accept|also|or|either|equivalents)$/.test(word)) {
          segment = ++runs;
          skipping = skipping && word !== 'accept';
        } else if (/^(prompt|reject|antiprompt|not)$/.test(word)) {
          skipping = true;
        }
      }
      const base = /[’'‘]s?$/i.test(token) ? plain(token.replace(/[’'‘]s?$/i, '')) : word;
      push(word, base, isCapital(token));
    }
    function push (word, base, cap) {
      ended = null;
      out.words.push(word);
      out.bases.push(base);
      out.caps.push(cap);
      out.firsts.push(first);
      first = false;
      out.runs.push(inAnswer ? (skipping ? 0 : segment) : italic || quote);
      out.breaks.push(false);
      out.answer.push(inAnswer && !skipping);
      out.parts.push(here);
    }
    stop();
  };
  if (p) {
    read(q, false);
    p.forEach((part, i) => {
      here = i + 1;
      read(part, false);
      read(a?.[i], true);
    });
  } else {
    read(q, false);
    read(a, true);
  }
  return out;
}

// counting

// family names that are also first names or plain words
const COMMON = new Set(('henry james thomas william john george charles robert edward arthur david paul peter mark luke ray bond lee lewis scott martin harris clark walker allen adams ' +
  'smith brown young bell mill gray grey white black green wood hall hill moore more day bird fox wolf lamb bacon hood cook baker mason long short rich hope price king bishop pope marshall page rose west law love strong little stone bush ford church cross power gold may jackson ' +
  'johnson williams jones davis miller wilson taylor anderson morris cooper howard ward kelly ross perry powell butler foster hamilton graham wallace jordan fisher ellis gibson murray freeman wells stevens porter hunter gordon shaw holmes rice palmer knight hart lane arnold carpenter lawrence franklin ' +
  'sun song li wang zhang liu chen yang huang miles good best gay hawk swan bloom moon star north south east major minor royal field fields grant hunt wright french frank prince stuart kent monk cage glass holiday parker fuller mead rand crane stein singer roth burns lowell hughes pound ives cole ' +
  'marie christine oliver nelson chapin simon alexander francis joseph anselm jerome bede galen livy origen hooke watt').split(' '));

// How closely a title that's only in capitals has to go with its maker to count
// away from their name: the most of its uses with them that chance would
// explain, and the least of all its uses that have to be with them.
const CHANCE = 0.05;
const SHARE = 0.1;

// How often a title may be someone else's, next to one maker's, in a category's
// questions, for one there that names nobody to count for that maker.
const OTHERS = 0.1;

// How often a one-word title may turn up as a plain word, next to how often it's
// used beside its maker, for a question that names nobody to count: "Middlemarch"
// hardly does, "night" and "Medea" always do. An answer has to be surer still:
// it's often a character.
const PLAIN = 5;
const PLAIN_ANSWER = 1.5;

const ORDINALS = 'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth'.split(' ');
const NUMBERS = 'one two three four five six seven eight nine ten'.split(' ');
const NUMERALS = 'i ii iii iv v vi vii viii ix x'.split(' ');

// "5th", "41st"
const nth = n => n + (/1[123]$/.test(n) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

/**
 * The ways a question writes a title: without its article, its subtitle, "No.",
 * or a possessive's s ("Gauss law"), "Symphony No. 5" as "Fifth Symphony" or
 * "5th Symphony", and "Part 2" as "Part II" or "Part Two".
 */
export function writings (title, main = mainPart(title)) {
  const out = new Set();
  for (const text of new Set([title, main ?? title].flatMap(part => [part, part.replace(/[’']s\b/g, '')]))) {
    const whole = plain(text).replace(/^(the|a|an) (?=.)/, '');
    if (whole) { out.add(whole); }
    const piece = plain(text).match(/^(.*\D) no (\d+)$/);
    if (piece) {
      out.add(`${piece[1]} number ${piece[2]}`);
      out.add(`${piece[1]} ${piece[2]}`);
      out.add(`${nth(piece[2])} ${piece[1]}`);
      if (ORDINALS[piece[2]]) { out.add(`${ORDINALS[piece[2]]} ${piece[1]}`); }
    }
    if (/^op \d/.test(whole)) { out.add(whole.replace('op', 'opus')); }
    const part = whole.match(/^(.*\b(?:part|book|volume|canto)) (\w+)$/);
    const n = part ? Math.max(NUMBERS.indexOf(part[2]), NUMERALS.indexOf(part[2]), /^([1-9]|10)$/.test(part[2]) ? part[2] - 1 : -1) : -1;
    if (n >= 0) { for (const number of [n + 1, NUMERALS[n], NUMBERS[n]]) { out.add(`${part[1]} ${number}`); } }
  }
  return [...out];
}

// "quarks" for "quark", "theory" for "theories"
function otherNumber (words) {
  const last = words[words.length - 1];
  let other = `${last}s`;
  if (/ies$/.test(last)) {
    other = last.replace(/ies$/, 'y');
  } else if (/[^aeiou]y$/.test(last)) {
    other = last.replace(/y$/, 'ies');
  } else if (/s$/.test(last)) {
    other = /(ss|us|is)$/.test(last) ? `${last}es` : last.slice(0, -1);
  }
  return [...words.slice(0, -1), other];
}

/**
 * Whether a title is a thing's name and not a title: "photoelectric effect"
 * and "Law of effect" have words in lower case, so a question won't capitalize
 * them either.
 */
const isThing = title => title.split(/[\s–—-]+/).some(word => /^\p{Ll}/u.test(word) && !SMALL.has(plain(word)));

/** Whether a word comes from a family name: "Gaussian", "Newton's", "fermium", "Boolean". */
function comesFrom (word, name) {
  if (word === name || word === `${name}s`) { return true; }
  return [name, name.replace(/[aeiouy]{1,2}$/, ''), name.replace(/[aeou]s$/, '')].some(stem => stem.length >= 3 && word.startsWith(stem) &&
    /^(i?an|ean|a?ic|ism|ist|ization|i?on|i?um)s?$/.test(word.slice(stem.length)));
}

// a trie of word lists: { next: Map, ends: [...] }
const trie = () => ({ next: new Map(), ends: null });
function plant (root, words, value) {
  let node = root;
  for (const word of words) {
    if (!node.next.has(word)) { node.next.set(word, trie()); }
    node = node.next.get(word);
  }
  node.ends ??= [];
  node.ends.push(value);
}

// the longest list of words that starts at `at`, where any may be a possessive
function longest (root, { words, bases }, at) {
  let node = root;
  let found = null;
  for (let i = at; i < words.length; i++) {
    const owner = words[i] === bases[i] ? null : node.next.get(bases[i]);
    if (owner?.ends) { found = { end: i + 1, ends: owner.ends }; }
    node = node.next.get(words[i]) ?? owner;
    if (!node) { break; }
    if (node.ends) { found = { end: i + 1, ends: node.ends }; }
  }
  return found;
}

/**
 * How many questions use each work, and how many use any of a person's.
 *
 * A question uses a work when it has one of the work's titles as a title (in
 * italics or quotation marks, or as an answer) and names its maker. When two
 * makers it names share the title ("The Kiss"), it goes to the one named right
 * beside it, or else the one that part of the question answers with, or else
 * the nearest. A work two people share counts for each one the question names.
 *
 * A title that's only in capitals counts beside its maker's name. Elsewhere in
 * a question that names the maker, it counts when the two mostly go together:
 * "Iliad" and Homer do, "Cuba" and José Martí don't.
 *
 * A question that sets the title off but names no maker counts too, when most
 * questions in its category that word it that way do name the maker (literature
 * ones do for "Edward II", and history ones mean the king), when nobody else is
 * named beside a title like it there nearly as often (music has a few of its own
 * called "Romeo and Juliet"), and when one word isn't mostly a plain word or a
 * character.
 *
 * Laws, discoveries, and units don't need capitals, and they count for
 * everyone they're named for: the Fermi–Dirac statistics are in both lists.
 * Nor does a title marked as one questions describe ("paintings of sunflowers").
 * @param {Person[]} people - from decode()
 */
export function makeCounter (people) {
  const titles = trie();
  const names = trie();
  const articles = new Set(); // the one-word titles that need their "a"
  const nameWords = people.map(person => new Set([person.name, ...person.names].flatMap(name => plain(name).split(' '))));
  // the first planted wins a tie, so the more asked go first: "Schumann's
  // Piano Concerto" is Robert's, not Clara's
  const inOrder = (list, compare) => list.map((one, n) => [one, n]).sort(([a], [b]) => compare(a, b));
  const moreAsked = (a, b) => (b.questions || 0) - (a.questions || 0) || (b.deep || 0) - (a.deep || 0);
  for (const [person, i] of inOrder(people, moreAsked)) {
    const called = new Set([person.name.replace(/ \(.*\)$/, ''), ...person.names].map(plain));
    const common = new Set((person.common ?? []).map(plain));
    const lasts = new Set([...called].map(name => name.split(' ').pop()));
    for (const name of called) { plant(names, name.split(' '), { i, common: common.has(name) }); }
    const named = new Map(); // word -> whether it names the maker
    const isNamed = word => {
      if (!named.has(word)) { named.set(word, [...lasts].some(name => comesFrom(word, name))); }
      return named.get(word);
    };
    const main = mainsOf(person.works);
    for (const [work, k] of inOrder(person.works, moreAsked)) {
      const planted = new Set();
      const strict = new Set((work.strict ?? []).flatMap(form => writings(form)));
      const lower = new Set((work.described ?? []).flatMap(form => writings(form)));
      for (const text of [work.title, ...work.forms]) {
        const large = new Set([...text.matchAll(TOKEN)].filter(([token]) => isCapital(token)).map(([token]) => plain(token)));
        for (const form of writings(text, main(work, text))) {
          const words = form.split(' ');
          const described = lower.has(form);
          const thing = described || (/Science|Philosophy/.test(person.subject) && isThing(text));
          const article = /^an? /i.test(text);
          // "A Tempest" is Césaire's, and "The Tempest" never is
          const articled = article && words.length === 1 && [work.title, ...work.forms].every(other => /^an? /i.test(other) || !writings(other, main(work, other)).includes(form));
          if (articled) { articles.add(`${i}|${k}|${form}`); }
          const owner = {
            i,
            k,
            content: words.filter(word => !SMALL.has(word)).length,
            // La mer and Spem in alium keep their small letters
            large: words.filter(word => !SMALL.has(word) && large.has(word)).length,
            numbered: words.length > 1 && (/\d/.test(form) || ORDINALS.includes(words[0])),
            // "Gauss's law" names its own maker
            named: words.some(isNamed),
            wiki: work.wiki,
            // the unit: "newtons" counts, "Newton" doesn't
            unit: called.has(form),
            strict: strict.has(form),
            article,
            articled,
            thing: described || (thing && (words.length > 1 || /Science/.test(person.subject))),
            own: plain(work.title).endsWith(form)
          };
          for (const list of thing ? [words, otherNumber(words)] : [words]) {
            if (planted.has(list.join(' '))) { continue; }
            planted.add(list.join(' '));
            plant(titles, list, owner);
          }
        }
      }
    }
  }

  // for each work, the questions that name its maker, and by each wording of
  // its title how many of those there are and, by category, how many name nobody
  const counts = people.map(person => person.works.map(() => ({ hs: 0, deep: 0, ways: new Map() })));
  const askedOf = people.map(() => 0);
  const namedIn = people.map(() => 0);
  const read = { questions: 0 };
  const wayOf = (count, said) => {
    if (!count.ways.has(said)) { count.ways.set(said, { content: 0, named: 0, kinds: new Map(), near: 0, farHs: 0, farDeep: 0, bare: 0, plain: 0 }); }
    return count.ways.get(said);
  };
  const kindOf = (count, said, category = '') => {
    const { kinds } = wayOf(count, said);
    if (!kinds.has(category)) { kinds.set(category, { named: 0, hs: 0, deep: 0, answerHs: 0, answerDeep: 0 }); }
    return kinds.get(category);
  };

  /** Counts a question. Returns it as read, with the works it credited: those whose maker it names, and the rest. */
  function add (question) {
    const high = question.d >= 2 && question.d <= 5;
    const text = readQuestion(question);
    const { words, caps, firsts, runs, breaks, answer, parts } = text;
    read.questions++;

    const uses = []; // titles: { at, end, owners }
    const unset = new Set(); // the one-word titles it has as plain words
    const makers = new Map(); // person -> where they're named
    const surely = new Set(); // the ones named by more than a common name
    for (let at = 0; at < words.length; at++) {
      const name = names.next.has(words[at]) || names.next.has(text.bases[at]) ? longest(names, text, at) : null;
      if (name && caps[at] && isName(at, name.end)) {
        for (const { i, common } of name.ends) {
          if (!makers.has(i)) { makers.set(i, []); }
          makers.get(i).push(at);
          if (!common) { surely.add(i); }
        }
      }
      if (!titles.next.has(words[at]) && !titles.next.has(text.bases[at])) { continue; }
      if (/^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)$/.test(words[at - 1]) && ORDINALS.includes(words[at])) { continue; } // the thirty-first symphony
      const title = longest(titles, text, at);
      if (!title) { continue; }
      if (!runs[at]) {
        for (const { i, k, content } of title.ends) { if (content < 2) { unset.add([i, k, words.slice(at, title.end).join(' ')].join('|')); } }
      }
      const strength = strengthAt(at, title.end);
      const owners = title.ends.map(owner => ({ ...owner, strength: strength(owner) })).filter(owner => owner.strength);
      const exact = owners.filter(owner => owner.articled && owner.strength === 3);
      if (owners.length) { uses.push({ at, end: title.end, owners: exact.length ? exact : owners }); }
    }

    const counted = [];
    const alone = [];
    const far = []; // in capitals, away from its maker's name
    const bare = []; // or without it
    let past = 0; // the end of the last title counted
    for (const { at, end, owners } of uses) {
      if (end <= past) { continue; } // The Principles of Psychology isn't Psychology
      const isNamed = ({ i, content, strength }) => surely.has(i) || (makers.has(i) && (content > 1 || strength === 3));
      const credit = (list, { i }) => {
        const mine = owners.filter(owner => owner.i === i);
        const { k, content, strength } = mine.find(owner => owner.own) ?? mine[0];
        list.push({ i, k, content, at, said: words.slice(at, end).join(' '), plain: strength === 1, answer: answer[at] });
      };
      if (!owners.some(owner => makers.has(owner.i))) { for (const owner of owners) { if (owner.strength === 1) { credit(bare, owner); } } }
      const sure = owners.filter(owner => owner.named || (owner.thing && isNamed(owner)));
      for (const owner of sure) { credit(counted, owner); }
      if (sure.length || owners[0].strength === 3) { past = end; }
      if (sure.length) { continue; }
      const gap = owner => Math.min(...makers.get(owner.i).map(where => (where < at ? at - where : Math.max(0, where - end + 1))));
      const theirs = owners.filter(owner => makers.has(owner.i));
      const pick = list => {
        const answers = list.filter(owner => makers.get(owner.i).some(where => answer[where] && parts[where] === parts[at]));
        const nearest = some => some.reduce((best, owner) => (gap(owner) < gap(best) ? owner : best));
        const beside = nearest(list);
        const one = gap(beside) <= 2 || !answers.length ? beside : nearest(answers);
        return [one, ...list.filter(owner => owner.i !== one.i && owner.wiki && owner.wiki === one.wiki)];
      };
      // words in capitals are surely a title only beside its maker's name
      const here = theirs.filter(owner => isNamed(owner) && (owner.strength > 1 || (gap(owner) <= 4 && !(firsts[at] && owner.content < 2))));
      if (here.length) {
        for (const owner of pick(here)) { credit(counted, owner); }
        past = end;
      } else if (theirs.length) {
        for (const owner of pick(theirs)) { credit(far, owner); }
      } else {
        const set = owners.filter(owner => owner.strength === 3);
        for (const owner of set) { if (set.find(other => other.i === owner.i) === owner) { credit(alone, owner); } }
      }
    }
    const level = high ? 'hs' : 'deep';
    const done = new Map(); // a work's count -> the wordings of it in this question
    for (const { i, k, said, plain } of counted) {
      const count = counts[i][k];
      if (!done.has(count)) {
        done.set(count, new Set());
        count[level]++;
      }
      if (done.get(count).has(said)) { continue; }
      done.get(count).add(said);
      wayOf(count, said).named++;
      kindOf(count, said, question.c).named++;
      if (plain) { wayOf(count, said).near++; }
    }
    for (const { i, k, said } of far) {
      const count = counts[i][k];
      if (done.has(count)) { continue; }
      done.set(count, new Set([said]));
      wayOf(count, said)[high ? 'farHs' : 'farDeep']++;
    }
    const seen = new Set();
    for (const { i, k, said } of bare) {
      const key = `${i}|${k}|${said}`;
      if (!seen.has(key)) { seen.add(key); wayOf(counts[i][k], said).bare++; }
    }
    for (const i of makers.keys()) { namedIn[i]++; }
    for (const { i, k, content, said, answer } of alone.sort((a, b) => b.content - a.content)) {
      const count = counts[i][k];
      if (done.has(count)) { continue; }
      done.set(count, new Set([said]));
      wayOf(count, said).content = content;
      kindOf(count, said, question.c)[answer ? (high ? 'answerHs' : 'answerDeep') : level]++;
    }
    for (const key of unset) {
      const [i, k, said] = key.split('|');
      wayOf(counts[i][k], said).plain++;
    }
    if (high) { for (const i of new Set(counted.map(({ i }) => i))) { askedOf[i]++; } }
    return { text, counted, alone, far };

    // "James" is no writer in "James Madison" or "Jesse James"
    function isName (at, end) {
      if (end - at > 1 || !COMMON.has(words[at])) { return true; }
      const next = !breaks[at] && text.bases[at] === words[at] && caps[end] && !SMALL.has(words[end]);
      const before = at > 0 && !breaks[at - 1] && caps[at - 1] && !breaks[at - 2] && !SMALL.has(words[at - 1]) && !runs[at - 1];
      return !next && !before;
    }

    // 3: set off as a title, or an answer; 2: a numbered piece, or a thing; 1: only in capitals; 0: not a title
    function strengthAt (at, end) {
      const run = runs[at];
      const starts = at === 0 || runs[at - 1] !== run || (/^(the|a|an)$/.test(words[at - 1]) && (at === 1 || runs[at - 2] !== run));
      const stops = end === words.length || runs[end] !== run || breaks[end - 1];
      const whole = run && starts && stops;
      let capitals = 0;
      for (let i = at; i < end; i++) { if (caps[i] && !SMALL.has(words[i])) { capitals++; } }
      // "The American Revolution" isn't The American, and the Trout Quintet isn't Quintet
      const goesOn = end < words.length && !breaks[end - 1] && caps[end] && !SMALL.has(words[end]);
      const cameFrom = at > 1 && caps[at - 1] && !breaks[at - 1] && !breaks[at - 2] && !SMALL.has(words[at - 1]);
      // nor is the Republic of Cuba Cuba, or "this American author"
      const linked = (i, article) => (at > 1 && OF.has(words[at - 1]) && caps[at - 2] && !breaks[at - 1] && !breaks[at - 2]) ||
        (OF.has(words[end]) && caps[end + 1] && !breaks[end - 1] && !breaks[end] && !nameWords[i].has(text.bases[end + 1])) ||
        (at > 0 && !article && /^(this|that|these|those|another|an?)$/.test(words[at - 1]));
      return ({ i, content, large, named, numbered, thing, unit, strict, article, articled }) => {
        if (articled && !/^an?$/.test(words[at - 1] ?? '')) { return 0; }
        if (unit) { return (thing ? !caps[at] : whole && !answer[at]) ? 3 : 0; }
        if (strict) { return whole && caps[at] && !answer[at] ? 3 : 0; }
        // the answer "flute" is a flute, and no title
        if (named || (whole && (caps[at] || content > 2 || (answer[at] && content > 1)))) { return 3; }
        if (thing) { return 2; }
        if (run && runs[end - 1] === run) { return 0; } // part of some longer title
        if (numbered && (capitals || /symphony|concerto|sonata|quartet/.test(words.slice(at, end).join(' ')))) { return 2; }
        const mostly = capitals >= content * 0.6;
        // "his portrait of Pope Innocent X"
        if (!(caps[at] ? mostly || capitals >= large : mostly && content > 2)) { return 0; }
        if (goesOn || (cameFrom && content < 2 && !nameWords[i].has(text.bases[at - 1]))) { return 0; }
        return content < 2 && linked(i, article) ? 0 : 1;
      };
    }
  }

  function results () {
    // for each category and wording, how many questions name each work's maker
    const shares = new Map();
    const wording = (i, k, category, said) => `${category}|${articles.has(`${i}|${k}|${said}`) ? 'a ' : ''}${said}`;
    counts.forEach((list, i) => list.forEach((count, k) => {
      const work = people[i].works[k].wiki || `${i}|${k}`;
      for (const [said, { content, kinds }] of count.ways) {
        if (!content) { continue; } // it never counts without its maker
        for (const [category, { named }] of kinds) {
          const key = wording(i, k, category, said);
          if (!shares.has(key)) { shares.set(key, new Map()); }
          const share = shares.get(key);
          share.set(work, Math.max(share.get(work) ?? 0, named));
        }
      }
    }));
    return people.map((person, i) => {
      const chance = namedIn[i] / Math.max(1, read.questions - namedIn[i]);
      return {
        questions: askedOf[i],
        works: counts[i].map((count, k) => {
          const total = { hs: count.hs, deep: count.deep };
          for (const [said, { content, named, kinds, near, farHs, farDeep, bare, plain }] of count.ways) {
            if (named >= 3 || content >= 3) {
              for (const [category, kind] of kinds) {
                const work = person.works[k].wiki || `${i}|${k}`;
                let others = 0;
                for (const [other, n] of shares.get(wording(i, k, category, said)) ?? []) { if (other !== work) { others += n; } }
                if (others > kind.named * OTHERS || kind.named < kind.hs + kind.deep + kind.answerHs + kind.answerDeep) { continue; }
                if (plain <= named * PLAIN) {
                  total.hs += kind.hs;
                  total.deep += kind.deep;
                }
                if (plain <= named * PLAIN_ANSWER) {
                  total.hs += kind.answerHs;
                  total.deep += kind.answerDeep;
                }
              }
            }
            const together = near + farHs + farDeep;
            if (bare * chance <= together * CHANCE && together >= (together + bare) * SHARE) {
              total.hs += farHs;
              total.deep += farDeep;
            }
          }
          return { questions: total.hs, deep: total.deep };
        })
      };
    });
  }

  return { add, results, tally: { counts, askedOf, namedIn, read } };
}

// writing works.js

const HEADER = `// The works game's people and their works, counted by tools/build-works-game.js.
// The lists came from Wikidata, Wikipedia, and qbreader.org's questions, and
// were read through by hand. To correct one, put it in fixes.js.
// Each row: name, who they were, subject, high school questions that use any of
// their works, English Wikipedia title when it isn't the name, and the names
// questions call them. "~" marks a name too common to be sure it's them, which
// names them only beside a title that says more. Then a line for each work:
// title^high school questions^college and open questions^its English Wikipedia
// title ("=" when it's the work's own)^other titles that count. There "=" marks
// the one questions mostly call it, which the page shows too. "~" marks a plain
// word: it counts when a player types it, but in a question only in italics or
// quotes. "#" marks one questions write in lower case ("paintings of sunflowers").
`;

const quote = text => `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** The text of works.js. */
export function worksFile (people, built) {
  const rows = [...people].sort((a, b) => a.name.localeCompare(b.name)).map(person => {
    const lines = [...person.works].sort(mostAsked).map(work => {
      const wiki = work.wiki === work.title ? '=' : work.wiki;
      const forms = work.forms.map(form => (form === work.called ? '=' : '') + (work.strict.includes(form) ? '~' : work.described?.includes(form) ? '#' : '') + form);
      return [work.title, work.questions || '', work.deep || '', wiki, forms.join('|')].join('^').replace(/\^+$/, '');
    });
    const wiki = person.wiki === person.name ? '' : person.wiki;
    const names = person.names.map(name => (person.common?.includes(name) ? '~' : '') + name);
    const works = lines.join('\n').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
    return `  [${quote(person.name)}, ${quote(person.who)}, ${quote(person.subject)}, ${person.questions}, ${quote(wiki)}, ${quote(names.join('|'))}, \`\n${works}\n\`]`;
  });
  return `${HEADER}\nexport const BUILT = '${built}';\n\nexport const PEOPLE = [\n${rows.join(',\n')}\n];\n`;
}

async function main () {
  if (process.argv.includes('--refresh')) { await rm(CACHE, { recursive: true, force: true }); }
  const { PEOPLE } = await import('../client/kshsaa-works/works.js');
  const { FIXES } = await import('../client/kshsaa-works/fixes.js');
  const people = decode(PEOPLE, FIXES);
  await download();
  const counter = makeCounter(people);
  let questions = 0;
  for await (const group of cachedQuestions()) {
    for (const question of group) { counter.add(question); }
    questions += group.length;
  }
  counter.results().forEach((result, i) => {
    people[i].questions = result.questions;
    result.works.forEach((work, k) => Object.assign(people[i].works[k], { questions: work.questions, deep: work.deep }));
  });
  await writeFile(OUT, worksFile(people, new Date().toLocaleDateString('en-CA')));
  const works = people.flatMap(person => person.works);
  console.log(`${people.length} people, ${works.length} works, ${works.filter(work => work.questions).length} in high school questions and ${works.filter(work => !work.questions && work.deep).length} only in harder ones, out of ${questions} questions`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { await main(); }
