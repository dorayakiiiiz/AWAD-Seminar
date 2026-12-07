import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = resolve(__dirname, '..');
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const RESULTS_DIR = resolve(ROOT_DIR, 'results');

function toKB(bytes) {
  return Number((bytes / 1000).toFixed(2));
}

function toKiB(bytes) {
  return Number((bytes / 1024).toFixed(2));
}

function formatSizeMetrics(bytes, gzipBytes, brotliBytes) {
  return {
    rawBytes: bytes,
    rawKB: toKB(bytes),
    rawKiB: toKiB(bytes),
    gzipBytes,
    gzipKB: toKB(gzipBytes),
    gzipKiB: toKiB(gzipBytes),
    brotliBytes,
    brotliKB: toKB(brotliBytes),
    brotliKiB: toKiB(brotliBytes),
  };
}

function walkFiles(dir) {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function compressMetrics(buffer) {
  if (buffer.length === 0) {
    return formatSizeMetrics(0, 0, 0);
  }
  const gz = gzipSync(buffer, { level: zlibConstants.Z_DEFAULT_COMPRESSION });
  const br = brotliCompressSync(buffer, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
    },
  });
  return formatSizeMetrics(buffer.length, gz.length, br.length);
}

function analyzeVariantDist(variantDir) {
  const files = walkFiles(variantDir);
  const fileEntries = [];
  const bucketTotals = {
    js: { rawBytes: 0, gzipBytes: 0, brotliBytes: 0, fileCount: 0 },
    css: { rawBytes: 0, gzipBytes: 0, brotliBytes: 0, fileCount: 0 },
    html: { rawBytes: 0, gzipBytes: 0, brotliBytes: 0, fileCount: 0 },
    other: { rawBytes: 0, gzipBytes: 0, brotliBytes: 0, fileCount: 0 },
  };

  for (const filePath of files) {
    const relPath = relative(variantDir, filePath).replace(/\\/g, '/');
    const ext = extname(filePath).toLowerCase();
    const bucket = ext === '.js' ? 'js' : ext === '.css' ? 'css' : ext === '.html' ? 'html' : 'other';
    const buffer = readFileSync(filePath);
    const metrics = compressMetrics(buffer);

    bucketTotals[bucket].rawBytes += metrics.rawBytes;
    bucketTotals[bucket].gzipBytes += metrics.gzipBytes;
    bucketTotals[bucket].brotliBytes += metrics.brotliBytes;
    bucketTotals[bucket].fileCount += 1;

    fileEntries.push({
      path: relPath,
      type: bucket,
      ...metrics,
    });
  }

  const byType = {};
  let totalRaw = 0;
  let totalGzip = 0;
  let totalBrotli = 0;

  for (const [bucket, acc] of Object.entries(bucketTotals)) {
    byType[bucket] = {
      fileCount: acc.fileCount,
      ...formatSizeMetrics(acc.rawBytes, acc.gzipBytes, acc.brotliBytes),
    };
    totalRaw += acc.rawBytes;
    totalGzip += acc.gzipBytes;
    totalBrotli += acc.brotliBytes;
  }

  return {
    files: fileEntries,
    byType,
    total: {
      fileCount: files.length,
      ...formatSizeMetrics(totalRaw, totalGzip, totalBrotli),
    },
  };
}

function computeDelta(baselineMetric, changeMetric) {
  const diffRawBytes = changeMetric.rawBytes - baselineMetric.rawBytes;
  const diffGzipBytes = changeMetric.gzipBytes - baselineMetric.gzipBytes;
  const diffBrotliBytes = changeMetric.brotliBytes - baselineMetric.brotliBytes;

  const pct = (diff, base) =>
    base === 0 ? (diff === 0 ? 0 : null) : Number(((diff / base) * 100).toFixed(2));

  return {
    rawBytes: diffRawBytes,
    rawKB: toKB(diffRawBytes),
    rawKiB: toKiB(diffRawBytes),
    rawPercent: pct(diffRawBytes, baselineMetric.rawBytes),
    gzipBytes: diffGzipBytes,
    gzipKB: toKB(diffGzipBytes),
    gzipKiB: toKiB(diffGzipBytes),
    gzipPercent: pct(diffGzipBytes, baselineMetric.gzipBytes),
    brotliBytes: diffBrotliBytes,
    brotliKB: toKB(diffBrotliBytes),
    brotliKiB: toKiB(diffBrotliBytes),
    brotliPercent: pct(diffBrotliBytes, baselineMetric.brotliBytes),
  };
}

export function measureBundleSizes({ runBuild = true, writeResult = true } = {}) {
  if (runBuild) {
    execSync('npm run build', { cwd: ROOT_DIR, stdio: 'pipe' });
  }

  const baselineDir = resolve(DIST_DIR, 'baseline');
  const changeDir = resolve(DIST_DIR, 'change');

  if (!existsSync(baselineDir) || !existsSync(changeDir) || !statSync(baselineDir).isDirectory()) {
    throw new Error('Production build directories dist/baseline and dist/change were not found.');
  }

  const baseline = analyzeVariantDist(baselineDir);
  const change = analyzeVariantDist(changeDir);

  const report = {
    measuredAt: new Date().toISOString(),
    unitDefinitions: {
      KB: '1 KB = 1000 bytes (decimal kB, matching Vite build output and Chrome DevTools Network)',
      KiB: '1 KiB = 1024 bytes (binary KiB)',
      gzip: 'Node.js zlib.gzipSync default compression (level 6, matching Vite)',
      brotli: 'Node.js zlib.brotliCompressSync quality 11',
    },
    shippedJsComparison: {
      baseline: baseline.byType.js,
      change: change.byType.js,
      delta: computeDelta(baseline.byType.js, change.byType.js),
    },
    cssComparison: {
      baseline: baseline.byType.css,
      change: change.byType.css,
      delta: computeDelta(baseline.byType.css, change.byType.css),
    },
    htmlComparison: {
      baseline: baseline.byType.html,
      change: change.byType.html,
      delta: computeDelta(baseline.byType.html, change.byType.html),
    },
    totalPayloadComparison: {
      baseline: baseline.total,
      change: change.total,
      delta: computeDelta(baseline.total, change.total),
    },
    variants: {
      baseline,
      change,
    },
  };

  if (writeResult) {
    mkdirSync(RESULTS_DIR, { recursive: true });
    const outPath = resolve(RESULTS_DIR, 'bundle-size.json');
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  return report;
}

export function printBundleSummary(report) {
  const jsBase = report.shippedJsComparison.baseline;
  const jsChange = report.shippedJsComparison.change;
  const jsDelta = report.shippedJsComparison.delta;
  const cssBase = report.cssComparison.baseline;
  const cssChange = report.cssComparison.change;
  const htmlBase = report.htmlComparison.baseline;
  const htmlChange = report.htmlComparison.change;

  console.log('\n=== Production Bundle Size Comparison (200 Components) ===');
  console.log('Unit note: KB = 1000 bytes (Vite/DevTools standard) | KiB = 1024 bytes');
  console.log(
    [
      `Shipped JS (Minified Raw): Baseline ${jsBase.rawKB.toFixed(2)} KB (${jsBase.rawBytes} B) -> Change ${jsChange.rawKB.toFixed(2)} KB (${jsChange.rawBytes} B) [${jsDelta.rawKB.toFixed(2)} KB / ${jsDelta.rawPercent}%]`,
      `Shipped JS (Gzip):         Baseline ${jsBase.gzipKB.toFixed(2)} KB (${jsBase.gzipBytes} B) -> Change ${jsChange.gzipKB.toFixed(2)} KB (${jsChange.gzipBytes} B) [${jsDelta.gzipKB.toFixed(2)} KB / ${jsDelta.gzipPercent}%]`,
      `Shipped JS (Brotli):       Baseline ${jsBase.brotliKB.toFixed(2)} KB (${jsBase.brotliBytes} B) -> Change ${jsChange.brotliKB.toFixed(2)} KB (${jsChange.brotliBytes} B) [${jsDelta.brotliKB.toFixed(2)} KB / ${jsDelta.brotliPercent}%]`,
      `Shipped CSS (Gzip):        Baseline ${cssBase.gzipKB.toFixed(2)} KB (${cssBase.gzipBytes} B) -> Change ${cssChange.gzipKB.toFixed(2)} KB (${cssChange.gzipBytes} B)`,
      `Pre-rendered HTML (Gzip):  Baseline ${htmlBase.gzipKB.toFixed(2)} KB (${htmlBase.gzipBytes} B) -> Change ${htmlChange.gzipKB.toFixed(2)} KB (${htmlChange.gzipBytes} B)`,
    ].join('\n')
  );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const writeFlag = !process.argv.includes('--no-write');
  const report = measureBundleSizes({ runBuild: true, writeResult: writeFlag });
  printBundleSummary(report);
}
