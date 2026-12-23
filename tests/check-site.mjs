// Open the built site (dist/) in Chromium and check it the way people will
// use it. check-play.mjs plays a character through, and check-campaigns.mjs
// runs accounts and campaigns.
//
//   npm run build && node tests/check-site.mjs [screenshot-folder]
//
// Every page, at 320, 360, 390, 430 and 1280 wide, in dark and light: nothing
// fetched from outside the site, no sideways scrolling, no console errors and
// tap targets at least 44px high on a phone. Axe on every page. Then the old
// addresses land somewhere, nothing on the site still teaches the old rules,
// search finds things, the light switch sticks, and the site opens with no
// signal.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkScreen, launch, open, redirects, serve } from "./serve.mjs";

const SHOTS = process.argv[2] || null;
const problems = [];
const note = (p) => { problems.push(p); console.log("  ✗ " + p); };
const site = await serve(Number(process.env.ZI_PORT) || 4173);
const browser = await launch();
const go = async (page, path) => {
  await page.goto(site.base + path, { waitUntil: "load" });
  await page.waitForSelector("main");
};

const chapters = readdirSync("dist/rules").filter((f) => statSync(join("dist/rules", f)).isDirectory());
const PAGES = ["/", "/rules/", "/learn/", ...chapters.map((c) => `/rules/${c}/`), "/changes/", "/search/", "/no-such-page/", "/sheets/", "/account/", "/characters/", "/characters/?camps", "/characters/?join", "/characters/?c=nobody", "/table/", "/table/#not-a-code"];
// A character from the old rules and a December one, so opening the site finds
// people on the phone, and a join link's code.
const saved = {
  "zi-characters": { v: 1, characters: JSON.parse(readFileSync("tests/fixtures/old-characters.json", "utf8")).characters.slice(0, 3).map((x) => x.ch) },
  "zi-join": { code: "check-join-code-0001", at: Date.now() },
};

await Promise.all([320, 360, 390, 430, 1280].map(async (width) => {
  for (const light of [false, true]) {
    const page = await open(browser, { width, light, saved });
    for (const path of PAGES) {
      await go(page, path);
      if (path === "/no-such-page/") page.errors = page.errors.filter((e) => !/status of 404/.test(e));
      const at = `${path} @${width} ${light ? "light" : "dark"}`;
      await checkScreen(page, at, note, { taps: width < 900, axe: (width === 390 && light) || (width === 1280 && !light) || (width === 390 && path === "/") });
      if (SHOTS && [390, 1280].includes(width)) await page.screenshot({ path: join(SHOTS, `${path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"}-${width}-${light ? "light" : "dark"}.png`) });
    }
    await page.context().close();
  }
}));
console.log(`pages: ${PAGES.length} pages at 5 sizes, dark and light`);

// Every old address goes to a page that's there, first time.
for (const { from, to } of redirects) {
  const res = await fetch(site.base + from.replace("*", "night-city/2045/"), { redirect: "manual" });
  const land = await fetch(site.base + to);
  if (res.status !== 301 || land.status !== 200 || land.redirected) note(`${from} goes to ${to}, which answers ${land.status}`);
}
console.log(`old addresses: ${redirects.length} checked`);

// Nothing on the site still teaches the rules from before 24 December. The
// change log can say what they were.
const OLD = /\b(archetypes?|sparks?|title dice|confidence die|bloodied|threat builder|twenty places|step(?:ping)? (?:the|your) die|dice pool|d10 pool)\b/i;
for (const path of ["index.html", "learn/index.html", "characters/index.html", "sheets/index.html", "rules/index.html", ...chapters.map((c) => `rules/${c}/index.html`)]) {
  const words = readFileSync(join("dist", path), "utf8").replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");
  const at = words.search(OLD);
  if (at >= 0) note(`${path} still says "${words.match(OLD)[0]}": …${words.slice(Math.max(0, at - 60), at + 60).replace(/\s+/g, " ")}…`);
}
// And every link inside the site goes somewhere.
{
  const seen = new Set();
  for (const path of PAGES.filter((p) => !/[?#]|no-such/.test(p))) {
    const html = await (await fetch(site.base + path)).text();
    for (const [, href] of html.matchAll(/href="(\/[^"]*)"/g)) seen.add(href.replace(/&amp;/g, "&"));
  }
  for (const href of seen) {
    const [path, hash] = href.split("#");
    const res = await fetch(site.base + path, { redirect: "manual" });
    if (res.status !== 200) note(`a link to ${href} answers ${res.status}`);
    else if (hash && !path.includes("?") && !(await res.text()).includes(`id="${hash}"`)) note(`a link to ${href}: nothing there's called ${hash}`);
  }
  console.log(`links: ${seen.size} inside the site`);
}

// Search finds things, and an input's big enough that phones don't zoom in.
{
  const page = await open(browser);
  for (const word of ["Resolve", "summoner", "challenge", "bond"]) {
    await go(page, `/search/?q=${word}`);
    await page.waitForSelector(".pagefind-ui__result").catch(() => note(`search: nothing for "${word}"`));
  }
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#search input")).fontSize));
  if (size < 16) note(`search: the input's text is ${size}px, under 16px`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "search-found.png") });
  await page.context().close();
}

// The light switch flips the theme, and the choice sticks from page to page.
{
  const page = await open(browser);
  const theme = () => page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  await go(page, "/");
  if (await theme()) note(`theme: starts as ${await theme()}, not dark`);
  await page.click(".theme-toggle");
  if ((await page.getAttribute(".theme-toggle", "aria-label")) !== "Switch to dark mode") note("theme: the switch doesn't say it goes back to dark");
  await go(page, "/rules/the-roll/");
  if ((await theme()) !== "light") note("theme: light wasn't remembered on the next page");
  await page.click(".theme-toggle");
  if (await theme()) note("theme: the switch didn't go back to dark");
  await page.context().close();
}

// With no signal, on a phone that's been here once: a character, a rules page
// it never opened, and the Learn deck.
{
  const page = await open(browser, { saved });
  await go(page, "/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => note("offline: the site never got saved to the phone"));
  await page.context().setOffline(true);
  const id = saved["zi-characters"].characters[0].id;
  for (const [path, sel] of [[`/characters/?c=${id}`, ".sh-view"], ["/rules/shifter/", ".prose h1, main h1"], ["/learn/", "main h1, main h2"], ["/sheets/", "main h1"]]) {
    await page.goto(site.base + path).catch(() => {});
    await page.waitForSelector(sel).catch(() => note(`offline: ${path} doesn't open`));
  }
  if (page.errors.filter((e) => !/ERR_INTERNET|Failed to load|fetch/.test(e)).length) note(`offline: ${page.errors.join(" | ")}`);
  await page.context().close();
}

await browser.close();
site.close();
console.log(problems.length ? `\n${problems.length} problems` : "\nAll checks passed");
process.exitCode = problems.length ? 1 : 0;
