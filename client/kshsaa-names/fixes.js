// Hand fixes to the name game's people, by Wikidata id, for wherever
// Wikidata or the build's reading of it is wrong.
//
// - `key`: the name to count someone's questions by, when quizbowl calls them
//   something other than their family name ("Dante", not "Alighieri"). Only
//   the build tool (tools/build-name-game.js) reads it, so rebuild after
//   changing one.
// - Everything else the page lays over people.js as it loads, so no rebuild:
//   `nations` and `fields` (space-separated codes from vocab.js),
//   `movements` ('|'-separated), `born`, `died`, `hint` ('ancient' or
//   'medieval', for someone with no dates), `forms` ('|'-separated extra names
//   that count), or `drop: true` to leave someone out.

export const FIXES = {
  Q1067: { key: 'Dante' },
  Q307: { key: 'Galileo' },
  Q762: { key: 'Leonardo', forms: 'Leonardo|da Vinci' },
  // "reputed author of the Iliad and the Odyssey", with no dates
  Q6691: { nations: 'gr', hint: 'ancient' },
  // "Queen of England and Ireland": English, for quizbowl
  Q7207: { nations: 'gb' },
  // "Nobel" is nearly always the prize, not the man
  Q23810: { key: 'Alfred Nobel' },
  // "led the Israelites out of Egypt" made him Egyptian
  Q9077: { nations: '' },
  // Claude Michel, the sculptor everyone calls Clodion
  Q2979538: { key: 'Clodion', forms: 'Clodion' }
};
