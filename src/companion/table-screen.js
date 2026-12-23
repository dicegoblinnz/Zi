// The table screen (/table/#<code>): a campaign's live round up on a TV, a
// laptop or a screen shared on a call, read from across the room. Where the
// crew is, the foes the GM's shown them, and every telegraph as a big card
// with how it went for each of them.
//
// It never signs in. The code from the GM's phone (The table screen, on her
// campaign's page) rides after the # in the page's address, and the screen
// asks /api/screen/<code> for the table with it. The Worker answers with
// screenOf() from ../table/round.js, which is only ever what the crew sees,
// and nothing goes back up but ping and view.
//
// While it's showing, it keeps the screen awake, hides the pointer when it's
// still, shrinks everything to fit a landscape screen rather than scroll,
// and keeps trying when the signal drops, saying so in the bar.
import { gotSaid } from "../table/round.js";

// The phone's socket rules: ping this often, and a socket that hasn't
// answered in QUIET is dead. When sockets won't connect at all, the screen
// asks plainly every POLL.
const BEAT = 25000;
const QUIET = 10000;
const POLL = 15000;
const CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{12}$/;
const POOL = { stamina: "Stamina", focus: "Focus", resolve: "Resolve" };

const app = document.getElementById("ts");
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const MARK = '<svg class="mark" width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><path class="edge" d="M16 2.5 L29.5 16 L16 29.5 L2.5 16 Z"></path><path class="core" d="M16 10 L22 16 L16 22 L10 16 Z"></path></svg>';
const ICON = {
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  shrink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
};

const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const grouped = (code, sep = " ") => (code.match(/.{1,4}/g) ?? []).join(sep);

const st = { code: "", view: null, why: "", note: "", typed: "", seen: null };
const net = { ws: null, open: false, tries: 0, failed: 0, timer: 0, steady: 0, beat: 0, wait: 0, poll: 0, down: false, asking: false };

// ------------------------------------------------------------ drawing

const light = () => document.documentElement.getAttribute("data-theme") === "light";
const canFull = () => Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
function tools() {
  const full = canFull() ? `<button type="button" class="ts-tool" data-do="full" aria-label="${document.fullscreenElement ? "Leave full screen" : "Full screen"}">${document.fullscreenElement ? ICON.shrink : ICON.full}</button>` : "";
  return `<div class="ts-tools">${full}<button type="button" class="ts-tool" data-do="theme" aria-label="${light() ? "Switch to dark mode" : "Switch to light mode"}">${light() ? ICON.moon : ICON.sun}</button></div>`;
}

function bar(v) {
  const name = v ? `<div class="ts-title"><p class="ts-k">Table screen</p><h1>${esc(v.name || "The campaign")}</h1></div>` : "";
  const down = v && net.down ? '<p class="ts-net" role="status"><span class="ts-dot" aria-hidden="true"></span>No signal. This is how it was, and it’s trying again.</p>' : "";
  return `<header class="ts-bar"><a class="ts-brand" href="/">${MARK}<span>Zi’Dara</span></a>${name}${down}${tools()}</header>`;
}

// No code yet, or one that didn't work: where to type it in.
function entry() {
  const why = {
    shape: "That code doesn’t look right. It’s 12 letters and numbers.",
    bad: st.note || "That code didn’t work. Your GM might’ve reset it, so ask them for the new one.",
    reset: "Your GM reset the screen’s link, so this one’s stopped. Type the new code in to carry on.",
    ended: "That campaign’s ended, so there’s nothing more to show.",
    many: "Another screen opened, and the table only goes on eight at once, so this one stopped. Open it again to bring it back.",
    off: st.note || "Live play isn’t switched on here yet.",
  }[st.why] ?? st.note;
  const opening = st.code && !st.why;
  return `${bar(null)}<div class="ts-entry-wrap"><section class="ts-entry card" aria-labelledby="ts-eh">
      <p class="kicker">Live play</p><h1 id="ts-eh">The table screen</h1>
      <p class="lede">Put the round up where the whole table can see it, on a TV, a laptop or a screen you share on a call. It shows what’s coming at whom and how each one went, and only ever what the crew sees.</p>
      ${opening ? `<p class="ts-opening" role="status">${esc(st.note || (net.down ? "No signal. It’ll open as soon as it’s back." : "Opening the table…"))}</p>` : `${why ? `<p class="ts-warn" role="alert">${esc(why)}</p>` : ""}
      <form class="ts-form" data-form="code" novalidate>
        <label for="ts-code">The screen’s code</label>
        <div class="ts-row"><input id="ts-code" name="code" class="ts-input" value="${esc(st.typed)}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" aria-describedby="ts-hint"><button type="submit" class="button primary">Open it</button></div>
        <p id="ts-hint" class="ts-hint">The GM’s got it. It’s under The table screen on the campaign’s page, in Characters.</p>
      </form>`}
    </section></div>`;
}

// How each of them's done against it, and whether it's all settled.
const stateOf = (t) => (t.to.some((m) => !m.got) ? "coming" : t.to.every((m) => m.got.ok) ? "stopped" : "landed");
function card(t, i) {
  const s = stateOf(t);
  const was = st.seen?.get(t.id);
  const motion = st.seen && was === undefined ? " is-new" : "";
  const at = (m) => `<li class="${m.got ? (m.got.ok ? "is-good" : "is-bad") : "is-coming"}"><b>${esc(m.name)}</b><span>${m.got ? `${esc(gotSaid(m.got))}. <small>${m.got.total} against ${m.got.target}</small>` : "Answer it on your phone"}</span></li>`;
  return `<li class="ts-tg card is-${s}${motion}" style="--i:${i}"><p class="ts-k">${t.who ? esc(t.who) : "Coming at you"}</p><h2>${esc(t.what)}</h2><p class="ts-tc">Challenge ${t.c}, at your ${POOL[t.pool] ?? "Stamina"}</p><ul class="ts-to">${t.to.map(at).join("")}</ul></li>`;
}

function screen(v) {
  const foes = v.foes.length ? `<section class="ts-foes" aria-labelledby="ts-fh"><h2 id="ts-fh" class="ts-k">Foes</h2><ul>${v.foes.map((f) => `<li class="card${f.out ? " is-out" : ""}"><b>${esc(f.name)}</b><span>${f.out ? "Out" : `Challenge ${f.c}`}</span></li>`).join("")}</ul></section>` : "";
  const tele = v.tele.length
    ? `<ul class="ts-teles" data-n="${Math.min(v.tele.length, 5)}">${v.tele.map(card).join("")}</ul>`
    : `<div class="ts-wait"><p class="ts-wait-k">${v.foes.length ? "Nothing coming yet" : "No fight on"}</p><p class="ts-wait-l">When the GM telegraphs something, it comes up here.</p>${v.crew.length ? `<p class="ts-wait-l">${v.crew.map((c) => esc(c.name)).join(" · ")}</p>` : ""}</div>`;
  return `${bar(v)}<div class="ts-main">${v.scene ? `<p class="ts-scene">${esc(v.scene)}</p>` : ""}<section class="ts-round" aria-label="Telegraphs">${tele}</section>${foes}</div>`;
}

function render() {
  const v = st.view;
  let html;
  try {
    html = v ? screen(v) : entry();
  } catch (err) {
    // A view this page can't draw leaves the last one up, rather than a blank screen.
    console.warn(`table screen: ${err?.message ?? err}`);
    return;
  }
  document.title = v?.name ? `${v.name} · The table screen · Zi’Dara` : "The table screen · Zi’Dara";
  const focused = document.activeElement?.id === "ts-code";
  app.innerHTML = html;
  document.documentElement.classList.toggle("ts-live", Boolean(v));
  if (focused) document.getElementById("ts-code")?.focus();
  st.seen = v ? new Map(v.tele.map((t) => [t.id, 1])) : null;
  requestAnimationFrame(fit);
}

// A landscape screen shows it all at once (the same question's in
// table-screen.css). It's all in rem, so shrinking the root a step at a time
// shrinks it till it fits, and a round too big for that scrolls.
const WIDE = matchMedia("(min-width: 900px) and (min-height: 480px) and (min-aspect-ratio: 6/5)");
let fitting = 0;
// The biggest size between lo and 1 that fits, found by halving.
function biggest(set, fits, lo) {
  set(1);
  if (fits()) return true;
  set(lo);
  if (!fits()) return false;
  let hi = 1;
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    set(mid);
    if (fits()) lo = mid;
    else hi = mid;
  }
  set(lo);
  return true;
}
function fit() {
  const root = document.documentElement;
  root.classList.remove("ts-tall");
  root.style.setProperty("--ts-fit", "1");
  if (!st.view || !WIDE.matches) return;
  const main = app.querySelector(".ts-main");
  const fits = () => main.scrollHeight <= main.clientHeight + 1 && root.scrollHeight <= innerHeight + 1;
  if (biggest((k) => root.style.setProperty("--ts-fit", k.toFixed(4)), fits, 0.5)) return;
  root.classList.add("ts-tall");
  root.style.setProperty("--ts-fit", "0.75");
}
addEventListener("resize", () => {
  cancelAnimationFrame(fitting);
  fitting = requestAnimationFrame(fit);
});

// ------------------------------------------------------------ the table

function take(m, { plain = false } = {}) {
  // An answer to a plain ask can arrive after a newer one off the socket.
  if (plain && st.view && m.v < st.view.v) return;
  st.view = m;
  st.why = "";
  st.note = "";
  net.down = false;
  render();
  wake();
}

// The screen's done with this code: reset, ended, or it never worked.
function gone(why, note = "") {
  shut();
  st.view = null;
  st.why = why;
  st.note = note;
  render();
  sleep();
}

function shut() {
  const ws = net.ws;
  net.ws = null;
  net.open = false;
  for (const k of ["timer", "steady", "wait"]) clearTimeout(net[k]);
  clearInterval(net.beat);
  clearInterval(net.poll);
  net.poll = 0;
  try {
    ws?.close();
  } catch {}
}

// The view once, plainly: to open the table, and whenever the socket won't.
async function ask() {
  if (!st.code || net.asking) return false;
  net.asking = true;
  const code = st.code;
  let res = null;
  let body = null;
  try {
    res = await fetch(`/api/screen/${encodeURIComponent(code)}`, { headers: { accept: "application/json" }, cache: "no-store" });
    body = await res.json().catch(() => null);
  } catch {}
  net.asking = false;
  if (code !== st.code) return false;
  if (res?.ok && body?.crew) {
    take(body, { plain: true });
    return true;
  }
  if (res?.status === 404) gone("bad", body?.error ?? "");
  else if (res?.status === 503) gone("off", body?.error ?? "");
  else {
    // No signal, or too many tries: say so, and keep what's on screen.
    net.down = !res;
    st.note = res?.status === 429 ? body?.error ?? "" : st.note;
    render();
  }
  return false;
}

async function begin() {
  if (await ask()) connect();
  else if (st.code && !st.why) later();
}

function socketUrl() {
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/screen/${encodeURIComponent(st.code)}`;
}
function connect() {
  if (net.ws || !st.code || st.why || document.visibilityState === "hidden") return;
  let ws;
  try {
    ws = new WebSocket(socketUrl());
  } catch {
    return later();
  }
  net.ws = ws;
  let opened = false;
  ws.addEventListener("open", () => {
    if (net.ws !== ws) return;
    opened = true;
    net.open = true;
    net.failed = 0;
    clearInterval(net.poll);
    net.poll = 0;
    // The backoff starts again only once a socket's stayed up a while.
    clearTimeout(net.steady);
    net.steady = setTimeout(() => {
      if (net.ws === ws) net.tries = 0;
    }, 10000);
    clearInterval(net.beat);
    net.beat = setInterval(() => {
      if (net.ws === ws && net.open) ping(ws);
    }, BEAT);
  });
  ws.addEventListener("message", (e) => {
    if (net.ws !== ws) return;
    if (e.data === "pong") return clearTimeout(net.wait);
    let m = null;
    try {
      m = JSON.parse(e.data);
    } catch {}
    if (m?.t === "view") take(m);
    else if (m?.t === "out") gone(m.why === "ended" ? "ended" : "reset");
  });
  ws.addEventListener("close", (e) => {
    if (net.ws !== ws) return;
    net.ws = null;
    net.open = false;
    clearTimeout(net.steady);
    clearTimeout(net.wait);
    clearInterval(net.beat);
    if (st.why) return;
    if (e.code === 4000) return gone("many");
    net.down = true;
    // A socket that never opened might've been turned away: asking plainly
    // says why, and gets the table meanwhile. Twice and it keeps asking.
    if (!opened) {
      net.failed += 1;
      ask();
      if (net.failed >= 2 && !net.poll) net.poll = setInterval(() => !net.open && ask(), POLL);
    }
    later();
    render();
  });
}
function later() {
  clearTimeout(net.timer);
  const ms = Math.min(30000, 1000 * 2 ** Math.min(5, net.tries));
  net.tries += 1;
  net.timer = setTimeout(() => (st.view ? connect() : begin()), ms);
}
function ping(ws) {
  try {
    ws.send("ping");
  } catch {}
  clearTimeout(net.wait);
  net.wait = setTimeout(() => {
    if (net.ws === ws) ws.close();
  }, QUIET);
}

// A new code from the address, or none.
function start() {
  shut();
  net.tries = 0;
  net.failed = 0;
  net.down = false;
  st.view = null;
  st.seen = null;
  st.note = "";
  st.why = "";
  let raw = "";
  try {
    raw = decodeURIComponent(location.hash.slice(1));
  } catch {}
  const code = norm(raw);
  st.code = CODE.test(code) ? code : "";
  if (raw && !st.code) {
    st.why = "shape";
    st.typed = raw;
  }
  render();
  if (st.code) begin();
}

// ------------------------------------------------------------ the room

// The screen stays awake while it's showing the table.
let lock = null;
let locking = false;
async function wake() {
  if (lock || locking || !st.view || document.visibilityState !== "visible" || !navigator.wakeLock) return;
  locking = true;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => {
      lock = null;
    });
  } catch {
    lock = null;
  }
  locking = false;
}
function sleep() {
  try {
    lock?.release();
  } catch {}
  lock = null;
}

// The pointer hides once it's been still a few seconds.
let still = 0;
addEventListener("pointermove", () => {
  document.documentElement.classList.remove("ts-still");
  clearTimeout(still);
  still = setTimeout(() => document.documentElement.classList.add("ts-still"), 3000);
}, { passive: true });

function toggleTheme() {
  const root = document.documentElement;
  const toLight = !light();
  if (toLight) root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  try {
    localStorage.setItem("zi-theme", toLight ? "light" : "dark");
  } catch {}
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", toLight ? "#f5f2f7" : "#120d18");
  render();
  app.querySelector('[data-do="theme"]')?.focus();
}
async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {}
}
document.addEventListener("fullscreenchange", () => {
  const b = app.querySelector('[data-do="full"]');
  if (!b) return;
  b.setAttribute("aria-label", document.fullscreenElement ? "Leave full screen" : "Full screen");
  b.innerHTML = document.fullscreenElement ? ICON.shrink : ICON.full;
});

app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (b?.dataset.do === "theme") toggleTheme();
  if (b?.dataset.do === "full") toggleFull();
});
app.addEventListener("input", (e) => {
  if (e.target.id === "ts-code") st.typed = e.target.value;
});
app.addEventListener("submit", (e) => {
  const form = e.target.closest('[data-form="code"]');
  if (!form) return;
  e.preventDefault();
  const code = norm(form.elements.code.value);
  st.typed = form.elements.code.value;
  if (!CODE.test(code)) {
    st.why = "shape";
    render();
    document.getElementById("ts-code")?.focus();
    return;
  }
  const hash = `#${grouped(code, "-")}`;
  if (location.hash === hash) start();
  else location.hash = hash;
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  wake();
  if (!st.code || st.why) return;
  if (!net.ws) {
    clearTimeout(net.timer);
    st.view ? connect() : begin();
  } else if (net.open) {
    // A screen that's been asleep might have a dead socket, or have missed a change.
    ping(net.ws);
    try {
      net.ws.send("view");
    } catch {}
  }
});
addEventListener("online", () => {
  if (!st.code || st.why || net.ws) return;
  clearTimeout(net.timer);
  net.tries = 0;
  st.view ? connect() : begin();
});
addEventListener("offline", () => {
  net.down = true;
  render();
});
addEventListener("hashchange", start);

start();
