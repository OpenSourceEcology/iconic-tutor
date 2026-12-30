import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=process.env.STUDIO_PAGES_URL || 'http://127.0.0.1:8777/iconic-tutor/';
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:390,height:830}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.setDefaultTimeout(9000);
  await p.goto(base+'kickoff.html?about=ICHL-015');
  const frame=p.locator('#lesson-media figure').first();
  await frame.getByText('Document or improve').click();
  await p.waitForSelector('#work');
  assert.equal(await p.locator('#original').getAttribute('href').then(s=>s.endsWith('#t=11')),true);
  await p.click('#visual .shot');
  await p.selectOption('#verdict',{index:2});
  for(const [field,value] of Object.entries({
    author:'Author',before:'Location of the blocking is unclear.',
    after:'Label the block at the edge of the insulation.',
    observation:'A horizontal piece spans the bay. The joint is hidden.',
    next:'Is there a photo of the joint before insulation?'
  })) await p.fill('#'+field,value);
  await p.click('#editor .main');
  await p.waitForSelector('#report');
  assert.equal(await p.locator('#levels li').count(),5);
  assert.equal(await p.locator('#levels strong').count(),1);
  assert(await p.isVisible('#plate i'));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')]);
  const saved=await readFile(await download.path());
  assert.equal(JSON.parse(saved).record.verdict,'Discrepancy observed');
  if (process.env.REPORT_SHOT) {
    await p.setViewportSize({width:1140,height:900});
    await p.screenshot({fullPage:true,path:process.env.REPORT_SHOT});
  }
  const other=await browser.newPage();
  other.setDefaultTimeout(8500);
  await other.goto(base+'contribution.html?about=ICHL-015');
  await other.waitForSelector('#editor');
  await other.setInputFiles('#import',{name:'file.json',mimeType:'application/json',buffer:saved});
  await other.waitForSelector('#report');
  await other.fill('#reviewer','Author'); await other.fill('#reason','Compare clip 5107 at 11 seconds.');
  await other.click('#review .main');
  assert.match(await other.innerText('#status'),/different reader/);
  await other.fill('#reviewer','Peer');
  await other.click('#review .main');
  assert.match(await other.innerText('#decision'),/local reuse/);
  await other.click('#back');
  await other.waitForSelector('#prior-review');
  assert.match(await other.innerText('#prior-review'),/edge of the insulation/);
  await other.locator('#prior-review a').last().click();
  await other.click('#revise');
  assert.equal(await other.inputValue('#after'),'');
  assert.match(await other.inputValue('#before'),/Label the block/);
  assert(await other.isHidden('#plate'));
  await p.fill('#reviewer','Peer');await p.fill('#reason','Get a side view.');
  await p.click('#review button[value=return]');
  await p.click('#back');
  await p.waitForSelector('#record-link');
  assert(await p.isHidden('#prior-review'));
  await p.goto(base+'contribution.html?machine=LifeTrac');
  await p.waitForSelector('#visual img');
  assert.match(await p.innerText('#name'),/LifeTrac/);
  assert.deepEqual(errors,[]);
  console.log('Field report, source, marker, handoff, review, return and reuse passed.');
} finally {await browser.close();}
