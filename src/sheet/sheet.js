// The character's sheet: one page that reads as a person (who they are, what
// drives them, what they can do in their own words, their people, their power,
// what they carry), the Story it writes as they play, and Change, where all of
// it's edited. Doing something's roll.js, a line in the story's words.js, and
// where a power plugs in is plugs.js. Everything it knows about the rules is in
// rules.js, and every change goes through d.change(), which saves it and gives
// it an Undo.
import * as R from "./rules.js";
import { TIPS } from "./tips.js";
import { tip } from "../companion/tip.js";
import { plugsIn } from "./plugs.js";
import { makeRoll } from "./roll.js";
import { asPerm, bare, end, said } from "./words.js";

export const TABS = [["sheet", "Play"], ["roll", ""], ["story", "Story"], ["build", "Change"]];
// Places on the page that links and buttons go straight to. The first three
// were tabs of their own before.
export const PLACES = ["power", "bonds", "gear", "can", "so-far"];
const KIND = { body: ["Body", "Stamina"], mind: ["Mind", "Focus"], soul: ["Elemental", "Resolve"] };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function makeSheet(d) {
  const { esc, links, icon } = d;
  const ui = { sure: "", edit: "", ability: {}, step: 0 };

  const tipOf = (key, id = key) => {
    const x = TIPS[key];
    return tip(`sh-${id}`, [...x.say.map(esc), `<a href="${esc(links[x.to] ?? "/rules/")}">${esc(x.t)} in the rules</a>`], x.t);
  };
  const act = (a, more = {}) => `data-act="${a}"${Object.entries(more).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")}`;
  const btn = (label, a, more = {}, cls = "", off = false) => `<button type="button" class="button${cls ? ` ${cls}` : ""}" ${act(a, more)}${off ? " disabled" : ""}>${label}</button>`;
  const step = (n, a, more, { lo = 0, hi = 99, name = "" } = {}) => `<span class="sh-step" role="group" aria-label="${esc(name)}"><button type="button" ${act(a, { ...more, by: -1 })} aria-label="One less"${n <= lo ? " disabled" : ""}>−</button><output>${n}</output><button type="button" ${act(a, { ...more, by: 1 })} aria-label="One more"${n >= hi ? " disabled" : ""}>+</button></span>`;
  const fold = (key, title, glance, body, card = true) => `<${card ? 'section class="sh-card is-fold"' : "div"}><details data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary>${title}${glance ? ` <small>${glance}</small>` : ""}</summary>${body}</details></${card ? "section" : "div"}>`;
  const named = (z, x) => (z.names[x.key] ? `${esc(z.names[x.key])} <small>(${esc(x.name)})</small>` : esc(x.name));

  const X = { d, ui, tipOf, act, btn, step, fold, named, plural, cap, esc };
  const roll = makeRoll(X);
  X.roll = roll;

  // ------------------------------------------------------------ who they are

  // Their name, which is their three pools as well: a third each, Stamina,
  // Focus then Resolve, and each third empties from the top as it's spent or
  // hit. The numbers are in the bar at the bottom.
  function nameArt(ch, z) {
    const name = String(ch.name || "No name yet");
    // On one line if it'll go, and a line a word if it's too long for that.
    const all = Array.from(name).length;
    const long = all <= 14 ? Math.max(3, all) : Math.max(...name.split(/\s+/).map((w) => Array.from(w).length));
    const full = R.POOL_KEYS.map((k) => `--f-${R.POOLS[k].group}:${Math.round((z.play.pools[k] / R.poolMax(z, k)) * 100)}`).join(";");
    return `<h1 class="sh-name" style="--long:${long};${full}">${esc(name)}</h1>`;
  }
  const kindOf = (z) => (z.powers.length ? `${z.powers.map((p) => R.powerOf(p.key).name).join(" and ")}, at Power ${z.power}` : `Power ${z.power}`);
  // The band at the top. small's the one while they're doing something.
  function top(ch, z, { tools = "", back = { href: "/characters/", label: "Characters", act: "nav" }, small = false, brief = false } = {}) {
    const bar = `<div class="sh-bar"><a class="cc-back" href="${esc(back.href)}" data-act="${back.act}"${back.do ? ` data-do="${back.do}"` : ""}${back.t ? ` data-t="${back.t}"` : ""}>${icon.back}${esc(back.label)}</a><div class="cc-tools">${tools}</div></div>`;
    if (small) return `<header class="sh-band is-small">${bar}<h1 class="sr-only">${esc(ch.name || "Your character")}</h1></header>`;
    return `<header class="sh-band${brief ? " is-brief" : ""}">${bar}<div class="sh-who">${nameArt(ch, z)}${brief ? "" : `${z.concept ? `<p class="sh-concept${z.concept.length > 48 ? " is-long" : ""}">${esc(z.concept)}</p>` : ""}${z.about ? `<p class="sh-about">${esc(z.about)}</p>` : ""}<p class="sh-kind">${esc(kindOf(z))}</p>`}</div></header>`;
  }
  // The bar at the bottom: what they've got left, whatever screen it's on.
  function pools(z, { look = false } = {}) {
    const box = (k) => {
      const g = R.POOLS[k];
      const now = z.play.pools[k];
      const max = R.poolMax(z, k);
      const inner = `<span class="k"><b>${now}</b> ${g.name}</span><span class="sh-pips" aria-hidden="true">${max > 12 ? `<i class="is-bar"><b style="width:${Math.round((now / max) * 100)}%"></b></i>` : Array.from({ length: max }, (_, i) => `<i${i < now ? ' class="on"' : ""}></i>`).join("")}</span>`;
      const cls = `sh-pool is-${g.group}${now ? "" : " is-out"}`;
      return look ? `<div class="${cls}">${inner}<span class="sr-only">of ${max}</span></div>` : `<button type="button" class="${cls}" ${act("pool", { k })} aria-label="${g.name}, ${now} of ${max}">${inner}</button>`;
    };
    const gem = `<span class="k">Aura</span><span class="sh-gem" aria-hidden="true"></span>`;
    const aura = look ? `<div class="sh-pool is-aura${z.play.aura ? " is-held" : ""}">${gem}<span class="sr-only">${z.play.aura ? "held" : "none"}</span></div>` : `<button type="button" class="sh-pool is-aura${z.play.aura ? " is-held" : ""}" ${act("aura")} aria-label="Aura, ${z.play.aura ? "you’ve got it" : "you haven’t got it"}">${gem}</button>`;
    const going = plugsIn(z).flatMap(([p, plug]) => { const t = plug.strip?.(z); return t ? [look ? `<span>${esc(t)}</span>` : `<button type="button" ${act("tab", { t: "power" })}>${esc(t)}</button>`] : []; });
    return `${going.length ? `<div class="sh-going">${going.join("")}</div>` : ""}<div class="sh-vit">${R.POOL_KEYS.map(box).join("")}${aura}</div>`;
  }
  const nav = (ch, tab) => `<nav class="sh-tabs" aria-label="${esc(ch.name || "Your character")}">${TABS.filter(([, name]) => name).map(([k, name]) => `<a href="/characters/?c=${encodeURIComponent(ch.id)}${k === "sheet" ? "" : `&amp;t=${k}`}" ${act("tab", { t: k })}${k === tab ? ' aria-current="page"' : ""}>${name}</a>`).join("")}</nav>`;

  function view(ch, z, tab) {
    const doing = tab === "roll";
    const body = { sheet: page, roll: roll.view, story: storyTab, build: buildTab }[tab](ch, z);
    const b = doing ? { href: `/characters/?c=${encodeURIComponent(ch.id)}`, label: ch.name || "Back", act: "tab", t: "sheet" } : undefined;
    const go = tab === "roll" ? roll.dock(z) : `<div class="sh-go"><div class="sh-both">${roll.going(z) ? btn("Back to that roll", "r-back", {}, "primary") : btn("I do something", "do-it", {}, "primary")}${btn("Something’s coming at me", "defend", {}, "is-coming")}</div></div>`;
    return `${top(ch, z, { tools: d.tools(ch), small: doing, brief: tab !== "sheet", ...(b ? { back: b } : {}) })}${doing ? "" : nav(ch, tab)}<div class="sh-view is-${tab}">${body}</div>${tab === "build" ? "" : `<div class="sh-dock">${pools(z)}${tab === "story" ? "" : go}</div>`}`;
  }

  // ------------------------------------------------------------ the sheet

  // What they're after and what they can't leave alone, pulling two ways. Act
  // on either, once a scene, and it gets Resolve back.
  function drives(z, { look = false } = {}) {
    const back = R.half(R.poolMax(z, "resolve"));
    const full = z.play.pools.resolve >= R.poolMax(z, "resolve");
    const end = (verb) => (z.play.once.chase ? `${verb}, for the story` : full ? verb : `${verb}, get ${Math.min(back, R.poolMax(z, "resolve") - z.play.pools.resolve)} Resolve back`);
    const slab = (k, label, words, verb) => {
      const inner = `<span class="k">${label}</span><span class="t${words.length > 44 ? " is-long" : ""}">${words ? esc(words) : `Write ${k === "vice" ? "what you can’t leave alone" : "what you’re after"}`}</span>${look || !words ? "" : `<span class="s">${end(verb)}</span>`}`;
      return look ? `<div class="sh-drive is-${k}">${inner}</div>` : `<button type="button" class="sh-drive is-${k}" ${words ? act("drive", { k }) : act("tab", { t: "build" })}>${inner}</button>`;
    };
    if (look && !z.aspiration && !z.vice) return "";
    return `<div class="sh-drives">${slab("aspiration", "Aspiration", z.aspiration, "Chase it")}${slab("vice", "Vice", z.vice, "Give in")}</div>`;
  }

  // What they can do, in their own words. The number's there for the roll and
  // the words are what you look for.
  // What it is right now, with a pool on 0 taken off.
  const plus = (z, s) => { const n = R.rollOf(z, { skill: s }).bonus; return n < 0 ? `−${-n}` : `+${n}`; };
  function can(z, { look = false, heading = "h2" } = {}) {
    const row = (s, t, trait = false) => {
      const inner = `<span>${esc(t)}${trait ? " <i>a trait</i>" : ""}</span><small class="sh-tag is-${R.groupOf(s).key}">${R.SKILLS[s].name} ${plus(z, s)}</small>`;
      return `<li>${look ? `<div>${inner}</div>` : `<button type="button" ${act("do-line", { s, t })}>${inner}</button>`}</li>`;
    };
    const none = R.SKILL_KEYS.filter((s) => !R.ratingOf(z, s));
    const groups = R.GROUPS.filter((g) => g.skills.some((s) => R.ratingOf(z, s))).map((g) => `<section class="sh-group is-${g.key}"><${heading === "h2" ? "h3" : "h4"}>${g.name}</${heading === "h2" ? "h3" : "h4"}><ul class="sh-can">${g.skills.map((s) => z.perms[s].map((t) => row(s, t)).join("") + R.traitsOn(z, s).map((t) => row(s, t.t, true)).join("")).join("")}</ul></section>`).join("");
    const rest = none.length ? `<p class="sh-ask">Nothing written under these${look ? "" : ", and you can still try"}</p><div class="sh-just">${none.map((s) => (look ? `<span class="is-${R.groupOf(s).key}">${R.SKILLS[s].name} <small>${plus(z, s)}</small></span>` : `<button type="button" class="is-${R.groupOf(s).key}" ${act("roll-skill", { s })}>${R.SKILLS[s].name} <small>${plus(z, s)}</small></button>`)).join("")}</div>` : "";
    return `${groups}${rest}`;
  }

  // Who they've got history with. The ones they can lean on are on the left,
  // and the ones who've got something on them are on the right.
  function people(z, { look = false } = {}) {
    if (!z.bonds.length) return "";
    return `<ul class="sh-people">${z.bonds.map((b) => {
      const theirs = b.theirs.length > b.yours.length;
      const list = theirs ? b.theirs : b.yours;
      const left = R.callsLeft(b);
      const n = b.yours.length + b.theirs.length - 1;
      const inner = `<b>${esc(b.who || "Someone")}</b><small>${look ? (left ? `${plural(left, "call")} left` : "no calls left") : left ? `You can call on them ${left === 1 ? "once" : left === 2 ? "twice" : `${left} times`}` : R.levelOf(b) ? "Called on this session" : "No lines yet"}${look ? `, level ${R.levelOf(b)}` : ""}</small>${list.length ? `<span>${esc(theirs || n > 0 ? end(list.at(-1)) : list.at(-1))}${theirs ? " <i>They can use that against you.</i>" : ""}${n > 0 ? ` <i>And ${n} more.</i>` : ""}</span>` : ""}`;
      return `<li class="${theirs ? "is-theirs" : "is-yours"}${left ? "" : " is-spent"}">${look ? `<div>${inner}</div>` : `<button type="button" ${act("person", { id: b.id })}>${inner}</button>`}</li>`;
    }).join("")}</ul>`;
  }

  // Every line of one bond, in its two columns.
  function bondLines(z, b, look = false) {
    const lines = (side) => (b[side].length ? `<ul class="sh-lines">${b[side].map((t, i) => (look ? `<li>${esc(t)}</li>` : `<li><button type="button" class="t" ${act("bond-line", { id: b.id, side, i })}>${esc(t)}</button></li>`)).join("")}</ul>` : '<p class="sh-hint">Nothing yet.</p>');
    if (look) return `<div class="sh-two">${b.yours.length ? `<div class="is-yours"><h4>They can call on these</h4>${lines("yours")}</div>` : ""}${b.theirs.length ? `<div class="is-theirs"><h4>Can be used against them</h4>${lines("theirs")}</div>` : ""}</div>`;
    return `<div class="sh-two"><div class="is-yours"><h4>Yours to call on</h4>${lines("yours")}</div><div class="is-theirs"><h4>Theirs to use against you</h4>${lines("theirs")}</div></div>`;
  }

  // The last thing or two they did, where they pick what's next.
  const entry = (x) => `<li><button type="button" ${act("told", { id: x.id })}><span>${esc(x.t)}</span></button></li>`;
  function soFar(z) {
    const list = R.thisScene(z).slice(-2);
    return list.length ? `<section class="sh-sofar" id="sh-so-far"><ol class="sh-story">${list.map(entry).join("")}</ol><button type="button" class="sh-link" ${act("tab", { t: "story" })}>Read the whole story</button></section>` : '<div id="sh-so-far"></div>';
  }

  // What moving to the new rules left for this player to look at.
  const TODO = {
    skills: { b: "Where your permissions went", t: "We’ve put each one under the skill it seems to fit. Move any that landed wrong.", go: ["build", "Check them", "perms-edit"] },
    many: { b: "You’ve got more permissions than most", t: `New characters start with about ${R.START_PERMS}. You’ve kept every one you had, so ask your GM if that’s fine.` },
    power: { b: "Pick a power", t: (x) => `The old archetypes are gone${x.say ? ` (you had ${esc(x.say)})` : ""}. There are four powers so far, and you can go without one.`, go: ["power", "See them", "power", "more-powers"] },
    picks: { b: "Pick your first ability", t: "Your power came with you, and it plays a new way. Its abilities are yours to pick.", go: ["power", "Pick it"] },
    vice: { b: "Write a vice", t: "What you can’t leave alone. Giving in to it gets you Resolve back.", go: ["build", "Write it", "drives-edit"] },
    drives: { b: "Write an aspiration and a vice", t: "What you’re after, and what you can’t leave alone. Both get you Resolve back.", go: ["build", "Write them", "drives-edit"] },
    bonds: { b: "Your threads are bonds now", t: "Good ones are in your column and hostile ones are in theirs.", go: ["bonds", "Have a look"] },
  };
  function movedCard(ch, z) {
    const todo = z.moved?.todo ?? [];
    if (!todo.length) return "";
    const li = todo.map((x) => {
      const w = TODO[x.k];
      return w ? `<li><div><b>${w.b}</b><span>${typeof w.t === "function" ? w.t(x) : w.t}</span></div><div class="sh-row">${w.go ? btn(w.go[1], "tab", { t: w.go[0], ...(w.go[2] ? { at: w.go[2] } : {}), ...(w.go[3] ? { show: w.go[3] } : {}) }) : ""}${btn("Done", "todo", { k: x.k })}</div></li>` : "";
    }).join("");
    return `<section class="sh-card sh-moved" aria-labelledby="sh-moved-h"><h2 id="sh-moved-h">${esc(ch.name || "This character")}’s on the new rules</h2>
      <p>Everything you wrote came across. What the new rules have no place for is under <b>From the old sheet</b>, further down. <a href="/learn/">Learn the new rules</a> in ${d.cards} cards.</p>
      <details data-open="todo"${d.isOpen("todo") ? " open" : ""}><summary>${plural(todo.length, "thing")} to check</summary><ul class="sh-todo">${li}</ul></details><div class="sh-row"><button type="button" class="sh-link" ${act("todo", { k: "*" })}>${todo.length > 1 ? "I’ve checked them all" : "I’ve checked it"}</button></div></section>`;
  }
  const afterRage = (z) => `<div class="sh-warn"><p><b>Your Rage is over.</b> ${z.play.after === "lose" ? "You lose your next action." : "Your next action’s at -1 step."}</p><div class="sh-row">${btn("That action’s gone", "after-off")}</div></div>`;
  function oldCard(z) {
    if (!z.old.length) return "";
    return fold("old", "From the old sheet", "", `<p class="sh-hint">The new rules have no place for this, so none of it does anything now. It’s here so you don’t lose it.</p><dl class="sh-old">${z.old.map((s) => `<dt>${esc(s.head)}</dt>${s.lines.map((l) => `<dd>${esc(l)}</dd>`).join("")}`).join("")}</dl>`);
  }

  const part = (id, title, body, tipKey = "", more = "") => `<section class="sh-part" id="sh-${id}"><div class="sh-h"><div><h2>${title}</h2>${tipKey ? tipOf(tipKey, `p-${id}`) : ""}</div>${more}</div>${body}</section>`;

  const carry = (z) => `${z.items.length ? `<ul class="sh-carry">${z.items.map((x, i) => `<li><button type="button" ${act("item", { i })}><span>${esc(x.t)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ""}</button></li>`).join("")}</ul>` : ""}<form class="sh-add" data-form="item"><input name="t" maxlength="120" autocomplete="off" aria-label="Something new to carry" placeholder="${z.items.length ? "Something else you carry" : "Something you carry"}"><button class="button">Add</button></form>`;
  function page(ch, z) {
    const p = z.play;
    const wrong = R.isOut(z) ? `<div class="sh-warn" role="status"><p><b>All three pools are on 0, so you’re out of the scene.</b> What that looks like depends on where you are.</p></div>` : R.POOL_KEYS.filter((k) => !p.pools[k]).map((k) => `<div class="sh-warn is-${R.POOLS[k].group}"><p><b>You’re out of ${R.POOLS[k].name}.</b> ${R.POOLS[k].zero}</p></div>`).join("");
    const notes = `${wrong}${p.last ? `<div class="sh-warn"><p>You took stock, so you act last next round.</p><div class="sh-row">${btn("That round’s done", "last-off")}</div></div>` : ""}${p.after ? afterRage(z) : ""}`;
    const once = ["breath", "stock"].map((k) => { const r = R.RECOVER[k]; const max = R.poolMax(z, r.pool); const back = Math.min(R.half(max), max - p.pools[r.pool]); return `<li><div><b>${r.name}</b><small>${esc(r.text)} It takes your action.</small></div>${btn(p.once[k] ? "Done this scene" : back ? `${back} ${R.POOLS[r.pool].name} back` : "It’s full", "recover", { k }, "", Boolean(p.once[k]) || !back)}</li>`; }).join("");
    return `${movedCard(ch, z)}${drives(z)}${d.live.pointer(ch, z)}${notes}${soFar(z)}
      ${part("can", "What I can do", can(z) || "", "permissions")}
      ${part("bonds", "Who I’ve got history with", `${people(z)}${z.bonds.length ? "" : '<p class="sh-hint">A line about something that happened between you and someone else, in the crew or out in the world.</p>'}<div class="sh-row">${btn("Someone new", "bond-new-open")}</div>`, "bonds")}
      ${powerPart(z)}
      ${part("gear", "What I carry", `${carry(z)}`, "weapons")}
      ${part("quiet", "When there’s a moment", `<ul class="sh-list">${once}</ul><div class="sh-row is-even">${btn("Take a hit", "hit")}${btn("Rest", "rest")}${btn("New scene", "scene")}${btn("New session", "session")}</div><p class="sh-hint">A new scene gets your once-a-scene moves back. A new session gets you your Aura and your calls on people back.</p>`, "moment")}
      ${oldCard(z)}${d.camp(ch)}`;
  }

  // ------------------------------------------------------------ their power

  const costSay = (z, x) => (x.key === "deeper-sight" ? "2nd Focus" : x.cost);
  // How an ability's used off the sheet: the ones a roll's steps pay for are on
  // the roll, so here they only say so.
  function useRow(z, p, x) {
    const pre = { p: p.key, a: x.key };
    if (x.on || x.key === "deeper-sight" || x.key === "linked-fates" || x.key === "omen" || x.key === "dream-weaver") return "";
    if (x.steps || x.payIn === "steps") return `<p class="sh-hint">Spend it from the steps on a roll.</p>`;
    if (x.aura) return `<div class="sh-row">${btn("Spend your Aura", "aura-use", { k: x.key }, "", !z.play.aura || !z.play.pools.resolve)}</div>`;
    if (["enlarge-and-shrink", "planted-eye", "many-faces", "graft", "mimic", "adapt"].includes(x.key)) return `<div class="sh-row">${btn("Grow it", "grow", { ...pre }, "", x.key === "adapt" && Boolean(z.play.once.adapt))}</div>`;
    if (x.key === "reabsorb") return `<p class="sh-hint">${z.play.once.reabsorb ? "Used this scene." : "It’s on each trait you hold."}</p>`;
    if (x.pay || x.per) return `<div class="sh-row">${btn("Use it", "ability", pre)}</div>`;
    return "";
  }
  // Their abilities, a name and a price each till one's tapped.
  const abilities = (z, p, rule, look = false) => p.picks.length ? `<div class="sh-abils">${p.picks.map((k) => rule.menu.find((m) => m.key === k)).map((x) => { const key = `ab-${p.key}-${x.key}`; return `<details data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary><b>${named(z, x)}</b><small>${esc(costSay(z, x))}</small></summary><p>${esc(x.text)}</p>${look ? "" : useRow(z, p, x)}</details>`; }).join("")}</div>` : '<p class="sh-hint">Nothing picked yet.</p>';
  const NTH = { 1: "1st", 3: "3rd", 5: "5th", 7: "7th", 9: "9th" };
  const unlockList = (z, p, rule) => `<ol class="sh-un">${rule.unlocks.map((u) => `<li data-at="${u.at}"${p.picks.length >= u.at ? "" : ' class="is-shut"'}><b>${esc(u.name)}</b>${p.picks.length >= u.at ? "" : ` <small>(with your ${NTH[u.at]} pick)</small>`}<br>${esc(u.text)}</li>`).join("")}</ol>`;

  // Each power's own tracker, where it's drawn in full. A new power's goes
  // here, and its line in the bar at the bottom in plugs.js.
  const TRACK = {
    summoner(z, pw) {
      const p = z.play;
      const out = p.bound.filter((b) => b.out);
      const die = R.summonDie(z);
      return `<div class="sh-track"><div><span class="big">${p.summons}</span> ${p.summons === 1 ? "summon" : "summons"} ${tipOf("host")}${z.names.host && p.summons ? `<small class="sh-host">${esc(z.names.host)}</small>` : ""}</div>${btn(`Call your host (d${die}s)`, "host", {}, "primary")}</div>
        <div class="sh-line"><div>Move it by hand</div>${step(p.summons, "summons", {}, { hi: 9999, name: "Summons" })}</div>
        ${fold("bound", "The bound", `${plural(p.bound.length, "pact")} of ${R.pactsOf(z)}${out.length ? `, ${out.length} out` : ""}`, `${p.bound.length ? `<ul class="sh-list">${p.bound.map((b) => boundRow(z, b)).join("")}</ul>` : '<p class="sh-hint">A foe at or below your Power that drops can be bound for free.</p>'}<div class="sh-row">${btn("Bind a foe", "bind")}${tipOf("bound")}</div>`, false)}
        ${R.hasPick(z, "summoner", "true-name") ? `<label class="sh-f">True name <small>For the bound you’ve given one to</small><input data-in="trueName" maxlength="80" autocomplete="off" value="${esc(pw.trueName)}"></label><label class="sh-f">Its signature move<textarea class="is-line" data-in="signature" maxlength="300" rows="${pw.signature.length > 34 ? 2 : 1}">${esc(pw.signature)}</textarea></label>` : ""}`;
    },
    oracle(z, pw) {
      const linked = R.hasPick(z, "oracle", "linked-fates");
      return `${pw.picks.length >= 3 ? `<label class="sh-f">Your number <small>Roll it and you gain an Aura</small><select data-in="number">${[0, ...Array.from({ length: 19 }, (_, i) => i + 1)].map((n) => `<option value="${n}"${pw.number === n ? " selected" : ""}>${n || "Pick one"}</option>`).join("")}</select></label>` : ""}
        <p class="sh-hint sh-row">Foresight’s on every roll you make, once a roll, after the die’s landed.</p>
        ${pw.picks.length >= 9 ? `<div class="sh-row">${btn(z.play.once.truth ? "Truth declared this session" : "Declare a foreseen truth", "truth", {}, "", Boolean(z.play.once.truth))}</div>` : ""}
        ${linked ? `<h3 class="sh-row">Linked Fates</h3><p class="sh-hint">Pick up to 3 at the end of every downtime. You can help once on each of their rolls.</p>${[0, 1, 2].map((i) => `<label class="sh-f"><span class="sr-only">Person ${i + 1}</span><input data-in="linked" data-i="${i}" maxlength="60" placeholder="Someone you’re linked with" value="${esc(z.play.linked[i] ?? "")}"></label>`).join("")}
          <div class="sh-row">${btn("Give 1 step, 1 Focus", "link-step", { n: 1 }, "", !R.canPay(z, "focus", 1))}${R.hasPick(z, "oracle", "deeper-sight") ? btn("Give 2 steps, 2 Focus", "link-step", { n: 2 }, "", !R.canPay(z, "focus", 2)) : ""}</div>` : ""}`;
    },
    berserker(z) {
      const p = z.play;
      const max = R.poolMax(z, "stamina");
      return `<div class="sh-track${p.rage ? " sh-rage" : ""}"><div><span class="big">${p.fury}<small>/${max}</small></span> Fury ${tipOf("fury")}</div>${step(p.fury, "fury", {}, { hi: max, name: "Fury" })}</div>
        ${p.rage ? `<div class="sh-warn"><p><b>You’re in a Rage.</b> Hits drain your Fury first, and you can’t retreat or hold back.</p>${R.unlocked(z, "berserker", 5) ? `<div class="sh-row">${btn("New round, 1 Fury back", "rage-round", {}, "", p.fury >= max)}</div>` : ""}</div>` : ""}`;
    },
    shifter(z) {
      const p = z.play;
      const pts = R.traitPoints(z);
      const used = R.pointsUsed(z);
      return `<div class="sh-track"><div><span class="big">${pts - used}<small>/${pts}</small></span> trait ${pts === 1 ? "point" : "points"} free ${tipOf("traits")}</div>${btn("Grow a trait", "grow", { p: "shifter", a: "" }, "primary", used >= pts)}</div>
        ${p.traits.length ? `<ul class="sh-list">${p.traits.map((t) => `<li><div><b>${esc(t.t)}</b><small>${KIND[t.kind][0]} trait on ${R.SKILLS[t.skill].name}${t.pts > 1 ? `, ${t.pts} points` : ""}${t.lasting ? ", stays between scenes" : ""}</small></div>${btn("Change", "trait", { id: t.id })}</li>`).join("")}</ul>` : '<p class="sh-hint sh-row">No traits grown.</p>'}
        ${p.copy ? `<div class="sh-warn"><p><b>Your copy’s out.</b> It acts on its own with your skills and Power.</p>${R.POOL_KEYS.map((k) => `<div class="sh-line"><div>${R.POOLS[k].name}</div>${step(p.copy[k], "copy", { k }, { name: `Your copy’s ${R.POOLS[k].name}` })}</div>`).join("")}<div class="sh-row">${btn("It’s gone", "copy-off")}</div></div>` : ""}`;
    },
  };
  const boundRow = (z, b) => `<li class="sh-abil"><h3>${esc(b.name)}</h3><span class="sh-cost">challenge ${b.ch}, +${R.boundBonus(b.ch)}</span>${b.note ? `<p>${esc(b.note)}</p>` : ""}
    <div class="sh-line"><div>${b.hits} of ${b.max} hits</div>${step(b.hits, "bound-hits", { id: b.id }, { hi: b.max, name: `${b.name}’s hits` })}</div>
    <div class="sh-row">${b.out ? btn("Send it back", "bound-out", { id: b.id }) : b.stored ? btn("Call it out, free", "bound-out", { id: b.id }) : btn(`Call it up, ${R.boundCost(b.ch)} summons`, "bound-out", { id: b.id }, "", z.play.summons < R.boundCost(b.ch) || b.ch > z.power)}
    ${R.hasPick(z, "summoner", "recall") && b.out && !z.play.bound.some((x) => x.stored) ? btn(`Recall it, ${b.ch} Focus`, "bound-store", { id: b.id }, "", !R.canPay(z, "focus", b.ch)) : ""}${btn("Change", "bind", { id: b.id })}</div></li>`;

  function powerPart(z) {
    const have = z.powers.map((p, i) => {
      const rule = R.powerOf(p.key);
      const next = R.nextUnlock(z, p.key);
      const auras = p.picks.length ? rule.aura.map((a) => { const key = `ab-${p.key}-aura`; return `<details data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary><b>${esc(a.name)}</b><small>your Aura</small></summary><p>${esc(a.text)}</p><div class="sh-row">${btn("Spend your Aura", "aura-use", { k: p.key }, "", !z.play.aura || !z.play.pools.resolve)}</div></details>`; }).join("") : "";
      return `<section class="sh-part"${i ? "" : ' id="sh-power"'}><div class="sh-h"><div><h2>${rule.name}</h2>${tipOf("picks", `picks-${p.key}`)}</div>${btn(p.picks.length ? "Change your picks" : "Pick your first", "picks", { p: p.key }, p.picks.length ? "" : "primary")}</div>
        <p class="sh-hint">${esc(rule.line)} <a href="/rules/${rule.slug}/">Read the rules</a></p>
        ${p.picks.length ? TRACK[p.key]?.(z, p) ?? "" : `<div class="sh-warn"><p>Pick your first ability and it unlocks <b>${esc(rule.unlocks[0].name.replace(/, on d4s$/, ""))}</b>.</p></div>`}
        ${abilities(z, p, rule).replace(/<\/div>$/, `${auras}</div>`)}
        ${fold(`un-${p.key}`, "Unlocks", next ? `next with your ${NTH[next.at]} pick` : "all of them", unlockList(z, p, rule), false)}</section>`;
    }).join("");
    const rest = R.POWERS.filter((r) => !z.powers.some((p) => p.key === r.key));
    const pick = `<ul class="sh-made">${rest.map((r) => `<li><h3>${r.name}</h3><p>${esc(r.line)}</p>${btn(`Take the ${r.name.toLowerCase()}`, "power-add", { p: r.key }, have ? "" : "primary")}</li>`).join("")}</ul>`;
    if (!have) return part("power", "Powers", `<p class="sh-hint">You can go without one. If you take one, it comes with its own way to play.</p>${fold("more-powers", "See the powers", "", pick, false)}`, "picks");
    return `${have}${rest.length ? fold("more-powers", "Take another power", "", pick, false) : ""}`;
  }

  // ------------------------------------------------------------ the story

  // Everything they've done, a session at a time with the newest first, and
  // each one in the order it happened.
  function storyList(z, look = false) {
    const runs = [];
    for (const x of z.story) {
      if (x.k === "session" || !runs.length) runs.push({ t: x.k === "session" ? x.t : "", at: [] });
      if (x.k !== "session") runs.at(-1).at.push(x);
    }
    return runs.reverse().map((run) => `<section class="sh-run">${run.t ? `<h3>${esc(run.t)}</h3>` : ""}<ol class="sh-story">${run.at.map((x) => (x.k ? `<li class="is-break">${look ? `<div>${esc(x.t || "A new scene")}</div>` : `<button type="button" ${act("told", { id: x.id })}>${esc(x.t || "A new scene")}</button>`}</li>` : `<li>${look ? `<div><span>${esc(x.t)}</span>${x.n ? `<small>${esc(x.n)}</small>` : ""}</div>` : `<button type="button" ${act("told", { id: x.id })}><span>${esc(x.t)}</span>${x.n ? `<small>${esc(x.n)}</small>` : ""}</button>`}</li>`)).join("")}</ol></section>`).join("");
  }
  function storyTab(ch, z) {
    const n = z.story.filter((x) => !x.k).length;
    return `${part("told", "The story so far", `${n ? "" : `<p class="sh-hint">Nothing’s written yet. Every roll writes a line here in ${esc(ch.name || "your character")}’s own words, and you can change any of them.</p>`}
        <form class="sh-add" data-form="tell"><input name="t" maxlength="400" autocomplete="off" required aria-label="Add a line of your own" placeholder="Add a line of your own"><button class="button">Add</button></form>
        ${storyList(z)}${n ? `<div class="sh-row">${btn("Copy it all", "story-copy")}</div>` : ""}${z.story.length >= R.MOST.story ? `<p class="sh-hint">This keeps the last ${R.MOST.story} lines, so copy the old ones out if you want them.</p>` : ""}`)}
      ${part("notes", '<label for="sh-notes-in">Notes</label>', `<textarea id="sh-notes-in" data-in="notes" maxlength="${R.MOST.notes}" rows="10">${esc(z.notes)}</textarea>`)}`;
  }

  // ------------------------------------------------------------ changing them

  function permsEdit(z, g) {
    return `<section class="sh-card sh-group is-${g.key}"><div class="sh-h"><h3>${g.name}</h3><small class="sh-hint">${R.POOLS[g.pool].name} ${R.poolMax(z, g.pool)}</small></div><ul class="sh-skills">${g.skills.map((s) => `<li><div class="sh-skill"><b>${R.SKILLS[s].name} <span class="n">+${R.bonusOf(z, s)}</span></b><small class="sh-hint">${esc(R.SKILLS[s].for)}</small></div>
      ${z.perms[s].length ? `<ul class="sh-lines">${z.perms[s].map((t, i) => `<li><button type="button" class="t" ${act("perm", { s, i })}>${esc(t)}</button></li>`).join("")}</ul>` : ""}
      <form class="sh-add" data-form="perm" data-s="${s}"><input name="t" maxlength="200" autocomplete="off" aria-label="A new permission under ${R.SKILLS[s].name}" placeholder="I can…"><button class="button">Add</button></form></li>`).join("")}</ul></section>`;
  }
  const words = (key, label, value, hint = "", max = 300) => `<label class="sh-f">${label}${hint ? ` <small>${hint}</small>` : ""}${key === "name" ? `<input data-in="${key}" maxlength="${max}" autocomplete="off" value="${esc(value)}">` : `<textarea class="is-line" data-in="${key}" maxlength="${max}" rows="${value.length > 34 ? 2 : 1}">${esc(value)}</textarea>`}</label>`;
  const aboutCard = (ch, z) => `<section class="sh-card"><div class="sh-h"><div><h2>Who you are</h2>${tipOf("concept")}</div></div>
      ${words("name", "Name", ch.name ?? "", "", 80)}${words("concept", "Concept", z.concept, "One line about who you are", 200)}${words("about", "Anything else", z.about, "Pronouns, looks, where you’re from")}</section>`;
  const drivesCard = (z) => `<section class="sh-card" id="sh-drives-edit"><div class="sh-h"><div><h2>What drives you</h2>${tipOf("drives", "drives-b")}</div></div>${words("aspiration", "Aspiration", z.aspiration, "What you’re after")}${words("vice", "Vice", z.vice, "What you can’t leave alone")}</section>`;
  const permsCard = (z) => `<div class="sh-h" id="sh-perms-edit"><div><h2>What you can do</h2>${tipOf("permissions")}</div><small class="sh-hint">${R.permCount(z)} written, start with about ${R.START_PERMS} ${tipOf("start")}</small></div><p class="sh-hint">Things you can do because of who you are, one line each. ${R.permCount(z) ? "Tap one to change it or move it to another skill." : "Each one makes its skill 3 better."}</p><div class="sh-cols is-3">${R.GROUPS.map((g) => permsEdit(z, g)).join("")}</div>`;

  function buildTab(ch, z) {
    return `<div class="sh-cols">${aboutCard(ch, z)}<div>${drivesCard(z)}<section class="sh-card"><div class="sh-line"><div>Power ${tipOf("power")}</div>${step(z.power, "power", {}, { lo: 1, hi: R.MAX_POWER, name: "Power" })}</div></section></div></div>
      ${permsCard(z)}
      <section class="sh-card"><div class="sh-h"><div><h2>${z.powers.length ? z.powers.map((p) => R.powerOf(p.key).name).join(" and ") : "A power"}</h2></div>${btn(z.powers.length ? "Go to it" : "Pick a power", "tab", { t: "power", at: "power", ...(z.powers.length ? {} : { show: "more-powers" }) })}</div><p class="sh-hint">${z.powers.length ? z.powers.map((p) => plural(p.picks.length, "pick")).join(" and ") : "None yet."}</p>
        ${z.powers.map((p) => `<div class="sh-row"><button type="button" class="sh-link" ${act("power-drop", { p: p.key })}>${ui.sure === `drop-${p.key}` ? `Tap again to take the ${R.powerOf(p.key).name.toLowerCase()} off` : `Take the ${R.powerOf(p.key).name.toLowerCase()} off`}</button></div>`).join("")}</section>
      ${fold("names", "Call them your own way", "Harder, Shift and Open up", `<p class="sh-hint">Call them something that fits your concept.</p>${R.UNIVERSAL.map((x) => `<label class="sh-f">${x.name} <small>${esc(x.text)}</small><input data-in="own" data-k="${x.key}" maxlength="60" autocomplete="off" value="${esc(z.names[x.key] ?? "")}"></label>`).join("")}`)}
      <section class="sh-card"><h2>This character</h2><div class="sh-row">${btn("Print the sheet", "print")}${btn("Make a copy", "copy-char")}${btn(ui.sure === "delete" ? `Tap again to delete ${esc(ch.name || "them")}` : "Delete them", "delete", {}, "danger")}</div>
        ${ch.build || ch.state ? '<p class="sh-hint">The sheet they had on the old rules is still saved underneath, untouched.</p>' : ""}</section>`;
  }

  // ------------------------------------------------------------ making one

  const STEPS = ["You", "Skills", "Power", "Drives", "Bond"];
  // Who they are so far, so it reads as somebody from the first word typed.
  const soFarLine = (ch, z) => `<div class="sh-who"><h1 class="sh-name is-plain" data-making="name" style="--long:${Math.max(6, Array.from(ch.name || "Someone new").length)}">${esc(ch.name || "Someone new")}</h1><p class="sh-concept" data-making="concept">${esc(z.concept || "Start with a line about who they are.")}</p></div>`;
  function makeView(ch, z) {
    const i = Math.min(ui.step, STEPS.length - 1);
    const bodies = [
      () => `${aboutCard(ch, z)}<p class="sh-hint">Nobody hands you a set of powers. Write the idea and build it yourself. It saves as you go.</p>`,
      () => permsCard(z),
      () => `${z.powers.length ? z.powers.map((p) => { const r = R.powerOf(p.key); return `<section class="sh-card"><div class="sh-h"><h2>${r.name}</h2>${btn(p.picks.length ? "Change your picks" : "Pick your first ability", "picks", { p: p.key }, p.picks.length ? "" : "primary")}</div><p>${esc(r.line)}</p>${p.picks.length ? `<ul class="sh-list">${R.unlocksIn(z, p.key).map((u) => `<li><div><b>${esc(u.name)}</b><small>${esc(u.text)}</small></div></li>`).join("")}</ul>` : ""}${abilities(z, p, r, true)}<div class="sh-row"><button type="button" class="sh-link" ${act("power-drop", { p: p.key })}>${ui.sure === `drop-${p.key}` ? "Tap again to take it off" : "Take it off"}</button></div></section>`; }).join("") : `<div class="sh-h"><div><h2>Pick a power</h2>${tipOf("picks")}</div></div><p>Each one plays its own way. Take one and you pick your first ability from it, and you can take it off again. Go without if none of them fits your concept.</p><ul class="sh-made">${R.POWERS.map((r) => `<li><h3>${r.name}</h3><div><p>${esc(r.line)}</p>${fold(`about-${r.key}`, "What it does", "", `<p><b>${esc(r.unlocks[0].name)}.</b> ${esc(r.unlocks[0].text)}</p><p>Then you pick from ${r.menu.map((m) => esc(m.name)).join(", ")}.</p>`, false)}</div>${btn(`Take the ${r.name.toLowerCase()}`, "power-add", { p: r.key })}</li>`).join("")}</ul>`}`,
      () => drivesCard(z),
      () => `<div class="sh-h"><div><h2>Someone you’ve got history with</h2>${tipOf("bonds")}</div></div>${people(z)}<section class="sh-card">${bondForm()}</section><div class="sh-h"><h2>What you carry</h2></div>${carry(z)}`,
    ];
    const done = [Boolean(ch.name && z.concept), R.permCount(z) > 0, z.powers.some((p) => p.picks.length), Boolean(z.aspiration && z.vice), z.bonds.length > 0];
    return `<header class="sh-band"><div class="sh-bar"><a class="cc-back" href="/characters/" data-act="nav">${icon.back}Characters</a><div class="cc-tools">${d.tools(ch)}</div></div>${soFarLine(ch, z)}</header>
      <div class="sh-view is-making"><ol class="sh-mk" aria-label="Making a character">${STEPS.map((s, k) => `<li><button type="button" ${act("step", { k })}${k === i ? ' aria-current="step"' : ""} class="${done[k] ? "is-done" : ""}">${s}</button></li>`).join("")}</ol>
      ${bodies[i]()}
      <div class="sh-row is-even">${i ? btn("Back", "step", { k: i - 1 }) : ""}${i < STEPS.length - 1 ? btn("Next", "step", { k: i + 1 }, "primary") : btn(ch.name ? `Play ${esc(ch.name)}` : "Finish", "made", {}, "primary")}</div></div>`;
  }
  const bondForm = () => `<form data-form="bond-new"><label class="sh-f">Who are they?<input name="who" maxlength="80" autocomplete="off" required></label><label class="sh-f">What happened between you?<input name="t" maxlength="300" autocomplete="off" required placeholder="Jack saved my life"></label>
        <fieldset class="sh-side"><legend>Whose line is it?</legend><label><input type="radio" name="side" value="yours" checked><span><b>Yours</b>, to call on</span></label><label><input type="radio" name="side" value="theirs"><span><b>Theirs</b>, to use against you</span></label></fieldset>
        <div class="sh-row"><button class="button primary">Add the bond</button></div></form>`;

  // ------------------------------------------------------------ the dialogs

  const head = (title, more = "") => `<div class="dlg-head"><h2 id="dlg-title">${title}</h2>${more}<button type="button" class="sh-x" data-act="close" aria-label="Close">✕</button></div>`;
  const foot = (html) => `<div class="dlg-foot">${html}</div>`;
  const DLG = {
    pool(g, z) {
      const k = g.k;
      const p = R.POOLS[k];
      const max = R.poolMax(z, k);
      const more = Object.entries(R.RECOVER).find(([, r]) => r.pool === k);
      return `${head(p.name, tipOf(k, `dlg-${k}`))}<div class="dlg-body"><div class="sh-line"><div>What you’ve got, of ${max}</div>${step(z.play.pools[k], "pool-by", { k }, { hi: max, name: p.name })}</div>
        <p class="sh-hint">${R.poolParts(z, k).map(([a, n]) => `${a}: ${n}`).join(" · ")}</p>
        <p>What hits it: ${esc(p.hits)}. On 0: ${esc(p.zero.charAt(0).toLowerCase() + p.zero.slice(1))} With all three on 0, you’re out of the scene.</p><p class="sh-hint">It’s the ${{ stamina: "first", focus: "middle", resolve: "last" }[k]} third of your name at the top, which empties as this does.</p>
        <div class="sh-row is-even">${btn("Take a hit", "hit", { k }, "primary")}${btn(z.play.once[more[0]] ? `${more[1].name} (done)` : more[1].name, "recover", { k: more[0], dlg: 1 }, "", Boolean(z.play.once[more[0]]) || z.play.pools[k] >= max)}${btn("Rest", "rest")}</div></div>`;
    },
    // A hit, from a roll or not, with what this character can do about it.
    hit(g, z) {
      const n = Math.max(0, g.n - (g.soak ?? 0));
      const k = g.k;
      const over = Math.max(0, n - z.play.pools[k] - (k === "stamina" && z.play.rage ? z.play.fury : 0));
      const spill = over ? `<div class="sh-warn"><p>Your ${R.POOLS[k].name} only has ${z.play.pools[k]}, so ${over} ${over === 1 ? "spills" : "spill"} over at double. That’s ${over * 2} off another pool.</p><div class="sh-seg" role="group" aria-label="Which pool it spills into">${R.POOL_KEYS.filter((x) => x !== k).map((x) => `<button type="button" ${act("hit-then", { k: x })} aria-pressed="${(g.then ?? spillTo(z, k)) === x}">${R.POOLS[x].name} ${z.play.pools[x]}</button>`).join("")}</div></div>` : "";
      const traits = z.play.traits.filter(() => R.picksIn(z, "shifter"));
      const shrug = R.hasPick(z, "berserker", "shrug-it-off") && n > 0;
      return `${head("Take a hit", tipOf("hit"))}<div class="dlg-body"><div class="sh-line"><div>How much</div>${step(g.n, "hit-n", {}, { hi: 60, name: "Damage" })}</div>
        <div class="sh-seg" role="group" aria-label="Which pool">${R.POOL_KEYS.map((x) => `<button type="button" ${act("hit-k", { k: x })} aria-pressed="${x === k}">${R.POOLS[x].name}</button>`).join("")}</div>
        <p class="sh-hint sh-row">${cap(R.POOLS[k].hits)}. The threat picks the pool, so ask your GM if you’re not sure.</p>
        ${k === "stamina" && z.play.rage ? '<p class="sh-hint">You’re in a Rage, so it comes off your Fury first.</p>' : ""}${spill}
        ${traits.length ? `<div class="sh-do"><h3>Lose a trait instead</h3><ul class="sh-list">${traits.map((t) => `<li><div>${esc(t.t)}<small>Ignores ${R.soakOf(z, t)}</small></div><button type="button" class="button" ${act("hit-soak", { id: t.id })} aria-pressed="${g.lose === t.id}">${g.lose === t.id ? "Losing it" : "Lose it"}</button></li>`).join("")}</ul></div>` : ""}
        ${shrug ? `<div class="sh-do"><h3>Shrug it off</h3><p class="sh-hint">If it came from failing a physical roll, pay ${n} and take nothing.</p><div class="sh-row">${btn(`${n} Fury`, "hit-shrug", { w: "fury" }, "", z.play.fury < n)}${btn(`${n} Stamina`, "hit-shrug", { w: "stamina" }, "", z.play.pools.stamina < n)}</div></div>` : ""}</div>
        ${foot(btn(n ? `Take ${n}` : "Take nothing", "hit-go", {}, "primary"))}`;
    },
    aura(g, z) {
      const has = Boolean(z.play.aura);
      const shut = !z.play.pools.resolve;
      const mine = z.powers.filter((p) => p.picks.length).flatMap((p) => { const r = R.powerOf(p.key); return [...r.aura.map((a) => ({ ...a, key: p.key })), ...r.menu.filter((m) => m.aura && p.picks.includes(m.key))]; });
      return `${head("Aura", tipOf("aura"))}<div class="dlg-body">${shut ? '<div class="sh-warn"><p>Your Resolve’s on 0, so you can’t use Aura.</p></div>' : ""}
        ${has ? `<ul class="sh-list">${[...R.AURA_USES, ...mine].map((a) => `<li><div><b>${esc(a.name)}</b><small>${esc(a.text)}</small></div>${btn("Spend it", "aura-use", { k: a.key }, "", shut)}</li>`).join("")}</ul>` : "<p>You haven’t got one right now. You get it at the start of every session, on a natural 20, or when the GM gives you one.</p>"}</div>
        ${foot(has ? btn("Give it to a friend", "aura-give") : btn("I’ve got one", "aura-get", {}, "primary"))}`;
    },
    rest(g, z) {
      const ask = (k) => `<fieldset class="sh-q is-${R.POOLS[k].group}"><legend>${R.POOLS[k].name} <small>${z.play.pools[k]} of ${R.poolMax(z, k)}${short(k) && short(k) <= R.half(R.poolMax(z, k)) ? ", and resting fills it" : ""}</small></legend>${R.QUESTIONS[k].map((q, i) => { const last = z.play.asked[k] === i; return `<button type="button" ${act("rest-q", { k, i })} aria-pressed="${g.a[k] === i}"${last ? " disabled" : ""}>${esc(q)}${last ? " <small>You answered this last time</small>" : ""}</button>`; }).join("")}${g.a[k] == null ? "" : `<label class="sh-f">What do you say?<textarea data-in="g-say" data-k="${k}" maxlength="300" rows="2">${esc(g.say[k] ?? "")}</textarea></label>`}</fieldset>`;
      // What they're short of comes first.
      const short = (k) => R.poolMax(z, k) - z.play.pools[k];
      const need = R.POOL_KEYS.filter(short).sort((a, b) => short(b) - short(a));
      const full = R.POOL_KEYS.filter((k) => !short(k));
      return `${head("Rest", tipOf("rest"))}<div class="dlg-body"><p>You get half of every pool back. Tap a question and answer it out loud, in character, and that pool fills. Write the answer down if you want to keep it.</p>${need.map(ask).join("")}${full.length ? fold("rest-full", need.length ? "Already full" : "They’re all full", full.map((k) => R.POOLS[k].name).join(", "), full.map(ask).join(""), false) : ""}</div>
        ${foot(btn("Rest", "rest-go", {}, "primary"))}`;
    },
    host(g, z) {
      const greater = Boolean(g.greater);
      const die = R.summonDie(z, greater);
      const pools = R.waysToPay(z, "resolve", 1);
      const from = pools.includes(g.from) ? g.from : pools[0];
      const max = from === "resolve" ? z.play.pools.resolve : Math.floor((z.play.pools[from] ?? 0) / 2);
      const n = Math.max(1, Math.min(max || 1, g.n));
      g.n = n;
      g.from = from;
      if (g.got) return `${head("Your host")}<div class="dlg-body sh-roll"><p class="sh-verdict">${plural(g.got.reduce((a, b) => a + b, 0), "summon")}</p><p class="sh-hint">You rolled ${g.got.join(", ")}. That’s ${z.play.summons} in all, and they’re here till the end of the scene.</p></div>${foot(btn("Done", "close", {}, "primary"))}`;
      if (!pools.length) return `${head("Call your host")}<div class="dlg-body"><p>You haven’t got anything left to pay with.</p></div>`;
      return `${head("Call your host", tipOf("host", "host-d"))}<div class="dlg-body"><div class="sh-line"><div>How many d${die}s</div>${step(n, "host-n", {}, { lo: 1, hi: max, name: "Summon dice" })}</div>
        <div class="sh-seg" role="group" aria-label="What pays for it">${R.POOL_KEYS.map((k) => `<button type="button" ${act("host-from", { k })} aria-pressed="${k === from}"${pools.includes(k) ? "" : " disabled"}>${R.POOLS[k].name}</button>`).join("")}</div>
        <label class="sh-f">Who comes? <small>Only if you want it in your story</small><input data-in="host" maxlength="60" autocomplete="off" placeholder="The drowned, crows, old soldiers" value="${esc(z.names.host ?? "")}"></label>
        <p class="sh-hint sh-row">Costs ${from === "resolve" ? n : n * 2} ${R.POOLS[from].name}${from === "resolve" ? "" : ", since it’s double from another pool"}.</p>
        ${R.hasPick(z, "summoner", "greater-call") ? `<div class="sh-row"><button type="button" class="button" ${act("host-greater")} aria-pressed="${greater}"${z.play.aura && z.play.pools.resolve ? "" : " disabled"}>${greater ? "Greater call’s on, and it costs your Aura" : "Greater call, for your Aura"}</button></div>` : ""}</div>
        ${foot(`${btn(`Roll ${n}d${die}`, "host-go", {}, "primary")}<form class="sh-add" data-form="host-real"><input name="n" type="number" inputmode="numeric" min="${n}" max="${n * die}" aria-label="The total on your own dice" placeholder="Total"><button class="button">Use it</button></form>`)}`;
    },
    bind(g, z) {
      const b = z.play.bound.find((x) => x.id === g.id);
      const full = !b && z.play.bound.length >= R.pactsOf(z);
      return `<form class="sh-form" data-form="bind" data-id="${esc(b?.id ?? "")}">${head(b ? esc(b.name) : "Bind a foe", tipOf("bound", "bound-d"))}<div class="dlg-body">${full ? `<div class="sh-warn"><p>Your ${plural(R.pactsOf(z), "pact")} ${R.pactsOf(z) === 1 ? "is" : "are"} full, so this one takes the place of one you’ve got.</p></div><label class="sh-f">Let go of<select name="swap">${z.play.bound.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select></label>` : ""}
        <label class="sh-f">What is it?<input name="name" maxlength="80" autocomplete="off" required value="${esc(b?.name ?? "")}"></label>
        <label class="sh-f">Its challenge <small>your Power, ${z.power}, at most</small><input name="ch" type="number" inputmode="numeric" min="1" max="${Math.max(b?.ch ?? 1, Math.min(10, z.power))}" required value="${b?.ch ?? 1}"></label>
        <label class="sh-f">Its hits <small>what it had as a foe</small><input name="max" type="number" inputmode="numeric" min="1" max="999" required value="${b?.max ?? 1}"></label>
        <label class="sh-f">What it can do<input name="note" maxlength="300" autocomplete="off" value="${esc(b?.note ?? "")}"></label></div>
        ${foot(`<button class="button primary">${b ? "Save" : "Bind it"}</button>${b ? btn(ui.sure === `unbind-${b.id}` ? "Tap again to let it go" : "Let it go", "unbind", { id: b.id }) : ""}`)}</form>`;
    },
    grow(g, z) {
      const x = R.powerOf("shifter").menu.find((m) => m.key === g.a);
      const fixed = { "enlarge-and-shrink": "body", "planted-eye": "mind", "many-faces": "mind" }[g.a];
      const kind = fixed ?? g.tk;
      const pool = R.traitPool[kind];
      const free = g.a === "adapt";
      const size = g.a === "enlarge-and-shrink";
      const quick = R.unlocked(z, "shifter", 7);
      const cost = free ? 0 : size ? g.size : g.how === "double" ? 4 : 2;
      const pts = g.how === "points" && !free ? 2 : 1;
      const left = R.traitPoints(z) - R.pointsUsed(z);
      const skills = R.GROUPS.find((q) => q.key === kind).skills;
      const can = left >= pts && R.canPay(z, pool, cost);
      return `<form class="sh-form" data-form="grow">${head(x ? esc(x.name) : "Grow a trait", tipOf("traits", "traits-d"))}<div class="dlg-body">${x ? `<p class="sh-hint">${esc(x.text)}</p>` : ""}
        ${fixed ? "" : `<div class="sh-seg" role="group" aria-label="What kind">${Object.entries(KIND).map(([k, [n, p]]) => `<button type="button" ${act("grow-kind", { k })} aria-pressed="${k === kind}">${n}<br><small>${p}</small></button>`).join("")}</div>`}
        <label class="sh-f">What is it?<input name="t" maxlength="120" autocomplete="off" required value="${esc(g.t ?? (x && !["mimic", "graft", "adapt"].includes(g.a) ? (size ? "" : x.name) : ""))}" placeholder="${size ? "Three metres tall" : "Claws"}"></label>
        <label class="sh-f">Which skill it’s under<select name="skill">${(fixed && g.a !== "enlarge-and-shrink" ? R.SKILL_KEYS : skills).map((s) => `<option value="${s}"${g.skill === s ? " selected" : ""}>${R.SKILLS[s].name}</option>`).join("")}</select></label>
        ${size ? `<div class="sh-line"><div>Sizes up or down</div>${step(g.size, "grow-size", {}, { lo: 1, hi: 3, name: "Sizes" })}</div>` : free ? "" : `<div class="sh-seg sh-row" role="group" aria-label="How">${[["action", "With my action", 2], ["double", "Without it", 4], ...(quick ? [["points", "2 trait points", 2]] : [])].map(([k, n, c]) => `<button type="button" ${act("grow-how", { k })} aria-pressed="${g.how === k}">${n}<br><small>${c} ${R.POOLS[pool].name}</small></button>`).join("")}</div>`}
        ${can ? "" : `<div class="sh-warn"><p>${left < pts ? "You haven’t got the trait points for it." : `You haven’t got the ${R.POOLS[pool].name} for it.`}</p></div>`}
        ${R.shiftSize(z) > 1 ? `<p class="sh-hint">You can grow ${R.shiftSize(z)} in one shift, so grow the next one straight after.</p>` : ""}</div>
        ${foot(`<button class="button primary"${can ? "" : " disabled"}>${free ? "Grow it, free" : `Grow it, ${cost} ${R.POOLS[pool].name}`}</button>`)}</form>`;
    },
    trait(g, z) {
      const t = z.play.traits.find((x) => x.id === g.id);
      if (!t) return head("That trait’s gone");
      return `${head(esc(t.t))}<div class="dlg-body"><p class="sh-hint">${KIND[t.kind][0]} trait on ${R.SKILLS[t.skill].name}. It’s ${R.STEP} more on every ${R.SKILLS[t.skill].name} roll while you hold it.</p>
        ${R.hasPick(z, "shifter", "lasting-trait") ? `<div class="sh-row"><button type="button" class="button is-wide" ${act("trait-last", { id: t.id })} aria-pressed="${Boolean(t.lasting)}">${t.lasting ? "It stays between scenes" : "Keep it between scenes"}</button></div>` : ""}
        ${R.hasPick(z, "shifter", "reabsorb") ? `<div class="sh-row">${btn(z.play.once.reabsorb ? "Reabsorb (done this scene)" : `Reabsorb it, ${t.cost} ${KIND[t.kind][1]} back`, "trait-back", { id: t.id }, "is-wide", Boolean(z.play.once.reabsorb))}</div>` : ""}
        <div class="sh-row">${btn("Drop it", "trait-drop", { id: t.id }, "is-wide")}</div></div>`;
    },
    picks(g, z) {
      const p = R.powerIn(z, g.p);
      const rule = R.powerOf(g.p);
      const next = R.nextUnlock(z, g.p);
      return `${head(`${rule.name} picks`, tipOf("picks", "picks-d"))}<div class="dlg-body"><p class="sh-hint">${p?.picks.length ? `${plural(p.picks.length, "pick")} so far.` : "Pick one to start with, which is what a new character gets."} ${esc(rule.perPick)}${p?.picks.length && next ? ` Your ${NTH[next.at]} unlocks ${esc(next.name)}.` : ""}</p>${p?.picks.length ? `<p><b>Unlocked:</b> ${R.unlocksIn(z, g.p).map((u) => esc(u.name)).join(", ")}.</p>` : ""}<ul class="sh-list">${rule.menu.map((x) => { const on = p?.picks.includes(x.key); return `<li class="sh-abil"><h3>${esc(x.name)}</h3><span class="sh-cost">${esc(x.cost)}</span><p>${esc(x.text)}</p><button type="button" class="button" ${act("pick", { p: g.p, a: x.key })} aria-pressed="${on}">${on ? "Picked, tap to take it off" : "Pick it"}</button></li>`; }).join("")}</ul></div>${foot(btn("Done", "close", {}, "primary"))}`;
    },
    ability(g, z) {
      const rule = R.powerOf(g.p);
      const x = rule.menu.find((m) => m.key === g.a);
      const n = x.per ? g.n : Object.values(x.pay)[0];
      const pool = x.per ? x.payIn : Object.keys(x.pay)[0];
      const either = pool === "either";
      const ways = either ? [["fury", `${n} Fury`, z.play.fury >= n], ...R.POOL_KEYS.map((k) => [k, k === "stamina" ? `${n} Stamina` : `${n * 2} ${R.POOLS[k].name}`, R.canPay(z, "stamina", n, k)])] : R.POOL_KEYS.map((k) => [k, k === pool ? `${n} ${R.POOLS[k].name}` : `${n * 2} ${R.POOLS[k].name}`, R.canPay(z, pool, n, k)]).sort((a, b) => (b[0] === pool) - (a[0] === pool));
      const ask = { challenge: "Its challenge", damage: "The damage" }[x.per];
      return `${head(named(z, x))}<div class="dlg-body"><p>${esc(x.text)}</p>${x.act ? "<p><b>It takes your action too.</b></p>" : ""}${ask ? `<div class="sh-line"><div>${ask}</div>${step(g.n, "ability-n", {}, { lo: 1, hi: 60, name: ask })}</div>` : ""}<h3 class="sh-row">Pay with ${tipOf("will")}</h3><div class="sh-row is-even">${ways.map(([k, label, ok], i) => btn(label, "ability-go", { w: k }, i === 0 ? "primary" : "", !ok)).join("")}</div></div>`;
    },
    line(g, z) {
      const b = z.bonds.find((x) => x.id === g.id);
      const t = b?.[g.side]?.[g.i];
      if (!t) return head("That line’s gone");
      return `<form class="sh-form" data-form="line">${head(`You and ${esc(b.who)}`, tipOf("change", "change-d"))}<div class="dlg-body"><label class="sh-f">The line<textarea name="t" maxlength="300" rows="3" required>${esc(t)}</textarea></label>
        <div class="sh-row">${btn(g.side === "yours" ? "Shift it to their side" : "Shift it to your side", "line-shift", {}, "is-wide")}</div>
        <div class="sh-row">${g.side === "theirs" ? btn("Awakening: you’ve redeemed it", "line-off", { why: "Awakening" }, "is-wide") : btn("Last ask: cash it in", "line-off", { why: "Last ask" }, "is-wide")}</div>
        <div class="sh-row">${btn("Take it off", "line-off", { why: "" }, "is-wide")}</div></div>${foot('<button class="button primary">Save the words</button>')}</form>`;
    },
    // Acting on what drives them. It says what it costs before what it gets.
    drive(g, z) {
      const vice = g.k === "vice";
      const max = R.poolMax(z, "resolve");
      const back = z.play.once.chase ? 0 : Math.min(R.half(max), max - z.play.pools.resolve);
      return `<form class="sh-form" data-form="drive">${head(vice ? "Giving in" : "Going after it", tipOf("drives", "drives-d"))}<div class="dlg-body"><p class="sh-quote">${esc(z[g.k])}</p>
        <p>${vice ? "Give in to it, and your GM adds a complication." : "Act on it, which means taking the bigger risk."} ${back ? `You get ${back} Resolve back.` : z.play.once.chase ? "You’ve had your Resolve back for this scene, so this only goes in your story." : "Your Resolve’s full, so this only goes in your story."}</p>
        <label class="sh-f">What do you do?<textarea name="t" maxlength="300" rows="3" placeholder="${vice ? "I pocket the ring while nobody’s looking" : "I go down there on my own"}"></textarea></label></div>${foot(`<button class="button primary">${back ? `${vice ? "Give in" : "Go after it"}, ${back} Resolve back` : "Write it down"}</button>`)}</form>`;
    },
    // Someone they've got history with, and every line of it.
    person(g, z) {
      const b = z.bonds.find((x) => x.id === g.id);
      if (!b) return head("That bond’s gone");
      const left = R.callsLeft(b);
      return `${head(esc(b.who || "Someone"), tipOf("level", "level-d"))}<div class="dlg-body"><p class="sh-hint">Level ${R.levelOf(b)}, ${left ? `and you can call on them ${left === 1 ? "once more" : `${left} more times`} this session` : "and you’ve called on them all you can this session"}. Tap a line to change it.</p>${bondLines(z, b)}
        <details data-open="bond-line"${d.isOpen("bond-line") ? " open" : ""}><summary>Add a line</summary><form class="sh-newline" data-form="bond-line" data-id="${esc(b.id)}"><label class="sh-f">What happened between you?<input name="t" maxlength="300" autocomplete="off" required></label><div class="sh-row is-even"><button class="button" name="side" value="yours">It’s mine to call on</button><button class="button" name="side" value="theirs">It’s theirs to use</button></div></form></details></div>
        ${foot(`${btn(left ? "Do something because of them" : "Called on already this session", "bond-call", { id: b.id }, "primary", !left)}${btn("Change it", "bond-edit", { id: b.id })}`)}`;
    },
    "bond-new": () => `<div class="sh-form">${head("Someone new", tipOf("bonds", "bonds-d"))}<div class="dlg-body">${bondForm()}</div></div>`,
    // A line of the story, or the name of a scene.
    // Something true they've just made up.
    fact: () => `<form class="sh-form" data-form="fact">${head("Introduce a fact")}<div class="dlg-body"><label class="sh-f">What’s true?<textarea name="t" maxlength="300" rows="3" placeholder="My sister works in this kitchen"></textarea></label><p class="sh-hint">It’s about the world or your past, and once you’ve said it, it is. A flashback counts.</p></div>${foot('<button class="button primary">Spend my Aura on it</button>')}</form>`,
    told(g, z) {
      const x = z.story.find((q) => q.id === g.id);
      if (!x) return head("That line’s gone");
      const what = x.k === "session" ? "This session" : x.k ? "This scene" : "What happened";
      return `<form class="sh-form" data-form="told">${head(what)}<div class="dlg-body"><label class="sh-f">${x.k ? "What to call it" : "Your words"}<textarea name="t" maxlength="400" rows="${x.k ? 2 : 4}"${x.k ? "" : " required"}>${esc(x.t)}</textarea></label>${x.n ? `<p class="sh-hint">${esc(x.n)}.</p>` : ""}</div>${foot(`<button class="button primary">Save</button>${btn("Take it out", "told-off")}`)}</form>`;
    },
    bond(g, z) {
      const b = z.bonds.find((x) => x.id === g.id);
      if (!b) return head("That bond’s gone");
      return `<form class="sh-form" data-form="bond">${head(esc(b.who || "Someone"))}<div class="dlg-body"><label class="sh-f">Who they are<input name="who" maxlength="80" required autocomplete="off" value="${esc(b.who)}"></label><div class="sh-line"><div>Calls used this session</div>${step(b.used, "bond-used", { id: b.id }, { hi: Math.max(b.used, R.levelOf(b)), name: "Calls used" })}</div></div>${foot(`<button class="button primary">Save</button>${btn(ui.sure === `bond-${b.id}` ? "Tap again to take the bond off" : "Take the bond off", "bond-off", { id: b.id })}`)}</form>`;
    },
    perm(g, z) {
      const t = z.perms[g.s]?.[g.i];
      if (!t) return head("That permission’s gone");
      return `<form class="sh-form" data-form="perm-edit">${head("A permission", tipOf("permissions", "perm-d"))}<div class="dlg-body"><label class="sh-f">Its words<textarea name="t" maxlength="200" rows="3" required>${esc(t)}</textarea></label><label class="sh-f">Which skill it’s under<select name="s">${R.GROUPS.map((q) => `<optgroup label="${q.name}">${q.skills.map((s) => `<option value="${s}"${s === g.s ? " selected" : ""}>${R.SKILLS[s].name}</option>`).join("")}</optgroup>`).join("")}</select></label></div>${foot(`<button class="button primary">Save</button>${btn("Take it off", "perm-off")}`)}</form>`;
    },
    item(g, z) {
      const x = z.items[g.i];
      if (!x) return head("That’s gone");
      return `<form class="sh-form" data-form="item-edit">${head(esc(x.t))}<div class="dlg-body"><label class="sh-f">What it is<input name="t" maxlength="120" required autocomplete="off" value="${esc(x.t)}"></label><label class="sh-f">What it does <small>like 3 steps to hit everyone in close range</small><textarea name="note" maxlength="600" rows="4">${esc(x.note)}</textarea></label></div>${foot(`<button class="button primary">Save</button>${btn("Take it off", "item-off")}`)}</form>`;
    },
  };
  const spillTo = (z, k) => R.POOL_KEYS.filter((x) => x !== k).sort((a, b) => z.play.pools[b] - z.play.pools[a])[0];
  const dialog = (g, ch, z) => DLG[g.kind]?.(g, z, ch) ?? "";

  // ------------------------------------------------------------ doing

  const open = (g) => d.open(g);
  const G = () => d.dlg();
  const D = (n) => 1 + Math.floor(d.random() * n);
  const change = (label, fn, o) => d.change(label, fn, o);
  const twice = (key) => {
    if (ui.sure === key) {
      ui.sure = "";
      return true;
    }
    ui.sure = key;
    d.draw();
    return false;
  };
  const done = (z, k) => {
    if (!z.moved) return;
    z.moved.todo = k === "*" ? [] : z.moved.todo.filter((x) => x.k !== k);
  };
  const by = (el) => Number(el.dataset.by) || 0;
  const lostSay = (got) => [got.fury ? `${got.fury} Fury` : "", ...R.POOL_KEYS.map((k) => (got[k] ? `${got[k]} ${R.POOLS[k].name}` : ""))].filter(Boolean).join(" and ");
  // A hit coming off, and what it cost going in the story: on the end of the
  // roll that let it through, or as a line of its own.
  function takeHit({ k, n, then = null, lose = null }) {
    change("taking a hit", (z) => {
      const gone = lose && z.play.traits.find((t) => t.id === lose);
      if (gone) z.play.traits = z.play.traits.filter((t) => t !== gone);
      const got = R.hurt(z, k, n, { then: then ?? spillTo(z, k) });
      const lost = [lostSay(got), gone ? bare(gone.t) : ""].filter(Boolean).join(" and ");
      if (!roll.took(z, lost) && lost) R.tell(z, "I take a hit.", { n: `Lost ${lost}` });
      if (got.out) R.tell(z, "That puts me out of the scene.");
      return `${lost ? `That’s ${lost} gone.` : "Nothing lost."}${got.out ? " All three are on 0, so you’re out of the scene." : ""}`;
    });
  }

  // A list that's full says so, and what they typed isn't lost off the end.
  const full = (n, most) => n >= most && (d.toast("That’s as many as this sheet holds. Take one off first."), true);
  const ACT = {
    todo: (el) => change("ticking that off", (z) => done(z, el.dataset.k), { say: false }),
    pool: (el) => open({ kind: "pool", k: el.dataset.k }),
    "pool-by": (el) => change(`changing your ${R.POOLS[el.dataset.k].name}`, (z) => { z.play.pools[el.dataset.k] += by(el); }, { say: false }),
    recover(el) {
      const r = R.RECOVER[el.dataset.k];
      if (el.dataset.k === "chase" && !d.sheet().aspiration && !d.sheet().vice) { d.tab("build", "drives-edit"); return d.toast("Write what you’re after first."); }
      if (el.dataset.k === "chase") return open({ kind: "drive", k: d.sheet().aspiration ? "aspiration" : "vice" });
      change(r.name.toLowerCase(), (z) => { const n = R.recover(z, el.dataset.k); R.tell(z, el.dataset.k === "breath" ? "I catch my breath." : "I stop and take stock."); return `${n} ${R.POOLS[r.pool].name} back.${el.dataset.k === "stock" ? " Ask your GM one question they have to answer truthfully." : ""}`; });
      if (el.dataset.dlg) d.close();
    },
    "last-off": () => change("acting last", (z) => { z.play.last = false; }, { say: false }),
    "after-off": () => change("your Rage ending", (z) => { z.play.after = ""; }, { say: false }),
    scene: () => change("starting a new scene", (z) => { const went = z.play.summons; R.newScene(z); R.tell(z, "", { k: "scene" }); return `A new scene. Your once-a-scene moves are back${went ? `, and your ${plural(went, "summon")} ${went === 1 ? "has" : "have"} gone` : ""}.`; }),
    session: () => change("starting a new session", (z) => { R.newSession(z); R.tell(z, new Date().toLocaleDateString("en-NZ", { weekday: "long", day: "numeric", month: "long" }), { k: "session" }); return `A new session. You’ve got your Aura${z.bonds.length ? ", and every bond’s calls are back" : ""}.`; }),
    rest: () => open({ kind: "rest", a: {}, say: {} }),
    "rest-q"(el) {
      const { k } = el.dataset;
      const i = Number(el.dataset.i);
      if (G().a[k] === i) delete G().a[k];
      else G().a[k] = i;
      d.draw();
      document.querySelector(`#cc-dialog [data-in="g-say"][data-k="${k}"]`)?.scrollIntoView?.({ block: "nearest" });
    },
    "rest-go"() {
      const { a, say } = G();
      change("resting", (z) => { const got = R.rest(z, a); R.tell(z, "I rest.");
        for (const k of R.POOL_KEYS) if (a[k] != null && R.text(say[k])) Object.assign(R.tell(z, end(R.text(say[k], 300)), { n: R.QUESTIONS[k][a[k]] }), { own: true });
        return `Rested. ${R.POOL_KEYS.map((k) => `${got[k]} ${R.POOLS[k].name}`).join(", ")} back.`; });
      d.close();
    },

    drive: (el) => open({ kind: "drive", k: el.dataset.k }),
    person: (el) => open({ kind: "person", id: el.dataset.id }),
    "bond-new-open": () => open({ kind: "bond-new" }),
    told: (el) => open({ kind: "told", id: el.dataset.id }),
    "told-off"() { const { id } = G(); change("taking a line out", (z) => { z.story = z.story.filter((x) => x.id !== id); return "It’s out of your story."; }); d.close(); },
    async "story-copy"() {
      const say = d.sheet().story.map((x) => (x.k === "session" ? `\n${x.t}\n` : x.k ? `\n${x.t || "A new scene"}` : x.t)).join("\n").trim();
      try {
        await navigator.clipboard.writeText(say);
        d.toast("Copied.");
      } catch {
        d.toast("This browser wouldn’t let it copy.");
      }
    },

    // A defence that failed: it comes straight off, unless there's something
    // they could do about it.
    "hit-now"(el) {
      const z = d.sheet();
      const n = Number(el.dataset.n) || 0;
      const { k } = el.dataset;
      const spare = z.play.pools[k] + (k === "stamina" && z.play.rage ? z.play.fury : 0);
      const choice = n > spare || (z.play.traits.length && R.picksIn(z, "shifter")) || R.hasPick(z, "berserker", "shrug-it-off");
      if (choice) return open({ kind: "hit", n, k });
      takeHit({ k, n });
    },
    hit: (el) => open({ kind: "hit", n: Number(el.dataset.n) || 1, k: el.dataset.k || "stamina" }),
    "hit-n": (el) => { G().n = Math.max(0, G().n + by(el)); d.draw(); },
    "hit-k": (el) => { Object.assign(G(), { k: el.dataset.k, then: null }); d.draw(); },
    "hit-then": (el) => { G().then = el.dataset.k; d.draw(); },
    "hit-soak"(el) {
      const g = G();
      const t = d.sheet().play.traits.find((x) => x.id === el.dataset.id);
      Object.assign(g, g.lose === el.dataset.id || !t ? { lose: null, soak: 0 } : { lose: t.id, soak: R.soakOf(d.sheet(), t) });
      d.draw();
    },
    "hit-shrug"(el) {
      const g = G();
      const n = Math.max(0, g.n - (g.soak ?? 0));
      change("shrugging it off", (z) => { if (el.dataset.w === "fury" ? !R.spendFury(z, n) : !R.pay(z, "stamina", n)) return ""; if (g.lose) z.play.traits = z.play.traits.filter((t) => t.id !== g.lose); const lost = `${n} ${el.dataset.w === "fury" ? "Fury" : "Stamina"}`; if (!roll.took(z, `${lost} to shrug it off`)) R.tell(z, "I take a hit and shrug it off.", { n: `Paid ${lost}` }); return `Shrugged off for ${lost}.`; });
      d.close();
    },
    "hit-go"() {
      const g = G();
      takeHit({ k: g.k, n: Math.max(0, g.n - (g.soak ?? 0)), then: g.then, lose: g.lose });
      d.close();
    },

    aura: () => open({ kind: "aura" }),
    "aura-get"() {
      change("gaining an Aura", (z) => { z.play.aura = 1; return "You’ve got your Aura."; });
      d.close();
    },
    "aura-give"() {
      change("giving your Aura away", (z) => { z.play.aura = 0; return "Given. They’ve got it now, if they weren’t holding one."; });
      d.close();
    },
    "aura-use"(el) {
      const k = el.dataset.k;
      const x = R.AURA_USES.find((a) => a.key === k) ?? R.POWERS.flatMap((p) => p.menu).find((m) => m.key === k) ?? R.powerOf(k)?.aura[0];
      if (k === "fact") return open({ kind: "fact" });
      if (k === "greater-call") return open({ kind: "host", n: 1, greater: true });
      change(`spending your Aura on ${x.name}`, (z) => {
        if (!z.play.aura || !z.play.pools.resolve) return "";
        z.play.aura = 0;
        tellUse(z, x, "Aura");
        if (k === "berserker") { z.play.fury = R.poolMax(z, "stamina"); if (R.unlocked(z, "berserker", 3)) z.play.rage = true; return `Your Fury’s full, on ${z.play.fury}.`; }
        if (k === "shifter") { z.play.copy = R.makeCopy(z); return "Your copy’s out. Its pools are with your power."; }
        if (k === "oracle") { const ok = R.rewind(z); return ok ? "Rewound. Your pools are back where they were when the scene started." : "Rewound. Put your pools back to where they were when the scene started."; }
        return `${x.name}. That’s your Aura spent.`;
      });
      if (G()) d.close();
    },
    truth: () => change("declaring a truth", (z) => { z.play.once.truth = true; R.tell(z, "I’ve already seen this, and it’s true."); return "Say it. It has to fit the story, and your GM approves it."; }),
    "link-step"(el) {
      const n = Number(el.dataset.n);
      change("helping someone you’re linked with", (z) => (R.pay(z, "focus", n) ? `Give them ${plural(n, "step")}, for ${n} Focus.` : ""));
    },

    host: () => open({ kind: "host", n: Math.min(3, d.sheet().play.pools.resolve || 1) }),
    "host-n": (el) => { G().n += by(el); d.draw(); },
    "host-from": (el) => { G().from = el.dataset.k; d.draw(); },
    "host-greater": () => { G().greater = !G().greater; d.draw(); },
    "host-go"() { const g = G(); const die = R.summonDie(d.sheet(), g.greater); callHost(g, Array.from({ length: g.n }, () => D(die))); },
    summons: (el) => change("changing your summons", (z) => { z.play.summons = Math.max(0, z.play.summons + by(el)); }, { say: false }),
    bind: (el) => open({ kind: "bind", id: el.dataset.id ?? "" }),
    unbind(el) {
      if (!twice(`unbind-${el.dataset.id}`)) return;
      change("letting a bound go", (z) => { letGo(z, el.dataset.id); return "It’s gone."; });
      d.close();
    },
    "bound-hits": (el) => change("a bound’s hits", (z) => { const b = z.play.bound.find((x) => x.id === el.dataset.id); if (!b) return ""; b.hits = R.clamp(b.hits + by(el), 0, b.max); if (!b.hits && b.out) { b.out = false; return `${b.name} drops out.`; } return null; }, { say: "own" }),
    "bound-out"(el) {
      change("your bound", (z) => {
        const b = z.play.bound.find((x) => x.id === el.dataset.id);
        if (!b) return "";
        if (b.out) { b.out = false; return `${b.name} goes back.`; }
        if (!b.stored) {
          if (z.play.summons < R.boundCost(b.ch)) return "";
          z.play.summons -= R.boundCost(b.ch);
          b.hits = b.max;
        }
        const free = b.stored;
        b.out = true;
        b.stored = false;
        R.tell(z, `I call up ${low1(b.name)}.`);
        return `${b.name}’s out${free ? "" : `, for ${R.boundCost(b.ch)} summons`}. It rolls at +${R.boundBonus(b.ch)}.`;
      });
    },
    "bound-store": (el) => change("recalling a bound", (z) => { const b = z.play.bound.find((x) => x.id === el.dataset.id); if (!b || !R.pay(z, "focus", b.ch)) return ""; b.out = false; b.stored = true; return `${b.name}’s stored inside you, with ${b.hits} hits left.`; }),

    fury: (el) => change("changing your Fury", (z) => { const n = R.clamp(z.play.fury + by(el), 0, R.poolMax(z, "stamina")); if (n > z.play.fury) R.gainFury(z, 1); else z.play.fury = n; if (!z.play.fury) z.play.rage = false; }, { say: false }),
    "rage-round": () => change("a round in a Rage", (z) => { R.gainFury(z, 1); return "1 Fury back."; }),
    grow(el) {
      if (el.dataset.a === "adapt" && d.sheet().play.once.adapt) return;
      open({ kind: "grow", a: el.dataset.a ?? "", tk: "body", how: "action", size: 1 });
    },
    "grow-kind": (el) => { keepWords(); G().tk = el.dataset.k; d.draw(); },
    "grow-how": (el) => { keepWords(); G().how = el.dataset.k; d.draw(); },
    "grow-size": (el) => { keepWords(); G().size = R.clamp(G().size + by(el), 1, 3); d.draw(); },
    trait: (el) => open({ kind: "trait", id: el.dataset.id }),
    "trait-last": (el) => change("a trait that lasts", (z) => { for (const t of z.play.traits) { if (t.id === el.dataset.id && !t.lasting) t.lasting = true; else delete t.lasting; } }, { say: false }),
    "trait-back"(el) {
      change("reabsorbing a trait", (z) => { const t = z.play.traits.find((x) => x.id === el.dataset.id); if (!t || z.play.once.reabsorb) return ""; z.play.once.reabsorb = true; z.play.traits = z.play.traits.filter((x) => x !== t); R.heal(z, R.traitPool[t.kind], t.cost); return `Back in. ${t.cost} ${R.POOLS[R.traitPool[t.kind]].name}, the trait point and your action.`; });
      d.close();
    },
    "trait-drop"(el) {
      change("dropping a trait", (z) => { const t = z.play.traits.find((x) => x.id === el.dataset.id); z.play.traits = z.play.traits.filter((x) => x !== t); return t ? `${t.t}, gone.` : ""; });
      d.close();
    },
    copy: (el) => change("your copy", (z) => { z.play.copy[el.dataset.k] = Math.max(0, z.play.copy[el.dataset.k] + by(el)); if (R.POOL_KEYS.every((k) => !z.play.copy[k])) { z.play.copy = null; return "All its pools are on 0, so your copy’s gone."; } return null; }, { say: "own" }),
    "copy-off": () => change("your copy going", (z) => { z.play.copy = null; }, { say: false }),

    "power-add"(el) {
      const r = R.powerOf(el.dataset.p);
      change(`taking the ${r.name.toLowerCase()}`, (z) => { if (z.powers.some((p) => p.key === r.key)) return ""; z.powers.push({ key: r.key, picks: [] }); done(z, "power"); return ""; }, { say: false });
      open({ kind: "picks", p: r.key });
    },
    "power-drop"(el) {
      if (!twice(`drop-${el.dataset.p}`)) return;
      change("taking a power off", (z) => { z.powers = z.powers.filter((p) => p.key !== el.dataset.p); refit(z); return `The ${R.powerOf(el.dataset.p).name.toLowerCase()}’s off your sheet.`; });
    },
    picks: (el) => open({ kind: "picks", p: el.dataset.p }),
    pick(el) {
      change("changing your picks", (z) => {
        const p = R.powerIn(z, el.dataset.p);
        if (!p) return "";
        const was = maxes(z);
        const on = p.picks.includes(el.dataset.a);
        p.picks = on ? p.picks.filter((k) => k !== el.dataset.a) : [...p.picks, el.dataset.a];
        refit(z, was);
        if (p.picks.length) done(z, "picks");
        const u = R.powerOf(p.key).unlocks.find((x) => x.at === p.picks.length);
        return !on && u ? `Unlocked: ${u.name}.` : null;
      }, { say: "own" });
    },
    ability: (el) => open({ kind: "ability", p: el.dataset.p, a: el.dataset.a, n: 1 }),
    "ability-n": (el) => { G().n = Math.max(1, G().n + by(el)); d.draw(); },
    "ability-go"(el) {
      const g = G();
      const x = R.powerOf(g.p).menu.find((m) => m.key === g.a);
      const n = x.per ? g.n : Object.values(x.pay)[0];
      const pool = x.per ? x.payIn : Object.keys(x.pay)[0];
      change(`using ${x.name}`, (z) => {
        const w = el.dataset.w;
        if (w === "fury" ? !R.spendFury(z, n) : !R.pay(z, pool === "either" ? "stamina" : pool, n, w)) return "";
        if (x.key === "war-cry") { tellUse(z, x); return "Everyone in close range, you too, gets 1 back in the pool they choose."; }
        tellUse(z, x);
        return `You’ve used ${z.names[x.key] || x.name}.`;
      });
      d.close();
    },

    "bond-call"(el) {
      const b = d.sheet().bonds.find((x) => x.id === el.dataset.id);
      if (!b || !R.callsLeft(b)) return;
      roll.withBond(b.id);
      d.tab("roll");
    },
    "bond-line": (el) => open({ kind: "line", id: el.dataset.id, side: el.dataset.side, i: Number(el.dataset.i) }),
    "line-shift"() {
      const g = G();
      change("shifting a line", (z) => { const b = z.bonds.find((x) => x.id === g.id); const [t] = b?.[g.side].splice(g.i, 1) ?? []; if (!t) return ""; const to = g.side === "yours" ? "theirs" : "yours"; b[to].push(t); return `It’s ${to === "yours" ? "yours to call on" : "theirs to use"} now.`; });
      d.close();
    },
    "line-off"(el) {
      const g = G();
      const why = el.dataset.why;
      change(why ? why.toLowerCase() : "taking a line off", (z) => { const b = z.bonds.find((x) => x.id === g.id); const [t] = b?.[g.side].splice(g.i, 1) ?? []; if (!t) return ""; return why === "Awakening" ? "It’s redeemed, and something’s woken in you. Name it, and note it down." : why === "Last ask" ? "They’ll do it, this once. The line’s off your sheet." : "It’s off your sheet."; });
      d.close();
    },
    "bond-edit": (el) => open({ kind: "bond", id: el.dataset.id }),
    "bond-used": (el) => change("a bond’s calls", (z) => { const b = z.bonds.find((x) => x.id === el.dataset.id); if (b) b.used = Math.max(0, b.used + by(el)); }, { say: false }),
    "bond-off"(el) {
      if (!twice(`bond-${el.dataset.id}`)) return;
      change("taking a bond off", (z) => { z.bonds = z.bonds.filter((b) => b.id !== el.dataset.id); return "It’s off your sheet."; });
      d.close();
    },

    item: (el) => open({ kind: "item", i: Number(el.dataset.i) }),
    "item-off"() { const { i } = G(); change("taking something off", (z) => { const [x] = z.items.splice(i, 1); return x ? `${x.t}, off your sheet.` : ""; }); d.close(); },
    perm: (el) => open({ kind: "perm", s: el.dataset.s, i: Number(el.dataset.i) }),
    "perm-off"() { const g = G(); change("taking a permission off", (z) => { const was = maxes(z); z.perms[g.s].splice(g.i, 1); refit(z, was); return "It’s off your sheet."; }); d.close(); },
    power: (el) => change("changing your Power", (z) => { z.power = R.clamp(z.power + by(el), 1, R.MAX_POWER); }, { say: false }),
    step(el) { ui.step = Number(el.dataset.k); ui.sure = ""; d.draw(); scrollTo(0, 0); },
  };
  // Words typed into the grow card live through a redraw of it.
  const keepWords = () => {
    const f = document.querySelector('[data-form="grow"]');
    if (f) Object.assign(G(), { t: f.elements.t.value, skill: f.elements.skill.value });
  };
  const maxes = (z) => Object.fromEntries(R.POOL_KEYS.map((k) => [k, R.poolMax(z, k)]));
  // A pool that's got bigger is that much fuller, and one that's got smaller
  // can't hold more than its new most.
  function refit(z, was = null) {
    for (const k of R.POOL_KEYS) {
      const max = R.poolMax(z, k);
      z.play.pools[k] = R.clamp(z.play.pools[k] + (was ? Math.max(0, max - was[k]) : 0), 0, max);
    }
    z.play.fury = Math.min(z.play.fury, R.poolMax(z, "stamina"));
  }
  const low1 = (t) => (/^(The|A|An|My|Some)\b/.test(t ?? "") ? t.charAt(0).toLowerCase() + t.slice(1) : t ?? "");
  const lower = (t) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  const grew = (z, t, s) => R.tell(z, t, { n: `A trait on ${R.SKILLS[s].name}` });
  // One of the bound let go. With none left, the name and move it was given
  // go too.
  function letGo(z, id) {
    const b = z.play.bound.find((x) => x.id === id);
    if (!b) return;
    z.play.bound = z.play.bound.filter((x) => x !== b);
    const pw = R.powerIn(z, "summoner");
    if (pw && !z.play.bound.length) Object.assign(pw, { trueName: "", signature: "" });
    R.tell(z, `I let ${low1(b.name)} go.`);
  }
  function callHost(g, dice) {
    change("calling your host", (z) => {
      if (g.greater && !(z.play.aura && z.play.pools.resolve)) return "";
      if (!R.pay(z, "resolve", g.n, g.from ?? "resolve")) return "";
      if (g.greater) z.play.aura = 0;
      z.play.summons += dice.reduce((a, b) => a + b, 0);
      R.tell(z, `I call ${low1(z.names.host) || "my host"}, and ${plural(dice.reduce((a, b) => a + b, 0), "comes", "come")}.`);
      g.got = dice;
      return "";
    }, { say: false });
    d.draw();
  }

  const FORM = {
    "host-real"(f) {
      const g = G();
      const n = Math.trunc(Number(f.get("n")));
      const die = R.summonDie(d.sheet(), g.greater);
      if (n < g.n || n > g.n * die) return d.toast(`${plural(g.n, "die", "dice")} can’t come to that.`);
      callHost(g, [n]);
    },
    bind(f, el) {
      const id = el.dataset.id;
      const max = R.clamp(f.get("max"), 1, 999);
      change(id ? "changing a bound" : "binding a foe", (z) => {
        const b = z.play.bound.find((x) => x.id === id);
        const o = { name: R.text(f.get("name"), 80), ch: R.clamp(f.get("ch"), 1, 10), max, note: R.text(f.get("note"), 300) };
        if (!o.name) return "";
        if (b) Object.assign(b, o, { hits: Math.min(b.hits, max) });
        else {
          if (f.get("swap")) letGo(z, f.get("swap"));
          z.play.bound.push({ id: R.newId(), ...o, hits: max, out: false, stored: false });
        }
        if (b) return "Saved.";
        R.tell(z, `I bind ${low1(o.name)}.`, { n: `Challenge ${o.ch}` });
        return `You’ve bound ${low1(o.name)}. Write a bond with them, and it grows.`;
      });
      d.close();
    },
    grow(f) {
      const g = G();
      const o = { t: f.get("t"), skill: String(f.get("skill")), kind: { "enlarge-and-shrink": "body", "planted-eye": "mind", "many-faces": "mind" }[g.a] ?? g.tk };
      let ok = false;
      change("growing a trait", (z) => {
        const was = maxes(z);
        if (g.a === "adapt") {
          if (z.play.once.adapt || R.pointsUsed(z) >= R.traitPoints(z) || !R.text(o.t)) return "";
          z.play.once.adapt = true;
          z.play.traits.push({ id: R.newId(), t: R.text(o.t, 120), skill: o.skill, kind: o.kind, pts: 1, cost: 0 });
          grew(z, `I grow ${lower(R.text(o.t, 120))} as it hits me.`, o.skill);
          ok = true;
          return "Grown, free. It resists what just hit you.";
        }
        if (g.a === "enlarge-and-shrink") {
          if (R.pointsUsed(z) >= R.traitPoints(z) || !R.text(o.t) || !R.pay(z, "stamina", g.size)) return "";
          z.play.traits.push({ id: R.newId(), t: R.text(o.t, 120), skill: o.skill, kind: "body", pts: 1, cost: g.size });
          grew(z, `I change size: ${lower(R.text(o.t, 120))}.`, o.skill);
          ok = true;
          return `${R.text(o.t, 120)}, for ${g.size} Stamina.`;
        }
        if (g.a === "mimic" && !R.canPay(z, "focus", 1)) return "";
        const t = R.growTrait(z, { ...o, how: g.how });
        if (!t) return "";
        if (g.a === "mimic") R.pay(z, "focus", 1);
        refit(z, was);
        grew(z, g.a === "graft" ? `I grow ${lower(t.t)} on a friend.` : g.a ? `I change: ${lower(t.t)}.` : `I grow ${lower(t.t)}.`, t.skill);
        ok = true;
        return `${t.t}, on ${R.SKILLS[t.skill].name}${g.a === "graft" ? ". They’ve got it, off your points" : ""}.`;
      });
      if (ok) d.close();
      else d.toast("You can’t pay for that.");
    },
    "bond-new"(f) {
      const who = R.text(f.get("who"), 80);
      const t = R.text(f.get("t"), 300);
      if (!who || !t || full(d.sheet().bonds.length, R.MOST.bonds)) return;
      change("a new bond", (z) => { const side = f.get("side") === "theirs" ? "theirs" : "yours"; const b = z.bonds.find((x) => x.who.toLowerCase() === who.toLowerCase()); if (b) b[side].push(t); else z.bonds.push({ id: R.newId(), who, yours: [], theirs: [], used: 0, [side]: [t] }); return `You and ${who}.`; });
      if (G()) d.close();
    },
    drive(f) {
      const { k } = G();
      const vice = k === "vice";
      const did = R.text(f.get("t"), 300);
      change(vice ? "giving in" : "going after it", (z) => {
        const n = z.play.once.chase || z.play.pools.resolve >= R.poolMax(z, "resolve") ? 0 : R.recover(z, "chase");
        R.tell(z, said(did) ? end(said(did)) : vice ? "I give in to it." : "I go after what I want.", { n: `${vice ? "Vice" : "Aspiration"}: ${bare(z[k])}${n ? `. ${n} Resolve back` : ""}` });
        return n ? `${n} Resolve back.${vice ? " Your GM adds a complication." : ""}` : null;
      });
      d.close();
    },
    fact(f) {
      const t = R.text(f.get("t"), 300);
      change("introducing a fact", (z) => {
        if (!z.play.aura || !z.play.pools.resolve) return "";
        z.play.aura = 0;
        const x = R.tell(z, t ? end(t) : "I say something, and it’s true.", { n: "Aura, Introduce a fact" });
        if (t) x.own = true;
        return "It’s true now.";
      });
      d.close();
    },
    tell(f) {
      const t = R.text(f.get("t"), 400);
      if (t) change("adding to your story", (z) => { R.tell(z, t).own = true; }, { say: false });
    },
    told(f) {
      const { id } = G();
      const t = R.text(f.get("t"), 400);
      change("changing your story", (z) => { const x = z.story.find((q) => q.id === id); if (x && (t || x.k) && t !== x.t) Object.assign(x, { t, own: true }); }, { say: false });
      d.close();
    },
    "bond-line"(f, el) {
      const side = f.get("side") === "theirs" ? "theirs" : "yours";
      const t = R.text(f.get("t"), 300);
      if (t && !full(d.sheet().bonds.find((x) => x.id === el.dataset.id)?.[side].length ?? 0, R.MOST.lines)) change("adding a line", (z) => {
        const b = z.bonds.find((x) => x.id === el.dataset.id);
        if (!b) return;
        b[side].push(t);
        // Something happened between them, so it's in the story too.
        Object.assign(R.tell(z, end(t)), { n: `${b.who}, ${side === "yours" ? "mine to call on" : "theirs to use"}`, own: true });
      }, { say: false });
    },
    line(f) {
      const g = G();
      const t = R.text(f.get("t"), 300);
      if (t) change("changing a line", (z) => { const b = z.bonds.find((x) => x.id === g.id); if (b?.[g.side][g.i]) b[g.side][g.i] = t; }, { say: false });
      d.close();
    },
    bond(f) {
      const g = G();
      const who = R.text(f.get("who"), 80);
      if (who) change("changing a bond", (z) => { const b = z.bonds.find((x) => x.id === g.id); if (b) b.who = who; }, { say: false });
      d.close();
    },
    item(f) {
      const t = R.text(f.get("t"), 120);
      if (t && !full(d.sheet().items.length, R.MOST.items)) change("carrying something new", (z) => { z.items.push({ t, note: "" }); }, { say: false });
    },
    "item-edit"(f) {
      const { i } = G();
      const t = R.text(f.get("t"), 120);
      if (t) change("changing something you carry", (z) => { if (z.items[i]) z.items[i] = { t, note: R.text(f.get("note"), 600) }; }, { say: false });
      d.close();
    },
    perm(f, el) {
      const t = asPerm(R.text(f.get("t"), 190));
      if (t && !full(d.sheet().perms[el.dataset.s].length, R.MOST.perms)) change("a new permission", (z) => { const was = maxes(z); z.perms[el.dataset.s].push(t); refit(z, was); }, { say: false });
    },
    "perm-edit"(f) {
      const g = G();
      const t = R.text(f.get("t"));
      const to = String(f.get("s"));
      if (t && R.SKILLS[to]) change("changing a permission", (z) => { const was = maxes(z); if (to === g.s) z.perms[to][g.i] = t; else { z.perms[g.s].splice(g.i, 1); z.perms[to].push(t); } refit(z, was); }, { say: false });
      d.close();
    },
  };
  // A field that saves as it's written, with nothing drawn over the words.
  const FIELD = {
    concept: (z, v) => { z.concept = R.text(v); },
    about: (z, v) => { z.about = R.text(v, 300); },
    aspiration: (z, v) => { z.aspiration = R.text(v, 300); if (z.aspiration && z.vice) done(z, "drives"); },
    vice: (z, v) => { z.vice = R.text(v, 300); if (z.vice) { done(z, "vice"); if (z.aspiration) done(z, "drives"); } },
    notes: (z, v) => { z.notes = String(v).slice(0, R.MOST.notes); },
    own: (z, v, el) => { const t = R.text(v, 60); if (t) z.names[el.dataset.k] = t; else delete z.names[el.dataset.k]; },
    host: (z, v) => { const t = R.text(v, 60); if (t) z.names.host = t; else delete z.names.host; },
    number: (z, v) => { const p = R.powerIn(z, "oracle"); if (p) p.number = R.clamp(v, 0, 19); },
    trueName: (z, v) => { const p = R.powerIn(z, "summoner"); if (p) p.trueName = R.text(v, 80); },
    signature: (z, v) => { const p = R.powerIn(z, "summoner"); if (p) p.signature = R.text(v, 300); },
    linked: (z, v, el) => { const l = [0, 1, 2].map((i) => z.play.linked[i] ?? ""); l[Number(el.dataset.i)] = R.text(v, 60); z.play.linked = l; },
  };

  // An ability in the story: what it looked like, with its name underneath.
  const tellUse = (z, x, by = "") => { const name = z.names[x.key] || x.name; R.tell(z, x.did ?? (by ? `I spend my Aura on ${name}.` : `I use ${name}.`), x.did ? { n: by ? `Aura, ${name}` : name } : {}); };
  // Everything typed into the boxes on this screen and not added yet.
  function gather() {
    const all = [...document.querySelectorAll('#app form:is([data-form="perm"], [data-form="item"], [data-form="bond-new"], [data-form="tell"])')].filter((f) => f.checkValidity() && String(f.elements.t.value).trim()).map((f) => [f, new FormData(f)]);
    for (const [f] of all) f.reset();
    for (const [f, got] of all) FORM[f.dataset.form](got, f);
  }
  Object.assign(ACT, roll.ACT);
  Object.assign(FORM, roll.FORM);
  return { view, makeView, dialog, ACT, FORM, FIELD, top, pools, drives, can, bondLines, storyList, oldCard, abilities, tipOf, roll, gather, reset() { ui.sure = ""; }, sure: twice, restart() { ui.step = 0; }, step: () => ui.step };
}
