/* global Path2D */
// Draws a Wrapped card (cards.js says what is on it) on a 1920x1080 canvas,
// in the logo's blue and crimson with navy and silver. t runs from 0 to 1 as
// a card comes in: numbers count up and the shapes grow. A saved card is
// drawn at t = 1. Imports nothing.

export const W = 1920;
export const H = 1080;
const FAMILY = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const BLUE = '#1f5fd1';
const CRIMSON = '#b3202e';
const NAVY = '#0d1b3e';
const SILVER = '#c3cad6';
// the logo's curve (client/kshsaa/logo.svg) in its own units, and about how long it is
const CURVE = 'M41.5 15.5A11 11 0 1 0 32 32A11 11 0 1 1 22.5 48.5';
const CURVE_LENGTH = 93;
const LEFT = 120;
const RIGHT = W - 120;

// bg the card, fg its words, muted the small print, kicker the label at the
// top; pill and badge are labels in boxes, tile a box of numbers, rule a line
// between rows, shapes the art, and logo the curve and dot of the footer's logo
const THEMES = {
  navy: {
    bg: NAVY,
    fg: '#ffffff',
    muted: '#a9b6cf',
    kicker: '#7fa7ff',
    pill: CRIMSON,
    pillText: '#ffffff',
    badge: 'rgba(255,255,255,0.13)',
    tile: 'rgba(255,255,255,0.08)',
    rule: 'rgba(255,255,255,0.12)',
    shapes: [BLUE, CRIMSON, '#2a4482'],
    logo: [BLUE, CRIMSON]
  },
  blue: {
    bg: BLUE,
    fg: '#ffffff',
    muted: '#d7e3fb',
    kicker: '#ffffff',
    pill: NAVY,
    pillText: '#ffffff',
    badge: 'rgba(13,27,62,0.3)',
    tile: 'rgba(13,27,62,0.26)',
    rule: 'rgba(255,255,255,0.18)',
    shapes: [NAVY, '#5a8ff0', CRIMSON],
    logo: ['#ffffff', CRIMSON]
  },
  crimson: {
    bg: CRIMSON,
    fg: '#ffffff',
    muted: '#f7d6da',
    kicker: '#ffffff',
    pill: NAVY,
    pillText: '#ffffff',
    badge: 'rgba(13,27,62,0.3)',
    tile: 'rgba(13,27,62,0.24)',
    rule: 'rgba(255,255,255,0.18)',
    shapes: [NAVY, '#d9505c', SILVER],
    logo: ['#ffffff', NAVY]
  },
  silver: {
    bg: '#e8ecf2',
    fg: NAVY,
    muted: '#4b5a76',
    kicker: CRIMSON,
    pill: BLUE,
    pillText: '#ffffff',
    badge: 'rgba(13,27,62,0.08)',
    tile: 'rgba(31,95,209,0.1)',
    rule: 'rgba(13,27,62,0.12)',
    shapes: [BLUE, CRIMSON, SILVER],
    logo: [BLUE, CRIMSON]
  }
};

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const phase = (t, from, to) => ease((t - from) / (to - from));
const font = (weight, size, family = FAMILY) => weight + ' ' + Math.round(size) + 'px ' + family;
const n = x => Number(x).toLocaleString('en-US');
// a number partway through counting up
const counting = (value, e) => (e >= 1 ? n(value) : n(Math.round(value * e)));
const countText = (text, e) => (e >= 1 ? text : String(text).replace(/\d+/g, d => String(Math.round(Number(d) * e))));

// ---------- text ----------

// inside a senior's tile
const TILE_PAD = 40;

function width (ctx, text, size, weight, spacing = 0) {
  ctx.save();
  ctx.font = font(weight, size);
  if (spacing) ctx.letterSpacing = spacing + 'px';
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

function say (ctx, text, x, y, size, weight, color, { align = 'left', alpha = 1, spacing = 0, family } = {}) {
  if (!text || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = font(weight, size, family);
  if (spacing) ctx.letterSpacing = spacing + 'px';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}

// what fits is the same every frame, so it is worked out once
const fitted = new Map();
function remember (key, work) {
  if (!fitted.has(key)) {
    if (fitted.size > 4000) fitted.clear();
    fitted.set(key, work());
  }
  return fitted.get(key);
}

/** The biggest size, up to size, at which text fits maxW on one line. */
function fitSize (ctx, text, maxW, size, weight, min = 16) {
  return remember(['s', text, maxW, size, weight, min].join('|'), () => {
    const w = width(ctx, text, size, weight);
    return w <= maxW ? size : Math.max(min, Math.floor(size * maxW / w));
  });
}

function wrap (ctx, text, maxW, size, weight) {
  const lines = [];
  let line = '';
  // a no-break space holds two words together: "Poseidon (7)"
  for (const word of String(text).split(/[^\S\u00a0]+/).filter(Boolean)) {
    const next = line ? line + ' ' + word : word;
    if (line && width(ctx, next, size, weight) > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// lines as even as they go in that many lines, so none is left with a word or
// two ("cards on our biggest / day")
function balance (ctx, text, maxW, count, size, weight) {
  if (count < 2) return wrap(ctx, text, maxW, size, weight);
  let low = maxW / count;
  let high = maxW;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (wrap(ctx, text, middle, size, weight).length <= count) high = middle;
    else low = middle;
  }
  return wrap(ctx, text, high, size, weight);
}

// the first keep lines, the last cut short with an ellipsis if anything is left out
function clip (ctx, lines, maxW, keep, size, weight) {
  const out = lines.slice(0, keep);
  let last = out[out.length - 1] || '';
  if (lines.length > keep || width(ctx, last, size, weight) > maxW) {
    while (last.length > 1 && width(ctx, last + '…', size, weight) > maxW) last = last.slice(0, -1);
    out[out.length - 1] = last.trimEnd() + '…';
  }
  return out;
}

/**
 * The biggest size, up to size, at which text wraps into a box maxW wide in at
 * most maxLines lines, each lh times the size, and no taller than maxH.
 * @returns {{size: number, lines: string[]}}
 */
function fitBox (ctx, text, { maxW, maxLines = 2, maxH = Infinity, size, weight, min = 16, lh = 1.1 }) {
  return remember(['b', text, maxW, maxLines, maxH, size, weight, min, lh].join('|'), () => {
    for (let s = Math.max(size, min); ; s = Math.max(min, Math.floor(s * 0.93))) {
      const lines = wrap(ctx, text, maxW, s, weight);
      const room = Math.max(1, Math.min(maxLines, Math.floor((maxH + 0.5) / (s * lh)) || 1));
      const fits = lines.length <= room && lines.every(l => width(ctx, l, s, weight) <= maxW);
      if (fits) return { size: s, lines: balance(ctx, text, maxW, lines.length, s, weight) };
      if (s <= min) return { size: s, lines: clip(ctx, lines, maxW, room, s, weight) };
    }
  });
}

/** One line: smaller up to a quarter, then cut short. */
function fitOne (ctx, text, maxW, size, weight) {
  const s = fitSize(ctx, text, maxW, size, weight, Math.round(size * 0.75));
  return { size: s, text: clip(ctx, [text], maxW, 1, s, weight)[0] };
}

// how tall lines of text stand, from the top of the first to the bottom of the last
const heightOf = (lines, size, lh) => size * (1.02 + (lines.length - 1) * lh);

// draws lines from top down
function block (ctx, lines, x, top, size, weight, color, { lh = 1.1, align = 'left', alpha = 1 } = {}) {
  lines.forEach((line, i) => say(ctx, line, x, top + size * 0.78 + i * size * lh, size, weight, color, { align, alpha }));
}

function roundRect (ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const pillWidth = (ctx, label, size) => width(ctx, label.toUpperCase(), size, 800, 2) + size * 1.4;
const pillHeight = size => size * 1.8;

// a label in a rounded box; y is its top, or its middle when middle is set
function pill (ctx, label, x, y, { size = 28, bg, color, align = 'left', middle = false, alpha = 1 } = {}) {
  if (!label || alpha <= 0) return;
  const w = pillWidth(ctx, label, size);
  const h = pillHeight(size);
  const left = align === 'right' ? x - w : x;
  const top = middle ? y - h / 2 : y;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = bg;
  roundRect(ctx, left, top, w, h, h / 2);
  ctx.fill();
  ctx.restore();
  say(ctx, label.toUpperCase(), left + w / 2 + 1, top + h / 2 + size * 0.36, size, 800, color, { align: 'center', alpha, spacing: 2 });
}

function kicker (ctx, text, y, th, alpha) {
  say(ctx, String(text).toUpperCase(), LEFT, y, 44, 800, th.kicker, { alpha, spacing: 5 });
}

// ---------- shapes ----------

// the logo, with x, y where the corner of its box goes
function logo (ctx, x, y, scale, [curve, dot], { draw = 1, dotAlpha = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-9, -4);
  if (draw > 0) {
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = curve;
    if (draw < 1) {
      ctx.setLineDash([CURVE_LENGTH, CURVE_LENGTH]);
      ctx.lineDashOffset = CURVE_LENGTH * (1 - draw);
    }
    ctx.stroke(new Path2D(CURVE));
    ctx.setLineDash([]);
  }
  if (dotAlpha > 0) {
    ctx.globalAlpha *= dotAlpha;
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(51, 11, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const ART = {
  rings (ctx, cx, cy, s, colors, t) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 62 * s;
    for (let i = 0; i < 4; i++) {
      const e = phase(t, i * 0.08, 0.55 + i * 0.1);
      if (e <= 0) continue;
      const start = -Math.PI / 2 + i * 0.9;
      ctx.strokeStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(cx, cy, (130 + i * 122) * s, start, start + Math.PI * 2 * e);
      ctx.stroke();
    }
    ctx.restore();
  },
  stripes (ctx, cx, cy, s, colors, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 7);
    for (let i = 0; i < 4; i++) {
      const e = phase(t, i * 0.07, 0.6 + i * 0.07);
      if (e <= 0) continue;
      const w = 104 * s;
      const length = 1500 * s;
      ctx.globalAlpha = e;
      ctx.fillStyle = colors[i % colors.length];
      roundRect(ctx, (i - 1.5) * 150 * s - w / 2, -length / 2 + (1 - e) * 700 * s, w, length, w / 2);
      ctx.fill();
    }
    ctx.restore();
  },
  dots (ctx, cx, cy, s, colors, t) {
    const step = 84 * s;
    ctx.save();
    for (let row = -3; row <= 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const far = Math.hypot(row, col) / 4.3;
        const e = phase(t, far * 0.45, far * 0.45 + 0.4);
        if (e <= 0) continue;
        ctx.fillStyle = ((row + col) % 3 + 3) % 3 === 0 ? colors[1] : colors[0];
        ctx.beginPath();
        ctx.arc(cx + col * step, cy + row * step, 26 * s * e * (1 - 0.35 * far), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  },
  curve (ctx, cx, cy, s, colors, t) {
    const scale = 15 * s;
    logo(ctx, cx - 27 * scale, cy - 28 * scale, scale, [colors[0], colors[1]], { draw: phase(t, 0, 0.85), dotAlpha: phase(t, 0.6, 0.9) });
  }
};

// where each shape goes on a big-number card (beside the words), and in a corner
const BESIDE = { rings: [1720, 560, 1], stripes: [1640, 540, 1], dots: [1600, 540, 1], curve: [1560, 560, 1] };
const CORNER = { rings: [1770, 120, 0.36], stripes: [1800, 60, 0.3], dots: [1700, 150, 0.42], curve: [1720, 170, 0.3] };
function art (ctx, kind, where, th, t) {
  const at = where[kind];
  if (at) ART[kind](ctx, at[0], at[1], at[2], th.shapes, t);
}

function footer (ctx, text, th, t) {
  const a = phase(t, 0.3, 0.8);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  logo(ctx, LEFT, 996, 0.8, th.logo);
  ctx.restore();
  say(ctx, text, LEFT + 62, 1030, 28, 700, th.muted, { alpha: a });
}

// ---------- layouts ----------

function cover (ctx, c, th, t) {
  ART.curve(ctx, 1500, 560, 1.1, [BLUE, CRIMSON], t);
  const maxW = 1000;
  const at = (from, to) => phase(t, from, to);
  const rise = e => (1 - e) * 40;
  say(ctx, String(c.kicker).toUpperCase(), LEFT, 330 + rise(at(0.05, 0.45)), 60, 800, SILVER, { alpha: at(0.05, 0.45), spacing: 6 });
  const title = fitSize(ctx, c.title, maxW, 240, 900, 100);
  say(ctx, c.title, LEFT, 560 + rise(at(0.12, 0.55)), title, 900, '#ffffff', { alpha: at(0.12, 0.55) });
  const year = fitSize(ctx, c.year, maxW, 200, 900, 90);
  say(ctx, c.year, LEFT, 770 + rise(at(0.25, 0.7)), year, 900, '#5b8ff0', { alpha: at(0.25, 0.7) });
  if (c.sub) say(ctx, c.sub, LEFT, 870 + rise(at(0.4, 0.85)), 48, 600, th.muted, { alpha: at(0.4, 0.85) });
}

function hero (ctx, c, th, t) {
  art(ctx, c.art, BESIDE, th, t);
  const maxW = 1020;
  kicker(ctx, c.kicker, 190, th, phase(t, 0, 0.35));
  const count = phase(t, 0.05, 0.9);
  const line = c.line ? fitBox(ctx, c.line, { maxW, maxLines: 2, size: 84, weight: 800, min: 44 }) : null;
  const sub = c.sub ? fitBox(ctx, c.sub, { maxW, maxLines: 2, size: 48, weight: 600, min: 30, lh: 1.25 }) : null;
  const lineH = line ? 28 + heightOf(line.lines, line.size, 1.1) : 0;
  const subH = sub ? 26 + heightOf(sub.lines, sub.size, 1.25) : 0;
  // the big part takes what the lines under it leave, above the footer
  const room = Math.max(180, 700 - lineH - subH);
  let big;
  if (c.value != null) {
    big = { size: Math.min(room, fitSize(ctx, n(c.value), maxW, 380, 900, 120)), lines: [counting(c.value, count)], lh: 1 };
  } else {
    const fit = fitBox(ctx, c.text, { maxW, maxLines: 2, maxH: Math.min(480, room), size: 300, weight: 900, min: 90, lh: 1 });
    big = { ...fit, lines: c.count ? fit.lines.map(l => countText(l, count)) : fit.lines, lh: 1 };
  }
  const bigH = heightOf(big.lines, big.size, 1);
  const top = Math.max(250, 590 - (bigH + lineH + subH) / 2);
  const a = [phase(t, 0.05, 0.45), phase(t, 0.2, 0.6), phase(t, 0.35, 0.75)];
  block(ctx, big.lines, LEFT, top + (1 - a[0]) * 40, big.size, 900, th.fg, { lh: 1, alpha: a[0] });
  if (line) block(ctx, line.lines, LEFT, top + bigH + 28 + (1 - a[1]) * 30, line.size, 800, th.fg, { alpha: a[1] });
  if (sub) block(ctx, sub.lines, LEFT, top + bigH + lineH + 26 + (1 - a[2]) * 30, sub.size, 600, th.muted, { lh: 1.25, alpha: a[2] });
}

function heading (ctx, c, th, t) {
  art(ctx, c.art, CORNER, th, t);
  kicker(ctx, c.kicker, 150, th, phase(t, 0, 0.3));
  const a = phase(t, 0.05, 0.4);
  say(ctx, c.title, LEFT, 268 + (1 - a) * 30, fitSize(ctx, c.title, 1400, 110, 900, 60), 900, th.fg, { alpha: a });
}

function list (ctx, c, th, t) {
  heading(ctx, c, th, t);
  const rows = c.rows;
  const top = 330;
  const rowH = Math.min(86, 630 / rows.length);
  const size = Math.min(46, Math.floor(rowH * 0.56));
  const badgeSize = Math.round(size * 0.62);
  const leftW = rows.some(r => r.left) ? Math.max(...rows.map(r => width(ctx, r.left || '', size, 600))) + 44 : 0;
  const rightW = Math.max(0, ...rows.map(r => width(ctx, r.right || '', size, 800)));
  const badgeW = rows.some(r => r.badge) ? Math.max(...rows.map(r => (r.badge ? pillWidth(ctx, r.badge, badgeSize) : 0))) + 32 : 0;
  const mainX = LEFT + leftW;
  const rightX = RIGHT - badgeW;
  const room = rightX - rightW - 48 - mainX;
  const hasNote = rows.some(r => r.note);
  const mainW = hasNote ? Math.round(room * 0.52) : room;
  const noteX = mainX + mainW + 36;
  rows.forEach((r, i) => {
    const e = phase(t, 0.15 + i * 0.045, 0.5 + i * 0.045);
    if (e <= 0) return;
    const y = top + i * rowH;
    const base = y + rowH / 2 + size * 0.36;
    ctx.save();
    ctx.globalAlpha *= e;
    ctx.translate((1 - e) * 60, 0);
    if (r.accent) {
      ctx.fillStyle = th.tile;
      roundRect(ctx, LEFT - 24, y + 5, RIGHT - LEFT + 48, rowH - 10, 16);
      ctx.fill();
    } else if (i && !rows[i - 1].accent) {
      ctx.fillStyle = th.rule;
      ctx.fillRect(LEFT, y, RIGHT - LEFT, 2);
    }
    if (r.left) say(ctx, r.left, LEFT, base, size, 600, th.muted);
    const main = fitOne(ctx, r.main, mainW, size, 800);
    say(ctx, main.text, mainX, base, main.size, 800, th.fg);
    if (r.note) {
      const note = fitOne(ctx, r.note, room - mainW - 36, size, 600);
      say(ctx, note.text, noteX, base, note.size, 600, th.muted);
    }
    if (r.right) say(ctx, r.right, rightX, base, size, 800, th.fg, { align: 'right' });
    if (r.badge) pill(ctx, r.badge, RIGHT, y + rowH / 2, { size: badgeSize, bg: r.accent ? th.pill : th.badge, color: r.accent ? th.pillText : th.fg, align: 'right', middle: true });
    ctx.restore();
  });
}

function awardTile (ctx, tile, x, y, w, h, th, alpha, count) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = th.tile;
  roundRect(ctx, x, y, w, h, 28);
  ctx.fill();
  const pad = 36;
  const inner = w - 2 * pad;
  say(ctx, tile.label.toUpperCase(), x + pad, y + pad + 26, 28, 800, th.kicker, { spacing: 3 });
  const unit = tile.unit || '';
  const gap = unit.startsWith('%') ? 4 : 16;
  let valueSize = Math.min(120, Math.round(h * 0.3));
  const unitAt = s => Math.round(s * 0.4);
  const whole = s => width(ctx, n(tile.value), s, 900) + gap + width(ctx, unit, unitAt(s), 700);
  while (valueSize > 40 && whole(valueSize) > inner) valueSize -= 4;
  const subSize = 30;
  const valueBase = y + h - pad - (tile.sub ? subSize + 16 : 0);
  const namesTop = y + pad + 48;
  const names = fitBox(ctx, tile.who, {
    maxW: inner, maxLines: 2, maxH: valueBase - valueSize * 0.74 - 22 - namesTop, size: Math.min(64, Math.round(h * 0.2)), weight: 800, min: 26, lh: 1.08
  });
  block(ctx, names.lines, x + pad, namesTop, names.size, 800, th.fg, { lh: 1.08 });
  const value = counting(tile.value, count);
  say(ctx, value, x + pad, valueBase, valueSize, 900, th.fg);
  say(ctx, unit, x + pad + width(ctx, value, valueSize, 900) + gap, valueBase, unitAt(valueSize), 700, th.muted);
  if (tile.sub) say(ctx, fitOne(ctx, tile.sub, inner, subSize, 600).text, x + pad, y + h - pad, subSize, 600, th.muted);
  ctx.restore();
}

// tiles in a grid, the odd one out spanning the rest of its row
function grid (count, cols, area, gap, maxH) {
  const rows = Math.ceil(count / cols);
  const w = (area.w - gap * (cols - 1)) / cols;
  const h = Math.min(maxH, (area.h - gap * (rows - 1)) / rows);
  const top = area.y + (area.h - (rows * h + gap * (rows - 1))) / 2;
  return Array.from({ length: count }, (_, i) => {
    const col = i % cols;
    const span = i === count - 1 && count % cols ? cols - col : 1;
    return { x: area.x + col * (w + gap), y: top + Math.floor(i / cols) * (h + gap), w: w * span + gap * (span - 1), h };
  });
}

function awards (ctx, c, th, t) {
  heading(ctx, c, th, t);
  const count = c.tiles.length;
  const boxes = grid(count, count <= 4 ? Math.min(count, 2) : 3, { x: LEFT, y: 320, w: RIGHT - LEFT, h: 640 }, 32, 420);
  c.tiles.forEach((tile, i) => {
    const e = phase(t, 0.15 + i * 0.08, 0.6 + i * 0.08);
    const b = boxes[i];
    awardTile(ctx, tile, b.x, b.y + (1 - e) * 30, b.w, b.h, th, e, phase(t, 0.25 + i * 0.08, 0.95));
  });
}

function split (ctx, c, th, t) {
  kicker(ctx, c.kicker, 150, th, phase(t, 0, 0.3));
  const two = c.halves.length > 1;
  const colW = two ? 760 : 1400;
  if (two) {
    const e = phase(t, 0.1, 0.6);
    ctx.fillStyle = th.pill;
    ctx.fillRect(957, 580 - 290 * e, 6, 580 * e);
  }
  // both scores one size, so the halves line up
  const scoreSize = Math.min(...c.halves.map(half => fitSize(ctx, half.score, colW, 250, 900, 100)));
  c.halves.forEach((half, i) => {
    const x = i ? 1040 : LEFT;
    const e = phase(t, 0.15 + i * 0.15, 0.6 + i * 0.15);
    const rise = (1 - e) * 30;
    pill(ctx, half.label, x, 270 + rise, { size: 30, bg: th.pill, color: th.pillText, alpha: e });
    const scoreTop = 380;
    block(ctx, [countText(half.score, phase(t, 0.2 + i * 0.15, 0.95))], x, scoreTop + rise, scoreSize, 900, th.fg, { alpha: e });
    let y = scoreTop + heightOf([''], scoreSize, 1) + 30;
    const line = fitBox(ctx, half.line, { maxW: colW, maxLines: 2, size: 72, weight: 800, min: 40 });
    block(ctx, line.lines, x, y + rise, line.size, 800, th.fg, { alpha: e });
    y += heightOf(line.lines, line.size, 1.1) + 22;
    if (half.sub) {
      const sub = fitBox(ctx, half.sub, { maxW: colW, maxLines: 2, size: 44, weight: 600, min: 28, lh: 1.25 });
      block(ctx, sub.lines, x, y + rise, sub.size, 600, th.muted, { lh: 1.25, alpha: e });
    }
  });
}

function roll (ctx, c, th, t) {
  art(ctx, c.art, CORNER, th, t);
  const a = phase(t, 0, 0.35);
  pill(ctx, c.kicker, LEFT, 120, { size: 30, bg: th.pill, color: th.pillText, alpha: a });
  say(ctx, c.title, LEFT, 340 + (1 - a) * 30, fitSize(ctx, c.title, 1400, 170, 900, 80), 900, th.fg, { alpha: a });
  const count = c.names.length;
  const cols = count > 10 ? 3 : count > 4 ? 2 : 1;
  const rows = Math.ceil(count / cols);
  const rowH = Math.min(110, 520 / rows);
  const size = Math.min(72, Math.round(rowH * 0.62));
  const colW = (RIGHT - LEFT) / cols;
  c.names.forEach((name, i) => {
    const e = phase(t, 0.2 + i * 0.05, 0.55 + i * 0.05);
    const col = Math.floor(i / rows);
    const one = fitOne(ctx, name, colW - 48, size, 800);
    say(ctx, one.text, LEFT + col * colW + (1 - e) * 40, 440 + (i % rows) * rowH + rowH * 0.7, one.size, 800, th.fg, { alpha: e });
  });
}

// what a senior's tile holds, and how tall that stands
function tileParts (ctx, tile, w, h) {
  const inner = w - 2 * TILE_PAD;
  const most = Math.min(150, Math.round(h * 0.36));
  let big;
  if (tile.value != null) {
    big = { size: fitSize(ctx, n(tile.value) + (tile.unit || ''), inner, most, 900, 48), lines: null };
  } else {
    // a short text stays on one line: "Word 7"
    const one = fitSize(ctx, tile.text, inner, most, 900, 40);
    big = one >= most * 0.6 || !/\s/.test(tile.text)
      ? { size: one, lines: [tile.text] }
      : fitBox(ctx, tile.text, { maxW: inner, maxLines: 2, maxH: most * 1.7, size: Math.round(most * 0.8), weight: 900, min: 40, lh: 1 });
  }
  const line = fitBox(ctx, tile.line, { maxW: inner, maxLines: 2, size: Math.min(44, Math.round(h * 0.11)), weight: 700, min: 26 });
  const sub = tile.sub ? fitOne(ctx, tile.sub, inner, 30, 600) : null;
  const pillH = tile.top ? pillHeight(24) + 18 : 0;
  const bigH = heightOf(big.lines || [''], big.size, 1);
  const lineH = 14 + heightOf(line.lines, line.size, 1.1);
  const subH = sub ? 10 + sub.size * 1.02 : 0;
  return { big, line, sub, pillH, bigH, lineH, total: pillH + bigH + lineH + subH };
}

// tall: the tallest tile in its row, so tiles side by side start level
function seniorTile (ctx, tile, parts, x, y, w, h, th, alpha, count, tall) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = th.tile;
  roundRect(ctx, x, y, w, h, 28);
  ctx.fill();
  const { big, line, sub, pillH, bigH, lineH } = parts;
  let at = y + (h - tall) / 2;
  if (tile.top) pill(ctx, 'Team best', x + TILE_PAD, at, { size: 24, bg: CRIMSON, color: '#ffffff' });
  at += pillH;
  const lines = tile.value != null ? [counting(tile.value, count) + (tile.unit || '')] : big.lines;
  block(ctx, lines, x + TILE_PAD, at, big.size, 900, th.fg, { lh: 1 });
  at += bigH + 14;
  block(ctx, line.lines, x + TILE_PAD, at, line.size, 700, th.fg);
  at += lineH - 14 + 10;
  if (sub) say(ctx, sub.text, x + TILE_PAD, at + sub.size * 0.78, sub.size, 600, th.muted);
  ctx.restore();
}

function senior (ctx, c, th, t) {
  // the logo's colors down the left edge
  const edge = phase(t, 0, 0.55);
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, 28, H * edge);
  ctx.fillStyle = CRIMSON;
  ctx.fillRect(28, H * (1 - edge), 14, H * edge);
  const tiles = c.tiles;
  const nameW = tiles.length ? 690 : 1400;
  const name = fitBox(ctx, c.title, { maxW: nameW, maxLines: tiles.length ? 3 : 2, size: tiles.length ? 150 : 210, weight: 900, min: 64, lh: 1 });
  const ribbon = c.ribbon ? fitBox(ctx, c.ribbon, { maxW: nameW, maxLines: 3, size: 44, weight: 700, min: 26, lh: 1.2 }) : null;
  const tagH = pillHeight(30);
  const nameH = heightOf(name.lines, name.size, 1);
  const ribbonH = ribbon ? 44 + pillHeight(26) + 18 + heightOf(ribbon.lines, ribbon.size, 1.2) : 0;
  let y = Math.max(120, 520 - (tagH + 36 + nameH + ribbonH) / 2);
  const a = phase(t, 0.05, 0.4);
  const rise = (1 - a) * 30;
  pill(ctx, c.tag, LEFT, y + rise, { size: 30, bg: CRIMSON, color: '#ffffff', alpha: a });
  y += tagH + 36;
  block(ctx, name.lines, LEFT, y + rise, name.size, 900, th.fg, { lh: 1, alpha: a });
  y += nameH;
  if (ribbon) {
    const r = phase(t, 0.3, 0.7);
    y += 44;
    pill(ctx, 'Champion', LEFT, y, { size: 26, bg: SILVER, color: NAVY, alpha: r });
    y += pillHeight(26) + 18;
    block(ctx, ribbon.lines, LEFT, y, ribbon.size, 700, th.fg, { lh: 1.2, alpha: r });
  }
  if (!tiles.length) return;
  const boxes = grid(tiles.length, tiles.length >= 3 ? 2 : 1, { x: 880, y: 140, w: 920, h: 820 }, 28, tiles.length === 1 ? 440 : 400);
  const parts = tiles.map((tile, i) => tileParts(ctx, tile, boxes[i].w, boxes[i].h));
  const tall = boxes.map(b => Math.max(...boxes.map((o, j) => (o.y === b.y ? parts[j].total : 0))));
  tiles.forEach((tile, i) => {
    const e = phase(t, 0.2 + i * 0.1, 0.6 + i * 0.1);
    const b = boxes[i];
    seniorTile(ctx, tile, parts[i], b.x, b.y + (1 - e) * 30, b.w, b.h, th, e, phase(t, 0.3 + i * 0.1, 1), tall[i]);
  });
}

// a senior's statement, in their words
function quote (ctx, c, th, t) {
  const a = phase(t, 0, 0.4);
  // a curly quote mark, from a serif face
  say(ctx, '“', LEFT - 24, 520, 480, 700, th.shapes[0], { alpha: a, family: 'Georgia, "Times New Roman", serif' });
  const text = fitBox(ctx, c.text, { maxW: RIGHT - LEFT, maxLines: 7, maxH: 500, size: 80, weight: 700, min: 34, lh: 1.25 });
  const textH = heightOf(text.lines, text.size, 1.25);
  const top = Math.max(300, 560 - textH / 2);
  const b = phase(t, 0.15, 0.6);
  block(ctx, text.lines, LEFT, top + (1 - b) * 30, text.size, 700, th.fg, { lh: 1.25, alpha: b });
  const e = phase(t, 0.35, 0.8);
  const rise = (1 - e) * 20;
  say(ctx, '— ' + c.who, LEFT, top + textH + 78 + rise, 48, 800, th.fg, { alpha: e });
  say(ctx, c.tag, LEFT, top + textH + 130 + rise, 34, 600, th.muted, { alpha: e });
}

const LAYOUTS = { cover, hero, list, awards, split, roll, senior, quote };

/**
 * @param {CanvasRenderingContext2D} ctx - of a 1920x1080 canvas
 * @param {object} card - from cardsOf
 * @param {number} t - 0 as the card comes in, 1 once it is all there
 */
export function drawCard (ctx, card, t = 1) {
  const th = THEMES[card.theme] || THEMES.navy;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  LAYOUTS[card.layout](ctx, card, th, clamp(t));
  if (card.layout !== 'cover' && card.footer) footer(ctx, card.footer, th, clamp(t));
  ctx.restore();
}
