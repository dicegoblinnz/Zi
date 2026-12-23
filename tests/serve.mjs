// What check-site.mjs and check-play.mjs share: the built site (dist/) on a
// small server that answers the way Cloudflare's assets do, redirects and all,
// a phone to open it on, and the same checks for every screen.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const DIST = join(process.cwd(), "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".txt": "text/plain" };
const json = (res, body) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

export const redirects = readFileSync(join(DIST, "_redirects"), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.trim().split(/\s+/)).map(([from, to, code]) => ({ from, to, code: Number(code) }));
const redirect = (path) => redirects.find(({ from }) => (from.endsWith("*") ? path.startsWith(from.slice(0, -1)) : path === from));

async function find(path) {
  for (const candidate of [path, join(path, "index.html")]) {
    try {
      const full = join(DIST, candidate);
      if ((await stat(full)).isFile()) return full;
    } catch {}
  }
  return null;
}
// ZI_PORT runs it on another port, so several worktrees can check at once.
export async function serve(port) {
  const server = createServer(async (req, res) => {
    // Signed out, the Worker answers the account page like this
    // (src/worker/index.js), and a join link's code like the one after.
    if (req.url.startsWith("/api/me")) return json(res, { user: null, providers: ["google", "discord"] });
    if (req.url.startsWith("/api/join")) return json(res, { campaign: { name: "Tuesday Lair", gm: "Mo", id: null, role: null } });
    const path = decodeURIComponent(req.url.split("?")[0]);
    const to = redirect(path);
    if (to) {
      res.writeHead(to.code, { location: to.to });
      return res.end();
    }
    const file = await find(path);
    res.writeHead(file ? 200 : 404, { "content-type": file ? TYPES[extname(file)] || "application/octet-stream" : TYPES[".html"] });
    res.end(await readFile(file ?? join(DIST, "404.html")));
  });
  await new Promise((r) => server.listen(port, r));
  return { base: `http://localhost:${port}`, close: () => server.close() };
}

export const launch = () => chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

// A phone (or a desktop), with what's saved on it already. Anything it tries
// to fetch from outside the site is stopped and kept in page.outside, since
// the site has to work offline, and every console error is in page.errors.
export async function open(browser, { width = 390, height = 860, light = false, saved = {}, ...more } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...more });
  await context.addInitScript(([items, theme]) => {
    try {
      if (!localStorage.getItem("zi-seeded")) {
        for (const [k, v] of Object.entries(items)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
        localStorage.setItem("zi-seeded", "1");
        if (theme) localStorage.setItem("zi-theme", "light");
      }
    } catch {}
  }, [saved, light]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.outside = [];
  page.errors = [];
  await context.route((url) => url.hostname !== "localhost", (route) => {
    page.outside.push(route.request().url());
    return route.abort();
  });
  page.on("console", (m) => { if (m.type() === "error" && !/net::ERR_FAILED/.test(m.text())) page.errors.push(m.text()); });
  page.on("pageerror", (e) => page.errors.push(String(e.stack ?? e)));
  return page;
}

// Menus and buttons need room for a thumb. Links inside running text don't.
const TAPS = ".topnav a, .brand, .button, .theme-toggle, .bar-icon, .pager a, .toc-mobile > summary, .toc-mobile a, footer.site nav a, .part li a, .cc button, .cc-back, .cc summary, .hub-row a, .rd-back, .rd-mark, .rd-foot a, .lr-out, .lr-icon, .lr-more, .lr-mark, .rd-go, .rd-marks a, .sh-tabs a, .sh-pool, #cc-dialog button, #cc-dialog .sh-check, #app select, #app input:not([type=radio]):not([type=checkbox])";
export async function checkScreen(page, what, note, { axe = false, taps = true } = {}) {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  if (scroll > client) note(`${what}: scrolls sideways (${scroll} > ${client})`);
  if (page.outside.length) note(`${what}: fetches from outside the site: ${[...new Set(page.outside.splice(0))].slice(0, 3).join(", ")}`);
  if (page.errors.length) note(`${what}: console errors: ${page.errors.splice(0).join(" | ")}`);
  if (taps) {
    const small = await page.evaluate((sel) => [...document.querySelectorAll(sel)]
      .filter((el) => !el.matches(".tip-b, .sh-link") && el.getClientRects().length && (!el.checkVisibility || el.checkVisibility()))
      .map((el) => ({ t: (el.textContent.trim() || el.getAttribute("aria-label") || el.className).slice(0, 30), h: Math.round(el.getBoundingClientRect().height) })).filter((x) => x.h < 44), TAPS);
    if (small.length) note(`${what}: small tap targets: ${small.slice(0, 4).map((x) => `${x.t} (${x.h}px)`).join(", ")}`);
  }
  if (axe) {
    // Anything still fading in would read as faint.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
    const result = await new AxeBuilder({ page }).analyze();
    for (const v of result.violations.filter((v) => ["serious", "critical", "moderate"].includes(v.impact))) note(`${what}: axe ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target?.join(" ")}`);
  }
}
