import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureBundleSizes, printBundleSummary, ROOT_DIR } from './measure-bundle.js';
import { computeSummaryStats, measureInpRuns } from './measure-inp.js';
import { buildInpAnalysis } from './analyze.js';

const DEFAULT_RESULTS_DIR = resolve(ROOT_DIR, 'results');
let RESULTS_DIR = DEFAULT_RESULTS_DIR;

function parseCliArgs(argv) {
  let runs = Number(process.env.MEASURE_RUNS || 12);
  let cpuThrottleRate = Number(process.env.MEASURE_CPU_THROTTLE || 4);
  let writeResults = true;
  let replay = false;
  let writeSummaryInReplay = false;
  let outDir = DEFAULT_RESULTS_DIR;
  let warmup = 1;

  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--runs=')) {
      runs = Number(arg.split('=')[1]);
    } else if (arg.startsWith('--cpu-throttle=')) {
      cpuThrottleRate = Number(arg.split('=')[1]);
    } else if (arg === '--no-write') {
      writeResults = false;
    } else if (arg.startsWith('--out-dir=')) {
      outDir = resolve(ROOT_DIR, arg.split('=')[1]);
    } else if (arg.startsWith('--warmup=')) {
      warmup = Number(arg.split('=')[1]);
    } else if (arg === '--replay') {
      replay = true;
    } else if (arg === '--write-summary') {
      writeSummaryInReplay = true;
    }
  }

  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error(`Invalid --runs value: ${runs}`);
  }
  if (!Number.isFinite(cpuThrottleRate) || cpuThrottleRate < 1) {
    throw new Error(`Invalid --cpu-throttle value: ${cpuThrottleRate}`);
  }

  if (!Number.isInteger(warmup) || warmup < 0) {
    throw new Error(`Invalid --warmup value: ${warmup}`);
  }

  return { runs, cpuThrottleRate, writeResults, replay, writeSummaryInReplay, outDir, warmup };
}

function getPackageVersions() {
  const pkgLockPath = resolve(ROOT_DIR, 'package-lock.json');
  const lock = JSON.parse(readFileSync(pkgLockPath, 'utf8'));
  const pkgs = lock.packages || {};
  return {
    floatingUiDom: pkgs['node_modules/@floating-ui/dom']?.version || 'unknown',
    floatingUiCore: pkgs['node_modules/@floating-ui/core']?.version || 'unknown',
    vite: pkgs['node_modules/vite']?.version || 'unknown',
    playwright: pkgs['node_modules/playwright']?.version || 'unknown',
  };
}

function getMachineMetadata(chromiumVersion) {
  const cpus = os.cpus();
  return {
    osPlatform: os.platform(),
    osRelease: os.release(),
    osType: os.type(),
    arch: os.arch(),
    cpuModel: cpus[0]?.model?.trim() || 'unknown',
    logicalCores: cpus.length,
    totalMemoryGB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
    nodeVersion: process.version,
    chromiumVersion,
    packages: getPackageVersions(),
  };
}

function legacyVariantStats(runLogs, v) {
  const col = (fn) => computeSummaryStats(runLogs.map(fn));
  return {
    rawRunsP95Ms: runLogs.map((r) => r[v].p95InpMs),
    rawRunsP50Ms: runLogs.map((r) => r[v].p50InpMs),
    rawRunsMaxMs: runLogs.map((r) => r[v].maxInpMs),
    rawRunsWebVitalsPageInpMs: runLogs.map((r) => r[v].webVitalsPageInpMs),
    p95InpMs: col((r) => r[v].p95InpMs),
    p50InpMs: col((r) => r[v].p50InpMs),
    maxInpMs: col((r) => r[v].maxInpMs),
    webVitalsPageInpMs: col((r) => r[v].webVitalsPageInpMs),
    p95ProcessingTimeMs: col((r) => r[v].phaseBreakdownMs.p95ProcessingTimeMs),
    p95PresentationDelayMs: col((r) => r[v].phaseBreakdownMs.p95PresentationDelayMs),
  };
}

function printPerInteractionSection(an, fmtCi) {
  console.log('----------------------------------------------------------------------------');
  console.log('3) PER INTERACTION TYPE (mean INP, ms; n = interactions pooled per variant)');
  for (const [type, e] of Object.entries(an.perInteractionType)) {
    const d = e.changeMinusBaselineMeanMs;
    const sig = e.changeMinusBaselineSignificant ? ' *' : '';
    const diffSuffix = d === undefined ? '' : ` | diff ${d} ms, 95% CI ${fmtCi(e.changeMinusBaselineMeanCi95Ms)}${sig}`;
    console.log(
      `   - ${type.padEnd(8)} n=${e.baseline.n} | Baseline mean ${e.baseline.meanMs} (p95 ${e.baseline.p95Ms}) | Change mean ${e.change.meanMs} (p95 ${e.change.p95Ms})${diffSuffix}`
    );
  }
  console.log('   (* = 95% CI excludes 0)');
}

function printEngineAndQualitySection(an) {
  const engineEntries = Object.entries(an.engine || {});
  if (engineEntries.length > 0) {
    console.log('----------------------------------------------------------------------------');
    console.log('4) ENGINE COST OF THE 60-INTERACTION WORKLOAD (median over runs; CPU time is under the 4x throttle)');
    for (const [v, e] of engineEntries) {
      console.log(
        `   - ${v.padEnd(9)} JS heap ${e.jsHeapUsedMB} MB | script ${e.scriptMs} ms | style recalc ${e.recalcStyleMs} ms (${e.recalcStyleCount}x) | layout ${e.layoutMs} ms (${e.layoutCount}x) | DOM nodes ${e.domNodes}`
      );
    }
  }
  if (!an.quality) return;
  console.log('----------------------------------------------------------------------------');
  console.log(`MEASUREMENT QUALITY: ${an.quality.status}`);
  for (const w of an.quality.warnings) console.log(`   ! ${w}`);
  for (const n of an.quality.notes) console.log(`   i ${n}`);
  console.log(`   ${an.quality.advice}`);
}

function printFinalReport(summary) {
  const env = summary.environment;
  const js = summary.bundleSize.shippedJsComparison;
  const an = summary.inp.analysis;
  const fmtCi = (ci) => `[${ci.low}, ${ci.high}]`;
  const line = (label, v) => {
    const s = summary.inp[v].p95InpMs;
    return `   - ${label} p95 INP per run: median ${s.median} ms | range ${s.min}-${s.max} ms (IQR ${s.iqr} ms) | runs: [${summary.inp[v].rawRunsP95Ms.join(', ')}]`;
  };

  console.log('\n============================================================================');
  console.log(' AWAD SEMINAR (D2) — BENCHMARK SUMMARY (200 INTERACTIVE COMPONENTS)');
  console.log('============================================================================');
  console.log(`Machine:   ${env.cpuModel} (${env.logicalCores} threads, ${env.totalMemoryGB} GB RAM)`);
  console.log(`OS / Node: ${env.osType} ${env.osRelease} (${env.arch}) | Node ${env.nodeVersion}`);
  console.log(
    `Versions:  Chromium ${env.chromiumVersion} | Playwright ${env.packages.playwright} | Vite ${env.packages.vite} | @floating-ui/dom ${env.packages.floatingUiDom}`
  );
  console.log(
    `Workload:  ${summary.inp.runsCount} rotating fresh-context runs x ${summary.inp.interactionsPerRun} discrete interactions/run/variant (${summary.inp.cpuThrottleRate}x CPU throttle)`
  );
  console.log('----------------------------------------------------------------------------');
  console.log('1) SHIPPED JAVASCRIPT BUNDLE SIZE (KB = 1000 bytes | KiB = 1024 bytes)');
  console.log(
    `   - Baseline (Floating UI + JS): ${js.baseline.rawKB.toFixed(2)} KB raw (${js.baseline.rawBytes} B) | ${js.baseline.gzipKB.toFixed(2)} KB gzip (${js.baseline.gzipBytes} B)`
  );
  console.log(
    `   - Change   (Native CSS only):  ${js.change.rawKB.toFixed(2)} KB raw (${js.change.rawBytes} B) | ${js.change.gzipKB.toFixed(2)} KB gzip (${js.change.gzipBytes} B)`
  );
  console.log(
    `   - Delta:                       ${js.delta.rawKB.toFixed(2)} KB raw (${js.delta.rawPercent}%) | ${js.delta.gzipKB.toFixed(2)} KB gzip (${js.delta.gzipPercent}%)`
  );
  console.log('----------------------------------------------------------------------------');
  console.log(`2) INTERACTION TO NEXT PAINT (INP), ${summary.inp.runsCount} RUNS (unit: ms)`);
  console.log(line('Baseline      ', 'baseline'));
  console.log(line('Change        ', 'change'));
  if (summary.inp.aa) console.log(line('Baseline copy ', 'aa') + '   <- A/A control');
  for (const [v, label] of [['baseline', 'Baseline'], ['change', 'Change'], ['aa', 'A/A copy']]) {
    const p = an.variants[v];
    if (!p) continue;
    console.log(
      `   - Pooled ${label.padEnd(8)} (${p.interactionsPooled} interactions): p95 ${p.pooledP95Ms} ms, 95% CI ${fmtCi(p.pooledP95Ci95Ms)} | p50 ${p.pooledP50Ms} ms`
    );
  }
  const c = an.comparisons.changeMinusBaseline;
  console.log(
    `   - Change - Baseline: pooled p95 diff ${c.pooledP95DiffMs} ms, 95% CI ${fmtCi(c.pooledP95DiffCi95Ms)} | mean diff ${c.meanDiffMs} ms, 95% CI ${fmtCi(c.meanDiffCi95Ms)}`
  );
  if (an.comparisons.aaMinusBaseline) {
    const a = an.comparisons.aaMinusBaseline;
    console.log(
      `   - A/A (copy - Baseline): pooled p95 diff ${a.pooledP95DiffMs} ms, 95% CI ${fmtCi(a.pooledP95DiffCi95Ms)} | noise floor (median |per-run p95 diff|) ${an.noiseFloorMs} ms`
    );
  }
  console.log(`   - VERDICT: ${an.verdict}`);
  printPerInteractionSection(an, fmtCi);
  printEngineAndQualitySection(an);
  console.log('============================================================================\n');
}

function readRunLogs() {
  const files = readdirSync(RESULTS_DIR)
    .filter((f) => /^run-\d+\.json$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  if (files.length === 0) throw new Error('No results/run-N.json found to replay.');
  return files.map((f) => JSON.parse(readFileSync(resolve(RESULTS_DIR, f), 'utf8')));
}

function buildSummary({ runLogs, bundleReport, environment, cpuThrottleRate, generatedAt, warmupPasses }) {
  const analysis = buildInpAnalysis(runLogs);
  const hasAA = Boolean(runLogs[0].aa);
  const inp = {
    unit: 'ms',
    eventTimingQuantizationNote:
      'Per W3C Event Timing API specification, Chromium quantizes interaction durations to multiples of 8 ms with a minimum observable durationThreshold floor of 16 ms. Sub-16 ms interactions are counted in the <=8 ms bucket so p50/p95 denominators reflect all 60 discrete interactions per run.',
    runsCount: runLogs.length,
    ...(warmupPasses === undefined ? {} : { warmupPassesDiscarded: warmupPasses }),
    cpuThrottleRate,
    interactionsPerRun: runLogs[0].baseline.scriptedInteractions,
    baseline: legacyVariantStats(runLogs, 'baseline'),
    change: legacyVariantStats(runLogs, 'change'),
    ...(hasAA ? { aa: legacyVariantStats(runLogs, 'aa') } : {}),
    comparison: {
      medianP95DeltaMs: Number(
        (
          computeSummaryStats(runLogs.map((r) => r.change.p95InpMs)).median -
          computeSummaryStats(runLogs.map((r) => r.baseline.p95InpMs)).median
        ).toFixed(2)
      ),
    },
    analysis,
  };
  return {
    generatedAt,
    study: {
      code: 'D2',
      topic: 'CSS replacing JavaScript: anchor positioning, popover, container style queries',
      componentCount: 200,
    },
    environment,
    bundleSize: {
      unitDefinitions: bundleReport.unitDefinitions,
      shippedJsComparison: bundleReport.shippedJsComparison,
      cssComparison: bundleReport.cssComparison,
      htmlComparison: bundleReport.htmlComparison,
      totalPayloadComparison: bundleReport.totalPayloadComparison,
    },
    inp,
  };
}

async function runReplay({ writeSummaryInReplay }) {
  console.log('[replay] Recomputing statistics from results/run-*.json (no browser, no build)...');
  const runLogs = readRunLogs();
  const bundleReport = JSON.parse(readFileSync(resolve(RESULTS_DIR, 'bundle-size.json'), 'utf8'));
  const oldSummaryPath = resolve(RESULTS_DIR, 'summary.json');
  const prev = existsSync(oldSummaryPath) ? JSON.parse(readFileSync(oldSummaryPath, 'utf8')) : null;
  const summary = buildSummary({
    runLogs,
    bundleReport,
    environment: prev?.environment || getMachineMetadata(runLogs[0].chromiumVersion),
    cpuThrottleRate: runLogs[0].cpuThrottleRate,
    generatedAt: prev?.generatedAt || new Date().toISOString(),
    warmupPasses: prev?.inp?.warmupPassesDiscarded,
  });
  if (writeSummaryInReplay) {
    writeFileSync(oldSummaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    console.log('[replay] results/summary.json rewritten.');
  }
  printFinalReport(summary);
  return summary;
}

export async function runFullMeasurement() {
  const { runs, cpuThrottleRate, writeResults, replay, writeSummaryInReplay, outDir, warmup } = parseCliArgs(process.argv);
  RESULTS_DIR = outDir;
  if (replay) return runReplay({ writeSummaryInReplay });

  console.log(`[1/3] Building production apps and measuring shipped bundle sizes...`);
  const isDefaultOut = RESULTS_DIR === DEFAULT_RESULTS_DIR;
  const bundleReport = measureBundleSizes({ runBuild: true, writeResult: writeResults && isDefaultOut });
  if (writeResults && !isDefaultOut) {
    mkdirSync(RESULTS_DIR, { recursive: true });
    writeFileSync(resolve(RESULTS_DIR, 'bundle-size.json'), `${JSON.stringify(bundleReport, null, 2)}\n`, 'utf8');
  }
  printBundleSummary(bundleReport);

  console.log(
    `\n[2/3] Running ${runs} rotating Playwright Chromium INP runs (Baseline, Change, A/A Baseline copy; ${cpuThrottleRate}x CPU throttle, cache disabled)...`
  );
  console.log('      Tip: close background apps and plug in AC power; do not touch the machine while it runs.');
  if (warmup > 0) console.log(`      ${warmup} discarded warm-up pass(es) of every variant run first (cold-clone effects), then ${runs} recorded runs.`);
  const inpResult = await measureInpRuns({
    runs,
    cpuThrottleRate,
    warmupPasses: warmup,
    onWarmupComplete(n, total) {
      console.log(`  Warm-up ${n}/${total} done (discarded).`);
    },
    onRunComplete(runRecord) {
      console.log(
        `  Run #${runRecord.runNumber}/${runs} (order: ${runRecord.executionOrder.join(' -> ')}): ` +
          `Baseline p95 = ${runRecord.baseline.p95InpMs} ms | Change p95 = ${runRecord.change.p95InpMs} ms | A/A copy p95 = ${runRecord.aa.p95InpMs} ms`
      );
    },
  });

  const summary = buildSummary({
    runLogs: inpResult.runLogs,
    bundleReport,
    environment: getMachineMetadata(inpResult.chromiumVersion),
    cpuThrottleRate,
    generatedAt: new Date().toISOString(),
    warmupPasses: warmup,
  });

  if (writeResults) {
    console.log(`\n[3/3] Writing raw run logs and summary to results/...`);
    mkdirSync(RESULTS_DIR, { recursive: true });
    for (const runLog of inpResult.runLogs) {
      const runPath = resolve(RESULTS_DIR, `run-${runLog.runNumber}.json`);
      writeFileSync(runPath, `${JSON.stringify(runLog, null, 2)}\n`, 'utf8');
    }
    const summaryPath = resolve(RESULTS_DIR, 'summary.json');
    writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  }

  printFinalReport(summary);
  return summary;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runFullMeasurement().catch((err) => {
    console.error('Measurement failed:', err);
    process.exit(1);
  });
}
