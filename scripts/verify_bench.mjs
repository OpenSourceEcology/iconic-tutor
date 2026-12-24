// The student route in a real browser: describe, check, draw, correct, use, print.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/';
// Only solid() uses 3D. The rest run without it, which is lighter and covers computers that can't show 3D.
const [browser, flat] = await Promise.all([chromium.launch({args: ['--use-angle=swiftshader', '--enable-webgl']}), chromium.launch({args: ['--disable-3d-apis']})]);
const errors = [];
async function open(path, {size = {width: 1366, height: 900}, engine = flat} = {}) {
  const context = await engine.newContext({viewport: size, acceptDownloads: true}), page = await context.newPage();
  page.setDefaultTimeout(25000); page.on('pageerror', e => errors.push(`${path}: ${e.message}`)); page.on('requestfailed', r => { if (r.url().startsWith(url)) errors.push(`${path}: failed ${r.url()}`); });
  await page.goto(url + path);
  if (path.startsWith('bench')) await page.locator('#panel h2').waitFor(); // the page has finished starting
  return page;
}
const station = (page, id) => page.locator(`[data-station="${id}"]`);
async function dimension(page, from, to) { await station(page, from).click(); await station(page, to).click(); }
const view = (page, name) => page.locator('.tools').getByRole('button', {name, exact: true}).click();
const send = page => page.getByRole('button', {name: 'Send it to the shop'}).click();

async function drawStud() {
  const page = await open('academy.html');
  await page.locator('#starters li').nth(1).waitFor();
  await page.getByRole('link', {name: 'Start with the stud'}).click();
  await page.getByRole('heading', {name: 'Does it match the real part?'}).waitFor();
  assert.match(await page.locator('.facts').innerText(), /91 1\/2″/);
  await page.getByRole('button', {name: 'It matches. Draw it'}).click();
  await send(page);
  assert.match(await page.locator('#verdict').innerText(), /guess/);
  await view(page, 'Side');
  await dimension(page, 'Z:blank.min', 'Z:blank.max');
  await dimension(page, 'Z:blank.min', 'Z:bolt_low');
  await dimension(page, 'Z:blank.min', 'Z:bolt_mid');
  await dimension(page, 'Z:bolt_mid', 'Z:pin');
  await dimension(page, 'Z:bolt_high', 'Z:blank.max');
  await dimension(page, 'Y:blank.min', 'Y:blank.max');
  await dimension(page, 'Y:blank.min', 'Y:bolt_low');
  await page.locator('[data-size="bolt_low.diameter"]').click();
  await page.locator('[data-size="pin.diameter"]').click();
  await send(page);
  assert.match(await page.locator('#verdict').innerText(), /guess one thing/); // thickness is still missing
  await view(page, 'Front');
  await dimension(page, 'X:blank.min', 'X:blank.max');
  await send(page);
  assert.match(await page.locator('#verdict').innerText(), /The shop built your part/);
  // One wrong number must be caught, and its feature named.
  const field = page.locator('#dims li').filter({hasText: /lower bolt hole center/i}).filter({hasText: /bottom/i}).locator('input');
  await field.fill('25 1/2'); await field.blur(); await send(page);
  assert.match(await page.locator('#verdict').innerText(), /lower bolt hole[\s\S]*25 1\/2″[\s\S]*24″/i);
  // A hole past the end of the stud cannot be built.
  await field.fill('200'); await field.blur(); await send(page);
  assert.match(await page.locator('#verdict').innerText(), /lower bolt hole/i);
  assert.match(await page.locator('.compare').innerText(), /can’t make this/);
  await field.fill('24'); await field.blur();
  // The same length twice is redundant and can be removed in place.
  await view(page, 'Front'); await dimension(page, 'Z:blank.min', 'Z:blank.max'); await send(page);
  await page.getByRole('button', {name: 'Remove it'}).first().click(); await send(page);
  assert.match(await page.locator('#verdict').innerText(), /The shop built your part/);
  await page.locator('#t-drawn_by').fill('J. Builder');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', {name: 'Print the sheet'}).click();
  const sheet = await popup; await sheet.locator('svg').first().waitFor();
  const words = await sheet.locator('svg').first().evaluate(node => node.textContent);
  assert.match(words, /Left side stud/); assert.match(words, /J\. Builder/); await sheet.close();
  await page.reload();
  assert.equal(await page.locator('#dims li').count(), 10);
  await page.locator('#route').getByRole('button', {name: /Use it in a wall/}).click();
  assert.match(await page.locator('#panel').innerText(), /It fits/);
  await page.locator('#route').getByRole('button', {name: /Check the shape/}).click();
  await page.locator('#v-length').fill('90'); await page.locator('#v-length').blur();
  await page.locator('#route').getByRole('button', {name: /Use it in a wall/}).click();
  assert.match(await page.locator('#panel').innerText(), /Too short[\s\S]*1 1\/2″/);
  await page.locator('#route').getByRole('button', {name: /Print the house set/}).click();
  assert.match(await page.locator('#panel').innerText(), /Export Fab Drawings/);
  await page.context().close();
}
async function solid() {
  const page = await open('bench.html?part=motor-plate&step=shape', {engine: browser});
  await page.locator('.stage3d canvas').waitFor();
  const look = () => page.locator('.stage3d canvas').screenshot();
  const corner = await look(); await view(page, 'Top'); const top = await look();
  assert.ok(!corner.equals(top)); // the view turns
  await page.locator('#v-width').fill('100'); await page.locator('#v-width').blur();
  assert.ok(!top.equals(await look())); // the solid follows a changed size
  await page.context().close();
}
async function describeOwn() {
  const page = await open('bench.html?step=describe&new=1');
  await page.locator('#words').fill('a two by four, with a half inch hole through the wide face, centered, 6 inches from the bottom');
  await page.getByRole('button', {name: 'Read my description'}).click();
  await page.locator('.question').waitFor(); // the length was left out
  assert.match(await page.locator('.question label').innerText(), /long|length|tall/i);
  await page.locator('#answer').fill('thirty six and a half'); await page.getByRole('button', {name: 'Answer', exact: true}).click();
  await page.getByRole('heading', {name: 'Every size is accounted for'}).waitFor();
  await page.getByRole('button', {name: 'Check the shape', exact: true}).last().click();
  // The hole stays where the student said: 6 inches from the bottom.
  assert.match(await page.locator('.facts').innerText(), /36 1\/2″/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('iconic.bench')).part.cuts[0].at.z), 6);
  assert.equal(await page.locator('.stage3d canvas').count(), 0);
  assert.ok(await page.locator('.stage3d svg').isVisible()); // a drawing stands in when 3D is unavailable
  const saved = page.waitForEvent('download'); await page.getByRole('button', {name: 'Download for FreeCAD'}).click();
  assert.match((await saved).suggestedFilename(), /\.py$/);
  await page.context().close();
}
async function files() {
  const page = await open('bench.html?part=side-stud&step=shape');
  const pick = (name, text) => page.locator('#file').setInputFiles({name, mimeType: 'application/json', buffer: Buffer.from(text)});
  await pick('notes.json', 'hello'); await page.waitForFunction(() => /not a part/.test(document.querySelector('#status').textContent));
  await pick('bad.json', JSON.stringify({schema: 'ose.part/1', id: 'x', name: '<img src=x onerror=alert(1)>', units: 'in', parameters: {}, base: {id: 'blank', name: 'B', type: 'block', size: [1, 2, -3]}, cuts: []}));
  await page.waitForFunction(() => document.querySelector('#status').classList.contains('bad') && !/not a part/.test(document.querySelector('#status').textContent));
  const named = source => JSON.stringify({schema: 'ose.part/1', id: 'x', name: '<img src=x onerror=alert(1)>', units: 'in', material: '<b>oak</b>', use: '', source, parameters: {}, base: {id: 'blank', name: 'B', type: 'block', size: [1, 2, 3]}, cuts: []});
  await pick('link.json', named({label: 'x', url: 'java\nscript:alert(1)'}));
  await page.waitForFunction(() => /web address/.test(document.querySelector('#status').textContent));
  await pick('named.json', named(null));
  await page.waitForFunction(() => document.querySelector('#part-name').textContent.includes('<img'));
  assert.equal(await page.locator('main img, a[href^="javascript"]').count(), 0);
  // A hostile name, note and title stay as words on the printed sheet.
  const nasty = '"><script>window.hit=1</script><img src=x onerror="window.hit=1">';
  await pick('sheet.json', JSON.stringify({part: {schema: 'ose.part/1', id: 'x', name: nasty, units: 'in', material: nasty, use: nasty, source: null, parameters: {}, base: {id: 'blank', name: nasty, type: 'block', size: [1, 2, 3]}, cuts: []},
    drawing: {schema: 'ose.drawing/1', part_id: 'x', units: 'in', title: {name: nasty, drawn_by: nasty, revision: '<b>'}, notes: [nasty], dimensions: [
      {view: 'front', kind: 'linear', axis: 'X', from: 'X:blank.min', to: 'X:blank.max', value: 1}, {view: 'front', kind: 'linear', axis: 'Z', from: 'Z:blank.min', to: 'Z:blank.max', value: 3},
      {view: 'side', kind: 'linear', axis: 'Y', from: 'Y:blank.min', to: 'Y:blank.max', value: 2}]}}));
  await page.getByRole('heading', {name: /Draw it for someone/}).waitFor(); await send(page);
  const popup = page.waitForEvent('popup'); await page.getByRole('button', {name: 'Print the sheet'}).click();
  const sheet = await popup; await sheet.locator('svg').first().waitFor();
  assert.equal(await sheet.locator('script, img, image, foreignObject').count(), 0);
  assert.equal(await sheet.evaluate(() => window.hit), undefined); assert.equal(await page.evaluate(() => window.hit), undefined);
  await page.context().close();
}
// One load per page, measured at both phone widths. Software 3D is slow when many pages start together.
async function small() {
  const page = await open('academy.html', {size: {width: 390, height: 850}});
  for (const path of ['academy.html', ...['describe', 'shape', 'draw', 'wall', 'house'].map(step => `bench.html?part=motor-plate&step=${step}`)]) {
    await page.goto(url + path);
    await page.locator(path === 'academy.html' ? '#starters li:nth-child(2)' : '#panel h2').waitFor();
    for (const width of [390, 320]) {
      await page.setViewportSize({width, height: 850});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} at ${width}`);
    }
  }
  await page.context().close();
}
try {
  await Promise.all([drawStud(), solid(), describeOwn(), files(), small()]);
  assert.deepEqual(errors, []);
  console.log('PASS the route from a description to a checked drawing, file safety and small screens');
} catch (error) { console.error(error, 'Page errors:', errors); process.exitCode = 1; } finally { await Promise.all([browser.close(), flat.close()]); }
