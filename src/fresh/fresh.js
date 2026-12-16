// /fresh/: the character sheet on the fresh direction. Rebuilt from the ground
// up on 16 Dec 2026 when Mo asked for proper tabs in place of one long scroll,
// and for each skill in Body, Mind and Soul to show its permissions under it at
// a glance. Six tabs: Sheet (the round, then the three groups with their pools,
// skills and permissions), the archetype's own tab, Gear, Roll, Build and Rules.
// It sits beside the live companion and shares nothing with it. Characters are
// kept on this phone under their own key (zi-fresh), so nothing here can touch
// a character in zi-characters. The rules are src/fresh/rules.js.
import * as R from "./rules.js";
import * as B from "./bring.js";

const KEY = "zi-fresh";
const app = document.getElementById("fresh");
const live = document.getElementById("fresh-live");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const roll = (d) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return 1 + (a[0] % d);
};

// What's kept: a versioned list and whose sheet is open, read safely, so a bad save never breaks the page.
let memory = null;
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.v === 1 && Array.isArray(raw.list)) {
      // One bad entry is skipped, never the whole list.
      const kept = raw.list.flatMap((c) => {
        try {
          return [R.normal(c)];
        } catch (e) {
          return [];
        }
      });
      return { list: kept, cur: String(raw.cur || "") };
    }
  } catch (e) {}
  return memory || { list: [], cur: "" };
}
function save() {
  memory = { list, cur };
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, list, cur }));
  } catch (e) {}
}
let { list, cur } = load();
const newId = () => "f" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
// A sheet nobody's written on yet isn't kept till something goes on it.
let draft = null;
const byAt = () => list.slice().sort((a, b) => b.at - a.at);
// What belongs to the sheet that was open goes when another one opens.
function switched() {
  ui.tip = ui.ideas = "";
  ui.confirm = false;
  ui.drop = [];
  ui.said = "";
  ui.edit = -1;
  ui.change = false;
  ui.summon = { pool: "body", n: 1, last: null };
  ui.clash = { ...ui.clash, skill: "", fits: [], lv: "", res: null };
}
function current() {
  const c = list.find((x) => x.id === cur) || (draft && draft.id === cur ? draft : null) || byAt()[0];
  if (c) {
    cur = c.id;
    return c;
  }
  draft = R.fresh(newId());
  cur = draft.id;
  return draft;
}
function put(c) {
  const next = R.normal({ ...c, at: Date.now() });
  list = list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next];
  if (draft && draft.id === next.id) draft = null;
  cur = next.id;
  save();
  return next;
}

// Which tab: #sheet to play from, #arch for the archetype, #gear, #roll, #build to write them and #rules.
// An old link to a character (#b= or #p=) opens their sheet. A character nobody's written on yet opens on Build.
const TABS = [["sheet", "Sheet"], ["arch", "Archetype"], ["gear", "Gear"], ["roll", "Roll"], ["build", "Build"], ["rules", "Rules"]];
function tab() {
  const old = /^#[bp]=([\w-]+)$/.exec(location.hash);
  if (old && list.some((c) => c.id === old[1])) {
    cur = old[1];
    save();
    history.replaceState(null, "", "#sheet");
  }
  const t = location.hash.slice(1);
  if (TABS.some(([k]) => k === t)) return t;
  // Pinned in the address, so the first thing written on a new character doesn't jump to Sheet.
  const go = list.some((c) => c.id === cur) ? "sheet" : "build";
  history.replaceState(null, "", "#" + go);
  return go;
}

// What a screen holds between draws that isn't worth saving.
const ui = {
  tip: "", ideas: "", confirm: false, undo: null, msg: "", pasted: "",
  summon: { pool: "body", n: 1, last: null }, drop: [], said: "",
  clash: { role: "att", skill: "", fits: [], lv: "", help: 0, their: 2, tsteps: 0, texp: false, res: null },
  lead: 3, pot: 5, free: null, after: "", rule: "roll", ruleArch: "", edit: -1, change: false,
};
// A button for each pool that can pay, for a cost that can come from any of them.
const payRow = (c, what, cost, extra = "") => R.GROUPS.map((g) => `<button class="button" type="button" id="${what}-${g.key}" data-do="${what}" data-g="${g.key}"${extra}${c.play.pools[g.key] < cost ? " disabled" : ""}>${cost} ${g.pool}</button>`).join("");

// Something another page left in this browser, read safely.
function readJson(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch (e) {
    return null;
  }
}
// The characters on the current rules, from the Characters page, to bring over.
function oldChars() {
  const raw = readJson("zi-characters");
  return (Array.isArray(raw?.characters) ? raw.characters : []).filter((x) => x && typeof x.id === "string" && typeof x.name === "string" && x.name.trim() && !(x.crew === "own" && !x.build)).slice(0, 8);
}
function bringCard(id = "bo-h") {
  const old = oldChars();
  return `<section class="fs-card fs-bring" aria-labelledby="${id}"><h3 id="${id}">Bring one over from the current rules</h3>
    ${old.length ? `<p class="fr-hint fs-tight">Pick who. You'll see where everything goes before anything's made, and their old sheet stays just as it is.</p>
    <p class="fr-row fs-gap">${old.map((x) => `<a class="button" href="/characters/?bring=${encodeURIComponent(x.id)}">${esc(x.name.trim().slice(0, 40))}</a>`).join("")}</p>`
    : `<p class="fr-hint fs-tight">Got a character on the current rules? Open them on <a href="/characters/">Characters</a> and tap Bring to the new sheet.</p>`}
  </section>`;
}

const say = (t) => {
  live.textContent = "";
  setTimeout(() => (live.textContent = t), 30);
};

function draw(focus) {
  if (location.hash === "#bring") {
    if (!ui.bring) ui.bring = B.planOf(readJson(B.BRING_KEY));
    if (ui.bring) {
      document.title = `Bring ${ui.bring.name || "a character"} over · Character sheet · Zi’Dara`;
      app.innerHTML = bringView(ui.bring);
      if (focus) refocus(focus);
      return;
    }
    history.replaceState(null, "", list.length ? "#sheet" : "#build");
  }
  const c = current();
  const t = tab();
  document.title = `${c.name || "New character"} · Character sheet · Zi’Dara`;
  const view = { arch: archView, gear: gearView, roll: rollView, rules: rulesView, build: buildView }[t] || sheetView;
  app.innerHTML = band(c, t) + `<div class="fs-view" id="fs-view" aria-labelledby="tab-${t}">${view(c)}</div>`;
  if (focus) refocus(focus);
}
// Back on the button that was tapped, or the next one that still works.
function refocus(...ids) {
  for (const id of [...ids, "main"]) {
    const el = id && document.getElementById(id);
    if (el && !el.disabled) return el.focus();
  }
}

// The "i" beside a thing, and what it says when it's open (Mo's sheet's own words).
const TIPS = {
  Body: "Your physical self: how hard you hit, how fast you move and how much you can take.",
  Mind: "What you know, what you spot and what you can put together with your hands.",
  Soul: "How you deal with people: talking them round, leading them, or fooling them.",
  Fight: "Hurting things and not getting hurt in a scrap. Any weapon, fists, shields, wrestling.",
  Move: "Getting somewhere, fast or quiet. Running, climbing, swimming, riding, dodging, slipping past.",
  Endure: "Taking it and staying on your feet. Pain, poison, cold, hunger, a long march, holding a door shut.",
  Know: "What you've learnt. History, lore, languages, medicine, how things work.",
  Notice: "What you pick up on. Spotting danger, finding what's hidden, tracking, reading a room.",
  Make: "Building and fixing. Forging, brewing, patching gear, rigging a trap, cooking something decent.",
  Sway: "Changing someone's mind. Persuading, charming, bargaining, calming a crowd down.",
  Command: "Getting people to do what you say. Leading, giving orders, rallying, scaring someone into line.",
  Guile: "The sneaky side. Lying, stealing, disguises, picking locks, picking pockets.",
  Stamina: "Your Body skills added up. It's what you pay when Body takes a hit. Spending it never lowers a skill.",
  Focus: "Your Mind skills added up. It's what you pay when your head takes a hit, like a trick, a puzzle or a nightmare.",
  Confidence: "Your Soul skills added up. It's what you pay when someone gets at your nerve, your pride or your loyalty.",
  Conditions: "What a hit leaves you with when you don't pay for it. Injured makes defending cost, Afraid makes engaging cost, Shaken makes helping cost, Dazed makes your third action cost, and Exposed loses you every tie. Carry 3 at most. A 4th and you're out of the scene.",
  Actions: "You get 3 a round. The GM telegraphs what's coming first, then you spend actions to answer it.",
  Permissions: "A permission is a job or a training you write under a skill, like Soldier under Fight or Thief under Guile. It adds 1 to that skill and lets you do that thing. If it fits a roll, it steps your tie die up too.",
  blade: "You build momentum by getting stuck in, then cash it in to soak a hit, push an engagement your way or grab an extra action.",
  seer: "You see it coming. Three tokens to read the GM's telegraphs, shift a task or add a fact to the scene, and you can spend them after you see how something lands.",
  summoner: "Your minions are a resource, not extra turns. Roll d6s to summon them, then throw them into your action or a mate's, or sacrifice them to protect or power up.",
  Items: "Gear that fits what you're doing steps your tie die up one, same as a permission.",
  Secrets: "In social scenes, what you know about someone is your weapon. Each secret or hidden want works as a shift against them.",
};
const tipOf = (k) => TIPS[k] || R.archOf(k)?.line || "";
const ib = (k, name = k) => `<button class="fs-i" type="button" id="i-${slug(k)}" data-do="tip" data-t="${esc(k)}" aria-expanded="${ui.tip === k}" aria-label="What's ${esc(name)}?"><span aria-hidden="true">i</span></button>`;
const tip = (k) => (ui.tip === k ? `<p class="fs-tip">${esc(tipOf(k))}</p>` : "");

/* The band across the top: whose sheet it is, how they're doing right now, and the tabs, which stay in reach */
const subOf = (c) => [R.archOf(c.arch)?.name, c.concept].filter(Boolean).join(" · ");
function picker(c) {
  const kept = list.some((x) => x.id === c.id);
  const opts = byAt().map((x) => `<option value="${esc(x.id)}"${x.id === c.id ? " selected" : ""}>${esc(x.name || "No name yet")}${x.player ? ` (${esc(x.player)})` : ""}</option>`);
  if (!kept) opts.unshift(`<option value="${esc(c.id)}" selected>New character</option>`);
  return `<p class="fs-switch"><label class="fr-vh" for="pick">Your characters</label><select id="pick">${opts.join("")}</select></p>`;
}
// Small drawings for the tabs, so each one's easy to find again.
const ICONS = {
  sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  arch: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  gear: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8a3 3 0 016 0"/>',
  roll: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
  build: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  rules: '<path d="M5 4h6a2 2 0 012 2v14a2 2 0 00-2-2H5z"/><path d="M19 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z"/>',
};
function vitals(c) {
  if (!list.some((x) => x.id === c.id)) return "";
  const p = c.play;
  const left = Math.max(0, R.ACTIONS + p.extra - p.acts);
  return `<ul class="fs-vitals" aria-label="Right now">${R.GROUPS.map((g) => {
    const max = R.poolMax(c, g.key);
    return `<li class="${p.pools[g.key] < max ? "is-down" : ""}"><b>${p.pools[g.key]}</b><span>/${max}</span> ${g.pool}</li>`;
  }).join("")}<li class="${p.conds.length ? "is-down" : ""}"><b>${p.conds.length}</b><span>/${R.CARRY}</span> conditions</li><li><b>${left}</b> ${left === 1 ? "action" : "actions"} left</li></ul>`;
}
function band(c, t) {
  const arch = R.archOf(c.arch);
  return `<div class="fs-band">
    <div class="fs-crest" aria-hidden="true">${esc((c.name.trim()[0] || "?").toUpperCase())}</div>
    <div class="fs-idt">
      <p class="fs-kicker">Character sheet · the fresh rules</p>
      <h1 id="fs-who">${esc(c.name || "New character")}</h1>
      <p class="fs-sub" id="fs-sub">${esc(subOf(c))}</p>
    </div>
    ${picker(c)}
    ${vitals(c)}
  </div>
  <nav class="fs-tabs" aria-label="Parts of the sheet">${TABS.map(([k, n]) => `<a href="#${k}" id="tab-${k}"${t === k ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${k === "arch" && arch ? esc(arch.name) : n}</span></a>`).join("")}</nav>`;
}
// Each tab opens on its name and one line on what it's for.
const head = (id, title, line, aside = "") => `<div class="fs-head"><div><h2 id="${id}">${title}</h2>${line ? `<p class="fr-hint">${line}</p>` : ""}</div>${aside}</div>`;

/* An archetype's own track */
const pips = (n, max, label, cls = "") => `<p class="fr-track" role="img" aria-label="${label}">${Array.from({ length: max }, (_, i) => `<span class="fr-pip${cls}${i < n ? " is-on" : ""}"></span>`).join("")}<b>${n}</b></p>`;
const said = () => (ui.said ? `<p class="fr-result">${esc(ui.said)}</p>` : "");
const pay = (c, g, n = 1) => c.play.pools[g] < n;
function archPanel(c) {
  const p = c.play;
  if (c.arch === "blade") {
    return `${pips(p.momentum, R.MOMENTUM_MAX, `Momentum ${p.momentum} of ${R.MOMENTUM_MAX}`)}
      <p class="fr-row"><button class="button primary" type="button" id="mo-gain" data-do="mo" data-n="1"${p.momentum >= R.MOMENTUM_MAX ? " disabled" : ""}>I engaged, +1</button></p>
      <p class="fr-row">${R.MOMENTUM_SPENDS.map((s) => `<button class="button" type="button" id="mo-${s.cost}" data-do="mo" data-n="-${s.cost}"${p.momentum < s.cost ? " disabled" : ""}>${s.name}, ${s.cost}</button>`).join("")}</p>`;
  }
  if (c.arch === "seer") {
    return `${pips(p.tokens, R.SEER_TOKENS, `${p.tokens} of ${R.SEER_TOKENS} tokens left`, " is-gem")}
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
  if (c.arch === "gambler") {
    const h = p.hand;
    if (!h) return `<p class="fr-row"><button class="button primary" type="button" id="g-roll" data-do="g-roll">Roll your hand</button></p><p class="fr-hint">Roll at the start of your round.</p>`;
    const hand = R.handOf(h.dice);
    const left = R.REROLLS - h.rerolls;
    return `<p class="fr-row" role="group" aria-label="Your dice. Tap the ones to roll again.">${h.dice.map((d, i) => `<button type="button" class="fr-die${ui.drop.includes(i) ? " is-drop" : ""}" id="gd-${i}" data-do="g-drop" data-i="${i}" aria-pressed="${ui.drop.includes(i)}" aria-label="A ${d}${ui.drop.includes(i) ? ", rolling again" : ""}"${left ? "" : " disabled"}>${d}</button>`).join("")}</p>
      <p class="fr-result fr-hand" role="status"><b>${hand.name}.</b> ${hand.gives}</p>
      ${left ? `<p class="fr-hint">${ui.drop.length ? `Roll ${ui.drop.length} again for 1 point.` : "Tap the dice you want to roll again."} ${left} of ${R.REROLLS} left.</p>${ui.drop.length ? `<p class="fr-row">${payRow(c, "g-reroll", 1)}</p>` : ""}` : `<p class="fr-hint">That's your hand for the round.</p>`}
      <p class="fr-row"><button class="button" type="button" id="g-roll" data-do="g-roll">New round, roll again</button></p>`;
  }
  if (c.arch === "warden") {
    const max = R.wallMax(c);
    return `<p class="fr-count" aria-live="polite">Wall <b>${p.wall}</b> of ${max}</p>
      <p class="fr-row"><button class="button primary" type="button" id="wl-hit" data-do="wall" data-n="-1"${p.wall < 1 ? " disabled" : ""}>Stopped a hit, 1 off</button>
      <button class="button" type="button" id="wl-brace" data-do="wall" data-n="${R.BRACE}"${p.wall >= max ? " disabled" : ""}>Brace, ${R.BRACE} back</button></p>
      <p class="fr-hint">A new round fills it.</p>`;
  }
  if (c.arch === "shade") {
    return p.hidden
      ? `<p class="fr-note"><b>You're hidden.</b> Telegraphs can't target you, and you can't defend or help anyone.</p>
        <p class="fr-row"><button class="button primary" type="button" id="sh-strike" data-do="strike">Strike, a shift of ${R.STRIKE}</button></p>
        <p>Or pay ${R.STRIKE_MORE.cost} and strike with a shift of ${R.STRIKE_MORE.shift}.</p>
        <p class="fr-row">${payRow(c, "strike", R.STRIKE_MORE.cost)}</p>
        <p class="fr-row"><button class="fr-link" type="button" id="sh-out" data-do="hide">I've been seen</button></p>`
      : `${said()}<p class="fr-row"><button class="button primary" type="button" id="sh-in" data-do="hide">Vanish</button></p><p class="fr-hint">Vanishing takes an action.</p>`;
  }
  if (c.arch === "shifter") {
    if (!c.forms.some((f) => f.perms.length)) return `<p class="fr-hint">No forms yet. Write them under Set up, below.</p>`;
    if (p.form < 0) return `<p>You're yourself. Shifting takes an action.</p><p class="fr-row">${c.forms.map((f, i) => (f.perms.length ? `<button class="button" type="button" id="fm-${i}" data-do="f-in" data-i="${i}">Shift into ${esc(f.name)}</button>` : "")).join("")}</p>`;
    const f = c.forms[p.form];
    const next = f.perms[p.formN];
    const pool = next && R.groupOf(next.s);
    return `<p class="fr-note"><b>You're ${esc(f.name)}.</b> ${p.formN} of ${f.perms.length} of its permissions.</p>
      <ul class="fr-minions">${f.perms.slice(0, p.formN).map((x) => `<li><span><i>${esc(x.t)}</i>, ${x.s} +1</span></li>`).join("")}</ul>
      <p class="fr-row">${next ? `<button class="button primary" type="button" id="fm-more" data-do="f-more"${p.pools[pool.key] < 1 ? " disabled" : ""}>Add ${esc(next.t)}, 1 ${pool.pool}</button>` : ""}
      <button class="button" type="button" id="fm-lose" data-do="f-lose">Lose one for 1 of a hit</button>
      <button class="button" type="button" id="fm-out" data-do="f-out">Shift back</button></p>`;
  }
  if (c.arch === "broker") {
    return `<h3 id="bk-s">Secrets</h3>
      ${p.secrets.length ? `<ul class="fr-minions" aria-labelledby="bk-s">${p.secrets.map((x, i) => `<li><span><b>${esc(x.who)}</b>${x.what ? ` ${esc(x.what)}` : ""}<br /><span class="fr-hint">+1 against them</span></span><button class="button" type="button" id="sb-${i}" data-do="sec-burn" data-i="${i}" aria-label="Burn the secret on ${esc(x.who)} for +${R.SECRET_BURN}">Burn, +${R.SECRET_BURN}</button></li>`).join("")}</ul>` : `<p class="fr-hint">None yet.</p>`}
      ${p.secrets.length >= R.MAX_SECRETS ? `<p class="fr-hint">That's ${R.MAX_SECRETS}, as many as you can hold.</p>` : `<form class="fr-add fr-add-2" data-form="secret">
        <label class="fr-vh" for="sc-who">Who it's about</label><input id="sc-who" name="t" type="text" maxlength="40" autocomplete="off" placeholder="Who it's about" />
        <label class="fr-vh" for="sc-what">The secret</label><input id="sc-what" name="what" type="text" maxlength="140" autocomplete="off" placeholder="The secret" />
        <button class="button" type="submit">Add</button></form>`}
      <h3 id="bk-d">Debts</h3>
      ${p.debts.length ? `<ul class="fr-minions" aria-labelledby="bk-d">${p.debts.map((x, i) => `<li><span><b>${esc(x)}</b> owes you</span><span class="fr-row"><button class="button" type="button" id="db-s-${i}" data-do="debt-cash" data-i="${i}" data-for="secret" aria-label="Cash ${esc(x)}'s Debt for a secret"${p.secrets.length >= R.MAX_SECRETS ? " disabled" : ""}>For a secret</button><button class="button" type="button" id="db-b-${i}" data-do="debt-cash" data-i="${i}" data-for="back" aria-label="Cash ${esc(x)}'s Debt to back your action">To back you</button></span></li>`).join("")}</ul>` : `<p class="fr-hint">Nobody owes you.</p>`}
      ${p.debts.length >= R.MAX_DEBTS ? "" : `<form class="fr-add" data-form="debt"><label class="fr-vh" for="db-who">Who owes you</label><input id="db-who" name="t" type="text" maxlength="40" autocomplete="off" placeholder="Who owes you" /><button class="button" type="submit">Add</button></form>`}`;
  }
  if (c.arch === "mender") {
    return `${pips(p.well, R.WELL_MAX, `Well ${p.well} of ${R.WELL_MAX}`, " is-gem")}
      <p class="fr-row"><button class="button primary" type="button" id="wl-fill" data-do="well"${p.well >= R.WELL_MAX ? " disabled" : ""}>Someone got hurt, +1</button></p>
      <h3 id="pr-h">Pour, an action</h3>
      <ul class="fr-minions" aria-labelledby="pr-h">${R.POURS.map((x) => `<li><span>${x.name}</span><button class="button" type="button" id="pr-${x.key}" data-do="pour" data-k="${x.key}"${p.well < x.cost ? " disabled" : ""}>Pour ${x.cost}</button></li>`).join("")}</ul>
      ${said()}<p class="fr-hint">A new scene starts the Well on ${R.WELL_START} again.</p>`;
  }
  if (c.arch === "tinker") {
    if (!c.rig.name) return `<p class="fr-hint">Name your Rig under Set up.</p>`;
    return `<p class="fr-note"><b>${esc(c.rig.name)}.</b> ${esc(c.rig.does)}</p>
      ${pips(p.heat, R.HEAT_MAX, `Heat ${p.heat} of ${R.HEAT_MAX}`)}
      ${p.wrecked
        ? `<p class="fs-warn">It's wrecked.</p><p class="fr-row"><button class="button primary" type="button" id="rg-fix" data-do="rig-fix"${pay(c, "mind") ? " disabled" : ""}>Rebuild it, 1 Focus</button></p>`
        : `<p class="fr-row"><button class="button primary" type="button" id="rg-use" data-do="rig-use">Use it, roll the d6</button><button class="button" type="button" id="rg-safe" data-do="rig-use" data-safe="1"${pay(c, "mind") ? " disabled" : ""}>Use it, 1 Focus, no roll</button></p>
          <p class="fr-row"><button class="button" type="button" id="rg-vent" data-do="rig-vent"${p.heat < 1 ? " disabled" : ""}>Vent it to 0</button></p>`}
      ${said()}`;
  }
  if (c.arch === "marshal") {
    return `${p.call ? `<p class="fr-note">The call: <b>${esc(p.call)}</b>. Every action on it gets a shift of 1.</p>
        ${pips(p.callN, R.CALL_CREW, `${p.callN} of ${R.CALL_CREW} people have acted on it`)}
        <p class="fr-row"><button class="button primary" type="button" id="cl-hit" data-do="call-hit"${p.callN >= R.CALL_CREW ? " disabled" : ""}>Someone new acted on it</button><button class="fr-link" type="button" id="cl-off" data-do="call-off">Clear the call</button></p>` : `<p class="fr-hint">No call this round. Calling the play takes an action.</p>`}
      ${said()}
      <form class="fr-add" data-form="call"><label class="fr-vh" for="cl-who">${p.call ? "A new target" : "The target"}</label><input id="cl-who" name="t" type="text" maxlength="60" autocomplete="off" placeholder="${p.call ? "A new target" : "Who or what"}" /><button class="button" type="submit"${p.call && pay(c, "soul") ? " disabled" : ""}>${p.call ? "Move it, 1 Confidence" : "Call it"}</button></form>`;
  }
  if (c.arch === "whisper") {
    return `${p.rumours.length ? `<ul class="fr-minions fr-rich">${p.rumours.map((x, i) => `<li><div><b>${esc(x.who)}</b>${x.what ? ` ${esc(x.what)}` : ""}<br />${pips(x.size, R.RUMOUR_MAX, `Size ${x.size} of ${R.RUMOUR_MAX}`)}</div><span class="fr-row">
        <button class="button" type="button" id="rm-cash-${i}" data-do="rum-cash" data-i="${i}">Cash, a shift of ${x.size}</button>
        ${x.size >= R.RUMOUR_MAX ? `<button class="button" type="button" id="rm-break-${i}" data-do="rum-break" data-i="${i}">Break it</button>` : `<button class="button" type="button" id="rm-grow-${i}" data-do="rum-grow" data-i="${i}"${pay(c, "soul") ? " disabled" : ""}>Grow it, 1 Confidence</button>`}</span></li>`).join("")}</ul>` : `<p class="fr-hint">No rumours going.</p>`}
      ${said()}
      ${p.rumours.length >= R.MAX_RUMOURS ? `<p class="fr-hint">That's ${R.MAX_RUMOURS} going, as many as you can keep.</p>` : `<form class="fr-add fr-add-2" data-form="rumour">
        <label class="fr-vh" for="rm-who">Who it's about</label><input id="rm-who" name="t" type="text" maxlength="40" autocomplete="off" placeholder="Who it's about" />
        <label class="fr-vh" for="rm-what">What's being said</label><input id="rm-what" name="what" type="text" maxlength="140" autocomplete="off" placeholder="What's being said" />
        <button class="button" type="submit">Plant it</button></form>`}
      <p class="fr-hint">A new round or a new scene grows them all by 1.</p>`;
  }
  if (c.arch === "hunter") {
    return `${p.traps.length ? `<ul class="fr-minions fr-rich">${p.traps.map((x, i) => `<li><div>${ui.edit === i ? "" : `<b>${esc(x.t)}</b><br />`}<span class="fr-hint">${x.ready ? "Ready" : "Ready next round"}</span>
        ${ui.edit === i ? `<form class="fr-add" data-form="trap-re" data-i="${i}"><label class="fr-vh" for="tp-re">What sets it off now</label><input id="tp-re" name="t" type="text" maxlength="140" autocomplete="off" value="${esc(x.t)}" /><button class="button" type="submit"${pay(c, "mind") ? " disabled" : ""}>Rewrite, 1 Focus</button></form>` : ""}</div>
        <span class="fr-row">${x.ready ? `<button class="button primary" type="button" id="tp-go-${i}" data-do="trap-go" data-i="${i}">Spring it</button>` : ""}${ui.edit === i ? "" : `<button class="button" type="button" id="tp-ed-${i}" data-do="trap-edit" data-i="${i}">Rewrite</button>`}<button type="button" class="fr-x" data-do="trap-off" data-i="${i}" aria-label="Take the trap off">×</button></span></li>`).join("")}</ul>` : `<p class="fr-hint">No traps set.</p>`}
      ${said()}
      ${p.traps.length >= R.MAX_TRAPS ? `<p class="fr-hint">That's ${R.MAX_TRAPS} set, as many as you can have.</p>` : `<form class="fr-add" data-form="trap"><label class="fr-vh" for="tp-new">What sets it off</label><input id="tp-new" name="t" type="text" maxlength="140" autocomplete="off" placeholder="When the captain draws" /><button class="button" type="submit">Set it</button></form>`}`;
  }
  if (c.arch === "bard") {
    return `<p><label class="fs-f" for="bd-hero">Your hero this round</label><input id="bd-hero" data-play="hero" type="text" maxlength="40" autocomplete="off" value="${esc(p.hero)}" placeholder="A friend's name" /></p>
      <p class="fr-row"><button class="fr-link" type="button" id="bd-swap" data-do="hero-pay"${pay(c, "soul") ? " disabled" : ""}>Changed it mid-round, pay 1 Confidence</button></p>
      ${pips(p.verses, R.VERSES, `${p.verses} of ${R.VERSES} Verses`, " is-gem")}
      <p class="fr-row"><button class="button primary" type="button" id="vs-gain" data-do="verse"${p.verses >= R.VERSES ? " disabled" : ""}>My hero won, +1 Verse</button></p>
      <p class="fr-row"><button class="button" type="button" id="vs-tie" data-do="verse-use" data-for="tie"${p.verses < 1 ? " disabled" : ""}>Tie die up 2 sizes, 1</button><button class="button" type="button" id="vs-calm" data-do="verse-use" data-for="calm"${p.verses < 1 ? " disabled" : ""}>Clear Afraid or Shaken, 1</button><button class="button" type="button" id="vs-ballad" data-do="ballad"${p.verses < R.VERSES ? " disabled" : ""}>The Ballad, all ${R.VERSES}</button></p>
      ${said()}`;
  }
  if (c.arch === "scholar") {
    return `${p.studies.length ? `<ul class="fr-minions fr-rich">${p.studies.map((x, i) => `<li><div><b>${esc(x.what)}</b><br />${pips(x.pages, R.PAGES, `${x.pages} of ${R.PAGES} pages`)}</div><span class="fr-row">
        <button class="button" type="button" id="st-use-${i}" data-do="page-use" data-i="${i}"${x.pages < 1 ? " disabled" : ""}>A shift of 1, 1 page</button>
        ${x.pages >= R.PAGES ? `<button class="button primary" type="button" id="st-weak-${i}" data-do="weak" data-i="${i}">Its weak point</button>` : `<button class="button" type="button" id="st-add-${i}" data-do="page-add" data-i="${i}">Studied it, +1 page</button>`}
        <button type="button" class="fr-x" data-do="study-off" data-i="${i}" aria-label="Take off ${esc(x.what)}">×</button></span></li>`).join("")}</ul>` : `<p class="fr-hint">Nothing studied yet.</p>`}
      ${said()}
      ${p.studies.length >= R.MAX_STUDIES ? `<p class="fr-hint">That's ${R.MAX_STUDIES} studies, as many as you can keep.</p>` : `<form class="fr-add" data-form="study"><label class="fr-vh" for="st-new">What you're studying</label><input id="st-new" name="t" type="text" maxlength="60" autocomplete="off" placeholder="The harbour golem" /><button class="button" type="submit">Study it</button></form>`}`;
  }
  return "";
}

// What an archetype needs written before play: a Shifter's forms and a Tinker's Rig.
function formsHtml(c) {
  return `<div class="fr-forms">
    <p>Each form has up to ${R.FORM_PERMS} permissions, in the order you grow into them.</p>
    ${c.forms.map((f, i) => `<div class="fr-group card"><div class="fr-group-h"><h4 id="fm-h-${i}">${esc(f.name)}</h4><button type="button" class="fr-x" data-do="form-off" data-i="${i}" aria-label="Take off ${esc(f.name)}">×</button></div>
      ${f.perms.length ? `<ol class="fr-formperms">${f.perms.map((x, j) => `<li><span><i>${esc(x.t)}</i>, ${x.s}</span><button type="button" class="fr-x" data-do="fperm-off" data-i="${i}" data-j="${j}" aria-label="Take off ${esc(x.t)}">×</button></li>`).join("")}</ol>` : ""}
      ${f.perms.length >= R.FORM_PERMS ? "" : `<form class="fr-add fr-add-2" data-form="fperm" data-i="${i}">
        <label class="fr-vh" for="fp-t-${i}">A permission ${esc(f.name)} gives</label><input id="fp-t-${i}" name="t" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" placeholder="What this form can do" />
        <label class="fr-vh" for="fp-s-${i}">Its skill</label><select id="fp-s-${i}" name="s">${R.SKILLS.map((k) => `<option>${k}</option>`).join("")}</select>
        <button class="button" type="submit">Add</button></form>`}
    </div>`).join("")}
    ${c.forms.length >= R.MAX_FORMS ? `<p class="fr-hint">That's ${R.MAX_FORMS} forms, as many as the sheet holds.</p>` : `<form class="fr-add" data-form="form"><label class="fr-vh" for="fm-new">A new form's name</label><input id="fm-new" name="t" type="text" maxlength="30" autocomplete="off" placeholder="A wolf, a storm crow" /><button class="button" type="submit">Add a form</button></form>`}</div>`;
}
function setUp(c) {
  if (c.arch === "shifter") return formsHtml(c);
  if (c.arch === "tinker") {
    return `<div class="fs-grid2">
      <p><label class="fs-f" for="rg-name">Your Rig's name</label><input id="rg-name" data-rig="name" type="text" maxlength="40" autocomplete="off" value="${esc(c.rig.name)}" placeholder="The Kettle" /></p>
      <p><label class="fs-f" for="rg-does">What it does</label><input id="rg-does" data-rig="does" type="text" maxlength="140" autocomplete="off" value="${esc(c.rig.does)}" placeholder="A smoke kettle that blinds a room" /></p></div>`;
  }
  return "";
}

// Every archetype as a card to pick from. Spellcasters wait on how magic works in Abnu.
function archPicker(c) {
  return `<ul class="fs-archs">${R.ARCHETYPES.map((a) => `<li class="${c.arch === a.key ? "is-on" : ""}"><h3 id="ap-${a.key}">${a.name}</h3><p>${esc(a.line)}</p>
    <button class="button${c.arch === a.key ? "" : " primary"}" type="button" id="ap-go-${a.key}" data-do="pick-arch" data-k="${a.key}" aria-describedby="ap-${a.key}"${c.arch === a.key ? " disabled" : ""}>${c.arch === a.key ? "Yours" : "Pick"}</button></li>`).join("")}</ul>
    <p class="fr-hint fs-tight">The spellcasters come once it's settled how magic works in Abnu.</p>`;
}
function archView(c) {
  const arch = R.archOf(c.arch);
  if (!arch) return `${head("ar-h", "Pick an archetype", "It's what makes your character play differently from everyone else's. Each one has its own track, and only you need to know how it works.")}${archPicker(c)}`;
  const setup = setUp(c);
  return `${head("ar-h", arch.name, esc(arch.line))}
    <div class="fs-cols2">
      <section class="fs-card fs-arch" aria-label="Your ${esc(arch.name)} track">${archPanel(c)}</section>
      <div>
        <section class="fs-card" aria-labelledby="hw-h"><h3 id="hw-h">How it works</h3><ul class="fs-how">${arch.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></section>
        ${setup ? `<section class="fs-card" aria-labelledby="su-h"><h3 id="su-h">Set up</h3>${setup}</section>` : ""}
      </div>
    </div>
    <details class="fs-card fs-more"${ui.change ? " open" : ""}><summary>Change archetype</summary>${archPicker(c)}</details>`;
}

/* Sheet: what you play from. The round on top, then Body, Mind and Soul, each skill with its permissions written under it. */
function roundCard(c) {
  const p = c.play;
  const n = R.ACTIONS + p.extra;
  const held = p.conds.length;
  return `<section class="fs-card fs-round" aria-labelledby="rd-h">
    <div class="fs-card-h"><h3 id="rd-h" class="fs-with-i">This round ${ib("Actions", "an action")}</h3><p class="fr-row fs-roundb"><button class="button" type="button" id="b-round" data-do="round">New round</button><button class="button" type="button" id="b-scene" data-do="scene">End scene</button></p></div>${tip("Actions")}
    <div class="fs-roundg">
      <div><p class="fs-f">Actions <span class="fr-hint">tap one when it's used</span></p>
      <p class="fs-dots" role="group" aria-label="Actions this round">${Array.from({ length: n }, (_, k) => `<button type="button" class="fs-dot${k < p.acts ? " is-used" : ""}" id="act-${k}" data-do="act" data-k="${k}" aria-pressed="${k < p.acts}" aria-label="Action ${k + 1}${k < p.acts ? ", used" : ""}">${k + 1}</button>`).join("")}<button class="fr-link" type="button" id="b-extra" data-do="extra">+ an extra one</button></p></div>
      <div><p class="fs-f fs-with-i">Conditions <span class="fr-hint">${held} of ${R.CARRY}</span> ${ib("Conditions")}</p>${tip("Conditions")}
      <p class="fs-chips">${R.CONDITIONS.map((k) => `<button type="button" class="fs-chip${p.conds.includes(k.key) ? " is-on" : ""}" id="cd-${k.key}" aria-pressed="${p.conds.includes(k.key)}" data-do="cond" data-k="${k.key}">${k.name}</button>`).join("")}</p></div>
    </div>
    ${held ? `<ul class="fs-effects" aria-label="What your conditions do">${R.CONDITIONS.filter((k) => p.conds.includes(k.key)).map((k) => `<li><b>${k.name}</b> ${esc(k.does)}</li>`).join("")}</ul>` : ""}
    ${held > R.CARRY ? `<p class="fs-warn" role="status">That's ${held} conditions. You're out of the scene.</p>` : held === R.CARRY ? `<p class="fs-warn">You're carrying ${R.CARRY}. One more takes you out of the scene.</p>` : ""}
  </section>`;
}
// One group: its pool up top, then its three skills, each with what it's allowed to do under it.
function groupCard(c, g) {
  const max = R.poolMax(c, g.key);
  const now = c.play.pools[g.key];
  return `<section class="fs-gcard is-${g.key}" aria-labelledby="gp-${g.key}">
    <div class="fs-gtop"><h3 id="gp-${g.key}">${g.name}</h3>${ib(g.name)}</div>${tip(g.name)}
    <div class="fs-pool${now < max ? " is-down" : ""}">
      <div class="fs-pool-h"><h4 id="pl-${g.key}">${g.pool}</h4>${ib(g.pool)}</div>
      <p class="fs-big" aria-live="polite"><b>${now}</b><span> / ${max}</span></p>
      <div class="fs-meter" aria-hidden="true"><i style="width:${max ? (now / max) * 100 : 0}%"></i></div>
      <p class="fs-two"><button class="fr-sq" type="button" id="pd-${g.key}" data-do="pool" data-g="${g.key}" data-n="-1" aria-label="Spend 1 ${g.pool}"${now < 1 ? " disabled" : ""}>−</button><button class="fr-sq" type="button" id="pu-${g.key}" data-do="pool" data-g="${g.key}" data-n="1" aria-label="Get 1 ${g.pool} back"${now >= max ? " disabled" : ""}>+</button></p>
      ${tip(g.pool)}
    </div>
    <ul class="fs-sklist">${g.skills.map((s) => {
      const id = slug(s);
      const own = c.perms[s];
      const formed = R.formPerms(c).filter((x) => x.s === s);
      return `<li class="fs-skill">
        <button type="button" class="fs-skh" data-do="to-roll" data-s="${s}" aria-label="${s} ${R.levelOf(c, s)}, roll it"><span class="fs-lv">${R.levelOf(c, s)}</span><span class="fs-skn" id="sk-${id}">${s}</span><span class="fs-go" aria-hidden="true">Roll</span></button>
        ${own.length || formed.length ? `<ul class="fs-perms" aria-label="What ${s} lets you do">${own.map((t) => `<li>${esc(t)}</li>`).join("")}${formed.map((x) => `<li class="is-form">${esc(x.t)} <span class="fr-hint">from your form</span></li>`).join("")}</ul>` : `<p class="fs-none">No permissions. Anyone can try it.</p>`}
      </li>`;
    }).join("")}</ul>
  </section>`;
}
function sheetView(c) {
  if (!list.some((x) => x.id === c.id)) {
    return `<section class="fs-card fs-start" aria-labelledby="st-h"><h2 id="st-h">Nobody here yet</h2>
      <p>Write your character on Build first: a name, eight permissions and an archetype. Then this is the sheet you play them from.</p>
      <p class="fs-tight"><a class="button primary" href="#build" id="b-start">Build a character</a></p></section>
      ${bringCard("bs-h")}`;
  }
  return `${head("sh-h", "Sheet", "Your skills and what each one lets you do. Tap a skill to roll it. Actions and conditions are underneath.")}
    ${ui.brought === c.id ? `<p class="fr-note fs-welcome" role="status">${esc(c.name || "They")}'s on the new sheet. Everything the new rules have no place for is in their notes on Gear, and their old sheet's still on <a href="/characters/">Characters</a>, just as it was.</p>` : ""}
    ${R.isOut(c) ? `<p class="fr-note is-harm" role="status">That's a fourth condition. You're out of the scene.</p>` : ""}
    <div class="fs-groups">${R.GROUPS.map((g) => groupCard(c, g)).join("")}</div>
    ${roundCard(c)}
    <p class="fr-hint fs-center"><a href="#build">Change permissions on Build</a></p>`;
}

/* Gear: items, secrets and notes, written where you read them */
function listCard(what, title, tipKey, line, items, max, hint, placeholder) {
  return `<section class="fs-card" aria-labelledby="${what}-h">
    <h3 id="${what}-h" class="fs-with-i">${title} ${ib(tipKey, title.toLowerCase())}</h3>${tip(tipKey)}
    <p class="fr-hint">${line}</p>
    ${items.length ? `<ul class="fs-list">${items.map((t, i) => `<li><span>${esc(t)}</span><button type="button" class="fr-x" data-do="${what}-off" data-i="${i}" aria-label="Take off ${esc(t)}">×</button></li>`).join("")}</ul>` : `<p class="fr-hint">Nothing yet.</p>`}
    ${items.length >= max ? `<p class="fr-hint fs-tight">That's ${max}, as many as the sheet holds.</p>` : `<form class="fs-add fs-add-1" data-form="${what}">
      <label class="fr-vh" for="in-${what}">${hint}</label>
      <input id="in-${what}" name="t" type="text" maxlength="${what === "item" ? R.MAX_TEXT : 140}" autocomplete="off" placeholder="${placeholder}" />
      <button class="button" type="submit">Add</button>
    </form>`}
  </section>`;
}
function gearView(c) {
  return `${head("gr-h", "Gear", "What you carry, what you know about people, and anything else worth writing down.")}
    <div class="fs-cols2">
      <div>
        ${listCard("item", "Items", "Items", "An item that fits steps up your tie die, same as a permission. It never adds to a skill.", c.items, R.MAX_ITEMS, "An item", "A good sword, a forged pass")}
        ${listCard("want", "Secrets and hidden wants", "Secrets", "What you've learnt about people. Each one works as a shift against them.", c.wants, R.MAX_WANTS, "A secret or a hidden want", "The captain owes the Steward money")}
      </div>
      <section class="fs-card" aria-labelledby="nt-h"><h3 id="nt-h">Notes</h3>
        <label class="fr-vh" for="f-notes">Notes</label>
        <textarea id="f-notes" data-field="notes" rows="10" maxlength="2000" placeholder="Allies, debts, names, anything else.">${esc(c.play.notes)}</textarea>
      </section>
    </div>`;
}

/* Build: writing them */
function charBar(c) {
  const kept = list.some((x) => x.id === c.id);
  return `<section class="fs-card fs-bar" aria-labelledby="ch-h">
    <h3 id="ch-h">Your characters</h3>
    <p class="fr-row"><button class="button" type="button" id="b-new" data-do="new">New character</button><button class="button fs-bad" type="button" id="b-del" data-do="del-ask"${kept ? "" : " disabled"}>Delete</button></p>
    ${ui.confirm ? `<div class="fs-confirm" role="group" aria-labelledby="del-q"><p id="del-q">Delete ${esc(c.name || "this character")} for good?</p><p class="fr-row"><button class="button fs-danger" type="button" id="del-yes" data-do="del-yes">Delete it</button><button class="button" type="button" id="del-no" data-do="del-no">Keep them</button></p></div>` : ""}
    ${ui.undo ? `<p class="fr-note" role="status">${esc(ui.undo.name || "That character")} is gone. <button class="fr-link" type="button" id="b-undo" data-do="undelete">Put them back</button></p>` : ""}
    <p class="fr-row fs-gap"><button class="button" type="button" id="b-file" data-do="to-file">Save to file</button><button class="button" type="button" id="b-load" data-do="from-file">Load from file</button></p>
    <input id="file-in" type="file" accept=".json,application/json" hidden />
    <p class="fs-msg" id="fs-msg" role="status">${esc(ui.msg)}</p>
    <details class="fs-paste"${ui.paste ? " open" : ""}><summary>Or paste a saved sheet</summary>
      <label class="fr-vh" for="paste-in">A saved sheet, as text</label>
      <textarea id="paste-in" rows="4" placeholder="Paste the text from a saved sheet here">${esc(ui.pasted || "")}</textarea>
      <p class="fr-row fs-gap"><button class="button" type="button" id="b-paste" data-do="paste">Load it</button><button class="button" type="button" id="b-copy" data-do="copy">Copy this sheet as text</button></p>
    </details>
    <p class="fr-hint fs-tight">Every change saves on this phone by itself. Save to file gives you a copy to keep or send to someone, and Load from file brings one back in as a new character.</p>
  </section>`;
}
function whoCard(c) {
  return `<section class="fs-card" aria-labelledby="who-h"><h3 id="who-h">Who they are</h3><div class="fs-grid2">
      <p><label class="fs-f" for="f-name">Character name</label><input id="f-name" data-field="name" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" value="${esc(c.name)}" /></p>
      <p><label class="fs-f" for="f-player">Player</label><input id="f-player" data-field="player" type="text" maxlength="40" autocomplete="off" value="${esc(c.player)}" /></p>
      <p><label class="fs-f" for="f-concept">Who they are, in a line</label><input id="f-concept" data-field="concept" type="text" maxlength="140" autocomplete="off" value="${esc(c.concept)}" placeholder="A retired duellist who owes the wrong people" /></p>
      <p><label class="fs-f" for="f-arch">Archetype</label><select id="f-arch"><option value="">Pick one</option>${R.ARCHETYPES.map((a) => `<option value="${a.key}"${c.arch === a.key ? " selected" : ""}>${a.name}</option>`).join("")}</select></p>
    </div>
    ${R.archOf(c.arch) ? `<p class="fr-hint fs-tight">${esc(R.archOf(c.arch).line)} <a href="#arch">More on the Archetype tab</a></p>` : `<p class="fr-hint fs-tight">Not sure? <a href="#arch">See them all side by side</a></p>`}
  </section>`;
}
function skillRow(c, s) {
  const perms = c.perms[s];
  const full = perms.length >= R.MAX_LEVEL - R.BASE;
  const id = slug(s);
  const open = ui.ideas === s;
  const ideas = R.IDEAS[s].filter((t) => !perms.some((p) => p.toLowerCase() === t.toLowerCase()));
  return `<div class="fs-skill is-build${R.ownLevel(c, s) > R.START_LEVEL ? " is-over" : ""}">
      <div class="fs-sk"><span class="fs-lv"><span class="fr-vh">Level </span>${R.ownLevel(c, s)}</span><h4 id="sk-${id}">${s}</h4>${ib(s)}</div>${tip(s)}
      ${perms.length ? `<ul class="fs-perms is-edit" aria-labelledby="sk-${id}">${perms.map((p, i) => `<li><span>${esc(p)}</span><button type="button" class="fr-x" data-do="perm-off" data-s="${s}" data-i="${i}" aria-label="Take off ${esc(p)}">×</button></li>`).join("")}</ul>` : ""}
      ${full ? `<p class="fr-hint fs-tight">That's as high as it goes.</p>` : `<form class="fs-add" data-form="perm" data-s="${s}">
        <label class="fr-vh" for="in-${id}">A permission under ${s}</label>
        <input id="in-${id}" name="t" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" placeholder="Add a permission" />
        <button class="button" type="submit">Add</button>
        <button class="button" type="button" id="ib-${id}" data-do="ideas" data-s="${s}" aria-expanded="${open}">Ideas</button>
      </form>
      ${open ? `<div class="fr-ideas">${ideas.map((t) => `<button type="button" class="fr-chip" data-do="idea" data-s="${s}" data-t="${esc(t)}">${esc(t)}</button>`).join("") || `<span class="fr-hint">You've used them all.</span>`}</div>` : ""}`}
    </div>`;
}
function skillsCard(c) {
  const n = R.permCount(c);
  return `<section class="fs-card" aria-labelledby="sk-h">
    <h3 id="sk-h" class="fs-with-i">Permissions ${ib("Permissions", "a permission")}</h3>${tip("Permissions")}
    <p class="fr-hint">Every skill starts at 1 and each permission you write under it adds 1. Nothing above ${R.START_LEVEL} when you make your character.</p>
    <p class="fr-count" id="fr-count"><b>${n}</b> of ${R.START_PERMS} permissions written.</p>
    <div class="fs-groups">${R.GROUPS.map((g) => `<div class="fs-gcard is-${g.key}">
      <div class="fs-gtop"><h4>${g.name}</h4><span class="fs-of">${g.pool} ${R.poolMax(c, g.key)}</span></div>
      ${g.skills.map((s) => skillRow(c, s)).join("")}
    </div>`).join("")}</div>
  </section>`;
}
function buildView(c) {
  const todo = R.checks(c);
  return `${head("bd-h", "Build", "Write who they are, what they can do and which archetype they play.")}
    ${todo.length ? `<section class="fs-card fs-todo" aria-labelledby="td-h"><h3 id="td-h">Before you play</h3><ul>${todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}
    ${whoCard(c)}
    ${skillsCard(c)}
    <p class="fs-done"><a class="button primary" href="#sheet" id="b-done">Play them</a></p>
    ${charBar(c)}
    ${bringCard()}`;
}

/* Roll: a clash, a group's level, and any die */
// What's on your sheet that could fit a roll on this skill: its permissions, a form's, and your items.
function fitsFor(c, s) {
  if (!s) return [];
  return [...c.perms[s].map((x) => ["p", x]), ...R.formPerms(c).filter((x) => x.s === s).map((x) => ["f", x.t]), ...c.items.map((x) => ["i", x])];
}
const num = (v, lo = 0, hi = 99) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

function clashOut(c) {
  const r = ui.clash.res;
  if (!r) return "";
  const face = (d, v, win, who) => `<div class="fs-die${win ? " is-win" : ""}"><div class="fs-face">${v}</div><p class="fr-hint">${who} · d${d}</p></div>`;
  let out = r.dice ? `<div class="fs-dice${r.fresh ? " is-rolling" : ""}">${face(r.myD, r.a, r.won, "You")}${face(r.thD, r.b, !r.won, "Them")}</div>` : "";
  out += `<p class="fs-verdict">${esc(r.text)}</p>`;
  if (r.double) out += `<p class="fr-hint fs-center"><span class="fs-trial">Trial</span>The defender holds on a double tie.</p>`;
  if (r.cost) {
    const g = r.pool && R.GROUPS.find((x) => x.key === r.pool);
    out += `<div class="fs-warn"><p>Pay ${r.cost} ${g ? g.pool : "from that pool"}, or take the condition.</p>
      ${r.done ? `<p role="status"><b>${esc(r.done)}</b></p>` : `<p class="fr-row">${g ? `<button class="button" type="button" id="c-pay" data-do="c-pay"${c.play.pools[g.key] < r.cost ? " disabled" : ""}>Pay ${r.cost} ${g.pool}</button>` : ""}${R.CONDITIONS.filter((k) => k.key !== "exposed").map((k) => `<button class="button" type="button" id="c-take-${k.key}" data-do="c-take" data-k="${k.key}"${c.play.conds.includes(k.key) ? " disabled" : ""}>Take ${k.name}</button>`).join("")}</p>`}</div>`;
  }
  return out;
}

function rollView(c) {
  const k = ui.clash;
  const skill = R.SKILLS.includes(k.skill) ? k.skill : "";
  const things = fitsFor(c, skill);
  const steps = things.filter(([t, x]) => k.fits.includes(t + x)).length;
  const lv = k.lv === "" ? (skill ? R.levelOf(c, skill) : 1) : k.lv;
  const me = c.play.conds.includes("exposed");
  return `${head("rl-h", "Roll", "Higher number wins outright. Only a tie gets rolled.")}
    <section class="fs-card" aria-labelledby="cl-h">
      <h3 id="cl-h">Clash</h3>
      <p class="fs-seg" role="group" aria-label="Which side you're on"><button type="button" id="c-att" data-do="c-role" data-v="att" aria-pressed="${k.role === "att"}">I'm attacking</button><button type="button" id="c-def" data-do="c-role" data-v="def" aria-pressed="${k.role === "def"}">I'm defending</button></p>
      <div class="fs-grid2">
        <div class="fs-side is-me">
          <h4>You</h4>
          <p><label class="fs-f" for="c-skill">Skill</label><select id="c-skill"><option value="">Pick a skill</option>${R.SKILLS.map((s) => `<option value="${s}"${s === skill ? " selected" : ""}>${s} ${R.levelOf(c, s)}</option>`).join("")}</select></p>
          <p><label class="fs-f" for="c-lv">Level</label><input id="c-lv" data-clash="lv" type="number" inputmode="numeric" min="0" max="99" value="${esc(lv)}" /></p>
          <p><label class="fs-f" for="c-help">Helpers add</label><input id="c-help" data-clash="help" type="number" inputmode="numeric" min="0" max="99" value="${esc(k.help)}" /></p>
          ${skill ? (things.length ? `<p class="fs-f" id="c-fits-h">What fits steps your tie die up</p><p class="fs-chips" role="group" aria-labelledby="c-fits-h">${things.map(([t, x], i) => `<button class="fr-chip${k.fits.includes(t + x) ? " is-on" : ""}" type="button" id="cf-${i}" aria-pressed="${k.fits.includes(t + x)}" data-do="c-fit" data-k="${esc(t + x)}">${esc(x)}</button>`).join("")}</p>` : `<p class="fr-hint">Nothing under ${skill} and no items, so it's a d4.</p>`) : ""}
          <p class="fr-count">Your tie die <b>d${R.tieDie(steps)}</b></p>
          ${me ? `<p class="fr-hint">You're Exposed, so you lose any tie.</p>` : ""}
        </div>
        <div class="fs-side">
          <h4>Them</h4>
          <p><label class="fs-f" for="c-their">Level, with potential added</label><input id="c-their" data-clash="their" type="number" inputmode="numeric" min="0" max="99" value="${esc(k.their)}" /></p>
          <p><label class="fs-f" for="c-tsteps">Their steps</label><input id="c-tsteps" data-clash="tsteps" type="number" inputmode="numeric" min="0" max="8" value="${esc(k.tsteps)}" /></p>
          <p class="fs-check"><input id="c-texp" data-clash="texp" type="checkbox"${k.texp ? " checked" : ""} /><label for="c-texp">They're Exposed</label></p>
        </div>
      </div>
      <p><button class="button primary fs-wide" type="button" id="c-go" data-do="c-go">Compare</button></p>
      <div id="c-out" aria-live="polite">${clashOut(c)}</div>
    </section>

    <section class="fs-card" aria-labelledby="gq-h">
      <h3 id="gq-h">Group level</h3>
      <p class="fr-hint">Highest level in the group, plus 1 for every 5 potential among the rest.</p>
      <div class="fs-grid2">
        <p><label class="fs-f" for="g-lead">Highest level</label><input id="g-lead" data-group="lead" type="number" inputmode="numeric" min="0" max="99" value="${esc(ui.lead)}" /></p>
        <p><label class="fs-f" for="g-pot">Potential of everyone else, added up</label><input id="g-pot" data-group="pot" type="number" inputmode="numeric" min="0" max="999" value="${esc(ui.pot)}" /></p>
      </div>
      <p class="fs-verdict" id="g-out" aria-live="polite">${groupLine()}</p>
    </section>

    <section class="fs-card" aria-labelledby="fd-h">
      <h3 id="fd-h">Just roll a die</h3>
      <p class="fs-roller">${R.TIE_DICE.map((d) => `<button class="button" type="button" id="fd-${d}" data-do="free" data-d="${d}">d${d}</button>`).join("")}</p>
      <p class="fs-verdict" id="fd-out" role="status">${ui.free ? `${ui.free.n} <span class="fr-hint">on a d${ui.free.d}</span>` : ""}</p>
    </section>`;
}
const groupLine = () => `Acts at ${num(ui.lead) + Math.floor(num(ui.pot, 0, 999) / 5)}`;

// Higher wins outright. On a tie, an Exposed side loses; if neither or both are, the tie dice decide, and the defender holds on a double tie.
function clash(c) {
  const k = ui.clash;
  const skill = R.SKILLS.includes(k.skill) ? k.skill : "";
  const steps = fitsFor(c, skill).filter(([t, x]) => k.fits.includes(t + x)).length;
  const me = num(k.lv === "" ? (skill ? R.levelOf(c, skill) : 1) : k.lv) + num(k.help);
  const th = num(k.their);
  const def = k.role === "def";
  const meExp = c.play.conds.includes("exposed");
  const pool = skill ? R.groupOf(skill).key : "";
  let r;
  if (me !== th) r = { won: me > th, text: `${me} against ${th}. ${me > th ? "You win outright." : "They win."}` };
  else if (meExp !== k.texp) r = { won: k.texp, text: `A tie at ${me}, but ${meExp ? "you're" : "they're"} Exposed. ${k.texp ? "You win." : "They win."}` };
  else {
    const myD = R.tieDie(steps);
    const thD = R.tieDie(num(k.tsteps, 0, 8));
    const a = roll(myD);
    const b = roll(thD);
    const won = a > b || (a === b && def);
    r = { won, dice: true, fresh: true, myD, thD, a, b, double: a === b, text: `${a === b ? "The dice tie too, so the defender holds. " : ""}${won ? "You win the tie." : "They win the tie."}` };
  }
  if (!r.won && def && th > me) Object.assign(r, { cost: th - me, pool });
  ui.clash.res = r;
}

/* The rules to hand, in Mo's sheet's words, one part at a time */
const trial = `<span class="fs-trial">Trial</span>`;
const RULES = [
  ["roll", "The roll", () => `<p>Compare your skill level with what you're up against. The higher number wins outright, no roll.</p>
      <p class="fs-ex">Vesk sneaks past a guard. His Guile 3 beats the guard's Notice 2, so he's past.</p>
      <p>On equal numbers, both sides roll a tie die and high wins. Everyone starts on a d4, and each permission or item that fits steps your die up one size.</p>
      <p class="fs-ladder">${R.TIE_DICE.map((d) => `<span>d${d}</span>`).join("")}</p>
      <p class="fs-ex">Bram's Fight 3 meets a bandit's Fight 3. Bram has Soldier under Fight and he's carrying a good sword, so he rolls a d8. The bandit rolls a d4.</p>
      <p>A d12 beats a d8 about 6 times in 10, so stacking gives you an edge rather than a sure thing.</p>
      <p>${trial}If the tie dice tie as well, the defender holds.</p>`],
  ["round", "A round", () => `<p>Each player gets 3 actions a round. The GM telegraphs first, showing what's coming, then players spend actions to answer it.</p>
      <p>${trial}A telegraph shows who's targeted, how, and which condition it causes, but not always how strong it is.</p>
      <p>${trial}An action is Attack, Defend or Shift. A shift moves one number up or down by 1 before you compare.</p>`],
  ["groups", "Helping and groups", () => `<p>Players helping on one action add their levels together.</p>
      <p class="fs-ex">A dragon breathes on the crew. Isolde (Endure 3), Dorrie (2) and Ash (4) defend together at 9.</p>
      <p>Every creature and challenge has a level and a potential. A group acts at its highest level, plus 1 for every 5 potential among the rest of them.</p>
      <p class="fs-ex">A goblin is level 1, potential 1. A cyclops is level 3, potential 5. A dragon is level 10, potential 10. Two cyclopes act at 4, a cyclops with five goblins acts at 4, and two dragons act at 12.</p>`],
  ["pools", "Pools and hits", () => `<p>Stamina is your Body skills added up, Focus is your Mind skills, Confidence is your Soul skills. Spending never lowers a skill, so getting hurt doesn't make you worse at things.</p>
      <p>When an attack beats your defence, pay the difference from that pool or take the condition.</p>
      <p class="fs-ex">A dragon's 10 against Isolde's Endure 3 costs her 7 Stamina. With Dorrie and Ash defending alongside her at 9, it costs 1.</p>
      <p>${trial}Pools refill when the scene ends.</p>
      <p>${trial}Bosses pay the same way so one hit doesn't drop them. Ordinary enemies are out once they're beaten.</p>`],
  ["conds", "Conditions", () => `<ul class="fs-how">${R.CONDITIONS.map((k) => `<li><b>${k.name}:</b> ${esc(k.does)}</li>`).join("")}</ul>
      <p>Costs stack with each other and with whatever the enemy or the place is doing, so a task can cost 3 or more just to have a go. You can carry ${R.CARRY} conditions, and a 4th takes you out of the scene.</p>
      <p>${trial}One cost is 1 point from the pool you're using.</p>`],
  ["making", "Making a character", () => `<p>Every skill starts at 1. Write permissions straight under your skills. A permission is a job or a training. It adds 1 to that skill and lets you do that thing. Nothing above ${R.START_LEVEL} when you make your character, and skills top out at ${R.MAX_LEVEL}. Then pick an archetype. No points to buy and no packages to pick.</p>
      <p class="fs-ex">A Thief under Guile can pick locks. A Liar under Guile can't, but they'll talk their way past the guard who has the key.</p>
      <p>${trial}Take ${R.START_PERMS === 8 ? "eight" : R.START_PERMS} permissions in total.</p>`],
  ["items", "Items and people", () => `<p>An item that fits steps up your tie die, same as a permission.</p>
      <p>${trial}Ordinary gear lets you attempt things. Armour or a shield can be broken to cancel a condition. Rare named items carry a permission of their own. Gear never adds flat levels.</p>
      <p>In social scenes, secrets and hidden wants are your weapons. Learning one works as a shift. Allies are never spent like a resource.</p>`],
  ["archs", "Archetypes", () => {
    const a = R.archOf(ui.ruleArch) || R.ARCHETYPES[0];
    return `<p class="fs-chips" role="group" aria-label="Which archetype">${R.ARCHETYPES.map((x) => `<button type="button" class="fr-chip${x.key === a.key ? " is-on" : ""}" id="ra-${x.key}" data-do="rule-arch" data-k="${x.key}" aria-pressed="${x.key === a.key}">${x.name}</button>`).join("")}</p>
      <h4>${a.name}</h4><p>${esc(a.line)}</p><ul class="fs-how">${a.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>`;
  }],
  ["open", "Still open", () => `<p>The GM makes a call on the night for these and notes how it went: when conditions clear, when a Seer's tokens come back, how you get a skill to 4, what a shift can target and how long it lasts, the Summoner's Confidence minions and prices past fodder, how magic works in Abnu, and whether scenes outside fights use rounds.</p>`],
];
function rulesView() {
  const r = RULES.find(([k]) => k === ui.rule) || RULES[0];
  return `${head("ru-h", "Rules", `You're as good as your sheet says. The dice never decide whether you're competent. Rules marked ${trial}aren't locked in yet, so play them as written and see how they go.`)}
    <div class="fs-rules">
      <nav class="fs-subnav" aria-label="Parts of the rules"><ul>${RULES.map(([k, t]) => `<li><button type="button" id="ru-${k}" data-do="rule" data-k="${k}" aria-current="${k === r[0] ? "true" : "false"}">${t}</button></li>`).join("")}</ul></nav>
      <section class="fs-card fs-rule" aria-labelledby="rp-h"><h3 id="rp-h">${r[1]}</h3>${r[2]()}</section>
    </div>`;
}

/* What a tap does */
/* Bring: a character from the current rules, checked before it's made */
const HOW = {
  same: (o, n) => `${o} is on the new rules too.`,
  new: (o, n) => `Your ${o} is a ${n} on the new rules.`,
  near: (o, n) => `There's no ${o} on the new rules. ${n} is the closest.`,
};
function bringArch(p) {
  const { old, how } = p.archFrom;
  const now = R.archOf(p.arch);
  const said = how && HOW[how] ? HOW[how](old, R.archOf(B.ARCH_MAP[old][0]).name) : old ? `There's no ${old} on the new rules yet. Pick the one that suits them, or leave it for later.` : "Pick an archetype, or leave it for later.";
  return `<section class="fs-card" aria-labelledby="ba-h"><h3 id="ba-h">Archetype</h3>
    <p>${esc(said)}</p>
    <p><label class="fs-f" for="bring-arch">On the new sheet</label><select id="bring-arch"><option value="">Pick later</option>${R.ARCHETYPES.map((a) => `<option value="${a.key}"${p.arch === a.key ? " selected" : ""}>${a.name}</option>`).join("")}</select></p>
    ${now ? `<p class="fr-hint fs-tight">${esc(now.line)}</p>` : ""}
  </section>`;
}
function bringGroup(p, g, counts) {
  const pool = g.skills.reduce((n, s) => n + R.BASE + (counts[s] || 0), 0);
  return `<section class="fs-gcard is-${g.key}" aria-labelledby="bg-${g.key}">
    <div class="fs-gtop"><h3 id="bg-${g.key}">${g.name}</h3><span class="fs-of">${g.pool} ${pool}</span></div>
    <ul class="fs-sklist">${g.skills.map((s) => {
      const mine = p.perms.map((x, i) => ({ ...x, i })).filter((x) => x.skill === s);
      const lv = R.BASE + mine.length;
      return `<li class="fs-skill">
        <div class="fs-skh is-still"><span class="fs-lv">${lv}</span><span class="fs-skn" id="bk-${slug(s)}">${s}</span></div>
        ${mine.length ? `<ul class="fs-perms fb-perms" aria-labelledby="bk-${slug(s)}">${mine.map((x) => `<li><span class="fb-t">${esc(x.text)}${x.root && R.groupOf(s).name !== x.root ? ` <span class="fb-was">was ${esc(x.root)}</span>` : ""}</span>
          <label class="fr-vh" for="mv-${x.i}">Move ${esc(x.text)} to another skill</label>
          <select class="fb-move" id="mv-${x.i}" data-i="${x.i}">${R.GROUPS.map((h) => `<optgroup label="${h.name}">${h.skills.map((k) => `<option value="${k}"${k === s ? " selected" : ""}${k !== s && (counts[k] || 0) >= R.MAX_LEVEL - R.BASE ? " disabled" : ""}>${k}</option>`).join("")}</optgroup>`).join("")}</select></li>`).join("")}</ul>` : `<p class="fs-none">Nothing here yet.</p>`}
      </li>`;
    }).join("")}</ul>
  </section>`;
}
function bringView(p) {
  const counts = B.countsOf(p);
  const n = p.perms.filter((x) => x.skill).length;
  const left = p.perms.filter((x) => !x.skill);
  const over = R.SKILLS.filter((s) => R.BASE + (counts[s] || 0) > R.START_LEVEL);
  const twin = list.some((x) => x.name && x.name.toLowerCase() === p.name.toLowerCase());
  const notes = B.notesOf(p);
  const name = esc(p.name || "them");
  return `<div class="fs-band fb-band">
    <div class="fs-crest" aria-hidden="true">${esc((p.name.trim()[0] || "?").toUpperCase())}</div>
    <div class="fs-idt"><p class="fs-kicker">Bringing over from the current rules</p><h1 id="fs-who">${esc(p.name || "Your character")}</h1>${p.concept ? `<p class="fs-sub">${esc(p.concept)}</p>` : ""}</div>
  </div>
  <div class="fs-view fb" id="fs-view" aria-labelledby="fb-h">
    ${head("fb-h", `Here's ${name} on the new sheet`, "Each permission's under the skill it fits best. Move any that's in the wrong place, then bring them over. Their old sheet stays just as it is.")}
    ${twin ? `<p class="fr-note" role="status">There's a ${name} on the new sheet already. This brings another one over beside them.</p>` : ""}
    <p class="fr-count fb-count"><b>${n}</b> ${n === 1 ? "permission" : "permissions"}${n > R.START_PERMS ? `. A new character starts with ${R.START_PERMS}, so the rest are what they've grown` : ""}.${over.length ? ` ${over.join(", ")} ${over.length === 1 ? "is" : "are"} above ${R.START_LEVEL}, and that's fine for someone who's played a while.` : ""}</p>
    <div class="fs-groups">${R.GROUPS.map((g) => bringGroup(p, g, counts)).join("")}</div>
    ${left.length ? `<section class="fs-card" aria-labelledby="bl-h"><h3 id="bl-h">No room for these</h3><p class="fr-hint">Every skill they fit is full, so they go in the notes.</p><ul>${left.map((x) => `<li>${esc(x.full)}</li>`).join("")}</ul></section>` : ""}
    ${bringArch(p)}
    <section class="fs-card" aria-labelledby="bc-h"><h3 id="bc-h">Coming with them</h3>
      ${p.items.length ? `<p class="fs-f">Items</p><p class="fb-chips">${p.items.slice(0, R.MAX_ITEMS).map((x) => `<span class="fr-chip is-still">${esc(x.text)}</span>`).join("")}</p>` : `<p class="fr-hint">No items to bring.</p>`}
      ${notes ? `<p class="fs-f">Into their notes</p><p class="fr-hint fs-tight">${esc(["Their notes", ...p.kept.map((k) => k.head.toLowerCase())].filter((x, i) => i || p.notes.trim()).join(", "))}. The new rules have no place for these yet, so they're kept where you can read them.</p>
      ${B.notesLong(p) ? `<p class="fr-note">That's more than the notes hold, so the end of their own notes is cut. It's all still on their old sheet.</p>` : ""}
      <details class="fb-notes"><summary>Read the notes</summary><pre>${esc(notes)}</pre></details>` : ""}
    </section>
    <p class="fr-row fs-done fb-go"><button class="button primary" type="button" id="bring-go" data-do="bring-go">Bring ${name} over</button><button class="button" type="button" id="bring-no" data-do="bring-no">Not now</button></p>
  </div>`;
}
function bringDone(go) {
  const p = ui.bring;
  // A second tap while the sheet's still drawing does nothing.
  if (go && !p) return;
  ui.bring = null;
  try {
    localStorage.removeItem(B.BRING_KEY);
  } catch (e) {}
  if (!go || !p) {
    location.hash = list.length ? "sheet" : "build";
    return say("Nothing's been brought over.");
  }
  const c = put(B.madeOf(p, newId()));
  switched();
  ui.brought = c.id;
  location.hash = "sheet";
  say(`${c.name || "They"}'s on the new sheet.`);
}

function act(el) {
  const d = el.dataset;
  const c = current();
  const id = el.id;
  const play = (patch) => put({ ...c, play: { ...c.play, ...patch } });
  switch (d.do) {
    case "bring-go":
      return bringDone(true);
    case "bring-no":
      return bringDone(false);
    case "tip":
      ui.tip = ui.tip === d.t ? "" : d.t;
      return draw(id);
    case "to-roll":
      ui.clash = { ...ui.clash, skill: d.s, fits: ui.clash.fits.filter((k) => k[0] === "i"), lv: "", res: null };
      ui.after = "c-skill";
      location.hash = "roll";
      return;
    case "new": {
      draft = R.fresh(newId());
      cur = draft.id;
      switched();
      ui.undo = null;
      ui.msg = "";
      draw("f-name");
      return say("A new character. Give them a name.");
    }
    case "del-ask":
      ui.confirm = true;
      return draw("del-no");
    case "del-no":
      ui.confirm = false;
      return draw("b-del");
    case "del-yes":
      ui.confirm = false;
      ui.undo = c;
      list = list.filter((x) => x.id !== c.id);
      cur = byAt()[0]?.id || "";
      save();
      switched();
      return draw("b-undo");
    case "undelete":
      if (ui.undo) put(ui.undo);
      ui.undo = null;
      switched();
      return draw("pick");
    case "to-file": {
      const name = (c.name.replace(/[^\p{L}\p{N} _.-]/gu, "").trim() || "character") + ".zidara.json";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([R.packed(c)], { type: "application/json" }));
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      ui.msg = `Saved ${name}. Keep it, or send it to someone.`;
      return draw(id);
    }
    case "from-file":
      return document.getElementById("file-in").click();
    case "paste":
      ui.paste = true;
      ui.pasted = document.getElementById("paste-in").value;
      return loadText(ui.pasted, id);
    case "copy": {
      // The text always lands in the box too, since a phone may not let the page copy it.
      const txt = R.packed(c);
      const show = (m) => {
        ui.msg = m;
        ui.paste = true;
        ui.pasted = txt;
        draw(id);
      };
      if (!navigator.clipboard) return show("It's in the box below. Select it and copy it.");
      return navigator.clipboard.writeText(txt).then(() => show("Copied, and it's in the box below too."), () => show("It's in the box below. Select it and copy it."));
    }
    case "pool": {
      const max = R.poolMax(c, d.g);
      play({ pools: { ...c.play.pools, [d.g]: Math.max(0, Math.min(max, c.play.pools[d.g] + Number(d.n))) } });
      draw();
      return refocus(id, `pu-${d.g}`, `pd-${d.g}`);
    }
    case "act": {
      const k = Number(d.k);
      play({ acts: k < c.play.acts ? k : k + 1 });
      return draw(id);
    }
    case "extra":
      play({ extra: Math.min(9, c.play.extra + 1) });
      say("One more action this round.");
      return draw(id);
    case "round":
      put(R.newRound(c));
      ui.drop = [];
      say("New round. Your actions are back.");
      return draw(id);
    case "scene":
      put(R.newScene(c));
      ui.summon.last = null;
      ui.drop = [];
      ui.said = "";
      say("Scene's over. Your pools are full and your actions are back.");
      return draw(id);
    case "cond": {
      const on = c.play.conds.includes(d.k);
      const next = play({ conds: on ? c.play.conds.filter((k) => k !== d.k) : [...c.play.conds, d.k] });
      if (R.isOut(next)) say("That's a fourth condition. You're out of the scene.");
      return draw(id);
    }
    case "perm-off":
      put(R.withPerms(c, { ...c.perms, [d.s]: c.perms[d.s].filter((_, i) => i !== Number(d.i)) }));
      say(`${d.s} is ${R.levelOf(current(), d.s)}.`);
      return draw(`in-${slug(d.s)}`);
    case "ideas":
      ui.ideas = ui.ideas === d.s ? "" : d.s;
      return draw(id);
    case "idea":
      return addPerm(c, d.s, d.t);
    case "item-off":
      put({ ...c, items: c.items.filter((_, i) => i !== Number(d.i)) });
      return draw("in-item");
    case "want-off":
      put({ ...c, wants: c.wants.filter((_, i) => i !== Number(d.i)) });
      return draw("in-want");
    case "c-role":
      ui.clash.role = d.v;
      ui.clash.res = null;
      return draw(id);
    case "c-fit":
      ui.clash.fits = ui.clash.fits.includes(d.k) ? ui.clash.fits.filter((k) => k !== d.k) : [...ui.clash.fits, d.k];
      ui.clash.res = null;
      return draw(id);
    case "c-go":
      clash(c);
      draw(id);
      ui.clash.res.fresh = false;
      return;
    case "c-pay": {
      const r = ui.clash.res;
      if (!r?.cost || !r.pool || c.play.pools[r.pool] < r.cost) return;
      play({ pools: { ...c.play.pools, [r.pool]: c.play.pools[r.pool] - r.cost } });
      r.done = `Paid ${r.cost} ${R.GROUPS.find((g) => g.key === r.pool).pool}.`;
      return draw("c-go");
    }
    case "c-take": {
      const r = ui.clash.res;
      if (!r?.cost) return;
      const next = play({ conds: c.play.conds.includes(d.k) ? c.play.conds : [...c.play.conds, d.k] });
      r.done = `You're ${R.CONDITIONS.find((k) => k.key === d.k).name}.${R.isOut(next) ? " That's a fourth condition, so you're out of the scene." : ""}`;
      return draw("c-go");
    }
    case "free":
      ui.free = { d: Number(d.d), n: roll(Number(d.d)) };
      return draw(id);
    case "mo":
      play({ momentum: c.play.momentum + Number(d.n), extra: c.play.extra + (Number(d.n) === -3 ? 1 : 0) });
      if (Number(d.n) === -3) say("You've got an extra action this round.");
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
    case "g-roll":
      play({ hand: { dice: Array.from({ length: R.HAND_DICE }, () => roll(6)), rerolls: 0 } });
      ui.drop = [];
      draw();
      return refocus("gd-0", "g-roll");
    case "g-drop": {
      const i = Number(d.i);
      ui.drop = ui.drop.includes(i) ? ui.drop.filter((x) => x !== i) : [...ui.drop, i];
      return draw(id);
    }
    case "g-reroll": {
      const h = c.play.hand;
      if (!h || h.rerolls >= R.REROLLS || !ui.drop.length || c.play.pools[d.g] < 1) return;
      play({ pools: { ...c.play.pools, [d.g]: c.play.pools[d.g] - 1 }, hand: { dice: h.dice.map((x, i) => (ui.drop.includes(i) ? roll(6) : x)), rerolls: h.rerolls + 1 } });
      ui.drop = [];
      draw();
      return refocus("gd-0", "g-roll");
    }
    case "wall":
      play({ wall: Math.max(0, Math.min(R.wallMax(c), c.play.wall + Number(d.n))) });
      draw();
      return refocus(id, "wl-hit", "wl-brace");
    case "hide":
      ui.said = "";
      play({ hidden: !c.play.hidden });
      draw();
      return refocus("sh-strike", "sh-in");
    case "strike": {
      if (d.g && c.play.pools[d.g] < R.STRIKE_MORE.cost) return;
      const pools = d.g ? { ...c.play.pools, [d.g]: c.play.pools[d.g] - R.STRIKE_MORE.cost } : c.play.pools;
      play({ pools, hidden: false });
      ui.said = `You struck with a shift of ${d.g ? R.STRIKE_MORE.shift : R.STRIKE}. You're seen.`;
      draw();
      return refocus("sh-in");
    }
    case "f-in":
      play({ form: Number(d.i), formN: 1 });
      draw();
      return refocus("fm-more", "fm-lose");
    case "f-more": {
      const next = c.forms[c.play.form]?.perms[c.play.formN];
      const g = next && R.groupOf(next.s).key;
      if (!next || c.play.pools[g] < 1) return;
      play({ pools: { ...c.play.pools, [g]: c.play.pools[g] - 1 }, formN: c.play.formN + 1 });
      draw();
      return refocus("fm-more", "fm-lose");
    }
    case "f-lose":
      play({ formN: c.play.formN - 1 });
      if (c.play.formN <= 1) say("That was the last one. You're yourself again.");
      draw();
      return refocus("fm-lose", "fm-0", "fm-1", "fm-2");
    case "f-out":
      play({ form: -1, formN: 0 });
      draw();
      return refocus("fm-0", "fm-1", "fm-2");
    case "form-off":
      put({ ...c, forms: c.forms.filter((_, i) => i !== Number(d.i)), play: { ...c.play, form: -1, formN: 0 } });
      return draw("fm-new");
    case "fperm-off":
      put({ ...c, forms: c.forms.map((f, i) => (i === Number(d.i) ? { ...f, perms: f.perms.filter((_, j) => j !== Number(d.j)) } : f)), play: { ...c.play, form: -1, formN: 0 } });
      draw();
      return refocus(`fp-t-${d.i}`);
    case "sec-burn":
      say(`Burned for +${R.SECRET_BURN} against ${c.play.secrets[Number(d.i)]?.who}.`);
      play({ secrets: c.play.secrets.filter((_, i) => i !== Number(d.i)) });
      draw();
      return refocus("sc-who");
    case "debt-cash": {
      const who = c.play.debts[Number(d.i)];
      const debts = c.play.debts.filter((_, i) => i !== Number(d.i));
      if (d.for === "secret") {
        play({ debts, secrets: [...c.play.secrets, { who, what: "" }] });
        say(`${who} gave up a secret.`);
      } else {
        play({ debts });
        say(`${who} backs your action. That Debt's paid.`);
      }
      draw();
      return refocus("db-who");
    }
    case "pick-arch":
      put({ ...c, arch: d.k, play: { ...c.play, form: -1, formN: 0, hidden: false, heat: 0, wrecked: false, call: "", callN: 0, hand: null } });
      ui.said = "";
      ui.change = false;
      say(`You're a ${R.archOf(d.k).name}.`);
      draw();
      return refocus("tab-arch");
    case "rule":
      ui.rule = d.k;
      return draw(id);
    case "rule-arch":
      ui.ruleArch = d.k;
      return draw(id);
    case "well":
      play({ well: Math.min(R.WELL_MAX, c.play.well + 1) });
      draw();
      return refocus(id, "pr-pool");
    case "pour": {
      const x = R.POURS.find((k) => k.key === d.k);
      if (!x || c.play.well < x.cost) return;
      play({ well: c.play.well - x.cost });
      ui.said = { pool: "Poured 1. Give someone 2 points back in one pool.", ward: "Poured 2. Your friend's next defence gets a shift of 1.", clear: "Poured 3. Clear one condition off someone.", up: "Poured 5. They're back in the scene, carrying 3." }[x.key];
      say(ui.said);
      draw();
      return refocus(id, "wl-fill");
    }
    case "rig-use": {
      if (c.play.wrecked) return;
      const safe = !!d.safe;
      if (safe && c.play.pools.mind < 1) return;
      const d6 = safe ? null : roll(6);
      const r = R.rigUse(c.play.heat, d6);
      const pools = safe ? { ...c.play.pools, mind: c.play.pools.mind - 1 } : c.play.pools;
      const conds = r.blew && !c.play.conds.includes("exposed") ? [...c.play.conds, "exposed"] : c.play.conds;
      play({ pools, heat: r.blew ? 0 : r.heat, wrecked: r.blew, conds });
      ui.said = safe ? `Heat ${r.heat}. That's a shift of ${r.shift}.` : r.blew ? `Rolled ${d6}. It blew. That's a shift of ${r.shift}, the Rig's wrecked and you're Exposed.` : `Rolled ${d6}. It held at Heat ${r.heat}. That's a shift of ${r.shift}.`;
      say(ui.said);
      draw();
      return refocus(id, "rg-fix", "rg-use");
    }
    case "rig-vent":
      play({ heat: 0 });
      ui.said = "Vented. Heat's back to 0.";
      draw();
      return refocus("rg-use");
    case "rig-fix":
      if (c.play.pools.mind < 1) return;
      play({ pools: { ...c.play.pools, mind: c.play.pools.mind - 1 }, wrecked: false, heat: 0 });
      ui.said = "Rebuilt. It's cold and ready.";
      draw();
      return refocus("rg-use");
    case "call-hit": {
      const n = Math.min(R.CALL_CREW, c.play.callN + 1);
      play({ callN: n });
      ui.said = n >= R.CALL_CREW ? `That's ${R.CALL_CREW}. Whoever just acted gets an extra action straight away.` : n === 2 ? "That's 2. With only two of you, the second gets an extra action straight away." : "";
      if (ui.said) say(ui.said);
      draw();
      return refocus(id, "cl-off");
    }
    case "call-off":
      play({ call: "", callN: 0 });
      ui.said = "";
      draw();
      return refocus("cl-who");
    case "rum-grow": {
      const i = Number(d.i);
      if (c.play.pools.soul < 1 || !c.play.rumours[i]) return;
      play({ pools: { ...c.play.pools, soul: c.play.pools.soul - 1 }, rumours: c.play.rumours.map((x, k) => (k === i ? { ...x, size: Math.min(R.RUMOUR_MAX, x.size + 1) } : x)) });
      ui.said = "";
      draw();
      return refocus(`rm-break-${i}`, id, `rm-cash-${i}`);
    }
    case "rum-cash":
    case "rum-break": {
      const x = c.play.rumours[Number(d.i)];
      if (!x) return;
      play({ rumours: c.play.rumours.filter((_, k) => k !== Number(d.i)) });
      ui.said = d.do === "rum-cash" ? `Cashed. A shift of ${x.size} against ${x.who}.` : `Broken. ${x.who} takes Shaken or Afraid, or their group loses its potential for the round.`;
      say(ui.said);
      draw();
      return refocus("rm-who", "rm-cash-0");
    }
    case "trap-go": {
      if (!c.play.traps[Number(d.i)]?.ready) return;
      play({ traps: c.play.traps.filter((_, k) => k !== Number(d.i)), extra: Math.min(9, c.play.extra + 1) });
      ui.edit = -1;
      ui.said = `Sprung. A free action with a shift of ${R.TRAP_SHIFT}. It's on your round as an extra one.`;
      say(ui.said);
      draw();
      return refocus("tp-new", "tp-go-0");
    }
    case "trap-edit":
      ui.edit = Number(d.i);
      return draw("tp-re");
    case "trap-off":
      ui.edit = -1;
      play({ traps: c.play.traps.filter((_, k) => k !== Number(d.i)) });
      return draw("tp-new");
    case "hero-pay":
      if (c.play.pools.soul < 1) return;
      play({ pools: { ...c.play.pools, soul: c.play.pools.soul - 1 } });
      say("Paid 1 Confidence for a new hero.");
      return draw(id);
    case "verse":
      play({ verses: Math.min(R.VERSES, c.play.verses + 1) });
      draw();
      return refocus(id, "vs-ballad");
    case "verse-use":
      if (c.play.verses < 1) return;
      play({ verses: c.play.verses - 1 });
      ui.said = d.for === "tie" ? "A friend's tie die goes up 2 sizes before they roll." : "Clear Afraid or Shaken off a friend.";
      say(ui.said);
      draw();
      return refocus(id, "vs-gain");
    case "ballad":
      if (c.play.verses < R.VERSES) return;
      play({ verses: 0 });
      ui.said = `The Ballad. ${c.play.hero || "Your hero"} takes an extra action straight away, with a shift of 1.`;
      say(ui.said);
      draw();
      return refocus("vs-gain");
    case "page-add":
    case "page-use": {
      const i = Number(d.i);
      const x = c.play.studies[i];
      if (!x) return;
      const n = d.do === "page-add" ? 1 : -1;
      play({ studies: c.play.studies.map((s, k) => (k === i ? { ...s, pages: Math.max(0, Math.min(R.PAGES, s.pages + n)) } : s)) });
      ui.said = n < 0 ? `A shift of 1 on ${x.what}, for whoever's acting on it.` : "";
      if (ui.said) say(ui.said);
      draw();
      return refocus(id, `st-weak-${i}`, `st-add-${i}`, `st-use-${i}`);
    }
    case "weak": {
      const x = c.play.studies[Number(d.i)];
      if (!x || x.pages < R.PAGES) return;
      play({ studies: c.play.studies.filter((_, k) => k !== Number(d.i)) });
      ui.said = `${x.what} is Exposed till the end of the scene, so it loses every tie.`;
      say(ui.said);
      draw();
      return refocus("st-new");
    }
    case "study-off":
      play({ studies: c.play.studies.filter((_, k) => k !== Number(d.i)) });
      return draw("st-new");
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
  if (!has && c.play.minions.length >= 12) return say("That's 12 kinds of minion out. Use some up first.");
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


// A saved sheet, from a file or pasted, comes in as a new character.
function loadText(txt, focus) {
  const c = R.unpack(txt, newId());
  if (!c) {
    ui.msg = "That isn't a saved Zi’Dara sheet.";
    return draw(focus);
  }
  put(c);
  switched();
  ui.msg = `Loaded ${c.name || "that character"}. They're on your list now.`;
  ui.paste = false;
  ui.pasted = "";
  draw("pick");
}

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) act(el);
});
app.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-form]");
  if (!f) return;
  e.preventDefault();
  const c = current();
  const t = String(new FormData(f).get("t") || "").replace(/\s+/g, " ").trim();
  if (f.dataset.form === "perm") return addPerm(c, f.dataset.s, t);
  if (f.dataset.form === "item" || f.dataset.form === "want") {
    if (!t) return;
    const k = f.dataset.form === "item" ? "items" : "wants";
    if (c[k].some((x) => x.toLowerCase() === t.toLowerCase())) return say(`${t} is on the sheet already.`);
    put({ ...c, [k]: [...c[k], t] });
    return draw(`in-${f.dataset.form}`);
  }
  if (f.dataset.form === "form") {
    if (!t) return;
    put({ ...c, forms: [...c.forms, { name: t, perms: [] }] });
    draw();
    return refocus(`fp-t-${c.forms.length}`, "fm-new");
  }
  if (f.dataset.form === "fperm") {
    if (!t) return;
    const i = Number(f.dataset.i);
    put({ ...c, forms: c.forms.map((x, k) => (k === i ? { ...x, perms: [...x.perms, { t, s: new FormData(f).get("s") }] } : x)) });
    draw();
    return refocus(`fp-t-${i}`, "fm-new");
  }
  if (f.dataset.form === "secret") {
    if (!t) return say("Say who it's about.");
    put({ ...c, play: { ...c.play, secrets: [...c.play.secrets, { who: t, what: new FormData(f).get("what") }] } });
    draw();
    return refocus("sc-who");
  }
  if (f.dataset.form === "debt") {
    if (!t) return;
    put({ ...c, play: { ...c.play, debts: [...c.play.debts, t] } });
    draw();
    return refocus("db-who");
  }
  const pt = { ...c.play };
  if (f.dataset.form === "call") {
    if (!t) return;
    if (pt.call && pt.pools.soul < 1) return say("Moving the call costs 1 Confidence.");
    put({ ...c, play: { ...pt, call: t, callN: 0, pools: pt.call ? { ...pt.pools, soul: pt.pools.soul - 1 } : pt.pools } });
    ui.said = "";
    say(`The call's on ${t}.`);
    draw();
    return refocus("cl-hit");
  }
  if (f.dataset.form === "rumour") {
    if (!t) return say("Say who it's about.");
    put({ ...c, play: { ...pt, rumours: [...pt.rumours, { who: t, what: new FormData(f).get("what"), size: 1 }] } });
    ui.said = "";
    draw();
    return refocus("rm-who", "rm-cash-0");
  }
  if (f.dataset.form === "trap") {
    if (!t) return;
    put({ ...c, play: { ...pt, traps: [...pt.traps, { t, ready: false }] } });
    ui.said = "";
    draw();
    return refocus("tp-new", "tp-ed-0");
  }
  if (f.dataset.form === "trap-re") {
    const i = Number(f.dataset.i);
    if (!t || pt.pools.mind < 1 || !pt.traps[i]) return;
    put({ ...c, play: { ...pt, pools: { ...pt.pools, mind: pt.pools.mind - 1 }, traps: pt.traps.map((x, k) => (k === i ? { ...x, t } : x)) } });
    ui.edit = -1;
    say("Rewritten for 1 Focus.");
    draw();
    return refocus(`tp-ed-${i}`);
  }
  if (f.dataset.form === "study") {
    if (!t) return;
    put({ ...c, play: { ...pt, studies: [...pt.studies, { what: t, pages: 1 }] } });
    ui.said = "";
    draw();
    return refocus("st-new", "st-add-0");
  }
  if (f.dataset.form === "minion") return buy(c, t, Math.floor(Number(new FormData(f).get("cost"))), "mn-name");
});
// Typing saves as it goes and doesn't redraw, so the keyboard stays up.
app.addEventListener("input", (e) => {
  const c = current();
  const el = e.target;
  if (el.dataset.field === "notes") put({ ...c, play: { ...c.play, notes: el.value } });
  else if (el.dataset.rig) put({ ...c, rig: { ...c.rig, [el.dataset.rig]: el.value } });
  else if (el.dataset.play === "hero") put({ ...c, play: { ...c.play, hero: el.value } });
  else if (el.dataset.field) {
    const next = put({ ...c, [el.dataset.field]: el.value });
    document.getElementById("fs-who").textContent = next.name || "New character";
    document.getElementById("fs-sub").textContent = subOf(next);
    document.querySelector(".fs-crest").textContent = (next.name.trim()[0] || "?").toUpperCase();
    document.title = `${next.name || "New character"} · Character sheet · Zi’Dara`;
    const opt = document.querySelector(`#pick option[value="${CSS.escape(next.id)}"]`);
    if (opt) opt.textContent = (next.name || "No name yet") + (next.player ? ` (${next.player})` : "");
    document.getElementById("b-del")?.removeAttribute("disabled");
  } else if (el.id === "paste-in") {
    ui.pasted = el.value;
  } else if (el.dataset.clash) {
    ui.clash[el.dataset.clash] = el.type === "checkbox" ? el.checked : el.value;
    ui.clash.res = null;
    document.getElementById("c-out").innerHTML = "";
  } else if (el.dataset.group) {
    ui[el.dataset.group] = el.value;
    document.getElementById("g-out").textContent = groupLine();
  }
});
app.addEventListener("change", (e) => {
  const el = e.target;
  if (ui.bring && location.hash === "#bring") {
    if (el.classList.contains("fb-move")) {
      const p = ui.bring.perms[Number(el.dataset.i)];
      if (p && R.SKILLS.includes(el.value)) {
        p.skill = el.value;
        say(`${p.text} is under ${el.value} now.`);
      }
      return draw(el.id);
    }
    if (el.id === "bring-arch") {
      ui.bring.arch = R.archOf(el.value) ? el.value : "";
      return draw("bring-arch");
    }
    return;
  }
  const c = current();
  if (el.id === "pick") {
    cur = el.value;
    save();
    switched();
    ui.msg = "";
    return draw("pick");
  }
  if (el.id === "f-arch") {
    put({ ...c, arch: el.value, play: { ...c.play, form: -1, formN: 0, hidden: false, heat: 0, wrecked: false, call: "", callN: 0, hand: null } });
    ui.said = "";
    return draw("f-arch");
  }
  if (el.id === "c-skill") {
    ui.clash = { ...ui.clash, skill: el.value, fits: ui.clash.fits.filter((k) => k[0] === "i"), lv: "", res: null };
    return draw("c-skill");
  }
  if (el.id === "file-in") {
    const f = el.files[0];
    if (f) f.text().then((t) => loadText(t, "b-load"));
    el.value = "";
  }
});
app.addEventListener("toggle", (e) => {
  if (e.target.classList?.contains("fs-paste")) ui.paste = e.target.open;
  if (e.target.classList?.contains("fs-more")) ui.change = e.target.open;
}, true);
addEventListener("hashchange", () => {
  if (location.hash !== "#sheet") ui.brought = "";
  ui.tip = ui.ideas = "";
  ui.confirm = false;
  ui.edit = -1;
  draw();
  scrollTo(0, 0);
  const after = ui.after;
  ui.after = "";
  if (ui.bring && location.hash === "#bring") {
    const h = document.getElementById("fb-h");
    if (h) (h.tabIndex = -1), h.focus();
    return;
  }
  (document.getElementById(after) || document.getElementById(`tab-${tab()}`))?.focus();
});
addEventListener("storage", (e) => {
  if (e.key === KEY) {
    // Another tab changed the list. This tab keeps the sheet it has open, if that's still there.
    const was = cur;
    ({ list, cur } = load());
    if (list.some((x) => x.id === was) || (draft && draft.id === was)) cur = was;
    if (!document.activeElement || !app.contains(document.activeElement) || !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) draw();
  }
});
draw();
