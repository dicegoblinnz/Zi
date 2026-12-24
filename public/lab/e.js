// Lay it on the table. Everything the character has is a piece, a tap puts it
// on the action, and the action's a ladder: one rung a step, as many rungs as
// the challenge. What you lay fills it from the bottom, the d20 climbs the
// rest. Empty rungs under the line are the GM's steps, full ones over it yours.
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const q = new URLSearchParams(location.search);
if (q.get("theme") === "light") document.documentElement.dataset.theme = "light";
const who = CREW.find((c) => c.id === q.get("c")) ?? CREW.find((c) => c.id === "isolde");
let z = who.z();
let a = null; // the action in front of you
let drawer = ""; // a pool's key or "aura", open above the bar
let tip = ""; // the skill whose question bubble is open
let undo = null;
let answers = {};
let seen = new Set(); // rungs already drawn, so only a new one drops in
let climb = false; // the next drawing's the first one after the throw
let folds = new Set();

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const an = (n) => ([8, 11, 18].includes(n) ? `an ${n}` : `a ${n}`);
const btn = (doing, html, { c = "", on = null, off = false, label = "" } = {}) => `<button type="button" data-do="${esc(doing)}" class="${c}"${on == null ? "" : ` aria-pressed="${on}"`}${off ? " disabled" : ""}${label ? ` aria-label="${esc(label)}"` : ""}>${html}</button>`;
const linesOf = (s) => [...z.perms[s], ...R.traitsOn(z, s).map((t) => t.t)];
const nameOf = (x) => z.names[x.key] || x.name;
const pool = (k) => R.POOLS[k].name;
const room = (k) => R.poolMax(z, k) - z.play.pools[k];
const back = (k) => Math.min(room(k), R.half(R.poolMax(z, k)));

// ------------------------------------------------------------- the powers
// All a power needs to be on this sheet: a tracker for its shelf (or none),
// and what it can do once the die's landed. A new one adds a line to each.

const TRACKER = {
  berserker: () => btn("fury", `<b>Fury</b><span class="pips">${pips(z.play.fury, R.poolMax(z, "stamina"))}</span><small>${z.play.rage ? "In a Rage" : z.play.fury ? "1 for +3 on anything physical" : "Spend Stamina and it comes back as this"}</small>`, { c: "tracker", off: !canAdd("fury"), label: `Fury, ${z.play.fury}. Lay 1 for a step` }),
  summoner: () => `<div class="tracker"><b>Summons</b><span class="big">${z.play.summons}</span></div>`,
  shifter: () => `<div class="tracker"><b>Trait points</b><span class="big">${R.pointsUsed(z)} of ${R.traitPoints(z)}</span></div>`,
};
const AFTER = {
  oracle: (x) => [
    !x.seen && { id: "foresight", name: "Foresight", cost: "1 Focus", gives: "2 steps", can: R.canPay(z, "focus", 1), run() { R.pay(z, "focus", 1); x.after += 2; x.seen = 1; } },
    x.seen === 1 && R.hasPick(z, "oracle", "deeper-sight") && { id: "deeper", name: "Deeper sight", cost: "1 Focus", gives: "1 step", can: R.canPay(z, "focus", 1), run() { R.pay(z, "focus", 1); x.after += 1; x.seen = 2; } },
    R.unlocked(z, "oracle", 5) && { id: "again", name: "Reroll", cost: "1 from each pool", gives: "a new die", can: R.POOL_KEYS.every((k) => R.canPay(z, k, 1)), run() { for (const k of R.POOL_KEYS) R.pay(z, k, 1); land(x, d20()); } },
  ],
  berserker: (x) => (R.poolFor(a.skill) !== "stamina" ? [] : [
    { id: "fury", name: "Fury", cost: "1 Fury", gives: many(R.furyStep(z), "step"), can: z.play.fury > 0, run() { R.spendFury(z, 1); x.after += R.furyStep(z); } },
    { id: "stamina", name: "Push it", cost: "1 Stamina, and it’s 1 Fury back", gives: "1 step", can: R.canPay(z, "stamina", 1) && R.canPush(z, a.skill), run() { R.pay(z, "stamina", 1); x.after += 1; } },
  ]),
  summoner: (x) => [z.play.summons > 0 && R.summonRoom(x.die) > 0 && { id: "summon", name: "Summons", cost: "1 of your host", gives: "1 on the die", can: true, run() { z.play.summons -= 1; x.die += 1; } }],
};
const waysOf = (x) => {
  const n = x.per === "challenge" ? a?.ch || 1 : 0;
  if (x.pay?.either) return [["fury", x.pay.either], ["stamina", x.pay.either]];
  if (x.pay) return Object.entries(x.pay);
  return n && x.payIn !== "steps" ? (x.payIn === "either" ? [["fury", n], ["stamina", n]] : [[x.payIn, n]]) : [];
};
const wayNow = (x) => { const w = waysOf(x); return w.find(([k]) => k === a?.way) ?? w.find(([k, n]) => (k === "fury" ? z.play.fury : z.play.pools[k]) >= n) ?? w[0] ?? null; };
const wayName = ([k, n]) => `${n} ${k === "fury" ? "Fury" : pool(k)}`;
const abilityOf = (key) => z.powers.flatMap((p) => R.powerOf(p.key).menu).find((m) => m.key === key);

// ------------------------------------------------------------- the action

const start = (o = {}) => ({ mode: "act", skill: "", line: -1, ch: 0, push: { stamina: 0, focus: 0, resolve: 0 }, fury: 0, uni: {}, bond: "", help: 0, against: 0, drive: "", items: [], ability: "", way: "", res: null, ...o });
const pushes = (o) => R.POOL_KEYS.reduce((n, k) => n + o.push[k], 0) + o.fury * R.furyStep(z);
const uniBy = (o, how) => Object.values(o.uni).filter((w) => w === how).length;
const rollFor = (o, skill = o.skill) => R.rollOf(z, { skill, ch: o.ch, push: pushes(o), off: uniBy(o, "off"), more: o.help + (o.bond ? 1 : 0) - o.against, power: Boolean(o.ability), defend: o.mode === "defend" });

// Take everything this action costs off a sheet. False if it can't cover it.
function payFor(sheet, o) {
  const base = o.skill ? R.poolFor(o.skill) : "stamina";
  if (o.fury && !R.spendFury(sheet, o.fury)) return false;
  if (!R.pay(sheet, base, uniBy(o, "pool"))) return false;
  for (const k of R.POOL_KEYS) if (o.push[k] && !R.pay(sheet, base, o.push[k], k)) return false;
  const way = o.ability ? wayNow(abilityOf(o.ability)) : null;
  if (way) return way[0] === "fury" ? R.spendFury(sheet, way[1]) : R.pay(sheet, way[0], way[1]);
  return true;
}
const affords = (o) => payFor(structuredClone(z), o);
// Can 1 more from here go on the action?
function canAdd(k) {
  if (!a?.skill || a.res) return false;
  if (k === "fury") return R.poolFor(a.skill) === "stamina" && affords({ ...a, fury: a.fury + 1 });
  return R.canPush(z, a.skill) && affords({ ...a, push: { ...a.push, [k]: a.push[k] + 1 } });
}

// The pieces on the ladder, a step each, from the bottom up. If something's
// costing you steps, they come out of the bottom, so what you laid still shows.
function rungs(o) {
  const g = R.groupOf(o.skill).key;
  const base = R.poolFor(o.skill);
  const u = Array.from({ length: z.power }, (_, i) => ({ k: `p${i}`, t: i ? "Power" : `Power ${z.power}`, c: "own" }));
  const all = linesOf(o.skill).map((t, i) => ({ k: `${o.skill}${i}`, t, c: g, lead: i === o.line }));
  u.push(...all.filter((x) => x.lead), ...all.filter((x) => !x.lead));
  for (const k of R.POOL_KEYS) for (let i = 0; i < o.push[k]; i++) u.push({ k: `${k}${i}`, t: `Pushed with ${k === base ? 1 : 2} ${pool(k)}`, c: R.POOLS[k].group, off: `unpush:${k}` });
  for (let i = 0; i < o.fury * R.furyStep(z); i++) u.push({ k: `fury${i}`, t: "Fury", c: "body", off: "unfury" });
  const b = z.bonds.find((x) => x.id === o.bond);
  if (b) u.push({ k: `b${b.id}`, t: `${b.who}: ${b.yours[0] ?? b.theirs[0]}`, c: "bond", off: `bond:${b.id}` });
  for (let i = 0; i < o.help; i++) u.push({ k: `h${i}`, t: "A friend’s help", c: "bond", off: "unhelp" });
  return u.slice(Math.max(0, u.length - Math.max(0, rollFor(o).bonus / R.STEP)));
}
const said = (o) => {
  const main = o.skill ? linesOf(o.skill)[o.line] ?? `I try it with ${R.SKILLS[o.skill].name}` : o.ability ? nameOf(abilityOf(o.ability)) : o.drive ? z[o.drive] : "";
  const got = o.items.map((i) => low(z.items[i].t));
  return main + (main && got.length ? `, with ${got.length > 1 ? `${got.slice(0, -1).join(", ")} and ` : ""}${got.at(-1)}` : "");
};
const now = (x = a.res) => R.resultOf({ die: x.die, bonus: x.bonus + x.after * R.STEP, target: x.target });

const d20 = () => 1 + Math.floor(Math.random() * 20);
function land(x, die) {
  x.die = die;
  x.aura = die == null ? "" : R.auraDie(z, die);
  x.held = Boolean(z.play.aura);
  if (x.aura) z.play.aura = 1;
  climb = die != null;
}
function throwIt(die) {
  const roll = rollFor(a);
  if (!a.skill || !a.ch || !affords(a)) return;
  undo = structuredClone(z);
  const res = { bonus: roll.bonus, target: roll.target, after: 0, seen: 0, spent: 0, units: rungs(a), back: 0, say: "" };
  if (a.mode === "act") z.play.after = "";
  payFor(z, a);
  const b = z.bonds.find((x) => x.id === a.bond);
  if (b) b.used += 1;
  if (a.drive && room("resolve") && !z.play.once.chase) res.back = R.recover(z, "chase");
  land(res, die);
  a.res = res;
  drawer = "";
  navigator.vibrate?.(20);
  scrollTo(0, 0);
}
const story = (t, n = "") => { z.play.log = [{ t, n }, ...z.play.log].slice(0, R.MOST.log); };
const end = () => { a = null; drawer = ""; seen = new Set(); scrollTo(0, 0); };
function outcome(v) {
  if (a.mode === "defend") return v.ok ? "Nothing got through" : "It got through";
  return v.ok ? (v.steps ? `It worked, with ${many(v.steps, "step")}` : "It worked") : v.theirs ? `It didn’t work, and the GM got ${many(v.theirs, "step")}` : "It didn’t work";
}
function settle(extra = "") {
  const x = a.res;
  const v = now();
  story(x.say || `${said(a)}. ${outcome(v)}.`, `${x.die == null ? "No roll needed" : `Rolled ${x.die}, ${v.total} against ${x.target}`}${extra ? `. ${extra}` : ""}`);
  end();
}

// ------------------------------------------------------------- drawing it

const pips = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? "full" : ""}"></i>`).join("");

function ladder() {
  const x = a.res;
  const units = x ? x.units : a.skill ? rungs(a) : [];
  const bonus = x ? x.bonus : units.length * R.STEP;
  const die = x?.die ?? 0;
  const total = bonus + die + (x?.after ?? 0) * R.STEP;
  const top = Math.max(a.ch, x && x.die != null ? Math.floor(total / R.STEP) : units.length);
  const rows = [];
  for (let i = top; i >= 1; i--) {
    if (i === a.ch) rows.push(`<li class="mark"><span>Challenge ${a.ch}</span>${x ? "" : btn("rechallenge", "Change it")}</li>`);
    const u = units[i - 1];
    if (u) {
      const spare = i > a.ch;
      const inside = `${esc(u.t)}${spare ? ` <small>${x ? "" : "more than you need"}</small>` : ""}`;
      rows.push(`<li class="rung c-${u.c}${u.lead ? " lead" : ""}${spare ? " spare" : ""}${seen.has(u.k) ? "" : " new"}">${u.off && !x ? btn(u.off, `${inside}<em aria-hidden="true">Take off</em>`, { label: `Take off ${u.t}` }) : `<span>${inside}</span>`}</li>`);
      continue;
    }
    const cells = [1, 2, 3].map((c) => {
      const p = (i - 1) * R.STEP + c;
      const src = !x ? "" : p <= bonus + die ? "die" : p <= total ? "late-in" : "";
      return `<i class="${src}"${src === "die" ? ` style="--n:${p - Math.max(0, bonus)}"` : ""}></i>`;
    }).join("");
    const word = x ? (i > a.ch ? `Step ${i - a.ch}` : (i - 1) * R.STEP >= total ? "The GM’s step" : "") : a.skill && i === units.length + 1 ? "The die has to climb this" : "";
    rows.push(`<li class="rung gap${i > a.ch ? " won" : ""}" style="--n:${i * R.STEP - Math.max(0, bonus)}"><span class="cells" aria-hidden="true">${cells}</span>${word ? `<span class="word">${word}</span>` : ""}</li>`);
  }
  units.forEach((u) => seen.add(u.k));
  return `<ol class="ladder${climb ? " climbs" : ""}" style="--die:${Math.min(20, die)}">${rows.join("")}</ol>`;
}

function action() {
  const x = a.res;
  const top = `<div class="top"><b>${esc(who.name)}</b>${x ? "" : btn("clear", "Put it all back", { c: "plain" })}</div>`;
  const words = said(a);
  const ab = a.ability ? abilityOf(a.ability) : null;
  if (x) return `${top}${result(words)}`;
  const head = `<h1 class="say">${a.mode === "defend" ? "<small>Something’s coming at you</small>" : ""}${esc(words) || (a.mode === "defend" ? "How do you stop it" : "How do you do it") + (a.items.length ? ` with ${esc(a.items.map((i) => low(z.items[i].t)).join(" and "))}?` : "?")}</h1>`;
  const b = z.bonds.find((q) => q.id === a.bond);
  const why = [
    b && !a.skill ? `<p>You’re calling on ${esc(b.who)}, so that’s +3 when you roll.</p>` : "",
    a.drive && a.skill ? `<p>${a.drive === "vice" ? "Giving in to your vice" : "Chasing your aspiration"}: ${esc(z[a.drive])}. ${back("resolve") ? `You’ll get ${back("resolve")} Resolve back.` : "Your Resolve’s already full, so it won’t use this up."}</p>` : "",
    a.drive && !a.skill ? `<p>${a.drive === "vice" ? "You give in, and the GM adds a complication." : "Take the bigger risk to get closer to it."} If it needs a roll, tap how you do it as well.</p>` : "",
    ab ? `<p>${a.skill ? `<b>${esc(nameOf(ab))}.</b> ` : ""}${esc(ab.text)}${ab.act ? " It takes your action." : ""}</p>${waysOf(ab).length > 1 ? `<div class="tags">${waysOf(ab).map((w) => btn(`way:${w[0]}`, `Pay ${wayName(w)}`, { on: wayNow(ab)[0] === w[0] })).join("")}</div>` : ""}` : "",
    !a.skill && !a.drive && !ab ? "<p>Tap the line below that fits. It picks the skill.</p>" : "",
  ].join("");
  const minus = a.skill ? rollFor(a).parts.filter(([n, v]) => v < 0 && n !== "Paying with the roll").map(([n]) => `<p class="cost">${esc(n)}, so that’s a step gone.</p>`).join("") : "";
  const base = a.skill ? R.poolFor(a.skill) : "";
  const extras = a.skill ? `<div class="tags">${R.UNIVERSAL.map((u) => btn(`uni:${u.key}`, `${esc(nameOf(u))} <small>1 step</small>`, { on: Boolean(a.uni[u.key]), off: !a.uni[u.key] && !R.canPush(z, a.skill) })).join("")}${btn("help", "A friend’s help <small>+3</small>")}${btn("against", "Against me <small>−3</small>", { on: a.against > 0 })}</div>
    ${R.UNIVERSAL.filter((u) => a.uni[u.key]).map((u) => `<div class="cost"><p><b>${esc(nameOf(u))}.</b> ${esc(u.text)} It costs ${a.uni[u.key] === "off" ? "3 off the roll" : `1 ${pool(base)}`}.</p>${btn(`swap:${u.key}`, a.uni[u.key] === "off" ? `Pay 1 ${pool(base)}` : "Take 3 off the roll")}</div>`).join("")}` : "";
  const mine = a.skill && a.ch && !rollFor(a).sure ? '<form class="own"><label for="own">Rolled your own d20?</label><input id="own" name="n" type="number" inputmode="numeric" min="1" max="20"><button>Use it</button></form>' : "";
  return `${top}<section class="action" aria-label="What you’re doing">${head}${why}${a.ch ? ladder() : ""}${minus}${extras}${mine}</section>`;
}

function result(words) {
  const x = a.res;
  const v = now();
  const defend = a.mode === "defend";
  const left = v.steps - x.spent;
  const verdict = defend ? (v.ok ? "Nothing gets through" : `It gets through, and costs you ${R.costOf(v)}`)
    : v.ok ? (v.steps ? `It works, with ${many(v.steps, "step")}` : "It works") : v.theirs ? `It doesn’t work, and the GM gets ${many(v.theirs, "step")}` : "It doesn’t work";
  const sums = x.die == null ? "You had enough on the table already, so there’s no roll." : `You rolled ${an(x.die)}, which makes ${v.total}${x.after ? " with what you’ve added" : ""}. It took ${x.target}.${v.over === 0 ? " Exactly on it." : !v.ok && !v.theirs && !defend ? " Close enough that nothing worse happens." : ""}`;
  const means = defend || !v.ok ? "" : `<p>In a fight, that’s ${R.damageOf(v, a.uni.harder ? 1 : 0) - x.spent} damage${a.uni.harder ? ", with Harder in it" : ""}.${a.uni.shift ? " You move them or yourself too." : ""}${a.uni["open-up"] ? " They’re wide open, so the next friend gets +3." : ""}</p>`;
  const lost = !v.ok && Object.keys(a.uni).length ? `<p>${R.UNIVERSAL.filter((u) => a.uni[u.key]).map(nameOf).join(" and ")} didn’t happen, and what you paid is gone.</p>` : "";
  const aura = x.aura ? `<p class="cost">${x.aura === "20" ? "A natural 20." : "That’s your number."} ${x.held ? "You’re already holding an Aura, so use it now or give it to a friend." : "You’ve got your Aura back."}</p>` : "";
  const moves = x.die == null ? [] : z.powers.flatMap((p) => [
    ...(AFTER[p.key]?.(x) ?? []).filter(Boolean).map((m) => btn(`after:${m.id}`, `<b>${m.name}</b><span>${m.gives}</span><small>${m.cost}</small>`, { c: "move", off: !m.can })),
    ...R.powerOf(p.key).menu.filter((m) => m.steps && p.picks.includes(m.key)).map((m) => btn(`spend:${m.key}`, `<b>${esc(nameOf(m))}</b><span>${m.cost}</span><small>${esc(m.text)}</small>`, { c: "move", off: left < m.steps })),
  ]);
  const took = defend && !v.ok ? `<p>What did it go for? Tap that pool at the bottom.</p><ul class="hits">${R.POOL_KEYS.map((k) => `<li><b>${pool(k)}</b> for ${R.POOLS[k].hits}.</li>`).join("")}</ul>` : "";
  return `<section class="action done ${v.ok ? "ok" : "no"}" aria-label="What happened"><p class="did">${esc(words)}</p>
    <div class="verdict${climb ? " waits" : ""}" style="--die:${x.die ?? 0}">${x.die == null ? "" : `<div class="d20">${x.die}</div>`}<h1>${verdict}</h1></div>
    <div class="${climb ? "waits" : ""}" style="--die:${x.die ?? 0}"><p>${sums}</p>${means}${lost}${aura}${x.back ? `<p>You got ${x.back} Resolve back for ${a.drive === "vice" ? "giving in" : "chasing it"}.</p>` : ""}${moves.length ? `<h2>You can still do this</h2><div class="moves">${moves.join("")}</div>` : ""}${took}</div>
    ${ladder()}
    <label class="keep"><span>What happened? Write it if you want it kept.</span><input data-say value="${esc(x.say)}" maxlength="160" autocomplete="off"></label></section>`;
}

function header() {
  const zero = R.isOut(z) ? ["All three pools are on 0, so you’re out of the scene."] : R.POOL_KEYS.filter((k) => !z.play.pools[k]).map((k) => `${pool(k)}’s on 0. ${R.POOLS[k].zero}`);
  const last = z.play.log[0];
  return `<header><p class="name">${esc(who.name)}</p><h1>${esc(z.concept)}</h1><p>${esc(z.about)}</p></header>
    ${zero.map((t) => `<p class="cost">${t}</p>`).join("")}
    ${last && undo ? `<div class="last"><p><b>Just now.</b> ${esc(last.t)}</p>${btn("undo", "Undo", { c: "plain" })}</div>` : ""}`;
}

function drives() {
  const used = z.play.once.chase;
  const one = (k, name) => btn(`drive:${k}`, `<small>${name}</small>${esc(z[k])}`, { c: "piece drive", on: a?.drive === k, off: Boolean(used) || Boolean(a?.res) });
  return `<section class="drives" aria-label="What drives me">${one("aspiration", "Aspiration")}${one("vice", "Vice")}<p>${used ? "You’ve chased one of these this scene." : `Act on either one, once a scene, for ${R.half(R.poolMax(z, "resolve"))} Resolve back.`}</p></section>`;
}

const odds = (s) => {
  if (!a?.ch) return `+${R.bonusOf(z, s)}`;
  const need = R.targetOf(a.ch) - rollFor({ ...start(), mode: a.mode, ch: a.ch }, s).bonus;
  return need <= 0 ? "no roll" : need > 20 ? "out of reach" : `needs ${need}`;
};
function pieces() {
  const written = R.GROUPS.flatMap((g) => g.skills.filter((s) => linesOf(s).length).map((s) => {
    const on = a?.skill === s;
    return `<div class="skill c-${g.key}${on ? " on" : ""}"><div class="lines">${linesOf(s).map((t, i) => btn(`line:${s}:${i}`, `${esc(t)}${on && a.line !== i ? "<small>counts too</small>" : ""}`, { c: "piece", on: on && a.line === i })).join("")}</div>${btn(`tip:${s}`, `<b>${R.SKILLS[s].name}</b><span>${odds(s)}</span>`, { c: "of", label: `${R.SKILLS[s].name}, ${odds(s)}. What’s it for?` })}${tip === s ? `<p class="tip">${R.SKILLS[s].for}</p>` : ""}</div>`;
  })).join("");
  const bare = R.SKILL_KEYS.filter((s) => !linesOf(s).length);
  const power = z.powers.map((p) => {
    const rule = R.powerOf(p.key);
    const fold = (id, name, cost, text) => `<details data-fold="${id}"${folds.has(id) ? " open" : ""}><summary><b>${esc(name)}</b><small>${cost}</small></summary><p>${esc(text)}</p></details>`;
    const has = rule.menu.filter((m) => p.picks.includes(m.key));
    return `<section><h2>What ${rule.name.toLowerCase() === "oracle" ? "an" : "a"} ${rule.name.toLowerCase()} can do</h2>${TRACKER[p.key]?.() ?? ""}
      ${has.map((m) => (m.on || m.steps || m.aura || m.payIn === "steps" ? fold(m.key, nameOf(m), m.cost, m.text) : btn(`ability:${m.key}`, `<b>${esc(nameOf(m))}</b><small>${m.cost}</small>`, { c: "piece ability", on: a?.ability === m.key }))).join("")}
      ${R.unlocksIn(z, p.key).map((u) => fold(`${p.key}${u.at}`, u.name, AFTER[p.key] && u.at === 1 ? "comes up after a roll" : "", u.text)).join("")}</section>`;
  }).join("");
  const bonds = z.bonds.map((b) => {
    const n = R.callsLeft(b);
    return btn(`bond:${b.id}`, `<span class="who"><b>${esc(b.who)}</b><small>${n ? `+3 if it’s about ${esc(b.who)}, ${n === 1 ? "once" : `${n} times`}` : "called on already this session"}</small></span>${b.yours.map((t) => `<span class="yours">${esc(t)}</span>`).join("")}${b.theirs.map((t) => `<span class="theirs"><small>They can use this against you</small>${esc(t)}</span>`).join("")}`, { c: "bond", on: a?.bond === b.id, off: !n });
  }).join("");
  return `<section><h2>What I can do</h2>${written}${bare.length ? `<p class="bare">Nothing’s written under these, but you can still try.</p><div class="tags">${bare.map((s) => btn(`line:${s}:-1`, `${R.SKILLS[s].name} <small>${odds(s)}</small>`, { on: a?.skill === s })).join("")}</div>` : ""}</section>
    ${power}<section><h2>Who I know</h2>${bonds}</section>
    <section><h2>What I carry</h2><div class="tags carry">${z.items.map((x, i) => btn(`item:${i}`, esc(x.t), { on: Boolean(a?.items.includes(i)) })).join("")}</div></section>`;
}

function rest() {
  const fold = (id, name, inside) => `<details data-fold="${id}"${folds.has(id) ? " open" : ""}><summary><b>${name}</b></summary>${inside}</details>`;
  return `<section class="after">${z.play.log.length ? `<h2>So far</h2><ol class="log">${z.play.log.map((l) => `<li>${esc(l.t)}<small>${esc(l.n)}</small></li>`).join("")}</ol>` : ""}
    ${fold("rest", "Rest", `<p>You get half of every pool back. Answer a question out loud, in character, and that pool fills right up.</p>${R.POOL_KEYS.map((k) => `<h3>${pool(k)}</h3>${R.QUESTIONS[k].map((t, i) => btn(`answer:${k}:${i}`, t, { c: "piece", on: answers[k] === i, off: z.play.asked[k] === i })).join("")}`).join("")}${btn("rest", "Rest", { c: "go" })}`)}
    ${fold("scene", "New scene or session", `<div class="tags">${btn("scene", "Start a new scene")}${btn("session", "Start a new session")}</div>`)}</section>`;
}

// The bar at the bottom: what you've got to spend, the one button that does
// it, and whatever's asked next, all under your thumb.
function bar() {
  const x = a?.res;
  const v = x && now();
  const hit = x && a.mode === "defend" && !v.ok;
  const ask = !a ? "" : x ? (hit ? "" : btn("done", "Done", { c: "go" }))
    : a.skill || a.mode === "defend" ? (!a.ch ? `<p id="hard">How hard is it? Your GM says a number.</p><div class="hard" role="group" aria-labelledby="hard">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => btn(`ch:${i + 1}`, i + 1)).join("")}</div>` : a.skill ? goButton() : "<p>Now tap the line that fits.</p>")
      : a.ability ? (() => { const w = wayNow(abilityOf(a.ability)); return btn("use", w ? `Do it for ${wayName(w)}` : "Do it", { c: "go", off: !affords(a) }); })()
        : a.drive ? (back("resolve") ? btn("chase", `Do it, and get ${back("resolve")} Resolve back`, { c: "go" }) : "<p>Your Resolve’s full, so there’s nothing to get back yet.</p>") : "";
  const own = a?.skill ? R.poolFor(a.skill) : "";
  // While you're laying things down, the pools show what they'd leave you.
  const after = structuredClone(z);
  if (!a || x || !payFor(after, a)) after.play = z.play;
  const cells = R.POOL_KEYS.map((k) => {
    const n = after.play.pools[k];
    const pushing = a?.skill && !x;
    const does = hit ? `−${R.costOf(v)}` : pushing ? (k === own ? "1 for +3" : "2 for +3") : `of ${R.poolMax(z, k)}`;
    const doing = hit ? `take:${k}` : pushing ? `push:${k}` : `drawer:${k}`;
    return btn(doing, `<span>${pool(k)}</span><b>${n}</b><small>${does}</small><span class="pips" aria-hidden="true">${pips(n, R.poolMax(z, k))}</span>`, { c: `pool c-${R.POOLS[k].group}${n ? "" : " zero"}${hit ? " aim" : pushing ? " lay" : ""}`, off: pushing ? !canAdd(k) : false, label: `${pool(k)} ${n} of ${R.poolMax(z, k)}.${hit ? ` Take ${R.costOf(v)} off it` : pushing ? ` Lay ${k === own ? 1 : 2} for +3` : ""}` });
  }).join("");
  return `<div class="bar${climb ? " waits" : ""}" style="--die:${x?.die ?? 0}">${drawer ? inDrawer() : ""}${ask}<div class="pools">${cells}${btn("drawer:aura", `<span>Aura</span><b class="hex${z.play.aura ? " held" : ""}"></b><small>${z.play.aura ? "held" : "none"}</small>`, { c: "pool aura", on: drawer === "aura", label: z.play.aura ? "Aura, held. What it can do" : "Aura, none" })}</div></div>`;
}
function goButton() {
  const r = rollFor(a);
  if (!affords(a)) return "<p>You haven’t got enough to pay for all that. Take something off.</p>";
  if (r.sure) return btn("sure", "You’ve got it. Just do it", { c: "go" });
  return btn("roll", r.need > 20 ? "Roll it, but even a 20 won’t get there" : `Roll it. You need ${an(r.need)}${r.need === 20 ? "" : " or better"}`, { c: "go" });
}
function inDrawer() {
  const shut = btn("shut", "Close", { c: "plain" });
  if (drawer === "aura") {
    if (!z.play.aura) return `<div class="drawer"><div class="top"><h2>No Aura right now</h2>${shut}</div><p>You get one at the start of a session, on a natural 20, or when your GM gives you one.</p>${btn("gain", "My GM gave me one")}</div>`;
    if (!z.play.pools.resolve) return `<div class="drawer"><div class="top"><h2>You can’t use it</h2>${shut}</div><p>${R.POOLS.resolve.zero}</p></div>`;
    const uses = [...R.AURA_USES, ...z.powers.flatMap((p) => [...R.powerOf(p.key).aura, ...R.powerOf(p.key).menu.filter((m) => m.aura && p.picks.includes(m.key))])];
    return `<div class="drawer"><div class="top"><h2>Spend your Aura</h2>${shut}</div>${uses.map((u) => btn(`aura:${u.name}`, `<b>${u.name}</b><small>${u.text}</small>`, { c: "piece" })).join("")}${btn("aura:give", "<b>Give it to a friend</b>", { c: "piece" })}</div>`;
  }
  const k = drawer;
  const move = Object.entries(R.RECOVER).find(([, m]) => m.pool === k);
  const get = k === "resolve" ? "" : btn(`recover:${move[0]}`, `<b>${move[1].name}</b><small>${z.play.once[move[0]] ? "You’ve done this once already this scene." : `${move[1].text} It takes your action.`}</small>`, { c: "piece", off: Boolean(z.play.once[move[0]]) || !room(k) });
  return `<div class="drawer"><div class="top"><h2>${pool(k)}, ${z.play.pools[k]} of ${R.poolMax(z, k)}</h2>${shut}</div><p>It goes down for ${R.POOLS[k].hits}. At 0: ${low(R.POOLS[k].zero)}</p>${get}<div class="tags">${btn(`nudge:${k}:-1`, "Take 1 off", { off: !z.play.pools[k] })}${btn(`nudge:${k}:1`, "Put 1 back", { off: !room(k) })}</div></div>`;
}

const app = document.getElementById("app");
const live = document.createElement("p");
live.className = "sr"; live.setAttribute("aria-live", "polite");
app.after(live);
function draw() {
  const had = document.activeElement?.dataset?.do;
  const x = a?.res;
  app.innerHTML = `${a ? action() : header()}${x ? "" : `${drives()}${a ? "" : `<div class="ask"><p>What are you doing? Tap what you’d use.</p>${btn("defend", "Something’s coming at me")}</div>`}${pieces()}${a ? "" : rest()}`}${bar()}`;
  climb = false;
  if (had) [...app.querySelectorAll("[data-do]")].find((b) => b.dataset.do === had)?.focus({ preventScroll: true });
  const says = x ? app.querySelector(".verdict h1")?.textContent : app.querySelector(".go")?.textContent ?? "";
  if (live.textContent !== says) live.textContent = says;
}

// ------------------------------------------------------------- doing it

const DO = {
  line(s, i) {
    const same = a?.skill === s && a.line === Number(i);
    if (same) { Object.assign(a, { skill: "", line: -1, push: start().push, fury: 0, uni: {} }); return tidy(); }
    lay();
    if (a.skill && R.poolFor(a.skill) !== R.poolFor(s)) Object.assign(a, { push: start().push, fury: 0, uni: {} });
    a.skill = s; a.line = Number(i);
  },
  defend() { lay(); a.mode = "defend"; },
  drive(k) { lay(); a.drive = a.drive === k ? "" : k; tidy(); },
  ability(k) { lay(); a.ability = a.ability === k ? "" : k; a.way = ""; tidy(); },
  way(k) { a.way = k; },
  bond(id) { lay(); a.bond = a.bond === id ? "" : id; tidy(); },
  item(i) { lay(); const n = Number(i); a.items = a.items.includes(n) ? a.items.filter((x) => x !== n) : [...a.items, n]; tidy(); },
  ch(n) { a.ch = Number(n); },
  rechallenge() { a.ch = 0; },
  push(k) { if (canAdd(k)) a.push[k] += 1; },
  unpush(k) { a.push[k] -= 1; seen.delete(`${k}${a.push[k]}`); },
  fury() { if (canAdd("fury")) a.fury += 1; },
  unfury() { a.fury -= 1; },
  uni(k) { if (a.uni[k]) delete a.uni[k]; else { a.uni[k] = "pool"; if (!affords(a)) a.uni[k] = "off"; } },
  swap(k) { a.uni[k] = a.uni[k] === "off" ? "pool" : "off"; },
  help() { a.help += 1; },
  unhelp() { a.help -= 1; seen.delete(`h${a.help}`); },
  against() { a.against = a.against ? 0 : 1; },
  clear: end,
  tip(s) { tip = tip === s ? "" : s; },
  roll() { throwIt(d20()); },
  sure() { throwIt(null); },
  after(id) { z.powers.flatMap((p) => AFTER[p.key]?.(a.res) ?? []).find((m) => m && m.id === id && m.can)?.run(); },
  spend(k) { const m = abilityOf(k); if (now().steps - a.res.spent >= m.steps) a.res.spent += m.steps; },
  done() { settle(); },
  take(k) {
    const took = R.hurt(z, k, R.costOf(now()));
    settle(`It cost you ${["fury", ...R.POOL_KEYS].filter((p) => took[p]).map((p) => `${took[p]} ${p === "fury" ? "Fury" : pool(p)}`).join(" and ") || "nothing you had left"}`);
  },
  use() { mark(() => { payFor(z, a); story(`${said(a)}.`, `Paid ${wayNow(abilityOf(a.ability)) ? wayName(wayNow(abilityOf(a.ability))) : "nothing"}`); }); end(); },
  chase() { mark(() => { const n = R.recover(z, "chase"); story(`${a.drive === "vice" ? "Gave in to my vice" : "Chased my aspiration"}. ${z[a.drive]}.`, `${n} Resolve back`); }); end(); },
  recover(k) { mark(() => { const m = R.RECOVER[k]; const n = R.recover(z, k); story(`${m.name}.`, `${n} ${pool(m.pool)} back${k === "stock" ? ". Ask the GM your question. You act last next round" : ""}`); }); drawer = ""; },
  aura(name) {
    mark(() => {
      if (name === "Last stand") z.play.fury = R.poolMax(z, "stamina");
      if (name === "Rewind") R.rewind(z);
      if (name === "A copy of you") z.play.copy = R.makeCopy(z);
      z.play.aura = 0;
      story(name === "give" ? "Gave my Aura to a friend." : `${name}.`, name === "give" ? "" : "Spent my Aura");
    });
    drawer = "";
  },
  gain() { z.play.aura = 1; drawer = ""; },
  drawer(k) { drawer = drawer === k ? "" : k; },
  shut() { drawer = ""; },
  nudge(k, n) { z.play.pools[k] = R.clamp(z.play.pools[k] + Number(n), 0, R.poolMax(z, k)); },
  undo() { if (undo) z = undo; undo = null; },
  answer(k, i) { if (answers[k] === Number(i)) delete answers[k]; else answers[k] = Number(i); },
  rest() { mark(() => { const g = R.rest(z, answers); story("Rested.", R.POOL_KEYS.map((k) => `${g[k]} ${pool(k)}`).join(", ") + " back"); }); answers = {}; scrollTo(0, 0); },
  scene() { mark(() => { R.newScene(z); story("A new scene."); }); scrollTo(0, 0); },
  session() { mark(() => { R.newSession(z); R.newScene(z); story("A new session."); }); scrollTo(0, 0); },
};
const mark = (fn) => { undo = structuredClone(z); fn(); };
// The first piece down opens the action. With the last one off, it's gone.
function lay() { drawer = ""; if (!a) { a = start(); scrollTo(0, 0); } navigator.vibrate?.(8); }
function tidy() { if (a.mode === "act" && !a.skill && !a.drive && !a.ability && !a.bond && !a.items.length) end(); }

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el || el.disabled) return;
  const [k, ...rest] = el.dataset.do.split(":");
  DO[k](...rest);
  draw();
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const n = Math.trunc(Number(e.target.elements.n.value));
  if (n >= 1 && n <= 20) { throwIt(n); draw(); }
});
document.addEventListener("input", (e) => { if ("say" in e.target.dataset && a?.res) a.res.say = e.target.value.trim(); });
document.addEventListener("toggle", (e) => { const id = e.target.dataset?.fold; if (id) folds[e.target.open ? "add" : "delete"](id); }, true);
draw();
