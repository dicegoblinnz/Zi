// /fresh/ played on a phone, after `npm run build`: node tests/check-fresh-ui.mjs [folder for screenshots]
// Builds a Blade, plays her, then a Seer and a Summoner's own tracks, at 390 and
// 320 wide in both themes with axe, and checks the companion's own characters
// are never touched.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const SHOTS = process.argv[2] || null;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  const clean = decodeURIComponent(req.url.split("?")[0]);
  for (const f of [join(DIST, clean), join(DIST, clean, "index.html")]) {
    try {
      if ((await stat(f)).isFile()) { res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" }); return res.end(await readFile(f)); }
    } catch {}
  }
  res.writeHead(404); res.end();
});
const PORT = Number(process.env.ZI_PORT) || 4188;
await new Promise((r) => server.listen(PORT, r));
const BASE = `http://localhost:${PORT}`;
const axeSrc = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("request", (r) => assert.ok(r.url().startsWith(BASE), `fetched from outside the site: ${r.url()}`));

let shot = 0;
async function look(name) {
  for (const [w, theme] of [[390, "dark"], [320, "light"]]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.evaluate((t) => (t === "light" ? document.documentElement.setAttribute("data-theme", "light") : document.documentElement.removeAttribute("data-theme")), theme);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(wide <= 0, `${name} scrolls sideways at ${w} (${wide}px)`);
    const small = await page.evaluate(() => [...document.querySelectorAll("#fresh button, #fresh a, #fresh input, #fresh summary, #fresh textarea")].filter((el) => el.offsetParent).map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([el, r]) => `${el.tagName} "${(el.textContent || el.id).trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`));
    assert.deepEqual(small, [], `${name} at ${w}: tap targets under 44px`);
    await page.evaluate(axeSrc);
    const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
    assert.deepEqual(bad, [], `${name} at ${w} ${theme}: axe`);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `${String(++shot).padStart(2, "0")}-${name}-${w}-${theme}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
const text = (sel) => page.locator(sel).innerText();

// The companion's own save, which nothing here may change.
await page.goto(BASE + "/fresh/");
await page.evaluate(() => localStorage.setItem("zi-characters", '{"keep":"me"}'));
await page.reload();
await look("list-empty");

// Build a Blade.
await page.click('[data-do="new"]');
await page.fill("#f-name", "Sera Voss");
assert.equal(await text(".fr-head h1"), "Sera Voss");
await page.fill("#f-concept", "A retired duellist who owes the wrong people");
await page.fill("#in-fight", "Duellist");
await page.press("#in-fight", "Enter");
await page.click('[data-do="ideas"][data-s="Fight"]');
await page.click('[data-do="idea"][data-t="Soldier"]');
assert.match(await text(".fr-skill:has(#sk-fight) .fr-lvl"), /3/);
for (const [s, t] of [["move", "Acrobat"], ["move", "Rider"], ["notice", "Sentry"], ["notice", "Gambler"], ["guile", "Liar"], ["sway", "Courtier"]]) {
  await page.fill(`#in-${s}`, t);
  await page.press(`#in-${s}`, "Enter");
}
assert.match(await text("#fr-count"), /8 of 8/);
assert.match(await text(".fr-group:has(#sk-fight) .fr-pool"), /Stamina 7/);
// The same one twice doesn't count.
await page.fill("#in-guile", "liar");
await page.press("#in-guile", "Enter");
assert.match(await text("#fr-count"), /8 of 8/);
assert.match(await text("#fr-checks"), /Pick an archetype/);
await page.click("#ar-blade");
assert.match(await text("#fr-checks"), /ready/);
await page.fill("#in-item", "Rapier");
await page.press("#in-item", "Enter");
await look("build");

// Play her.
await page.click('a:has-text("Play them")');
assert.match(await text(".fr-head h1"), /Sera Voss/);
await page.click("#pd-body");
await page.click("#pd-body");
assert.match(await text(".fr-group:has(#pd-body) .fr-step-n"), /Stamina 5 of 7/);
await page.fill("#h-a", "10");
await page.fill("#h-d", "3");
assert.match(await text("#h-out"), /Pay 7/);
await page.fill("#h-d", "10");
assert.match(await text("#h-out"), /tie/);
// A tie on Fight: two permissions and the rapier is a d10.
await page.click("#ts-fight");
assert.match(await text("#t-roll"), /d4/);
await page.click('[data-do="t-fit"]:has-text("Duellist")');
await page.click('[data-do="t-fit"]:has-text("Soldier")');
await page.click('[data-do="t-fit"]:has-text("Rapier")');
assert.match(await text("#t-roll"), /d10/);
await page.click("#t-roll");
const rolled = Number((await text(".fr-big")).match(/\d+/)[0]);
assert.ok(rolled >= 1 && rolled <= 10);
// Momentum: three engages, then an extra action.
assert.ok(await page.locator("#mo-1").isDisabled());
for (let i = 0; i < 3; i++) await page.click("#mo-gain");
await page.click("#mo-3");
assert.match(await page.locator(".fr-track").getAttribute("aria-label"), /Momentum 0 of 5/);
await page.click("#mo-gain");
// Conditions: the fourth takes her out.
for (const k of ["injured", "afraid", "dazed"]) await page.click(`#cd-${k}`);
assert.equal(await page.locator(".fr-note.is-harm").count(), 0);
await page.click("#cd-exposed");
assert.match(await text(".fr-note.is-harm >> nth=0"), /out of the scene/);
await page.fill("#f-notes", "Owes the Brass Court 40.");
await look("play-blade");
await page.click("#cd-exposed");
// A reload keeps it all, and a new scene fills the pools but not the conditions.
await page.reload();
assert.match(await text(".fr-group:has(#pd-body) .fr-step-n"), /Stamina 5 of 7/);
assert.equal(await page.inputValue("#f-notes"), "Owes the Brass Court 40.");
await page.click("#scene");
assert.match(await text(".fr-group:has(#pd-body) .fr-step-n"), /Stamina 7 of 7/);
assert.equal(await page.locator(".fr-cond.is-on").count(), 3);
assert.match(await page.locator(".fr-track").getAttribute("aria-label"), /Momentum 0/);

// A Seer's tokens.
await page.click('a:has-text("Change them")');
await page.click("#ar-seer");
await page.click('a:has-text("Play them")');
await page.click("#tk-0");
await page.click("#tk-1");
await page.click("#tk-2");
assert.ok(await page.locator("#tk-0").isDisabled());
await page.click("#tk-back");
assert.match(await page.locator(".fr-track").getAttribute("aria-label"), /1 of 3/);
await look("play-seer");

// A Summoner: 3 Stamina for 3d6, fodder at 2, one used.
await page.click('a:has-text("Change them")');
await page.click("#ar-summoner");
await page.click('a:has-text("Play them")');
await page.click("#sn-up");
await page.click("#sn-up");
await page.click("#s-go");
assert.match(await text(".fr-group:has(#pd-body) .fr-step-n"), /Stamina 4 of 7/);
const pts = Number((await text(".fr-step:has(#pl-arch) .fr-count")).match(/\d+/)[0]);
assert.ok(pts >= 3 && pts <= 18);
await page.click("#buy-fodder");
assert.match(await text(".fr-minions"), /1 Fodder/);
assert.match(await text(".fr-step:has(#pl-arch) .fr-count"), new RegExp(String(pts - 2)));
await look("play-summoner");
await page.click("#use-0");
assert.equal(await page.locator(".fr-minions").count(), 0);

// A Gambler: a hand, two dice rolled again for 1 Focus, twice at most.
const become = async (k) => { await page.click('a:has-text("Change them")'); await page.click(`#ar-${k}`); await page.click('a:has-text("Play them")'); };
await become("gambler");
await page.click("#g-roll");
assert.equal(await page.locator(".fr-die").count(), 5);
assert.ok((await text(".fr-hand")).length > 5);
await page.click("#gd-0");
await page.click("#gd-1");
await page.click("#g-reroll-mind");
assert.match(await text(".fr-group:has(#pd-mind) .fr-step-n"), /Focus 4 of 5/);
await look("play-gambler");
await page.click("#gd-2");
await page.click("#g-reroll-soul");
assert.ok(await page.locator("#gd-0").isDisabled());
assert.match(await text(".fr-step:has(#pl-arch)"), /your hand for the round/);

// A Warden: the Wall is Stamina's 7, worn down and braced.
await become("warden");
assert.match(await text(".fr-step:has(#pl-arch) .fr-count"), /Wall 7 of 7/);
await page.click("#wl-hit");
await page.click("#wl-hit");
await page.click("#wl-hit");
await page.click("#wl-brace");
assert.match(await text(".fr-step:has(#pl-arch) .fr-count"), /Wall 6 of 7/);
await look("play-warden");
await page.click("#wl-full");
assert.match(await text(".fr-step:has(#pl-arch) .fr-count"), /Wall 7 of 7/);

// A Shade: vanish, then 2 Confidence for a shift of 4.
await become("shade");
await page.click("#sh-in");
await look("play-shade");
await page.click("#strike-soul");
assert.match(await text(".fr-step:has(#pl-arch) .fr-result"), /shift of 4/);
assert.match(await text(".fr-group:has(#pd-soul) .fr-step-n"), /Confidence 2 of 5/);
await page.click("#sh-in");
await page.click("#sh-strike");
assert.match(await text(".fr-step:has(#pl-arch) .fr-result"), /shift of 2/);

// A Shifter: a wolf written with two permissions, grown into and lost one at a time.
await page.click('a:has-text("Change them")');
await page.click("#ar-shifter");
assert.match(await text("#fr-checks"), /Write a form/);
await page.fill("#fm-new", "Wolf");
await page.press("#fm-new", "Enter");
await page.fill("#fp-t-0", "Tracker");
await page.selectOption("#fp-s-0", "Notice");
await page.press("#fp-t-0", "Enter");
await page.fill("#fp-t-0", "Pack hunter");
await page.selectOption("#fp-s-0", "Fight");
await page.press("#fp-t-0", "Enter");
assert.match(await text("#fr-checks"), /ready/);
await look("build-shifter");
await page.click('a:has-text("Play them")');
await page.click("#fm-0");
assert.match(await text(".fr-sheet div:has-text('Notice') dt"), /4/);
await page.click("#fm-more");
assert.match(await text(".fr-sheet div:has-text('Fight') dt"), /4/);
assert.match(await text(".fr-group:has(#pd-body) .fr-step-n"), /Stamina 3 of 7/);
await look("play-shifter");
await page.click("#fm-lose");
assert.match(await text(".fr-sheet div:has-text('Fight') dt"), /3/);
await page.click("#fm-lose");
assert.match(await text(".fr-step:has(#pl-arch)"), /You're yourself/);

// A Broker: a Debt cashed for a secret, and the secret burned.
await become("broker");
await page.fill("#db-who", "Orla Strand");
await page.press("#db-who", "Enter");
await page.fill("#sc-who", "Dace");
await page.fill("#sc-what", "Skims the harbour toll");
await page.press("#sc-what", "Enter");
await look("play-broker");
await page.click("#db-s-0");
assert.equal(await page.locator('[data-do="sec-burn"]').count(), 2);
assert.equal(await page.locator('[data-do="debt-cash"]').count(), 0);
await page.click("#sb-0");
assert.equal(await page.locator('[data-do="sec-burn"]').count(), 1);
await page.reload();
assert.match(await text(".fr-step:has(#pl-arch)"), /Orla Strand/);

// The list, a delete and putting them back.
await page.click('a:has-text("All characters")');
assert.match(await text(".fr-list"), /Sera Voss/);
await look("list");
await page.click('a:has-text("Change")');
await page.click('[data-do="delete"]');
assert.equal(await page.locator(".fr-list").count(), 0);
await page.click('[data-do="undelete"]');
assert.match(await text(".fr-list"), /Sera Voss/);

assert.equal(await page.evaluate(() => localStorage.getItem("zi-characters")), '{"keep":"me"}');
// The Characters page links here.
await page.goto(BASE + "/characters/");
await page.click('a[href="/fresh/"]');
await page.waitForURL(/\/fresh\/$/);
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log("The fresh builder plays through on a phone.");
