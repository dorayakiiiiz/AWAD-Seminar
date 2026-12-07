import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureBundleSizes, printBundleSummary, ROOT_DIR } from './measure-bundle.js';
import { computeSummaryStats, measureInpRuns } from './measure-inp.js';

const RESULTS_DIR = resolve(ROOT_DIR, 'results');

function parseCliArgs(argv) {
  let runs = Number(process.env.MEASURE_RUNS || 5);
  let cpuThrottleRate = Number(process.env.MEASURE_CPU_THROTTLE || 4);
  let writeResults = true;

  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--runs=')) {
      runs = Number(arg.split('=')[1]);
    } else if (arg.startsWith('--cpu-throttle=')) {
      cpuThrottleRate = Number(arg.split('=')[1]);
    } else if (arg === '--no-write') {
      writeResults = false;
    }
  }

  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error(`Invalid --runs value: ${runs}`);
  }
  if (!Number.isFinite(cpuThrottleRate) || cpuThrottleRate < 1) {
    throw new Error(`Invalid --cpu-throttle value: ${cpuThrottleRate}`);
  }

  return { runs, cpuThrottleRate, writeResults };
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

function printFinalReport(summary) {
  const env = summary.environment;
  const js = summary.bundleSize.shippedJsComparison;
  const baseP95 = summary.inp.baseline.p95InpMs;
  const changeP95 = summary.inp.change.p95InpMs;
  const baseP50 = summary.inp.baseline.p50InpMs;
  const changeP50 = summary.inp.change.p50InpMs;
  const baseMax = summary.inp.baseline.maxInpMs;
  const changeMax = summary.inp.change.maxInpMs;

  console.log('\n============================================================================');
  console.log(' AWAD SEMINAR (D2) — BENCHMARK SUMMARY (200 INTERACTIVE COMPONENTS)');
  console.log('============================================================================');
  console.log(`Machine:   ${env.cpuModel} (${env.logicalCores} threads, ${env.totalMemoryGB} GB RAM)`);
  console.log(`OS / Node: ${env.osType} ${env.osRelease} (${env.arch}) | Node ${env.nodeVersion}`);
  console.log(
    `Versions:  Chromium ${env.chromiumVersion} | Playwright ${env.packages.playwright} | Vite ${env.packages.vite} | @floating-ui/dom ${env.packages.floatingUiDom}`
  );
  console.log(
    `Workload:  ${summary.inp.runsCount} interleaved fresh-context runs x ${summary.inp.interactionsPerRun} discrete interactions/run (${summary.inp.cpuThrottleRate}x CPU throttle)`
  );
  console.log('----------------------------------------------------------------------------');
  console.log('1) SHIPPED JAVASCRIPT BUNDLE SIZE (KB = 1000 bytes | KiB = 1024 bytes)');
  console.log(
    `   - Baseline (Floating UI + JS): ${js.baseline.rawKB.toFixed(2)} KB raw (${js.baseline.rawKiB.toFixed(2)} KiB / ${js.baseline.rawBytes} B) | ${js.baseline.gzipKB.toFixed(2)} KB gzip (${js.baseline.gzipKiB.toFixed(2)} KiB / ${js.baseline.gzipBytes} B)`
  );
  console.log(
    `   - Change   (Native CSS only):  ${js.change.rawKB.toFixed(2)} KB raw (${js.change.rawKiB.toFixed(2)} KiB / ${js.change.rawBytes} B) | ${js.change.gzipKB.toFixed(2)} KB gzip (${js.change.gzipKiB.toFixed(2)} KiB / ${js.change.gzipBytes} B)`
  );
  console.log(
    `   - Delta:                       ${js.delta.rawKB.toFixed(2)} KB raw (${js.delta.rawPercent}%) | ${js.delta.gzipKB.toFixed(2)} KB gzip (${js.delta.gzipPercent}%)`
  );
  console.log('----------------------------------------------------------------------------');
  console.log(`2) INTERACTION TO NEXT PAINT (INP) ACROSS ${summary.inp.runsCount} RUNS (unit: ms)`);
  console.log(
    `   - Baseline p95 INP: median ${baseP95.median} ms | range ${baseP95.min}-${baseP95.max} ms (spread ${baseP95.spreadMinMax} ms, IQR ${baseP95.iqr} ms) | runs: [${summary.inp.baseline.rawRunsP95Ms.join(', ')}]`
  );
  console.log(
    `   - Change   p95 INP: median ${changeP95.median} ms | range ${changeP95.min}-${changeP95.max} ms (spread ${changeP95.spreadMinMax} ms, IQR ${changeP95.iqr} ms) | runs: [${summary.inp.change.rawRunsP95Ms.join(', ')}]`
  );
  console.log(
    `   - Median p95 Delta: ${summary.inp.comparison.medianP95DeltaMs} ms (${summary.inp.comparison.medianP95DeltaPercent}%)`
  );
  console.log(
    `   - Secondary p50 INP: Baseline median ${baseP50.median} ms (${baseP50.min}-${baseP50.max} ms) vs Change median ${changeP50.median} ms (${changeP50.min}-${changeP50.max} ms)`
  );
  console.log(
    `   - Secondary max INP: Baseline median ${baseMax.median} ms (${baseMax.min}-${baseMax.max} ms) vs Change median ${changeMax.median} ms (${changeMax.min}-${changeMax.max} ms)`
  );
  console.log('============================================================================\n');
}

export async function runFullMeasurement() {
  const { runs, cpuThrottleRate, writeResults } = parseCliArgs(process.argv);

  console.log(`[1/3] Building production apps and measuring shipped bundle sizes...`);
  const bundleReport = measureBundleSizes({ runBuild: true, writeResult: writeResults });
  printBundleSummary(bundleReport);

  console.log(
    `\n[2/3] Running ${runs} interleaved Playwright Chromium INP benchmark runs (${cpuThrottleRate}x CPU throttle, cache disabled)...`
  );
  const inpResult = await measureInpRuns({
    runs,
    cpuThrottleRate,
    onRunComplete(runRecord) {
      console.log(
        `  Run #${runRecord.runNumber}/${runs} (order: ${runRecord.executionOrder.join(' -> ')}): ` +
          `Baseline p95 = ${runRecord.baseline.p95InpMs} ms (max ${runRecord.baseline.maxInpMs} ms, >=16ms entries: ${runRecord.baseline.observedEntriesAboveFloor}/${runRecord.baseline.browserCountedInteractions}) | ` +
          `Change p95 = ${runRecord.change.p95InpMs} ms (max ${runRecord.change.maxInpMs} ms, >=16ms entries: ${runRecord.change.observedEntriesAboveFloor}/${runRecord.change.browserCountedInteractions})`
      );
    },
  });

  const baseP95Runs = inpResult.runLogs.map((r) => r.baseline.p95InpMs);
  const changeP95Runs = inpResult.runLogs.map((r) => r.change.p95InpMs);
  const baseP50Runs = inpResult.runLogs.map((r) => r.baseline.p50InpMs);
  const changeP50Runs = inpResult.runLogs.map((r) => r.change.p50InpMs);
  const baseMaxRuns = inpResult.runLogs.map((r) => r.baseline.maxInpMs);
  const changeMaxRuns = inpResult.runLogs.map((r) => r.change.maxInpMs);
  const baseWvRuns = inpResult.runLogs.map((r) => r.baseline.webVitalsPageInpMs);
  const changeWvRuns = inpResult.runLogs.map((r) => r.change.webVitalsPageInpMs);
  const baseProcP95Runs = inpResult.runLogs.map(
    (r) => r.baseline.phaseBreakdownMs.p95ProcessingTimeMs
  );
  const changeProcP95Runs = inpResult.runLogs.map(
    (r) => r.change.phaseBreakdownMs.p95ProcessingTimeMs
  );
  const basePresP95Runs = inpResult.runLogs.map(
    (r) => r.baseline.phaseBreakdownMs.p95PresentationDelayMs
  );
  const changePresP95Runs = inpResult.runLogs.map(
    (r) => r.change.phaseBreakdownMs.p95PresentationDelayMs
  );

  const baseP95Stats = computeSummaryStats(baseP95Runs);
  const changeP95Stats = computeSummaryStats(changeP95Runs);
  const medianDeltaMs = Number((changeP95Stats.median - baseP95Stats.median).toFixed(2));
  const medianDeltaPct =
    baseP95Stats.median === 0
      ? 0
      : Number(((medianDeltaMs / baseP95Stats.median) * 100).toFixed(2));

  const summary = {
    generatedAt: new Date().toISOString(),
    study: {
      code: 'D2',
      topic: 'CSS replacing JavaScript: anchor positioning, popover, container style queries',
      componentCount: 200,
    },
    environment: getMachineMetadata(inpResult.chromiumVersion),
    bundleSize: {
      unitDefinitions: bundleReport.unitDefinitions,
      shippedJsComparison: bundleReport.shippedJsComparison,
      cssComparison: bundleReport.cssComparison,
      htmlComparison: bundleReport.htmlComparison,
      totalPayloadComparison: bundleReport.totalPayloadComparison,
    },
    inp: {
      unit: 'ms',
      eventTimingQuantizationNote:
        'Per W3C Event Timing API specification, Chromium quantizes interaction durations to multiples of 8 ms with a minimum observable durationThreshold floor of 16 ms. Sub-16 ms interactions are counted in the <=8 ms bucket so p50/p95 denominators reflect all 60 discrete interactions per run.',
      runsCount: runs,
      cpuThrottleRate,
      interactionsPerRun: inpResult.runLogs[0]?.baseline.scriptedInteractions || 60,
      baseline: {
        rawRunsP95Ms: baseP95Runs,
        rawRunsP50Ms: baseP50Runs,
        rawRunsMaxMs: baseMaxRuns,
        rawRunsWebVitalsPageInpMs: baseWvRuns,
        p95InpMs: baseP95Stats,
        p50InpMs: computeSummaryStats(baseP50Runs),
        maxInpMs: computeSummaryStats(baseMaxRuns),
        webVitalsPageInpMs: computeSummaryStats(baseWvRuns),
        p95ProcessingTimeMs: computeSummaryStats(baseProcP95Runs),
        p95PresentationDelayMs: computeSummaryStats(basePresP95Runs),
      },
      change: {
        rawRunsP95Ms: changeP95Runs,
        rawRunsP50Ms: changeP50Runs,
        rawRunsMaxMs: changeMaxRuns,
        rawRunsWebVitalsPageInpMs: changeWvRuns,
        p95InpMs: changeP95Stats,
        p50InpMs: computeSummaryStats(changeP50Runs),
        maxInpMs: computeSummaryStats(changeMaxRuns),
        webVitalsPageInpMs: computeSummaryStats(changeWvRuns),
        p95ProcessingTimeMs: computeSummaryStats(changeProcP95Runs),
        p95PresentationDelayMs: computeSummaryStats(changePresP95Runs),
      },
      comparison: {
        medianP95DeltaMs: medianDeltaMs,
        medianP95DeltaPercent: medianDeltaPct,
      },
    },
  };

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
