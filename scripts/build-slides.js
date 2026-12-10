import { copyFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT_DIR } from './measure-bundle.js';

/**
 * Renders slides/slides.html to slides.pdf (1280x720 CSS px pages = 960x540 pt). Usage: npm run slides
 * If slides.pdf is open in a PDF viewer (Windows locks it), the new file is kept as slides.new.pdf
 * and the script tells you to close the viewer and run `npm run slides` again.
 */
const target = resolve(ROOT_DIR, 'slides.pdf');
const temp = resolve(ROOT_DIR, 'slides.new.pdf');

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(pathToFileURL(resolve(ROOT_DIR, 'slides', 'slides.html')).href, { waitUntil: 'load' });
await page.pdf({ path: temp, width: '1280px', height: '720px', printBackground: true, preferCSSPageSize: true });
await browser.close();

try {
  copyFileSync(temp, target);
  unlinkSync(temp);
  console.log('Wrote slides.pdf');
} catch (err) {
  if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES')) {
    console.log('slides.pdf is locked by another program (a PDF viewer?). The new deck is saved as slides.new.pdf.');
    console.log('Close the viewer, then run `npm run slides` again (or rename slides.new.pdf to slides.pdf).');
    process.exitCode = 3;
  } else {
    throw err;
  }
}
