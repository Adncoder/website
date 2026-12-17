// Wrapped (/kshsaa-wrapped, a tab under Stats): a school year of the team's
// numbers as full-screen cards for the end-of-year banquet, to click through,
// screen-record, or save as images or a slideshow file. Either password opens
// it, so seniors can add their own statements; the rest of Stats stays
// behind the stats password.
//
// INSTALL: in app.js, below cookieSession like the stats route:
//   import kshsaaWrappedRouter from './routes/kshsaa-wrapped.js';
//   app.use('/kshsaa-wrapped', kshsaaWrappedRouter);
//
// The numbers come from server/kshsaa/wrapped.js and the cards are drawn by
// client/kshsaa/wrapped/; this file reads the database and serves the page.
// Collection: kshsaa_wrapped { _id: year + '|' + lowercased name, year, name,
// statement, updatedAt, by: the role that saved it }, one per senior who wrote one.

import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { qbreader } from '../database/databases.js';
import { tossups } from '../database/qbreader/collections.js';
import { roleOf } from './kshsaa-stats.js';
import { todayKey } from '../server/kshsaa/anki-board.js';
import { schoolYearOf, seniorsIn, wrappedOf, yearDays } from '../server/kshsaa/wrapped.js';
import { KSHSAA_HEAD, kshsaaNav } from '../server/kshsaa/nav.js';

const router = Router();
const games = qbreader.collection('kshsaa_games');
const roster = qbreader.collection('kshsaa_roster');
const ankiPlayers = qbreader.collection('kshsaa_anki_players');
const ankiDays = qbreader.collection('kshsaa_anki_days');
const usage = qbreader.collection('kshsaa_question_usage');
const statements = qbreader.collection('kshsaa_wrapped');

// a statement fits on its card
const STATEMENT_MAX = 400;
const keyOf = name => String(name ?? '').trim().toLowerCase();
const isQuestionId = id => /^[0-9a-f]{24}$/i.test(String(id));
// math answers are numbers, and World Language ones sentences
const NOT_PLAIN = /^(?:math|world language|foreign language)/i;
const plainOf = d => d.alternate_subcategory !== 'Math' && d.category !== 'Other Academic' &&
  !NOT_PLAIN.test(d.kshsaa_category || '') && !/^\s*translation\s*:/i.test(d.answer_sanitized || d.answer || '');

/** Either password: the whole team can see the deck and write the seniors' statements. */
const requireTeam = (req, res, next) => (roleOf(req) ? next() : res.status(401).json({ error: 'not logged in' }));

// Not kept in pageCache: Anki syncs and new rounds change it without a POST here.
router.get('/data', requireTeam, async (req, res) => {
  try {
    const now = schoolYearOf(todayKey());
    const asked = String(req.query.year || '');
    const year = /^\d{4}-\d{2}$/.test(asked) && schoolYearOf(asked.slice(0, 4) + '-08-01') === asked && asked <= now ? asked : now;
    res.set('Cache-Control', 'no-store');
    res.json(await wrappedData(year, now));
  } catch (e) {
    console.error('kshsaa-wrapped error', e);
    res.status(500).json({ error: String(e.message || e) });
  }
});

async function wrappedData (year, now) {
  const { from, to } = yearDays(year);
  const [allGames, rosterList, ankiList, dayList, usageList, ankiDayKeys, said] = await Promise.all([
    games.find({}).sort({ playedAt: 1 }).toArray(),
    roster.find({}, { projection: { name: 1, grade: 1, coach: 1 } }).toArray(),
    ankiPlayers.find({}, { projection: { name: 1 } }).toArray(),
    ankiDays.find({ day: { $gte: from, $lte: to } }, { projection: { player: 1, day: 1, reviews: 1, seconds: 1, newCards: 1 } }).toArray(),
    usage.find({}, { projection: { lastUsed: 1 } }).toArray(),
    ankiDays.distinct('day'),
    statements.find({ year }, { projection: { name: 1, statement: 1 } }).toArray()
  ]);
  const inYear = day => day >= from && day <= to;
  // a question counts in the year it last came up
  const read = usageList.filter(u => u.lastUsed && inYear(todayKey(new Date(u.lastUsed)))).map(u => String(u._id));

  // answer lines: the questions read, and the ones practice games read, for
  // the fastest buzzes and each player's first right answer
  const ids = new Set(read.filter(isQuestionId));
  for (const g of allGames) {
    if (!g.playedAt || !inYear(todayKey(new Date(g.playedAt)))) continue;
    for (const id of g.questionIds || []) if (isQuestionId(id)) ids.add(String(id));
  }
  const docs = ids.size
    ? await tossups.find({ _id: { $in: [...ids].map(id => new ObjectId(id)) } },
      { projection: { answer: 1, answer_sanitized: 1, category: 1, alternate_subcategory: 1, kshsaa_category: 1 } }).toArray()
    : [];
  const answers = new Map(docs.map(d => [String(d._id), { answer: d.answer_sanitized || d.answer || '', plain: plainOf(d) }]));

  const years = new Set([now]);
  for (const g of allGames) if (g.playedAt) years.add(schoolYearOf(todayKey(new Date(g.playedAt))));
  for (const day of ankiDayKeys) if (typeof day === 'string') years.add(schoolYearOf(day));
  const wrapped = wrappedOf({ games: allGames, roster: rosterList, ankiPlayers: ankiList, ankiDays: dayList, read, answers }, year, todayKey());
  const byName = new Map(said.map(s => [keyOf(s.name), s.statement]));
  for (const senior of wrapped.seniors) senior.statement = byName.get(keyOf(senior.name)) || '';
  return { years: [...years].filter(y => y <= now).sort().reverse(), current: now, ...wrapped };
}

// a senior's statement for this school year; an empty one takes it off
router.post('/statement', requireTeam, async (req, res) => {
  try {
    const year = schoolYearOf(todayKey());
    if (req.body?.year !== year) return res.status(400).json({ error: 'Statements are for this school year only.' });
    // one paragraph: line breaks become spaces, other control characters go
    const text = [...String(req.body?.statement ?? '').replace(/\s+/g, ' ')].filter(c => c.codePointAt(0) >= 32 && c !== '\x7f').join('').trim();
    if (text.length > STATEMENT_MAX) return res.status(400).json({ error: 'Keep it to ' + STATEMENT_MAX + ' characters.' });
    const seniors = seniorsIn(await roster.find({}, { projection: { name: 1, grade: 1, coach: 1 } }).toArray());
    const name = seniors.find(s => keyOf(s) === keyOf(req.body?.name));
    if (!name) return res.status(400).json({ error: 'That is not a senior on the roster.' });
    const _id = year + '|' + keyOf(name);
    if (text) {
      await statements.updateOne({ _id }, { $set: { year, name, statement: text, updatedAt: new Date(), by: roleOf(req) } }, { upsert: true });
    } else {
      await statements.deleteOne({ _id });
    }
    res.json({ ok: true, name, statement: text });
  } catch (e) {
    console.error('kshsaa-wrapped statement error', e);
    res.status(500).json({ error: String(e.message || e) });
  }
});

const PAGE = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wrapped</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
${KSHSAA_HEAD}
<style>
 body{background:#f6f7f9;color:#1f2733;font-size:15px}
 .card{border:1px solid #e4e8ee;border-radius:.5rem;box-shadow:none}
 .form-label{font-size:.85rem;font-weight:600;color:#4b5563}
 .stage{position:relative;aspect-ratio:16/9;background:#0d1b3e;border-radius:.5rem;overflow:hidden;cursor:pointer;user-select:none}
 .stage canvas{display:block;width:100%;height:100%;object-fit:contain}
 .stage:fullscreen{aspect-ratio:auto;width:100vw;height:100vh;border-radius:0;background:#000}
 .stage.playing:fullscreen{cursor:none}
 .bars{position:absolute;left:1.2%;right:1.2%;top:1.6%;display:flex;gap:.3%;pointer-events:none}
 .bars span{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden}
 .bars span i{display:block;height:100%;width:0;background:#fff}
 .stage .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#c9d3e6;font-size:1.1rem}
 .count{font-variant-numeric:tabular-nums;color:#4b5563;min-width:4.5rem;text-align:center}
 .keys,.note{font-size:.83rem;color:#6b7280}
 kbd{background:#e9edf3;color:#33415c;font-size:.78rem;padding:.05rem .35rem}
 .said textarea{font-size:.92rem}
 .said .status{font-size:.8rem;color:#6b7280;min-width:5rem}
</style>
</head><body>

${kshsaaNav('/kshsaa-stats', 1100)}

<div class="container pb-5" style="max-width:1100px">
  <h1 class="h4 mb-0">Stats</h1>

  <div id="login" class="card mt-3 d-none" style="max-width:420px"><div class="card-body">
    <label class="form-label" for="pw">Reader or stats password</label>
    <input type="password" class="form-control mb-2" id="pw">
    <button class="btn btn-primary" id="loginBtn">Enter</button>
    <div class="small text-danger mt-2" id="loginErr"></div>
  </div></div>

  <div id="app" class="d-none">
    <ul class="nav nav-tabs mt-3">
      <li class="nav-item stats-only"><a class="nav-link" href="/kshsaa-stats">Overview</a></li>
      <li class="nav-item stats-only"><a class="nav-link" href="/kshsaa-insights">Insights</a></li>
      <li class="nav-item stats-only"><a class="nav-link" href="/kshsaa-stats#roster">Roster</a></li>
      <li class="nav-item stats-only"><a class="nav-link" href="/kshsaa-tournaments">Tournaments</a></li>
      <li class="nav-item stats-only"><a class="nav-link" href="/kshsaa-questions">Question bank</a></li>
      <li class="nav-item"><a class="nav-link active" href="/kshsaa-wrapped">Wrapped</a></li>
    </ul>

    <div class="stage mt-3" id="stage">
      <canvas id="canvas" width="1920" height="1080" role="img"></canvas>
      <div class="bars" id="bars"></div>
      <div class="msg" id="msg">Loading…</div>
    </div>

    <div class="d-flex flex-wrap gap-2 align-items-center mt-3">
      <button class="btn btn-outline-secondary btn-sm" id="back" type="button" aria-label="Back">&larr;</button>
      <span class="count" id="count"></span>
      <button class="btn btn-outline-secondary btn-sm" id="next" type="button" aria-label="Next">&rarr;</button>
      <button class="btn btn-outline-primary btn-sm ms-2" id="play" type="button">Play</button>
      <button class="btn btn-outline-primary btn-sm" id="full" type="button">Full screen</button>
      <button class="btn btn-outline-primary btn-sm ms-auto" id="saveOne" type="button">Save this card</button>
      <button class="btn btn-outline-primary btn-sm" id="saveAll" type="button">Save all (.zip)</button>
      <button class="btn btn-primary btn-sm" id="saveSlides" type="button">Save slides (.pptx)</button>
      <select class="form-select form-select-sm d-none" id="year" style="width:auto" aria-label="School year"></select>
    </div>
    <div class="small text-danger mt-1" id="saveMsg"></div>
    <p class="keys mt-2 mb-0"><kbd>&rarr;</kbd> or click: next &middot; <kbd>&larr;</kbd>: back &middot; <kbd>P</kbd>: play &middot;
      <kbd>F</kbd>: full screen &middot; <kbd>S</kbd>: save this card. Slides open in Google Slides (File &gt; Import slides),
      PowerPoint, or Keynote.</p>

    <div class="card mt-4 d-none" id="saidBox"><div class="card-body">
      <h2 class="h6 mb-1">Senior statements</h2>
      <p class="note mb-3">A few sentences each, shown on a card after that senior's numbers.</p>
      <div id="said"></div>
    </div></div>
  </div>
</div>

<script type="module" src="/kshsaa/wrapped/app.js"></script>
</body></html>`;

router.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('html').send(PAGE);
});

export default router;
