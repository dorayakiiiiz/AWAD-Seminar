import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';
import { ROOT_DIR } from './measure-bundle.js';
import { startStaticServer } from './measure-inp.js';

/**
 * Visual parity check (criterion 1: "differs in that one thing only").
 * Opens the same popover (card 5 and card 200, which exercises flip) in every built variant and
 * writes screenshots to results/screenshots/. Also prints the popover bounding boxes so the
 * position difference between Floating UI and CSS Anchor Positioning is a number, not an opinion.
 * Ablation variants (change-nosq, change-noanchor) are included when their dist/ exists.
 *
 *   npm run parity       (requires `npm run build`; add `npm run build:ablation` for the probes)
 */
const OUT = resolve(ROOT_DIR, 'results', 'screenshots');
mkdirSync(OUT, { recursive: true });

const VARIANTS = ['baseline', 'change', 'change-nosq', 'change-noanchor'].filter((v) =>
  existsSync(join(ROOT_DIR, 'dist', v))
);
const browser = await chromium.launch({ headless: true });
const servers = {};
for (const v of VARIANTS) servers[v] = await startStaticServer(join(ROOT_DIR, 'dist', v));
const report = {};

try {
  for (const cardId of [5, 200]) {
    for (const variant of VARIANTS) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(servers[variant].url, { waitUntil: 'networkidle' });
      const trigger = page.locator(`[data-testid="trigger-${cardId}"]`);
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      await page.waitForTimeout(400);
      const panel = page.locator(`[data-testid="panel-${cardId}"]`);
      const box = await panel.boundingBox();
      const trig = await trigger.boundingBox();
      report[`${variant}-card${cardId}`] = {
        panel: box && { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) },
        trigger: trig && { x: Math.round(trig.x), y: Math.round(trig.y), w: Math.round(trig.width), h: Math.round(trig.height) },
        panelBelowTrigger: box && trig ? box.y > trig.y : null,
      };
      await page.screenshot({ path: join(OUT, `${variant}-card${cardId}.png`) });
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  for (const v of VARIANTS) await servers[v].close();
}

for (const cardId of [5, 200]) {
  const b = report[`baseline-card${cardId}`]?.panel;
  const c = report[`change-card${cardId}`]?.panel;
  if (b && c) {
    report[`delta-card${cardId}`] = {
      horizontalOffsetPx: c.x - b.x,
      verticalOffsetPx: c.y - b.y,
    };
  }
}

const parityLogPath = resolve(ROOT_DIR, 'results', 'parity.json');
writeFileSync(parityLogPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(report, null, 2));
