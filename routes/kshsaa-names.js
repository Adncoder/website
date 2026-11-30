// The name game: a static page like Math practice (client/kshsaa-names/),
// open to everyone, with nothing stored on the server. Its list of people is
// built ahead of time by tools/build-name-game.js.

import { Router, static as serveStatic } from 'express';
import { fileURLToPath } from 'url';

const router = Router();
const directory = fileURLToPath(new URL('../client/kshsaa-names/', import.meta.url));

// Canonical trailing slash keeps the page's relative module URLs in this section.
router.get('/', (req, res, next) => {
  if (!req.originalUrl.split('?')[0].endsWith('/')) {
    return res.redirect(302, '/kshsaa-names/');
  }
  next();
});

router.use(serveStatic(directory));

export default router;
