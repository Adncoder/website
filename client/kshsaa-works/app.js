// The works game's page: the settings, the person in play, and the end screen.
// The rules are game.js; the works are works.js (counted by
// tools/build-works-game.js) with fixes.js laid over them. Nothing is sent
// anywhere: only the settings and who's come up lately are kept, in this
// browser.

import { BUILT, PEOPLE } from './works.js';
import { FIXES } from './fixes.js';
import { cameUp, choices, decode, draw, finish, makeLibrary, newGame, pointsFor, shownTitle, submit, SUBJECTS } from './game.js';
import { plain } from './titles.js';

const SETTINGS = 'kshsaa-works-settings';
const SEEN = 'kshsaa-works-seen';
const SEEN_KEPT = 400;
const ROWS_SHOWN = 25;
const NEVER_SHOWN = 40;

// what to name, where "works" isn't the word for all of it
const ASKED_FOR = {
  Science: 'books, laws, and discoveries',
  'Social Science': 'works and ideas'
};

const people = decode(PEOPLE, FIXES);
const library = makeLibrary(people);

let game = null;
let clock = null; // { total, left, timer }

const $ = id => document.getElementById(id);

function read (key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save (key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const saveSettings = () => save(SETTINGS, { subject: $('subject').value, level: $('level').value, timer: $('timer').value });

function option (value, text) {
  const element = document.createElement('option');
  element.value = value;
  if (text) { element.textContent = text; }
  return element;
}

function fillSettings () {
  for (const subject of SUBJECTS) { $('subject').append(option(subject, subject)); }
  const saved = read(SETTINGS, {});
  for (const id of ['subject', 'level', 'timer']) {
    if (saved[id] !== undefined && [...$(id).options].some(o => o.value === saved[id])) { $(id).value = saved[id]; }
  }
  $('people').append(...people.map(person => person.name).sort((a, b) => a.localeCompare(b)).map(name => option(name)));
  const works = people.reduce((sum, person) => sum + person.works.length, 0);
  $('data-note').textContent = `${works.toLocaleString()} works by ${people.length.toLocaleString()} people, counted ${BUILT}.`;
}

// the clock

function stopClock () {
  if (clock?.timer) { clearInterval(clock.timer); }
  clock = null;
  $('clock-wrap').hidden = true;
  $('clockbar').hidden = true;
}

function showClock () {
  const minutes = Math.floor(clock.left / 60);
  $('clock').textContent = `${minutes}:${String(clock.left % 60).padStart(2, '0')}`;
  $('clock').classList.toggle('over', clock.left === 0);
  $('clockbar').classList.toggle('over', clock.left === 0);
  $('clockbar').firstElementChild.style.width = `${100 * clock.left / clock.total}%`;
}

function startClock () {
  stopClock();
  const total = Number($('timer').value);
  if (!total) { return; }
  clock = { total, left: total, timer: null };
  $('clock-wrap').hidden = false;
  $('clockbar').hidden = false;
  showClock();
  clock.timer = setInterval(() => {
    clock.left = Math.max(0, clock.left - 1);
    showClock();
    if (clock.left === 0) { onFinish(); }
  }, 1000);
}

// playing

const count = (n, what) => `${n.toLocaleString()} ${what}${n === 1 ? '' : 's'}`;

function say (tone, text, small = '') {
  const feedback = $('feedback');
  feedback.className = `feedback ${tone}`;
  feedback.replaceChildren(text);
  if (small) {
    const note = document.createElement('small');
    note.textContent = ` ${small}`;
    feedback.append(note);
  }
}

function showFound () {
  const list = $('found');
  list.replaceChildren();
  for (const [i, points] of game.found) {
    const item = document.createElement('li');
    item.textContent = shownTitle(game.person.works[i]).title;
    const score = document.createElement('b');
    score.textContent = `+${points}`;
    item.append(score);
    list.append(item);
  }
  const asked = game.person.works.filter(cameUp).length;
  const named = [...game.found.keys()].filter(i => cameUp(game.person.works[i])).length;
  const have = document.createElement('strong');
  have.textContent = `${named} of ${asked}`;
  const extra = game.found.size - named;
  $('target').replaceChildren(`Name their ${ASKED_FOR[game.person.subject] ?? 'works'}. You have `, have, extra ? `, plus ${extra} never asked.` : '.');
  $('score').textContent = String(game.score);
}

function play (person) {
  stopClock();
  game = newGame(person);
  save(SEEN, [...read(SEEN, []).filter(name => name !== person.name), person.name].slice(-SEEN_KEPT));
  $('subject-note').textContent = person.subject;
  $('name').textContent = person.name;
  $('who').textContent = person.who;
  $('play').hidden = false;
  $('end').hidden = true;
  $('finish').hidden = false;
  $('next').hidden = true;
  $('again').hidden = true;
  $('copy-link').disabled = false;
  $('pick').value = '';
  $('pick-note').textContent = '';
  $('title').value = '';
  say('', '');
  showFound();
  startClock();
  $('title').focus();
  if (window.location.hash) { window.history.replaceState(null, '', window.location.pathname); }
}

function nextPerson () {
  saveSettings();
  const from = choices(people, { subject: $('subject').value, wellKnown: $('level').value === 'known' });
  const i = draw(people, from, Math.random, read(SEEN, []));
  if (i !== null) { play(people[i]); }
}

function onPick (event) {
  event.preventDefault();
  const typed = plain($('pick').value);
  if (!typed) { return; }
  const matches = people.filter(person => plain(person.name) === typed);
  if (!matches.length) { matches.push(...people.filter(person => plain(person.name).split(' ').pop() === typed)); }
  if (!matches.length) { matches.push(...people.filter(person => plain(person.name).includes(typed))); }
  if (matches.length === 1) {
    play(matches[0]);
  } else {
    $('pick-note').textContent = matches.length ? 'More than one person fits: pick from the list.' : 'Nobody by that name is in the game.';
  }
}

function onTitle (event) {
  event.preventDefault();
  if (!game || game.over) { return; }
  const result = submit(game, library, $('title').value);
  const work = result.work === undefined ? null : game.person.works[result.work];
  const { title, other } = work ? shownTitle(work) : {};
  if (result.kind === 'right') {
    say('good', `✓ ${title}${other ? ` (${other})` : ''} +${result.points}`, work.questions
      ? `${count(work.questions, 'high school question')}.`
      : work.deep
        ? `A deep cut: only in college and open questions (${work.deep.toLocaleString()}).`
        : 'No question has used it yet.');
  } else if (result.kind === 'repeat') {
    say('note', `You already have ${title}.`);
  } else if (result.kind === 'which') {
    say('note', `“${result.text}” is only part of a title.`, 'Type more of it.');
  } else if (result.kind === 'wrong') {
    say('bad', `✗ “${result.text}” is by ${result.owners.map(owner => owner.name).join(' or ')}. −1`);
  } else if (result.kind === 'unknown') {
    say('note', `“${result.text}” isn't on the list.`, 'No points, no penalty: it may just be missing.');
  }
  // a title that needs more typed stays in the box
  if (result.kind !== 'which') { $('title').value = ''; }
  showFound();
}

// the end

function link (href, text) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

const wikipedia = article => `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}`;

// its high school questions, or for a deep cut its college and open ones, by
// the name they use unless that's a plain word (Schubert's "Great")
function questionsLink (work) {
  const url = new URL('https://www.qbreader.org/db');
  url.searchParams.set('q', work.called && !work.strict.includes(work.called) ? work.called : work.title);
  url.searchParams.set('exactPhrase', 'true');
  url.searchParams.set('difficulties', work.questions ? '2,3,4,5' : '6,7,8,9,10');
  return link(url.href, work.questions ? work.questions.toLocaleString() : `${work.deep.toLocaleString()} college`);
}

// a work's title, linked to its article, with its other name after it
function titleOf (work) {
  const { title, other } = shownTitle(work);
  const span = document.createElement('span');
  span.append(work.wiki ? link(wikipedia(work.wiki), title) : title);
  if (other) {
    const small = document.createElement('span');
    small.className = 'other';
    small.textContent = ` ${other}`;
    span.append(small);
  }
  return span;
}

function cell (content, className = '') {
  const td = document.createElement('td');
  if (className) { td.className = className; }
  td.append(content);
  return td;
}

function moreButton (text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ghost more';
  button.textContent = text;
  button.addEventListener('click', () => {
    button.remove();
    onClick();
  });
  return button;
}

function worksTable () {
  const table = document.createElement('table');
  table.className = 'works';
  const header = document.createElement('tr');
  for (const [text, className] of [['', ''], ['Work', ''], ['Points', 'num'], ['Questions', 'num']]) {
    const th = document.createElement('th');
    th.textContent = text;
    if (className) { th.className = className; }
    header.append(th);
  }
  table.append(header);
  const rows = [];
  game.person.works.forEach((work, i) => {
    if (!cameUp(work)) { return; }
    const got = game.found.has(i);
    const tr = document.createElement('tr');
    tr.className = got ? 'got' : 'missed';
    tr.append(
      cell(got ? '✓' : '–'),
      cell(titleOf(work)),
      cell(String(pointsFor(work)), 'num'),
      cell(questionsLink(work), 'num')
    );
    rows.push(tr);
  });
  table.append(...rows.slice(0, ROWS_SHOWN));
  if (rows.length <= ROWS_SHOWN) { return [table]; }
  return [table, moreButton(`Show all ${rows.length}`, () => table.append(...rows.slice(ROWS_SHOWN)))];
}

// works no question has used, in one paragraph, with the ones named in bold
function neverAsked () {
  const works = game.person.works.map((work, i) => ({ work, got: game.found.has(i) })).filter(({ work }) => !cameUp(work));
  if (!works.length) { return []; }
  works.sort((a, b) => b.got - a.got);
  const heading = document.createElement('h2');
  heading.textContent = `Never asked (${works.length.toLocaleString()}, 1 point each)`;
  const paragraph = document.createElement('p');
  paragraph.className = 'never';
  const add = list => list.forEach(({ work, got }) => {
    if (paragraph.childNodes.length) { paragraph.append(' · '); }
    const { title } = shownTitle(work);
    const element = document.createElement(got ? 'b' : 'span');
    element.textContent = got ? `✓ ${title}` : title;
    paragraph.append(element);
  });
  add(works.slice(0, NEVER_SHOWN));
  if (works.length <= NEVER_SHOWN) { return [heading, paragraph]; }
  return [heading, paragraph, moreButton(`Show all ${works.length.toLocaleString()}`, () => add(works.slice(NEVER_SHOWN)))];
}

function listOf (title, items) {
  if (!items.length) { return []; }
  const heading = document.createElement('h2');
  heading.textContent = title;
  const list = document.createElement('ul');
  for (const text of items) {
    const item = document.createElement('li');
    item.textContent = text;
    list.append(item);
  }
  return [heading, list];
}

function onFinish () {
  if (!game || game.over) { return; }
  stopClock();
  finish(game);
  const asked = game.person.works.filter(cameUp);
  const named = [...game.found.keys()].filter(i => cameUp(game.person.works[i])).length;
  const most = asked.reduce((sum, work) => sum + pointsFor(work), 0);
  $('play').hidden = true;
  $('end').hidden = false;
  $('finish').hidden = true;
  $('next').hidden = false;
  $('again').hidden = false;
  $('score').textContent = String(game.score);
  $('summary').textContent = `You scored ${game.score} of ${most.toLocaleString()}, naming ${named} of the ${count(asked.length, 'work')} that ${asked.length === 1 ? 'has' : 'have'} come up.`;
  $('table').replaceChildren(...worksTable());
  $('lists').replaceChildren(
    ...listOf('Someone else’s (−1 each)', game.wrong.map(entry => `${entry.text}: ${entry.owners.map(owner => owner.name).join(' or ')}`)),
    ...listOf('Not on the list (no points, no penalty)', game.unknown.map(entry => entry.text)),
    ...neverAsked()
  );
  $('next').focus({ preventScroll: true });
}

// links

/** The person a shared link names (#person=...), if they're in the game. */
function sharedPerson () {
  const name = new URLSearchParams(window.location.hash.slice(1)).get('person');
  return name ? people.find(person => plain(person.name) === plain(name)) ?? null : null;
}

async function copyLink () {
  if (!game) { return; }
  const url = `${window.location.origin}${window.location.pathname}#person=${encodeURIComponent(game.person.name)}`;
  try {
    await navigator.clipboard.writeText(url);
    $('copy-link').textContent = 'Copied: anyone with it plays this person';
  } catch {
    window.prompt('Copy this link:', url);
  }
  setTimeout(() => { $('copy-link').textContent = 'Copy a link to this round'; }, 2500);
}

$('title-form').addEventListener('submit', onTitle);
$('pick-form').addEventListener('submit', onPick);
$('finish').addEventListener('click', onFinish);
$('next').addEventListener('click', nextPerson);
$('draw').addEventListener('click', nextPerson);
$('again').addEventListener('click', () => play(game.person));
$('copy-link').addEventListener('click', copyLink);
for (const id of ['subject', 'level', 'timer']) { $(id).addEventListener('change', saveSettings); }
// a link pasted into a tab already on this page changes only the hash
window.addEventListener('hashchange', () => {
  const person = sharedPerson();
  if (person) { play(person); }
});

fillSettings();
$('draw').disabled = false;
const shared = sharedPerson();
if (shared) {
  play(shared);
} else {
  nextPerson();
}
