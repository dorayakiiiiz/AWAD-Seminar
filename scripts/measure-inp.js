import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';
import { ROOT_DIR } from './measure-bundle.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export function startStaticServer(rootDir) {
  return new Promise((resolvePromise, rejectPromise) => {
    const server = createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(reqUrl.pathname);
      if (pathname === '/') pathname = '/index.html';

      const safeRel = normalize(pathname).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
      const filePath = resolve(rootDir, safeRel);

      if (!filePath.startsWith(rootDir) || !existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = readFileSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      res.end(content);
    });

    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolvePromise({
        server,
        url: `http://127.0.0.1:${address.port}/`,
        close: () =>
          new Promise((resClose) => {
            server.close(() => resClose());
          }),
      });
    });
  });
}

export function computePercentile(sortedValues, percentile) {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const rank = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clampedIndex = Math.max(0, Math.min(sortedValues.length - 1, rank));
  return sortedValues[clampedIndex];
}

export function computeSummaryStats(values) {
  if (!values || values.length === 0) {
    return { count: 0, median: 0, min: 0, max: 0, spreadMinMax: 0, q1: 0, q3: 0, iqr: 0, mean: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  const median = n % 2 === 1 ? sorted[mid] : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
  const q1 = computePercentile(sorted, 25);
  const q3 = computePercentile(sorted, 75);
  const min = sorted[0];
  const max = sorted[n - 1];
  const mean = Number((sorted.reduce((sum, v) => sum + v, 0) / n).toFixed(2));

  return {
    count: n,
    median,
    min,
    max,
    spreadMinMax: Number((max - min).toFixed(2)),
    q1,
    q3,
    iqr: Number((q3 - q1).toFixed(2)),
    mean,
  };
}

const PHASE_A_CARDS = [
  1, 5, 14, 25, 35, 48, 60, 72, 85, 96, 105, 118, 130, 142, 155, 165, 175, 184, 190, 195, 196, 197,
  198, 199, 200,
];
const PHASE_B_ON_CARDS = [1, 5, 20, 40, 60, 80, 100, 120, 140, 160, 175, 185, 190, 195, 200];
const PHASE_B_OFF_CARDS = [5, 60, 120, 175, 200];
const PHASE_C_ESC_CARDS = [10, 55, 105, 155, 200];
const PHASE_C_OUTSIDE_CARDS = [30, 170];

async function runInteractionWorkload(page) {
  let scriptedInteractions = 0;
  // Tag every scripted interaction with a type so INP can be broken down per kind of interaction.
  // Types: open (popover opens from closed), switch (popover opens while another is open),
  // checkbox (Flag Priority), escape (Esc light-dismiss), outside (click-outside light-dismiss).
  const tag = (type) => page.evaluate((t) => window.__setType(t), type);
  let popoverIsOpen = false;

  // Phase A (25 interactions): Open & switch between popovers across all 200 components
  for (const id of PHASE_A_CARDS) {
    const trigger = page.locator(`[data-testid="trigger-${id}"]`);
    await trigger.scrollIntoViewIfNeeded();
    await page.waitForTimeout(25);
    await tag(popoverIsOpen ? 'switch' : 'open');
    await trigger.click();
    popoverIsOpen = true;
    scriptedInteractions += 1;
    if (id === PHASE_A_CARDS[0] || id === PHASE_A_CARDS[PHASE_A_CARDS.length - 1]) {
      const isVisible = await page.locator(`[data-testid="panel-${id}"]`).isVisible();
      if (!isVisible) {
        throw new Error(`Parity assertion failed: panel-${id} did not become visible after click`);
      }
    }
    await page.waitForTimeout(25);
  }

  // Phase B (20 interactions): Toggle Flag Priority checkboxes (JS classList vs CSS :has + @container style)
  for (const id of PHASE_B_ON_CARDS) {
    const checkbox = page.locator(`[data-testid="priority-${id}"]`);
    await checkbox.scrollIntoViewIfNeeded();
    await page.waitForTimeout(20);
    await tag('checkbox');
    await checkbox.click();
    popoverIsOpen = false; // a click outside the open popover also light-dismisses it
    scriptedInteractions += 1;
    await page.waitForTimeout(20);
  }

  for (const id of PHASE_B_OFF_CARDS) {
    const checkbox = page.locator(`[data-testid="priority-${id}"]`);
    await checkbox.scrollIntoViewIfNeeded();
    await page.waitForTimeout(20);
    await tag('checkbox');
    await checkbox.click();
    scriptedInteractions += 1;
    await page.waitForTimeout(20);
  }

  // Phase C (15 interactions): Open + Escape dismiss (10), Open + Click-outside dismiss (4), Final close/open (1)
  for (const id of PHASE_C_ESC_CARDS) {
    const trigger = page.locator(`[data-testid="trigger-${id}"]`);
    await trigger.scrollIntoViewIfNeeded();
    await page.waitForTimeout(20);
    await tag(popoverIsOpen ? 'switch' : 'open');
    await trigger.click();
    popoverIsOpen = true;
    scriptedInteractions += 1;
    await page.waitForTimeout(25);

    // Scroll slightly while popover is open to exercise anchor/autoUpdate repositioning
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(20);

    await tag('escape');
    await page.keyboard.press('Escape');
    popoverIsOpen = false;
    scriptedInteractions += 1;
    if (id === PHASE_C_ESC_CARDS[0]) {
      const stillVisible = await page.locator(`[data-testid="panel-${id}"]`).isVisible();
      if (stillVisible) {
        throw new Error(`Parity assertion failed: panel-${id} did not dismiss on Escape`);
      }
    }
    await page.waitForTimeout(25);
  }

  for (const id of PHASE_C_OUTSIDE_CARDS) {
    const trigger = page.locator(`[data-testid="trigger-${id}"]`);
    await trigger.scrollIntoViewIfNeeded();
    await page.waitForTimeout(20);
    await tag(popoverIsOpen ? 'switch' : 'open');
    await trigger.click();
    popoverIsOpen = true;
    scriptedInteractions += 1;
    await page.waitForTimeout(25);

    await tag('outside');
    await page.locator('.app-header h1').click();
    popoverIsOpen = false;
    scriptedInteractions += 1;
    await page.waitForTimeout(25);
  }

  // Final discrete interaction (#60)
  const finalTrigger = page.locator('[data-testid="trigger-100"]');
  await finalTrigger.scrollIntoViewIfNeeded();
  await page.waitForTimeout(20);
  await tag(popoverIsOpen ? 'switch' : 'open');
  await finalTrigger.click();
  scriptedInteractions += 1;

  // Flush final painted frame so all Event Timing entries are delivered to PerformanceObserver
  await page.evaluate(
    () =>
      new Promise((res) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(res, 120);
          });
        });
      })
  );

  return scriptedInteractions;
}

async function readEngineMetrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

async function measureSingleVariant(browser, variantName, baseUrl, cpuThrottleRate) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (cpuThrottleRate > 1) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuThrottleRate });
  }

  await page.addInitScript(() => {
    window.__inpRecords = new Map();
    window.__initialInteractionCount = 0;
    window.__typeTimeline = [];
    window.__setType = (type) => {
      window.__typeTimeline.push({ t: performance.now(), type });
    };
    const typeAt = (startTime) => {
      for (let i = window.__typeTimeline.length - 1; i >= 0; i -= 1) {
        if (window.__typeTimeline[i].t <= startTime) return window.__typeTimeline[i].type;
      }
      return 'unknown';
    };

    const recordEntry = (entry) => {
      if (!entry.interactionId || entry.interactionId === 0) return;
      const existing = window.__inpRecords.get(entry.interactionId);
      const inputDelay = Number(Math.max(0, entry.processingStart - entry.startTime).toFixed(2));
      const processingTime = Number(
        Math.max(0, entry.processingEnd - entry.processingStart).toFixed(2)
      );
      const presentationDelay = Number(
        Math.max(0, entry.startTime + entry.duration - entry.processingEnd).toFixed(2)
      );

      if (!existing || entry.duration > existing.duration) {
        window.__inpRecords.set(entry.interactionId, {
          interactionId: entry.interactionId,
          type: typeAt(entry.startTime),
          name: entry.name,
          duration: entry.duration,
          startTime: Number(entry.startTime.toFixed(2)),
          inputDelay,
          processingTime,
          presentationDelay,
        });
      }
    };

    window.__inpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        recordEntry(entry);
      }
    });

    // Chromium Event Timing API clamps durationThreshold minimum to 16ms per W3C spec;
    // passing 0 requests the lowest threshold supported by the engine.
    window.__inpObserver.observe({ type: 'event', durationThreshold: 0, buffered: true });
    window.__flushInpRecords = () => {
      for (const entry of window.__inpObserver.takeRecords()) {
        recordEntry(entry);
      }
      return {
        initialInteractionCount: window.__initialInteractionCount,
        finalInteractionCount: performance.interactionCount || 0,
        entries: Array.from(window.__inpRecords.values()).sort((a, b) => a.startTime - b.startTime),
      };
    };
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });

  // Verify 200 cards exist and record initial interactionCount after load settle
  const cardCount = await page.locator('.service-card').count();
  if (cardCount !== 200) {
    throw new Error(`Expected 200 .service-card elements in ${variantName}, found ${cardCount}`);
  }

  await page.evaluate(
    () =>
      new Promise((res) => {
        requestAnimationFrame(() => {
          window.__initialInteractionCount = performance.interactionCount || 0;
          res();
        });
      })
  );

  const engineBefore = await readEngineMetrics(cdp);
  const scriptedInteractions = await runInteractionWorkload(page);
  const rawData = await page.evaluate(() => window.__flushInpRecords());
  // Engine-side cost of the workload (CDP Performance domain; durations scale with the CPU throttle).
  let engineMetrics = null;
  try {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    const engineAfter = await readEngineMetrics(cdp);
    const d = (name) => Number(((engineAfter[name] - engineBefore[name]) * 1000).toFixed(2));
    engineMetrics = {
      jsHeapUsedMB: Number((engineAfter.JSHeapUsedSize / 1048576).toFixed(3)),
      domNodes: engineAfter.Nodes,
      scriptMs: d('ScriptDuration'),
      layoutMs: d('LayoutDuration'),
      recalcStyleMs: d('RecalcStyleDuration'),
      taskMs: d('TaskDuration'),
      layoutCount: engineAfter.LayoutCount - engineBefore.LayoutCount,
      recalcStyleCount: engineAfter.RecalcStyleCount - engineBefore.RecalcStyleCount,
    };
  } catch (err) {
    // Non-Chromium engines without CDP HeapProfiler/Performance leave engineMetrics null.
    if (process.env.DEBUG_CDP) console.warn('CDP engineMetrics unavailable:', err.message);
    engineMetrics = null;
  }

  await cdp.detach().catch(() => {});
  await page.close();
  await context.close();

  const browserCountedInteractions = Math.max(
    scriptedInteractions,
    rawData.finalInteractionCount - rawData.initialInteractionCount,
    rawData.entries.length
  );

  const observedDurations = rawData.entries.map((e) => e.duration);
  const subThresholdCount = Math.max(0, browserCountedInteractions - observedDurations.length);

  // Per W3C Event Timing spec, durations are quantized to 8ms multiples and entries below the 16ms
  // floor are sub-threshold (<16ms, i.e. <=8ms bucket). Including them in the denominator prevents
  // upward percentile bias when computing p50/p95 across all user interactions.
  const allInteractionDurations = [
    ...Array(subThresholdCount).fill(8),
    ...observedDurations,
  ].sort((a, b) => a - b);

  const observedSorted = [...observedDurations].sort((a, b) => a - b);
  const processingTimesSorted = rawData.entries
    .map((e) => e.processingTime)
    .sort((a, b) => a - b);
  const presentationDelaysSorted = rawData.entries
    .map((e) => e.presentationDelay)
    .sort((a, b) => a - b);
  const inputDelaysSorted = rawData.entries.map((e) => e.inputDelay).sort((a, b) => a - b);
  const avg = (arr) =>
    arr.length === 0 ? 0 : Number((arr.reduce((s, v) => s + v, 0) / arr.length).toFixed(2));

  // Official single-page Web Vitals INP selects the ~98th percentile interaction
  // (for 50-99 interactions, index Math.floor(total / 50) from the highest = 2nd highest)
  const webVitalsIndexFromTop = Math.floor(browserCountedInteractions / 50);
  const descendingAll = [...allInteractionDurations].sort((a, b) => b - a);
  const webVitalsPageInpMs = descendingAll[Math.min(webVitalsIndexFromTop, descendingAll.length - 1)] || 0;

  return {
    variant: variantName,
    cpuThrottleRate,
    scriptedInteractions,
    browserCountedInteractions,
    observedEntriesAboveFloor: observedDurations.length,
    sub16msInteractionsCount: subThresholdCount,
    p50InpMs: computePercentile(allInteractionDurations, 50),
    p95InpMs: computePercentile(allInteractionDurations, 95),
    maxInpMs: allInteractionDurations[allInteractionDurations.length - 1] || 0,
    webVitalsPageInpMs,
    observedOnlyP95Ms: computePercentile(observedSorted, 95),
    phaseBreakdownMs: {
      meanInputDelayMs: avg(inputDelaysSorted),
      p95InputDelayMs: computePercentile(inputDelaysSorted, 95),
      meanProcessingTimeMs: avg(processingTimesSorted),
      p95ProcessingTimeMs: computePercentile(processingTimesSorted, 95),
      meanPresentationDelayMs: avg(presentationDelaysSorted),
      p95PresentationDelayMs: computePercentile(presentationDelaysSorted, 95),
    },
    engineMetrics,
    allDurationsSortedMs: allInteractionDurations,
    observedInteractions: rawData.entries,
  };
}

// 'aa' re-measures the BASELINE build a second time (A/A control). Any difference between
// 'aa' and 'baseline' is pure measurement noise, so it is the noise floor for Change vs Baseline.
export const DEFAULT_VARIANTS = [
  { name: 'baseline', dist: 'baseline' },
  { name: 'change', dist: 'change' },
  { name: 'aa', dist: 'baseline' },
];

function runSequentially(items, stepFn) {
  return items.reduce((chain, item, index) => chain.then(() => stepFn(item, index)), Promise.resolve());
}

function ensureBuiltDists(dists) {
  for (const d of dists) {
    if (!existsSync(join(ROOT_DIR, 'dist', d))) {
      throw new Error(`Missing dist/${d}. Run the build first.`);
    }
  }
}

function primeBrowserProcess(browser, dists, servers) {
  return runSequentially(dists, async (d) => {
    const warmupCtx = await browser.newContext();
    const warmupPage = await warmupCtx.newPage();
    await warmupPage.goto(servers[d].url, { waitUntil: 'load' });
    await warmupCtx.close();
  });
}

function runDiscardedWarmups({ browser, warmupPasses, names, servers, distOf, cpuThrottleRate, onWarmupComplete }) {
  const passes = Array.from({ length: warmupPasses }, (_, idx) => idx + 1);
  return runSequentially(passes, async (passNumber) => {
    await runSequentially(names, (variant) =>
      measureSingleVariant(browser, variant, servers[distOf[variant]].url, cpuThrottleRate)
    );
    onWarmupComplete?.(passNumber, warmupPasses);
  });
}

async function executeSingleRotatedRun({
  browser,
  runIndex,
  names,
  servers,
  distOf,
  cpuThrottleRate,
  browserVersion,
}) {
  const shift = runIndex % names.length;
  const order = [...names.slice(shift), ...names.slice(0, shift)];
  const startedAt = new Date().toISOString();
  const results = {};

  await runSequentially(order, async (variant) => {
    results[variant] = await measureSingleVariant(browser, variant, servers[distOf[variant]].url, cpuThrottleRate);
  });

  const runRecord = {
    runNumber: runIndex + 1,
    startedAt,
    completedAt: new Date().toISOString(),
    executionOrder: order,
    cpuThrottleRate,
    chromiumVersion: browserVersion,
    ...results,
  };
  if (results.baseline && results.change) {
    runRecord.deltaP95Ms = Number((results.change.p95InpMs - results.baseline.p95InpMs).toFixed(2));
  }
  if (results.baseline && results.aa) {
    runRecord.aaDeltaP95Ms = Number((results.aa.p95InpMs - results.baseline.p95InpMs).toFixed(2));
  }
  return runRecord;
}

export async function measureInpRuns({
  runs = 12,
  cpuThrottleRate = 4,
  variants = DEFAULT_VARIANTS,
  warmupPasses = 1,
  onWarmupComplete,
  onRunComplete,
} = {}) {
  const dists = [...new Set(variants.map((v) => v.dist))];
  ensureBuiltDists(dists);

  const servers = {};
  await runSequentially(dists, async (d) => {
    servers[d] = await startStaticServer(join(ROOT_DIR, 'dist', d));
  });
  const browser = await chromium.launch({ headless: true });
  const browserVersion = browser.version();
  const names = variants.map((v) => v.name);
  const distOf = Object.fromEntries(variants.map((v) => [v.name, v.dist]));
  const runLogs = [];

  try {
    await primeBrowserProcess(browser, dists, servers);
    await runDiscardedWarmups({ browser, warmupPasses, names, servers, distOf, cpuThrottleRate, onWarmupComplete });

    const runIndices = Array.from({ length: runs }, (_, idx) => idx);
    await runSequentially(runIndices, async (runIndex) => {
      const runRecord = await executeSingleRotatedRun({
        browser,
        runIndex,
        names,
        servers,
        distOf,
        cpuThrottleRate,
        browserVersion,
      });
      runLogs.push(runRecord);
      onRunComplete?.(runRecord);
    });
  } finally {
    await browser.close();
    await runSequentially(dists, (d) => servers[d].close());
  }

  return {
    chromiumVersion: browserVersion,
    cpuThrottleRate,
    runsCount: runs,
    warmupPasses,
    runLogs,
  };
}
