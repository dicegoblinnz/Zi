// /fresh/, the character sheet, played on a phone after `npm run build`:
// node tests/check-fresh-ui.mjs [folder for screenshots]
// Builds a Blade on the sheet and plays her (pools, the round, conditions, a
// clash), runs each archetype's own track, saves and loads a sheet as text, at
// 390 and 320 wide in both themes with axe, and checks the companion's own
// characters are never touched.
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
assert.equal(await text("#fs-who"), "New character");
// Nobody's been written yet, so it opens on Build.
assert.equal(await page.getAttribute("#tab-build", "aria-current"), "page");
await look("build-empty");

// Build a Blade.
await page.fill("#f-name", "Sera Voss");
assert.equal(await text("#fs-who"), "Sera Voss");
await page.fill("#f-player", "Mo");
await page.fill("#f-concept", "A retired duellist who owes the wrong people");
await page.selectOption("#f-arch", "blade");
await page.fill("#in-fight", "Duellist");
await page.press("#in-fight", "Enter");
await page.click("#ib-fight");
await page.click('[data-do="idea"][data-t="Soldier"]');
const lv = (s) => text(`.fs-skill:has(#sk-${s}) .fs-lv`);
assert.match(await lv("fight"), /3/);
for (const [s, t] of [["move", "Acrobat"], ["move", "Rider"], ["notice", "Sentry"], ["notice", "Gambler"], ["guile", "Liar"], ["sway", "Courtier"]]) {
  await page.fill(`#in-${s}`, t);
  await page.press(`#in-${s}`, "Enter");
}
assert.match(await text("#fr-count"), /8 of 8/);
const pool = (g) => text(`.fs-pool:has(#pl-${g}) .fs-big`);
// The same one twice doesn't count.
await page.fill("#in-guile", "liar");
await page.press("#in-guile", "Enter");
assert.match(await text("#fr-count"), /8 of 8/);
await page.fill("#in-item", "Rapier");
await page.press("#in-item", "Enter");
await page.fill("#in-want", "The captain owes the Steward money");
await page.press("#in-want", "Enter");
await look("build-blade");
await page.click("#b-done");
assert.equal(await page.getAttribute("#tab-sheet", "aria-current"), "page");
assert.match(await pool("body"), /7 \/ 7/);
assert.match(await text(".fs-aside"), /Rapier/);
await page.click("#i-stamina");
assert.equal(await page.locator(".fs-tip").count(), 1);
await look("sheet-blade");

// Play her: pools, actions, Momentum and conditions.
await page.click("#pd-body");
await page.click("#pd-body");
assert.match(await pool("body"), /5 \/ 7/);
await page.click("#act-0");
await page.click("#act-1");
assert.equal(await page.locator(".fs-dot.is-used").count(), 2);
assert.ok(await page.locator("#mo-1").isDisabled());
for (let i = 0; i < 3; i++) await page.click("#mo-gain");
await page.click("#mo-3");
assert.match(await page.locator(".fr-track").getAttribute("aria-label"), /Momentum 0 of 5/);
assert.equal(await page.locator(".fs-dot").count(), 4);
for (const k of ["injured", "afraid", "dazed"]) await page.click(`#cd-${k}`);
assert.equal(await page.locator(".fr-note.is-harm").count(), 0);
await page.click("#cd-exposed");
assert.match(await text(".fr-note.is-harm"), /out of the scene/);
await page.fill("#f-notes", "Owes the Brass Court 40.");
await look("sheet-play");
await page.click("#cd-exposed");
// A reload keeps it all; a new round clears the actions, and End scene fills the pools but keeps the conditions.
await page.reload();
assert.match(await pool("body"), /5 \/ 7/);
assert.equal(await page.inputValue("#f-notes"), "Owes the Brass Court 40.");
await page.click("#b-round");
assert.equal(await page.locator(".fs-dot.is-used").count(), 0);
assert.equal(await page.locator(".fs-dot").count(), 3);
await page.click("#b-scene");
assert.match(await pool("body"), /7 \/ 7/);
assert.equal(await page.locator(".fs-chip.is-on").count(), 3);
for (const k of ["injured", "afraid", "dazed"]) await page.click(`#cd-${k}`);

// A clash on the Roll tab: higher wins outright, a tie is rolled on Duellist, Soldier and the rapier.
await page.click("#tab-roll");
await page.selectOption("#c-skill", "Fight");
await page.fill("#c-their", "2");
await page.click("#c-go");
assert.match(await text("#c-out"), /win/i);
await page.click("#c-def");
await page.fill("#c-their", "5");
await page.click("#c-go");
assert.match(await text("#c-out"), /Pay 2 Stamina/);
await page.click("#c-pay");
await page.fill("#c-their", "3");
for (const i of [0, 1, 2]) await page.click(`#cf-${i}`);
assert.match(await text(".fs-side.is-me .fr-count"), /d10/);
await page.click("#c-go");
assert.equal(await page.locator(".fs-die").count(), 2);
await page.fill("#g-lead", "3");
await page.fill("#g-pot", "10");
assert.match(await text("#g-out"), /Acts at 5/);
await page.click("#fd-20");
const rolled = Number((await text("#fd-out")).match(/\d+/)[0]);
assert.ok(rolled >= 1 && rolled <= 20);
await look("roll");
await page.click("#tab-rules");
assert.ok((await page.locator(".fs-rule").count()) >= 4);
await look("rules");
await page.click("#tab-sheet");
assert.match(await pool("body"), /5 \/ 7/);
// A skill on the sheet opens Roll with it picked.
await page.click(".fs-skill:has(#sk-guile)");
assert.equal(await page.getAttribute("#tab-roll", "aria-current"), "page");
assert.equal(await page.inputValue("#c-skill"), "Guile");
await page.click("#tab-sheet");

const become = async (k) => {
  await page.click("#tab-build");
  await page.selectOption("#f-arch", k);
  await page.click("#tab-sheet");
};
const arch = (sel = "") => text(`section:has(#ar-h) ${sel}`.trim());

// A Seer's tokens.
await become("seer");
for (const i of [0, 1, 2]) await page.click(`#tk-${i}`);
assert.ok(await page.locator("#tk-0").isDisabled());
await page.click("#tk-back");
assert.match(await page.locator(".fr-track").getAttribute("aria-label"), /1 of 3/);

// A Summoner: 3 Stamina for 3d6, fodder at 2, one used.
await page.click("#b-scene");
await become("summoner");
await page.click("#sn-up");
await page.click("#sn-up");
await page.click("#s-go");
assert.match(await pool("body"), /4 \/ 7/);
const pts = Number((await arch(".fr-count")).match(/\d+/)[0]);
assert.ok(pts >= 3 && pts <= 18);
await page.click("#buy-fodder");
assert.match(await text(".fr-minions"), /1 Fodder/);
await look("summoner");
await page.click("#use-0");
assert.equal(await page.locator(".fr-minions").count(), 0);

// A Gambler: a hand, two dice rolled again for 1 Focus.
await become("gambler");
await page.click("#g-roll");
assert.equal(await page.locator(".fr-die").count(), 5);
await page.click("#gd-0");
await page.click("#gd-1");
await page.click("#g-reroll-mind");
assert.match(await pool("mind"), /4 \/ 5/);
await look("gambler");

// A Warden's Wall.
await become("warden");
assert.match(await arch(".fr-count"), /Wall 7 of 7/);
for (let i = 0; i < 3; i++) await page.click("#wl-hit");
await page.click("#wl-brace");
assert.match(await arch(".fr-count"), /Wall 6 of 7/);

// A Shade: vanish, then 2 Confidence for a shift of 4.
await page.click("#b-scene");
await become("shade");
await page.click("#sh-in");
await page.click("#strike-soul");
assert.match(await arch(".fr-result"), /shift of 4/);
assert.match(await pool("soul"), /3 \/ 5/);

// A Shifter: a wolf written with two permissions, grown into and lost one at a time.
await page.click("#b-scene");
await become("shifter");
await page.click("#tab-build");
await page.fill("#fm-new", "Wolf");
await page.press("#fm-new", "Enter");
await page.fill("#fp-t-0", "Tracker");
await page.selectOption("#fp-s-0", "Notice");
await page.press("#fp-t-0", "Enter");
await page.fill("#fp-t-0", "Pack hunter");
await page.selectOption("#fp-s-0", "Fight");
await page.press("#fp-t-0", "Enter");
await page.click("#tab-sheet");
await page.click("#fm-0");
assert.match(await lv("notice"), /4/);
await page.click("#fm-more");
assert.match(await lv("fight"), /4/);
await look("shifter");
await page.click("#fm-lose");
await page.click("#fm-lose");
assert.match(await arch(), /You're yourself/);

// A Broker: a Debt cashed for a secret, and the secret burned.
await become("broker");
await page.fill("#db-who", "Orla Strand");
await page.press("#db-who", "Enter");
await page.fill("#sc-who", "Dace");
await page.fill("#sc-what", "Skims the harbour toll");
await page.press("#sc-what", "Enter");
await page.click("#db-s-0");
assert.equal(await page.locator('[data-do="sec-burn"]').count(), 2);
await page.click("#sb-0");
assert.equal(await page.locator('[data-do="sec-burn"]').count(), 1);
await page.reload();
assert.match(await arch(), /Orla Strand/);

// Save as text, a second character, then the first pasted back in as a copy.
await page.click("#tab-build");
await page.click(".fs-paste summary");
await page.click("#b-copy");
await page.waitForFunction(() => document.querySelector("#paste-in").value.includes("ZiDara"));
const saved = await page.inputValue("#paste-in");
assert.match(saved, /"game": "ZiDara"/);
await page.click("#b-new");
assert.equal(await text("#fs-who"), "New character");
await page.fill("#f-name", "Pip");
await page.fill("#paste-in", saved);
await page.click("#b-paste");
assert.equal(await text("#fs-who"), "Sera Voss");
assert.equal(await page.locator("#pick option").count(), 3);
// One off Mo's claude.ai sheet loads too.
await page.fill("#paste-in", JSON.stringify({ game: "ZiDara", kind: "character", version: 1, character: { name: "Allarina", arch: "Seer", perms: { Fight: [], Endure: [], Move: [], Notice: ["Hunter"], Know: [], Make: [], Sway: [], Command: [], Guile: [], Will: ["Stubborn"] }, secrets: ["The abbot lies"], spent: { Stamina: 1 }, seer: 1 } }));
await page.click("#b-paste");
assert.equal(await text("#fs-who"), "Allarina");
assert.match(await lv("notice"), /2/);
await page.click("#tab-sheet");
assert.match(await pool("body"), /2 \/ 3/);
assert.match(await page.inputValue("#f-notes"), /Will: Stubborn/);
await look("loaded");

// A delete asks first, and can be put back.
await page.click("#tab-build");
await page.click("#b-del");
await page.click("#del-yes");
assert.equal(await page.locator("#pick option").count(), 3);
await page.click("#b-undo");
assert.equal(await text("#fs-who"), "Allarina");

// An old link to a character opens their sheet.
const id = await page.evaluate(() => JSON.parse(localStorage.getItem("zi-fresh")).list.find((x) => x.name === "Pip").id);
await page.goto(`${BASE}/fresh/#p=${id}`);
assert.equal(await text("#fs-who"), "Pip");

assert.equal(await page.evaluate(() => localStorage.getItem("zi-characters")), '{"keep":"me"}');
// The Characters page links here.
await page.goto(BASE + "/characters/");
await page.click('a[href="/fresh/"]');
await page.waitForURL(/\/fresh\/$/);
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log("The fresh character sheet plays through on a phone.");
