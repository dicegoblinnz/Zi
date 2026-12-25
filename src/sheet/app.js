// Characters and campaigns, at /characters/: the list, one character's sheet
// (sheet.js), making a character, and everything a campaign has (campaigns.js,
// its live round in ../table/live.js and its world in world.js). This file's
// the plumbing: which screen's showing, the one card that opens over it,
// saving, Undo and what every tap and form goes to.
//
//   /characters/                 the list
//   /characters/?c=<id>&t=<tab>  a character, on one of the sheet's tabs. A
//                                computer has them all up at once (panels.js)
//   /characters/?camps, ?camp=, ?join   campaigns (campaigns.js)
//
// A character's sheet is ch.z. One saved before the new rules has none, and
// is moved across in memory (move.js) each time it's opened, till its player
// changes something. Then ch.z is saved, beside the old sheet, which stays
// where it was.
import { openStore } from "../companion/store.js";
import { makeSync } from "../companion/sync.js";
import { makeCampaigns } from "../companion/campaigns.js";
import { makeWorld } from "../companion/world.js";
import { makeLive } from "../table/live.js";
import { CREW } from "./crew.js";
import { powerLine, sheetFor, takeFresh } from "./move.js";
import { makeLook } from "./gm.js";
import { printSheet } from "./print.js";
import * as R from "./rules.js";
import { makeSwipe } from "./swipe.js";
import { makePanels } from "./panels.js";
import { picFits, picOf, tidyPics } from "./pics.js";
import { PANELS, TABS, WAS, makeSheet } from "./sheet.js";

const DATA = JSON.parse(document.getElementById("zi-companion").textContent);
const store = openStore();
const app = document.getElementById("app");
const dialog = document.getElementById("cc-dialog");
const toastBox = document.getElementById("cc-toast");
const toastHome = toastBox.parentElement;
const sync = makeSync(store, { onChange: () => quietRender(), onSwap: (id) => forgetUndo(id) });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const svg = (d, n = 20) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>', 18),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  world: svg('<path d="M9 4 3.5 6.2v13.6L9 17.6l6 2.4 5.5-2.2V4.2L15 6.4z"/><path d="M9 4v13.6M15 6.4V20"/>', 22),
  screen: svg('<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M8.5 20.5h7M12 16.5v4"/>', 22),
};

let view = { name: "list" };
let dlg = null;
const ui = { open: new Set(), toastTimer: 0, saveTimer: 0, returnFocus: null };
const undo = [];

const chars = () => store.data.characters;
const current = () => (view.name === "sheet" ? chars().find((c) => c.id === view.id) ?? null : null);
// The sheet to draw or roll from, always whole however it was saved.
const sheetOf = (ch) => (ch ? sheetFor(ch) : null);
const href = (id, t = "") => (id ? `/characters/?c=${encodeURIComponent(id)}${t && t !== "sheet" ? `&t=${t}` : ""}` : "/characters/");
// One of the sheet's tabs, or somewhere on one. Going from tab to tab takes
// the place of the one they were on, so Back's always their sheet and then the
// list, and never every tab they've had a look at. On a computer the panel's
// already there, so it's brought into view.
function toPlace(tab, at = "", kept = false) {
  const t = WAS[tab] ?? tab;
  // What the last screen said stays on it.
  if (Date.now() - ui.toastAt > 300) toastBox.classList.remove("show");
  if (wide() && PANELS.includes(t)) {
    if (dialog.open) closeDialog();
    if (view.tab === "roll") { ui.place = at || `panel-${t}`; panels.show(t); return void history.back(); }
    panels.show(t);
    render();
    const box = app.querySelector(`#sh-${at || `panel-${t}`}`);
    box?.scrollIntoView({ block: at ? "center" : "nearest", behavior: calm() ? "auto" : "smooth" });
    return;
  }
  const url = href(view.id, t);
  const sub = Boolean(history.state?.sub);
  if (dialog.open) leaveDialog(url);
  else if (sub && t === "sheet") {
    ui.place = at;
    return history.back();
  } else goTo(url, { replace: view.tab !== "sheet", state: t === "sheet" ? null : { sub: sub || view.tab === "sheet" }, kept: kept && t !== view.tab });
  if (at) showPlace(at);
}
const showPlace = (at) => app.querySelector(`#sh-${at}`)?.scrollIntoView({ block: "center" });
const big = matchMedia("(min-width: 1000px)");
const wide = () => big.matches;
// How far down each tab was, so it's still there when they come back to it. On
// a phone the sheet looks after this itself, and everywhere else the browser
// does. It lasts as long as the page's own tab does.
let spots = { id: "", at: {} };
try {
  if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") spots = JSON.parse(sessionStorage.getItem("zi-spots")) ?? spots;
} catch {}
const tabbed = () => view.name === "sheet" && !wide() && view.tab !== "roll" && Boolean(current()) && !current().making;
function markSpot() {
  if (!tabbed()) return;
  if (spots.id !== view.id) spots = { id: view.id, at: {} };
  spots.at[view.tab] = Math.round(scrollY);
}
const spot = (tab = view.tab) => (spots.id === view.id && Number(spots.at?.[tab])) || 0;
// Someone swiping along with the tabs at the top edge keeps them there.
function toSpot() {
  const bar = ui.stuck && app.querySelector(".sh-tabs");
  ui.stuck = false;
  scrollTo(0, Math.max(spot(), bar ? bar.nextElementSibling.getBoundingClientRect().top + scrollY - bar.offsetHeight : 0));
}

// ---------------------------------------------------------------- saving

function keep(ch) {
  ch.saved = new Date().toISOString();
  store.save();
}
// Every change on a sheet comes through here: it's saved, drawn again, and
// can be undone. fn changes the sheet it's given and says what happened. say:
// true says it (or that it's done), "own" only when fn has something to say.
function change(label, fn, { say = true } = {}) {
  const ch = current();
  if (!ch) return;
  const z = sheetOf(ch);
  const before = JSON.stringify(z);
  const rollWas = sheet.roll.keep();
  const said = fn(z, ch);
  const next = R.normal(z);
  if (JSON.stringify(next) === before && JSON.stringify(sheet.roll.keep()) === JSON.stringify(rollWas)) return void draw();
  undo.push({ id: ch.id, label, z: before, roll: rollWas, typed: {} });
  if (undo.length > 60) undo.shift();
  ch.z = next;
  keep(ch);
  draw();
  if (say === true) toast(said || `Done: ${label}.`, "undo");
  else if (say === "own" && said) toast(said, "undo");
  // An Undo left up from before would take back this instead of what it says.
  else toastBox.classList.remove("show");
}
// Another phone's copy has come in over this one, so there's nothing here to
// undo any more.
const forgetUndo = (id) => {
  for (let i = undo.length - 1; i >= 0; i--) if (undo[i].id === id) undo.splice(i, 1);
};
const lastUndo = (ch) => undo.findLast((u) => u.id === ch?.id) ?? null;
function undoLast() {
  const ch = current();
  const u = lastUndo(ch);
  if (!u) return;
  undo.splice(undo.lastIndexOf(u), 1);
  const roll = sheet.roll.keep();
  // Words typed since aren't something Undo takes back, so they go on again.
  const z = R.normal(JSON.parse(u.z));
  for (const { key, value, data } of Object.values(u.typed)) sheet.FIELD[key](z, value, { dataset: data });
  ch.z = R.normal(z);
  sheet.roll.put(u.roll);
  if (roll?.tele && roll.res) live.report(roll, u.roll?.res ? sheet.roll.now() : null);
  keep(ch);
  draw();
  toast(`Undone: ${u.label}.`);
}
// A picture goes on the character beside their sheet, so Undo leaves it be.
function setPic(key, pic) {
  const ch = current();
  if (!ch) return false;
  const no = pic && picFits(ch, key, pic);
  if (no) return toast(no), false;
  const was = ch.pics ? { ...ch.pics } : null;
  ch.pics = { ...was };
  if (pic) ch.pics[key] = pic;
  else delete ch.pics[key];
  if (!Object.keys(ch.pics).length) delete ch.pics;
  // Nothing new's been drawn on this sheet, so a moved one is saved as it is.
  ch.z = R.normal(sheetOf(ch));
  const could = store.ok;
  keep(ch);
  if (could && !store.ok) {
    // The phone's out of room, so it goes back to how it was, which fits.
    store.ok = true;
    if (was) ch.pics = was;
    else delete ch.pics;
    keep(ch);
    toast("This phone hasn’t got room for another picture.");
    return false;
  }
  draw();
  toast(pic ? "Picture saved." : "The picture’s off.");
  return true;
}
function toast(message, act = "") {
  // In the card if one's open, since nothing outside it can be tapped.
  const home = dialog.open ? dialog : toastHome;
  if (toastBox.parentElement !== home) home.append(toastBox);
  toastBox.innerHTML = `<p>${esc(message)}</p>${act ? `<button type="button" class="button" data-act="${act}">Undo</button>` : ""}`;
  toastBox.classList.add("show");
  ui.toastAt = Date.now();
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => toastBox.classList.remove("show"), 6000);
}

// ---------------------------------------------------------------- theme

const lightOn = () => document.documentElement.getAttribute("data-theme") === "light";
const themeButton = () => `<button type="button" class="cc-theme" data-act="theme" aria-label="${lightOn() ? "Switch to dark mode" : "Switch to light mode"}">${lightOn() ? ICON.moon : ICON.sun}</button>`;
function flipTheme() {
  const light = !lightOn();
  if (light) document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  try {
    localStorage.setItem("zi-theme", light ? "light" : "dark");
  } catch {}
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f5f2f7" : "#120d18");
  document.querySelector(".theme-toggle")?.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
}
function tools(ch) {
  const u = lastUndo(ch);
  return `${u ? `<button type="button" class="cc-theme" data-act="undo" aria-label="Undo ${esc(u.label)}">${ICON.undo}</button>` : ""}${themeButton()}`;
}

// ---------------------------------------------------------------- the parts

const live = makeLive({
  esc, sync,
  list: () => camps.list(),
  campaign: (id) => camps.campaign(id),
  render: () => render(), quietRender: () => quietRender(), renderDialog: () => drawDialog(),
  open: (g) => openDialog(g), close: () => closeDialog(), dlg: () => dlg,
  toast: (m) => toast(m),
  answer: (t) => sheet.roll.answer(t),
  signedOut: () => signedOut(), gone: (id) => camps.gone(id),
});

const panels = makePanels(app, { keys: PANELS, draw: () => render(), say: (t) => toast(t) });
const sheet = makeSheet({
  esc, links: DATA.links, icon: ICON, cards: DATA.cards, live, tools,
  random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296,
  id: () => view.id ?? null,
  sheet: () => sheetOf(current()),
  change, draw: () => draw(),
  open: (g) => openDialog(g), close: () => closeDialog(), dlg: () => dlg,
  wide, panels, setPic, redraw: () => drawDialog(),
  toast: (m) => toast(m),
  focus: (sel) => app.querySelector(sel)?.focus({ preventScroll: true }),
  tab: (t, at) => toPlace(t, at),
  onRoll: () => view.name === "sheet" && view.tab === "roll",
  isOpen: (key) => ui.open.has(key), fold: (key) => { if (!ui.open.delete(key)) ui.open.add(key); }, open_: (key) => ui.open.add(key),
  // The campaign they're playing in, at the foot of the sheet.
  camp(ch) {
    const k = live.campOf(ch);
    return k ? `<section class="sh-card"><h2>${esc(k.name)}</h2><div class="sh-row"><a class="button" href="/characters/?camp=${encodeURIComponent(k.id)}" data-act="nav">The campaign</a><a class="button" href="/characters/?camp=${encodeURIComponent(k.id)}&amp;world" data-act="nav">The world</a></div></section>` : "";
  },
});

const SWIPES = TABS.map(([k]) => k).filter((k) => !["me", "roll"].includes(k));
const swipe = makeSwipe(app, {
  order: SWIPES,
  tab: () => (tabbed() && !dialog.open && SWIPES.includes(view.tab) ? view.tab : ""),
  peek: (t) => ({ html: sheet.body(current(), sheetOf(current()), t), y: spot(t) }),
  go: (t, stuck) => { ui.stuck = stuck; toPlace(t, "", true); },
  calm: () => calm(),
});

const world = makeWorld({
  esc, sync, icon: ICON, wholes: DATA.wholes,
  list: () => camps.list(), campaign: (id) => camps.campaign(id),
  tools: () => themeButton(),
  isOpen: (key) => ui.open.has(key),
  render: () => render(), quietRender: () => quietRender(),
  toast: (m, u) => toast(m, u),
  go: (url, o) => goTo(url, o),
  tele: (id, t) => live.composer(id, t),
  scene: (id, name) => live.setScene(id, name), sceneOf: (id) => live.sceneOf(id),
  signedOut: () => signedOut(), gone: (id) => camps.gone(id),
});

const look = makeLook({ esc, sheet, icon: ICON });
const camps = makeCampaigns({
  esc, sync, store, ICON, live, world, look,
  render: () => render(), go: (url, o) => goTo(url, o), toast: (m) => toast(m),
  open: (g) => openDialog(g), renderDialog: () => drawDialog(), leaveDialog: (url) => leaveDialog(url), dlg: () => dlg,
  tools: () => themeButton(), isOpen: (key) => ui.open.has(key),
  crew: () => CREW, sheetOf, powerLine,
  makeNew: () => startNew(), playCrew: (id) => playCrew(id),
  print: (ch, z) => printSheet(ch, z),
});
function signedOut() {
  sync.signedOutHere();
  render();
}

// ---------------------------------------------------------------- the list

const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
function saveNote() {
  if (!store.ok) return '<div class="cc-note is-warn" role="alert"><p>This phone isn’t letting the site save anything, so whatever you change here is gone when you close the page. Private browsing usually does that.</p></div>';
  if (store.broken) return '<div class="cc-note is-warn" role="alert"><p>Something saved on this phone couldn’t be read, so it’s been put to one side and you’re starting a fresh list.</p></div>';
  return "";
}
function accountNote() {
  if (!sync.me) return '<p class="cc-acct"><a href="/account/">Sign in</a> to keep your characters on every phone you use, and to start a campaign or join one.</p>';
  if (sync.out) return '<div class="cc-note is-warn" role="status"><p>You’ve been signed out on this phone. Your characters are still here, and they’ll catch up with your account when you <a href="/account/">sign in</a> again.</p></div>';
  const loose = sync.loose();
  const n = loose.length;
  if (!n) return `<p class="cc-acct">Signed in as ${esc(sync.me.name)}, so your characters are on every phone you sign in on. <a href="/account/">Account</a></p>`;
  return `<div class="cc-note" role="status"><p>${n === 1 ? `${esc(loose[0].name || "One character")} is` : `${n} characters are`} only on this phone. Move them into your account to have them on every phone you sign in on.</p>
    <div class="cc-row"><button type="button" class="button primary" data-act="movein">Move ${n === 1 ? esc(loose[0].name || "them") : `all ${n}`} into your account</button></div></div>`;
}
const initial = (name) => esc(Array.from(String(name || "?").trim())[0]?.toUpperCase() ?? "?");
function savedCard(ch) {
  let line = "";
  try {
    const z = sheetOf(ch);
    line = `<small>${[z.concept ? esc(z.concept) : "", powerLine(z)].filter(Boolean).join(" · ") || "Skills only"}</small><small>${ch.making ? "Still being made" : `${R.POOL_KEYS.map((k) => `${R.POOLS[k].name} ${z.play.pools[k]}/${R.poolMax(z, k)}`).join(" · ")}${z.moved?.todo.length ? ` · ${plural(z.moved.todo.length, "thing")} to check` : ""}`}</small>`;
  } catch {
    line = "<small>This sheet couldn’t be read here</small>";
  }
  return `<li><a class="card cc-saved" href="${esc(href(ch.id))}" data-act="nav">${picOf(ch) ? `<img class="cc-face" src="${picOf(ch)}" alt="">` : `<span class="die" aria-hidden="true">${initial(ch.name)}</span>`}<span class="cc-saved-text"><b>${esc(ch.name || "No name yet")}</b>${line}</span></a></li>`;
}
const crewCard = (c) => `<li><h3>${esc(c.name)} <small>${powerLine(c.z()) || "Skills only"}</small></h3><p>${esc(c.line)}</p><button type="button" class="button" data-act="play" data-c="${esc(c.id)}">Play ${esc(c.name)}</button></li>`;
function listView() {
  const mine = chars();
  return `<header class="cc-intro"><p class="kicker">Your phone at the table</p><h1>Characters</h1>
    <p class="lede">Make a character or pick a ready-made one, and play them from your phone. It does the adding up, and it works with no signal.</p></header>
    ${saveNote()}${accountNote()}
    ${mine.length ? `<section class="cc-sec" aria-labelledby="cc-mine"><h2 id="cc-mine">Your characters</h2><ul class="cc-mine">${mine.map(savedCard).join("")}</ul></section>` : ""}
    <section class="cc-sec" aria-labelledby="cc-own"><h2 id="cc-own">Make someone new</h2>
      <p class="cc-lead">Start with a line about who they are and build out from there. It saves as you go.</p>
      <div class="cc-row"><button type="button" class="button primary" data-act="new">Make a character</button><a class="button" href="/sheets/">Print a blank sheet</a></div></section>
    ${camps.section()}
    <section class="cc-sec" aria-labelledby="cc-crew"><h2 id="cc-crew">Ready-made</h2>
      <p class="cc-lead">Pick one and they’re yours to play and change. Bram and Isolde have a power. The other four get by on their skills, and you can give any of them one.</p><ul class="sh-made">${CREW.map(crewCard).join("")}</ul></section>
    <section class="cc-sec" aria-labelledby="cc-learn"><h2 id="cc-learn">New to Zi’Dara?</h2>
      <div class="cc-row"><a class="button" href="/learn/">Learn the rules in ${DATA.cards} cards</a></div></section>`;
}
const missing = () => `<a class="cc-back" href="/characters/" data-act="nav">${ICON.back}Characters</a><header class="cc-camp-head"><h1>Nobody here</h1></header><div class="cc-note is-warn"><p>That character isn’t saved on this phone. If you made them on another one, <a href="/account/">sign in</a> there and here and they’ll turn up.</p></div>`;
// A sheet that won't draw still leaves a way back, and nothing's lost.
function broken(ch, err) {
  console.error(err);
  return `<a class="cc-back" href="/characters/" data-act="nav">${ICON.back}Characters</a><div class="cc-note is-warn" role="alert"><p>${esc(ch.name || "This character")}’s sheet couldn’t be opened here. Nothing’s been changed, and it’s still saved. Refresh the page and try again.</p></div>`;
}

// ---------------------------------------------------------------- drawing

function html() {
  if (view.name === "sheet") {
    const ch = current();
    if (!ch) return missing();
    try {
      const z = sheetOf(ch);
      return `<div class="sheet">${ch.making ? sheet.makeView(ch, z) : sheet.view(ch, z, view.tab)}</div>`;
    } catch (err) {
      return broken(ch, err);
    }
  }
  if (view.name === "list") return listView();
  if (view.name === "camps") return camps.page();
  if (view.name === "world") return world.view(view);
  return camps.view(view);
}
// What had the focus before the screen was drawn again gets it back: the same
// control, or the same field with the cursor where it was.
function focusKey(el) {
  if (!el || el === document.body) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const at = [...el.attributes].filter((a) => a.name === "name" || a.name.startsWith("data-") || a.name === "href").map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
  const form = el.closest("form[data-form]");
  const within = form && el.name ? [...form.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("") : "";
  return at ? `${within ? `form${within} ` : ""}${el.localName}${at}` : null;
}
function paint(box, content) {
  const had = box.contains(document.activeElement) ? document.activeElement : null;
  const key = focusKey(had);
  const range = had?.selectionStart != null && had.type !== "number" ? [had.selectionStart, had.selectionEnd] : null;
  const scroll = box.querySelector(".dlg-body")?.scrollTop ?? 0;
  const panes = [...box.querySelectorAll("[data-panel] > .sh-in")].map((x) => [x.parentElement.dataset.panel, x.scrollTop]).filter(([, n]) => n);
  // Words in a box that hasn't been sent yet stay in it.
  const typed = view.name === "sheet" && paint.id === view.id ? [...box.querySelectorAll("form[data-form] :is(input:not([type=radio]), textarea)[name]")].filter((x) => x.value !== x.defaultValue).map((x) => [focusKey(x), x.value]) : [];
  paint.id = view.id;
  box.innerHTML = content;
  for (const [k, v] of typed) { const x = k && box.querySelector(k); if (x && x.value === x.defaultValue) x.value = v; }
  const body = box.querySelector(".dlg-body");
  if (body) body.scrollTop = scroll;
  for (const [k, n] of panes) { const x = box.querySelector(`[data-panel="${k}"] > .sh-in`); if (x) x.scrollTop = n; }
  if (!key) return;
  let next = box.querySelector(key);
  // A stepper that's got to the end hands over to its other button.
  if (next?.disabled) next = next.closest(".sh-step")?.querySelector("button:not(:disabled)");
  if (!next) return;
  next.focus({ preventScroll: true });
  if (range) {
    try {
      next.setSelectionRange(...range);
    } catch {}
  }
}
// A pool that's gone up or down shows it: their name drains or fills to where
// it is now, and the pool in the bar gives one pulse.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const levels = () => ({ id: view.id, name: app.querySelector(".sh-name")?.getAttribute("style") ?? "", pools: [...app.querySelectorAll(".sh-dock .sh-pool")].map((el) => el.getAttribute("aria-label") ?? "") });
function settle(was) {
  const now = levels();
  if (!was || was.id !== now.id || calm()) return;
  const full = (s) => Object.fromEntries([...s.matchAll(/(--f-\w+):(\d+)/g)].map((m) => [m[1], m[2]]));
  // The name isn't on the roll's screen, so it drains when they're back.
  const from = was.name || settle.last;
  if (now.name && from && from !== now.name) app.querySelector(".sh-name").animate?.([full(from), full(now.name)], { duration: 700, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  settle.last = now.name || from;
  now.pools.forEach((p, i) => { if (was.pools[i] && was.pools[i] !== p) app.querySelectorAll(".sh-dock .sh-pool")[i].animate?.([{ scale: 1.14 }, { scale: 1 }], { duration: 350, easing: "ease-out" }); });
}
function render() {
  const was = view.name === "sheet" ? levels() : null;
  paint(app, html());
  if (view.name === "sheet") settle(was);
  // How tall the bar at the bottom is, so nothing hides behind it.
  document.documentElement.style.setProperty("--dock", `${app.querySelector(".sh-dock")?.offsetHeight ?? 0}px`);
  camps.after(app);
  if (view.name === "world") world.after(app);
  live.watch(view.name === "sheet" ? live.campOf(current())?.id ?? null : ["camp", "look", "world"].includes(view.name) ? view.id : null);
}
const typing = () => Boolean(document.activeElement?.matches?.("#app input:not([type=radio]):not([type=checkbox]), #app textarea, #app select"));
// A redraw nobody asked for, off another phone, waits for whoever's typing.
function quietRender() {
  if (!dialog.open && !typing()) render();
}
function drawDialog() {
  if (!dlg) return;
  const ch = current();
  dialog.classList.toggle("sh-dlg", dlg.kind !== "camp");
  paint(dialog, dlg.kind === "tg" ? live.dialog(dlg) : dlg.kind === "camp" ? camps.dialog(dlg) : ch ? sheet.dialog(dlg, ch, sheetOf(ch)) : "");
}
const draw = () => {
  render();
  drawDialog();
};

// ---------------------------------------------------------------- the card over the screen

function openDialog(g) {
  const was = dialog.open;
  if (!was) ui.returnFocus = focusKey(document.activeElement);
  dlg = g;
  sheet.reset();
  if (!was) {
    if (!history.state?.dlg) history.pushState({ ...history.state, dlg: true }, "");
    dialog.innerHTML = "";
    dialog.setAttribute("aria-labelledby", "dlg-title");
    dialog.showModal();
  }
  drawDialog();
  dialog.scrollTop = 0;
  (dialog.querySelector(".dlg-body input:not([type=checkbox], [type=radio], [value], details *)") ?? dialog.querySelector(".dlg-foot .primary") ?? dialog.querySelector("button"))?.focus({ preventScroll: true });
}
function closeDialog(fromHistory = false) {
  if (!dialog.open) return;
  if (!fromHistory && history.state?.dlg) return void history.back();
  dialog.close();
  toastHome.append(toastBox);
  dialog.innerHTML = "";
  dlg = null;
  sheet.reset();
  render();
  if (ui.returnFocus) app.querySelector(ui.returnFocus)?.focus({ preventScroll: true });
}
// Leaving a card for another page: its step in the history becomes that page.
function leaveDialog(url) {
  if (dialog.open) dialog.close();
  toastHome.append(toastBox);
  dialog.innerHTML = "";
  dlg = null;
  goTo(url, { replace: Boolean(history.state?.dlg) });
}

// ---------------------------------------------------------------- getting about

const tabOf = (t) => (TABS.some(([k]) => k === (WAS[t] ?? t)) ? WAS[t] ?? t : "sheet");
function route() {
  const q = new URLSearchParams(location.search);
  const id = q.get("c");
  const camp = id ? null : q.get("camp");
  if (view.name === "sheet" && current()) sheet.gather();
  markSpot();
  // What was said about the last screen doesn't sit over this one.
  if (Date.now() - (ui.toastAt ?? 0) > 700) toastBox.classList.remove("show");
  const was = view;
  view = id ? { name: "sheet", id, tab: tabOf(q.get("t")) }
    : camp ? (q.get("look") ? { name: "look", id: camp, who: q.get("look") } : q.has("world") ? { name: "world", id: camp, f: q.get("f") || "", p: q.get("p") || "", m: q.get("m") || "", pin: q.get("pin") || "" } : { name: "camp", id: camp })
    : q.has("join") ? { name: "join" } : q.has("camps") ? { name: "camps" } : { name: "list" };
  if (was.name === "sheet" && was.id !== view.id) {
    sheet.restart();
    tidy(was.id);
  }
  sheet.reset();
  const root = document.documentElement;
  root.classList.toggle("cc-open", !["list", "camps"].includes(view.name));
  root.classList.toggle("cc-full", !["list", "camps"].includes(view.name));
  for (const a of document.querySelectorAll(".topnav a[href^='/characters/']")) {
    if ((a.getAttribute("href") === "/characters/?camps") === (view.name === "camps")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  const ch = current();
  const title = ch ? ch.name || "A new character" : view.name === "world" ? world.title(view) : view.name === "camps" ? "Campaigns" : view.name === "list" ? "Characters" : id ? "Characters" : camps.title(view);
  document.title = `${title} · Zi’Dara`;
  history.scrollRestoration = tabbed() ? "manual" : "auto";
  camps.route(view);
  world.route(view);
  render();
}
// A character someone started making and wrote nothing on isn't kept.
function tidy(id) {
  const ch = chars().find((c) => c.id === id);
  if (ch?.pics && tidyPics(ch, sheetOf(ch))) keep(ch);
  if (!ch?.making || ch.name) return;
  const z = sheetOf(ch);
  if (z.concept || z.about || z.aspiration || z.vice || z.powers.length || z.bonds.length || z.items.length || R.permCount(z)) return;
  sync.gone(ch);
  chars().splice(chars().indexOf(ch), 1);
  store.save();
}
function goTo(url, { replace = false, from = null, state = null, kept = false } = {}) {
  const same = new URL(url, location.href);
  history[replace ? "replaceState" : "pushState"](from ? { from } : state, "", same.pathname + same.search);
  route();
  if (kept) toSpot();
  else scrollTo(0, 0);
  swipe.arrived();
}

// ---------------------------------------------------------------- characters

const tag = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join("");
function add(ch) {
  sync.claim(ch);
  chars().push(ch);
  keep(ch);
}
function startNew() {
  // Someone who tapped Make a character and backed out has one waiting that
  // nothing's been written on, so carry on with that one.
  const blank = JSON.stringify(sheetOf({ z: R.fresh() }));
  const waiting = chars().find((c) => c.making && !c.name && JSON.stringify(sheetOf(c)) === blank);
  if (waiting) {
    sheet.restart();
    return goTo(href(waiting.id));
  }
  const ch = { id: `own-${tag()}`, crew: "own", name: "", made: new Date().toISOString(), hash: "own", z: R.fresh(), making: true };
  add(ch);
  sheet.restart();
  goTo(href(ch.id));
}
function playCrew(id) {
  const c = CREW.find((x) => x.id === id);
  if (!c) return;
  const ch = { id: `${c.id}-${tag()}`, crew: "own", name: c.name, made: new Date().toISOString(), hash: "own", z: c.z() };
  add(ch);
  if (!camps.made(ch)) goTo(href(ch.id));
}

const ACT = {
  ...sheet.ACT,
  k: (el, e) => camps.act(el, e),
  w: (el, e) => world.act(el, e),
  tg: (el, e) => live.act(el, e),
  wundo: () => world.undo(),
  undo: () => undoLast(),
  theme() { flipTheme(); render(); },
  close: () => closeDialog(),
  nav(el, e) { e.preventDefault(); goTo(el.getAttribute("href")); },
  tab(el, e) { e.preventDefault(); if (el.dataset.book) sheet.story(); if (el.dataset.show) ui.open.add(el.dataset.show); toPlace(el.dataset.t, el.dataset.at, Boolean(el.closest(".sh-tabs"))); },
  new: () => startNew(),
  play: (el) => playCrew(el.dataset.c),
  made() {
    const ch = current();
    if (!ch) return;
    if (!ch.name.trim()) {
      sheet.ACT.step({ dataset: { k: 0 } });
      app.querySelector('[data-in="name"]')?.focus();
      return toast("Give them a name first.");
    }
    sheet.restart();
    delete ch.making;
    const z = sheetOf(ch);
    R.newSession(z);
    for (const k of R.POOL_KEYS) z.play.pools[k] = R.poolMax(z, k);
    ch.z = R.normal(z);
    keep(ch);
    if (!camps.made(ch)) goTo(href(ch.id), { replace: true });
  },
  async movein() {
    const n = await sync.moveIn();
    if (n) toast(`${plural(n, "character")} moved into your account.`);
    render();
  },
  "copy-char"() {
    const ch = current();
    if (!ch) return;
    const { acct, ...rest } = structuredClone(ch);
    const copy = { ...rest, id: `own-${tag()}`, crew: "own", hash: "own", name: `${ch.name || "No name"} (copy)`.slice(0, 80), made: new Date().toISOString(), z: sheetOf(ch) };
    delete copy.build;
    delete copy.state;
    delete copy.fresh;
    add(copy);
    goTo(href(copy.id));
    toast(`That’s a copy of ${ch.name || "them"}.`);
  },
  print() {
    const ch = current();
    if (ch) printSheet(ch, sheetOf(ch));
  },
  delete() {
    const ch = current();
    if (!ch) return;
    if (!sheet.sure("delete")) return;
    sync.gone(ch);
    chars().splice(chars().indexOf(ch), 1);
    store.save();
    goTo("/characters/", { replace: true });
    toast(`${ch.name || "They"}’re gone.`.replace(/^(?!They)(.*)’re gone\.$/, "$1’s gone."));
  },
};

let tapped = { at: -9999 };
document.addEventListener("click", (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const on = e.target.closest?.("#app button, #app a, #cc-dialog button");
  const el = e.target.closest?.("[data-act]");
  const was = tapped;
  if (on) tapped = { x: e.clientX, y: e.clientY, at: e.timeStamp, act: on.dataset.act ?? "send" };
  if (!el || el.disabled || !el.closest("#app, #cc-dialog, #cc-toast") || !Object.hasOwn(ACT, el.dataset.act)) return;
  // A second tap in the same place, on a button that's only just turned up
  // there, was meant for the last one.
  if (e.detail && was.act !== tapped.act && e.timeStamp - was.at < 450 && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 24) return void e.preventDefault();
  // Leaving a screen with something typed and not added yet adds it.
  if (view.name === "sheet" && el.closest("#app") && ["step", "made"].includes(el.dataset.act)) sheet.gather();
  ACT[el.dataset.act](el, e);
});
document.addEventListener("submit", (e) => {
  const form = e.target.closest?.("form[data-form]");
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const f = new FormData(form);
  // A form with two ways to send it says which button did.
  if (e.submitter?.name) f.set(e.submitter.name, e.submitter.value);
  if (kind.startsWith("k-")) return camps.submit(kind, form, f);
  if (kind.startsWith("w-")) return world.submit(kind, form, f);
  if (kind.startsWith("tg-")) return live.submit(kind);
  if (!Object.hasOwn(sheet.FORM, kind)) return;
  // What's been sent is cleared, and it's put back if it wasn't taken.
  const was = [...form.elements].map((x) => x.value);
  form.reset();
  sheet.FORM[kind](f, form);
  if (form.isConnected) [...form.elements].forEach((x, i) => { if (x.matches("input:not([type=radio]), textarea, select")) x.value = was[i]; });
});
// Words save as they're written, with nothing drawn over them.
document.addEventListener("input", (e) => {
  const key = e.target.dataset?.in;
  const ch = current();
  // What they're doing right now isn't on the sheet till they've done it.
  if (key === "r-words") return sheet.roll.words(e.target.value);
  if (key === "g-frame") return sheet.frame(e.target.value, dialog);
  if (key === "g-say" && dlg?.say) return void (dlg.say[e.target.dataset.k] = e.target.value);
  if (!key || !ch || e.target.tagName === "SELECT") return;
  if (key === "name") ch.name = e.target.value.slice(0, 80);
  else if (Object.hasOwn(sheet.FIELD, key)) {
    const z = sheetOf(ch);
    sheet.FIELD[key](z, e.target.value, e.target);
    ch.z = R.normal(z);
    const data = { ...e.target.dataset };
    for (const u of undo) if (u.id === ch.id) u.typed[`${key}|${data.k ?? ""}|${data.i ?? ""}`] = { key, value: e.target.value, data };
  } else return;
  ch.saved = new Date().toISOString();
  clearTimeout(ui.saveTimer);
  ui.saveTimer = setTimeout(() => {
    ui.saveTimer = 0;
    store.save();
  }, 300);
  const h1 = !ch.making && key === "name" ? app.querySelector(".sh-who h1") : null;
  if (h1) h1.textContent = ch.name || "No name yet";
  // Whoever they're making turns up at the top as it's typed.
  const so = ch.making ? app.querySelector(`[data-making="${key}"]`) : null;
  if (so && e.target.value.trim()) so.textContent = e.target.value;
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset?.file === "pic") return void sheet.setFile(el.files?.[0]);
  if (el.dataset?.in === "r-using") return sheet.roll.using(el.value);
  if (el.tagName !== "SELECT" || !el.dataset.in) return;
  if (Object.hasOwn(sheet.FIELD, el.dataset.in)) change(el.dataset.in === "under" ? "moving an ability" : "that", (z) => sheet.FIELD[el.dataset.in](z, el.value, el), { say: false });
});
document.addEventListener("toggle", (e) => {
  const key = e.target.dataset?.open;
  if (!key) return;
  if (e.target.open) ui.open.add(key);
  else ui.open.delete(key);
}, true);
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) closeDialog();
});
addEventListener("popstate", () => {
  if (dialog.open) return closeDialog(true);
  route();
  if (tabbed()) toSpot();
  swipe.arrived();
  const at = ui.place;
  ui.place = "";
  if (!at) return;
  showPlace(at);
  // The browser puts the scroll back where it was as well, a moment later.
  requestAnimationFrame(() => showPlace(at));
  setTimeout(() => showPlace(at), 60);
});
addEventListener("pagehide", () => {
  markSpot();
  try {
    sessionStorage.setItem("zi-spots", JSON.stringify(spots));
  } catch {}
  if (!ui.saveTimer) return;
  clearTimeout(ui.saveTimer);
  ui.saveTimer = 0;
  store.save();
});
// Turning a tablet round, or a window made bigger, changes which way it's laid out.
big.addEventListener?.("change", () => { if (view.name === "sheet") quietRender(); });
// Another tab changed something: this one reads it again.
addEventListener("storage", (e) => {
  if (e.key !== "zi-characters") return;
  const had = new Map(chars().map((c) => [c.id, c.saved]));
  store.data = openStore().data;
  for (const c of chars()) if (had.get(c.id) !== c.saved) forgetUndo(c.id);
  if (!dialog.open) quietRender();
});

// ---------------------------------------------------------------- opening up

// December's phone-only sheets (/fresh/) join the rest, once each. The list
// they came from stays where it was.
function bringFresh() {
  try {
    const raw = JSON.parse(localStorage.getItem("zi-fresh") || "null");
    if (!raw) return;
    const took = JSON.parse(localStorage.getItem("zi-fresh-taken") || "[]");
    const got = takeFresh(raw, new Set(chars().map((c) => c.id)), Array.isArray(took) ? took : []);
    if (!got.length) return;
    for (const x of got) chars().push(x.ch);
    if (store.save()) localStorage.setItem("zi-fresh-taken", JSON.stringify([...(Array.isArray(took) ? took : []), ...got.map((x) => x.from)]));
  } catch (err) {
    console.error(err);
  }
}
if (history.state?.dlg) history.replaceState(null, "");
bringFresh();
// Links from before, and from the home page: ?play=vesk, ?new, and the old
// builder's (?build, ?build=<id>, ?way) and learning round's (?learn).
const asked = new URLSearchParams(location.search);
const play = asked.get("play");
const build = asked.get("build");
const fresh = asked.has("new") || asked.has("way") || (asked.has("build") && !chars().some((c) => c.id === build));
if (asked.has("learn")) location.replace("/learn/");
else {
  if (play || fresh) history.replaceState(null, "", "/characters/");
  else if (asked.has("build")) history.replaceState(null, "", href(build, "me"));
  route();
  if (tabbed() && spot()) toSpot();
  if (CREW.some((c) => c.id === play)) playCrew(play);
  else if (fresh) startNew();
}
sync.pull();
