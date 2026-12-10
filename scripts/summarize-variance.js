import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT_DIR } from './measure-bundle.js';

/**
 * Aggregates independent measurement sessions (each produced by
 *   npm run measure -- --out-dir=results/variance/session-N
 * on a clean copy / another run) into results/variance/summary.json: the honest spread to expect
 * when somebody else re-runs the study.
 *   node scripts/summarize-variance.js
 */
const DIR = resolve(ROOT_DIR, 'results', 'variance');
const sessions = readdirSync(DIR)
  .filter((d) => /^session-\d+$/.test(d) && existsSync(resolve(DIR, d, 'summary.json')))
  .sort((a, b) => Number(a.split('-')[1]) - Number(b.split('-')[1]));
if (sessions.length === 0) throw new Error('No results/variance/session-N/summary.json found.');

const rows = sessions.map((d) => {
  const s = JSON.parse(readFileSync(resolve(DIR, d, 'summary.json'), 'utf8'));
  const an = s.inp.analysis;
  const cmp = an.comparisons.changeMinusBaseline;
  const aa = an.comparisons.aaMinusBaseline;
  const v = an.variants;
  return {
    session: d,
    generatedAt: s.generatedAt,
    runs: s.inp.runsCount,
    warmupPassesDiscarded: s.inp.warmupPassesDiscarded ?? 0,
    quality: an.quality ? an.quality.status : 'n/a',
    baselinePerRunP95: { median: v.baseline.perRunP95Ms.median, min: v.baseline.perRunP95Ms.min, max: v.baseline.perRunP95Ms.max },
    changePerRunP95: { median: v.change.perRunP95Ms.median, min: v.change.perRunP95Ms.min, max: v.change.perRunP95Ms.max },
    aaPerRunP95: { median: v.aa.perRunP95Ms.median, min: v.aa.perRunP95Ms.min, max: v.aa.perRunP95Ms.max },
    baselineMeanMs: v.baseline.pooledMeanMs,
    changeMeanMs: v.change.pooledMeanMs,
    changeMinusBaselineMeanMs: cmp.meanDiffMs,
    changeMinusBaselineMeanCi95: cmp.meanDiffCi95Ms,
    changeMinusBaselinePooledP95Ms: cmp.pooledP95DiffMs,
    changeMinusBaselinePooledP95Ci95: cmp.pooledP95DiffCi95Ms,
    aaMinusBaselineMeanMs: aa ? aa.meanDiffMs : null,
    pooledSwitchDiffMs: an.perInteractionType.switch ? an.perInteractionType.switch.changeMinusBaselineMeanMs : null,
  };
});

const range = (xs) => ({ min: Math.min(...xs), max: Math.max(...xs) });
const envelope = {
  sessions: rows.length,
  baselinePerRunP95Median: range(rows.map((r) => r.baselinePerRunP95.median)),
  baselinePerRunP95Range: range([...rows.map((r) => r.baselinePerRunP95.min), ...rows.map((r) => r.baselinePerRunP95.max)]),
  changePerRunP95Median: range(rows.map((r) => r.changePerRunP95.median)),
  baselineMeanMs: range(rows.map((r) => r.baselineMeanMs)),
  changeMeanMs: range(rows.map((r) => r.changeMeanMs)),
  changeMinusBaselineMeanMs: range(rows.map((r) => r.changeMinusBaselineMeanMs)),
  aaMinusBaselineMeanMs: range(rows.map((r) => r.aaMinusBaselineMeanMs ?? 0)),
  changeMinusBaselinePooledP95Ms: range(rows.map((r) => r.changeMinusBaselinePooledP95Ms)),
  qualityStatuses: rows.map((r) => `${r.session}: ${r.quality}`),
};

writeFileSync(resolve(DIR, 'summary.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), envelope, sessions: rows }, null, 2)}\n`, 'utf8');

console.log(`\nVariance across ${rows.length} independent sessions (each 12 recorded runs):`);
for (const r of rows) {
  console.log(
    `  ${r.session}: ${r.quality} | per-run p95 median Baseline ${r.baselinePerRunP95.median} (${r.baselinePerRunP95.min}-${r.baselinePerRunP95.max}), Change ${r.changePerRunP95.median} (${r.changePerRunP95.min}-${r.changePerRunP95.max}), A/A ${r.aaPerRunP95.median} | mean INP ${r.baselineMeanMs} -> ${r.changeMeanMs} (diff ${r.changeMinusBaselineMeanMs} ms, A/A ${r.aaMinusBaselineMeanMs})`
  );
}
console.log('Envelope:', JSON.stringify(envelope, null, 2));
