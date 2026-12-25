// Accounts and campaigns the way players and GMs use them, from an account
// kept on the old rules to a round of play on the new ones.
//
//   npm run build && node tests/check-campaigns.mjs
//   SHOTS=folder node tests/check-campaigns.mjs   (and screenshots)
//
// The site's Worker runs here in workerd (Miniflare) with its own D1, built the
// way a deploy builds it. Google and Discord are stood in for: the browser's
// trip to them comes straight back with a code, and the Worker's calls to them
// get a made-up person.
//
// 1. Before the new rules: Mo runs Tuesday Lair with a world of factions and
//    places, dice and all. Kai plays an old Vesk in it and Sam an old Bram.
// 2. The deploy copies every character and world first (migrations/0006), and
//    each copy matches.
// 3. Opening a sheet, the GM looking at one and the party list all show the
//    new sheet, and none of them changes what's saved. Kai's first change
//    saves the new sheet beside the old one, which stays as it was, and it
//    reaches Mo's page. A phone still on the old page can save too.
// 4. A round: Mo puts up a foe and telegraphs at both of them, it's on their
//    phones in seconds, Kai rolls to defend and Mo sees how it went, Kai's
//    Undo takes it back, Sam answers with no signal and it goes up after. The
//    foe's hits never reach a player, and the table screen gets characters'
//    names and nothing else about anyone.
// 5. The world: the old factions, places and people still open, nothing on
//    them asks for dice, a player only gets what they've been shown, and a
//    person's telegraph goes out through the round.
// 6. Who can do what: another GM gets nothing of Tuesday Lair, a player can't
//    run the round or change the world, and the old party sheet's read only.
// 7. Someone new joins from a link with a character made on the way.
// 8. Someone nasty: a name, a power, a trait, a telegraph and a faction with
//    code in them come out as words everywhere they're shown.
// 9. Deleting an account takes its characters and their copies.
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
// Miniflare 5 takes v4-style options through its converter.
import { Miniflare, convertV4MiniflareOptions, coupleWebSocket } from "miniflare";
import { WebSocketServer } from "ws";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const problems = [];
const note = (p) => {
  problems.push(p);
  console.log(`  ✗ ${p}`);
};
const same = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) note(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const yes = (ok, what) => {
  if (!ok) note(what);
};
const has = (got, want, what) => {
  if (!String(got ?? "").includes(want)) note(`${what}: "${want}" isn't in "${String(got ?? "").replace(/\s+/g, " ").slice(0, 240)}"`);
};

// ZI_PORT runs it on another port, so several worktrees can check at once.
const PORT = Number(process.env.ZI_PORT) || 4176;
const BASE = `http://localhost:${PORT}`;
const ADMIN = "mo@example.com";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// The Worker, bundled exactly as `wrangler deploy` would.
// It goes under .wrangler/, which git ignores, since workerd only loads modules
// from inside the folder it starts in.
const out = join(".wrangler", "check-campaigns");
execFileSync("npx", ["wrangler", "deploy", "--dry-run", "--outdir", out], { stdio: "ignore" });

// The people Google and Discord vouch for, by the code their trip comes back with.
const PEOPLE = {
  mo: { email: ADMIN, name: "Mo" },
  kai: { email: "kai@example.com", name: "Kai Tane" },
  stranger: { email: "stranger@example.com", name: "Stranger" },
  sam: { email: "sam@example.com", name: "Sam" },
  zed: { email: "zed@example.com", name: "Zed" },
  lee: { email: "lee@example.com", name: "Lee" },
};
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
async function provider(request) {
  const url = new URL(request.url);
  if (process.env.DEBUG) console.log("outbound", request.method, request.url, request.headers.get("authorization"));
  const form = request.method === "POST" ? new URLSearchParams(await request.text()) : null;
  const who = (form?.get("code") || request.headers.get("authorization")?.split("-").pop() || "").replace(/^Bearer /, "");
  const p = PEOPLE[who];
  if (!p) return new Response("{}", { status: 400 });
  if (url.host === "oauth2.googleapis.com") {
    const idToken = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", sub: `g-${who}`, email: p.email, email_verified: true, name: p.name, picture: "https://example.com/p.png", aud: "google-id", exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;
    return Response.json({ access_token: `g-${who}`, id_token: idToken, expires_in: 3600, token_type: "Bearer", scope: "openid email profile" });
  }
  if (url.host === "discord.com" && url.pathname.endsWith("/oauth2/token")) return Response.json({ access_token: `d-${who}`, token_type: "Bearer", expires_in: 3600, scope: "identify email" });
  if (url.host === "discord.com" && decodeURIComponent(url.pathname).endsWith("/users/@me")) return Response.json({ id: String(100000 + Object.keys(PEOPLE).indexOf(who)), username: who, global_name: p.name, email: p.email, verified: true, avatar: null, discriminator: "0" });
  return new Response("not here", { status: 404 });
}

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  scriptPath: join(out, "index.js"),
  compatibilityDate: "2026-10-13",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: { DB: "zi-check" },
  // The live table: a Durable Object for each campaign (src/worker/table.js).
  durableObjects: { TABLE: { className: "Table", useSQLite: true } },
  // Maps' pictures (src/worker/maps.js).
  r2Buckets: { MAPS: "zi-check-maps" },
  bindings: {
    AUTH_HOSTS: `localhost:${PORT}`,
    BETTER_AUTH_SECRET: "check-secret-check-secret-check-secret-0123",
    GOOGLE_CLIENT_ID: "google-id", GOOGLE_CLIENT_SECRET: "google-secret",
    DISCORD_CLIENT_ID: "discord-id", DISCORD_CLIENT_SECRET: "discord-secret",
    ADMIN_EMAIL: ADMIN,
  },
  outboundService: provider,
}));
const db = await mf.getD1Database("DB");
const r2 = await mf.getR2Bucket("MAPS");
// Up to the new rules first, so there's an account from before them, then
// migrate("0006") the way a deploy runs it.
async function migrate(from, to = from) {
  for (const file of readdirSync("migrations").filter((f) => f.endsWith(".sql") && f.slice(0, 4) >= from && f.slice(0, 4) <= to).sort()) {
    const sql = readFileSync(join("migrations", file), "utf8").split("\n").filter((l) => !l.startsWith("--")).join("\n");
    for (const statement of sql.split(";").map((s) => s.trim()).filter(Boolean)) await db.prepare(statement).run();
  }
}
await migrate("0001", "0005");
const rows = async (q, ...args) => (await db.prepare(q).bind(...args).all()).results;

// The site, served like Cloudflare does: files from dist/, /api/ to the Worker.
const DIST = join(process.cwd(), "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".pdf": "application/pdf" };
async function file(path) {
  const clean = decodeURIComponent(path.split("?")[0].split("#")[0]);
  for (const candidate of [clean, join(clean, "index.html")]) {
    try {
      const full = join(DIST, candidate);
      if ((await stat(full)).isFile()) return full;
    } catch {}
  }
  return null;
}
const server = createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
    const answer = await mf.dispatchFetch(`${BASE}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined, redirect: "manual" });
    const outHeaders = {};
    answer.headers.forEach((v, k) => { if (k !== "set-cookie") outHeaders[k] = v; });
    const cookies = answer.headers.getSetCookie();
    if (cookies.length) outHeaders["set-cookie"] = cookies;
    res.writeHead(answer.status, outHeaders);
    return res.end(Buffer.from(await answer.arrayBuffer()));
  }
  const full = await file(req.url);
  if (!full) {
    res.writeHead(404, { "content-type": TYPES[".html"] });
    return res.end(await readFile(join(DIST, "404.html")));
  }
  res.writeHead(200, { "content-type": TYPES[extname(full)] || "application/octet-stream" });
  res.end(await readFile(full));
});
// The live table's sockets go through to the Worker the same way.
const sockets = new WebSocketServer({ noServer: true });
server.on("upgrade", async (req, socket, head) => {
  if (!req.url.startsWith("/api/")) return socket.destroy();
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  try {
    const answer = await mf.dispatchFetch(`${BASE}${req.url}`, { headers, redirect: "manual" });
    if (answer.status !== 101 || !answer.webSocket) {
      socket.end(`HTTP/1.1 ${answer.status} No\r\nconnection: close\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => coupleWebSocket(ws, answer.webSocket).catch(() => ws.terminate()));
  } catch {
    socket.destroy();
  }
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
// A phone. Its trip to Google or Discord comes straight back as whoever's set.
// Each one has its own address, the way Cloudflare tells the Worker.
let phones = 0;
async function phone(saved) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block", extraHTTPHeaders: { "cf-connecting-ip": `203.0.113.${++phones}` } });
  context.who = "";
  await context.route(/^https:\/\/(accounts\.google\.com|discord\.com)\//, (route) => {
    const u = new URL(route.request().url());
    const back = new URL(u.searchParams.get("redirect_uri"));
    back.searchParams.set("code", context.who);
    back.searchParams.set("state", u.searchParams.get("state"));
    return route.fulfill({ status: 302, headers: { location: back.toString() } });
  });
  if (saved) await context.addInitScript((s) => { try { if (!localStorage.getItem("zi-characters")) localStorage.setItem("zi-characters", s); } catch (e) {} }, JSON.stringify({ v: 1, characters: saved }));
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => note(`page error: ${e.message}`));
  page.on("dialog", (d) => d.accept());
  return { context, page };
}
const settled = (page) => page.waitForFunction(() => !/Checking whether/.test(document.querySelector("#acct .lede")?.textContent || ""));
const text = (page, sel = "#acct") => page.textContent(sel);
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const res = await fetch(p, { method: m, headers: b ? { "content-type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
  return { status: res.status, body: await res.text() };
}, [method, path, body]);
const got = async (page, method, path, body) => {
  const r = await api(page, method, path, body);
  try {
    return { ...r, json: JSON.parse(r.body) };
  } catch {
    return { ...r, json: null };
  }
};
// Sign in from the account page. It starts with ?go in the address, so coming
// back to /account/ is a change.
async function signIn(page, who, how, start = "/account/?go") {
  page.context().who = who;
  await page.goto(BASE + start);
  await settled(page);
  await Promise.all([
    page.waitForURL((u) => u.pathname === "/account/" && (u.search === "" || u.searchParams.has("error"))),
    page.click(`[data-act="in"][data-p="${how}"]`),
  ]);
  await settled(page);
}
const user = async (email) => (await rows('SELECT id, role FROM "user" WHERE email = ?1', email))[0] ?? null;
const serverChars = async (email) => rows('SELECT c.id, c.data FROM character c JOIN "user" u ON u.id = c.userId WHERE u.email = ?1 AND c.data IS NOT NULL ORDER BY c.id', email);
const until = async (fn, what, ms = 8000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  note(`timed out waiting for ${what}`);
  return false;
};
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};
// axe, no sideways scroll and 44px tap targets.
const axe = async (page, what) => {
  // Anything still sliding or fading in finishes first (for a second and a
  // half at most), so its colours are the ones it stays at.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming?.().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
      new Promise((r) => setTimeout(r, 1500)),
    ]),
  );
  const result = await new AxeBuilder({ page }).include("main").analyze();
  for (const v of result.violations) note(`axe (${what}): ${v.id}: ${v.help} (${v.nodes[0]?.target?.join(" ")})`);
  // A phone zooms out to fit anything too wide, so the page has to be no
  // wider than the screen as well as no wider than itself.
  same(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && innerWidth <= screen.width), true, `no sideways scroll (${what})`);
  const small = await page.evaluate(() => [...document.querySelectorAll("#app .button, #app .cc-back, #app .cc-theme, #app .cc-strip-a, #app summary, #app .cc-pick, #app .sh-step button, #app .sh-pool, #app .sh-tabs a, #cc-dialog .button, #cc-dialog .sh-check")]
    .filter((el) => el.getClientRects().length)
    .map((el) => ({ t: el.textContent.trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }))
    .filter((x) => x.h < 44));
  if (small.length) note(`small tap targets (${what}): ${small.slice(0, 4).map((x) => `${x.t} (${x.h}px)`).join(", ")}`);
};

const OLD = JSON.parse(readFileSync("tests/fixtures/old-characters.json", "utf8")).characters.map((x) => x.ch);
const both = async (page, what) => {
  for (const theme of ["dark", "light"]) {
    await page.evaluate((t) => (t === "light" ? document.documentElement.setAttribute("data-theme", "light") : document.documentElement.removeAttribute("data-theme")), theme);
    await axe(page, `${what}, ${theme}`);
    await shot(page, `${what.replace(/\W+/g, "-")}-${theme}`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
};
const at = (page, path) => page.goto(BASE + path);
const app = (page) => page.innerText("#app");
const inTime = (p, what) => p.catch(() => note(what));

try {
  console.log("1. An account from before the new rules");
  const vesk = OLD.find((c) => c.crew === "vesk" && c.state?.notes);
  const bram = { ...structuredClone(OLD.find((c) => c.crew === "bram") ?? OLD[1]), id: "bram-old1", name: "Bram" };
  const mo = await phone();
  await signIn(mo.page, "mo", "google");
  const kai = await phone([vesk]);
  await signIn(kai.page, "kai", "discord");
  const sam = await phone([bram]);
  await signIn(sam.page, "sam", "google");
  for (const p of [kai, sam]) {
    await at(p.page, "/characters/");
    await p.page.click('[data-act="movein"]');
    await p.page.waitForFunction(() => !document.querySelector('[data-act="movein"]'));
  }
  const camp = (await got(mo.page, "POST", "/api/campaigns", { name: "Tuesday Lair" })).json.campaign;
  same((await got(kai.page, "POST", "/api/join", { code: camp.code, character: vesk.id })).status, 200, "Kai joins with Vesk");
  same((await got(sam.page, "POST", "/api/join", { code: camp.code, character: bram.id })).status, 200, "Sam joins with Bram");
  const page = (id, kind, name, more) => ({ id, kind, name, line: "", shown: {}, ...more });
  const ops = [
    { o: "new", f: { id: "fac-guild", name: "The Salt Guild", about: "A merchant guild. It works through money.", want: "To own the harbour", face: "Orla Strand, who never raises her voice", secret: "Broke", res: [{ id: "res-1", text: "Ships", x: 3 }], assets: [{ id: "ass-1", text: "Dockhands", does: "They turn up", power: true }], agendas: [{ id: "age-1", text: "Buy the last pier", die: 8, then: "Nobody lands without paying" }], threads: [{ id: "thr-1", text: "Owes Vesk a favour", kind: "bond", s: 0, to: "crew" }], shown: { card: true, agenda: true } } },
    { o: "new", f: { id: "fac-watch", name: "The Night Watch", want: "Quiet streets", shown: {} } },
    { o: "p-new", p: page("pg-orla", "person", "Orla Strand", { ch: 3, want: "To be free of a debt", secret: "Drowning", tags: [{ id: "tag-1", text: "Hired blades", x: 2, kind: "comes" }], teles: [{ id: "tel-1", text: "Orla raps her cane and the doors lock", d: 8, at: "Soul" }], shown: { page: true } }) },
    { o: "p-new", p: page("pg-baths", "place", "The Copper Baths", { ch: 4, line: "A bathhouse where the city's deals get made", here: [{ id: "her-1", text: "*Orla Strand*, Challenge 3" }], stakes: [{ id: "stk-1", text: "*The deal*, Challenge 4" }], clockD: 6, clock: "The watch turns up", secret: "Flooded cellar", shown: { page: true, here: true } }) },
  ].map((op, i) => ({ ...op, n: i + 1 }));
  same((await got(mo.page, "POST", `/api/campaigns/${camp.id}/world`, { dev: "phone-of-mo-0001", ops })).status, 200, "Mo's old world goes up");
  await db.prepare("INSERT INTO party (campaignId, data, version, updatedAt) VALUES (?1, ?2, 1, 1)").bind(camp.id, JSON.stringify({ v: 1, name: "The Salt Rats", goal: { text: "Get off this rock", die: 6 } })).run();

  console.log("2. The deploy keeps a copy of everything first");
  await migrate("0006");
  same(await rows("SELECT * FROM character_before_2026_12_24 ORDER BY userId, id"), await rows("SELECT * FROM character WHERE data IS NOT NULL ORDER BY userId, id"), "every character's copied");
  same(await rows("SELECT * FROM world_before_2026_12_24"), await rows("SELECT * FROM world"), "every world's copied");
  same((await rows("SELECT * FROM character_before_2026_12_24")).length, 2, "and that's both of them");
  await migrate("0007", "0008");
  same(await rows("SELECT * FROM character_before_2026_12_25 ORDER BY userId, id"), await rows("SELECT * FROM character WHERE data IS NOT NULL ORDER BY userId, id"), "and again on 25 December");
  await migrate("0009");
  same(await rows("SELECT * FROM character_before_2026_12_25_gear ORDER BY userId, id"), await rows("SELECT * FROM character WHERE data IS NOT NULL ORDER BY userId, id"), "and before gear");

  console.log("3. The new sheet, off the old one");
  const saved = async () => rows("SELECT data, version FROM character ORDER BY id");
  const before = await saved();
  await at(kai.page, `/characters/?c=${vesk.id}`);
  await kai.page.waitForSelector(".sh-moved");
  has(await app(kai.page), "Vesk’s on the new rules", "Kai's told Vesk has moved");
  await both(kai.page, "Vesk moved across");
  for (const t of ["roll", "power", "bonds", "gear", "build"]) {
    await at(kai.page, `/characters/?c=${vesk.id}&t=${t}`);
    await kai.page.waitForSelector(".sh-view");
  }
  await at(mo.page, `/characters/?camp=${camp.id}`);
  await mo.page.waitForSelector(".sh-glance");
  has(await app(mo.page), "Stamina", "Mo's party list has the pools");
  await both(mo.page, "Mo's campaign");
  await mo.page.click(".cc-look-card >> nth=0");
  await mo.page.waitForSelector(".sh-dock");
  has(await app(mo.page), "you’re only looking", "Mo looks at a sheet");
  await both(mo.page, "Mo looking at Vesk");
  same(await saved(), before, "nobody's saved character changed by being looked at");
  // Kai's first change.
  await at(kai.page, `/characters/?c=${vesk.id}&t=build`);
  await kai.page.fill('[data-in="vice"]', "I can’t walk past a locked door");
  await until(async () => (await saved()).some((r) => r.data.includes("walk past a locked door")), "Kai's change to reach the account");
  const now = JSON.parse((await rows("SELECT data FROM character WHERE id = ?1", vesk.id))[0].data);
  yes(now.z?.vice.startsWith("I can"), "the new sheet's saved");
  same(now.state, vesk.state, "the old sheet's still there beside it");
  const kaiId = (await user("kai@example.com")).id;
  await at(mo.page, `/characters/?camp=${camp.id}&look=${kaiId}`);
  await inTime(mo.page.waitForFunction(() => document.querySelector("#app")?.innerText.includes("locked door"), null, { timeout: 8000 }), "Mo never saw Kai's change");
  // A phone still on the old page sends the whole character back.
  const row = (await rows("SELECT version FROM character WHERE id = ?1", vesk.id))[0];
  same((await got(kai.page, "PUT", `/api/characters/${vesk.id}`, { v: row.version, data: { ...now, saved: new Date().toISOString(), state: { ...now.state, notes: "From an old page" } } })).status, 200, "an old page's save goes in");

  console.log("4. A round");
  await at(mo.page, `/characters/?camp=${camp.id}`);
  await mo.page.waitForSelector(".sh-net.is-live");
  await mo.page.click('[data-do="new-foe"]');
  await mo.page.fill('#cc-dialog [name="name"]', "The champion");
  await mo.page.click('#cc-dialog [data-k="c"][data-v="4"]');
  same(await mo.page.inputValue('#cc-dialog [name="name"]'), "The champion", "what's typed lives through picking a challenge");
  await mo.page.fill('#cc-dialog [name="max"]', "17");
  await both(mo.page, "adding a foe");
  await mo.page.click("#cc-dialog .primary");
  await mo.page.waitForSelector(".sh-foe");
  await at(kai.page, `/characters/?c=${vesk.id}`);
  await at(sam.page, `/characters/?c=${bram.id}`);
  await sam.page.waitForSelector(".sh-view");
  await mo.page.click('.sh-foe [data-do="new-tele"]');
  same(await mo.page.inputValue('#cc-dialog [name="who"]'), "The champion", "the telegraph's from the foe");
  await mo.page.fill('#cc-dialog [name="what"]', "Swings his axe right through both of you");
  for (const box of await mo.page.$$('#cc-dialog [name="to"]')) await box.check();
  await both(mo.page, "sending a telegraph");
  await mo.page.click("#cc-dialog .primary");
  await inTime(kai.page.waitForSelector(".sh-now", { timeout: 8000 }), "Kai's phone never got the telegraph");
  await inTime(sam.page.waitForSelector(".sh-now", { timeout: 8000 }), "Sam's phone never got the telegraph");
  has(await kai.page.innerText(".sh-now"), "Swings his axe", "Kai's telegraph");
  await both(kai.page, "a telegraph at Vesk");
  await both(mo.page, "Mo's round");
  const kept = await kai.page.evaluate(() => localStorage.getItem("zi-round"));
  yes(kept.includes("The champion") && !/"hits"|"max"/.test(kept), "Kai's phone has the foe and not its hits");
  await kai.page.click('[data-do="answer"]');
  await kai.page.waitForSelector(".sh-threat");
  same(await kai.page.getAttribute('.sh-chs [data-n="4"]', "aria-pressed"), "true", "its challenge is set for her");
  await kai.page.click("details[data-open='r-ways'] > summary");
  await kai.page.click('[data-act="r-skill"][data-s="reason"]');
  await kai.page.click('[data-act="r-die"]');
  await kai.page.fill('[name="n"]', "2");
  await kai.page.click('form[data-form="r-real"] button');
  await kai.page.waitForSelector(".sh-out");
  has(await app(kai.page), "I try to work it out", "a 2 on Reason misses 12");
  await both(kai.page, "Vesk's roll");
  await inTime(mo.page.waitForSelector(".sh-tele li.is-hit", { timeout: 8000 }), "Mo never saw it land");
  await kai.page.click('.sh-dock [data-act="hit"]');
  await kai.page.waitForSelector("#cc-dialog[open]");
  await both(kai.page, "taking a hit");
  await kai.page.click("#cc-dialog .primary");
  await kai.page.waitForSelector("#cc-dialog", { state: "hidden" });
  has(await app(kai.page), "It cost you", "the hit's off her pools");
  await kai.page.click('.sh-bar [data-act="undo"]');
  await kai.page.click('.sh-bar [data-act="undo"]');
  await inTime(mo.page.waitForFunction(() => !document.querySelector(".sh-tele li.is-hit"), null, { timeout: 8000 }), "Kai's Undo never reached Mo");
  // Sam answers with no signal, on his own dice.
  await sam.context.setOffline(true);
  await sam.page.click('[data-do="answer"]');
  await sam.page.click('[data-act="r-skill"][data-s="might"]');
  await sam.page.click('[data-act="r-die"]');
  await sam.page.fill('[name="n"]', "20");
  await sam.page.click('form[data-form="r-real"] button');
  await sam.page.waitForSelector(".sh-out");
  has(await app(sam.page), "natural 20", "a 20's an Aura");
  yes(!(await mo.page.$(".sh-tele li.is-ok")), "Mo hasn't got it yet");
  await sam.context.setOffline(false);
  await inTime(mo.page.waitForSelector(".sh-tele li.is-ok", { timeout: 20000 }), "Sam's answer never went up");
  // The table screen.
  const screen = (await got(mo.page, "POST", `/api/campaigns/${camp.id}/screen`, {})).json.screen;
  const tv = await phone();
  await tv.page.setViewportSize({ width: 1280, height: 720 });
  await at(tv.page, `/table/#${screen}`);
  await tv.page.waitForSelector(".ts-tg");
  has(await tv.page.innerText("#ts"), "Swings his axe", "the table screen has the telegraph");
  has(await tv.page.innerText("#ts"), "Stopped it", "and how it went");
  const raw = (await got(tv.page, "GET", `/api/screen/${screen}`)).body;
  for (const p of ["kai", "sam"]) yes(!raw.includes((await user(`${p}@example.com`)).id), `nothing on the screen says who ${p} is`);
  yes(!/"hits"|"max"/.test(raw), "or how many hits the champion's got");
  await both(tv.page, "the table screen");
  await mo.page.click('.sh-foe [data-do="hits"][data-by="-1"]');
  await mo.page.click('[data-do="round"]');
  await inTime(kai.page.waitForFunction(() => !document.querySelector(".sh-now"), null, { timeout: 8000 }), "a new round didn't clear Kai's phone");
  await inTime(tv.page.waitForSelector(".ts-wait", { timeout: 8000 }), "a new round didn't clear the table screen");

  console.log("5. The world");
  const dicey = /\bd(4|6|8|10|12|20)\b|Toll|Titles?\b|archetype|Bestiary|Twenty Places|wound/i;
  await at(mo.page, `/characters/?camp=${camp.id}&world`);
  await mo.page.waitForSelector(".wb-tok-a");
  for (const [what, path] of [["Mo's world", ""], ["a faction", "&f=fac-guild"], ["a person", "&p=pg-orla"], ["a place", "&p=pg-baths"]]) {
    await at(mo.page, `/characters/?camp=${camp.id}&world${path}`);
    await mo.page.waitForSelector(path ? ".wb-head" : ".wb-tok-a");
    await mo.page.evaluate(() => { for (const x of document.querySelectorAll("#app details")) x.open = true; });
    await mo.page.waitForTimeout(150);
    const words = await app(mo.page);
    if (dicey.test(words)) note(`${what}: still says "${words.match(dicey)[0]}": ${words.slice(Math.max(0, words.search(dicey) - 60), words.search(dicey) + 60).replace(/\s+/g, " ")}`);
    await both(mo.page, what);
    if (SHOTS) await mo.page.screenshot({ path: join(SHOTS, `${what.replace(/\W+/g, "-")}-whole.png`), fullPage: true });
  }
  await mo.page.click('[data-do="pscene"]');
  await at(mo.page, `/characters/?camp=${camp.id}&world&p=pg-orla`);
  await mo.page.waitForSelector(".wb-head");
  await mo.page.evaluate(() => { for (const x of document.querySelectorAll("#app details")) x.open = true; });
  await mo.page.click('[data-do="ptele"]');
  same(await mo.page.inputValue('#cc-dialog [name="who"]'), "Orla Strand", "Orla's telegraph is hers");
  same(await mo.page.getAttribute('#cc-dialog [data-v="resolve"]', "aria-pressed"), "true", "one at the Soul hits Resolve now");
  for (const box of (await mo.page.$$('#cc-dialog [name="to"]')).slice(0, 1)) await box.check();
  await mo.page.click("#cc-dialog .primary");
  await inTime(tv.page.waitForSelector(".ts-tg", { timeout: 8000 }), "Orla's telegraph never got to the table screen");
  has(await tv.page.innerText("#ts"), "The Copper Baths", "the table screen says where they are");
  // Kai only has what she's been shown.
  await at(kai.page, `/characters/?camp=${camp.id}&world`);
  await kai.page.waitForSelector(".wb-tok-a");
  const seen = await app(kai.page);
  has(seen, "The Salt Guild", "Kai's world");
  yes(!seen.includes("Night Watch"), "not the one she hasn't met");
  await both(kai.page, "Kai's world");
  const theirs = (await got(kai.page, "GET", `/api/campaigns/${camp.id}/world`)).body;
  for (const x of ["Night Watch", "Drowning", "Flooded cellar", "raps her cane", "Broke"]) yes(!theirs.includes(x), `"${x}" never leaves for Kai's phone`);

  console.log("6. Who can do what");
  const zed = await phone();
  await signIn(zed.page, "zed", "discord");
  for (const path of ["", "/world", "/party", "/table"]) same((await got(zed.page, "GET", `/api/campaigns/${camp.id}${path}`)).status, 404, `Zed gets nothing of Tuesday Lair${path}`);
  same((await got(kai.page, "POST", `/api/campaigns/${camp.id}/world`, { dev: "phone-of-kai-001", ops: [{ n: 1, o: "gone", id: "fac-guild" }] })).status, 403, "Kai can't change the world");
  same((await got(kai.page, "POST", `/api/campaigns/${camp.id}/screen`, {})).status, 403, "or open the table screen");
  await got(kai.page, "POST", `/api/campaigns/${camp.id}/table`, { dev: "phone-of-kai-001", ops: [{ n: 9000001, o: "over" }] });
  yes((await got(tv.page, "GET", `/api/screen/${screen}`)).json.tele.length === 1, "or clear the round");
  same((await got(kai.page, "POST", `/api/campaigns/${camp.id}/party`, { ops: [] })).status, 410, "the old party sheet takes no changes");
  await at(kai.page, `/characters/?camp=${camp.id}`);
  await kai.page.waitForSelector('[data-open="party-old"]');
  await both(kai.page, "Kai's campaign");

  console.log("7. Someone new, from a link");
  const lee = await phone();
  await at(lee.page, `/join/#${camp.code}`);
  await lee.page.waitForSelector('[data-do="in"]');
  lee.context.who = "lee";
  await lee.page.click('[data-do="in"][data-p="discord"]');
  await lee.page.waitForSelector('[data-do="crew"]');
  await both(lee.page, "picking who to bring");
  await lee.page.click('[data-do="crew"][data-c="isolde"]');
  await lee.page.waitForSelector('form[data-form="k-join"] .primary:not([disabled])');
  await lee.page.click('form[data-form="k-join"] .primary');
  await lee.page.waitForSelector("#k-you");
  has(await app(lee.page), "Isolde", "Lee's in with Isolde");
  same((await rows("SELECT COUNT(*) AS n FROM member"))[0].n, 3, "three players");

  console.log("8. Code in the words");
  const bad = '"><img src=x onerror="window.pwned=1"><script>window.pwned=1</script>\'';
  const nasty = {
    v: bad, concept: bad, about: bad, power: bad, aspiration: bad, vice: { toString: bad }, notes: bad, names: { harder: bad, [bad]: bad, __proto__: bad },
    perms: { might: [bad, { a: 1 }, null], [bad]: [bad] }, items: [{ t: bad, note: bad }, 7, null], old: [{ head: bad, lines: [bad] }], moved: { sig: bad, from: bad, todo: [{ k: bad, say: bad }, { k: "power", say: bad }] },
    bonds: [{ id: bad, who: bad, yours: [bad], theirs: [bad], used: bad }],
    powers: [{ key: "summoner", picks: [bad, "true-name"], trueName: bad, signature: bad }, { key: "oracle", picks: ["linked-fates"], number: bad }, { key: "shifter", picks: ["mimic", "graft"] }, { key: bad, picks: "x" }],
    play: { pools: { stamina: bad, focus: 1e9 }, aura: bad, summons: bad, bound: [{ id: bad, name: bad, ch: bad, max: 9, hits: 9, out: true, note: bad }], traits: [{ id: bad, t: bad, skill: bad, kind: bad, pts: 1 }], linked: [bad, bad], log: [{ t: bad, n: bad }], once: bad, copy: { stamina: bad } },
  };
  const samRow = (await rows("SELECT data, version FROM character WHERE id = ?1", bram.id))[0];
  same((await got(sam.page, "PUT", `/api/characters/${bram.id}`, { v: samRow.version, data: { ...JSON.parse(samRow.data), name: `Bram${bad}`.slice(0, 80), z: nasty, saved: new Date().toISOString() } })).status, 200, "it's saved as it came");
  await got(mo.page, "POST", `/api/campaigns/${camp.id}/world`, { dev: "phone-of-mo-0002", ops: [{ n: 1, o: "new", f: { id: "fac-bad", name: bad.slice(0, 60), about: bad, want: bad, face: bad, shown: { card: true } } }, { n: 2, o: "p-new", p: page("pg-bad", "person", bad.slice(0, 60), { line: bad, want: bad, teles: [{ id: "tel-9", text: bad, at: bad }], shown: { page: true } }) }] });
  const samId = (await user("sam@example.com")).id;
  await got(mo.page, "POST", `/api/campaigns/${camp.id}/table`, { dev: "phone-of-mo-0002", ops: [{ n: 1, o: "foe", id: "foe-bad1", name: bad.slice(0, 60), c: bad, max: 4, shown: true }, { n: 2, o: "tele", id: "tele-bad1", who: bad, what: bad, c: 2, pool: bad, to: [`${samId}|${bram.id}`] }, { n: 3, o: "__proto__" }, { n: 4, o: "constructor" }, { n: 5, o: "scene", name: bad }] });
  const clean = async (who, path, sel) => {
    await at(who.page, path);
    await who.page.waitForSelector(sel).catch(() => note(`code in the words: ${path} never opened`));
    await who.page.waitForTimeout(150);
    if (await who.page.evaluate(() => window.pwned || document.querySelector('img[src="x"]'))) note(`code in the words: it ran, or got onto the page, at ${path}`);
  };
  await at(sam.page, `/characters/?c=${bram.id}`);
  await sam.page.waitForFunction(() => document.querySelector("#app h1")?.textContent.includes("<img")).catch(() => note("code in the words: Sam's phone never got it"));
  for (const t of ["sheet", "roll", "story", "build"]) await clean(sam, `/characters/?c=${bram.id}&t=${t}`, ".sh-view");
  await clean(sam, "/characters/", ".cc-mine");
  await clean(sam, "/", "main h1");
  await clean(sam, `/characters/?camp=${camp.id}`, "#k-you");
  await clean(sam, `/characters/?camp=${camp.id}&world`, ".wb-tok-a");
  await clean(sam, `/characters/?camp=${camp.id}&world&f=fac-bad`, ".wb-head");
  await clean(mo, `/characters/?camp=${camp.id}`, ".sh-glance");
  await clean(mo, `/characters/?camp=${camp.id}&look=${samId}`, ".sh-dock");
  await clean(mo, `/characters/?camp=${camp.id}&world&p=pg-bad`, ".wb-head");
  await mo.page.click('[data-do="ptele"]').catch(() => {});
  await clean(tv, `/table/#${screen}`, ".ts-tg");
  await tv.page.reload();
  await tv.page.waitForSelector(".ts-tg");
  if (await tv.page.evaluate(() => window.pwned)) note("code in the words: it ran on the table screen");

  console.log("9. Deleting an account");
  await at(kai.page, "/account/?go");
  await settled(kai.page);
  await both(kai.page, "Kai's account");
  for (let i = 0; i < 4 && (await user("kai@example.com")); i++) {
    await kai.page.locator('#acct [data-act^="delete"], #acct [data-act^="del"]').first().click({ timeout: 2000 }).catch(() => {});
    await kai.page.waitForTimeout(600);
  }
  await until(async () => !(await user("kai@example.com")), "Kai's account to go");
  for (const day of ["24", "25", "25_gear", "25_powers", "25_pools"]) same((await rows(`SELECT COUNT(*) AS n FROM character_before_2026_12_${day} WHERE userId = ?1`, kaiId))[0].n, 0, "her characters' copies go with it");
  same((await rows("SELECT COUNT(*) AS n FROM character WHERE userId = ?1", kaiId))[0].n, 0, "and her characters");
} catch (err) {
  note(`stopped: ${err.stack}`);
}
await browser.close();
sockets.close();
server.close();
await mf.dispose();
console.log(problems.length ? `\n${problems.length} problems` : "\nAll checks passed");
process.exit(problems.length ? 1 : 0);
