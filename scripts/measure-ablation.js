import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT_DIR } from './measure-bundle.js';
import { measureInpRuns } from './measure-inp.js';
import { buildAblationAnalysis } from './analyze.js';

/**
 * Ablation study: which native-CSS feature explains the Change - Baseline difference?
 *   npm run measure:ablation            full run (builds all variants, 12 rotating runs x 4 variants, ~12 min)
 *   npm run measure:ablation -- --replay recompute statistics from results/ablation/run-*.json (no browser)
 */
const OUT = resolve(ROOT_DIR, 'results', 'ablation');
const args = process.argv.slice(2);
const replay = args.includes('--replay');
const runsArg = args.find((a) => a.startsWith('--runs='));
const runs = runsArg ? Number(runsArg.split('=')[1]) : 12;
const noWrite = args.includes('--no-write');

const fmtCi = (c) => `[${c.low}, ${c.high}]`;

function print(analysis) {
  console.log('\n============================================================================');
  console.log(' ABLATION — which native-CSS feature explains Change - Baseline? (unit: ms)');
  console.log('============================================================================');
  for (const [v, s] of Object.entries(analysis.variants)) {
    console.log(
      `   ${v.padEnd(9)} p95/run median ${s.perRunP95Ms.median} (${s.perRunP95Ms.min}-${s.perRunP95Ms.max}) | pooled p95 ${s.pooledP95Ms} | mean ${s.pooledMeanMs} | switch mean ${s.switchMeanMs} | p95 presentation delay median ${s.p95PresentationDelayMs.median}`
    );
  }
  console.log('----------------------------------------------------------------------------');
  for (const c of Object.values(analysis.comparisons)) {
    console.log(
      `   ${c.label}\n      mean diff ${c.meanDiffMs} ms ${fmtCi(c.meanDiffCi95Ms)}${c.meanDiffSignificant ? ' *' : ''} | pooled p95 diff ${c.pooledP95DiffMs} ms ${fmtCi(c.pooledP95DiffCi95Ms)} | switch mean diff ${c.switchMeanDiffMs} ms ${fmtCi(c.switchMeanDiffCi95Ms)}${c.switchMeanDiffSignificant ? ' *' : ''}`
    );
  }
  console.log('   (* = 95% CI excludes 0)');
  console.log('============================================================================\n');
}

function readRuns() {
  return readdirSync(OUT)
    .filter((f) => /^run-\d+\.json$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
    .map((f) => JSON.parse(readFileSync(resolve(OUT, f), 'utf8')));
}

async function main() {
  if (replay) {
    const logs = readRuns();
    const analysis = buildAblationAnalysis(logs);
    if (args.includes('--write-summary')) {
      writeFileSync(resolve(OUT, 'summary.json'), `${JSON.stringify({ analysis }, null, 2)}\n`, 'utf8');
    }
    print(analysis);
    return;
  }

  console.log('[1/3] Building baseline, change, change-nosq and change-noanchor...');
  execSync('npm run build', { cwd: ROOT_DIR, stdio: 'pipe' });
  execSync('npm run build:ablation', { cwd: ROOT_DIR, stdio: 'pipe' });

  console.log(`[2/3] Running ${runs} rotating runs x 4 variants (4x CPU throttle)... close background apps, keep AC power.`);
  const result = await measureInpRuns({
    runs,
    cpuThrottleRate: 4,
    variants: [
      { name: 'baseline', dist: 'baseline' },
      { name: 'change', dist: 'change' },
      { name: 'nosq', dist: 'change-nosq' },
      { name: 'noanchor', dist: 'change-noanchor' },
    ],
    onRunComplete(r) {
      console.log(
        `  Run #${r.runNumber}/${runs} (${r.executionOrder.join(' -> ')}): p95 baseline ${r.baseline.p95InpMs} | change ${r.change.p95InpMs} | nosq ${r.nosq.p95InpMs} | noanchor ${r.noanchor.p95InpMs}`
      );
    },
  });

  const analysis = buildAblationAnalysis(result.runLogs);
  if (!noWrite) {
    console.log('[3/3] Writing results/ablation/ ...');
    mkdirSync(OUT, { recursive: true });
    for (const r of result.runLogs) writeFileSync(resolve(OUT, `run-${r.runNumber}.json`), `${JSON.stringify(r, null, 2)}\n`, 'utf8');
    writeFileSync(
      resolve(OUT, 'summary.json'),
      `${JSON.stringify({ generatedAt: new Date().toISOString(), chromiumVersion: result.chromiumVersion, analysis }, null, 2)}\n`,
      'utf8'
    );
  }
  print(analysis);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main().catch((e) => { console.error('Ablation failed:', e); process.exit(1); });
