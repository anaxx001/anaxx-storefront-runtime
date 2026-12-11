/**
 * Measure the four URLs the Phase 1 brief names, under Lighthouse's default
 * mobile profile (Slow 4G simulated + 4x CPU slowdown).
 *
 * Each URL runs N times; we keep every raw report and report the median of the
 * scored metrics so a single noisy run cannot become the headline number.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const RUNS = Number(process.env.RUNS || 2);
const CHROME = process.env.CHROME_PATH;
const OUT = process.env.PERF_OUT || '/tmp/lh';

const URLS = [
  ['runtime-starter', 'https://anaxx-storefront-preview.pages.dev/s/velora-hair'],
  ['runtime-growth', 'https://anaxx-storefront-preview.pages.dev/s/neria-skin'],
  ['legacy-starter', 'https://velora-hair-starter.pages.dev'],
  ['legacy-growth', 'https://neria-skin-growth.pages.dev'],
];

const METRICS = [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'speed-index',
  'total-byte-weight',
  'dom-size',
];

mkdirSync(OUT, { recursive: true });
const all = {};

for (const [label, url] of URLS) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const file = `${OUT}/${label}-${i + 1}.json`;
    const args = [
      'lighthouse', url,
      '--output=json', `--output-path=${file}`,
      '--only-categories=performance',
      '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
      '--quiet',
    ];
    const r = spawnSync('npx', args, { stdio: 'inherit', env: process.env, timeout: 240_000 });
    if (r.status !== 0) { console.error(`${label} run ${i + 1} failed (${r.status})`); continue; }
    const j = JSON.parse(readFileSync(file, 'utf8'));
    const row = { score: j.categories.performance.score };
    for (const m of METRICS) row[m] = j.audits[m]?.numericValue ?? null;
    runs.push(row);
    console.log(`${label} run ${i + 1}: score ${(row.score * 100).toFixed(0)} LCP ${Math.round(row['largest-contentful-paint'])} TBT ${Math.round(row['total-blocking-time'])}`);
  }
  const median = (k) => {
    const v = runs.map((x) => x[k]).filter((x) => x != null).sort((a, b) => a - b);
    if (!v.length) return null;
    return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  };
  const summary = {};
  for (const k of ['score', ...METRICS]) summary[k] = median(k);
  all[label] = { url, runs, summary };
  console.log(label, JSON.stringify(summary));
}

writeFileSync(`${OUT}/summary.json`, JSON.stringify(all, null, 2));
console.log('wrote', `${OUT}/summary.json`);
