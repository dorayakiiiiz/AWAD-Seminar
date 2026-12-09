import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT_DIR } from './measure-bundle.js';

/** Renders slides/slides.html to slides.pdf (1280x720 pages). Usage: npm run slides */
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(pathToFileURL(resolve(ROOT_DIR, 'slides', 'slides.html')).href, { waitUntil: 'load' });
await page.pdf({
  path: resolve(ROOT_DIR, 'slides.pdf'),
  width: '1280px',
  height: '720px',
  printBackground: true,
  preferCSSPageSize: true,
});
await browser.close();
console.log('Wrote slides.pdf');
