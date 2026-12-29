import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const cad = process.env.CAD_URL || 'http://127.0.0.1:8080/';
const tutor = process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1500,height:1000}});
  const errors = [];
  page.context().on('page',p => p.on('pageerror',e=>errors.push(e.message)));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>{errors.push(d.message());d.dismiss();});
  page.setDefaultTimeout(10000);
  await page.goto(tutor+'bench.html?part=side-stud&step=shape');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('iconic.bench'))?.part);
  for (const id of ['open_shell','no_egress','trapped_room']) {
    await page.goto(cad+'?villageUrl='+encodeURIComponent(tutor+'village.html'));
    await page.click('[data-challenge="'+id+'"]');
    if (id === 'open_shell') {
      const [guide] = await Promise.all([page.context().waitForEvent('page'),page.locator('#mission-hud a').click()]);
      guide.setDefaultTimeout(6000);
      await guide.getByText(/two amber ends/).waitFor();
      await guide.getByRole('button',{name:'My drawing'}).click();
      await guide.locator('.guide-log').getByText(/missing,/).waitFor();
      await guide.close();
    }
    for (let i=0; i<5 && await page.locator('.repair-action').count(); i++) {
      await page.locator('.repair-action').first().click();
      await page.locator('.repair-action').first().click();
    }
    await page.locator('#mission-handoff-village').waitFor();
    await page.click('#btn-undo');
    assert.equal(await page.locator('#mission-handoff-village').count(),0);
    await page.click('#btn-redo');
  }
  await page.click('#btn-next-trade');
  await page.click('#fnd-go');
  await page.click('#btn-next-trade');
  await page.selectOption('#roof-style','gable');
  await page.fill('#roof-pitch','6');
  await page.locator('#roof-pitch').blur();
  await page.click('#build-play');
  await page.click('#build-play');
  await page.locator('#build-step').press('End');
  assert.equal(await page.innerText('#build-label'),'Complete');
  const [scene] = await Promise.all([page.waitForEvent('download'),page.click('#save-blender')]);
  assert.match(await readFile(await scene.path(),'utf8'),/bpy.data.scenes.new/);
  await page.click('#v3d-walkthrough');
  await page.keyboard.press('Escape');
  const [village] = await Promise.all([page.context().waitForEvent('page'),page.click('#btn-place-village')]);
  village.setDefaultTimeout(10000);
  await village.waitForURL(tutor+'village.html');
  await village.click('.journey-handoff-bar button');
  const [download] = await Promise.all([village.waitForEvent('download'),village.getByText('Download builder project',{exact:true}).click()]);
  const path = await download.path();
  const file = JSON.parse(await readFile(path));
  if (process.env.BUILDER_EXAMPLE) await download.saveAs(process.env.BUILDER_EXAMPLE);
  assert.equal(file.schema,'iconic.builder/1');
  assert.equal(file.bench.part.id,'side-stud-left');
  assert.ok(file.portfolio.records.cad);
  assert.equal(file.village.customHomes.length,1);
  assert.deepEqual(file.village.customHomes[0].roof,{style:'gable',pitch:6});
  assert.ok(file.village.customHomes[0].walls.some(w=>w.opening));
  const upload = {name:'builder-project.json',mimeType:'application/json',buffer:await readFile(path)};
  await page.reload();
  await page.setInputFiles('#load-input',upload);
  await page.waitForFunction(async()=> (await import('./js/state.js')).doc.entities.length === 23);
  await village.goto(tutor+'bench.html?part=motor-plate&step=shape');
  await village.waitForFunction(()=>JSON.parse(localStorage.getItem('iconic.bench'))?.part.id==='motor-plate');
  await village.setInputFiles('#file',upload);
  await village.waitForFunction(()=>JSON.parse(localStorage.getItem('iconic.bench'))?.part.id==='side-stud-left');
  await village.evaluate(()=>localStorage.removeItem('iconic-tutor-village-v1'));
  await village.goto(tutor+'village.html');
  await village.locator('.journey-handoff-bar button').waitFor();
  await village.setInputFiles('#file',upload);
  await village.waitForFunction(()=>JSON.parse(localStorage.getItem('iconic-tutor-village-v1'))?.customHomes.length===1);
  assert.deepEqual(errors,[]);
  console.log('PASS CAD challenge corrections, undo, redo, live handoff and reopening one builder project in all three editors');
} finally { await browser.close(); }
