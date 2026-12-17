// What each Wrapped card says, from the numbers /kshsaa-wrapped/data sends
// (server/kshsaa/wrapped.js). draw.js draws them. A card with nothing to show
// is left out. npm test runs this, so it imports nothing.

const n = x => Number(x).toLocaleString('en-US');
const plural = (count, one, many = one + 's') => (count === 1 ? one : many);
const dateOf = day => new Date(day + 'T12:00:00Z');
const longDay = day => dateOf(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const shortDay = day => dateOf(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const yearText = year => year.slice(0, 4) + '–' + year.slice(5);
const record = r => r.win + '–' + r.loss + (r.tie ? '–' + r.tie : '');
const STAGES = { quarterfinal: 'quarterfinal', semifinal: 'semifinal', third: 'third-place game', final: 'final' };
const FINISHES = {
  champion: 'Champion',
  'runner-up': 'Runner-up',
  'made the final': 'Final',
  'third place': 'Third',
  'fourth place': 'Fourth',
  'played for third': 'Third-place game',
  semifinalist: 'Semifinal',
  'made the semifinals': 'Semifinal',
  quarterfinalist: 'Quarterfinal'
};
// the season's tournaments on one card
const PER_LIST = 10;
// answers named after the answer of the year
const RUNNERS_UP = 3;

/** "A", "A and B", "A, B and C" */
export function listOf (items) {
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/** a name as part of a file name */
export function slugOf (name) {
  return String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// the next few answers, leaving out a tie that runs past the last one shown
function runnersUp (all) {
  let list = all.slice(0, RUNNERS_UP);
  if (all.length > RUNNERS_UP && all[RUNNERS_UP].times === list[list.length - 1].times) list = list.filter(x => x.times > all[RUNNERS_UP].times);
  if (!list.length) return '';
  if (list.every(x => x.times === list[0].times)) {
    return 'then ' + listOf(list.map(x => x.answer)) + ', ' + list[0].times + ' times' + (list.length > 1 ? ' each' : '');
  }
  return 'then ' + listOf(list.map(x => x.answer + '\u00a0(' + x.times + ')'));
}

const where = g => [g.tournament, g.stage ? STAGES[g.stage] || g.stage : g.round ? 'round ' + g.round : ''].filter(Boolean).join(' · ');
const sameGame = (a, b) => a && b && ['us', 'them', 'opponent', 'tournament', 'round', 'stage', 'day'].every(k => a[k] === b[k]);
const sameNames = (a, b) => Boolean(a && b) && a.names.join('|') === b.names.join('|');

/** a senior's highlight as a tile */
function tileOf (h) {
  const tile = {
    answers: () => ({ value: h.value, line: plural(h.value, 'right answer') }),
    games: () => ({ value: h.value, line: plural(h.value, 'practice game') }),
    points: () => ({ value: h.value, line: 'tournament points' }),
    tournaments: () => ({ value: h.value, line: plural(h.value, 'tournament') }),
    bestTournament: () => ({ value: h.value, line: 'points at ' + h.tournament }),
    bestRound: () => ({ value: h.value, line: 'points in one round', sub: h.tournament + (h.opponent ? ' vs ' + h.opponent : '') }),
    cards: () => ({ value: h.value, line: 'Anki cards', sub: h.hours ? n(h.hours) + ' hours' : '' }),
    studyDays: () => ({ value: h.value, line: plural(h.value, 'day') + ' on Anki' }),
    streak: () => ({ value: h.value, line: 'days in a row on Anki' }),
    bestDay: () => ({ value: h.value, line: 'cards in one day', sub: longDay(h.day) }),
    category: () => ({ value: h.value, line: h.category + ' ' + plural(h.value, 'answer') }),
    fastest: () => ({ text: 'Word ' + h.value, line: 'of ' + h.of + ': fastest buzz', sub: h.answer || '' }),
    accuracy: () => ({ value: h.value, unit: '%', line: 'of buzzes right' }),
    early: () => ({ text: 'Earliest', line: 'buzzer on the team' }),
    first: () => ({ text: h.answer, line: 'first right answer', sub: longDay(h.day) })
  }[h.kind];
  if (!tile) return null;
  // "Earliest buzzer on the team" says it already
  return { ...tile(), top: Boolean(h.top) && h.kind !== 'early' };
}

/**
 * The deck, in order.
 * @param {object} d - what /kshsaa-wrapped/data sends
 * @returns {object[]} cards, each with a layout, a theme, its words, and the file it saves as
 */
export function cardsOf (d) {
  const cards = [];
  const add = card => cards.push(card);
  const year = yearText(d.year);
  const classOf = 'Class of ' + (Number(d.year.slice(0, 4)) + 1);

  add({ name: 'cover', layout: 'cover', theme: 'navy', kicker: 'Scholar’s Bowl', title: 'Wrapped', year, sub: shortDay(d.from) + ' – ' + shortDay(d.to) });

  const a = d.anki;
  if (a?.cards) {
    add({ name: 'anki-days', layout: 'hero', theme: 'blue', art: 'rings', kicker: 'Anki', value: a.studyDays, line: plural(a.studyDays, 'day') + ' of studying', sub: 'across ' + a.players + ' ' + plural(a.players, 'player') });
    add({ name: 'anki-cards', layout: 'hero', theme: 'blue', art: 'stripes', kicker: 'Anki', value: a.cards, line: 'flashcards', sub: [n(a.hours) + ' hours', a.newCards && n(a.newCards) + ' new cards'].filter(Boolean).join(' · ') });
    if (a.bestDay) add({ name: 'anki-best-day', layout: 'hero', theme: 'blue', art: 'dots', kicker: 'Anki', value: a.bestDay.cards, line: 'cards on our biggest day', sub: longDay(a.bestDay.day) });
  }

  const p = d.practice;
  if (p?.games) {
    add({ name: 'practice', layout: 'hero', theme: 'crimson', art: 'curve', kicker: 'Practice', value: p.games, line: plural(p.games, 'practice game'), sub: n(p.tossups) + ' tossups on ' + p.days + ' ' + plural(p.days, 'day') });
    if (p.words) add({ name: 'words', layout: 'hero', theme: 'crimson', art: 'rings', kicker: 'Practice', value: p.words, line: 'words read out loud', sub: n(p.right) + ' right ' + plural(p.right, 'answer') });
  }

  if (d.questions?.read) add({ name: 'questions', layout: 'hero', theme: 'silver', art: 'dots', kicker: 'Questions', value: d.questions.read, line: 'different questions came up' });
  const [top, ...next] = d.answers || [];
  if (top) add({ name: 'answer-of-the-year', layout: 'hero', theme: 'silver', art: 'curve', kicker: 'Answer of the year', text: top.answer, line: 'came up ' + top.times + ' times', sub: runnersUp(next) });

  const t = d.tournaments;
  if (t?.count) {
    const sub = [
      t.titles.length && t.titles.length + ' ' + plural(t.titles.length, 'title'),
      t.points && n(t.points) + ' points',
      t.schools && t.schools + ' ' + plural(t.schools, 'school') + ' played'
    ].filter(Boolean).join(' · ');
    add({ name: 'tournaments', layout: 'hero', theme: 'navy', art: 'stripes', kicker: 'Tournaments', text: record(t), count: true, line: 'at ' + t.count + ' ' + plural(t.count, 'tournament'), sub });
    for (let i = 0; i < t.list.length; i += PER_LIST) {
      const part = t.list.length > PER_LIST ? '-' + (i / PER_LIST + 1) : '';
      add({
        name: 'season' + part,
        layout: 'list',
        theme: 'navy',
        art: 'rings',
        kicker: 'Tournaments',
        title: 'Our season',
        rows: t.list.slice(i, i + PER_LIST).map(x => ({ left: shortDay(x.day), main: x.name, right: record(x), badge: FINISHES[x.finish] || '', accent: x.finish === 'champion' }))
      });
    }
    const halves = [
      d.bigWin && { label: 'Biggest win', score: d.bigWin.us + '–' + d.bigWin.them, line: 'vs ' + d.bigWin.opponent, sub: where(d.bigWin) },
      d.closeWin && !sameGame(d.bigWin, d.closeWin) && { label: 'Closest win', score: d.closeWin.us + '–' + d.closeWin.them, line: 'vs ' + d.closeWin.opponent, sub: where(d.closeWin) }
    ].filter(Boolean);
    if (halves.length) add({ name: 'wins', layout: 'split', theme: 'navy', kicker: 'Tournaments', halves });
  }

  if (d.fastest?.length) {
    add({
      name: 'fastest-buzzes',
      layout: 'list',
      theme: 'crimson',
      art: 'dots',
      kicker: 'Buzzer',
      title: 'Fastest buzzes',
      rows: d.fastest.map(f => ({ main: f.name, note: f.answer || '', right: 'word ' + f.word + ' of ' + f.of }))
    });
  }

  const award = key => (d.awards || []).find(x => x.key === key);
  const tile = (label, x, unit, sub = '') => x && { label, who: listOf(x.names), value: x.value, unit, sub: x.names.length === 1 ? sub : '' };
  const cardsWon = award('cards');
  const hours = award('hours');
  const bestDay = award('bestDay');
  const bestRound = award('bestRound');
  const anki = [
    tile('Most cards', cardsWon, 'cards', sameNames(cardsWon, hours) ? n(hours.value) + ' hours' : ''),
    !sameNames(cardsWon, hours) && tile('Most hours', hours, 'hours'),
    tile('Most days', award('studyDays'), 'days'),
    tile('Longest streak', award('streak'), 'days in a row'),
    tile('Biggest day', bestDay, 'cards', bestDay?.day ? longDay(bestDay.day) : '')
  ].filter(Boolean);
  if (anki.length) add({ name: 'awards-anki', layout: 'awards', theme: 'blue', art: 'curve', kicker: 'Awards', title: 'Anki', tiles: anki });
  const buzzer = [
    tile('Most right answers', award('answers'), 'answers'),
    tile('Most tournament points', award('points'), 'points'),
    tile('Best round', bestRound, 'points', bestRound?.tournament ? bestRound.tournament + (bestRound.opponent ? ' vs ' + bestRound.opponent : '') : ''),
    tile('Most accurate', award('accuracy'), '% right')
  ].filter(Boolean);
  if (buzzer.length) add({ name: 'awards-buzzer', layout: 'awards', theme: 'crimson', art: 'rings', kicker: 'Awards', title: 'Buzzer', tiles: buzzer });

  if (d.categories?.length) {
    add({
      name: 'categories',
      layout: 'list',
      theme: 'silver',
      art: 'stripes',
      kicker: 'Categories',
      title: 'Category leaders',
      rows: d.categories.map(c => ({ main: c.category, note: listOf(c.names), right: n(c.answers) + ' ' + plural(c.answers, 'answer') }))
    });
  }
  if (d.staff?.length) {
    add({
      name: 'teachers',
      layout: 'list',
      theme: 'navy',
      art: 'dots',
      kicker: 'Practice',
      title: 'The teachers played too',
      rows: d.staff.slice(0, PER_LIST).map(s => ({ main: s.name, right: s.answers + ' right ' + plural(s.answers, 'answer') }))
    });
  }

  if (d.seniors?.length) {
    add({ name: 'seniors', layout: 'roll', theme: 'crimson', art: 'rings', kicker: classOf, title: 'Our seniors', names: d.seniors.map(s => s.name) });
    for (const s of d.seniors) {
      add({
        name: 'senior-' + slugOf(s.name),
        layout: 'senior',
        theme: 'navy',
        tag: classOf,
        title: s.name,
        tiles: s.highlights.map(tileOf).filter(Boolean),
        ribbon: s.titles.length ? listOf(s.titles) : ''
      });
      if (s.statement) add({ name: 'senior-' + slugOf(s.name) + '-words', layout: 'quote', theme: 'blue', text: s.statement, who: s.name, tag: classOf });
    }
  }

  add({ name: 'end', layout: 'cover', theme: 'navy', kicker: 'Scholar’s Bowl', title: 'That’s a wrap', year });
  const footer = 'Scholar’s Bowl Wrapped · ' + year;
  return cards.map((c, i) => ({ ...c, footer, file: String(i + 1).padStart(2, '0') + '-' + c.name + '.png' }));
}
