// Direction C, who and why. One grammar for the whole sheet: what's yours comes
// from the left in indigo (what you want, their good lines, steps for you), and
// what's got hold of you comes from the right in ember (your vice, their lines
// on you, what's coming at you, steps for the GM).
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const q = new URLSearchParams(location.search);
if (q.get("theme")) document.documentElement.dataset.theme = q.get("theme");
const me = CREW.find((c) => c.id === q.get("c")) ?? CREW.find((c) => c.id === "isolde");
let z = me.z();
if (R.picksIn(z, "oracle")) z.play.start = { ...z.play.pools };
// What the phone remembers about them: every roll in a line, and how often
// they've followed each side of themselves.
let mem = { story: [], chased: 0, gave: 0 };
let S = { view: "home", tie: "", drive: "", msg: "", undo: null, a: null, res: null };

const app = document.getElementById("app");
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const times = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const act = (a, v = "") => `type="button" data-a="${a}" data-v="${esc(v)}"`;
const btn = (label, a, v = "", cls = "", more = "") => `<button ${act(a, v)} class="${cls}" ${more}>${label}</button>`;
const on = (x) => `aria-pressed="${Boolean(x)}"`;
const pname = (k) => (k === "fury" ? "Fury" : R.POOLS[k].name);
const tie = (id) => z.bonds.find((b) => b.id === id);
// Arrowheads: left to right is yours, right to left is theirs. Lit ones count.
const heads = (n, lit, side) => (n ? `<span class="heads ${side}" aria-hidden="true">${Array.from({ length: Math.min(n, 5) }, (_, i) => `<i${i < lit ? ' class="lit"' : ""}></i>`).join("")}</span>` : "");

// ------------------------------------------------------------ the power slots
// A power brings its own tracker and its own things to do once the die's down.
// A new one adds an entry here and nothing on the page moves.
const TRACK = {
  berserker: () => `<div class="track"><p><b>Fury</b> ${z.play.fury} of ${R.poolMax(z, "stamina")}${z.play.rage ? ", and you’re in a Rage" : ""}</p>${marks(z.play.fury, R.poolMax(z, "stamina"), "stamina")}</div>`,
  oracle: () => (R.powerIn(z, "oracle").number ? `<p class="track">Your number’s ${R.powerIn(z, "oracle").number}.</p>` : ""),
  summoner: () => `<p class="track"><b>Your host</b> ${many(z.play.summons, "summon")}, on d${R.summonDie(z)}s</p>`,
};
const AFTER = {
  oracle: (r) => [
    !r.seen && { k: "foresight", label: "Foresight", what: "1 Focus for 2 steps", ok: R.canPay(z, "focus", 1), go() { R.pay(z, "focus", 1); r.seen = 1; r.boost += 2; } },
    r.seen === 1 && R.hasPick(z, "oracle", "deeper-sight") && { k: "deeper", label: "Deeper sight", what: "1 Focus for 1 more step", ok: R.canPay(z, "focus", 1), go() { R.pay(z, "focus", 1); r.seen = 2; r.boost += 1; } },
  ],
  berserker: (r) => (R.poolFor(S.a.skill) !== "stamina" ? [] : [
    z.play.fury > 0 && { k: "fury", label: "Spend 1 Fury", what: `${many(R.furyStep(z), "step")}, and you’ve got ${z.play.fury}`, ok: z.play.fury > 0, go() { R.spendFury(z, 1); r.boost += R.furyStep(z); } },
    { k: "stam", label: "Spend 1 Stamina", what: "1 step, and it comes back as Fury", ok: R.canPush(z, S.a.skill) && R.canPay(z, "stamina", 1), go() { R.pay(z, "stamina", 1); r.boost += 1; } },
  ]),
};
const afterwards = () => (S.res.die == null || S.res.taken ? [] : z.powers.flatMap((p) => AFTER[p.key]?.(S.res) ?? []).filter(Boolean));
const picked = () => z.powers.flatMap((p) => R.powerOf(p.key).menu.filter((m) => p.picks.includes(m.key)).map((m) => ({ ...m, of: p.key })));

const marks = (n, max, k) => `<span class="marks ${k}" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="lit"' : ""}></i>`).join("")}</span>`;

// ------------------------------------------------------------ first screen

function home() {
  const lead = Math.max(-3, Math.min(3, mem.chased - mem.gave));
  const back = R.half(R.poolMax(z, "resolve"));
  const slab = (k, side, lbl, verb, n, did) => {
    const open = S.drive === k;
    const used = z.play.once.chase;
    return `<div class="slab ${side}${open ? " open" : ""}" style="--say:${1.4 + (side === "mine" ? lead : -lead) * 0.14}rem">
      <button ${act("drive", k)} aria-expanded="${open}"><span class="lead">${lbl}</span><span class="say">${esc(z[k]) || "Nothing written yet"}</span>
      <span class="pull">${used ? "No Resolve from this till the next scene" : `${verb}, get ${back} Resolve back`}${n ? `<br>${did} ${times(n)} so far` : ""}</span></button>
      ${open ? `<div class="pair">${btn("Roll for it", "for", k, "on-slab")}${used ? "" : btn(side === "mine" ? `I’ve taken the bigger risk, ${back} Resolve` : `I’ve given in, ${back} Resolve`, "chase", k, "on-slab full")}</div>` : ""}</div>`;
  };
  const folk = [...z.bonds].sort((a, b) => (b.yours.length - b.theirs.length) - (a.yours.length - a.theirs.length));
  const by = R.SKILL_KEYS.filter((s) => z.perms[s].length || R.traitsOn(z, s).length).sort((a, b) => R.ratingOf(z, b) - R.ratingOf(z, a));
  const bare = R.SKILL_KEYS.filter((s) => !by.includes(s)).map((s) => R.SKILLS[s].name);
  return `<header class="top"><p class="name">${esc(me.name)}</p><h1 tabindex="-1">${esc(z.concept)}</h1><p class="about">${esc(z.about)}</p></header>
  <section class="torn" aria-label="What drives you">${slab("aspiration", "mine", "What I want", "Chase it", mem.chased, "Chased")}${slab("vice", "hold", "What I can’t leave alone", "Give in", mem.gave, "Gave in")}</section>
  <section class="folk"><h2>Who I’ve got history with</h2><p class="soft">What’s on the right can be used against you.</p>${folk.map(person).join("")}</section>
  <section class="can"><h2>What I can do</h2>${by.map((s) => `<div class="skill ${R.groupOf(s).key}"><p>${R.SKILLS[s].name} <b>+${R.bonusOf(z, s)}</b></p>${[...z.perms[s], ...R.traitsOn(z, s).map((t) => t.t)].map((t) => btn(esc(t), "line", `${s}|${t}`, "perm")).join("")}</div>`).join("")}
    ${bare.length ? `<p class="soft">Nothing written under ${bare.join(", ").replace(/, ([^,]*)$/, " or $1")} yet, so ${bare.length === 1 ? "it’s" : "they’re"} at +${z.power * R.STEP}.</p>` : ""}</section>
  ${z.powers.map((p) => powerBit(p)).join("")}
  <section class="tale"><h2>What’s happened</h2>${mem.story.map((s) => `<p class="${s.side}">${esc(s.t)} <span>${esc(s.n)}</span></p>`).join("") || '<p class="soft">Nothing yet. Every roll gets written down here, with who and what it was for.</p>'}</section>
  <section class="pack"><details><summary>What I’m carrying</summary><ul>${z.items.map((x) => `<li>${esc(x.t)}${x.note ? `, ${esc(x.note)}` : ""}</li>`).join("")}</ul></details></section>`;
}

function person(b) {
  const y = b.yours.length, t = b.theirs.length, left = R.callsLeft(b), open = S.tie === b.id;
  const side = t > y ? "far" : "near";
  const line = (list, k) => list.map((l, i) => `<li>${esc(l)}<span>${k === "yours" ? btn("It’s turned on me", "turn", `${b.id}|yours|${i}`, "quiet") + btn("Cash it in for one big favour", "gone", `${b.id}|yours|${i}`, "quiet") : btn("It’s turned good", "turn", `${b.id}|theirs|${i}`, "quiet") + btn("I’ve made it right", "gone", `${b.id}|theirs|${i}`, "quiet")}</span></li>`).join("");
  return `<div class="tie ${side}${S.moved === b.id ? " moved" : ""}"><button ${act("tie", b.id)} aria-expanded="${open}">
    ${heads(y, t > y ? y : left, "mine")}<span class="who"><b style="--big:${Math.min(1.9, 1.2 + R.levelOf(b) * 0.15)}rem">${esc(b.who)}</b> <small>${left ? `${many(left, "call")} left` : "no calls left"}</small>
    ${open ? "" : `${y ? `<span class="last">${esc(b.yours.at(-1))}</span>` : ""}${t ? `<span class="last hers"><span class="sr">Against you: </span>${esc(b.theirs.at(-1))}</span>` : ""}`}</span>${heads(t, t > y ? left : t, "hold")}</button>
    ${open ? `<div class="lines">${y ? `<ul class="mine" aria-label="Yours, you can call on these">${line(b.yours, "yours")}</ul>` : ""}${t ? `<ul class="hold" aria-label="Theirs, they can use these against you">${line(b.theirs, "theirs")}</ul>` : ""}
      ${btn(left ? `Call on ${esc(b.who)}, +3 on a roll` : `Roll something about ${esc(b.who)}`, "for", b.id, "main")}</div>` : ""}</div>`;
}

function powerBit(p) {
  const rule = R.powerOf(p.key);
  return `<section class="power"><h2>${rule.name}</h2><p>${rule.line}</p>${TRACK[p.key]?.() ?? ""}
    ${[...R.unlocksIn(z, p.key).map((u) => ({ ...u, cost: "" })), ...picked().filter((m) => m.of === p.key)].map((m) => `<details><summary>${esc(z.names[m.key] ?? m.name)} <small>${m.cost ?? ""}</small></summary><p>${m.text}</p>${m.pay ? btn("Use it without rolling", "use", m.key, "quiet") : ""}</details>`).join("")}</section>`;
}

const homeDock = () => `${status()}<button ${act("body")} class="state" aria-label="How you’re holding up. ${R.POOL_KEYS.map((k) => `${pname(k)} ${z.play.pools[k]} of ${R.poolMax(z, k)}`).join(", ")}. ${z.play.aura ? "You’re holding an Aura" : "No Aura"}">
  ${R.POOL_KEYS.map((k) => `<span class="${z.play.pools[k] ? "" : "empty"}">${pname(k)} <b>${z.play.pools[k]}</b>${marks(z.play.pools[k], R.poolMax(z, k), k)}</span>`).join("")}<span>Aura <b>${z.play.aura ? "1" : "0"}</b>${marks(z.play.aura, 1, "aura")}</span></button>
  <div class="two">${btn("I do something", "do", "", "go")}${btn("Something’s coming at me", "defend", "", "come")}</div>`;
const status = () => `<p class="msg" role="status">${esc(S.msg)}${S.msg && S.undo ? btn("Undo", "undo", "", "quiet") : ""}</p>`;

// ------------------------------------------------------------ how I'm holding up

function body() {
  const p = z.play, once = p.once;
  const chaseTxt = R.half(R.poolMax(z, "resolve"));
  const get = {
    stamina: once.breath ? "" : btn(`Catch your breath, ${R.half(R.poolMax(z, "stamina"))} back for your action`, "recover", "breath", "wide"),
    focus: once.stock ? "" : btn(`Take stock, ${R.half(R.poolMax(z, "focus"))} back. Ask the GM a question and act last`, "recover", "stock", "wide"),
    resolve: once.chase ? "" : btn(`Chase what I want, ${chaseTxt} back`, "chase", "aspiration", "wide mine") + btn(`Give in, ${chaseTxt} back and a complication`, "chase", "vice", "wide hold"),
  };
  const uses = [...R.AURA_USES, ...z.powers.flatMap((x) => R.powerOf(x.key).aura), ...picked().filter((m) => m.aura)];
  return `<header class="bar">${btn("Back", "home", "", "quiet")}<h1 tabindex="-1">How I’m holding up</h1></header>
  ${R.POOL_KEYS.map((k) => `<section class="pool"><div class="row"><h2>${pname(k)} <b>${p.pools[k]}</b> of ${R.poolMax(z, k)}</h2>${btn("−", "bump", `${k}|-1`, "sq", `aria-label="Lose 1 ${pname(k)}"`)}${btn("+", "bump", `${k}|1`, "sq", `aria-label="Get 1 ${pname(k)} back"`)}</div>${marks(p.pools[k], R.poolMax(z, k), k)}
    <p class="soft">${p.pools[k] ? `Goes down to ${R.POOLS[k].hits}.` : R.POOLS[k].zero}</p>${get[k] || '<p class="soft">You’ve had yours this scene.</p>'}</section>`).join("")}
  <section class="pool"><h2>${p.aura ? "You’re holding an Aura" : "No Aura"}</h2>${p.aura ? (p.pools.resolve ? uses.map((u) => `<details><summary>${u.name}</summary><p>${u.text}</p>${btn("Spend the Aura on it", "aura", u.name, "quiet")}</details>`).join("") : '<p class="soft">Your Resolve’s on 0, so you can’t use it.</p>') : btn("The GM’s given me one", "aura", "+", "wide")}</section>
  <section class="pool"><h2>Rest</h2><p class="soft">You get half of everything back. Answer one of these out loud, as ${esc(me.name)}, and that pool fills up.</p>
    ${R.POOL_KEYS.map((k) => `<details><summary>${pname(k)}${S.ans?.[k] != null ? ", answered" : ""}</summary>${R.QUESTIONS[k].map((t, i) => btn(t, "answer", `${k}|${i}`, "perm", `${on(S.ans?.[k] === i)} ${p.asked[k] === i ? "disabled" : ""}`)).join("")}</details>`).join("")}
    ${btn("Rest", "rest", "", "main")}<div class="pair">${btn("New scene", "scene", "", "wide")}${btn("New session", "session", "", "wide")}</div></section>`;
}

// ------------------------------------------------------------ doing something

const start = (o = {}) => { S.a = { mode: "act", typed: "", skill: "", line: "", why: "", bond: "", how: "for", call: false, against: false, friend: false, ch: 0, push: 0, fury: 0, ex: [], off: false, from: "", ...o }; S.view = "act"; S.msg = ""; };
const about = (id) => { const b = tie(id); Object.assign(S.a, { bond: id, how: b && b.theirs.length > b.yours.length ? "against" : "for", call: Boolean(b && R.callsLeft(b)), against: false }); };
const SAME = { ask: "speak", talk: "speak", say: "speak", sneak: "unseen", hide: "unseen", climb: "grapple", hit: "fight", swing: "fight", stab: "fight", shoot: "bow", open: "pick" };
const words = (t) => (t.toLowerCase().match(/[a-z’']{3,}/g) ?? []).map((w) => SAME[w] ?? w).map((w) => w.slice(0, 5).replace(/(ing|ed|es|s|e)$/, "")).filter((w) => !["the", "and", "who", "can", "him", "her", "them", "with", "tha"].includes(w));
const fit = (typed, t) => { const has = words(t); return words(typed).filter((w) => has.some((x) => x === w || (w.length > 3 && x.startsWith(w)))).length; };
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function saying(a) {
  const t = a.typed.trim().replace(/[.?]+$/, "");
  if (t) return /^i\b/i.test(t) ? cap(t) : `I ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  return a.line ? a.line.replace(/^I can /, "I ") : a.skill ? `I try it with ${R.SKILLS[a.skill].name}` : "";
}
const whole = (a) => `${saying(a)}${a.bond ? `, ${a.how} ${tie(a.bond).who}` : ""}.`;
const extras = (a) => [...R.UNIVERSAL.filter((u) => a.mode === "act" || u.key !== "harder"), ...picked().filter((m) => m.steps || m.pay)];
const chosen = (a) => extras(a).filter((x) => a.ex.includes(x.key));
const stepsIn = (a) => chosen(a).reduce((n, x) => n + (x.steps ?? 0), 0);

// Everything a roll costs, off this sheet or a copy of it. False when you can't.
function bill(s, a) {
  const pool = R.poolFor(a.skill), n = a.push + (a.off ? 0 : stepsIn(a));
  if ((a.push || stepsIn(a)) && !R.canPush(s, a.skill)) return false;
  if (a.fury && !R.spendFury(s, a.fury)) return false;
  if (n && !R.pay(s, pool, n, a.from || pool)) return false;
  for (const x of chosen(a)) for (const [k, v] of Object.entries(x.pay ?? {})) if (!(k === "either" ? R.spendFury(s, v) || R.pay(s, "stamina", v) : R.pay(s, k, v))) return false;
  if (a.call) s.bonds.find((b) => b.id === a.bond).used += 1;
  return true;
}
const sums = (a, ch = a.ch || 1) => R.rollOf(z, { skill: a.skill, ch, push: a.push, off: a.off ? stepsIn(a) : 0, more: a.fury * R.furyStep(z) + a.call + a.friend - a.against, power: chosen(a).some((x) => x.of), defend: a.mode === "defend" });
function price(a) {
  const s = structuredClone(z);
  bill(s, a);
  const cost = R.POOL_KEYS.map((k) => [k, z.play.pools[k] - s.play.pools[k]]).filter(([, n]) => n).map(([k, n]) => `${n} ${pname(k)}`);
  const f = s.play.fury - z.play.fury;
  if (f < 0) cost.push(`${-f} Fury`);
  return `${cost.length ? `Costs ${cost.join(" and ")}` : "Costs nothing"}${a.off && stepsIn(a) ? `, and ${stepsIn(a) * R.STEP} off the roll` : ""}${f > 0 ? `, and you get ${f} Fury` : ""}.`;
}
const needs = (r) => (r.sure ? "no roll" : r.need > 20 ? "past 20" : `${r.need}+`);

function lines(a) {
  const all = R.SKILL_KEYS.flatMap((s) => [...z.perms[s], ...R.traitsOn(z, s).map((t) => t.t)].map((t) => ({ s, t, n: a.typed ? fit(a.typed, t) * 2 + (fit(a.typed, R.SKILLS[s].for) ? 1 : 0) : 0 }))).sort((x, y) => y.n - x.n || R.bonusOf(z, y.s) - R.bonusOf(z, x.s));
  const row = ({ s, t, n }) => `<button ${act("line", `${s}|${t}`)} class="perm pick ${R.groupOf(s).key}${n > 1 ? " fits" : ""}"><span>${esc(t)}</span><small>${R.SKILLS[s].name} +${R.bonusOf(z, s)}</small></button>`;
  const hint = a.typed ? R.SKILL_KEYS.find((s) => fit(a.typed, R.SKILLS[s].for)) : "";
  return `${all.map(row).join("")}<details ${hint && !(all[0]?.n > 1) ? "open" : ""}><summary>None of my lines fit</summary>${[...R.SKILL_KEYS].sort((x, y) => (y === hint) - (x === hint)).map((s) => `<button ${act("line", `${s}|`)} class="perm pick ${R.groupOf(s).key}"><span>${R.SKILLS[s].for}</span><small>${R.SKILLS[s].name} +${R.bonusOf(z, s)}</small></button>`).join("")}</details>`;
}

function doing() {
  const a = S.a, def = a.mode === "defend", b = a.bond && tie(a.bond);
  const head = `<header class="bar${def ? " hold" : ""}">${btn("Back", "home", "", "quiet")}<h1 tabindex="-1">${def ? "How do you meet it?" : "What are you doing?"}</h1></header>`;
  const who = `<section class="for"><h2>Who or what’s it about?</h2><div class="names">${z.bonds.map((x) => btn(esc(x.who), "about", x.id, x.theirs.length > x.yours.length ? "hold" : "mine", on(a.bond === x.id))).join("")}${def ? "" : btn("What I want", "why", "aspiration", "mine", on(a.why === "aspiration")) + btn("What I can’t leave alone", "why", "vice", "hold", on(a.why === "vice"))}</div>
    ${a.why ? `<p class="because ${a.why === "vice" ? "hold" : "mine"}">${esc(z[a.why])}. <span>${z.play.once.chase ? "You’ve had your Resolve for this already this scene." : `${a.why === "vice" ? "The GM adds a complication" : "Take the bigger risk"}, and you get ${R.half(R.poolMax(z, "resolve"))} Resolve back.`}</span></p>` : ""}
    ${b ? `<div class="names">${btn(R.callsLeft(b) ? `Call on ${esc(b.who)}, +3` : "No calls left this session", "flag", "call", "", `${on(a.call)} ${R.callsLeft(b) ? "" : "disabled"}`)}${b.theirs.length ? btn("The GM’s using their line, −3", "flag", "against", "", on(a.against)) : ""}</div>` : ""}</section>`;
  if (!a.skill) return `${head}${b || a.why ? who : ""}<section><label class="soft" for="typed">Say it here if you like, and what fits comes to the top</label><input id="typed" data-in="typed" value="${esc(a.typed)}" placeholder="${def ? "I…" : "hold the door shut"}" autocomplete="off"><div id="lines">${lines(a)}</div></section>${b || a.why ? "" : who}`;
  const lost = z.play.after === "lose" && !def ? '<p class="warn">Your Rage just ended, so you’ve lost this action.</p>' : "";
  const r = sums(a), cost = stepsIn(a) + a.push, pool = R.poolFor(a.skill), from = a.from || pool;
  return `${head}${lost}<section class="said"><p class="sentence">${esc(saying(a))}${b ? `, ${btn(a.how, "how", "", "swap", `aria-label="${a.how}, tap to change to for, with or against"`)} ${esc(b.who)}` : ""}.</p>${btn(`${R.SKILLS[a.skill].name} +${R.bonusOf(z, a.skill)}, change it`, "unline", "", "quiet")}</section>
  <section><h2>What challenge does the GM say?</h2><div class="chs">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => { const x = sums(a, i + 1); return `<button ${act("ch", i + 1)} ${on(a.ch === i + 1)} class="${x.sure ? "sure" : ""}"><b>${i + 1}</b><small>${needs(x)}</small></button>`; }).join("")}</div></section>${who}
  <section class="extra"><h2>Put more into it</h2>
    <div class="row"><p>Push it, +3 for 1 ${pname(pool)}</p>${btn("−", "push", -1, "sq", 'aria-label="Push less"')}<b class="n">${a.push}</b>${btn("+", "push", 1, "sq", 'aria-label="Push it"')}</div>
    ${z.play.fury && pool === "stamina" ? `<div class="row"><p>Fury, +${3 * R.furyStep(z)} each, and you’ve got ${z.play.fury}</p>${btn("−", "fury", -1, "sq", 'aria-label="Less Fury"')}<b class="n">${a.fury}</b>${btn("+", "fury", 1, "sq", 'aria-label="More Fury"')}</div>` : ""}
    <div class="names">${extras(a).map((x) => btn(esc(z.names[x.key] ?? x.name), "ex", x.key, "", on(a.ex.includes(x.key)))).join("")}${btn("A friend’s opened them up, +3", "flag", "friend", "", on(a.friend))}</div>
    ${chosen(a).map((x) => `<p class="soft"><b>${x.name}</b>, ${x.cost}. ${x.text}</p>`).join("")}
    <p class="cost">${price(a)}</p><div class="names">${stepsIn(a) ? btn(a.off ? "Pay for those from the pool instead" : `Take ${stepsIn(a) * 3} off the roll instead`, "flag", "off", "quiet") : ""}${cost && !(a.off && !a.push) ? btn(`Coming out of ${pname(from)}${from === pool ? "" : " at double"}, change it`, "from", "", "quiet") : ""}</div></section>
  ${a.ch && !r.sure ? `<details class="own"><summary>I’ve rolled my own die</summary><div class="chs">${Array.from({ length: 20 }, (_, i) => btn(i + 1, "roll", i + 1)).join("")}</div></details>` : ""}`;
}
function doDock() {
  const a = S.a;
  if (!a.skill) return S.msg ? status() : "";
  const r = sums(a);
  const t = !a.ch ? "Pick the challenge" : r.sure ? (a.mode === "defend" ? "Nothing to roll, you’re fine" : "Nothing to roll, you just do it") : r.need > 20 ? "Roll, though a 20 won’t reach it" : r.need === 20 ? "Roll, and only a 20 does it" : `Roll, and ${r.need} or more does it`;
  return `${status()}${btn(t, "roll", "", "go big", a.ch ? "" : "disabled")}`;
}

// ------------------------------------------------------------ how it went

const now = () => R.resultOf({ die: S.res.die, bonus: S.res.roll.bonus + S.res.boost * R.STEP, target: S.res.roll.target });

function throwIt(die = null) {
  const a = S.a, roll = sums(a);
  snap();
  if (a.mode === "act") z.play.after = "";
  bill(z, a);
  if (roll.sure) die = null;
  const kind = die == null ? "" : R.auraDie(z, die);
  S.res = { roll, die, boost: 0, seen: 0, aura: kind, held: Boolean(kind && z.play.aura), got: null, taken: false, kept: "" };
  if (kind) z.play.aura = 1;
  if (a.why) S.res.got = follow(a.why);
  S.view = "result";
  S.msg = "";
}
// Following either side of yourself. Resolve once a scene, and it's
// remembered either way. Nothing's used up when the pool's already full.
function follow(k) {
  mem[k === "vice" ? "gave" : "chased"] += 1;
  if (z.play.once.chase || z.play.pools.resolve === R.poolMax(z, "resolve")) return 0;
  return R.recover(z, "chase");
}

function result() {
  const a = S.a, x = S.res, v = now(), def = a.mode === "defend", b = a.bond && tie(a.bond);
  const ex = v.ok ? chosen(a) : [];
  const said = v.ok ? (def ? "It doesn’t get you" : "It works") : def ? "It gets you" : "It doesn’t work";
  const plus = v.steps ? `, and that’s ${many(v.steps, "step")} for you` : v.theirs ? `, and that’s ${many(v.theirs, "step")} for the GM` : "";
  const hooks = afterwards();
  const hit = def ? R.costOf(v) : v.theirs;
  return `<div class="slab verdict ${v.ok ? "mine" : "hold"}${x.fresh ? " in" : ""}"><p>${esc(whole(a))}</p><h1 tabindex="-1">${said}${plus}</h1>${heads(v.steps || v.theirs, 9, v.ok ? "mine" : "hold")}
    <p>${x.die == null ? `You’re already at ${v.total}, and it takes ${x.roll.target}, so there’s nothing to roll.` : `${x.die} on the die and ${v.total - x.die} is ${v.total}, against ${x.roll.target}.`}</p></div>
  ${hooks.length ? `<section class="hooks"><h2>Before it’s settled</h2>${hooks.map((h) => `<button ${act("hook", h.k)} class="wide" ${h.ok ? "" : "disabled"}><b>${h.label}</b> <span>${h.what}</span></button>`).join("")}</section>` : ""}
  <section class="means">${!def && v.ok ? `<p>If it’s a hit, it takes <b>${R.damageOf(v, ex.some((e) => e.key === "harder") ? 1 : 0)}</b> off them.</p>` : ""}
    ${ex.filter((e) => e.key !== "harder").map((e) => `<p><b>${e.name}.</b> ${e.text}</p>`).join("")}${!v.ok && !def ? `<p>${v.theirs ? "Your GM spends that against you." : "Close, but nothing worse happens."}</p>` : ""}
    ${a.why ? `<p>${x.got ? `You got ${x.got} Resolve back` : "No Resolve came back this time"} for ${a.why === "vice" ? "giving in, and the GM adds a complication" : "going after what you want"}.</p>` : ""}
    ${x.aura ? `<p><b>${x.aura === "20" ? "A natural 20" : "That’s your number"}.</b> ${x.held ? "You’re already holding an Aura, so use it now or give it to someone." : "You’ve got an Aura."}</p>` : ""}
    ${!v.ok && !def && v.theirs ? `<div class="names">${R.POOL_KEYS.map((k) => btn(`Lose ${hit} ${pname(k)}`, "take", k)).join("")}</div>` : ""}</section>
  ${b ? `<section class="keep"><h2>Does this change things with ${esc(b.who)}?</h2>${x.kept ? `<p>Written down on ${x.kept === "yours" ? "your" : "their"} side.</p>` : `<p class="soft">Keep it as a line, and it’s part of the two of you now.</p><div class="pair">${btn("On my side", "keep", "yours", "wide mine")}${btn(`On ${esc(b.who)}’s side`, "keep", "theirs", "wide hold")}</div>`}</section>` : ""}`;
}
function resultDock() {
  const v = now(), n = R.costOf(v), pool = R.poolFor(S.a.skill);
  if (S.a.mode !== "defend" || v.ok) return btn("Carry on", "done", "", "go big");
  const rest = R.POOL_KEYS.filter((k) => k !== pool);
  return `<p class="msg">What’s it come off? The threat picks.</p>${btn(`Take ${n} off ${pname(pool)}`, "take", pool, "come big")}<div class="pair">${rest.map((k) => btn(`Off ${pname(k)}`, "take", k, "wide")).join("")}${btn("None", "done", "", "wide", 'aria-label="Something stopped it, so you lose none"')}</div>`;
}
function settle(lost = "") {
  const v = now(), a = S.a;
  const how = a.mode === "defend" ? (v.ok ? "It didn’t get me" : "It got me") : v.ok ? "It worked" : "It didn’t work";
  const more = lost || (v.steps ? many(v.steps, "step") : v.theirs ? `${many(v.theirs, "step")} for the GM` : "");
  mem.story.unshift({ t: `${whole(a)}${a.why === "aspiration" ? " It’s what I want." : a.why === "vice" ? " I couldn’t leave it alone." : ""}`, side: v.ok ? "mine" : "hold", n: `${how}${more ? `, ${more}` : ""}.` });
  S.view = "home";
  S.msg = R.isOut(z) ? "All three pools are on 0, so you’re out of the scene." : lost ? `${cap(lost)}.` : "That’s written down.";
}

// ------------------------------------------------------------ pressing things

const snap = () => { S.undo = structuredClone({ z, mem }); };
const change = (msg, fn) => { snap(); const m = fn(); S.msg = m ?? msg; };
// Try something on the roll, and put it back if there isn't enough to pay.
function attempt(fn) {
  const was = structuredClone(S.a);
  fn(S.a);
  S.msg = "";
  if (!bill(structuredClone(z), S.a)) {
    S.a = was;
    S.msg = R.canPush(z, was.skill) ? "You haven’t got enough left for that." : "Your Stamina’s on 0, so you can’t push a physical action.";
  }
}
const DO = {
  home() { S.view = "home"; S.msg = ""; },
  body() { S.view = "body"; S.msg = ""; S.ans = {}; },
  drive(k) { S.drive = S.drive === k ? "" : k; S.tie = ""; S.msg = ""; },
  tie(id) { S.tie = S.tie === id ? "" : id; S.drive = ""; S.moved = ""; S.msg = ""; },
  do: () => start(),
  defend: () => start({ mode: "defend" }),
  for(k) { start(k === "aspiration" || k === "vice" ? { why: k } : {}); if (tie(k)) about(k); },
  chase: (k) => change("", () => { const n = follow(k); mem.story.unshift({ t: k === "vice" ? "I gave in." : "I went after what I want.", side: k === "vice" ? "hold" : "mine", n: z[k] }); S.drive = ""; return n ? `${n} Resolve back.${k === "vice" ? " The GM adds a complication." : ""}` : "Your Resolve was already full."; }),
  recover: (k) => change("", () => `${R.recover(z, k)} ${pname(R.RECOVER[k].pool)} back.`),
  bump(v) { const [k, n] = v.split("|"); change("", () => { z.play.pools[k] = R.clamp(z.play.pools[k] + Number(n), 0, R.poolMax(z, k)); return `${pname(k)}’s on ${z.play.pools[k]}.`; }); },
  aura: (v) => change(v === "+" ? "You’ve got an Aura." : `${v}. The Aura’s gone.`, () => { if (v === "+") z.play.aura = 1; else { z.play.aura = 0; mem.story.unshift({ t: `I spent my Aura on ${v}.`, side: "mine", n: "" }); if (v === "Last stand") z.play.fury = R.poolMax(z, "stamina"); if (v === "Rewind") R.rewind(z); } }),
  answer(v) { const [k, i] = v.split("|"); (S.ans ??= {})[k] = S.ans[k] === Number(i) ? undefined : Number(i); },
  rest: () => change("You’ve rested.", () => { R.rest(z, S.ans); S.ans = {}; }),
  scene: () => change("New scene. Your once a scene moves are back.", () => { R.newScene(z); }),
  session: () => change("New session. You’ve got an Aura, and your calls are back.", () => { R.newSession(z); R.newScene(z); }),
  use: (k) => change("", () => { const m = picked().find((x) => x.key === k); const [[p, n]] = Object.entries(m.pay); const ok = p === "either" ? R.spendFury(z, n) || R.pay(z, "stamina", n) : R.pay(z, p, n); if (ok) mem.story.unshift({ t: `I used ${m.name}.`, side: "mine", n: m.cost }); return ok ? `${m.name}, paid for.` : "You haven’t got enough left for that."; }),
  turn(v) { const [id, k, i] = v.split("|"), b = tie(id), to = k === "yours" ? "theirs" : "yours"; change(`That line’s on ${to === "yours" ? "your" : "their"} side now.`, () => { b[to].push(...b[k].splice(i, 1)); S.moved = id; }); },
  gone(v) { const [id, k, i] = v.split("|"), b = tie(id); change(k === "yours" ? `${b.who} does it, and the line’s gone.` : "You’ve redeemed it. Something’s woken in you, so name it.", () => { const [t] = b[k].splice(i, 1); mem.story.unshift({ t: k === "yours" ? `I asked ${b.who} for everything.` : `I made it right with ${b.who}.`, side: "mine", n: t }); if (!R.levelOf(b)) z.bonds = z.bonds.filter((x) => x !== b); }); },
  line(v) { const i = v.indexOf("|"); if (S.view !== "act") start(); Object.assign(S.a, { skill: v.slice(0, i), line: v.slice(i + 1), push: 0, fury: 0, ex: [], from: "" }); top(); },
  unline() { S.a.skill = ""; S.a.line = ""; },
  about(id) { if (S.a.bond === id) Object.assign(S.a, { bond: "", call: false, against: false }); else about(id); },
  why(k) { S.a.why = S.a.why === k ? "" : k; },
  how() { S.a.how = { for: "with", with: "against", against: "for" }[S.a.how]; },
  ch(n) { S.a.ch = Number(n); },
  push: (n) => attempt((a) => { a.push = Math.max(0, a.push + Number(n)); }),
  fury: (n) => attempt((a) => { a.fury = Math.max(0, a.fury + Number(n)); }),
  ex: (k) => attempt((a) => { a.ex = a.ex.includes(k) ? a.ex.filter((x) => x !== k) : [...a.ex, k]; }),
  flag: (k) => attempt((a) => { a[k] = !a[k]; }),
  from: () => { const was = S.a.from || R.poolFor(S.a.skill), i = R.POOL_KEYS.indexOf(was); for (const j of [1, 2]) { attempt((a) => { a.from = R.POOL_KEYS[(i + j) % 3]; }); if (!S.msg) return; } },
  roll(n, el) {
    const go = (d) => { throwIt(d); S.res.fresh = true; paint("act"); S.res.fresh = false; };
    if (n) return go(Number(n));
    const die = 1 + Math.floor(Math.random() * 20);
    if (sums(S.a).sure || matchMedia("(prefers-reduced-motion: reduce)").matches) return go(die);
    let i = 0;
    el.disabled = true;
    const t = setInterval(() => { if (i++ < 8) el.textContent = 1 + ((i * 7 + die) % 20); else { clearInterval(t); if (S.view === "act") go(die); } }, 50);
    return false;
  },
  hook(k) { afterwards().find((h) => h.k === k)?.go(); },
  keep(k) { tie(S.a.bond)[k].push(whole(S.a).replace(/\.$/, "")); S.res.kept = k; S.moved = S.a.bond; },
  take(k) { const v = now(), t = R.hurt(z, k, S.a.mode === "defend" ? R.costOf(v) : v.theirs); settle(`${Object.entries(t).filter(([p, n]) => p !== "out" && n).map(([p, n]) => `${n} off ${pname(p)}`).join(" and ") || "nothing left to lose"}`); },
  done: () => settle(),
  undo() { ({ z, mem } = S.undo); S.undo = null; S.msg = "Put back."; },
};

const VIEWS = { home: [home, homeDock], act: [doing, doDock], result: [result, resultDock], body: [body, () => (S.msg ? status() : "")] };
const top = () => window.scrollTo(0, 0);
function paint(was) {
  const from = document.activeElement?.closest?.("[data-a]"), y = window.scrollY;
  const same = from && `[data-a="${from.dataset.a}"][data-v="${CSS.escape?.(from.dataset.v) ?? from.dataset.v}"]`;
  const open = [...app.querySelectorAll("details[open] > summary")].map((s) => s.textContent);
  const [page, dock] = VIEWS[S.view], foot = dock();
  app.innerHTML = `<div class="page ${S.view}">${page()}</div>${foot ? `<div class="dock">${foot}</div>` : ""}`;
  if (was !== S.view) { top(); app.querySelector("h1")?.focus({ preventScroll: true }); return; }
  for (const d of app.querySelectorAll("details")) if (open.includes(d.querySelector("summary").textContent)) d.open = true;
  if (from) (app.querySelector(same) ?? app.querySelector("h1"))?.focus({ preventScroll: true });
  if (y !== window.scrollY) window.scrollTo(0, y);
}
app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.disabled) return;
  const was = S.view;
  if (DO[el.dataset.a](el.dataset.v, el) !== false && el.dataset.a !== "roll") paint(was);
  S.moved = "";
});
app.addEventListener("input", (e) => {
  if (e.target.dataset.in !== "typed") return;
  S.a.typed = e.target.value.slice(0, 160);
  document.getElementById("lines").innerHTML = lines(S.a);
});
paint();
