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
  assert.deepEqual(errors,[]);
  console.log('Photo review and four exports passed');
} finally { await browser.close(); }
