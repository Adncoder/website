// The works game: a static page like the name game (client/kshsaa-works/),
// open to everyone, with nothing stored on the server. Its list of works is
// counted ahead of time by tools/build-works-game.js.

import { Router, static as serveStatic } from 'express';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';

const router = Router();
const directory = fileURLToPath(new URL('../client/kshsaa-works/', import.meta.url));
const WORKS_FILE = new URL('../client/kshsaa-works/works.js', import.meta.url);

// The list of works is about 4 MB, and under a half of that zipped. It is
// zipped here, once, on its first request, as the name game's list is.
let zipped = null;
function zippedWorks () {
  if (!zipped) {
    const raw = readFileSync(WORKS_FILE);
    zipped = { body: gzipSync(raw), etag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 20)}"` };
  }
  return zipped;
}

// Canonical trailing slash keeps the page's relative module URLs in this section.
router.get('/', (req, res, next) => {
  if (!req.originalUrl.split('?')[0].endsWith('/')) {
    return res.redirect(302, '/kshsaa-works/');
  }
  next();
});

router.get('/works.js', (req, res, next) => {
  if (!req.acceptsEncodings('gzip')) { return next(); }
  const { body, etag } = zippedWorks();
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
