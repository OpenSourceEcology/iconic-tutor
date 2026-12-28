// The kickoff tutor in a real browser: pick a part, measure it, copy the prompt, paste a draft, get wiki text.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/', shots = process.env.SHOTS;
const browser = await chromium.launch(), errors = [];
const context = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write']});
const page = await context.newPage(); page.setDefaultTimeout(15000);
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const open = async path => { await page.goto(url + path); await page.locator('html[data-ready=true]').waitFor(); };
const text = id => page.locator('#' + id).innerText();

await open('kickoff.html');
assert.equal(await page.locator('#chosen').isVisible(), false);
await page.locator('#parts button').first().click();
await page.locator('#chosen').waitFor();
assert.match(await text('known'), /P005/);
// Made-up sizes that exercise the page. They are not a real box.
const sizes = ['2', '3', '3 1/2', '0.1', '4', '0.1', '2.6', '0.1', '0.4', '0.3'], inputs = page.locator('#sizes input');
assert.equal(await inputs.count(), sizes.length);
await inputs.first().fill('two'); assert.match(await text('check'), /Type sizes in inches/);
for (const [i, size] of sizes.entries()) { assert.equal(await page.locator('#save-part').isVisible(), false); await inputs.nth(i).fill(size); }
assert.match(await text('check'), /hold 16\.3 cubic inches.*says 20.*Measure the inside again/);
const [file] = await Promise.all([page.waitForEvent('download'), page.click('#save-part')]);
const path = await file.path();
await page.click('#copy-prompt');
assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Depth, front face to back: 3\.5 in, measured by this person/);
if (shots) await page.screenshot({path: shots + '/kickoff.png', fullPage: true});

const draft = page.locator('#draft');
await draft.fill('OSE WIKI DRAFT\nBY: Sam\nMEASURED: 3 1/2 in deep\nEND OF DRAFT');
assert.match(await text('problems'), /how it was measured/); assert.equal(await page.locator('#ready').isVisible(), false);
await draft.fill('OSE WIKI DRAFT\nBY: Sam\nMEASURED [dimensions]: 3 1/2 in deep | how: caliper\nEND OF DRAFT');
assert.match(await page.locator('#wiki').inputValue(), /3 1\/2 in deep/);
assert.match(await page.locator('#talk').getAttribute('href'), /^https:\/\/wiki\.opensourceecology\.org\/.*Talk%3ASH4_Electrical_Part_Library/);
// A second chat, for another schema, adds to the same file.
await page.locator('#schemas button', {hasText: 'Bill of Materials'}).click(); assert.equal(await draft.inputValue(), '');
assert.match(await page.locator('#prompt').inputValue(), /one Iconic CAD schema, Bill of Materials/);
await draft.fill('OSE WIKI DRAFT\nBY: Sam\nOPEN [materials]: Which box is bought now?\nEND OF DRAFT');
assert.match(await page.locator('#wiki').inputValue(), /Parametric CAD Geometry[\s\S]*3 1\/2 in deep[\s\S]*Bill of Materials[\s\S]*Which box/);
const [notes] = await Promise.all([page.waitForEvent('download'), page.click('#save-schemas')]), saved = JSON.parse(readFileSync(await notes.path()));
assert.match(notes.suggestedFilename(), /^ICHL_electrical_box_single_schema_sam_\d{6}\.json$/);
assert.deepEqual([saved.schemas.geometry.added.length, saved.schemas.bom.added.length], [1, 1]);
assert((await page.locator('#upload').getAttribute('href')).endsWith('Special:Upload&wpDestFile=' + notes.suggestedFilename()));
await page.locator('#schemas button', {hasText: 'Parametric CAD Geometry'}).click(); assert.match(await draft.inputValue(), /3 1\/2 in deep/);
assert.match(await page.locator('#schemas [aria-pressed=true]').innerText(), /1 added/);
await page.reload(); await page.locator('html[data-ready=true]').waitFor();
assert.equal(await inputs.nth(2).inputValue(), '3 1/2'); assert(await page.locator('#ready').isVisible());

await page.fill('#module', 'nothing like this'); await page.click('#find button'); assert.match(await text('status'), /No module/);
await page.fill('#module', 'wall framing'); await page.click('#find button');
await page.waitForFunction(() => document.getElementById('name').textContent === 'Wall Framing');
assert.equal(await page.locator('#measure').isVisible(), false); assert.equal(await draft.inputValue(), ''); assert.equal(await page.locator('#schemas button').count(), 13);
if (shots) await page.screenshot({path: shots + '/kickoff-module.png', fullPage: true});
await page.setViewportSize({width: 390, height: 800});
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'the page scrolls sideways on a phone');
if (shots) await page.screenshot({path: shots + '/kickoff-phone.png', fullPage: true});

await open('kickoff.html?about=ICHL-011');
assert.match(await text('scope'), /municipal water-service tap.*downstream water distribution/);
assert.equal(await page.locator('#evidence-links a[href*="photos.app.goo.gl"]').count(), 2);
assert.equal(await page.locator('#water-example').getAttribute('href'), 'water.html');
assert.equal(await page.locator('#evidence-tool').getAttribute('href'), 'evidence.html?about=ICHL-011');
assert.equal(await page.locator('#schemas [aria-pressed=true]').getAttribute('data-id'), 'geometry');
assert.match(await page.locator('#prompt').inputValue(), /water meter itself/);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await open('kickoff.html?about=ICHL-166');
assert.match(await text('scope'), /window box structure/);
assert(await page.locator('#water-example').isHidden());

await page.setViewportSize({width: 1440, height: 1000});
// Clicking "Open it in Make a part" carries the measured box straight into bench.html.
await open('kickoff.html?about=box-1gang');
await page.click('#bench');
await page.getByText('Electrical box, single').first().waitFor();
// Opening the same box again keeps its saved work. A different saved part is replaced only after a yes.
const inBench = () => page.evaluate(() => JSON.parse(localStorage.getItem('iconic.bench')));
const change = fields => page.evaluate(f => localStorage.setItem('iconic.bench', JSON.stringify({...JSON.parse(localStorage.getItem('iconic.bench')), ...f})), fields);
let asked = [], answer = 'dismiss'; page.on('dialog', d => { asked.push(d.message()); return d[answer](); });
await open('kickoff.html?about=box-1gang'); await change({said: 'kept'});
await page.click('#bench'); await page.waitForURL(/bench\.html/); await page.getByText('Electrical box, single').first().waitFor();
assert.deepEqual([asked.length, (await inBench()).said], [0, 'kept']);
await open('kickoff.html?about=box-1gang'); await change({part: {...(await inBench()).part, name: 'My bracket'}});
await page.click('#bench'); assert.match(asked[0], /My bracket/); assert.match(page.url(), /kickoff\.html/); assert.equal((await inBench()).part.name, 'My bracket');
answer = 'accept'; await page.click('#bench'); await page.waitForURL(/bench\.html/); await page.getByText('Electrical box, single').first().waitFor();
assert.deepEqual([asked.length, (await inBench()).part.name], [2, 'Electrical box, single']);
await page.goto(url + 'bench.html?new=1'); await page.locator('#file').setInputFiles({name: 'box-1gang.json', mimeType: 'application/json', buffer: readFileSync(path)});
await page.getByText('Electrical box, single').first().waitFor();
if (shots) await page.screenshot({path: shots + '/kickoff-bench.png'});
for (const link of ['kickoff.html?about=elbow-2in', 'kickoff.html?about=drill-and-driver']) { await open(link); assert(await page.locator('#measure').isVisible()); }
await open('kickoff.html?about=elbow-2in');
assert((await page.request.get(url + await page.locator('#download a').getAttribute('href'))).ok());
assert.deepEqual(errors, []);
await browser.close(); console.log('kickoff page: ok');
