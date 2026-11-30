// The name game: a static page like Math practice (client/kshsaa-names/),
// open to everyone, with nothing stored on the server. Its list of people is
// built ahead of time by tools/build-name-game.js.

import { Router, static as serveStatic } from 'express';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';

const router = Router();
const directory = fileURLToPath(new URL('../client/kshsaa-names/', import.meta.url));
const PEOPLE_FILE = new URL('../client/kshsaa-names/people.js', import.meta.url);

// The list of people is about 2 MB, and under a third of that zipped. Nothing
// else on this server is compressed, so this one file is zipped here, once, on
// its first request.
let zipped = null;
function zippedPeople () {
  if (!zipped) {
    const raw = readFileSync(PEOPLE_FILE);
    zipped = { body: gzipSync(raw), etag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 20)}"` };
  }
  return zipped;
}

// Canonical trailing slash keeps the page's relative module URLs in this section.
router.get('/', (req, res, next) => {
  if (!req.originalUrl.split('?')[0].endsWith('/')) {
    return res.redirect(302, '/kshsaa-names/');
  }
  next();
});

router.get('/people.js', (req, res, next) => {
  if (!req.acceptsEncodings('gzip')) { return next(); }
  const { body, etag } = zippedPeople();
  res.set({
    'Content-Type': 'text/javascript; charset=utf-8',
    'Content-Encoding': 'gzip',
    'Cache-Control': 'no-cache',
    Vary: 'Accept-Encoding',
    ETag: etag
  });
  if (req.fresh) { return res.status(304).end(); }
  res.send(body);
});

router.use(serveStatic(directory));

export default router;
