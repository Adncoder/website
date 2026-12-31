// Corrections laid over works.js as the page loads, so a fix needs no
// rebuild. By person, under the name works.js has for them; everything is
// optional:
//
//   'Henrik Ibsen': {
//     who: 'Norwegian playwright (1828–1906)',
//     add: ['The Burial Mound'],                           // works the list lacks
//     forms: { 'The Burial Mound': 'The Warrior\'s Barrow' }, // other titles that count, with | between them
//     rename: { 'Hedda': 'Hedda Gabler' },                 // the old title still counts
//     drop: ['Peer Gynt Suite'],                           // works that aren't theirs
//     leaveOut: true                                       // the whole person
//   }
//
// In forms, "~" before a title marks a plain word: it counts when a player
// types it, but in a question only in italics or quotation marks. "#" marks
// one that questions write in lower case ("paintings of sunflowers"), which
// counts wherever its maker is named. A work added here scores 1 until
// `node tools/build-works-game.js` counts it. That also writes everything here
// into works.js, after which the fix can go.

export const FIXES = {};
