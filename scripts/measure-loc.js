import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT_DIR } from './measure-bundle.js';

/**
 * "Lines of JavaScript removed" (topic D2 metric) plus the CSS lines that replace them.
 *   npm run measure:loc        -> prints the table and writes results/loc.json
 *
 * Counted per variant, only the files that differ between Baseline and Change (shared/base.css and
 * the generated HTML are identical, so they are excluded):
 *   - JS:  apps/baseline/main.js            (Baseline only; Change ships no JS file)
 *   - CSS: apps/baseline/baseline.css  vs  apps/change/change.css
 * "code lines" = non-blank lines that are not comment-only lines (// ..., /* ... *\/, JSDoc blocks).
 */
function count(relPath) {
  const text = readFileSync(resolve(ROOT_DIR, relPath), 'utf8').replaceAll('\r\n', '\n');
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  let inBlock = false;
  let code = 0;
  for (const raw of lines) {
    let line = raw.trim();
    if (inBlock) {
      if (line.includes('*/')) {
        inBlock = false;
        line = line.slice(line.indexOf('*/') + 2).trim();
      } else {
        continue;
      }
    }
    while (line.startsWith('/*')) {
      const end = line.indexOf('*/');
      if (end === -1) {
        inBlock = true;
        line = '';
        break;
      }
      line = line.slice(end + 2).trim();
    }
    if (line === '' || line.startsWith('//')) continue;
    code += 1;
  }
  return { file: relPath, physicalLines: lines.length, codeLines: code };
}

const baselineJs = count('apps/baseline/main.js');
const baselineCss = count('apps/baseline/baseline.css');
const changeCss = count('apps/change/change.css');

const report = {
  definition:
    'codeLines = non-blank lines that are not comment-only; only files that differ between Baseline and Change are counted (shared base.css and generated HTML are identical).',
  javascript: {
    baseline: baselineJs,
    change: { file: null, physicalLines: 0, codeLines: 0 },
    removedPhysicalLines: baselineJs.physicalLines,
    removedCodeLines: baselineJs.codeLines,
  },
  css: {
    baseline: baselineCss,
    change: changeCss,
    addedPhysicalLines: changeCss.physicalLines - baselineCss.physicalLines,
    addedCodeLines: changeCss.codeLines - baselineCss.codeLines,
  },
  netCodeLines: changeCss.codeLines - baselineCss.codeLines - baselineJs.codeLines,
};

mkdirSync(resolve(ROOT_DIR, 'results'), { recursive: true });
if (!process.argv.includes('--no-write')) {
  writeFileSync(resolve(ROOT_DIR, 'results', 'loc.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

console.log('Lines of code that differ between Baseline and Change');
console.log(`  JS : ${baselineJs.file}  ${baselineJs.physicalLines} lines (${baselineJs.codeLines} code)  ->  Change: 0 lines`);
console.log(`  CSS: ${baselineCss.file}  ${baselineCss.physicalLines} (${baselineCss.codeLines} code)  ->  ${changeCss.file}  ${changeCss.physicalLines} (${changeCss.codeLines} code)`);
console.log(`  JS removed: ${report.javascript.removedPhysicalLines} lines (${report.javascript.removedCodeLines} code lines)`);
console.log(`  CSS added : ${report.css.addedPhysicalLines} lines (${report.css.addedCodeLines} code lines)`);
console.log(`  Net code lines: ${report.netCodeLines}`);
