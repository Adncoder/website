// Builds the name game's list of people (client/kshsaa-names/people.js) from
// Wikidata, qbreader.org, and DBpedia. It only reads from those three sites and
// never touches this site's database. From the repo root:
//
//   node tools/build-name-game.js                     build, reusing the cache
//   node tools/build-name-game.js --refresh-wikidata  ask Wikidata again, keep the counts
//   node tools/build-name-game.js --refresh           forget the whole cache first
//
// The first run takes about half an hour, most of it counting each person's
// high school questions at a pace qbreader.org allows. Every answer is kept in
// .name-game-cache/ (gitignored), so after a change to vocab.js or to a `key`
// in fixes.js a rerun takes seconds.
//
// Who is in: people Wikidata lists under one of GROUPS' occupations, in at
// least that group's number of Wikipedia languages (a measure of fame), whose
// English description names an academic field (vocab.js) or no other kind of
// fame, and who have come up in a high school question (qbreader difficulty
// 2-5, any academic category) or are famous enough (FAMOUS) to count anyway.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { FIELDS, NATIONS, categoriesOf, movementsOf, nationsOfPlace, plain, readDescription } from '../client/kshsaa-names/vocab.js';
import { FIXES } from '../client/kshsaa-names/fixes.js';

const CACHE = new URL('../.name-game-cache/', import.meta.url);
const OUT = new URL('../client/kshsaa-names/people.js', import.meta.url);
const WIKIDATA = 'https://query.wikidata.org/sparql';
const DBPEDIA = 'https://dbpedia.org/sparql';
const QBREADER = 'https://www.qbreader.org/api/query';
const AGENT = 'NameGameBuilder/1.0';
const HIGH_SCHOOL = '2,3,4,5';
const HARDER = '6,7,8,9,10';
const ACADEMIC = 'Literature,History,Science,Fine Arts,Religion,Mythology,Philosophy,Social Science,Current Events,Geography,Other Academic';
/** Wikipedia languages that keep someone in with no high school questions. */
const FAMOUS = 100;
// academic questions an actor, singer, or athlete must be the answer to (keepsEntertainer)
const ASKED = 3;
const BATCH = 150;
const CATEGORY_BATCH = 50; // DBpedia gives 10,000 rows at most, and someone famous has 150 categories
const WORKERS = 6;
const PAUSE = 150; // ms between one worker's qbreader requests: well under its 20 a second

/** [occupation, Wikidata id, fewest Wikipedia languages, the field it means] */
const GROUPS = [
  ['writer', 'Q36180', 80, 'writer'],
  ['poet', 'Q49757', 40, 'poet'],
  ['novelist', 'Q6625963', 40, 'novelist'],
  ['playwright', 'Q214917', 35, 'playwright'],
  ['painter', 'Q1028181', 20, 'painter'],
  ['sculptor', 'Q1281618', 15, 'sculptor'],
  ['architect', 'Q42973', 20, 'architect'],
  ['composer', 'Q36834', 30, 'composer'],
  ['photographer', 'Q33231', 60, 'photographer'],
  ['physicist', 'Q169470', 30, 'physicist'],
  ['chemist', 'Q593644', 30, 'chemist'],
  ['biologist', 'Q864503', 40, 'biologist'],
  ['botanist', 'Q2374149', 35, 'botanist'],
  ['zoologist', 'Q350979', 40, 'biologist'],
  ['naturalist', 'Q18805', 40, 'biologist'],
  ['astronomer', 'Q11063', 25, 'astronomer'],
  ['mathematician', 'Q170790', 30, 'mathematician'],
  ['geologist', 'Q520549', 30, 'geologist'],
  ['physician', 'Q39631', 50, 'physician'],
  ['inventor', 'Q205375', 60, 'engineer'],
  ['engineer', 'Q81096', 60, 'engineer'],
  ['philosopher', 'Q4964182', 30, 'philosopher'],
  ['economist', 'Q188094', 35, 'economist'],
  ['psychologist', 'Q212980', 40, 'psychologist'],
  ['sociologist', 'Q2306091', 40, 'sociologist'],
  ['anthropologist', 'Q4773904', 40, 'anthropologist'],
  ['linguist', 'Q14467526', 50, 'linguist'],
  ['theologian', 'Q1234713', 30, 'theologian'],
  ['religious leader', 'Q15995642', 30, 'cleric'],
  ['priest', 'Q42603', 30, 'cleric'],
  ['Catholic priest', 'Q250867', 60, 'cleric'],
  ['missionary', 'Q219477', 40, 'cleric'],
  ['politician', 'Q82955', 100, 'politician'],
  ['monarch', 'Q116', 60, 'ruler'],
  ['military officer', 'Q189290', 80, 'military'],
  ['military leader', 'Q1402561', 50, 'military'],
  ['explorer', 'Q11900058', 50, 'explorer'],
  ['revolutionary', 'Q3242115', 50, 'revolutionary'],
  ['statesperson', 'Q372436', 60, 'politician'],
  ['historian', 'Q201788', 60, 'historian'],
  ['prophet', 'Q42857', 30, 'cleric'],
  ['rabbi', 'Q133485', 30, 'cleric'],
  ['monk', 'Q733786', 40, 'cleric'],
  ['nun', 'Q191808', 30, 'cleric'],
  ['psychoanalyst', 'Q3410028', 30, 'psychologist'],
  ['psychiatrist', 'Q211346', 40, 'psychologist'],
  ['neurologist', 'Q783906', 50, 'physician'],
  ['king', 'Q12097', 50, 'ruler'],
  ['queen', 'Q16511993', 50, 'ruler'],
  ['emperor', 'Q39018', 50, 'ruler'],
  ['sovereign', 'Q2304859', 50, 'ruler'],
  ['ruler', 'Q1097498', 50, 'ruler'],
  ['pharaoh', 'Q37110', 30, 'ruler'],
  ['army officer', 'Q38239859', 80, 'military'],
  ['conductor', 'Q158852', 50, 'performer'],
  ['pianist', 'Q486748', 50, 'performer'],
  ['violinist', 'Q1259917', 40, 'performer'],
  ['opera singer', 'Q2865819', 40, 'performer'],
  ['jazz musician', 'Q15981151', 40, 'performer'],
  ['choreographer', 'Q2490358', 40, 'dancer'],
  ['film director', 'Q2526255', 60, 'filmmaker']
];
const GROUP_FIELD = Object.fromEntries(GROUPS.map(([name, , , field]) => [name, field]));

/**
 * Family names too common, or too much like ordinary words, to count
 * someone's questions by; they are counted by their whole name instead.
 */
const COMMON = new Set(('smith brown young bell mill gray grey white black green wood hall hill moore more day bird fox wolf lamb ' +
  'bacon hood cook baker mason long short rich hope price king bishop pope marshall chamberlain lee james john scott wright hunt ' +
  'grant field fields park page rose west law love strong little stone bush ford house church cross power gold frost may jackson ' +
  'johnson williams jones davis miller wilson taylor anderson thomas martin harris clark lewis walker allen adams morris cooper ' +
  'howard ward kelly ross perry powell butler foster hamilton graham wallace jordan fisher ellis gibson murray freeman wells stevens ' +
  'porter hunter henry gordon shaw holmes rice palmer knight hart lane arnold carpenter lawrence franklin sun song li wang zhang liu ' +
  'chen yang huang zhao wu zhou xu ma lin gao kim choi khan ali singh das roy bose rao paul peter mark luke ray bond ' +
  'miles good best gay hawk swan bloom moon star north south east west major minor royal').split(' '));
const PARTICLES = new Set(['van', 'von', 'de', 'da', 'di', 'del', 'della', 'der', 'den', 'du', 'la', 'le', 'ter', 'ten', 'zu', 'dos', 'das', 'do']);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function load (name, fallback) {
  try {
    return JSON.parse(await readFile(new URL(name, CACHE), 'utf8'));
  } catch {
    return fallback;
  }
}

async function save (name, value) {
  await writeFile(new URL(name, CACHE), JSON.stringify(value));
}

async function sparql (query, endpoint = WIKIDATA) {
  const site = endpoint === WIKIDATA ? 'Wikidata' : 'DBpedia';
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'User-Agent': AGENT, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ query, format: 'json' })
      });
      if (response.ok) { return (await response.json()).results.bindings; }
      throw new Error(`${response.status} ${(await response.text()).slice(0, 160)}`);
    } catch (error) {
      // a refusal, a timeout, or a connection cut off partway through an answer
      if (attempt >= 5) { throw new Error(`${site}: ${error.message}`); }
      console.log(`  ${site} failed (${error.message.split('\n')[0]}); trying again`);
      await sleep(5000 * attempt);
    }
  }
}

const idOf = uri => uri.split('/').pop();
const values = ids => ids.map(id => 'wd:' + id).join(' ');

/** Everyone in each group: id -> { links, groups } */
async function candidates () {
  const found = {};
  for (const [name, occupation, fewest] of GROUPS) {
    const rows = await sparql(`SELECT ?p ?l WHERE { ?p wdt:P106 wd:${occupation} ; wikibase:sitelinks ?l . FILTER(?l >= ${fewest}) ?p wdt:P31 wd:Q5 . }`);
    for (const row of rows) {
      const id = idOf(row.p.value);
      found[id] ??= { links: Number(row.l.value), groups: [] };
      found[id].groups.push(name);
    }
    console.log(`  ${name}: ${rows.length}`);
    await sleep(300);
  }
  // Homer is a "human whose existence is disputed" and Moses a "human
  // biblical figure": few enough to ask for at once, every occupation together
  const others = await sparql(`SELECT ?p ?l ?o WHERE { VALUES ?kind { wd:Q21070568 wd:Q20643955 }
    ?p wdt:P31 ?kind ; wikibase:sitelinks ?l ; wdt:P106 ?o . FILTER(?l >= 30) }`);
  for (const row of others) {
    const group = GROUPS.find(([, occupation, fewest]) => occupation === idOf(row.o.value) && Number(row.l.value) >= fewest);
    if (!group) { continue; }
    const id = idOf(row.p.value);
    found[id] ??= { links: Number(row.l.value), groups: [] };
    if (!found[id].groups.includes(group[0])) { found[id].groups.push(group[0]); }
  }
  console.log(`  disputed and biblical: ${new Set(others.map(row => row.p.value)).size}`);
  return found;
}

/** A '|'-joined list of English labels at the end of a path, for a batch of people. */
async function listOf (ids, pattern) {
  const rows = await sparql(`SELECT ?p (GROUP_CONCAT(DISTINCT ?x; separator="|") AS ?v) WHERE {
    VALUES ?p { ${values(ids)} } ${pattern} } GROUP BY ?p`);
  return Object.fromEntries(rows.map(row => [idOf(row.p.value), row.v.value.split('|').filter(Boolean)]));
}

/** What Wikidata says about each person, a batch at a time. */
async function details (ids, known) {
  const todo = ids.filter(id => !known[id]);
  for (let start = 0; start < todo.length; start += BATCH) {
    const batch = todo.slice(start, start + BATCH);
    // many names now live only in the label for every language ("mul"), not in English
    const core = await sparql(`SELECT ?p (SAMPLE(?en) AS ?enLabel) (SAMPLE(?mul) AS ?mulLabel) (SAMPLE(?desc) AS ?description)
      (SAMPLE(?article) AS ?page) (MIN(?by) AS ?born) (MAX(?dy) AS ?died) WHERE {
      VALUES ?p { ${values(batch)} }
      OPTIONAL { ?p rdfs:label ?en . FILTER(LANG(?en) = "en") }
      OPTIONAL { ?p rdfs:label ?mul . FILTER(LANG(?mul) = "mul") }
      OPTIONAL { ?p schema:description ?desc . FILTER(LANG(?desc) = "en") }
      OPTIONAL { ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> . }
      OPTIONAL { ?p p:P569 ?bs . ?bs a wikibase:BestRank ; psv:P569 [ wikibase:timeValue ?bt ; wikibase:timePrecision ?bp ] . FILTER(?bp >= 8) BIND(YEAR(?bt) AS ?by) }
      OPTIONAL { ?p p:P570 ?ds . ?ds a wikibase:BestRank ; psv:P570 [ wikibase:timeValue ?dt ; wikibase:timePrecision ?dp ] . FILTER(?dp >= 8) BIND(YEAR(?dt) AS ?dy) }
    } GROUP BY ?p`);
    const english = '?n rdfs:label ?x . FILTER(LANG(?x) IN ("en", "mul"))';
    const citizenship = await listOf(batch, `?p wdt:P27 ?n . ${english}`);
    const birthplace = await listOf(batch, `?p wdt:P19/wdt:P17 ?n . ${english}`);
    const movements = await listOf(batch, `?p wdt:P135 ?n . ${english}`);
    const family = await listOf(batch, `?p wdt:P734 ?n . ${english}`);
    const aliases = await listOf(batch, '?p skos:altLabel ?x . FILTER(LANG(?x) IN ("en", "mul"))');
    for (const row of core) {
      const id = idOf(row.p.value);
      known[id] = {
        name: row.enLabel?.value ?? row.mulLabel?.value ?? '',
        description: row.description?.value ?? '',
        wiki: row.page ? decodeURIComponent(row.page.value.split('/wiki/').pop()) : '',
        born: row.born ? Number(row.born.value) : null,
        died: row.died ? Number(row.died.value) : null,
        citizenship: citizenship[id] ?? [],
        birthplace: birthplace[id] ?? [],
        movements: movements[id] ?? [],
        family: family[id] ?? [],
        aliases: aliases[id] ?? []
      };
    }
    console.log(`  details: ${Math.min(start + BATCH, todo.length)} of ${todo.length}`);
    await save('details.json', known);
    await sleep(300);
  }
  return known;
}

/**
 * The English Wikipedia categories each person is filed under ("French Realist
 * painters"), a batch at a time. They come from DBpedia's copy of Wikipedia,
 * since Wikipedia itself allows only a few requests a minute. Its copy can be a
 * year or two old, so an article may be there under an earlier title.
 * @param {object[]} people - from classify()
 * @param {Object<string, string[]>} known - id -> categories, so far
 */
async function wikipediaCategories (people, known) {
  const todo = people.filter(person => person.wiki && !known[person.id]);
  const resource = title => `<http://dbpedia.org/resource/${title.replace(/["<>\\^`{|}]/g, encodeURIComponent)}>`;
  for (let start = 0; start < todo.length; start += CATEGORY_BATCH) {
    const batch = todo.slice(start, start + CATEGORY_BATCH);
    const rows = await sparql(`SELECT DISTINCT ?id ?category WHERE {
      VALUES (?title ?id) { ${batch.map(({ id, wiki }) => `(${resource(wiki)} "${id}")`).join(' ')} }
      { ?title <http://purl.org/dc/terms/subject> ?category }
      UNION { ?title <http://dbpedia.org/ontology/wikiPageRedirects>/<http://purl.org/dc/terms/subject> ?category } }`, DBPEDIA);
    for (const { id } of batch) { known[id] = []; }
    for (const row of rows) { known[row.id.value].push(decodeURIComponent(row.category.value.split('/Category:').pop())); }
    console.log(`  categories: ${Math.min(start + CATEGORY_BATCH, todo.length)} of ${todo.length}`);
    await save('wikicats.json', known);
    await sleep(300);
  }
  return known;
}

/**
 * The lifespan in a description's parentheses, "(1571–1630)" or "(c. 495 –
 * c. 430 BC)", the last one first, skipping a reign or years active:
 * "(839-888) (r. 881-887)". People wrote these in the calendar of the day,
 * where Wikidata's own dates are converted.
 */
export function yearsInDescription (description) {
  const groups = [...description.matchAll(/\(([^()]*)\)/g)].map(match => match[1]).reverse();
  for (const inside of groups) {
    if (!/\d{3}/.test(inside) || /\b(r|reigned|ruled|reign|fl|floruit|active|pontificate|papacy|tenure|term|office|regency)\b/i.test(inside)) { continue; }
    const bc = /\bBCE?\b/.test(inside);
    // "(4 BC – AD 30)" mixes the two: leave that to Wikidata's dates
    if (bc && /\bAD\b|\bCE\b/.test(inside)) { return null; }
    // whole numbers only, so "8th century" is no year
    const years = [...inside.matchAll(/\b\d{1,4}\b/g)].map(match => Number(match[0]));
    if (years.length !== 2) { return null; }
    const sign = bc ? -1 : 1;
    return { born: sign * years[0], died: sign * years[1] };
  }
  return null;
}

/**
 * "ancient" or "medieval" when a description says so, which places someone
 * with no years: in those words ("ancient Greek poet", "BC"), or, for someone
 * with no years, as "biblical prophet" or "Vedic sage" (ancient) or by the
 * first century it names ("2nd-century Roman philosopher" is ancient,
 * "6th-century Greek traveller" medieval). A biblical scholar has years.
 * @param {string} description
 * @param {boolean} [undated] - no birth or death year
 */
export function eraHint (description, undated = true) {
  const text = plain(description);
  if (/\b(ancient|bce?)\b/.test(text)) { return 'ancient'; }
  if (/\bmedieval\b/.test(text)) { return 'medieval'; }
  if (!undated) { return ''; }
  if (/\b(biblical|vedic)\b/.test(text)) { return 'ancient'; }
  const century = description.match(/\b(\d{1,2})(?:st|nd|rd|th)[\s-]centur/i);
  if (!century) { return ''; }
  return Number(century[1]) <= 5 ? 'ancient' : Number(century[1]) <= 14 ? 'medieval' : '';
}

function close (a, b) {
  return a === null || b === null || Math.abs(a - b) <= 3;
}

function stripParticles (name) {
  const words = name.split(/\s+/);
  while (words.length > 1 && PARTICLES.has(words[0].toLowerCase())) { words.shift(); }
  return words.join(' ');
}

/**
 * The name to show: the English Wikipedia article's title, which is the name
 * English writing uses, over Wikidata's label, which can be a transliteration
 * or another language's name ("A. Kollontaĭ", "Kuan Yew Lee", "Francesc Ferran
 * of Austria"). The title loses a disambiguation ("(painter)") and a peerage
 * in the family name (", 1st Viscount Nelson", not "Duke of Wellington"). The
 * label stays when the title only adds to it: a country ("Edward I of
 * England" over "Edward I") or middle names ("Ludwig von Köchel" over "Ludwig
 * Ritter von Köchel"), unless it is one name that needs its place ("Clement
 * of Rome").
 * @param {string} label - Wikidata's
 * @param {string} wiki - the English Wikipedia title, underscored
 */
export function englishName (label, wiki) {
  const peerage = text => text.replace(/^(.+? (\S+)), (\d+(st|nd|rd|th) )?(Baron|Baroness|Viscount|Earl|Lord|Lady) \2$/, '$1').replace(/, (\d+(st|nd|rd|th) )?Baronet$/, '');
  const title = peerage(String(wiki ?? '').replace(/_/g, ' ').replace(/\s*\(.*\)$/, '').trim());
  const shown = peerage(String(label ?? ''));
  if (!title || !LATIN.test(title.replace(/,/g, '')) || / in (Islam|Judaism|Christianity)$/.test(title)) { return shown; }
  const titleWords = plain(title).split(' ');
  const labelWords = plain(shown).split(' ');
  if (plain(title) === plain(shown) || plain(shown).startsWith(`${plain(title)} of `)) { return shown; }
  // Pope Alexander III, so that "Alexander III" is the tsar
  if (/^(Pope|Antipope) /.test(title)) { return title; }
  if (titleWords.length > labelWords.length && !/^\S+ [IVXLC]+$/.test(shown) && labelWords.every(word => titleWords.includes(word)) && (labelWords.length > 1 || !/ (of|the) /.test(title))) { return shown; }
  // a title's ", Marquis of Vauban" or ", King of Scotland" is for a bare name
  // and numeral ("Henry IV"); otherwise the name questions use is the label's
  if (title.includes(',') && !/^\S+ [IVXLC]+$/.test(shown)) { return shown; }
  // letters plain() can't read (Đ in "Lê Đức Thọ") would make the name untypable
  if (plain(title).replace(/ /g, '').length < title.replace(/[^\p{L}]/gu, '').length && /^[A-Za-z .'-]+$/.test(shown)) { return shown; }
  return title;
}

/** The names, besides the whole name, a typed answer may use. */
function formsOf (person) {
  const forms = new Set();
  for (const family of person.family.filter(name => LATIN.test(name))) {
    forms.add(family);
    forms.add(stripParticles(family));
  }
  // a one-word name counts only when it's part of the whole name ("Tycho"), not
  // a nickname ("Freddie" for A. J. Ayer), which could cost a point elsewhere
  const parts = new Set([...plain(person.name).split(' '), ...plain(person.label).split(' '), ...person.family.map(plain)]);
  const aliases = person.aliases
    .filter(alias => /^[\p{Script=Latin}.'’\- ]+$/u.test(alias) && alias.split(' ').length <= 4 && alias.length >= 3 && alias.length <= 40)
    .filter(alias => alias !== alias.toUpperCase())
    .filter(alias => alias.trim().includes(' ') || parts.has(plain(alias)))
    .sort((a, b) => a.length - b.length)
    .slice(0, 4);
  for (const alias of aliases) { forms.add(alias); }
  // Wikidata's own name still counts when the title is shown instead
  if (person.label && LATIN.test(person.label)) { forms.add(person.label); }
  forms.delete(person.name);
  return [...forms].filter(Boolean);
}

/**
 * Turns what Wikidata says into the game's person, or null to leave them out.
 * @param {string} id
 * @param {{ links: number, groups: string[] }} candidate - fame, and the GROUPS they were found in
 * @param {object} raw - from details()
 */
export function classify (id, candidate, raw) {
  if (!raw?.name || /^Q\d+$/.test(raw.name)) { return null; }
  const name = englishName(raw.name, raw.wiki);
  const read = readDescription(raw.description);
  const text = plain(raw.description);
  const fromGroups = [...new Set(candidate.groups.map(group => GROUP_FIELD[group]))];
  const fields = [...read.fields];
  const widen = keep => {
    for (const code of fromGroups) { if (keep(FIELDS[code]) && !fields.includes(code)) { fields.push(code); } }
  };
  // a general word takes the specific fields Wikidata gives in its subject:
  // Tolstoy the "author" is a novelist, Michelangelo the "artist" a painter
  for (const code of read.fields) {
    if (FIELDS[code].adjective === false) { widen(field => field.category === FIELDS[code].category); }
  }
  // a recording artist or a martial artist is no artist in this sense
  if (/\bartist\b/.test(text.replace(/\b(recording|martial) artists?\b/g, ''))) { widen(field => field.category === 'Fine Arts'); }
  // a polymath is no politician for quizbowl, though Wikidata calls Galileo one
  if (/\bpolymath\b/.test(text)) { widen(field => field.category !== 'History'); }
  if (!fields.length) {
    if (read.nonAcademic) { return null; }
    fields.push(...fromGroups);
  }
  // a singer who also plays the piano is pop, not fine arts
  if (read.nonAcademic && fields.every(code => code === 'performer')) { return null; }
  for (const code of [...fields]) {
    const wider = FIELDS[code].also;
    if (wider && !fields.includes(wider)) { fields.push(wider); }
  }
  if (categoriesOf(fields).length === 0) { return null; }

  const fromPlaces = labels => [...new Set(labels.flatMap(nationsOfPlace))];
  const citizen = fromPlaces(raw.citizenship);
  const born = fromPlaces(raw.birthplace);
  const nations = read.nations.length ? read.nations : (citizen.length ? citizen : born);
  const loose = [...new Set([...nations, ...citizen, ...born])];

  // The description's years win only when they agree with Wikidata's, or fill
  // a year it lacks. Where the two disagree, either can be wrong (Jerome Kern's
  // description has his birth right, Siqueiros's has it wrong), and many
  // descriptions give a reign ("King of Denmark (1912–1947)"), so Wikidata
  // stands and fixes.js holds what Wikipedia settles. A ruler's or pope's
  // years never fill a missing birth: "Tsar of Russia (1605–1606)" ends with
  // his death but starts with his reign. A birth after the death (AD) is no
  // date at all: Wikidata has Heo Mok born in 2026, dying in 1682.
  const wikidata = { born: raw.born !== null && raw.died > 0 && raw.born > raw.died ? null : raw.born, died: raw.died };
  const said = yearsInDescription(raw.description);
  const office = wikidata.born === null && fields.some(code => code === 'ruler' || code === 'pope');
  const years = said && !office && close(said.born, wikidata.born) && close(said.died, wikidata.died) ? { ...said } : wikidata;
  if (years.born !== null && years.died !== null && years.born > years.died) {
    // BC dates that came in reversed (Tutankhamun) swap; any others mean nothing
    if (years.died <= 0) {
      [years.born, years.died] = [years.died, years.born];
    } else {
      years.born = years.died = null;
    }
  }
  const hint = eraHint(raw.description, years.born === null && years.died === null);

  return {
    id,
    name,
    label: raw.name,
    description: raw.description,
    born: years.born,
    died: years.died,
    nations,
    loose: loose.filter(code => !nations.includes(code)),
    fields,
    groupFields: fromGroups,
    // the fields Wikidata's occupations filled in for a general word, not
    // the description's own
    filled: fields.filter(code => !read.fields.includes(code) && !read.fields.some(own => FIELDS[own].also === code)),
    movements: movementsOf([...raw.movements, raw.description]),
    forms: formsOf({ ...raw, name, label: raw.name }),
    wiki: raw.wiki,
    hint,
    links: candidate.links,
    family: raw.family.map(stripParticles),
    entertainer: read.entertainer
  };
}

/** Born before film and records: a performer then is theater or music history (David Garrick, Barbara Strozzi). */
const BEFORE_RECORDS = 1880;

/**
 * Whether someone a description calls an actor, singer, or athlete first
 * stays in. Questions name stars as clues ("this film starring Jack
 * Nicholson"), so being named makes no field theirs: they stay only as the
 * answer to ASKED or more academic questions (Orson Welles, Dario Fo), or as
 * a performer from before film and records.
 * A `keep` in fixes.js keeps someone anyway.
 * @param {object} person - from classify()
 * @param {number} answers - academic questions, any level, with their whole name in the answer
 */
export function keepsEntertainer (person, answers) {
  if (!person.entertainer || FIXES[person.id]?.keep) { return true; }
  const old = person.born !== null ? person.born < BEFORE_RECORDS : Boolean(person.hint) || (person.died !== null && person.died < BEFORE_RECORDS);
  return old || answers >= ASKED;
}

const ROMAN = /^[ivxlc]+$/;
const NOT_FAMILY = new Set(['jr', 'sr', 'great', 'elder', 'younger', 'the']);
const LATIN = /^[\p{Script=Latin}.'’\- ]+$/u;

/**
 * What someone's questions could be counted by (`candidate`) and the word
 * others might share with them (`word`). The English name is the guide, not
 * Wikidata's family name, which can be a spelling questions never use
 * ("Kopernikus", "van Wesel").
 */
function nameParts (person) {
  // "Pope Gregory VII" is Gregory VII in questions
  const name = person.name.replace(/\s*\(.*\)$/, '').replace(/^(Pope|Antipope) /, '').trim();
  const words = plain(name).split(' ');
  if (words.length === 1) { return { candidate: name, word: words[0] }; }
  // "Gregory VII", "Charles V, Holy Roman Emperor": the name and numeral, which
  // another of that name shares (Pope Alexander III, Alexander III of Russia)
  const regnal = name.match(/^([^\s,]+ [IVXLC]+)(,|$)/);
  if (regnal) { return { candidate: regnal[1], word: plain(regnal[1]) }; }
  // "Louis the German", "Charles the Simple": only the whole name is theirs
  if (/\sthe\s/i.test(name)) { return { candidate: null, word: null }; }
  // "Louis XIV of France", "Augustine of Hippo": known by what comes before "of"
  const of = name.match(/^(.+?) of [A-Z]/);
  if (of) {
    const before = plain(of[1]).split(' ');
    const known = before.some(w => ROMAN.test(w)) || (before.length === 1 && before[0].length >= 5);
    return known ? { candidate: of[1], word: before.join(' ') } : { candidate: null, word: null };
  }
  // the family name first, as in Chinese, Japanese, and Korean names: "Mao Zedong"
  const first = person.family.filter(f => LATIN.test(f)).find(f => plain(f) === words[0] && words[0].length >= 3);
  if (first) { return { candidate: first, word: words[0] }; }
  // otherwise the last word, unless that is a numeral or "the Great"
  let i = words.length - 1;
  while (i > 0 && (ROMAN.test(words[i]) || NOT_FAMILY.has(words[i]))) { i--; }
  const last = i === words.length - 1 && words[i].length >= 4;
  return { candidate: last ? name.split(/\s+/).pop() : null, word: words[i] };
}

/** Places and nationalities that are also family names: Jack London, Anatole France. */
const PLACE_WORDS = new Set([
  ...Object.values(NATIONS).flatMap(nation => nation.words),
  ...('paris london chicago berlin vienna rome athens sparta troy florence venice milan naples madrid lisbon moscow ' +
    'boston houston dallas denver austin phoenix aachen hamburg york jersey kent essex holland jordan chad georgia ' +
    'victoria columbia carolina virginia').split(' ')
]);

/**
 * The name each person's questions are counted by, as `key`. A one-word name
 * counts only when it is theirs alone: not an ordinary word (`words`, from
 * englishWords, and COMMON), a place or nationality, someone else's first
 * name (Claude is Monet's, not Albert Claude's), or a name shared with someone
 * less than half as famous.
 * @param {object[]} people
 * @param {Set<string>} [words] - names that are also ordinary English words
 */
export function assignKeys (people, words = new Set()) {
  const parts = new Map(people.map(person => [person, nameParts(person)]));
  const firstNames = new Map();
  for (const person of people) {
    const tokens = plain(person.name.replace(/\s*\(.*\)$/, '')).split(' ');
    if (tokens.length < 2) { continue; }
    if (!firstNames.has(tokens[0])) { firstNames.set(tokens[0], new Set()); }
    firstNames.get(tokens[0]).add(person.id);
  }
  // only someone at least half as famous: Polykleitos the Younger doesn't take
  // "Polykleitos" from Polykleitos
  const links = new Map(people.map(person => [person.id, person.links]));
  const someoneElsesFirst = (word, person) => [...(firstNames.get(word) ?? [])]
    .some(id => id !== person.id && links.get(id) >= person.links / 2);
  // a word anywhere in several people's names goes to whoever is at least
  // twice as famous as the rest: Cornelius Agrippa's questions are mostly
  // Marcus Agrippa's, and "Amadeus" is Mozart's, not Rambo Amadeus's
  const sharers = new Map();
  for (const [person, { word }] of parts) {
    const tokens = new Set(plain(person.name.replace(/\s*\(.*\)$/, '')).split(' '));
    if (word) { tokens.add(word); }
    for (const token of tokens) {
      if (!sharers.has(token)) { sharers.set(token, []); }
      sharers.get(token).push(person);
    }
  }
  const owner = new Map();
  // a pope leaves a shared name and numeral to the ruler, since questions
  // say "Pope Alexander III" and plain "Alexander III" for the tsar
  const pope = person => /^(Pope|Antipope) /.test(person.name);
  for (const [word, list] of sharers) {
    const rivals = word.includes(' ') && list.some(person => !pope(person)) ? list.filter(person => !pope(person)) : list;
    const sorted = [...rivals].sort((a, b) => b.links - a.links);
    if (sorted.length === 1 || sorted[0].links >= 2 * sorted[1].links) { owner.set(word, sorted[0].id); }
  }
  for (const [person, { candidate, word }] of parts) {
    const fixed = FIXES[person.id]?.key;
    const clash = COMMON.has(word) || PLACE_WORDS.has(word) || words.has(word) || someoneElsesFirst(word, person);
    const ours = candidate && !clash && owner.get(word) === person.id;
    person.key = clean(fixed ?? (ours ? candidate : emperor(person) ?? wholeName(person)));
    // a one-word name that isn't theirs alone ("Mark", a 4th-century pope) has
    // no longer name to fall back on, so its count says nothing about them
    person.uncountable = !fixed && !ours && !person.key.includes(' ');
  }
}

// a name ending in "." never matches qbreader's whole-word search
const clean = name => name.trim().replace(/[^\p{L}\p{N}]+$/u, '');

/**
 * "Emperor Henry IV", the way questions tell a Holy Roman Emperor from the
 * kings who share his name and numeral.
 */
function emperor (person) {
  const title = person.name.match(/^(\S+ [IVXLC]+), Holy Roman Emperor$/);
  return title ? `Emperor ${title[1]}` : null;
}

/** The whole name, without a "(disambiguation)" or a "Jr.", which questions often leave off. */
function wholeName (person) {
  return clean(person.name.replace(/\s*\(.*\)$/, '').replace(/,?\s+(jr|sr)\.?$/i, ''));
}

/** The name as an answer line gives it, keeping a "Jr.": Frank Sinatra Jr.'s father is asked about, he isn't. */
function answerName (person) {
  return clean(person.name.replace(/\s*\(.*\)$/, ''));
}

/**
 * The last check on one-word keys: a real surname's questions name the whole
 * person often (Gibbs 6%, Mozart 30%), while a word that is mostly something
 * else almost never does (Vandana Shiva 1%, the god Shiva the rest). A key in
 * 20 or more questions whose whole name, or first and last name, is in under
 * 2% of them is counted by the whole name instead: Pierre Puget's "Puget" is
 * mostly Puget Sound.
 */
export async function checkKeys (people, counts) {
  const suspects = people.filter(person => FIXES[person.id]?.key === undefined && !person.key.includes(' ') &&
    person.key !== wholeName(person) && (counts[person.key] ?? 0) >= 20);
  const anchors = person => {
    const whole = wholeName(person);
    const words = whole.split(/\s+/);
    return words.length > 2 ? [whole, `${words[0]} ${words[words.length - 1]}`] : [whole];
  };
  await countAll(suspects.flatMap(anchors), counts);
  for (const person of suspects) {
    const anchor = Math.max(...anchors(person).map(name => counts[name] ?? 0));
    if (anchor < counts[person.key] / 50) { person.key = wholeName(person); }
  }
}

/** How a key's prefix changes what countAll asks: none counts high school questions. */
const COUNT_KINDS = {
  'lower:': { caseSensitive: 'true' },
  'hard:': { difficulties: HARDER },
  'answer:': { searchType: 'answer', difficulties: `${HIGH_SCHOOL},${HARDER}` }
};

/**
 * High school questions (tossups and bonuses) whose answer or text has the key
 * as a whole word, ignoring case and accents. A key starting "lower:" counts
 * the rest in lowercase only, which tells a word from a name, one starting
 * "hard:" counts college and open questions (difficulty 6-10) instead, and
 * one starting "answer:" counts questions of every level with it in the
 * answer.
 */
async function countAll (keys, counts) {
  const todo = [...new Set(keys)].filter(key => counts[key] === undefined);
  if (!todo.length) { return counts; }
  let done = 0;
  async function worker () {
    while (todo.length) {
      const key = todo.pop();
      const prefix = Object.keys(COUNT_KINDS).find(kind => key.startsWith(kind));
      const params = new URLSearchParams({
        queryString: key.slice(prefix?.length ?? 0),
        caseSensitive: 'false',
        exactPhrase: 'true',
        searchType: 'all',
        questionType: 'all',
        difficulties: HIGH_SCHOOL,
        categories: ACADEMIC,
        maxReturnLength: '1',
        ...COUNT_KINDS[prefix]
      });
      for (let attempt = 1; ; attempt++) {
        try {
          const response = await fetch(`${QBREADER}?${params}`, { headers: { 'User-Agent': AGENT } });
          if (!response.ok) { throw new Error(String(response.status)); }
          const data = await response.json();
          counts[key] = data.tossups.count + data.bonuses.count;
          break;
        } catch (error) {
          if (attempt >= 4) { throw new Error(`qbreader.org, counting "${key}": ${error.message}`); }
          await sleep(3000 * attempt);
        }
      }
      done++;
      if (done % 250 === 0) {
        console.log(`  counted ${done}, ${todo.length} to go`);
        await save('counts.json', counts);
      }
      await sleep(PAUSE);
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker));
  await save('counts.json', counts);
  return counts;
}

// a value as the house style writes it, so lint passes people.js as it is
function literal (value) {
  if (value === null || typeof value === 'number') { return String(value); }
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')}'`;
}

function row (person) {
  return [
    Number(person.id.slice(1)),
    person.name,
    person.description,
    person.born,
    person.died,
    person.nations.join(' '),
    person.loose.join(' '),
    person.fields.join(' '),
    person.movements.join('|'),
    person.hs,
    person.forms.join('|'),
    person.wiki === person.name.replace(/ /g, '_') ? '' : person.wiki,
    person.hint,
    person.key === person.name ? '' : person.key,
    person.hs > 0 ? '' : person.deep ?? 0
  ];
}

async function main () {
  if (process.argv.includes('--refresh')) { await rm(CACHE, { recursive: true, force: true }); }
  await mkdir(CACHE, { recursive: true });
  if (process.argv.includes('--refresh-wikidata')) {
    for (const name of ['candidates.json', 'details.json']) { await rm(new URL(name, CACHE), { force: true }); }
  }

  console.log('Who is in each occupation (Wikidata)');
  let found = await load('candidates.json', null);
  if (!found) {
    found = await candidates();
    await save('candidates.json', found);
  }
  const ids = Object.keys(found);
  console.log(`${ids.length} people`);

  console.log('What Wikidata says about them');
  const known = await details(ids, await load('details.json', {}));

  const people = classifyAll(found, known);
  console.log(`${people.length} with an academic field`);

  console.log('Telling family names from ordinary words (qbreader.org)');
  const counts = await load('counts.json', {});
  assignKeys(people, await englishWords(people, counts));

  console.log('Counting high school questions (qbreader.org)');
  await countAll(people.map(person => person.key), counts);
  await checkKeys(people, counts);
  await countAll(people.map(person => person.key), counts);
  // a famous someone whose name can't be counted keeps every question naming
  // it (Moses, King David: 1 point either way). Anyone else from before 1900 is
  // a deep cut (deep -1: Myron, whose name is also Myron Scholes's); a modern
  // one-name pop star (C418, V) is left out.
  for (const person of people) {
    const uncounted = person.uncountable && person.links < FAMOUS;
    person.hs = uncounted ? 0 : counts[person.key];
    if (uncounted && (person.born === null || person.born < 1900)) { person.deep = -1; }
  }
  // someone in no high school question may still come up in college and open
  // sets (Pierre Puget): a deep cut, worth the most
  console.log('Counting college and open questions for those in no high school one (qbreader.org)');
  const unasked = people.filter(person => !person.hs && !person.uncountable);
  await countAll(unasked.map(person => `hard:${person.key}`), counts);
  for (const person of unasked) { person.deep = counts[`hard:${person.key}`]; }

  console.log('Which actors, singers, and athletes academic questions ask about (qbreader.org)');
  const entertainers = people.filter(person => person.entertainer);
  await countAll(entertainers.map(person => `answer:${answerName(person)}`), counts);
  const stars = new Set(entertainers.filter(person => !keepsEntertainer(person, counts[`answer:${answerName(person)}`])));
  console.log(`  ${entertainers.length - stars.size} of ${entertainers.length} kept`);

  const asked = people.filter(person => !stars.has(person) && isAsked(person));

  console.log('What Wikipedia files them under (DBpedia)');
  const categories = await wikipediaCategories(asked, await load('wikicats.json', {}));
  addCategoryFields(asked, categories);
  addScottish(asked, categories);
  dropBorrowedForms(asked);

  const kept = await writePeople(asked);
  console.log(`${kept} kept: in a high school, college, or open question, or in ${FAMOUS}+ Wikipedias`);
  console.log(`Wrote ${OUT.pathname}`);
}

/**
 * One-word names that are also ordinary words ("Glass", "Born", "Major"), as
 * qbreader shows them: an ordinary word turns up in lowercase in at least a
 * quarter of the questions with it, and a name ("kepler") almost never. The
 * search ignores accents, so Arvo Pärt's "Pärt" is "part" there.
 * @returns {Promise<Set<string>>} the words, as plain() has them
 */
async function englishWords (people, counts) {
  const names = new Set();
  for (const person of people) {
    const { candidate } = nameParts(person);
    if (candidate && !candidate.includes(' ')) { names.add(candidate); }
  }
  await countAll([...names], counts);
  const common = [...names].filter(name => counts[name] >= 20);
  await countAll(common.map(name => `lower:${plain(name)}`), counts);
  return new Set(common.filter(name => counts[`lower:${plain(name)}`] >= counts[name] / 4).map(name => plain(name)));
}

/** Whether a question names someone (`hs`, `deep`), or they're famous enough to count anyway. */
function isAsked (person) {
  return person.hs > 0 || person.deep > 0 || person.deep === -1 || person.links >= FAMOUS;
}

/**
 * The fields Wikipedia's categories name ("19th-century German astronomers",
 * "English dramatists and playwrights"), outside History: rulers and soldiers
 * come from descriptions, where "personnel" and "officers" mean little.
 * @param {string[]} categories
 * @returns {Set<string>} field codes
 */
export function categoryFields (categories) {
  const found = new Set();
  for (const category of categories) {
    const words = plain(category.replace(/_/g, ' ')).split(' ');
    if (words.some(word => CATEGORY_NOT_WORK.has(word))) { continue; }
    for (let n = Math.min(3, words.length); n >= 1; n--) {
      const code = PLURAL_FIELDS.get(words.slice(-n).join(' '));
      if (code) {
        found.add(code);
        break;
      }
    }
  }
  return found;
}

// categories about where someone was from, studied, or belonged, not their work
const CATEGORY_NOT_WORK = new Set(['by', 'from', 'of', 'in', 'to', 'at', 'for', 'with', 'descent', 'fictional', 'alumni', 'people', 'members', 'recipients', 'fellows', 'students', 'winners', 'nominees', 'works', 'burials', 'emigrants', 'immigrants', 'expatriates']);

/** Each field's words as category names put them ("astronomers", "dramatists and playwrights"). */
const PLURALS = new Map([
  ...Object.entries(FIELDS).flatMap(([code, field]) => field.words.flatMap(word => {
    const phrase = plain(word);
    return [phrase + 's', phrase.replace(/y$/, 'ies'), phrase.replace(/man$/, 'men')].filter(plural => plural !== phrase).map(plural => [plural, code]);
  })),
  ['dramatists and playwrights', 'playwright'],
  ['conductors music', 'performer'],
  ['monarchs', 'ruler'],
  ['prime ministers', 'politician']
]);
const PLURAL_FIELDS = new Map([...PLURALS].filter(([, code]) => FIELDS[code].category !== 'History'));

/**
 * Adds the fields that two sources agree on beyond the description's first
 * two: Wikidata's occupations and Wikipedia's categories. Gauss is described
 * as a "German mathematician and physicist", but both call him an astronomer.
 * Such a field counts fully only in a subject the description already gives
 * them; outside it (Democritus the mathematician), or as a performer (Debussy
 * at the piano), it fits loosely: no points, and no penalty. The same goes
 * the other way for a field Wikidata filled in for a general word ("author",
 * "artist", "polymath"): Wikipedia must file them so too, or it fits only
 * loosely (Camus the "author" is a novelist and playwright, not a poet).
 * @param {object[]} people - from classify()
 * @param {Object<string, string[]>} categories - from wikipediaCategories()
 */
export function addCategoryFields (people, categories) {
  for (const person of people) {
    const filed = categoryFields(categories[person.id] ?? []);
    const unconfirmed = filed.size ? (person.filled ?? []).filter(code => !filed.has(code) && FIELDS[code].category !== 'History') : [];
    // never all of them, which would leave someone with no subject
    if (unconfirmed.length && person.fields.some(code => !unconfirmed.includes(code) && FIELDS[code].category !== 'History')) {
      person.fields = person.fields.filter(code => !unconfirmed.includes(code));
      person.loose.push(...unconfirmed.filter(code => !person.loose.includes(code)));
    }
    const subjects = new Set(categoriesOf(person.fields));
    for (const code of person.groupFields ?? []) {
      if (!code || !filed.has(code) || person.fields.includes(code) || person.loose.includes(code)) { continue; }
      if (code !== 'performer' && subjects.has(FIELDS[code].category)) {
        person.fields.push(code);
      } else {
        person.loose.push(code);
      }
    }
    for (const code of [...person.fields]) {
      const wider = FIELDS[code].also;
      if (wider && !person.fields.includes(wider)) { person.fields.push(wider); }
    }
  }
}

/**
 * Adds Scottish to a "British" description where Wikipedia files their work
 * as Scottish ("Scottish chemists"): Thomas Graham, Henry Raeburn, Arthur
 * Balfour.
 * @param {object[]} people - from classify()
 * @param {Object<string, string[]>} categories - from wikipediaCategories()
 */
export function addScottish (people, categories) {
  for (const person of people) {
    if (!person.nations.includes('gb') || person.nations.includes('sct')) { continue; }
    const scottish = (categories[person.id] ?? []).some(category => {
      const words = plain(category.replace(/_/g, ' ')).split(' ');
      if (!words.includes('scottish') || words.some(word => CATEGORY_NOT_WORK.has(word))) { return false; }
      return [1, 2].some(n => PLURALS.has(words.slice(-n).join(' ')));
    });
    if (scottish) {
      person.nations.push('sct');
      person.loose = person.loose.filter(code => code !== 'sct');
    }
  }
}

/**
 * Takes away the one-word other names that are someone else's name in the
 * list: Agatha Christie was born Miller, but "Miller" is Arthur Miller, and
 * Ada Lovelace's "Byron" is her father. Her whole other names still count.
 * @param {object[]} people - from classify()
 */
export function dropBorrowedForms (people) {
  const own = person => new Set([...plain(person.name).split(' '), ...plain(person.label).split(' ')]);
  const named = new Map();
  for (const person of people) {
    for (const word of own(person)) { named.set(word, (named.get(word) ?? 0) + 1); }
  }
  for (const person of people) {
    const mine = own(person);
    person.forms = person.forms.filter(form => {
      const word = plain(form);
      return word.includes(' ') || mine.has(word) || !named.has(word);
    });
  }
}

/** Everyone the build keeps from what Wikidata said, each with the name to count by. */
export function classifyAll (found, known) {
  // a `drop` in fixes.js leaves someone out here too, so their name takes no
  // one else's count (the page drops them either way)
  const people = Object.keys(found).filter(id => !FIXES[id]?.drop).map(id => classify(id, found[id], known[id])).filter(Boolean);
  assignKeys(people);
  return people;
}

/**
 * Writes people.js: everyone counted in a high school question (`hs`) or a
 * college or open one (`deep`), or famous enough to count anyway.
 * @returns {Promise<number>} how many were kept
 */
export async function writePeople (people) {
  const kept = people
    .filter(isAsked)
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const header = `// The name game's people, made by tools/build-name-game.js from Wikidata,
// qbreader.org, and DBpedia on ${new Date().toISOString().slice(0, 10)}. Don't edit by hand: put fixes in fixes.js.
// Each row: Wikidata number, name, description, born, died, nationalities,
// what fits loosely (a citizenship or birthplace, or a field only Wikipedia
// and Wikidata add, which spare a wrong answer its point but don't count),
// fields, movements, high school questions, other names that count, English
// Wikipedia title when it isn't the name,
// "ancient" or "medieval" when the description says so, the name the
// questions were counted by when it isn't the whole name, and for someone in
// no high school question, how many college and open questions name them
// (-1 when a one-word name they share can't be counted).
`;
  const body = kept.map(person => `  [${row(person).map(literal).join(', ')}]`).join(',\n');
  const built = new Date().toISOString().slice(0, 10);
  await writeFile(OUT, `${header}\nexport const BUILT = '${built}';\n\nexport const PEOPLE = [\n${body}\n];\n`);
  return kept.length;
}

// run when called from the command line, not when the tests import it
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
