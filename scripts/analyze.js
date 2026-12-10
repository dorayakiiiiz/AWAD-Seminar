import { computePercentile, computeSummaryStats } from './measure-inp.js';

/**
 * Statistics for the INP study. Pure functions over the raw run logs (results/run-N.json),
 * so the same numbers can be recomputed without a browser: `npm run measure:replay`.
 *
 * Design:
 *  - Per-run p95 -> median / min-max / IQR (as before).
 *  - Pooled p95 over every interaction of every run (12 runs x 60 = 720 interactions per variant).
 *  - 95% bootstrap CI that resamples whole RUNS (cluster bootstrap, deterministic seed).
 *  - A/A control: the Baseline build measured a second time per run. Its difference to the
 *    Baseline is pure noise; a Change-vs-Baseline difference is only a finding if it clearly
 *    exceeds this noise floor.
 *  - Breakdown per interaction type (open / switch / checkbox / escape / outside).
 */

export const BOOTSTRAP_ITERATIONS = 5000;
export const BOOTSTRAP_SEED = 20261209;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const sortAsc = (arr) => [...arr].sort((a, b) => a - b);
export const p95Of = (arr) => computePercentile(sortAsc(arr), 95);
export const p50Of = (arr) => computePercentile(sortAsc(arr), 50);
export const meanOf = (arr) => (arr.length === 0 ? 0 : arr.reduce((s, v) => s + v, 0) / arr.length);
export const round2 = (v) => Number(v.toFixed(2));

export function durationsOf(run, variant, type) {
  const v = run[variant];
  if (!v) return [];
  if (!type) return v.allDurationsSortedMs;
  return v.observedInteractions.filter((e) => e.type === type).map((e) => e.duration);
}

export function pooled(runLogs, variant, type) {
  return runLogs.flatMap((r) => durationsOf(r, variant, type));
}

function quantile(sortedValues, q) {
  const idx = Math.min(sortedValues.length - 1, Math.max(0, Math.floor(q * sortedValues.length)));
  return sortedValues[idx];
}

/** Cluster bootstrap over runs for stat(variantA) - stat(variantB), or stat(variantA) if b is null. */
export function bootstrapCi(runLogs, a, b, statFn, type) {
  const rand = mulberry32(BOOTSTRAP_SEED);
  const n = runLogs.length;
  const results = [];
  for (let it = 0; it < BOOTSTRAP_ITERATIONS; it += 1) {
    const picked = [];
    for (let k = 0; k < n; k += 1) picked.push(runLogs[Math.floor(rand() * n)]);
    const sa = statFn(picked.flatMap((r) => durationsOf(r, a, type)));
    const sb = b ? statFn(picked.flatMap((r) => durationsOf(r, b, type))) : 0;
    results.push(sa - sb);
  }
  results.sort((x, y) => x - y);
  return { low: round2(quantile(results, 0.025)), high: round2(quantile(results, 0.975)) };
}

export function pointDiff(runLogs, a, b, statFn, type) {
  return round2(statFn(pooled(runLogs, a, type)) - statFn(pooled(runLogs, b, type)));
}

export function buildInpAnalysis(runLogs) {
  const hasAA = runLogs.every((r) => r.aa);
  const variants = hasAA ? ['baseline', 'change', 'aa'] : ['baseline', 'change'];

  const perVariant = {};
  for (const v of variants) {
    const p95Runs = runLogs.map((r) => r[v].p95InpMs);
    const p50Runs = runLogs.map((r) => r[v].p50InpMs);
    const all = pooled(runLogs, v);
    perVariant[v] = {
      interactionsPooled: all.length,
      rawRunsP95Ms: p95Runs,
      perRunP95Ms: computeSummaryStats(p95Runs),
      perRunP50Ms: computeSummaryStats(p50Runs),
      pooledP50Ms: p50Of(all),
      pooledP95Ms: p95Of(all),
      pooledP95Ci95Ms: bootstrapCi(runLogs, v, null, p95Of),
      pooledMeanMs: round2(meanOf(all)),
    };
  }

  const comparisons = {};
  const addComparison = (name, a, b) => {
    const diffP95 = pointDiff(runLogs, a, b, p95Of);
    const ci = bootstrapCi(runLogs, a, b, p95Of);
    const diffMean = pointDiff(runLogs, a, b, meanOf);
    const ciMean = bootstrapCi(runLogs, a, b, meanOf);
    comparisons[name] = {
      pooledP95DiffMs: diffP95,
      pooledP95DiffCi95Ms: ci,
      pooledP95DiffSignificant: ci.low > 0 || ci.high < 0,
      meanDiffMs: diffMean,
      meanDiffCi95Ms: ciMean,
      meanDiffSignificant: ciMean.low > 0 || ciMean.high < 0,
      perRunP95DiffsMs: runLogs.map((r) => round2(r[a].p95InpMs - r[b].p95InpMs)),
    };
  };
  addComparison('changeMinusBaseline', 'change', 'baseline');
  if (hasAA) addComparison('aaMinusBaseline', 'aa', 'baseline');

  const noiseFloorMs = hasAA
    ? computeSummaryStats(runLogs.map((r) => Math.abs(r.aa.p95InpMs - r.baseline.p95InpMs))).median
    : null;
  const changeAbsDiffMedian = computeSummaryStats(
    runLogs.map((r) => Math.abs(r.change.p95InpMs - r.baseline.p95InpMs))
  ).median;

  const cmp = comparisons.changeMinusBaseline;
  let verdict;
  if (cmp.pooledP95DiffSignificant) {
    verdict = `Change differs from Baseline: pooled p95 diff ${cmp.pooledP95DiffMs} ms, 95% CI [${cmp.pooledP95DiffCi95Ms.low}, ${cmp.pooledP95DiffCi95Ms.high}] excludes 0.`;
  } else {
    verdict = `No measurable difference in p95 INP: pooled diff ${cmp.pooledP95DiffMs} ms, 95% CI [${cmp.pooledP95DiffCi95Ms.low}, ${cmp.pooledP95DiffCi95Ms.high}] includes 0.`;
  }
  if (hasAA) {
    verdict += ` A/A noise floor (median |p95(Baseline copy) - p95(Baseline)| per run) = ${noiseFloorMs} ms vs median |p95(Change) - p95(Baseline)| = ${changeAbsDiffMedian} ms.`;
  }

  const types = ['open', 'switch', 'checkbox', 'escape', 'outside'];
  const perInteractionType = {};
  for (const type of types) {
    const entry = {};
    let any = false;
    for (const v of variants) {
      const d = pooled(runLogs, v, type);
      if (d.length > 0) any = true;
      entry[v] = {
        n: d.length,
        p50Ms: d.length ? p50Of(d) : null,
        p95Ms: d.length ? p95Of(d) : null,
        meanMs: d.length ? round2(meanOf(d)) : null,
      };
    }
    if (!any) continue;
    if (entry.baseline.n > 0 && entry.change.n > 0) {
      const ci = bootstrapCi(runLogs, 'change', 'baseline', meanOf, type);
      entry.changeMinusBaselineMeanMs = pointDiff(runLogs, 'change', 'baseline', meanOf, type);
      entry.changeMinusBaselineMeanCi95Ms = ci;
      entry.changeMinusBaselineSignificant = ci.low > 0 || ci.high < 0;
    }
    if (hasAA && entry.baseline.n > 0 && entry.aa.n > 0) {
      const ci = bootstrapCi(runLogs, 'aa', 'baseline', meanOf, type);
      entry.aaMinusBaselineMeanMs = pointDiff(runLogs, 'aa', 'baseline', meanOf, type);
      entry.aaMinusBaselineMeanCi95Ms = ci;
    }
    perInteractionType[type] = entry;
  }

  const phases = {};
  for (const v of variants) {
    const proc = runLogs.map((r) => r[v].phaseBreakdownMs.p95ProcessingTimeMs);
    const pres = runLogs.map((r) => r[v].phaseBreakdownMs.p95PresentationDelayMs);
    phases[v] = {
      p95ProcessingTimeMs: computeSummaryStats(proc),
      p95PresentationDelayMs: computeSummaryStats(pres),
    };
  }

  const result = {
    method: {
      runs: runLogs.length,
      interactionsPerRunPerVariant: runLogs[0].baseline.scriptedInteractions,
      bootstrap: {
        kind: 'cluster bootstrap over runs',
        iterations: BOOTSTRAP_ITERATIONS,
        seed: BOOTSTRAP_SEED,
        ci: '95% percentile interval',
      },
      aaControl: hasAA
        ? 'Variant "aa" re-measures the Baseline build in every run; aa - baseline = pure noise.'
        : 'not available in these logs',
    },
    variants: perVariant,
    comparisons,
    noiseFloorMs,
    medianAbsChangeBaselineP95DiffMs: changeAbsDiffMedian,
    verdict,
    perInteractionType,
    phases,
    engine: buildEngineSummary(runLogs, variants),
  };
  result.quality = assessQuality(result);
  return result;
}

/**
 * Ablation analysis: which native-CSS feature accounts for the Change - Baseline difference?
 * Variants (all measured in the SAME runs, rotating order):
 *   baseline  Floating UI + JS
 *   change    Popover + Anchor Positioning + :has() + Container Style Queries (the full study variant)
 *   nosq      change, with Container Style Queries replaced by :has() descendant selectors
 *   noanchor  change, WITHOUT Anchor Positioning (panel pinned to a corner; cost probe only)
 * Pairs are reported as mean INP difference (and pooled p95 difference) with 95% cluster-bootstrap CIs.
 */
export function buildAblationAnalysis(runLogs) {
  const variants = ['baseline', 'change', 'nosq', 'noanchor'];
  const perVariant = {};
  for (const v of variants) {
    const all = pooled(runLogs, v);
    perVariant[v] = {
      interactionsPooled: all.length,
      rawRunsP95Ms: runLogs.map((r) => r[v].p95InpMs),
      perRunP95Ms: computeSummaryStats(runLogs.map((r) => r[v].p95InpMs)),
      pooledP50Ms: p50Of(all),
      pooledP95Ms: p95Of(all),
      pooledMeanMs: round2(meanOf(all)),
      switchMeanMs: round2(meanOf(pooled(runLogs, v, 'switch'))),
      p95PresentationDelayMs: computeSummaryStats(
        runLogs.map((r) => r[v].phaseBreakdownMs.p95PresentationDelayMs)
      ),
    };
  }
  const pairs = [
    ['change', 'baseline', 'Full Change vs Baseline (reference)'],
    ['nosq', 'baseline', 'Change without Style Queries vs Baseline'],
    ['noanchor', 'baseline', 'Change without Anchor Positioning vs Baseline'],
    ['change', 'nosq', 'Cost of Container Style Queries (Change - noSQ)'],
    ['change', 'noanchor', 'Cost of Anchor Positioning (Change - noAnchor)'],
  ];
  const comparisons = {};
  for (const [a, b, label] of pairs) {
    const key = `${a}Minus${b[0].toUpperCase()}${b.slice(1)}`;
    const meanCi = bootstrapCi(runLogs, a, b, meanOf);
    const p95Ci = bootstrapCi(runLogs, a, b, p95Of);
    const swCi = bootstrapCi(runLogs, a, b, meanOf, 'switch');
    comparisons[key] = {
      label,
      meanDiffMs: pointDiff(runLogs, a, b, meanOf),
      meanDiffCi95Ms: meanCi,
      meanDiffSignificant: meanCi.low > 0 || meanCi.high < 0,
      pooledP95DiffMs: pointDiff(runLogs, a, b, p95Of),
      pooledP95DiffCi95Ms: p95Ci,
      switchMeanDiffMs: pointDiff(runLogs, a, b, meanOf, 'switch'),
      switchMeanDiffCi95Ms: swCi,
      switchMeanDiffSignificant: swCi.low > 0 || swCi.high < 0,
    };
  }
  return {
    method: {
      runs: runLogs.length,
      variants,
      note: 'noanchor is a cost probe: the panel is not anchored (pointer-events: none, fixed corner) so it is not behaviour-equivalent; it only isolates the cost of Anchor Positioning.',
      bootstrap: { iterations: BOOTSTRAP_ITERATIONS, seed: BOOTSTRAP_SEED, kind: 'cluster bootstrap over runs' },
    },
    variants: perVariant,
    comparisons,
    engine: buildEngineSummary(runLogs, variants),
  };
}
/** Median (over runs) of the engine-side cost of the workload, per variant (CDP Performance domain). */
export function buildEngineSummary(runLogs, variants) {
  const out = {};
  for (const v of variants) {
    const ms = runLogs.map((r) => r[v]?.engineMetrics).filter(Boolean);
    if (ms.length === 0) continue;
    const med = (key) => computeSummaryStats(ms.map((m) => m[key])).median;
    out[v] = {
      runsWithMetrics: ms.length,
      jsHeapUsedMB: med('jsHeapUsedMB'),
      domNodes: med('domNodes'),
      scriptMs: med('scriptMs'),
      recalcStyleMs: med('recalcStyleMs'),
      layoutMs: med('layoutMs'),
      taskMs: med('taskMs'),
      recalcStyleCount: med('recalcStyleCount'),
      layoutCount: med('layoutCount'),
    };
  }
  return out;
}

/**
 * Is this measurement session trustworthy? Never throws; returns { status, warnings, notes }.
 *  - warnings => the session is NOISY (A/A control differs from Baseline, or very wide per-run spread):
 *    close background apps / plug in AC power and run again.
 *  - notes    => information only (e.g. this machine is slower than the reference machine, so absolute
 *    milliseconds are higher; the relative conclusions still apply).
 */
export const REFERENCE_MACHINE = { baselinePerRunP95MedianMs: 32, note: 'i5-12500H, 4x CPU throttle' };

export function assessQuality(analysis) {
  const warnings = [];
  const notes = [];
  const base = analysis.variants.baseline;
  const aa = analysis.comparisons.aaMinusBaseline;
  if (aa) {
    const ci = aa.meanDiffCi95Ms;
    if (ci.low > 0 || ci.high < 0) {
      warnings.push(
        `A/A control differs from Baseline: mean diff ${aa.meanDiffMs} ms, 95% CI [${ci.low}, ${ci.high}] excludes 0 (two measurements of the SAME build disagree, so the machine was not stable).`
      );
    }
    if (Math.abs(aa.meanDiffMs) > 1.5) {
      warnings.push(`A/A mean difference ${aa.meanDiffMs} ms is larger than 1.5 ms (the noise floor this study relies on).`);
    }
  }
  const spread = base.perRunP95Ms.max - base.perRunP95Ms.min;
  if (spread > 24) {
    warnings.push(`Baseline per-run p95 spread is ${spread} ms (> 24 ms): some runs were disturbed by other activity.`);
  }
  if (base.perRunP95Ms.median > REFERENCE_MACHINE.baselinePerRunP95MedianMs * 1.5) {
    notes.push(
      `Baseline per-run p95 median is ${base.perRunP95Ms.median} ms vs ${REFERENCE_MACHINE.baselinePerRunP95MedianMs} ms on the reference machine (${REFERENCE_MACHINE.note}): this machine is slower or busier, so absolute milliseconds are higher. Compare the Change - Baseline differences and the A/A control, not the absolute values.`
    );
  }
  return {
    status: warnings.length === 0 ? 'GOOD' : 'NOISY',
    warnings,
    notes,
    advice:
      warnings.length === 0
        ? 'Session looks stable.'
        : 'Close other applications, plug in AC power, do not touch the machine while it runs, then run `npm run measure` again.',
  };
}
