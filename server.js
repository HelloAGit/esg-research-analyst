import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import analyse from './api/analyse.mjs';
import research from './api/research.mjs';
import compare from './api/compare.mjs';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(express.json({ limit: '250kb' }));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  return next(err);
});

app.all('/api/analyse', (req, res, next) => {
  Promise.resolve(analyse(req, res)).catch(next);
});

app.all('/api/research', (req, res, next) => {
  Promise.resolve(research(req, res)).catch(next);
});

app.all('/api/compare', (req, res, next) => {
  Promise.resolve(compare(req, res)).catch(next);
});

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Canopy server running at http://0.0.0.0:${PORT}`);
});
