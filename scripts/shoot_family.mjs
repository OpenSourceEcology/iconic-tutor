// Turn a family's sheets into PNGs to look at: node scripts/shoot_family.mjs light-frame-panel [ICHL-268]
import {readdirSync, readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const [key, only = ''] = process.argv.slice(2), dir = new URL(`../reports/modules/${key}/`, import.meta.url);
const browser = await chromium.launch(), files = readdirSync(dir).filter(f => f.endsWith('.svg') && f.startsWith(only));
await Promise.all(files.map(async f => {
  const page = await browser.newPage({viewport: {width: 1100, height: 850}, deviceScaleFactor: 1.5});
  await page.setContent(`<body style="margin:0">${readFileSync(new URL(f, dir), 'utf8')}</body>`);
  await page.screenshot({path: new URL(f.replace('.svg', '.png'), dir).pathname}); await page.close();
}));
await browser.close(); console.log(files.length, 'sheets in', dir.pathname);
