// /fresh/: a character builder and play sheet on the fresh direction, beside
// the live companion and sharing nothing with it. Characters are kept on this
// phone under their own key (zi-fresh), so nothing here can touch a character
// in zi-characters. The rules are src/fresh/rules.js.
import * as R from "./rules.js";

const KEY = "zi-fresh";
const app = document.getElementById("fresh");
const live = document.getElementById("fresh-live");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const roll = (d) => 1 + Math.floor(Math.random() * d);

// What's kept: a versioned list, read safely, so a bad save never breaks the page.
let memory = null;
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.v === 1 && Array.isArray(raw.list)) return raw.list.map((c) => R.normal(c));
  } catch (e) {}
  return memory || [];
}
function save(list) {
  memory = list;
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, list }));
  } catch (e) {}
}
let list = load();
const find = (id) => list.find((c) => c.id === id);
function put(c) {
  const next = R.normal({ ...c, at: Date.now() });
  list = list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next];
  save(list);
  return next;
}
const newId = () => "f" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

// Which screen: the list, a build (#b=id) or a character in play (#p=id).
function where() {
  const m = /^#([bp])=([\w-]+)$/.exec(location.hash);
  const c = m && find(m[2]);
  return c ? { view: m[1] === "b" ? "build" : "play", c } : { view: "list" };
}
// What a screen holds between draws that isn't worth saving.
const ui = { ideas: "", tie: { skill: "", fits: [] , rolled: null }, hit: { a: "", d: "" }, summon: { pool: "body", n: 1, last: null }, undo: null };

const say = (t) => {
  live.textContent = "";
  setTimeout(() => (live.textContent = t), 30);
};

function draw(focus) {
  const w = where();
  document.title = (w.c ? `${w.c.name || "New character"} · ` : "") + "Fresh rules · Zi’Dara";
  app.innerHTML = w.view === "list" ? listView() : w.view === "build" ? buildView(w.c) : playView(w.c);
  if (focus) refocus(focus);
}
// Back on the button that was tapped, or the next one that still works.
function refocus(...ids) {
  for (const id of [...ids, "main"]) {
    const el = id && document.getElementById(id);
    if (el && !el.disabled) return el.focus();
  }
}

/* The list */
function listView() {
  const cards = list
    .slice()
    .sort((a, b) => b.at - a.at)
    .map((c) => {
      const arch = R.archOf(c.arch);
      return `<li class="fr-card card">
        <h3>${esc(c.name || "No name yet")}</h3>
        <p class="fr-sub">${esc([arch?.name, c.concept].filter(Boolean).join(" · ") || "Still being built")}</p>
        <p class="fr-pools">${R.GROUPS.map((g) => `${g.pool} ${R.poolMax(c, g.key)}`).join(" · ")}</p>
        <p class="fr-row"><a class="button primary" href="#p=${c.id}">Play</a><a class="button" href="#b=${c.id}">Change</a></p>
      </li>`;
    })
    .join("");
  return `<header class="fr-head">
      <p class="kicker">The fresh rules</p>
      <h1>Build a character</h1>
      <p class="lede">This builder's on the new rules we're trying. Your characters on the current rules are still on the <a href="/characters/">Characters page</a>, and nothing here changes them.</p>
    </header>
    <p class="fr-row"><button class="button primary" type="button" data-do="new">New character</button></p>
    ${ui.undo ? `<p class="fr-note" role="status">${esc(ui.undo.name || "That character")} is gone. <button class="fr-link" type="button" data-do="undelete">Put them back</button></p>` : ""}
    <section aria-labelledby="fr-yours">
      <h2 id="fr-yours">Your characters</h2>
      ${cards ? `<ul class="fr-list">${cards}</ul>` : `<p class="fr-empty">None yet. They're saved on this phone, signal or not.</p>`}
    </section>
    <section class="fr-about" aria-labelledby="fr-how">
      <h2 id="fr-how">How these rules work</h2>
      <ul>
        <li>The higher number wins. No roll.</li>
        <li>Only a tie goes to dice, and what's on your sheet makes your die bigger.</li>
        <li>Every skill starts at 1. Each permission you write under it adds 1 and says what you can do.</li>
        <li>You've got three pools to pay with: Stamina, Focus and Confidence.</li>
        <li>Your archetype is your own mechanic. Only you need to know it.</li>
      </ul>
    </section>`;
}

/* The builder */
function skillRow(c, s) {
  const perms = c.perms[s];
  const lvl = R.levelOf(c, s);
  const full = perms.length >= R.MAX_LEVEL - R.BASE;
  const id = slug(s);
  const open = ui.ideas === s;
  const ideas = R.IDEAS[s].filter((t) => !perms.some((p) => p.toLowerCase() === t.toLowerCase()));
  return `<div class="fr-skill${lvl > R.START_LEVEL ? " is-over" : ""}">
      <div class="fr-skill-h"><h4 id="sk-${id}">${s}</h4><span class="fr-lvl" aria-label="${s} is level ${lvl}">${lvl}</span></div>
      ${perms.length ? `<ul class="fr-perms" aria-labelledby="sk-${id}">${perms.map((p, i) => `<li><span>${esc(p)}</span><button type="button" class="fr-x" data-do="perm-off" data-s="${s}" data-i="${i}" aria-label="Take off ${esc(p)}">×</button></li>`).join("")}</ul>` : ""}
      ${full ? `<p class="fr-hint">${s} is at ${R.MAX_LEVEL}, as high as it goes.</p>` : `<form class="fr-add" data-form="perm" data-s="${s}">
        <label class="fr-vh" for="in-${id}">A permission under ${s}</label>
        <input id="in-${id}" name="t" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" placeholder="A job or a training" />
        <button class="button" type="submit">Add</button>
        <button class="button" type="button" data-do="ideas" data-s="${s}" aria-expanded="${open}" aria-controls="id-${id}">Ideas</button>
      </form>
      <div id="id-${id}" class="fr-ideas"${open ? "" : " hidden"}>${ideas.map((t) => `<button type="button" class="fr-chip" data-do="idea" data-s="${s}" data-t="${esc(t)}">${esc(t)}</button>`).join("") || `<span class="fr-hint">You've used them all.</span>`}</div>`}
    </div>`;
}

function checkHtml(c) {
  const warn = R.checks(c);
  return warn.length ? `<ul class="fr-warn">${warn.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><p class="fr-hint">You can play them as they are.</p>` : `<p>They're ready.</p>`;
}

function buildView(c) {
  const n = R.permCount(c);
  return `<p class="fr-back"><a href="#">All characters</a></p>
    <header class="fr-head"><p class="kicker">The fresh rules</p><h1>${esc(c.name || "New character")}</h1></header>

    <section class="fr-step" aria-labelledby="st-who">
      <h2 id="st-who">Who they are</h2>
      <label class="fr-field" for="f-name">Name</label>
      <input id="f-name" data-field="name" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" value="${esc(c.name)}" />
      <label class="fr-field" for="f-concept">Who they are, in a line</label>
      <input id="f-concept" data-field="concept" type="text" maxlength="140" autocomplete="off" value="${esc(c.concept)}" placeholder="A retired duellist who owes the wrong people" />
    </section>

    <section class="fr-step" aria-labelledby="st-perms">
      <h2 id="st-perms">Permissions</h2>
      <p>Every skill starts at 1. Write a permission under a skill and it goes up 1, and you can do that thing. A Thief under Guile picks locks. A Liar under Guile can't.</p>
      <p class="fr-count" id="fr-count"><b>${n}</b> of ${R.START_PERMS} written. Nothing above ${R.START_LEVEL} to start.</p>
      ${R.GROUPS.map((g) => `<div class="fr-group card">
        <div class="fr-group-h"><h3>${g.name}</h3><p class="fr-pool">${g.pool} <b>${R.poolMax(c, g.key)}</b></p></div>
        ${g.skills.map((s) => skillRow(c, s)).join("")}
      </div>`).join("")}
    </section>

    <section class="fr-step" aria-labelledby="st-arch">
      <h2 id="st-arch">Archetype</h2>
      <p>Your archetype's a mechanic of your own. Pick one.</p>
      <div class="fr-archs" role="radiogroup" aria-labelledby="st-arch">
        ${R.ARCHETYPES.map((a) => `<div class="fr-arch card${c.arch === a.key ? " is-on" : ""}">
          <button type="button" class="fr-arch-pick" role="radio" aria-checked="${c.arch === a.key}" data-do="arch" data-a="${a.key}" id="ar-${a.key}"><span class="fr-arch-n">${a.name}</span><span class="fr-arch-l">${esc(a.line)}</span></button>
          <details><summary>How it works</summary><ul>${a.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></details>
        </div>`).join("")}
      </div>
    </section>

    <section class="fr-step" aria-labelledby="st-items">
      <h2 id="st-items">Items</h2>
      <p>An item that fits steps your tie die up a size, the same as a permission. It never adds to a skill.</p>
      ${c.items.length ? `<ul class="fr-perms">${c.items.map((t, i) => `<li><span>${esc(t)}</span><button type="button" class="fr-x" data-do="item-off" data-i="${i}" aria-label="Take off ${esc(t)}">×</button></li>`).join("")}</ul>` : ""}
      ${c.items.length >= R.MAX_ITEMS ? `<p class="fr-hint">That's ${R.MAX_ITEMS}, as many as the sheet holds.</p>` : `<form class="fr-add" data-form="item">
        <label class="fr-vh" for="in-item">An item</label>
        <input id="in-item" name="t" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" placeholder="A dagger, a set of picks" />
        <button class="button" type="submit">Add</button>
      </form>`}
    </section>

    <section class="fr-step" aria-labelledby="st-check">
      <h2 id="st-check">Before you play</h2>
      <div id="fr-checks">${checkHtml(c)}</div>
      <p class="fr-row"><a class="button primary" href="#p=${c.id}">Play them</a><button class="button" type="button" data-do="delete">Delete</button></p>
    </section>`;
}

/* The play sheet */
function archPanel(c) {
  const p = c.play;
  if (c.arch === "blade") {
    return `<p class="fr-track" aria-label="Momentum ${p.momentum} of ${R.MOMENTUM_MAX}">${Array.from({ length: R.MOMENTUM_MAX }, (_, i) => `<span class="fr-pip${i < p.momentum ? " is-on" : ""}"></span>`).join("")}<b>${p.momentum}</b></p>
      <p class="fr-row"><button class="button primary" type="button" id="mo-gain" data-do="mo" data-n="1"${p.momentum >= R.MOMENTUM_MAX ? " disabled" : ""}>I engaged, +1</button></p>
      <p class="fr-row">${R.MOMENTUM_SPENDS.map((s) => `<button class="button" type="button" id="mo-${s.cost}" data-do="mo" data-n="-${s.cost}"${p.momentum < s.cost ? " disabled" : ""}>${s.name}, ${s.cost}</button>`).join("")}</p>`;
  }
  if (c.arch === "seer") {
    return `<p class="fr-track" aria-label="${p.tokens} of ${R.SEER_TOKENS} tokens left">${Array.from({ length: R.SEER_TOKENS }, (_, i) => `<span class="fr-pip is-gem${i < p.tokens ? " is-on" : ""}"></span>`).join("")}<b>${p.tokens}</b></p>
      <p class="fr-row">${R.SEER_USES.map((u, i) => `<button class="button" type="button" id="tk-${i}" data-do="token" data-n="-1"${p.tokens < 1 ? " disabled" : ""}>${u}</button>`).join("")}</p>
      <p class="fr-row"><button class="fr-link" type="button" id="tk-back" data-do="token" data-n="1"${p.tokens >= R.SEER_TOKENS ? " disabled" : ""}>Give one back</button></p>`;
  }
  if (c.arch === "summoner") {
    const s = ui.summon;
    const left = p.pools[s.pool];
    const n = Math.max(1, Math.min(s.n, left || 1));
    return `<fieldset class="fr-set"><legend>Summon</legend>
        <p class="fr-row">${R.GROUPS.map((g) => `<button class="fr-chip${s.pool === g.key ? " is-on" : ""}" type="button" id="sp-${g.key}" aria-pressed="${s.pool === g.key}" data-do="s-pool" data-g="${g.key}">${g.pool} (${R.SUMMON_KINDS[g.key].toLowerCase()})</button>`).join("")}</p>
        <p class="fr-step-n"><button class="fr-sq" type="button" id="sn-down" data-do="s-n" data-n="-1" aria-label="Spend one less"${n <= 1 ? " disabled" : ""}>−</button><span aria-live="polite">Spend <b>${n}</b></span><button class="fr-sq" type="button" id="sn-up" data-do="s-n" data-n="1" aria-label="Spend one more"${n >= left ? " disabled" : ""}>+</button>
        <button class="button primary" type="button" id="s-go" data-do="s-go"${left < 1 ? " disabled" : ""}>Roll ${n}d6</button></p>
        ${s.last ? `<p class="fr-result" role="status">Rolled ${s.last.dice.join(", ")}. That's ${s.last.total} summoning points.</p>` : ""}
      </fieldset>
      <p class="fr-count">Summoning points <b>${p.points}</b></p>
      <p class="fr-row"><button class="button" type="button" id="buy-fodder" data-do="buy" data-name="Fodder" data-cost="${R.FODDER_COST}"${p.points < R.FODDER_COST ? " disabled" : ""}>Fodder, ${R.FODDER_COST}</button></p>
      <form class="fr-add fr-add-3" data-form="minion">
        <label class="fr-vh" for="mn-name">Another kind of minion</label>
        <input id="mn-name" name="t" type="text" maxlength="30" autocomplete="off" placeholder="Another kind" />
        <label class="fr-vh" for="mn-cost">What it costs</label>
        <input id="mn-cost" name="cost" type="number" inputmode="numeric" min="1" max="99" placeholder="Cost" />
        <button class="button" type="submit">Buy</button>
      </form>
      ${p.minions.length ? `<ul class="fr-minions">${p.minions.map((m, i) => `<li><span><b>${m.n}</b> ${esc(m.name)}</span><button class="button" type="button" id="use-${i}" data-do="use" data-i="${i}" aria-label="Use or lose one ${esc(m.name)}">Use one</button></li>`).join("")}</ul>` : `<p class="fr-hint">No minions out.</p>`}`;
  }
  return `<p class="fr-hint">No archetype yet. Pick one on <a href="#b=${c.id}">Change</a>.</p>`;
}

function playView(c) {
  const p = c.play;
  const arch = R.archOf(c.arch);
  const out = R.isOut(c);
  const t = ui.tie;
  const skill = R.SKILLS.includes(t.skill) ? t.skill : "";
  const things = skill ? [...c.perms[skill].map((x) => ["p", x]), ...c.items.map((x) => ["i", x])] : [];
  const fits = things.filter(([k, x]) => t.fits.includes(k + x)).length;
  const die = R.tieDie(fits);
  const cost = ui.hit.a !== "" && ui.hit.d !== "" ? R.costOf(ui.hit.a, ui.hit.d) : null;
  return `<p class="fr-back"><a href="#">All characters</a></p>
    <header class="fr-head"><p class="kicker">${esc(arch?.name || "The fresh rules")}</p><h1>${esc(c.name || "No name yet")}</h1>${c.concept ? `<p class="lede">${esc(c.concept)}</p>` : ""}</header>
    ${out ? `<p class="fr-note is-harm" role="status">That's a fourth condition. You're out of the scene.</p>` : ""}

    <section class="fr-step" aria-labelledby="pl-skills">
      <h2 id="pl-skills">Skills and pools</h2>
      ${R.GROUPS.map((g) => {
        const max = R.poolMax(c, g.key);
        return `<div class="fr-group card">
          <div class="fr-group-h"><h3>${g.name}</h3>
            <p class="fr-step-n"><button class="fr-sq" type="button" id="pd-${g.key}" data-do="pool" data-g="${g.key}" data-n="-1" aria-label="Spend 1 ${g.pool}"${p.pools[g.key] < 1 ? " disabled" : ""}>−</button><span aria-live="polite">${g.pool} <b>${p.pools[g.key]}</b> of ${max}</span><button class="fr-sq" type="button" id="pu-${g.key}" data-do="pool" data-g="${g.key}" data-n="1" aria-label="Get 1 ${g.pool} back"${p.pools[g.key] >= max ? " disabled" : ""}>+</button></p>
          </div>
          <dl class="fr-sheet">${g.skills.map((s) => `<div><dt><span class="fr-lvl">${R.levelOf(c, s)}</span>${s}</dt><dd>${c.perms[s].map(esc).join(" · ") || "No permissions"}</dd></div>`).join("")}</dl>
        </div>`;
      }).join("")}
      <p class="fr-row"><button class="button" type="button" id="scene" data-do="scene">New scene</button></p>
      <p class="fr-hint">A new scene fills your pools. Conditions stay till they're cleared.</p>
    </section>

    <section class="fr-step" aria-labelledby="pl-hit">
      <h2 id="pl-hit">When it beats you</h2>
      <p>Pay the difference from the pool, or take the condition.</p>
      <p class="fr-two"><span><label class="fr-field" for="h-a">Theirs</label><input id="h-a" data-hit="a" type="number" inputmode="numeric" min="0" max="99" value="${esc(ui.hit.a)}" /></span>
        <span><label class="fr-field" for="h-d">Yours</label><input id="h-d" data-hit="d" type="number" inputmode="numeric" min="0" max="99" value="${esc(ui.hit.d)}" /></span></p>
      <p class="fr-result" role="status" id="h-out">${cost == null ? "" : cost === 0 ? (Number(ui.hit.a) === Number(ui.hit.d) ? "It's a tie. Roll for it." : "You win. Nothing to pay.") : `Pay ${cost}, or take the condition.`}</p>
    </section>

    <section class="fr-step" aria-labelledby="pl-tie">
      <h2 id="pl-tie">A tie</h2>
      <p>You start on a d4. Each permission or item that fits steps it up a size.</p>
      <p class="fr-row" role="group" aria-label="Which skill">${R.SKILLS.map((s) => `<button class="fr-chip${skill === s ? " is-on" : ""}" type="button" id="ts-${slug(s)}" aria-pressed="${skill === s}" data-do="t-skill" data-s="${s}">${s}</button>`).join("")}</p>
      ${skill ? `${things.length ? `<p class="fr-row" role="group" aria-label="What fits">${things.map(([k, x], i) => `<button class="fr-chip${t.fits.includes(k + x) ? " is-on" : ""}" type="button" id="tf-${i}" aria-pressed="${t.fits.includes(k + x)}" data-do="t-fit" data-k="${esc(k + x)}">${esc(x)}</button>`).join("")}</p>` : `<p class="fr-hint">Nothing under ${skill} and no items, so it's a d4.</p>`}
      <p class="fr-row"><button class="button primary" type="button" id="t-roll" data-do="t-roll" data-d="${die}">Roll a d${die}</button></p>
      ${t.rolled ? `<p class="fr-result fr-big" role="status">${t.rolled.n} <span>on a d${t.rolled.d}</span></p>` : ""}
      ${p.conds.includes("exposed") ? `<p class="fr-note is-harm">You're Exposed, so you lose every tie.</p>` : ""}` : `<p class="fr-hint">Pick the skill you're using.</p>`}
    </section>

    <section class="fr-step" aria-labelledby="pl-cond">
      <h2 id="pl-cond">Conditions</h2>
      <p>You can carry ${R.CARRY}. The fourth takes you out of the scene.</p>
      <ul class="fr-conds">${R.CONDITIONS.map((k) => `<li><button type="button" class="fr-cond${p.conds.includes(k.key) ? " is-on" : ""}" id="cd-${k.key}" aria-pressed="${p.conds.includes(k.key)}" data-do="cond" data-k="${k.key}"><b>${k.name}</b><span>${k.does}</span></button></li>`).join("")}</ul>
    </section>

    <section class="fr-step" aria-labelledby="pl-arch">
      <h2 id="pl-arch">${esc(arch?.name || "Archetype")}</h2>
      ${arch ? `<details><summary>How it works</summary><ul>${arch.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></details>` : ""}
      ${archPanel(c)}
    </section>

    ${c.items.length ? `<section class="fr-step" aria-labelledby="pl-items"><h2 id="pl-items">Items</h2><p>${c.items.map(esc).join(" · ")}</p></section>` : ""}

    <section class="fr-step" aria-labelledby="pl-notes">
      <h2 id="pl-notes">Notes</h2>
      <label class="fr-vh" for="f-notes">Notes</label>
      <textarea id="f-notes" data-field="notes" rows="4" maxlength="2000">${esc(p.notes)}</textarea>
      <p class="fr-row"><a class="button" href="#b=${c.id}">Change them</a></p>
    </section>`;
}

/* What a tap does */
function act(el) {
  const w = where();
  const d = el.dataset;
  const c = w.c;
  const id = el.id;
  const play = (patch) => put({ ...c, play: { ...c.play, ...patch } });
  switch (d.do) {
    case "new": {
      const made = put(R.fresh(newId()));
      ui.undo = null;
      location.hash = `b=${made.id}`;
      return;
    }
    case "undelete":
      if (ui.undo) put(ui.undo);
      ui.undo = null;
      return draw();
    case "delete":
      ui.undo = c;
      list = list.filter((x) => x.id !== c.id);
      save(list);
      location.hash = "";
      return;
    case "perm-off":
      put(R.withPerms(c, { ...c.perms, [d.s]: c.perms[d.s].filter((_, i) => i !== Number(d.i)) }));
      say(`${d.s} is ${R.levelOf(find(c.id), d.s)}.`);
      return draw(`in-${slug(d.s)}`);
    case "ideas":
      ui.ideas = ui.ideas === d.s ? "" : d.s;
      return draw(id || undefined);
    case "idea":
      return addPerm(c, d.s, d.t);
    case "arch":
      put({ ...c, arch: d.a });
      return draw(`ar-${d.a}`);
    case "item-off":
      put({ ...c, items: c.items.filter((_, i) => i !== Number(d.i)) });
      return draw("in-item");
    case "pool": {
      const max = R.poolMax(c, d.g);
      play({ pools: { ...c.play.pools, [d.g]: Math.max(0, Math.min(max, c.play.pools[d.g] + Number(d.n))) } });
      draw();
      return refocus(id, `pu-${d.g}`, `pd-${d.g}`);
    }
    case "scene":
      put(R.newScene(c));
      ui.summon.last = null;
      say("New scene. Your pools are full.");
      return draw(id);
    case "cond": {
      const on = c.play.conds.includes(d.k);
      const next = play({ conds: on ? c.play.conds.filter((k) => k !== d.k) : [...c.play.conds, d.k] });
      if (R.isOut(next)) say("That's a fourth condition. You're out of the scene.");
      return draw(id);
    }
    case "t-skill":
      ui.tie = { skill: d.s, fits: ui.tie.fits.filter((k) => k[0] === "i"), rolled: null };
      return draw(id);
    case "t-fit":
      ui.tie.fits = ui.tie.fits.includes(d.k) ? ui.tie.fits.filter((k) => k !== d.k) : [...ui.tie.fits, d.k];
      ui.tie.rolled = null;
      return draw(id);
    case "t-roll":
      ui.tie.rolled = { d: Number(d.d), n: roll(Number(d.d)) };
      return draw(id);
    case "mo":
      play({ momentum: c.play.momentum + Number(d.n) });
      draw();
      return refocus(id, "mo-gain", "mo-1");
    case "token":
      play({ tokens: c.play.tokens + Number(d.n) });
      draw();
      return refocus(id, "tk-back", "tk-0");
    case "s-pool":
      ui.summon = { pool: d.g, n: 1, last: null };
      return draw(id);
    case "s-n":
      ui.summon.n = Math.max(1, Math.min(c.play.pools[ui.summon.pool], ui.summon.n + Number(d.n)));
      draw();
      return refocus(id, "sn-down", "sn-up", "s-go");
    case "s-go": {
      const g = ui.summon.pool;
      const n = Math.max(1, Math.min(ui.summon.n, c.play.pools[g]));
      const got = R.summon(n, roll);
      play({ pools: { ...c.play.pools, [g]: c.play.pools[g] - n }, points: c.play.points + got.total });
      ui.summon = { pool: g, n: 1, last: got };
      draw();
      return refocus(id, "buy-fodder", `sp-${g}`);
    }
    case "buy":
      return buy(c, d.name, Number(d.cost), id);
    case "use": {
      const minions = c.play.minions.map((m, i) => (i === Number(d.i) ? { ...m, n: m.n - 1 } : m));
      play({ minions });
      draw();
      return refocus(id, "buy-fodder", "mn-name");
    }
  }
}

function buy(c, name, cost, focus) {
  if (!name || !(cost >= 1)) return say("Give it a name and what it costs.");
  if (c.play.points < cost) return say(`That's ${cost} and you've got ${c.play.points}.`);
  const has = c.play.minions.find((m) => m.name.toLowerCase() === name.toLowerCase() && m.cost === cost);
  const minions = has ? c.play.minions.map((m) => (m === has ? { ...m, n: m.n + 1 } : m)) : [...c.play.minions, { name, cost, n: 1 }];
  put({ ...c, play: { ...c.play, points: c.play.points - cost, minions } });
  say(`One ${name} for ${cost}.`);
  draw();
  refocus(focus, "mn-name");
}

function addPerm(c, s, raw) {
  const t = String(raw || "").replace(/\s+/g, " ").trim();
  if (!t) return;
  if (c.perms[s].some((p) => p.toLowerCase() === t.toLowerCase())) return say(`${t} is under ${s} already.`);
  const next = put(R.withPerms(c, { ...c.perms, [s]: [...c.perms[s], t] }));
  say(`${t} added. ${s} is ${R.levelOf(next, s)}.`);
  draw(`in-${slug(s)}`);
  if (!document.getElementById(`in-${slug(s)}`)) document.getElementById(`sk-${slug(s)}`)?.scrollIntoView({ block: "nearest" });
}

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) act(el);
});
app.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-form]");
  if (!f) return;
  e.preventDefault();
  const c = where().c;
  const t = String(new FormData(f).get("t") || "").replace(/\s+/g, " ").trim();
  if (f.dataset.form === "perm") return addPerm(c, f.dataset.s, t);
  if (f.dataset.form === "item") {
    if (!t) return;
    if (c.items.some((x) => x.toLowerCase() === t.toLowerCase())) return say(`${t} is on the sheet already.`);
    put({ ...c, items: [...c.items, t] });
    return draw("in-item");
  }
  if (f.dataset.form === "minion") return buy(c, t, Math.floor(Number(new FormData(f).get("cost"))), "mn-name");
});
// Typing saves as it goes and doesn't redraw, so the keyboard stays up.
app.addEventListener("input", (e) => {
  const c = where().c;
  const el = e.target;
  if (!c) return;
  if (el.dataset.field === "notes") put({ ...c, play: { ...c.play, notes: el.value } });
  else if (el.dataset.field) {
    const next = put({ ...c, [el.dataset.field]: el.value });
    app.querySelector(".fr-head h1").textContent = next.name || "New character";
    document.getElementById("fr-checks").innerHTML = checkHtml(next);
  }
  else if (el.dataset.hit) {
    ui.hit[el.dataset.hit] = el.value;
    const { a, d } = ui.hit;
    const cost = a !== "" && d !== "" ? R.costOf(a, d) : null;
    document.getElementById("h-out").textContent = cost == null ? "" : cost === 0 ? (Number(a) === Number(d) ? "It's a tie. Roll for it." : "You win. Nothing to pay.") : `Pay ${cost}, or take the condition.`;
  }
});
addEventListener("hashchange", () => {
  ui.ideas = "";
  ui.tie = { skill: "", fits: [], rolled: null };
  ui.hit = { a: "", d: "" };
  ui.summon = { pool: "body", n: 1, last: null };
  draw();
  scrollTo(0, 0);
  document.getElementById("main")?.focus();
});
addEventListener("storage", (e) => {
  if (e.key === KEY) {
    list = load();
    if (!document.activeElement || !app.contains(document.activeElement) || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) draw();
  }
});
draw();
