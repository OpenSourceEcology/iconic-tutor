// Exercise the public, browser-only path without a vision service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {readDraft} from '../web/js/kickoff-core.js';
const base = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:390,height:820}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'evidence.html?about=ICHL-011');
  await page.locator('#offline').waitFor({timeout:5000});
  await page.locator('#sample').waitFor();
  assert.equal(await page.locator('#gallery img').count(),20);
  await page.fill('#filter','valve');
  assert(await page.locator('#gallery img').count()<20);
  await page.click('#compare');
  assert.equal(await page.locator('#notes article').count(),3);
  await page.locator('#notes img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  await page.click('#offline summary');
  const png = await page.screenshot();
  await page.setInputFiles('#files',{name:'review.png',mimeType:'image/png',buffer:png});
  await page.click('#choose');
  await page.click('#notes button');
  const notes = page.locator('#notes textarea');
  await notes.nth(0).fill('A review screen');
  await notes.nth(1).fill('No dimensions visible');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for (const action of ['schema','draft','wiki','manifest']) {
    const [file] = await Promise.all([page.waitForEvent('download'),page.click('#'+action)]);
    const text = await readFile(await file.path(),'utf8');
    assert(text.includes('A review screen'));
    if (action==='schema') {
      assert.equal(JSON.parse(text).frames.length,1);
      const {module,...assets} = JSON.parse(text).schemas;
      assert(module);
      assert.equal(Object.keys(assets).length,11);
    }
    if (action==='draft') {
      const schemas = JSON.parse(await readFile('web/data/kickoff/schemas.json','utf8'));
      assert.deepEqual(readDraft(text,schemas,'geometry').problems,[]);
    }
  }
  const catalog = JSON.parse(await readFile('web/data/media-sources.json','utf8'));
  const meter = catalog.albums.find(a => a.public_previews && a.modules.includes('ICHL-011'));
  const roof = catalog.albums.find(a => a.hosted_folder && a.modules.includes('ICHL-030'));
  await page.goto(base+'evidence.html?about=ICHL-011&album=' + meter.id + '#media');
  await page.locator('#media-list article').first().waitFor();
  await page.click('#media-reset');
  const cards = page.locator('#media-list article');
  await cards.first().waitFor();
  assert.equal(await cards.first().locator('h3 a').getAttribute('href'), meter.url);
  assert.match(await cards.first().innerText(), /20 previews · public and workshop/);
  assert.equal(await cards.first().getByText('Review previews').getAttribute('href'), '#sample');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('#media-more');
  assert.equal(await cards.count(), 12);
  await page.selectOption('#media-filter','links');
  assert.match(await cards.first().innerText(), /Link only/);
  await page.selectOption('#media-filter','resources');
  assert.equal(await cards.first().locator('h3 a').getAttribute('href'),catalog.resources[0].url);
  await page.click('#media-reset');
  await page.fill('#media-query','no result for this string');
  assert.equal(await cards.count(),0);
  await page.fill('#media-query','sh4 ROOF');
  const use = cards.filter({hasText:roof.title}).getByText('Use in ICHL-030');
  const kickoff = await use.getAttribute('href');
  await page.goto(base + kickoff);
  await page.locator('html[data-ready=true]').waitFor();
  const prompt = await page.inputValue('#prompt');
  assert(prompt.includes(roof.url) && prompt.includes(roof.module_tasks['ICHL-030']));
  assert.equal(await page.locator('#browse-media').getAttribute('href'),
    'evidence.html?about=ICHL-030&album=' + roof.id + '#media');
  await page.fill('#module','Water Meter');
  await page.click('#find button');
  await page.waitForFunction(() => location.search === '?about=ICHL-011');
  assert(!(await page.inputValue('#prompt')).includes(roof.url));
  // An album with no suggested module needs an explicit choice.
  const unmapped = catalog.albums.find(a => !a.modules.length);
  await page.goto(base+'kickoff.html?album='+unmapped.id);
  await page.locator('#gallery-choice').waitFor();
  assert((await page.innerText('#gallery-choice')).includes(unmapped.title));
  await page.fill('#module','Build Workflows');
  await page.click('#find button');
  await page.locator('#chosen').waitFor();
  assert((await page.inputValue('#prompt')).includes(unmapped.url));
  await page.goto(base+'kickoff.html?about=ICHL-011&album=untrusted');
  await page.locator('html[data-ready=true]').waitFor();
  assert.match(await page.innerText('#status'), /unavailable/);
  assert(!(await page.inputValue('#prompt')).includes('untrusted'));
  // Check that a module opens with its own sources and frame-level tasks.
  const wallFrames = JSON.parse(await readFile('web/data/build-evidence.json','utf8')).modules['ICHL-015'];
  const wall = wallFrames.find(f => f.kind === 'video' && f.time_seconds > 0);
  await page.goto(base+'kickoff.html?about=ICHL-015');
  const figures = page.locator('#lesson-media figure');
  await figures.first().waitFor();
  assert.equal(await figures.count(),wallFrames.length);
  await figures.locator('img').evaluateAll(images => Promise.all(images.map(img=>img.decode())));
  const example = figures.filter({hasText:wall.title}).first();
  assert.equal(await example.locator('figcaption > a').getAttribute('href'),wall.source);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await example.getByText('Use in prompt').click();
  await example.getByText('Remove from prompt').waitFor();
  assert((await page.inputValue('#prompt')).includes(wall.source));
  assert((await page.inputValue('#prompt')).includes(wall.task));
  await page.reload();
  await example.getByText('Remove from prompt').click();
  await example.getByText('Use in prompt').waitFor();
  assert(!(await page.inputValue('#prompt')).includes(wall.source));

  await page.goto(base+'evidence.html?about=ICHL-015#media');
  await cards.first().waitFor();
  assert.equal(await page.inputValue('#media-filter'),'module');
  assert(!(await page.innerText('#media-list')).includes(meter.title));
  const extra = catalog.supplements.find(a => a.modules.includes('ICHL-015'));
  assert((await page.innerText('#media-list')).includes(extra.title));
  const boxes = catalog.resources.find(a => a.modules.includes('ICHL-098'));
  await page.goto(base+'evidence.html?about=ICHL-098&album='+boxes.id+'#media');
  await cards.first().waitFor();
  assert.equal(await cards.first().locator('h3 a').getAttribute('href'),boxes.url);
  await page.goto(base+await cards.first().getByText('Use in ICHL-098').getAttribute('href'));
  await page.locator('html[data-ready=true]').waitFor();
  assert((await page.inputValue('#prompt')).includes(boxes.module_tasks['ICHL-098']));
  await page.goto(base+'kickoff.html?about=ICHL-283&album='+roof.id);
  await page.locator('html[data-ready=true]').waitFor();
  assert((await page.inputValue('#prompt')).includes(roof.module_tasks['ICHL-283']));
  const assigned = new Set([...catalog.albums,...catalog.resources,...catalog.supplements].flatMap(a=>a.modules));
  const modules = JSON.parse(await readFile('web/data/kickoff/modules.json','utf8'));
  const empty = modules.find(m=>!assigned.has(m.id));
  if (empty) {
    await page.goto(base+'evidence.html?about='+empty.id+'#media');
    await page.getByText('No matching gallery links',{exact:false}).waitFor();
    assert.equal(await cards.count(),0);
    await page.click('#media-reset');
    assert.equal(await cards.count(),6);
  }
  await page.route('**/deployment.json', r=>r.fulfill({json:{backend:null}}));
  await page.goto(base+'coach.html?module=ICHL-015&lesson=evidence');
  await example.getByText('Cite in field notes').click();
  assert((await page.inputValue('#field-note')).includes(wall.source));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto(base+'coach.html?module=ICHL-098&lesson=evidence');
  await page.locator('#lesson-media').getByText(boxes.title,{exact:true}).waitFor();
  assert(await page.locator('#coach-scrubber').isHidden());
  await page.unroute('**/deployment.json');
  await page.goto(base+'evidence.html#media');
  await cards.first().waitFor();
  assert(await page.locator('#review-workspace').isHidden());
  await page.fill('#media-query','LifeTrac');
  assert.match(await cards.first().getByText('Open machine lesson').getAttribute('href'),/machine=LifeTrac/);
  // Simulate an authenticated workshop. Check the exact filter sent by the catalog.
  await page.route('**/deployment.json', r=>r.fulfill({json:{workshop:true}}));
  await page.route('**/api/credits/status', r=>r.fulfill({json:{authenticated:true}}));
  await page.route('**/api/media?*', r=>r.fulfill({json:{items:[],total:0}}));
  await page.goto(base+'evidence.html?about=ICHL-030&album='+roof.id+'#media');
  await page.getByText('Search photos here').waitFor();
  const [request] = await Promise.all([
    page.waitForRequest(r => new URL(r.url()).searchParams.has('folder')),
    page.getByText('Search photos here').click()
  ]);
  assert.equal(new URL(request.url()).searchParams.get('folder'),roof.hosted_folder);
  assert.equal(new URL(request.url()).searchParams.get('q'),'');
  for (const source of catalog.supplements.filter(row => row.hosted_folder)) {
    const [api] = await Promise.all([
      page.waitForRequest(r => new URL(r.url()).pathname === '/api/media'),
      page.goto(base+'evidence.html?about='+source.modules[0]+'&album='+source.id+'#media')
    ]);
    assert.equal(new URL(api.url()).searchParams.get('folder'),source.hosted_folder);
  }
  assert.deepEqual(errors,[]);
  console.log('Photo review, four exports, gallery search, kickoff handoff and workshop filter passed');
} finally { await browser.close(); }
