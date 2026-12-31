// Reading titles: making two ways of writing the same title comparable. The
// page (through game.js), the build tool (tools/build-works-game.js), and the
// tests share it.

// words that don't tell titles apart, in the languages titles come in
const SMALL = new Set(('a an the of in on at to for from by with and or ' +
  'la le les l de du des d et un une au aux el los las y il lo gli i e der die das den dem ein eine und').split(' '));

// the same word in British and American spelling
const SPELLINGS = [
  [/colour/g, 'color'], [/honour/g, 'honor'], [/labour/g, 'labor'], [/favour/g, 'favor'], [/neighbour/g, 'neighbor'],
  [/theatre/g, 'theater'], [/centre\b/g, 'center'], [/\bgrey\b/g, 'gray'], [/judgement/g, 'judgment'], [/traveller/g, 'traveler'],
  [/isation\b/g, 'ization'], [/ising\b/g, 'izing'], [/\bst\b/g, 'saint'], [/\bmr\b/g, 'mister'], [/\bmrs\b/g, 'missus'], [/\bdr\b/g, 'doctor'],
  // "K525", "KV 525", and "Opus 92" as "K. 525" and "Op. 92"
  [/\b(op|opus|k|kv|d|bwv|rv|hwv)(?=\d)/g, '$1 '], [/\bopus (?=\d)/g, 'op '], [/\b(kv|kochel|koechel) (?=\d)/g, 'k ']
];

const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS = 'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const ROMAN = { ii: 2, iii: 3, iv: 4, vi: 6, vii: 7, viii: 8, ix: 9, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16, xvii: 17, xviii: 18, xix: 19, xx: 20 };
// a lone I, V, or X is a numeral only after one of these
const COUNTED = new Set('part act book volume vol no number symphony sonata concerto quartet henry edward richard composition improvisation'.split(' '));

/** Lower-case words with no accents or punctuation: "Doña Rosita, or..." is "dona rosita or". */
export function plain (text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/[đð]/g, 'd').replace(/þ/g, 'th').replace(/ı/g, 'i')
    .replace(/&/g, ' and ').replace(/♭/g, ' flat ').replace(/♯/g, ' sharp ')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/[’'‘ʼ`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// "nineteen eighty four" is 1984, "one hundred" 100, "one thousand and one" 1001
function numberAt (words, start) {
  let total = 0;
  let chunk = null; // below a thousand, so far
  let i = start;
  for (; i < words.length; i++) {
    const word = words[i];
    const unit = UNITS.indexOf(word);
    const ten = TENS.indexOf(word);
    if (word === 'and' && i > start && /^(hundred|thousand)$/.test(words[i - 1]) && (UNITS.includes(words[i + 1]) || TENS.includes(words[i + 1]))) { continue; }
    if (unit >= 0) {
      const afterTens = chunk !== null && chunk % 100 >= 20 && chunk % 10 === 0 && unit > 0 && unit < 10;
      if (chunk === null || afterTens || (chunk >= 100 && chunk % 100 === 0)) {
        chunk = (chunk ?? 0) + unit;
      } else if (chunk >= 10 && chunk < 100 && unit >= 10 && total === 0) {
        chunk = chunk * 100 + unit; // nineteen fourteen
      } else {
        break;
      }
    } else if (ten > 0) {
      if (chunk === null || (chunk >= 100 && chunk % 100 === 0)) {
        chunk = (chunk ?? 0) + ten * 10;
      } else if (chunk >= 10 && chunk < 100 && total === 0) {
        chunk = chunk * 100 + ten * 10; // nineteen eighty
      } else {
        break;
      }
    } else if (word === 'hundred' && chunk !== null && chunk < 100) {
      chunk *= 100;
    } else if (word === 'thousand' && chunk !== null && total === 0) {
      total = chunk * 1000;
      chunk = null;
    } else {
      break;
    }
  }
  return i === start ? null : { value: total + (chunk ?? 0), next: i };
}

// number words, ordinals, and Roman numerals as digits; "No. 5" as "5"
function withDigits (words) {
  const out = [];
  for (let i = 0; i < words.length;) {
    const word = words[i];
    const found = numberAt(words, i);
    if (found) {
      out.push(String(found.value));
      i = found.next;
      continue;
    }
    const ordinal = ORDINALS.indexOf(word);
    if (ordinal > 0) {
      out.push(String(ordinal));
    } else if (/^\d+(st|nd|rd|th)$/.test(word)) {
      out.push(word.replace(/\D/g, ''));
    } else if (ROMAN[word] && i > 0) {
      out.push(String(ROMAN[word]));
    } else if (/^[ivx]$/.test(word) && COUNTED.has(words[i - 1])) {
      out.push({ i: '1', v: '5', x: '10' }[word]);
    } else {
      out.push(word);
    }
    i++;
  }
  return out.filter((word, i) => !((word === 'no' || word === 'number' || word === 'nr') && /^\d+$/.test(out[i + 1] ?? '')));
}

// kinds of works told apart by number, where "5th Symphony" is "Symphony No. 5"
const NUMBERED = new Set(('symphony sonata concerto quartet quintet sextet trio suite rhapsody etude nocturne prelude waltz polonaise mazurka ballade scherzo ' +
  'impromptu partita dance mass cantata gymnopedie gnossienne caprice study composition improvisation serenade divertimento humoresque ' +
  'bagatelle invention fugue ballet organum interlude preludes').split(' '));

/**
 * A title's telling words: small words dropped, numbers as digits, American
 * spelling. Words of a numbered piece are sorted, so order doesn't matter.
 * @param {string} title
 * @returns {string[]}
 */
export function keyWords (title) {
  let text = plain(title);
  for (const [from, to] of SPELLINGS) { text = text.replace(from, to); }
  let all = withDigits(text.split(' ').filter(Boolean));
  const numbered = isNumbered(all);
  if (numbered) { all = withoutKey(all.join(' ')).split(' '); }
  // a key's letter tells pieces apart, though "a", "d", and "e" are small words too
  const telling = all.filter((word, i) => !SMALL.has(word) || (/^[ade]$/.test(word) && /^(flat|sharp|major|minor)$/.test(all[i + 1] ?? '')));
  const words = telling.length ? telling : all;
  return numbered ? [...words].sort() : words;
}

// "symphony 3 in e flat major op 55" is "symphony 3", but "waltz in d flat
// major op 64 1" has nothing else to go by
function withoutKey (text) {
  const short = text
    .replace(/ in [a-g]( flat| sharp)?( major| minor)?(?= |$)/, '')
    .replace(/ (op|opus|k|kv|bwv|rv|woo|hwv|wab) \d+[a-z]?( \d+)?(?= |$)/, '');
  return /\d/.test(short) ? short : text;
}

export function isNumbered (words) {
  return words.some(word => /^\d{1,3}$/.test(word)) && words.some(word => NUMBERED.has(word));
}

/** keyWords as one string, to look up. */
export function keyOf (title) {
  return keyWords(title).join(' ');
}

/** A title's main part: "Waverley; or, 'Tis Sixty Years Since" is "Waverley". */
export function mainPart (title) {
  const head = String(title).split(/: |; | [–—] |, (?:or|ou|oder|ossia),? (?=the |a |an |how |l[ea]? |les |l['’]|die |der |das |[A-Z'’‘])| or, /)[0].replace(/[,\s]+$/, '').trim();
  return head.length >= 3 ? head : String(title);
}

const bare = text => plain(text).replace(/^(the|a|an) (?=.)/, '');

/**
 * Which titles on a person's list go by their main part alone. Not one that
 * two of their works share ("Nocturne: Blue and Gold"), nor one that's
 * another work's title, nor another title's label ("Venice: The Feast Day of
 * Saint Roch" for The Feast Day of Saint Roch).
 * @param {{ title: string, forms: string[] }[]} works
 * @returns {(work: object, form: string) => string|null} the main part of one of a work's titles
 */
export function mainsOf (works) {
  const titles = new Map(); // title -> the work it belongs to
  const sharers = new Map(); // main part -> the works that have it
  const read = ({ title }, form) => {
    const main = mainPart(form);
    if (main === form) { return null; }
    if (form === title) { return main; }
    const telling = new Set(keyWords(title));
    return keyWords(main).some(word => telling.has(word)) ? main : null;
  };
  for (const work of works) { titles.set(bare(work.title), work); }
  for (const work of works) {
    for (const form of [work.title, ...work.forms]) {
      const main = read(work, form);
      if (!main) { continue; }
      if (!sharers.has(bare(main))) { sharers.set(bare(main), new Set()); }
      sharers.get(bare(main)).add(work);
    }
  }
  return (work, form) => {
    const main = read(work, form);
    return main && sharers.get(bare(main)).size === 1 && (titles.get(bare(main)) ?? work) === work ? main : null;
  };
}
