import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deflateRawSync, inflateRawSync} from 'node:zlib';

const source={version:2,units:'mm',missionComplete:true,project:{name:'Field house',roof:{style:'gable',pitch:4}},
  entities:[{kind:'wall',x_mm:0,y_mm:0,module:'window_4x8_2x6_36x48',width_mm:1219.2,depth_mm:150.8,direction:'south'}]};
const token='z.'+deflateRawSync(JSON.stringify(source)).toString('base64url');
const base=process.env.STUDIO_URL||'http://127.0.0.1:8766';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:390,height:930}});
page.setDefaultTimeout(6000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
try{
  await page.goto(base+'/village.html#importHome='+token);
  await page.locator('#selection button',{hasText:'Save original'}).waitFor();
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('iconic-tutor-skills-v1')).cad.walls),1);
  const download=page.waitForEvent('download');
  await page.getByText('Save original CAD').click();
  assert.deepEqual(JSON.parse(await readFile(await (await download).path(),'utf8')),source);
  await page.context().route('http://127.0.0.1:8080/**',r=>r.fulfill({body:'CAD'}));
  const popup=page.waitForEvent('popup');
  await page.getByText('Open in CAD').click();
  const fragment=new URL((await popup).url()).hash;
  assert.ok(fragment.startsWith('#share=z.'));
  assert.deepEqual(JSON.parse(inflateRawSync(Buffer.from(fragment.slice(9),'base64url')).toString()),source);
  await page.locator('#scenario > summary').click();
  await page.locator('[data-scenario=winter]').click();
  await page.getByText('Change assumptions').click();
  assert.equal(await page.locator('#scenario-days').inputValue(),'90');
  await page.locator('#scenario-people').fill('8');
  await page.locator('#scenario-people').blur();
  assert.match(await page.locator('#scenario-summary').textContent(),/8 residents/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();
  await page.locator('#scenario-summary').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.querySelector('#scenario-people')?.value==='8');
  assert.equal(await page.locator('[data-feature]').count(),1);
  await page.setViewportSize({width:1440,height:1100});
  await page.locator('#challenge-winter').click();
  assert.equal(await page.locator('#scenario-coverage tr').count(),12);
  assert.match(await page.locator('#village-missions').textContent(),/cabin 12/);
  await page.locator('[data-focus-home="cabin-12"]').click();
  assert.match(await page.locator('#selection').textContent(),/Cabin 12/);
  for(const [kind,x,y,stop] of [['power',210,136,52],['power',228,14,52],['water',30,136,62],['water',40,36,62]]){
    await page.locator('#path-'+kind).click();
    await page.locator('#plan svg').scrollIntoViewIfNeeded();
    for(const north of [y,stop]){
      const point=await page.locator('#plan svg').evaluate((el,[x,y])=>{
        const p=new DOMPoint(x,160-y).matrixTransform(el.getScreenCTM());
        return [p.x,p.y];
      },[x,north]);
      await page.mouse.click(...point);
    }
    await page.keyboard.press('Escape');
  }
  assert.match(await page.locator('#village-missions').textContent(),/Winter complete/);
  await page.locator('#undo').click();
  assert.doesNotMatch(await page.locator('#village-missions').textContent(),/Winter complete/);
  assert.deepEqual(errors,[]);
  console.log('PASS Village CAD handoff, source round trip, mission credit, scenario persistence, mobile width and winter challenge');
}finally{await browser.close();}
