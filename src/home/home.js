// The home page for someone who's been here before (Mo's 1 Nov pick): their
// characters and their games first, read off this phone the way the companion
// keeps them (zi-characters in store.js, zi-account in sync.js and
// zi-campaigns in campaigns.js), so it works with no signal. The page's head
// has already set data-home="back" before anything painted, so nothing jumps
// about. Signing in, syncing and fetching campaigns stay the Characters
// page's job, and this only draws what the phone last saw.
import { powerLine, sheetFor, takeFresh } from "../sheet/move.js";

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const MOST = 4;
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const players = (n) => (n === 1 ? "1 player" : n ? `${n} players` : "nobody’s joined yet");
const go = `<svg class="hm-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg>`;

// Everyone on this phone. December's sheets (zi-fresh) join the list when
// Characters opens (bringFresh() in sheet/app.js), so the ones that haven't
// yet are here under the id they'll have.
function kin() {
  const list = read("zi-characters")?.characters;
  const chars = (Array.isArray(list) ? list : []).filter((c) => c && typeof c.id === "string");
  const took = read("zi-fresh-taken");
  try {
    return [...chars, ...takeFresh(read("zi-fresh"), new Set(chars.map((c) => c.id)), Array.isArray(took) ? took : []).map((x) => x.ch)];
  } catch {
    return chars;
  }
}

function draw(box) {
  const me = read("zi-account");
  const kept = read("zi-campaigns");
  // The campaigns this phone last saw, if they're this account's.
  const games = typeof me?.id === "string" && kept?.user === me.id && Array.isArray(kept.list) ? kept.list.filter((g) => g && typeof g.id === "string") : null;
  const chars = kin();
  const card = (ch) => {
    let z = null;
    try {
      z = sheetFor(ch);
    } catch {}
    const camp = games?.find((g) => g.role === "player" && g.character?.id === ch.id);
    return `<li><a class="card hm-char" href="/characters/?c=${encodeURIComponent(ch.id)}">
      <span class="hm-char-name">${esc(ch.name || "No name yet")}</span>
      ${z?.concept ? `<span class="hm-char-title">${esc(z.concept)}</span>` : ""}
      ${z?.powers.length ? `<span class="hm-crew-archs">${powerLine(z)}</span>` : ""}
      ${camp ? `<span class="hm-char-camp">${esc(camp.name)}</span>` : ""}</a></li>`;
  };
  const game = (g) => `<li><a class="card hm-game${g.role === "gm" ? " is-gm" : ""}" href="/characters/?camp=${encodeURIComponent(g.id)}">
    <span class="hm-game-text"><b>${esc(g.name)}</b><small>${g.role === "gm" ? `You’re the GM · ${players(g.players)}` : `${g.character ? `You play ${esc(g.character.name)}` : "No character here yet"} · run by ${esc(g.gm)}`}</small></span>${go}</a></li>`;
  const more = chars.length > MOST ? `<a href="/characters/" aria-label="All ${chars.length} characters">All ${chars.length}</a>` : "";
  const make = `<a class="hm-make" href="/characters/?new"><span class="hm-plus" aria-hidden="true">+</span>Make a new character</a>`;
  const theirs = me
    ? `<div class="hm-head"><h2 id="hm-games">Your games</h2><a href="/characters/?camps">Campaigns</a></div>
      ${games?.length ? `<ul class="hm-games">${games.map(game).join("")}</ul>`
        : `<p class="hm-none">${games ? "No campaigns yet. Start one and you’re its GM, or open the link your GM sent you." : "Your campaigns show up here once Campaigns has opened with a signal."}</p>`}`
    : `<p class="hm-none">Sign in and your characters come with you to any phone, and you can play in your GM’s campaigns. <a href="/account/">Sign in</a></p>`;
  box.innerHTML = `<div class="hm-head"><h1 id="hm-yours">Your characters</h1>${more}</div>
    ${chars.length ? `<ul class="hm-chars">${chars.slice(0, MOST).map(card).join("")}</ul>` : ""}${make}
    ${theirs}`;
}

function show(box) {
  try {
    draw(box);
  } catch {
    // Something on the phone that can't be read: show the page for someone new.
    document.documentElement.removeAttribute("data-home");
  }
}
const box = document.querySelector("[data-home-back]");
// Who's here, again: a character made or deleted in another tab, or since
// this page was kept by the browser and brought back with Back.
function look() {
  if (!box) return;
  const back = kin().length > 0 || Boolean(read("zi-account"));
  if (!back) return document.documentElement.removeAttribute("data-home");
  document.documentElement.setAttribute("data-home", "back");
  show(box);
}
if (box && document.documentElement.getAttribute("data-home") === "back") show(box);
addEventListener("storage", (e) => {
  if (["zi-characters", "zi-fresh", "zi-account", "zi-campaigns"].includes(e.key)) look();
});
addEventListener("pageshow", (e) => {
  if (e.persisted) look();
});
