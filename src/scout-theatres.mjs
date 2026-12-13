// Scout wide, then scan narrow: ONE theaterswithshowtimes request lists the
// theatres near a ZIP or "City, ST" that play a watched movie, with every
// format Fandango lists for it (* = a format the watchlist tracks). Use it to
// pick the 3-5 houses worth a seat scan, and to learn Fandango's exact format
// names before putting them in config.json. Needs the scan Chrome running.
//
// Usage: node src/scout-theatres.mjs <zip | "City, ST"> [--date=YYYY-MM-DD]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ensureChromeReady } from './browser.mjs';
import { PolitenessBudget } from './polite.mjs';
import { apiGet } from './fandango-api.mjs';
import { parseLocationQuery, theatresNearPath, parseNearbyTheatres, watchlistHits } from './theatres-core.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cfg = JSON.parse(readFileSync(path.join(ROOT, 'config.json'), 'utf8'));

async function main() {
  const args = process.argv.slice(2);
  const where = args.filter(a => !a.startsWith('--')).join(' ');
  const loc = parseLocationQuery(where);
  if (!loc) throw new Error('Usage: npm run scout-theatres -- <zip | "City, ST"> [--date=YYYY-MM-DD]');
  const dateArg = (args.find(a => a.startsWith('--date=')) || '').slice('--date='.length);
  if (dateArg && !/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) throw new Error(`--date wants YYYY-MM-DD, got "${dateArg}"`); // magic-ok: regex quantifiers spell the YYYY-MM-DD shape
  const date = dateArg || new Date().toLocaleDateString('sv-SE');

  await ensureChromeReady(cfg);
  const json = await apiGet(cfg, new PolitenessBudget(cfg.politeness), theatresNearPath(loc, date), { log: console.log });
  const hits = watchlistHits(parseNearbyTheatres(json), cfg.watchlist?.movies || []);
  const pool = new Set((cfg.watchlist?.theatres || []).map(t => t.id));

  console.log(`${hits.length} theatre(s) near ${where} play a watched movie on ${date}. * = tracked format.\n`);
  for (const t of hits) {
    const tag = pool.has(t.theaterId) ? ' [in pool]' : '';
    console.log(`${t.name}${tag}  ${t.theaterId}  ${t.distance ?? '?'} mi  ${t.city}  slug: ${t.theaterSlug}`);
    for (const h of t.hits) {
      const formats = h.formats.map(f => (h.watched.includes(f) ? `*${f}` : f)).join(', ') || 'standard only';
      console.log(`    ${h.title}: ${formats}`);
    }
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
