// Mark up a drawing in a real browser: click edges, choose a rule, add blocks, label, save, reload, open, print.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/', shots = process.env.SHOTS;
const browser = await chromium.launch(), errors = [];
async function open(path, size = {width: 1440, height: 1000}) {
  const context = await browser.newContext({viewport: size, acceptDownloads: true}), page = await context.newPage();
  page.setDefaultTimeout(15000); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url + path); await page.locator('#others button').nth(5).waitFor(); return page;
}
const texts = page => page.locator('#sheets svg text').allTextContents(), status = page => page.locator('#status').innerText(), rules = page => page.locator('#rules li');
// Click a side of a piece in the first view it appears in.
async function edge(page, part, side, along = .5) {
  const b = await page.locator(`#sheets [data-view="front"] [data-part="${part}"]`).boundingBox();
  const at = {left: [b.x + 1, b.y + b.height * along], right: [b.x + b.width - 1, b.y + b.height * along], top: [b.x + b.width * along, b.y + 1], bottom: [b.x + b.width * along, b.y + b.height - 1]}[side];
  await page.mouse.move(...at); await page.mouse.click(...at);
}

async function markup() {
  const page = await open('markup.html?panel=Wall%20W16');
  assert.equal(await rules(page).count(), 27);
  if (shots) await page.screenshot({path: `${shots}/page.png`, fullPage: true});
  await page.getByRole('button', {name: 'Remove all rules'}).click();
  assert.equal(await rules(page).count(), 0);
  // bottom of the wall to a block: piece-1 is the bottom plate, the first block follows the studs
  const block = await page.locator('#sheets [data-view="front"] rect[fill="#dcc48f"]').evaluateAll(all => all.sort((a, b) => b.y.baseVal.value - a.y.baseVal.value)[0].dataset.part);
  await edge(page, 'piece-1', 'bottom', .3); await edge(page, block, 'bottom');
  const best = page.locator('#choices button').first();
  assert.match(await best.innerText(), /Bottom of the whole frame to bottom of every block/);
  assert.ok(await best.evaluate(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), 'the choices are on screen after a click low on the drawing');
  if (shots) await page.screenshot({path: `${shots}/choose.png`});
  await best.click();
  assert.ok((await texts(page)).includes('9 3/4″') && (await texts(page)).includes('19 3/4″'));
  await page.getByRole('button', {name: 'Label', exact: true}).click();
  await page.locator(`#sheets [data-part="${block}"]`).click(); await page.locator('#choices button').first().click();
  assert.equal(await page.locator('#sheets circle').count(), 2);
  // a new row is measured and labeled with no new rule
  await page.locator('#block-height').fill('48'); await page.getByRole('button', {name: 'Add blocks'}).click();
  assert.equal(await rules(page).count(), 2); assert.equal(await page.locator('#sheets circle').count(), 3); assert.ok((await texts(page)).includes('4′-0″'));
  await page.getByRole('button', {name: 'Add blocks'}).click(); assert.match(await status(page), /do not fit/);
  // the list form, words, undo
  await page.getByText('Choose from lists instead').click(); await page.locator('#list-form [name=role]').selectOption('stud'); await page.locator('#list-form [name=what]').selectOption('gaps'); await page.getByRole('button', {name: 'Add to the drawing'}).click();
  assert.ok((await texts(page)).includes('14 1/2″')); assert.equal(await rules(page).count(), 3);
  await page.getByRole('button', {name: 'Undo'}).click(); assert.equal(await rules(page).count(), 2);
  const label = page.locator('#rules input'); await label.fill('Block 14″'); await label.press('Enter'); assert.match(await status(page), /holds a size/);
  await label.fill('Backing for siding, {stock}'); await label.press('Enter'); assert.ok((await texts(page)).some(t => t.startsWith('Backing for siding')));
  // do not label the blocks, then take that back
  const circles = () => page.locator('#sheets circle').count(), before = await circles();
  await page.getByRole('button', {name: 'Label', exact: true}).click(); await page.locator(`#sheets [data-part="${block}"]`).click();
  await page.locator('#choices button', {hasText: 'Do not label blocks'}).click();
  assert.equal(await circles(), 0); assert.ok(before > 0); assert.match(await page.locator('#rules li').last().innerText(), /Took off \d+ here/);
  await page.getByRole('button', {name: 'Undo'}).click(); assert.equal(await circles(), before);
  // the wiki steps
  await page.getByText('Put these rules on the wiki').click(); assert.ok(await page.locator('#wiki-save').isDisabled()); await page.locator('#wiki-by').fill('Sam');
  assert.match(await page.locator('#wiki-text').inputValue(), /\[\[Media:ICHL_wall_panel_fab_drawing_schema_sam_\d{6}\.json\]\][\s\S]*Bottom of the whole frame to bottom of every block/);
  const [rulesFile] = await Promise.all([page.waitForEvent('download'), page.locator('#wiki-save').click()]); assert.equal(JSON.parse(readFileSync(await rulesFile.path())).rules.length, 2);
  if (shots) await page.screenshot({path: `${shots}/wiki.png`, fullPage: true});
  // save, reload, reopen
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Save rules'}).click()]), saved = JSON.parse(readFileSync(await file.path()));
  assert.equal(saved.schema, 'ose.drawing-rules/1'); assert.equal(saved.rules.length, 2); assert.ok(!/\d+\.\d+/.test(JSON.stringify(saved.rules)));
  await page.reload(); await page.locator('#others button').nth(5).waitFor(); assert.equal(await rules(page).count(), 2);
  await page.locator('#file').setInputFiles({name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":"other"}')});
  await page.locator('#status.bad').waitFor(); assert.match(await status(page), /have not changed/); assert.equal(await rules(page).count(), 2);
  await page.getByRole('button', {name: 'Go back to the starter rules'}).click(); assert.equal(await rules(page).count(), 27);
}
async function example() {
  const page = await open('markup.html');
  await page.locator('#units').selectOption('decimal'); const seen = await texts(page);
  for (const v of ['118.375″', '104.625″', '82.5″', '20.625″', '32″', '9.133″']) assert.ok(seen.includes(v), v);
  assert.equal(await page.locator('#sheets svg').count(), 2);
  const pdf = (await page.pdf({preferCSSPageSize: true})).toString('latin1'); assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 2, 'two sheets print on two pages');
  await page.locator('#others button').first().click(); assert.equal(await page.locator('#panel-picker').inputValue(), 'Exteriorwall24');
}
async function phone() {
  const page = await open('markup.html', {width: 390, height: 844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the page fits a phone');
  if (shots) await page.screenshot({path: `${shots}/phone.png`});
}
await Promise.all([markup(), example(), phone()]);
assert.deepEqual(errors, []);
await browser.close();
console.log('markup page: ok');
