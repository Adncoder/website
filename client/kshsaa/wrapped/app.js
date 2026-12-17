/* global Blob, Option, requestAnimationFrame, cancelAnimationFrame */
// The Wrapped page (/kshsaa-wrapped): signs in, loads the numbers, and shows
// the cards one at a time, to click through, play for a screen recording, or
// save as 1920x1080 PNGs or a slideshow file for the banquet. Seniors write
// their statements here.

import { cardsOf } from './cards.js';
import { drawCard, H, W } from './draw.js';
import { slidesOf } from './slides.js';
import { zipOf } from './zip.js';

const $ = id => document.getElementById(id);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
// how long a card takes to come in, and how long each shows when playing
const COME_IN = 1600;
const SHOW = 6000;
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
// a statement fits on its card (the server holds to this too)
const STATEMENT_MAX = 400;

let data = null;
let cards = [];
let at = 0;
let shownAt = 0;
let playing = false;
let frame = 0;
let saving = false;

// ---------- sign-in and loading ----------

// either password opens Wrapped; the other Stats tabs need the stats one
function show (role) {
  $('login').classList.toggle('d-none', Boolean(role));
  $('app').classList.toggle('d-none', !role);
  for (const tab of document.querySelectorAll('.stats-only')) tab.classList.toggle('d-none', role !== 'stats');
  if (role) load();
}
fetch('/kshsaa-stats/me').then(r => r.json()).then(d => show(d.role), () => show(null));
$('loginBtn').onclick = async () => {
  const r = await fetch('/kshsaa-stats/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('pw').value })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { $('loginErr').textContent = d.error || 'failed'; return; }
  show(d.role);
};
$('pw').onkeydown = e => { if (e.key === 'Enter') $('loginBtn').click(); };

function message (text) {
  $('msg').textContent = text;
  $('msg').classList.toggle('d-none', !text);
}

async function load (year) {
  stop();
  message('Loading…');
  try {
    const r = await fetch('/kshsaa-wrapped/data' + (year ? '?year=' + encodeURIComponent(year) : ''));
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.error || r.statusText);
    data = d;
  } catch (e) {
    message('Could not load the numbers: ' + e.message);
    return;
  }
  const select = $('year');
  select.replaceChildren(...data.years.map(y => new Option(y.slice(0, 4) + '–' + y.slice(5), y, false, y === data.year)));
  select.classList.toggle('d-none', data.years.length < 2);
  deck();
  statements();
  if (document.fonts) await document.fonts.ready;
  message('');
  go(0);
}

// the cards for the numbers loaded, and a progress bar for each
function deck () {
  cards = cardsOf(data);
  $('bars').replaceChildren(...cards.map(() => {
    const bar = document.createElement('span');
    bar.append(document.createElement('i'));
    return bar;
  }));
}
$('year').onchange = e => load(e.target.value);

// ---------- the deck ----------

// the card's words, for screen readers
function wordsOf (card) {
  const words = [];
  const walk = v => {
    if (v == null || v === false || v === '') return;
    if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (!['layout', 'theme', 'art', 'name', 'file', 'accent', 'count'].includes(k)) walk(x); });
    else words.push(typeof v === 'number' ? v.toLocaleString('en-US') : String(v));
  };
  walk(card);
  return words.map(w => (/[.!?…]$/.test(w) ? w : w + '.')).join(' ');
}

function go (i) {
  if (!cards.length) return;
  at = Math.max(0, Math.min(cards.length - 1, i));
  shownAt = performance.now();
  $('count').textContent = (at + 1) + ' / ' + cards.length;
  canvas.setAttribute('aria-label', wordsOf(cards[at]));
  run();
}

function run () {
  cancelAnimationFrame(frame);
  const step = now => {
    const since = now - shownAt;
    drawCard(ctx, cards[at], still.matches ? 1 : Math.min(1, since / COME_IN));
    progress(since);
    if (playing && since >= SHOW) {
      if (at < cards.length - 1) { go(at + 1); return; }
      stop();
    }
    if (playing || since < COME_IN) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function progress (since) {
  [...$('bars').children].forEach((bar, i) => {
    bar.firstChild.style.width = i < at ? '100%' : i > at ? '0' : (playing ? Math.min(100, since / SHOW * 100) : 100) + '%';
  });
}

function play () {
  if (!cards.length) return;
  playing = true;
  $('play').textContent = 'Pause';
  $('stage').classList.add('playing');
  go(at === cards.length - 1 ? 0 : at);
}

function stop () {
  playing = false;
  $('play').textContent = 'Play';
  $('stage').classList.remove('playing');
  if (cards.length) progress(0);
}

function full () {
  if (document.fullscreenElement) document.exitFullscreen();
  else $('stage').requestFullscreen?.().catch(() => {});
}
document.addEventListener('fullscreenchange', () => {
  $('full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
});

// ---------- saving ----------

function pngOf (card) {
  const sheet = document.createElement('canvas');
  sheet.width = W;
  sheet.height = H;
  drawCard(sheet.getContext('2d'), card, 1);
  return new Promise((resolve, reject) => sheet.toBlob(b => (b ? resolve(b) : reject(new Error('the browser made no image'))), 'image/png'));
}

function download (blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function whileSaving (work) {
  if (!cards.length || saving) return;
  saving = true;
  $('saveMsg').textContent = '';
  try {
    await work();
  } catch (e) {
    $('saveMsg').textContent = 'Could not save: ' + e.message;
  } finally {
    saving = false;
  }
}

const saveOne = () => whileSaving(async () => download(await pngOf(cards[at]), cards[at].file));

// every card as PNG bytes, counting them off on the button
async function everyCard (button) {
  const label = button.textContent;
  button.disabled = true;
  try {
    const out = [];
    for (let i = 0; i < cards.length; i++) {
      button.textContent = 'Saving ' + (i + 1) + ' of ' + cards.length + '…';
      out.push(new Uint8Array(await (await pngOf(cards[i])).arrayBuffer()));
    }
    return out;
  } finally {
    button.textContent = label;
    button.disabled = false;
  }
}

const nameOf = kind => 'scholars-bowl-wrapped-' + data.year + '.' + kind;

const saveAll = () => whileSaving(async () => {
  const pngs = await everyCard($('saveAll'));
  download(new Blob([zipOf(pngs.map((bytes, i) => ({ name: cards[i].file, bytes })))], { type: 'application/zip' }), nameOf('zip'));
});

// one card a slide, for Google Slides, PowerPoint, or Keynote
const saveSlides = () => whileSaving(async () => {
  const pngs = await everyCard($('saveSlides'));
  const files = slidesOf(pngs.map((png, i) => ({ png, alt: wordsOf(cards[i]) })), { title: cards[0].footer });
  download(new Blob([zipOf(files)], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), nameOf('pptx'));
});

// ---------- senior statements ----------

// a box for each senior, this school year only
function statements () {
  const open = data.year === data.current && data.seniors.length > 0;
  $('saidBox').classList.toggle('d-none', !open);
  if (!open) return;
  $('said').replaceChildren(...data.seniors.map((senior, i) => {
    const row = document.createElement('div');
    row.className = 'said mb-3';
    const label = document.createElement('label');
    label.className = 'form-label mb-1';
    label.htmlFor = 'said' + i;
    label.textContent = senior.name;
    const text = document.createElement('textarea');
    text.className = 'form-control';
    text.id = 'said' + i;
    text.rows = 2;
    text.maxLength = STATEMENT_MAX;
    text.value = senior.statement || '';
    const foot = document.createElement('div');
    foot.className = 'd-flex align-items-center gap-2 mt-1';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn btn-outline-primary btn-sm';
    save.textContent = 'Save';
    save.setAttribute('aria-label', 'Save ' + senior.name + '’s statement');
    const status = document.createElement('span');
    status.className = 'status';
    status.setAttribute('role', 'status');
    const left = () => { status.textContent = text.value.length + ' / ' + STATEMENT_MAX; };
    text.oninput = left;
    left();
    save.onclick = () => saveStatement(senior, text, save, status);
    foot.append(save, status);
    row.append(label, text, foot);
    return row;
  }));
}

async function saveStatement (senior, text, save, status) {
  save.disabled = true;
  status.textContent = 'Saving…';
  try {
    const r = await fetch('/kshsaa-wrapped/statement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: data.year, name: senior.name, statement: text.value })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    senior.statement = d.statement;
    text.value = d.statement;
    status.textContent = d.statement ? 'Saved' : 'Removed';
    // show the card it made, or the senior's own card if it came off
    stop();
    deck();
    const card = cards.findIndex(c => c.layout === (d.statement ? 'quote' : 'senior') && (c.who || c.title) === senior.name);
    go(card < 0 ? at : card);
  } catch (e) {
    status.textContent = 'Not saved: ' + e.message;
  } finally {
    save.disabled = false;
  }
}

// ---------- controls ----------

$('back').onclick = () => go(at - 1);
$('next').onclick = () => go(at + 1);
$('play').onclick = () => (playing ? stop() : play());
$('full').onclick = full;
$('saveOne').onclick = saveOne;
$('saveAll').onclick = saveAll;
$('saveSlides').onclick = saveSlides;
// a click does not leave a button focused, so Space keeps meaning next
for (const button of document.querySelectorAll('#app button')) button.addEventListener('mousedown', e => e.preventDefault());

$('stage').addEventListener('click', e => {
  const box = $('stage').getBoundingClientRect();
  go(e.clientX - box.left < box.width * 0.3 ? at - 1 : at + 1);
});

document.addEventListener('keydown', e => {
  if ($('app').classList.contains('d-none') || !cards.length || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, select, textarea, button')) return;
  const key = e.key.toLowerCase();
  if (key === 'arrowright' || key === ' ' || key === 'pagedown') go(at + 1);
  else if (key === 'arrowleft' || key === 'pageup') go(at - 1);
  else if (key === 'home') go(0);
  else if (key === 'end') go(cards.length - 1);
  else if (key === 'p') $('play').click();
  else if (key === 'f') full();
  else if (key === 's') saveOne();
  else return;
  e.preventDefault();
});
