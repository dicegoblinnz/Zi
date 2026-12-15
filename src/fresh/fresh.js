// /fresh/: the character sheet on the fresh direction, laid out the way Mo
// designed it on 8 Dec (his "Zi'Dara Character Sheet" on claude.ai): one sheet
// you build and play from, a Roll tab for clashes and dice, and the rules to
// hand. It sits beside the live companion and shares nothing with it.
// Characters are kept on this phone under their own key (zi-fresh), so nothing
// here can touch a character in zi-characters. The rules are src/fresh/rules.js.
import * as R from "./rules.js";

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

// Which tab: #sheet to play, #build to write them, #roll and #rules. An old link to a character (#b= or #p=) opens their sheet.
// A character nobody's written on yet opens on Build.
const TABS = [["sheet", "Sheet"], ["build", "Build"], ["roll", "Roll"], ["rules", "Rules"]];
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
  lead: 3, pot: 5, free: null, after: "",
};
// A button for each pool that can pay, for a cost that can come from any of them.
const payRow = (c, what, cost, extra = "") => R.GROUPS.map((g) => `<button class="button" type="button" id="${what}-${g.key}" data-do="${what}" data-g="${g.key}"${extra}${c.play.pools[g.key] < cost ? " disabled" : ""}>${cost} ${g.pool}</button>`).join("");

const say = (t) => {
  live.textContent = "";
  setTimeout(() => (live.textContent = t), 30);
};

function draw(focus) {
  const c = current();
  const t = tab();
  document.title = `${c.name || "New character"} · Character sheet · Zi’Dara`;
  app.innerHTML = band(c, t) + `<div class="fs-view">${t === "roll" ? rollView(c) : t === "rules" ? rulesView() : t === "build" ? buildView(c) : sheetView(c)}</div>`;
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

/* The band across the top: whose sheet it is and which of your characters, then the tabs, which stay in reach */
const subOf = (c) => [R.archOf(c.arch)?.name, c.concept].filter(Boolean).join(" · ");
function picker(c) {
  const kept = list.some((x) => x.id === c.id);
  const opts = byAt().map((x) => `<option value="${esc(x.id)}"${x.id === c.id ? " selected" : ""}>${esc(x.name || "No name yet")}${x.player ? ` (${esc(x.player)})` : ""}</option>`);
  if (!kept) opts.unshift(`<option value="${esc(c.id)}" selected>New character</option>`);
  return `<p class="fs-switch"><label class="fr-vh" for="pick">Your characters</label><select id="pick">${opts.join("")}</select></p>`;
}
function band(c, t) {
  return `<div class="fs-band">
    <div class="fs-crest" aria-hidden="true">${esc((c.name.trim()[0] || "?").toUpperCase())}</div>
    <div class="fs-idt">
      <p class="fs-kicker">Character sheet · the fresh rules</p>
      <h1 id="fs-who">${esc(c.name || "New character")}</h1>
      <p class="fs-sub" id="fs-sub">${esc(subOf(c))}</p>
    </div>
    ${picker(c)}
  </div>
  <nav class="fs-tabs" aria-label="Sheet sections">${TABS.map(([k, n]) => `<a href="#${k}" id="tab-${k}"${t === k ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav>`;
}

/* An archetype's own track */
function archPanel(c) {
  const p = c.play;
  if (c.arch === "blade") {
    return `<p class="fr-track" role="img" aria-label="Momentum ${p.momentum} of ${R.MOMENTUM_MAX}">${Array.from({ length: R.MOMENTUM_MAX }, (_, i) => `<span class="fr-pip${i < p.momentum ? " is-on" : ""}"></span>`).join("")}<b>${p.momentum}</b></p>
      <p class="fr-row"><button class="button primary" type="button" id="mo-gain" data-do="mo" data-n="1"${p.momentum >= R.MOMENTUM_MAX ? " disabled" : ""}>I engaged, +1</button></p>
      <p class="fr-row">${R.MOMENTUM_SPENDS.map((s) => `<button class="button" type="button" id="mo-${s.cost}" data-do="mo" data-n="-${s.cost}"${p.momentum < s.cost ? " disabled" : ""}>${s.name}, ${s.cost}</button>`).join("")}</p>`;
  }
  if (c.arch === "seer") {
    return `<p class="fr-track" role="img" aria-label="${p.tokens} of ${R.SEER_TOKENS} tokens left">${Array.from({ length: R.SEER_TOKENS }, (_, i) => `<span class="fr-pip is-gem${i < p.tokens ? " is-on" : ""}"></span>`).join("")}<b>${p.tokens}</b></p>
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
      <button class="button" type="button" id="wl-brace" data-do="wall" data-n="${R.BRACE}"${p.wall >= max ? " disabled" : ""}>Brace, ${R.BRACE} back</button>
      <button class="button" type="button" id="wl-full" data-do="wall" data-n="99"${p.wall >= max ? " disabled" : ""}>New round</button></p>
      <p class="fr-hint">A new round fills it.</p>`;
  }
  if (c.arch === "shade") {
    return p.hidden
      ? `<p class="fr-note"><b>You're hidden.</b> Telegraphs can't target you, and you can't defend or help anyone.</p>
        <p class="fr-row"><button class="button primary" type="button" id="sh-strike" data-do="strike">Strike, a shift of ${R.STRIKE}</button></p>
        <p>Or pay ${R.STRIKE_MORE.cost} and strike with a shift of ${R.STRIKE_MORE.shift}.</p>
        <p class="fr-row">${payRow(c, "strike", R.STRIKE_MORE.cost)}</p>
        <p class="fr-row"><button class="fr-link" type="button" id="sh-out" data-do="hide">I've been seen</button></p>`
      : `${ui.said ? `<p class="fr-result" role="status">${esc(ui.said)}</p>` : ""}<p class="fr-row"><button class="button primary" type="button" id="sh-in" data-do="hide">Vanish</button></p><p class="fr-hint">Vanishing takes an action.</p>`;
  }
  if (c.arch === "shifter") {
    if (!c.forms.some((f) => f.perms.length)) return `<p class="fr-hint">No forms yet. Write them on <a href="#build">the Build tab</a>.</p>`;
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
  return `<p class="fr-hint">No archetype yet. Pick one on <a href="#build">the Build tab</a>.</p>`;
}

// A Shifter's forms, written on the build screen.
function formsHtml(c) {
  return `<div class="fr-forms"><h3 id="st-forms">Your forms</h3>
    <p>Each form has up to ${R.FORM_PERMS} permissions, in the order you grow into them.</p>
    ${c.forms.map((f, i) => `<div class="fr-group card"><div class="fr-group-h"><h4 id="fm-h-${i}">${esc(f.name)}</h4><button type="button" class="fr-x" data-do="form-off" data-i="${i}" aria-label="Take off ${esc(f.name)}">×</button></div>
      ${f.perms.length ? `<ol class="fr-formperms">${f.perms.map((x, j) => `<li><span><i>${esc(x.t)}</i>, ${x.s}</span><button type="button" class="fr-x" data-do="fperm-off" data-i="${i}" data-j="${j}" aria-label="Take off ${esc(x.t)}">×</button></li>`).join("")}</ol>` : ""}
      ${f.perms.length >= R.FORM_PERMS ? "" : `<form class="fr-add fr-add-2" data-form="fperm" data-i="${i}">
        <label class="fr-vh" for="fp-t-${i}">A permission ${esc(f.name)} gives</label><input id="fp-t-${i}" name="t" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" placeholder="What this form can do" />
        <label class="fr-vh" for="fp-s-${i}">Its skill</label><select id="fp-s-${i}" name="s">${R.SKILLS.map((k) => `<option>${k}</option>`).join("")}</select>
        <button class="button" type="submit">Add</button></form>`}
    </div>`).join("")}
    ${c.forms.length >= R.MAX_FORMS ? `<p class="fr-hint">That's ${R.MAX_FORMS} forms, as many as the sheet holds.</p>` : `<form class="fr-add" data-form="form" style="grid-template-columns:minmax(0,1fr) auto"><label class="fr-vh" for="fm-new">A new form's name</label><input id="fm-new" name="t" type="text" maxlength="30" autocomplete="off" placeholder="A wolf, a storm crow" /><button class="button" type="submit">Add a form</button></form>`}</div>`;
}


/* The sheet */
function charBar(c) {
  const kept = list.some((x) => x.id === c.id);
  return `<section class="fs-card fs-bar" aria-labelledby="ch-h">
    <h2 id="ch-h">Your characters</h2>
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
  const arch = R.archOf(c.arch);
  return `<section class="fs-card" aria-labelledby="who-h"><h2 id="who-h">Who they are</h2><div class="fs-grid2">
      <p><label class="fs-f" for="f-name">Character name</label><input id="f-name" data-field="name" type="text" maxlength="${R.MAX_TEXT}" autocomplete="off" value="${esc(c.name)}" /></p>
      <p><label class="fs-f" for="f-player">Player</label><input id="f-player" data-field="player" type="text" maxlength="40" autocomplete="off" value="${esc(c.player)}" /></p>
      <p><label class="fs-f" for="f-concept">Who they are, in a line</label><input id="f-concept" data-field="concept" type="text" maxlength="140" autocomplete="off" value="${esc(c.concept)}" placeholder="A retired duellist who owes the wrong people" /></p>
      <p><label class="fs-f" for="f-arch">Archetype</label><select id="f-arch"><option value="">Pick one</option>${R.ARCHETYPES.map((a) => `<option value="${a.key}"${c.arch === a.key ? " selected" : ""}>${a.name}</option>`).join("")}</select></p>
    </div>
    ${arch ? `<p class="fr-hint fs-tight">${esc(arch.line)}</p><details><summary>How a ${esc(arch.name)} works</summary><ul>${arch.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></details>` : ""}
  </section>`;
}

function poolCards(c) {
  return `<div class="fs-pools">${R.GROUPS.map((g) => {
    const max = R.poolMax(c, g.key);
    const now = c.play.pools[g.key];
    return `<section class="fs-pool${now < max ? " is-down" : ""}" aria-labelledby="pl-${g.key}">
      <div class="fs-pool-h"><h2 id="pl-${g.key}">${g.pool}</h2>${ib(g.pool)}<span class="fs-of">${g.name}</span></div>
      <p class="fs-big" aria-live="polite"><b>${now}</b><span> / ${max}</span></p>
      <div class="fs-meter" aria-hidden="true"><i style="width:${max ? (now / max) * 100 : 0}%"></i></div>
      <p class="fs-two"><button class="fr-sq" type="button" id="pd-${g.key}" data-do="pool" data-g="${g.key}" data-n="-1" aria-label="Spend 1 ${g.pool}"${now < 1 ? " disabled" : ""}>−</button><button class="fr-sq" type="button" id="pu-${g.key}" data-do="pool" data-g="${g.key}" data-n="1" aria-label="Get 1 ${g.pool} back"${now >= max ? " disabled" : ""}>+</button></p>
      ${tip(g.pool)}
    </section>`;
  }).join("")}</div>`;
}

function roundCard(c) {
  const p = c.play;
  const n = R.ACTIONS + p.extra;
  const held = p.conds.length;
  return `<section class="fs-card" aria-labelledby="rd-h">
    <div class="fs-card-h"><h2 id="rd-h">This round</h2><p class="fr-row fs-roundb"><button class="button" type="button" id="b-round" data-do="round">New round</button><button class="button" type="button" id="b-scene" data-do="scene">End scene</button></p></div>
    <p class="fr-hint fs-with-i">Tap an action when you've used it.${p.extra ? ` You've got ${p.extra} extra this round.` : ""} ${ib("Actions", "an action")}</p>${tip("Actions")}
    <p class="fs-dots" role="group" aria-label="Actions this round">${Array.from({ length: n }, (_, k) => `<button type="button" class="fs-dot${k < p.acts ? " is-used" : ""}" id="act-${k}" data-do="act" data-k="${k}" aria-pressed="${k < p.acts}" aria-label="Action ${k + 1}${k < p.acts ? ", used" : ""}">${k + 1}</button>`).join("")}<button class="fr-link" type="button" id="b-extra" data-do="extra">Got an extra one</button></p>
    <h3 class="fs-with-i">Conditions <span class="fr-hint">${held} of ${R.CARRY}</span> ${ib("Conditions")}</h3>${tip("Conditions")}
    <p class="fs-chips">${R.CONDITIONS.map((k) => `<button type="button" class="fs-chip${p.conds.includes(k.key) ? " is-on" : ""}" id="cd-${k.key}" aria-pressed="${p.conds.includes(k.key)}" data-do="cond" data-k="${k.key}">${k.name}</button>`).join("")}</p>
    ${held ? `<ul class="fs-effects" aria-label="What your conditions do">${R.CONDITIONS.filter((k) => p.conds.includes(k.key)).map((k) => `<li><b>${k.name}</b> ${esc(k.does)}</li>`).join("")}</ul>` : ""}
    ${held > R.CARRY ? `<p class="fs-warn" role="status">That's ${held} conditions. You're out of the scene.</p>` : held === R.CARRY ? `<p class="fs-warn">You're carrying ${R.CARRY}. One more takes you out of the scene.</p>` : ""}
    <p class="fr-hint fs-tight"><span class="fs-trial">Trial</span>A cost is 1 point from the pool you're using, and costs stack. End scene refills your pools and clears your actions. Conditions stay till they're cleared.</p>
  </section>`;
}

function skillRow(c, s) {
  const perms = c.perms[s];
  const lvl = R.levelOf(c, s);
  const full = perms.length >= R.MAX_LEVEL - R.BASE;
  const id = slug(s);
  const open = ui.ideas === s;
  const ideas = R.IDEAS[s].filter((t) => !perms.some((p) => p.toLowerCase() === t.toLowerCase()));
  const formed = R.formPerms(c).filter((x) => x.s === s);
  return `<div class="fs-skill${R.ownLevel(c, s) > R.START_LEVEL ? " is-over" : ""}">
      <div class="fs-sk"><h4 id="sk-${id}">${s}</h4>${ib(s)}<span class="fs-lv"><span class="fr-vh">Level </span>${lvl}</span></div>${tip(s)}
      ${perms.length || formed.length ? `<ul class="fs-perms" aria-labelledby="sk-${id}">${perms.map((p, i) => `<li><span>${esc(p)}</span><button type="button" class="fr-x" data-do="perm-off" data-s="${s}" data-i="${i}" aria-label="Take off ${esc(p)}">×</button></li>`).join("")}${formed.map((x) => `<li class="is-form"><span>${esc(x.t)}</span></li>`).join("")}</ul>` : ""}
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
  const over = R.SKILLS.filter((s) => R.ownLevel(c, s) > R.START_LEVEL);
  return `<section class="fs-card" aria-labelledby="sk-h">
    <h2 id="sk-h" class="fs-with-i">Skills ${ib("Permissions", "a permission")}</h2>${tip("Permissions")}
    <p class="fr-hint">Every skill starts at 1 and each permission adds 1. Nothing above ${R.START_LEVEL} when you make your character.</p>
    <p class="fr-count" id="fr-count"><b>${n}</b> of ${R.START_PERMS} permissions written.</p>
    <div class="fs-groups">${R.GROUPS.map((g) => `<div class="fs-group">
      <div class="fs-gname"><h3>${g.name}</h3>${ib(g.name)}<span class="fs-of">${g.pool} ${R.poolMax(c, g.key)}</span></div>${tip(g.name)}
      ${g.skills.map((s) => skillRow(c, s)).join("")}
    </div>`).join("")}</div>
    ${over.length ? `<p class="fs-warn">${over.join(" and ")} ${over.length > 1 ? "are" : "is"} above ${R.START_LEVEL}. That's fine later on, but not for a brand new character.</p>` : ""}
  </section>`;
}

function archCard(c) {
  const arch = R.archOf(c.arch);
  if (!arch) return `<section class="fs-card fs-arch" aria-labelledby="ar-h"><h2 id="ar-h">Archetype</h2><p class="fr-hint fs-tight">Pick an archetype on <a href="#build">the Build tab</a> and its tracker shows up here.</p></section>`;
  return `<section class="fs-card fs-arch" aria-labelledby="ar-h">
    <h2 id="ar-h" class="fs-with-i">${arch.name} ${ib(arch.key, arch.name)}</h2>${tip(arch.key)}
    ${archPanel(c)}
    <details><summary>How it works</summary><ul>${arch.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></details>
  </section>`;
}

function listCard(c, what, title, tipKey, line, items, max, hint, placeholder) {
  return `<section class="fs-card" aria-labelledby="${what}-h">
    <h2 id="${what}-h" class="fs-with-i">${title} ${ib(tipKey, title.toLowerCase())}</h2>${tip(tipKey)}
    <p class="fr-hint">${line}</p>
    ${items.length ? `<ul class="fs-list">${items.map((t, i) => `<li><span>${esc(t)}</span><button type="button" class="fr-x" data-do="${what}-off" data-i="${i}" aria-label="Take off ${esc(t)}">×</button></li>`).join("")}</ul>` : `<p class="fr-hint">Nothing yet.</p>`}
    ${items.length >= max ? `<p class="fr-hint fs-tight">That's ${max}, as many as the sheet holds.</p>` : `<form class="fs-add fs-add-1" data-form="${what}">
      <label class="fr-vh" for="in-${what}">${hint}</label>
      <input id="in-${what}" name="t" type="text" maxlength="${what === "item" ? R.MAX_TEXT : 140}" autocomplete="off" placeholder="${placeholder}" />
      <button class="button" type="submit">Add</button>
    </form>`}
  </section>`;
}

/* Sheet: what you play from, read at a glance. Skills tap through to a roll. */
function playSkills(c) {
  return `<section class="fs-card" aria-labelledby="sk-h">
    <div class="fs-card-h"><h2 id="sk-h">Skills</h2><p class="fr-hint">Tap one to roll it.</p></div>
    <div class="fs-groups">${R.GROUPS.map((g) => `<div class="fs-group" role="group" aria-labelledby="gp-${g.key}">
      <div class="fs-gname"><h3 id="gp-${g.key}">${g.name}</h3></div>
      ${g.skills.map((s) => {
        const id = slug(s);
        const lines = [...c.perms[s].map(esc), ...R.formPerms(c).filter((x) => x.s === s).map((x) => `<i>${esc(x.t)}</i>`)];
        return `<button type="button" class="fs-skill is-play" data-do="to-roll" data-s="${s}" aria-describedby="sp-${id}"><span class="fs-lv">${R.levelOf(c, s)}</span><span class="fs-skn"><span id="sk-${id}">${s}</span><span class="fs-skp" id="sp-${id}">${lines.join(", ")}</span></span></button>`;
      }).join("")}
    </div>`).join("")}</div>
  </section>`;
}
function gearCard(c) {
  const ul = (xs) => (xs.length ? `<ul class="fs-list is-read">${xs.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>` : `<p class="fr-hint">Nothing yet.</p>`);
  return `<section class="fs-card" aria-label="Items and secrets">
    <h2 class="fs-with-i">Items ${ib("Items", "an item")}</h2>${tip("Items")}${ul(c.items)}
    <h2 class="fs-with-i fs-gap">Secrets and hidden wants ${ib("Secrets", "a secret")}</h2>${tip("Secrets")}${ul(c.wants)}
    <p class="fs-tight"><a class="fr-link" href="#build">Change them on Build</a></p>
  </section>`;
}
function sheetView(c) {
  if (!list.some((x) => x.id === c.id)) {
    return `<section class="fs-card fs-start" aria-labelledby="st-h"><h2 id="st-h">Nobody here yet</h2>
      <p>Write your character on Build first: a name, eight permissions and an archetype. Then this is the sheet you play them from.</p>
      <p class="fs-tight"><a class="button primary" href="#build" id="b-start">Build a character</a></p></section>`;
  }
  return `${R.isOut(c) ? `<p class="fr-note is-harm" role="status">That's a fourth condition. You're out of the scene.</p>` : ""}
    <div class="fs-play">
      <div class="fs-main">
        ${poolCards(c)}
        ${roundCard(c)}
        ${archCard(c)}
        ${playSkills(c)}
      </div>
      <div class="fs-aside">
        ${gearCard(c)}
        <section class="fs-card" aria-labelledby="nt-h"><h2 id="nt-h">Notes</h2>
          <label class="fr-vh" for="f-notes">Notes</label>
          <textarea id="f-notes" data-field="notes" rows="6" maxlength="2000" placeholder="Allies, debts, names, anything else.">${esc(c.play.notes)}</textarea>
        </section>
      </div>
    </div>`;
}

/* Build: writing them, one part after another */
function buildView(c) {
  return `<div class="fs-build">
    ${whoCard(c)}
    ${skillsCard(c)}
    ${c.arch === "shifter" ? `<section class="fs-card" aria-labelledby="st-forms">${formsHtml(c)}</section>` : ""}
    <div class="fs-pair">
      ${listCard(c, "item", "Items", "Items", "An item that fits steps up your tie die, same as a permission. It never adds to a skill.", c.items, R.MAX_ITEMS, "An item", "A good sword, a forged pass")}
      ${listCard(c, "want", "Secrets and hidden wants", "Secrets", "What you've learnt about people. Each one works as a shift against them.", c.wants, R.MAX_WANTS, "A secret or a hidden want", "The captain owes the Steward money")}
    </div>
    <p class="fs-done"><a class="button primary" href="#sheet" id="b-done">Play them</a></p>
    ${charBar(c)}
  </div>`;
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
  return `<section class="fs-card" aria-labelledby="cl-h">
      <h2 id="cl-h">Clash</h2>
      <p class="fr-hint">Higher number wins outright. Only a tie gets rolled.</p>
      <p class="fs-seg" role="group" aria-label="Which side you're on"><button type="button" id="c-att" data-do="c-role" data-v="att" aria-pressed="${k.role === "att"}">I'm attacking</button><button type="button" id="c-def" data-do="c-role" data-v="def" aria-pressed="${k.role === "def"}">I'm defending</button></p>
      <div class="fs-grid2">
        <div class="fs-side is-me">
          <h3>You</h3>
          <p><label class="fs-f" for="c-skill">Skill</label><select id="c-skill"><option value="">Pick a skill</option>${R.SKILLS.map((s) => `<option value="${s}"${s === skill ? " selected" : ""}>${s} ${R.levelOf(c, s)}</option>`).join("")}</select></p>
          <p><label class="fs-f" for="c-lv">Level</label><input id="c-lv" data-clash="lv" type="number" inputmode="numeric" min="0" max="99" value="${esc(lv)}" /></p>
          <p><label class="fs-f" for="c-help">Helpers add</label><input id="c-help" data-clash="help" type="number" inputmode="numeric" min="0" max="99" value="${esc(k.help)}" /></p>
          ${skill ? (things.length ? `<p class="fs-f" id="c-fits-h">What fits steps your tie die up</p><p class="fs-chips" role="group" aria-labelledby="c-fits-h">${things.map(([t, x], i) => `<button class="fr-chip${k.fits.includes(t + x) ? " is-on" : ""}" type="button" id="cf-${i}" aria-pressed="${k.fits.includes(t + x)}" data-do="c-fit" data-k="${esc(t + x)}">${esc(x)}</button>`).join("")}</p>` : `<p class="fr-hint">Nothing under ${skill} and no items, so it's a d4.</p>`) : ""}
          <p class="fr-count">Your tie die <b>d${R.tieDie(steps)}</b></p>
          ${me ? `<p class="fr-hint">You're Exposed, so you lose any tie.</p>` : ""}
        </div>
        <div class="fs-side">
          <h3>Them</h3>
          <p><label class="fs-f" for="c-their">Level, with potential added</label><input id="c-their" data-clash="their" type="number" inputmode="numeric" min="0" max="99" value="${esc(k.their)}" /></p>
          <p><label class="fs-f" for="c-tsteps">Their steps</label><input id="c-tsteps" data-clash="tsteps" type="number" inputmode="numeric" min="0" max="8" value="${esc(k.tsteps)}" /></p>
          <p class="fs-check"><input id="c-texp" data-clash="texp" type="checkbox"${k.texp ? " checked" : ""} /><label for="c-texp">They're Exposed</label></p>
        </div>
      </div>
      <p><button class="button primary fs-wide" type="button" id="c-go" data-do="c-go">Compare</button></p>
      <div id="c-out" aria-live="polite">${clashOut(c)}</div>
    </section>

    <section class="fs-card" aria-labelledby="gp-h">
      <h2 id="gp-h">Group level</h2>
      <p class="fr-hint">Highest level in the group, plus 1 for every 5 potential among the rest.</p>
      <div class="fs-grid2">
        <p><label class="fs-f" for="g-lead">Highest level</label><input id="g-lead" data-group="lead" type="number" inputmode="numeric" min="0" max="99" value="${esc(ui.lead)}" /></p>
        <p><label class="fs-f" for="g-pot">Potential of everyone else, added up</label><input id="g-pot" data-group="pot" type="number" inputmode="numeric" min="0" max="999" value="${esc(ui.pot)}" /></p>
      </div>
      <p class="fs-verdict" id="g-out" aria-live="polite">${groupLine()}</p>
    </section>

    <section class="fs-card" aria-labelledby="fd-h">
      <h2 id="fd-h">Just roll a die</h2>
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

/* The rules to hand, in Mo's sheet's words */
function rulesView() {
  const part = (title, body, open = false) => `<details class="fs-rule"${open ? " open" : ""}><summary>${title}</summary><div>${body}</div></details>`;
  const trial = `<span class="fs-trial">Trial</span>`;
  return `<p class="fr-hint">You're as good as your sheet says. The dice never decide whether you're competent. Rules marked ${trial}aren't locked in yet, so play them as written and see how they go.</p>
    ${part("The roll", `<p>Compare your skill level with what you're up against. The higher number wins outright, no roll.</p>
      <p class="fs-ex">Vesk sneaks past a guard. His Guile 3 beats the guard's Notice 2, so he's past.</p>
      <p>On equal numbers, both sides roll a tie die and high wins. Everyone starts on a d4, and each permission or item that fits steps your die up one size.</p>
      <p class="fs-ladder">${R.TIE_DICE.map((d) => `<span>d${d}</span>`).join("")}</p>
      <p class="fs-ex">Bram's Fight 3 meets a bandit's Fight 3. Bram has Soldier under Fight and he's carrying a good sword, so he rolls a d8. The bandit rolls a d4.</p>
      <p>A d12 beats a d8 about 6 times in 10, so stacking gives you an edge rather than a sure thing.</p>
      <p>${trial}If the tie dice tie as well, the defender holds.</p>`, true)}
    ${part("A round", `<p>Each player gets 3 actions a round. The GM telegraphs first, showing what's coming, then players spend actions to answer it.</p>
      <p>${trial}A telegraph shows who's targeted, how, and which condition it causes, but not always how strong it is.</p>
      <p>${trial}An action is Attack, Defend or Shift. A shift moves one number up or down by 1 before you compare.</p>`)}
    ${part("Helping and groups", `<p>Players helping on one action add their levels together.</p>
      <p class="fs-ex">A dragon breathes on the crew. Isolde (Endure 3), Dorrie (2) and Ash (4) defend together at 9.</p>
      <p>Every creature and challenge has a level and a potential. A group acts at its highest level, plus 1 for every 5 potential among the rest of them.</p>
      <p class="fs-ex">A goblin is level 1, potential 1. A cyclops is level 3, potential 5. A dragon is level 10, potential 10. Two cyclopes act at 4, a cyclops with five goblins acts at 4, and two dragons act at 12.</p>`)}
    ${part("Pools and taking a hit", `<p>Stamina is your Body skills added up, Focus is your Mind skills, Confidence is your Soul skills. Spending never lowers a skill, so getting hurt doesn't make you worse at things.</p>
      <p>When an attack beats your defence, pay the difference from that pool or take the condition.</p>
      <p class="fs-ex">A dragon's 10 against Isolde's Endure 3 costs her 7 Stamina. With Dorrie and Ash defending alongside her at 9, it costs 1.</p>
      <p>${trial}Pools refill when the scene ends.</p>
      <p>${trial}Bosses pay the same way so one hit doesn't drop them. Ordinary enemies are out once they're beaten.</p>`)}
    ${part("Conditions", `<p>${R.CONDITIONS.map((k) => `<b>${k.name}:</b> ${esc(k.does)}`).join(" ")}</p>
      <p>Costs stack with each other and with whatever the enemy or the place is doing, so a task can cost 3 or more just to have a go. You can carry ${R.CARRY} conditions, and a 4th takes you out of the scene.</p>
      <p>${trial}One cost is 1 point from the pool you're using.</p>`)}
    ${part("Making a character", `<p>Every skill starts at 1. Write permissions straight under your skills. A permission is a job or a training. It adds 1 to that skill and lets you do that thing. Nothing above ${R.START_LEVEL} when you make your character, and skills top out at ${R.MAX_LEVEL}. Then pick an archetype. No points to buy and no packages to pick.</p>
      <p class="fs-ex">A Thief under Guile can pick locks. A Liar under Guile can't, but they'll talk their way past the guard who has the key.</p>
      <p>${trial}Take ${R.START_PERMS === 8 ? "eight" : R.START_PERMS} permissions in total.</p>`)}
    ${part("Items, people and secrets", `<p>An item that fits steps up your tie die, same as a permission.</p>
      <p>${trial}Ordinary gear lets you attempt things. Armour or a shield can be broken to cancel a condition. Rare named items carry a permission of their own. Gear never adds flat levels.</p>
      <p>In social scenes, secrets and hidden wants are your weapons. Learning one works as a shift. Allies are never spent like a resource.</p>`)}
    ${part("Archetypes", R.ARCHETYPES.map((a) => `<h3>${a.name}</h3><p>${esc(a.line)}</p><ul>${a.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>`).join(""))}
    ${part("Still open", `<p>The GM makes a call on the night for these and notes how it went: when conditions clear, when a Seer's tokens come back, how you get a skill to 4, what a shift can target and how long it lasts, the Summoner's Confidence minions and prices past fodder, how magic works in Abnu, and whether scenes outside fights use rounds.</p>`)}`;
}

/* What a tap does */
function act(el) {
  const d = el.dataset;
  const c = current();
  const id = el.id;
  const play = (patch) => put({ ...c, play: { ...c.play, ...patch } });
  switch (d.do) {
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
  if (f.dataset.form === "minion") return buy(c, t, Math.floor(Number(new FormData(f).get("cost"))), "mn-name");
});
// Typing saves as it goes and doesn't redraw, so the keyboard stays up.
app.addEventListener("input", (e) => {
  const c = current();
  const el = e.target;
  if (el.dataset.field === "notes") put({ ...c, play: { ...c.play, notes: el.value } });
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
  const c = current();
  if (el.id === "pick") {
    cur = el.value;
    save();
    switched();
    ui.msg = "";
    return draw("pick");
  }
  if (el.id === "f-arch") {
    put({ ...c, arch: el.value, play: { ...c.play, form: -1, formN: 0 } });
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
}, true);
addEventListener("hashchange", () => {
  ui.tip = ui.ideas = "";
  ui.confirm = false;
  draw();
  scrollTo(0, 0);
  const after = ui.after;
  ui.after = "";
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
