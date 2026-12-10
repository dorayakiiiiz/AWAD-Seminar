import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT_DIR } from './measure-bundle.js';

/**
 * `npm run verify` — checks YOUR last `npm run measure` against the claims of REPORT.md that do not
 * depend on how fast your machine is. Absolute milliseconds differ between machines (they scale with
 * CPU speed and background load); these claims are about sizes, differences and the A/A noise control.
 *
 * Reads results/summary.json (written by `npm run measure`), results/bundle-size.json, and, when
 * present, results/ablation/summary.json and results/variance/summary.json.
 * PASS = claim holds, WARN = cannot be judged (noisy session / not re-run), FAIL = claim contradicted
 * by a stable session. Exit code 1 only when something FAILs.
 */
const read = (rel) => JSON.parse(readFileSync(resolve(ROOT_DIR, rel), 'utf8'));
const has = (rel) => existsSync(resolve(ROOT_DIR, rel));

if (!has('results/summary.json') || !has('results/bundle-size.json')) {
  console.error('results/summary.json or results/bundle-size.json is missing. Run `npm run measure` first.');
  process.exit(2);
}

const summary = read('results/summary.json');
const bundle = read('results/bundle-size.json');
const an = summary.inp.analysis;
const quality = an.quality || { status: 'GOOD', warnings: [], notes: [] };
const stable = quality.status === 'GOOD';
const base = an.variants.baseline;
const cmp = an.comparisons.changeMinusBaseline;
const aa = an.comparisons.aaMinusBaseline;

const checks = [];
const add = (claim, ok, detail, { needsStable = false } = {}) => {
  let status = ok ? 'PASS' : 'FAIL';
  if (!ok && needsStable && !stable) status = 'WARN';
  checks.push({ claim, status, detail: !ok && status === 'WARN' ? `${detail} (session is NOISY, so this is inconclusive, not a contradiction)` : detail });
};

// ---- machine-independent, deterministic ----
const js = bundle.shippedJsComparison;
add('Change ships 0 bytes of JavaScript', js.change.rawBytes === 0, `Change JS = ${js.change.rawBytes} B`);
add(
  'Replacing Floating UI + listeners removes the whole shipped JS (-100%)',
  js.delta.gzipPercent === -100,
  `Baseline JS ${js.baseline.gzipBytes} B gzip -> Change ${js.change.gzipBytes} B (${js.delta.gzipPercent}%)`
);
const tot = bundle.totalPayloadComparison.delta.gzipPercent;
add('Total HTML+CSS+JS gzip payload drops by roughly a quarter (-20% to -30%)', tot <= -20 && tot >= -30, `total gzip ${tot}% (report: -25.24%)`);

// ---- INP: relative claims, only meaningful in a stable session ----
add('Session quality is GOOD (A/A control and per-run spread are stable)', stable, stable ? 'stable' : quality.warnings.join(' | '));
if (aa) {
  add(
    'A/A control: two measurements of the same build agree (|mean diff| <= 1.5 ms, 95% CI contains 0)',
    Math.abs(aa.meanDiffMs) <= 1.5 && aa.meanDiffCi95Ms.low <= 0 && aa.meanDiffCi95Ms.high >= 0,
    `A/A mean diff ${aa.meanDiffMs} ms, CI [${aa.meanDiffCi95Ms.low}, ${aa.meanDiffCi95Ms.high}]`
  );
}
add(
  'p95 INP: Change is NOT measurably faster than Baseline (CI of the pooled p95 difference is not entirely below 0)',
  cmp.pooledP95DiffCi95Ms.high >= 0,
  `pooled p95 diff ${cmp.pooledP95DiffMs} ms, CI [${cmp.pooledP95DiffCi95Ms.low}, ${cmp.pooledP95DiffCi95Ms.high}]`,
  { needsStable: true }
);
const bigRegression = Math.max(16, 0.25 * base.pooledP95Ms);
add(
  `p95 INP: Change is NOT dramatically slower (pooled p95 diff <= max(16 ms, 25% of Baseline p95 = ${bigRegression} ms))`,
  cmp.pooledP95DiffMs <= bigRegression,
  `pooled p95 diff ${cmp.pooledP95DiffMs} ms (Baseline pooled p95 ${base.pooledP95Ms} ms)`,
  { needsStable: true }
);
const meanLimit = 0.15 * base.pooledMeanMs;
add(
  `Mean INP: Change within +/-15% of Baseline (+/-${meanLimit.toFixed(2)} ms)`,
  Math.abs(cmp.meanDiffMs) <= meanLimit,
  `mean diff ${cmp.meanDiffMs} ms, CI [${cmp.meanDiffCi95Ms.low}, ${cmp.meanDiffCi95Ms.high}] (Baseline mean ${base.pooledMeanMs} ms)`,
  { needsStable: true }
);

// ---- ablation: re-checks the committed (or your own) ablation log ----
if (has('results/ablation/summary.json')) {
  const ab = read('results/ablation/summary.json').analysis.comparisons;
  const sq = ab.changeMinusNosq;
  const an2 = ab.changeMinusNoanchor;
  add(
    'Ablation (results/ablation): Container Style Queries add no measurable cost (95% CI of Change - noSQ contains 0)',
    sq.meanDiffCi95Ms.low <= 0 && sq.meanDiffCi95Ms.high >= 0,
    `Change - noSQ mean ${sq.meanDiffMs} ms, CI [${sq.meanDiffCi95Ms.low}, ${sq.meanDiffCi95Ms.high}]`
  );
  add(
    'Ablation (results/ablation): Anchor Positioning is the costly part (95% CI of Change - noAnchor above 0)',
    an2.meanDiffCi95Ms.low > 0,
    `Change - noAnchor mean ${an2.meanDiffMs} ms, CI [${an2.meanDiffCi95Ms.low}, ${an2.meanDiffCi95Ms.high}] (re-run with npm run measure:ablation to check on your machine)`
  );
}

// ---- compare with the spread we observed across independent sessions ----
if (has('results/variance/summary.json')) {
  const { envelope } = read('results/variance/summary.json');
  const m = base.perRunP95Ms.median;
  const inside = m >= envelope.baselinePerRunP95Median.min && m <= envelope.baselinePerRunP95Median.max;
  checks.push({
    claim: 'Your Baseline per-run p95 median lies inside the range we saw across independent sessions',
    status: inside ? 'PASS' : 'WARN',
    detail: `yours ${m} ms; our sessions ${envelope.baselinePerRunP95Median.min}-${envelope.baselinePerRunP95Median.max} ms (a slower / busier machine shifts absolute values, not the conclusions)`,
  });
}

console.log('\n==================== npm run verify ====================');
console.log(`Machine: ${summary.environment.cpuModel} | Chromium ${summary.environment.chromiumVersion} | runs ${summary.inp.runsCount} | session ${quality.status}`);
for (const c of checks) {
  console.log(`[${c.status}] ${c.claim}\n       ${c.detail}`);
}
for (const n of quality.notes || []) console.log(`[INFO] ${n}`);
const count = (s) => checks.filter((c) => c.status === s).length;
console.log(`\n${count('PASS')} PASS, ${count('WARN')} WARN, ${count('FAIL')} FAIL`);
if (count('WARN') > 0 && !stable) console.log('Advice: ' + quality.advice);
console.log('========================================================\n');
process.exit(count('FAIL') > 0 ? 1 : 0);
