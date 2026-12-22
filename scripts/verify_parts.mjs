import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const widthOK = async label => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),label);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({width,height:860});
    await page.goto(url+'parts.html');
    await page.locator('#assignments a').first().waitFor();
    await page.locator('.suite summary').click();
    await widthOK('menu');
    await page.keyboard.press('Escape');
    for (const hash of ['#first-task','#compare','#sources','#doors','#academy','#trimmer','#start','#cad']) {
      if (width>760) await page.locator('.part-rail a[href="'+ hash +'"]').click();
      else await page.selectOption('#view-picker',hash);
      await page.locator(hash).waitFor();
      assert.equal(await page.locator('.part-body section:visible').count(),1);
      await widthOK(hash + ' at ' + width);
    }
    await page.locator('#cad-list li').first().waitFor();
    await page.locator('#cad-next').click();
    assert.match(await page.locator('#cad-count').innerText(),/^9–/);
    await page.fill('#cad-search','front trellis');
    await page.selectOption('#cad-format','FCSTD');
    await page.locator('#cad-list li').filter({hasText:'Fronttrellisassy.fcstd'}).locator('button').first().click();
    await page.locator('#selected-file').waitFor();
    await widthOK('cad source');
    await page.fill('#slug','test-trellis');
    await page.locator('#start-part button').click();
    const cite = page.locator('#assignment button');
    await cite.click();
    await cite.click();
    assert.match(await page.inputValue('#field-note'),/File:Fronttrellisassy.fcstd\nSHA-256 45e4cea93/);
    assert.equal((await page.inputValue('#field-note')).split('SHA-256').length,2);
    await widthOK('evidence');
    await page.locator('#part-return').click();
    await page.locator('#selected-file').waitFor();
    assert.equal(await page.inputValue('#slug'),'test-trellis');
    await page.goto(url+'parts.html#double-door');
    await page.locator('#double-door[open]').waitFor();
    await widthOK('door example');
    await page.goto(url+'parts.html#garage-header');
    await page.locator('#garage-header').waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS responsive panels, deep links, CAD search, citation and draft return');
} finally { await browser.close(); }
