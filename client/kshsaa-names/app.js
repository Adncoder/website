// The name game's page: the round settings, the round in play, and the end
// screen. The rules are game.js; the people are people.js (built by
// tools/build-name-game.js) with fixes.js laid over them. Nothing is sent
// anywhere: only the settings are kept, in this browser.

import { BUILT, PEOPLE } from './people.js';
import { FIXES } from './fixes.js';
import { CATEGORIES } from './vocab.js';
import {
  adjectivesAt, decode, finish, fittingAt, labelOf, makeAdjectives, makeIndex, makeRound, newGame,
  nextAdjective, rarity, roundCode, roundFromCode, sortNames, submit, whoWas, yearsOf
} from './game.js';

const SETTINGS = 'kshsaa-names-settings';
const ROWS_SHOWN = 25;

const people = decode(PEOPLE, FIXES);
const index = makeIndex(people);
const adjectives = makeAdjectives(people);
const eras = adjectives.filter(a => a.type === 'era');
const nations = adjectives.filter(a => a.type === 'nation');

let game = null;
let fitting = []; // everyone who fits the stage in play
let clock = null; // { total, left, timer }

const $ = id => document.getElementById(id);

function readSettings () {
  try {
    return JSON.parse(window.localStorage.getItem(SETTINGS)) ?? {};
  } catch {
    return {};
  }
}

function saveSettings () {
  try {
    window.localStorage.setItem(SETTINGS, JSON.stringify({
      subject: $('subject').value,
      era: $('start-era').value,
      nation: $('start-nation').value,
      timer: $('timer').value
    }));
  } catch {}
}

function option (value, text) {
  const element = document.createElement('option');
  element.value = value;
  element.textContent = text;
  return element;
}

function eraOrder (a, b) {
  // Ancient before the centuries BC, Medieval where it begins, after the 4th century
  const rank = value => (value === 'ancient' ? -100 : value === 'medieval' ? 4.5 : value);
  return rank(a.value) - rank(b.value);
}

function fillSettings () {
  for (const category of CATEGORIES) { $('subject').append(option(category, category)); }
  for (const era of [...eras].sort(eraOrder)) { $('start-era').append(option(String(era.value), labelOf(era))); }
  for (const nation of [...nations].sort((a, b) => labelOf(a).localeCompare(labelOf(b)))) {
    $('start-nation').append(option(nation.value, labelOf(nation)));
  }
  const saved = readSettings();
  for (const [id, key] of [['subject', 'subject'], ['start-era', 'era'], ['start-nation', 'nation'], ['timer', 'timer']]) {
    if (saved[key] !== undefined && [...$(id).options].some(o => o.value === saved[key])) { $(id).value = saved[key]; }
  }
  const asked = people.filter(person => person.questions > 0).length;
  const deep = people.filter(person => !person.questions && person.deep).length;
  $('data-note').textContent = `${people.length.toLocaleString()} people from Wikidata as of ${BUILT}: ${asked.toLocaleString()} in qbreader.org's high school questions (difficulty 2 to 5), and ${deep.toLocaleString()} deep cuts, only in college and open ones.`;
}

function chip (adjective, isNew) {
  const element = document.createElement('span');
  element.className = isNew ? 'adj new' : 'adj';
  element.textContent = labelOf(adjective);
  return element;
}

function showChips (container, stages, newest) {
  container.replaceChildren();
  stages.forEach((stage, i) => {
    if (i > 0) {
      const plus = document.createElement('span');
      plus.className = 'plus';
      plus.textContent = '+';
      container.append(plus);
    }
    for (const adjective of stage) { container.append(chip(adjective, i === newest)); }
  });
}

function stopClock () {
  if (clock?.timer) { clearInterval(clock.timer); }
  clock = null;
  $('clock-wrap').hidden = true;
  $('clockbar').hidden = true;
}

function showClock () {
  const minutes = Math.floor(clock.left / 60);
  const seconds = String(clock.left % 60).padStart(2, '0');
  $('clock').textContent = `${minutes}:${seconds}`;
  $('clock').classList.toggle('over', clock.left === 0);
  $('clockbar').classList.toggle('over', clock.left === 0);
  $('clockbar').firstElementChild.style.width = `${100 * clock.left / clock.total}%`;
}

function startClock () {
  stopClock();
  const total = Number($('timer').value);
  if (!total || game?.phase !== 'add') { return; }
  clock = { total, left: total, timer: null };
  $('clock-wrap').hidden = false;
  $('clockbar').hidden = false;
  showClock();
  clock.timer = setInterval(() => {
    clock.left = Math.max(0, clock.left - 1);
    showClock();
    if (clock.left === 0) {
      clearInterval(clock.timer);
      clock.timer = null;
      $('name-input').disabled = true;
      say('note', "Time's up.", game.stage < game.round.stages.length - 1 ? 'Go on to the next adjective.' : 'Finish to see everyone.');
    }
  }, 1000);
}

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

function showMine () {
  const list = $('mine');
  list.replaceChildren();
  for (const entry of game.mine) {
    const item = document.createElement('li');
    item.textContent = game.people[entry.person].name;
    const points = document.createElement('b');
    points.textContent = `+${entry.points}`;
    item.append(points);
    list.append(item);
  }
  $('target').replaceChildren('Name everyone who fits all of these. You have ');
  const have = document.createElement('strong');
  have.textContent = `${game.mine.length} of ${fitting.length}`;
  $('target').append(have, '.');
}

function showSorted () {
  const list = $('sorted');
  list.replaceChildren();
  list.hidden = !game.sorted?.length;
  for (const result of game.sorted ?? []) {
    const item = document.createElement('li');
    item.className = result.outcome;
    const name = game.people[result.person].name;
    item.textContent = {
      kept: `✓ ${name} still fits: +1`,
      wrong: `✗ ${result.why}. Doesn't fit: −1`,
      dropped: `↓ ${name} still fit: dropped for good`,
      out: `· ${result.why}. Rightly left out`
    }[result.outcome];
    list.append(item);
  }
}

function showTicks () {
  const ticks = $('ticks');
  ticks.replaceChildren();
  for (const entry of game.mine) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.person = String(entry.person);
    label.append(box, game.people[entry.person].name);
    ticks.append(label);
  }
  const newest = game.round.stages[game.stage];
  $('sort-adjective').textContent = newest.map(labelOf).join(', ');
}

function render () {
  const last = game.round.stages.length - 1;
  $('play').hidden = false;
  $('end').hidden = true;
  $('stage-note').textContent = `Step ${game.stage + 1} of ${last + 1}`;
  $('score').textContent = String(game.score);
  showChips($('chips'), game.round.stages.slice(0, game.stage + 1), game.stage);
  $('sort-panel').hidden = game.phase !== 'sort';
  $('add-panel').hidden = game.phase !== 'add';
  $('buttons').hidden = false;
  $('next').hidden = game.stage >= last || game.phase === 'sort';
  $('finish').hidden = game.stage < last || game.phase === 'sort';
  if (game.phase === 'sort') {
    showTicks();
    $('target').textContent = '';
  } else {
    showMine();
  }
  showSorted();
  $('copy-link').disabled = false;
}

function startRound (round) {
  stopClock();
  game = newGame(round, people);
  fitting = fittingAt(game);
  $('name-input').disabled = false;
  $('name-input').value = '';
  say('', '');
  render();
  startClock();
  $('name-input').focus();
  if (window.location.hash) { window.history.replaceState(null, '', window.location.pathname); }
}

function newRound () {
  saveSettings();
  const starts = [];
  const era = eras.find(a => String(a.value) === $('start-era').value);
  const nation = nations.find(a => a.value === $('start-nation').value);
  if (era) { starts.push(era); }
  if (nation) { starts.push(nation); }
  const round = makeRound(people, adjectives, Math.random, { category: $('subject').value || undefined, starts });
  if (!round) {
    stopClock();
    $('play').hidden = false;
    $('end').hidden = true;
    $('chips').replaceChildren();
    $('target').textContent = '';
    $('sort-panel').hidden = true;
    $('add-panel').hidden = true;
    $('sorted').hidden = true;
    $('buttons').hidden = true;
    $('stage-note').textContent = 'No round narrows down well from those choices. Try another subject, era, or nationality, or leave one to the game.';
    return;
  }
  startRound(round);
}

function onName (event) {
  event.preventDefault();
  const input = $('name-input');
  const result = submit(game, index, input.value);
  input.value = '';
  const person = result.person === undefined ? null : game.people[result.person];
  if (result.kind === 'right') {
    const plural = (n, what) => `${n.toLocaleString()} ${what}${n === 1 ? '' : 's'}`;
    const count = person.questions || !person.deep
      ? `${plural(person.questions, 'high school question')}.`
      : person.deep < 0
        ? 'A deep cut: a name others share, so their questions can\'t be counted.'
        : `A deep cut: only in college and open questions (${person.deep.toLocaleString()}).`;
    say('good', `✓ ${person.name} +${result.points}`, count);
  } else if (result.kind === 'wrong') {
    say('bad', `✗ ${result.why}. −1`);
  } else if (result.kind === 'loose') {
    say('note', `${result.why}.`, 'No points, no penalty.');
  } else if (result.kind === 'unknown') {
    say('note', `“${result.text}” isn't on the list.`, 'No points, no penalty: it may just be missing.');
  } else if (result.kind === 'repeat') {
    const dropped = game.dropped.some(entry => entry.person === result.person);
    const wrong = game.wrong.some(entry => entry.person === result.person);
    say('note', dropped ? `You dropped ${person.name} earlier.` : wrong ? `${person.name} already counted as wrong.` : `You already have ${person.name}.`);
  }
  $('score').textContent = String(game.score);
  showMine();
}

function onCheck () {
  const ticked = new Set([...$('ticks').querySelectorAll('input:checked')].map(box => Number(box.dataset.person)));
  sortNames(game, ticked);
  say('', '');
  render();
  startClock();
  $('name-input').disabled = false;
  $('name-input').focus();
}

function onNext () {
  stopClock();
  nextAdjective(game);
  fitting = fittingAt(game);
  $('name-input').disabled = false;
  say('', '');
  render();
  if (game.phase === 'add') {
    startClock();
    $('name-input').focus();
  }
}

function link (href, text) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

// their high school questions, or for a deep cut their college and open ones
function questionsLink (person) {
  if (person.deep < 0) {
    const unknown = document.createElement('span');
    unknown.textContent = '?';
    unknown.title = 'A one-word name other people share, so it can\'t be counted';
    return unknown;
  }
  const deep = !person.questions && person.deep > 0;
  const url = new URL('https://www.qbreader.org/db');
  url.searchParams.set('q', person.key);
  url.searchParams.set('exactPhrase', 'true');
  url.searchParams.set('difficulties', deep ? '6,7,8,9,10' : '2,3,4,5');
  return link(url.href, deep ? `${person.deep.toLocaleString()} college` : person.questions.toLocaleString());
}

function cell (content, className = '') {
  const td = document.createElement('td');
  if (className) { td.className = className; }
  td.append(content);
  return td;
}

function stageTable (stage) {
  const found = fittingAt(game, stage);
  const wrapper = document.createElement('div');
  const head = document.createElement('div');
  head.className = 'stage-head';
  for (const adjective of adjectivesAt(game, stage)) { head.append(chip(adjective, false)); }
  const got = found.filter(i => game.named.has(i)).length;
  head.append(`${found.length} ${found.length === 1 ? 'person' : 'people'}; you named ${got}`);
  wrapper.append(head);

  const table = document.createElement('table');
  table.className = 'everyone';
  const header = document.createElement('tr');
  for (const [text, className] of [['', ''], ['Name', ''], ['Who', 'who-col'], ['Points', 'num'], ['Questions', 'num']]) {
    const th = document.createElement('th');
    th.textContent = text;
    if (className) { th.className = className; }
    header.append(th);
  }
  table.append(header);
  const rows = found.map(i => {
    const person = game.people[i];
    const tr = document.createElement('tr');
    tr.className = game.named.has(i) ? 'got' : 'missed';
    const name = document.createElement('span');
    name.append(link(`https://en.wikipedia.org/wiki/${encodeURIComponent(person.wiki)}`, person.name));
    const years = yearsOf(person);
    if (years) {
      const small = document.createElement('span');
      small.className = 'who';
      small.textContent = ` ${years}`;
      name.append(small);
    }
    const who = document.createElement('span');
    who.className = 'who';
    who.textContent = whoWas(person);
    tr.append(cell(game.named.has(i) ? '✓' : '–'), cell(name), cell(who, 'who-col'), cell(String(rarity(person.questions, person.deep)), 'num'), cell(questionsLink(person), 'num'));
    return tr;
  });
  table.append(...rows.slice(0, ROWS_SHOWN));
  wrapper.append(table);
  if (rows.length > ROWS_SHOWN) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ghost more';
    more.textContent = `Show all ${rows.length}`;
    more.addEventListener('click', () => {
      table.append(...rows.slice(ROWS_SHOWN));
      more.remove();
    });
    wrapper.append(more);
  }
  return wrapper;
}

function listOf (title, items) {
  if (!items.length) { return []; }
  const heading = document.createElement('h3');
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
  stopClock();
  finish(game);
  $('play').hidden = true;
  $('end').hidden = false;
  const named = game.named.size;
  $('summary').textContent = `You scored ${game.score}, naming ${named} ${named === 1 ? 'person' : 'people'}. Everyone who fit each adjective, the most-asked first:`;
  const stages = $('stages');
  stages.replaceChildren();
  for (let stage = 0; stage < game.round.stages.length; stage++) { stages.append(stageTable(stage)); }
  $('lists').replaceChildren(
    ...listOf("Didn't fit (−1 each)", game.wrong.map(entry => entry.why)),
    ...listOf('Fit loosely (no points, no penalty)', game.unsure.map(entry => entry.why)),
    ...listOf('Not on the list (no points, no penalty)', game.unknown.map(entry => entry.text))
  );
  $('end').scrollIntoView({ block: 'start' });
}

/** The round a shared link names (#round=...), if it names one this list has. */
function sharedRound () {
  const code = new URLSearchParams(window.location.hash.slice(1)).get('round');
  return code ? roundFromCode(code, adjectives) : null;
}

async function copyLink () {
  if (!game) { return; }
  const url = `${window.location.origin}${window.location.pathname}#round=${encodeURIComponent(roundCode(game.round))}`;
  try {
    await navigator.clipboard.writeText(url);
    $('copy-link').textContent = 'Copied: anyone with it plays this round';
  } catch {
    window.prompt('Copy this link:', url);
  }
  setTimeout(() => { $('copy-link').textContent = 'Copy a link to this round'; }, 2500);
}

$('name-form').addEventListener('submit', onName);
$('check').addEventListener('click', onCheck);
$('next').addEventListener('click', onNext);
$('finish').addEventListener('click', onFinish);
$('show-all').addEventListener('click', onFinish);
$('new-round').addEventListener('click', newRound);
$('again').addEventListener('click', newRound);
$('replay').addEventListener('click', () => startRound(game.round));
$('copy-link').addEventListener('click', copyLink);
for (const id of ['subject', 'start-era', 'start-nation', 'timer']) { $(id).addEventListener('change', saveSettings); }
// a link pasted into a tab already on this page changes only the hash
window.addEventListener('hashchange', () => {
  const round = sharedRound();
  if (round) { startRound(round); }
});

fillSettings();
$('new-round').disabled = false;
const shared = sharedRound();
if (shared) {
  startRound(shared);
} else {
  newRound();
}
