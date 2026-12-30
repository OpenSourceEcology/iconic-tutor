// Serve reports/pages-preview on port 8777, or set STUDIO_PAGES_URL to Pages.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [],
  api = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (new URL(r.url()).pathname.startsWith("/api/")) api.push(r.url());
});
try {
  const url =
    process.env.STUDIO_PAGES_URL || "http://127.0.0.1:8777/iconic-tutor/";
  await page.goto(url + "studio.html?lesson=machines");
  await page.waitForFunction(
    () => document.querySelector("#viewport").dataset.previewState === "ready",
  );
  await page.locator("#hosting-note").waitFor({ state: "visible" });
  assert(await page.locator("#generate").isDisabled());
  assert.equal(await page.locator("#tutor-mode").textContent(), "Guided lesson");
  const deployment = await (await page.request.get(new URL("deployment.json",page.url()).href)).json();
  for (const link of await page.locator("[data-module-coach]").all()) {
    assert.equal(await link.isVisible(),Boolean(deployment.workshop_url));
    if (deployment.workshop_url) assert.equal(await link.getAttribute("href"),deployment.workshop_url);
  }
  assert.equal(await page.getByRole("link",{name:"Read the module lessons"}).getAttribute("href"),"coach.html");
  await page.locator(".suite summary").click();
  assert.equal(await page.locator(".suite").getByRole("link",{name:"Build a module package"}).getAttribute("href"),"author.html");
  assert.equal(await page.locator(".suite").getByRole("link",{name:"Choose a contribution"}).getAttribute("href"),"contribute.html");
  await page.keyboard.press("Escape");
  await page.locator("#mount-fit").click();
  await page.waitForFunction(
    () => document.querySelector("#viewport").dataset.livePlateWidth === "90",
  );
  assert.match(await page.locator("#mount-feedback").textContent(), /line up/);
  await page.locator("#mount-exploded").click();
  assert.equal(
    await page.locator("#viewport").getAttribute("data-exploded"),
    "true",
  );
  await page.locator("#lesson-action").click();
  assert(await page.locator("#lesson-action").isDisabled());
  await page.locator("#chat-input").fill("What changes here?");
  await page.locator("#send-chat").click();
  assert.match(await page.locator("#chat-log").textContent(), /gold plate/);
  const download = page.waitForEvent("download");
  await page.locator("#export-cad").click();
  assert((await download).suggestedFilename().endsWith(".FCStd"));
  // The practice plate and machine build evidence have distinct sources.
  await page.locator("#machine-study").waitFor();
  const source = page.locator("#machine-open");
  assert.match(await source.getAttribute("href"), /AxisMotorSideFinalVideo\.mp4#t=29$/);
  await page.selectOption("#machine-family", "LifeTrac");
  await page.locator('#machine-frame img[src$="LifeTrac6Build1.jpg"]').evaluate((img) => img.decode());
  assert.match(await page.locator("#machine-cad").innerText(), /hydraulic motor coupler/);
  await page.fill("#machine-observation", "Check both eyes against a drawing.");
  const note = page.waitForEvent("download");
  await page.click("#machine-save");
  assert.equal((await note).suggestedFilename(), "ose-lifetrac-note.txt");
  await page.selectOption("#machine-source", { label: "Album · LifeTrac broken shaft 2021" });
  assert(await page.locator("#machine-frame").isHidden());
  assert.equal(await page.inputValue("#machine-observation"), "");
  assert.match(await page.locator("#machine-question").innerText(), /cause unresolved/);
  const contribution = new URL(await page.locator("#machine-contribute").getAttribute("href"), page.url());
  assert.equal(contribution.searchParams.get("machine"), "LifeTrac");
  assert.equal(contribution.searchParams.get("album"), await page.inputValue("#machine-source"));
  await page.locator('[data-domain="house"]').click();
  assert(await page.locator("#machine-media").isHidden());
  assert.equal(
    await page.locator("#instance-count").textContent(),
    "12 placed modules",
  );
  await page.goto(url + "studio.html");
  await page.locator('.lesson-picker a[href="parts.html"]').click();
  await page.locator('.part-rail a[href="#sources"]').click();
  await page.locator("#libraries li").first().waitFor();
  assert.equal(await page.locator("#category option").count(), 38);
  await page.getByRole("searchbox", {name:"Search source libraries"}).fill("SharkBite");
  assert.equal(await page.locator("#libraries li").count(), 1);
  await page.locator(".suite summary").click();
  await page.locator('.suite a[href="parts.html#academy"]').click();
  await page.locator("#learning input[type=checkbox]").check();
  await page.locator("#learning button").click();
  assert.ok(await page.locator("#learning li").count() > 6);
  await page.goBack();
  assert.equal(await page.locator("#libraries input").inputValue(), "SharkBite");
  await page.locator('.part-rail a[href="#compare"]').click();
  await page.locator("#pair").selectOption("MPL-03-hurricane-ties");
  await page.locator("#compare-form button").click();
  await page.locator("#assignment button").click();
  assert.match(await page.locator("#field-note").inputValue(), /range=B438[\s\S]+#slide=id\./);
  await page.goto(url + "parts.html");
  await page.locator("#assignments a").nth(3).click();
  await page.locator("#assignment button").click();
  await page.locator("#assignment button").click();
  const citation = await page.locator("#field-note").inputValue();
  assert.ok(citation.endsWith("range=A49") && citation.split("range=").length === 2);
  await page.locator("#next").click();
  await page.locator("#next").click();
  assert.equal(await page.locator("#lesson").inputValue(), "rationale");
  await page.goto(url + "parts.html");
  await page.locator('.part-rail a[href="#trimmer"]').click();
  await page.getByRole("link", {name:"Open the worked trimmer in the tutor"}).click();
  await page.getByRole("button",{name:"11. Parametric Icons",exact:true}).click();
  await page.getByRole("link", {name:"Compile a Slides icon"}).click();
  await page.locator("#output").waitFor();
  assert.match(await page.locator("#icons legend").innerText(), /91\.8748/);
  await page.locator("#back").click();
  assert.equal(new URL(page.url()).searchParams.get("lesson"), "icons");
  assert.equal(new URL(page.url()).searchParams.get("reference"), "trimmer");
  await page.getByRole("link",{name:"Parts library tutor",exact:true}).click();
  assert.equal(new URL(page.url()).hash,"#trimmer");
  await page.locator('.part-rail a[href="#start"]').click();
  await page.locator("#module-tutor").click();
  await page.getByRole("link",{name:"Open the module page"}).waitFor();
  assert.ok(await page.locator(".lesson-grid").isVisible());
  assert.equal(await page.getByRole("link",{name:"Inspect door framing variants"}).getAttribute("href"),new URL("parts.html#doors",page.url()).href);
  assert.equal(await page.getByRole("link",{name:"Open the module page"}).getAttribute("href"),
               "https://wiki.opensourceecology.org/wiki/ICHL-302");
  await page.getByRole("button",{name:"Parametric CAD Geometry",exact:true}).click();
  assert.equal(await page.locator("#title").textContent(), "Parametric CAD Geometry");
  await page.goto(url + "learn.html?track=freecad");
  await page.getByRole("link",{name:"open the Maysville trimmer example"}).click();
  assert.equal(new URL(page.url()).hash,"#trimmer");
  await page.goto(url + "plans.html?part=walls");
  await page.locator("#print:enabled").waitFor();
  assert.match(await page.locator("#count").innerText(), /^\d+ sheets$/);
  assert(await page.locator("#plan-first-floor-wall-panels svg").isVisible());
  assert.equal(await page.locator("#sheets>section:visible").count(), 1);
  assert.deepEqual(api, [], "static site makes no backend API requests");
  assert.deepEqual(errors, []);
  console.log(
    "PASS Pages subpath, live previews, guided mode, exports and explicit backend limits",
  );
} finally {
  await browser.close();
}
