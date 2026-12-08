// The coach's points leaderboard is a Google Sheet with a row per player and a
// column per tournament. This turns the saved tournament games into that table
// as a CSV, which the sheet reads by itself (/kshsaa-tournaments/points.csv),
// so nobody types the points in twice.

import { randomBytes } from 'crypto';
import { kindOf, scoresOnly, wholeTournament } from './game-stats.js';
import { tournamentOf } from './room-model.js';
import { LEVELS } from './round-shape.js';
import { pointsIn, satOut } from './tournament-game.js';

const ours = g => (g.teams || []).find(t => !t.opponent) || { players: [] };
const SHORT_LEVELS = { varsity: 'Var', jv: 'JV' };

/**
 * A tournament's column heading, the way the coach writes them: its name, its
 * level, and its date, as in "Washburn Rural Var 10-22". The sheet finds a
 * column by this heading, so changing how it is written moves every tournament
 * to a new column there.
 * @param {object} g - a stored tournament game
 * @returns {string}
 */
export function headingOf (g) {
  const name = String(g.tournament || 'Tournament').trim().replace(/\s+/g, ' ')
    .replace(/\bjunior varsity\b/gi, 'JV').replace(/\bvarsity\b/gi, 'Var');
  const level = SHORT_LEVELS[g.level] || LEVELS[g.level]?.label || '';
  // most names already say it: "Eudora JV"
  const said = name.toLowerCase().split(' ').some(word => ['var', 'jv', level.toLowerCase()].includes(word));
  const [, month, day] = new Date(g.playedAt).toISOString().slice(0, 10).split('-').map(Number);
  return [name, said ? '' : level, month + '-' + day].filter(Boolean).join(' ');
}

/**
 * Each player's points at each tournament of one school year.
 * - **0:** a player who was there and scored nothing, or sat every round.
 * - **null:** a player who was not there.
 * - **Left out:** rounds with only the final scores, which do not say who
 *   scored.
 * @param {object[]} games - stored games of any kind, in the order they were
 *   entered. Tournaments keep that order, so a new one is always the last
 *   column and never moves the others.
 * @param {string} season - the school year, as tournamentOf writes it: 2026-27
 * @returns {{tournaments: string[], players: {name: string, points: (number|null)[]}[]}}
 *   players alphabetically, their points in the tournaments' order
 */
export function pointsTable (games, season) {
  const sat = satOut(games);
  const columns = new Map();
  for (const g of games) {
    if (kindOf(g) !== 'tournament' || tournamentOf(g).season !== season) continue;
    if (scoresOnly(g) && !wholeTournament(g)) continue;
    const heading = headingOf(g);
    const key = heading.toLowerCase();
    if (!columns.has(key)) columns.set(key, { heading, points: new Map() });
    const { points } = columns.get(key);
    const add = (name, value) => points.set(name, (points.get(name) ?? 0) + value);
    for (const name of ours(g).players) add(name, pointsIn(g, name));
    for (const name of sat.get(g) ?? []) add(name, 0);
  }
  const list = [...columns.values()];
  const names = [...new Set(list.flatMap(c => [...c.points.keys()]))].sort((a, b) => a.localeCompare(b));
  return {
    tournaments: list.map(c => c.heading),
    players: names.map(name => ({ name, points: list.map(c => c.points.get(name) ?? null) }))
  };
}

const csvCell = value => {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
};

/**
 * The table as the sheet reads it: "Player" and the headings, then a line per
 * player. A school year with no tournaments yet is the first line alone.
 * @param {ReturnType<typeof pointsTable>} table
 * @returns {string}
 */
export function pointsCsv ({ tournaments, players }) {
  return [['Player', ...tournaments], ...players.map(p => [p.name, ...p.points])]
    .map(row => row.map(csvCell).join(',') + '\n').join('');
}

/** A new key for the sheet's link: 128 random bits. */
export const newSheetKey = () => randomBytes(16).toString('hex');

/**
 * The formula that goes in the sheet. It names the school year, so a finished
 * year's sheet keeps its scores once the next year starts.
 * @param {string[]} servers - where to read from, in order: each one is tried
 *   when those before it fail
 * @param {string} season - 2026-27
 * @param {string} key
 * @returns {string}
 */
export function sheetFormula (servers, season, key) {
  const reads = servers.map(s => 'IMPORTDATA("' + s + '/kshsaa-tournaments/points.csv?season=' + season + '&key=' + key + '")');
  return '=' + reads.reduceRight((rest, read) => 'IFERROR(' + read + ',' + rest + ')');
}
