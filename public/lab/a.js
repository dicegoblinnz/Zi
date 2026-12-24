// Direction A, the page that reads. The sheet is a page in the character's own
// words. Nearly every line on it starts with "I", so there's one tall I for
// Body, one for Mind and one for Soul, and the lines read off it. That I is
// the pool too: it has a block for each point, so writing a line makes it
// taller and getting hurt wears it down. The lines are the controls.
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const q = new URLSearchParams(location.search);
if (q.get("theme") === "light") document.documentElement.dataset.theme = "light";
const who = CREW.find((c) => c.id === q.get("c")) ?? CREW.find((c) => c.id === "isolde");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let z = who.z();
R.newScene(z);
// open: the one thing opened on the page. r: the roll. log: what's happened.
let S = { open: "", r: null, defend: false, bond: "", log: [], said: "", answered: {} };
let was = null;

const app = document.getElementById("app");
app.innerHTML = '<div id="page"></div><div id="bar"></div><p id="loud" class="sr" role="status"></p>';
const [page, bar, loud] = app.children;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const and = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0] ?? "");
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const poolName = (k) => (k === "fury" ? "Fury" : R.POOLS[k].name);
const btn = (a, v, inner, cls = "", more = "") => `<button type="button" data-a="${a}" data-v="${esc(v)}" class="${cls}" ${more}>${inner}</button>`;
const opener = (key, inner, cls = "") => btn("open", key, inner, cls, `aria-expanded="${S.open === key}"`);
// "I can read a room" hangs off the tall I, so its own I is only for reading aloud.
const hang = (t) => (/^I (?=[a-z])/.test(t) ? `<span class="sr">I </span>${esc(t.slice(2))}` : esc(t));

// The page opens on whichever of Body, Mind and Soul they've written most about.
const groups = R.GROUPS.map((g) => ({ ...g, n: R.permsIn(z, g.key) })).sort((a, b) => b.n - a.n);

// ------------------------------------------------------------ the roll's sums

const newRoll = (key, skill, t) => ({ key, skill, t, defend: S.defend, bond: S.bond, ch: 0, push: 0, add: {}, from: "", friend: false, more: 0, own: false, res: null });
function sums(ch = S.r.ch) {
  const r = S.r;
  const pool = R.poolFor(r.skill);
  const base = r.push + Object.values(r.add).filter((w) => w === "pool").length;
  const off = Object.values(r.add).filter((w) => w === "off").length;
  const ways = R.waysToPay(z, pool, base);
  const from = ways.includes(r.from) ? r.from : ways[0] ?? pool;
  const more = r.more + (r.friend ? 1 : 0) + (r.bond ? 1 : 0);
  return { ...R.rollOf(z, { skill: r.skill, ch: ch || 1, push: r.push, off, more, defend: r.defend }), pool, base, ways, from, cost: from === pool ? base : base * 2, short: !ways.length };
}
const landed = (extra = 0, summons = 0) => {
  const x = S.r.res;
  return R.resultOf({ die: x.die == null ? null : Math.min(20, x.die + x.summons + summons), bonus: x.bonus + (x.after + extra) * R.STEP, target: x.target });
};
const verdict = (v) => (v.ok ? (v.steps ? `It works, with ${plural(v.steps, "step")}` : "It works") : v.theirs ? `It doesn’t work, and the GM gets ${plural(v.theirs, "step")}` : "It just doesn’t work");
const took = (t) => and(["fury", ...R.POOL_KEYS].filter((k) => t[k]).map((k) => `${t[k]} ${poolName(k)}`));

// ------------------------------------------------------------ the powers
// All a power needs to be on this page: what it can do once the die's landed,
// and its own tracker. Everything else is drawn from powers.js.
const POWER = {
  oracle: {
    after: (x) => [
      !x.seen && { k: "foresight", name: "Foresight", price: "1 Focus", steps: 2, can: R.canPay(z, "focus", 1), go: () => { R.pay(z, "focus", 1); x.after += 2; x.seen = 1; } },
      x.seen === 1 && R.hasPick(z, "oracle", "deeper-sight") && { k: "deeper", name: "Deeper sight", price: "1 more Focus", steps: 1, can: R.canPay(z, "focus", 1), go: () => { R.pay(z, "focus", 1); x.after += 1; x.seen = 2; } },
    ],
    track: () => "",
  },
  berserker: {
    after: (x) => (R.poolFor(S.r.skill) !== "stamina" ? [] : [
      { k: "fury", name: "Fury", price: `1 of your ${z.play.fury} Fury`, steps: R.furyStep(z), can: z.play.fury > 0, go: () => { x.after += R.furyStep(z); R.spendFury(z, 1); } },
      { k: "stam", name: "Push", price: "1 Stamina, and it’s 1 Fury back", steps: 1, can: R.canPush(z, S.r.skill) && R.canPay(z, "stamina", 1), go: () => { R.pay(z, "stamina", 1); x.after += 1; } },
    ]),
    track: () => blocks(z.play.fury, R.poolMax(z, "stamina"), "Fury", z.play.rage ? "You’re in a Rage. You can’t retreat or hold back." : ""),
  },
  summoner: {
    after: (x) => { const n = Math.min(z.play.summons, R.summonRoom(x.die + x.summons), landed().over < 0 ? -landed().over : 3); return [n > 0 && { k: "host", name: "Summons", price: `${n} of your ${z.play.summons}`, die: n, can: true, go: () => { z.play.summons -= n; x.summons += n; } }]; },
    track: () => `<p class="track"><b>${z.play.summons}</b> summons</p>`,
  },
};
const blocks = (n, max, name, say) => `<div class="track"><p><b>${n}</b> of ${max} ${name}</p><span class="row">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>${say ? `<p>${say}</p>` : ""}</div>`;
const afters = () => (S.r.res.die == null || S.r.res.taken ? [] : z.powers.flatMap((p) => POWER[p.key]?.after(S.r.res) ?? []).filter(Boolean));

// ------------------------------------------------------------ the page

function draw() {
  const out = R.isOut(z);
  page.className = S.r ? "acting" : S.defend || S.bond ? "asking" : "";
  page.innerHTML = `
    <header>
      <p class="name"><b>${esc(who.name)}</b> <span>Power ${z.power}</span></p>
      <h1${z.concept.length > 36 ? ' class="long"' : ""}>${esc(z.concept)}</h1>
      <p class="about">${esc(z.about)}</p>
      ${out ? '<p class="warn">All three pools are on 0, so you’re out of the scene.</p>' : ""}
      ${drive("aspiration", "Aspiration", z.aspiration, "Go after it by taking the bigger risk", "I took the bigger risk")}
      ${drive("vice", "Vice", z.vice, "Give in to it, and the GM adds a complication", "I gave in to it")}
      ${aura()}
    </header>
    ${groups.map(group).join("")}
    ${z.powers.map(power).join("")}
    <section><h2>People</h2>${z.bonds.map(person).join("")}</section>
    <section><h2>This session</h2>${S.log.length ? `<ol class="log">${S.log.map((l) => `<li><p>${esc(l.say || l.t)}</p><small>${esc(`${l.say && l.t !== l.say ? `${l.t}. ` : ""}${l.n}`)}</small></li>`).join("")}</ol>` : '<p class="quiet">Nothing yet. What you do gets written here.</p>'}</section>
    <section><h2>Between scenes</h2>${opener("rest", "Rest", "word")}${btn("scene", "", "Start a new scene", "word")}${btn("session", "", "Start a new session", "word")}${S.open === "rest" ? rest() : ""}</section>`;
  drawBar();
}

function drive(key, label, t, ask, did) {
  if (!t) return "";
  const n = Math.min(R.half(R.poolMax(z, "resolve")), R.poolMax(z, "resolve") - z.play.pools.resolve);
  const done = z.play.once.chase;
  return `<div class="drive">${opener(key, `<small>${label}${done ? ", done this scene" : ""}</small><span>${esc(t)}</span>`)}
    ${S.open !== key ? "" : `<div class="under">${done ? "<p>You’ve chased what drives you this scene. It’s back next scene.</p>" : `<p>${ask}. You get back ${n ? `${n} Resolve` : "half your Resolve, but it’s full"}. It’s once a scene, for this or your ${key === "vice" ? "aspiration" : "vice"}.</p>${btn("chase", key, did, "do")}`}</div>`}</div>`;
}

function aura() {
  const have = z.play.aura;
  const own = z.powers.flatMap((p) => R.powerOf(p.key).aura);
  return `<div class="aura${have ? " has" : ""}">${opener("aura", have ? "You’re holding an Aura" : "No Aura right now", "word")}${S.open !== "aura" ? "" : `<div class="under">${have
    ? `${[...R.AURA_USES, ...own].map((u) => btn("aura", u.name, `<b>${esc(u.name)}</b> ${esc(u.text)}`, "choice", u.key === "limit" && !z.powers.length ? "disabled" : "")).join("")}${btn("aura", "Give it away", "<b>Give it away</b> It’s free, and your friend holds it now.", "choice")}`
    : `<p>You get one at the start of a session, on a natural 20, or when the GM gives you one.</p>${btn("gain", "", "The GM gave me one", "do")}`}</div>`}</div>`;
}

function group(g) {
  const have = z.play.pools[g.pool];
  const max = R.poolMax(z, g.pool);
  const c = S.r && !S.r.res ? sums() : null;
  const due = c && c.from === g.pool ? c.cost : 0;
  const bare = g.skills.filter((s) => !z.perms[s].length);
  const key = `pool:${g.pool}`;
  const label = (s) => `<small>${R.SKILLS[s].name} ${sign(R.bonusOf(z, s))}</small>`;
  return `<section class="group g-${g.key}">
    ${opener(key, `<h2>${g.name}</h2><span>${R.POOLS[g.pool].name} <b>${have}</b> of ${max}</span>`, "head")}
    ${have ? "" : `<p class="warn">${R.POOLS[g.pool].zero}</p>`}
    ${S.open === key ? poolPanel(g, have, max) : ""}
    <div class="hung"><span class="i" aria-hidden="true" data-a="open" data-v="${key}">${Array.from({ length: max }, (_, i) => max - i).map((n) => `<i class="${n > have ? "" : n > have - due ? "due" : "on"}"></i>`).join("")}</span>
      <div class="lines">${g.skills.flatMap((s) => z.perms[s].map((t, i) => { const k = `line:${s}:${i}`; return `<div class="line${S.r?.key === k ? " is-open" : ""}">${btn("line", k, S.r?.key === k ? `<span>${esc(t)}</span>` : `<span>${hang(t)}</span> ${label(s)}`, "say", `aria-expanded="${S.r?.key === k}"`)}${S.r?.key === k ? roll() : ""}</div>`; })).join("")}
      ${bare.length ? `<div class="bare"><p>${g.n ? "No permission for it?" : "Nothing written here yet."}</p>${bare.map((s) => btn("line", `skill:${s}`, label(s), "", `aria-expanded="${S.r?.key === `skill:${s}`}"`)).join("")}</div>` : ""}
      ${bare.filter((s) => S.r?.key === `skill:${s}`).map((s) => `<div class="line is-open">${btn("line", `skill:${s}`, `<span>${R.SKILLS[s].name}</span>`, "say", 'aria-expanded="true"')}<p class="quiet">${R.SKILLS[s].for}</p>${roll()}</div>`).join("")}</div></div></section>`;
}

const sizeOf = (k) => R.poolParts(z, k).map(([a, n], i) => (i ? `${n} for ${a[0].toLowerCase()}${a.slice(1)}` : `${a} ${n}`)).join(", and ") + ".";
function poolPanel(g, have, max) {
  const rec = { stamina: "breath", focus: "stock" }[g.pool];
  return `<div class="under"><p>You lose it to ${R.POOLS[g.pool].hits}. ${sizeOf(g.pool)}</p>
    <p class="nudge">${btn("nudge", `${g.pool}:-1`, "Lose 1", "do", have ? "" : "disabled")}${btn("nudge", `${g.pool}:1`, "Get 1 back", "do", have < max ? "" : "disabled")}</p>
    ${rec ? `<p>${R.RECOVER[rec].text} It takes your action, once a scene.</p>${btn("recover", rec, R.RECOVER[rec].name, "do", z.play.once[rec] ? "disabled" : "")}` : "<p>To get half back in a scene, tap your aspiration or your vice at the top.</p>"}</div>`;
}

function power(p) {
  const rule = R.powerOf(p.key);
  const item = (k, name, cost, text, use = "") => `<div class="abil">${opener(`abil:${k}`, `<span>${esc(name)}</span> <small>${esc(cost)}</small>`, "say")}${S.open === `abil:${k}` ? `<div class="under"><p>${esc(text)}</p>${use}</div>` : ""}</div>`;
  const pays = (a) => Object.entries(a.pay ?? {}).flatMap(([k, n]) => (k === "either" ? ["stamina", "fury"] : [k]).map((w) => btn("use", `${a.key}:${w}:${n}`, `Use it, ${n} ${poolName(w)}`, "do", (w === "fury" ? z.play.fury : z.play.pools[w]) >= n ? "" : "disabled"))).join("");
  return `<section class="power g-${R.GROUPS.find((g) => g.pool === rule.pool)?.key ?? "body"}"><h2>${rule.name}</h2>${POWER[p.key]?.track() ?? ""}
    ${R.unlocksIn(z, p.key).map((u) => item(`at${u.at}`, u.name, "", u.text)).join("")}
    ${rule.menu.filter((a) => p.picks.includes(a.key)).map((a) => item(a.key, z.names[a.key] || a.name, a.cost, a.text, pays(a))).join("")}</section>`;
}

function person(b) {
  const left = R.callsLeft(b);
  const key = `bond:${b.id}`;
  return `<div class="person">${opener(key, `<b>${esc(b.who)}</b>${b.yours.map((t) => `<span>${esc(t)}</span>`).join("")}${b.theirs.map((t) => `<span class="theirs">${esc(t)} <small>Theirs</small></span>`).join("")}`)}
    ${S.open === key ? `<div class="under"><p>Call on it when what you’re doing touches ${esc(b.who)}, for them, with them or against them, and you get +1 step. ${left ? `You’ve got ${plural(left, "call")} left this session.` : "You’ve used it up this session."}${b.theirs.length ? " The GM can use a line in Theirs against you." : ""}</p>${btn("call", b.id, `Call on ${esc(b.who)}`, "do", left ? "" : "disabled")}</div>` : ""}</div>`;
}

const rest = () => `<div class="under"><p>You get half of every pool back. Answer one of a pool’s questions out loud, in character, and you get all of it. Tap the ones you answered.</p>${R.POOL_KEYS.map((k) => `<div class="g-${R.POOLS[k].group}"><h3>${R.POOLS[k].name}</h3>${R.QUESTIONS[k].map((t, i) => btn("answer", `${k}:${i}`, esc(t), "choice", `aria-pressed="${S.answered[k] === i}" ${z.play.asked[k] === i ? "disabled" : ""}`)).join("")}</div>`).join("")}${btn("rest", "", "Rest now", "do")}</div>`;

// ------------------------------------------------------------ the roll, opened out of its line

function roll() {
  const r = S.r;
  if (r.res) return result();
  const c = sums();
  const parts = c.parts.map(([a, n], i) => (i === 1 ? `${R.ratingOf(z, r.skill) === 1 ? "1 permission" : `${R.ratingOf(z, r.skill) || "no"} permissions`} under it ${sign(n)}` : `${a} ${sign(n)}`)).join(", ");
  const ladder = Array.from({ length: R.MAX_CHALLENGE }, (_, i) => i + 1).map((n) => { const s = sums(n); return btn("ch", n, `<b>${n}</b><small>${s.sure ? "no roll" : `${s.need}+`}</small>`, s.need > 20 ? "far" : "", `aria-pressed="${r.ch === n}" aria-label="Challenge ${n}, ${s.sure ? "no roll" : `needs ${s.need} or more`}"`); }).join("");
  const can = R.canPush(z, r.skill);
  const word = (a, v, t, on, more = "") => btn(a, v, t, "word", `aria-pressed="${Boolean(on)}" ${more}`);
  const calls = z.bonds.filter((b) => R.callsLeft(b));
  const bond = z.bonds.find((b) => b.id === r.bond);
  const pool = R.POOLS[c.pool].name;
  const adds = !r.ch ? "" : `<div class="adds"><p class="ask">Add to it</p>
      <p class="words">${can ? word("push", "on", "Push", r.push) + R.UNIVERSAL.map((u) => word("add", u.key, u.name, r.add[u.key])).join("") : ""}${calls.map((b) => word("bond", b.id, `Call on ${esc(b.who)}`, r.bond === b.id)).join("")}${word("friend", "", "A friend opened them up", r.friend)}${word("more", "on", "Other help", r.more)}</p>
      ${can ? "" : "<p>Your Stamina’s on 0, so you can’t push this.</p>"}
      <ul>${r.push ? `<li><b>Push, +${r.push * 3}.</b> It costs ${r.push} ${pool}. <span>${btn("push", 1, "1 more")}${btn("push", -1, "1 less")}</span></li>` : ""}
      ${R.UNIVERSAL.filter((u) => r.add[u.key]).map((u) => `<li><b>${u.name}.</b> ${u.text} <span>${btn("way", `${u.key}:pool`, `1 ${pool}`, "", `aria-pressed="${r.add[u.key] === "pool"}"`)}${btn("way", `${u.key}:off`, "or −3 on the roll", "", `aria-pressed="${r.add[u.key] === "off"}"`)}</span></li>`).join("")}
      ${bond ? `<li><b>${esc(bond.who)}, +3.</b> ${esc([...bond.yours, ...bond.theirs][0])}.</li>` : ""}
      ${r.friend ? "<li><b>They’re wide open, +3.</b></li>" : ""}
      ${r.more ? `<li><b>Other help, ${sign(r.more * 3)}.</b> <span>${btn("more", 1, "1 step more")}${btn("more", -1, "1 step less")}</span></li>` : ""}
      ${c.base && !c.short && c.ways.length > 1 ? `<li>Pay with <span>${c.ways.map((k) => btn("from", k, `${k === c.pool ? c.base : c.base * 2} ${R.POOLS[k].name}`, "", `aria-pressed="${c.from === k}"`)).join("")}</span></li>` : ""}</ul></div>`;
  return `<div class="roll"><p class="words mode">${word("mode", "act", "Doing it", !r.defend)}${word("mode", "defend", "Stopping something", r.defend)}</p>
    <p class="sum"><b>${R.SKILLS[r.skill].name} ${sign(c.bonus)}</b> ${esc(parts)}</p>
    <p class="ask">What challenge did the GM say?</p><div class="ladder">${ladder}</div>${adds}
    ${r.ch && !c.sure && !c.short ? (r.own ? `<p class="ask">What did you roll?</p><div class="ladder dice">${Array.from({ length: 20 }, (_, i) => btn("own", i + 1, i + 1)).join("")}</div>` : btn("owndie", "", "I’m rolling my own d20", "word")) : ""}</div>`;
}

function result() {
  const r = S.r;
  const x = r.res;
  const v = landed();
  const ok = v.ok;
  const opts = afters().map((o) => { const to = landed(o.steps ?? 0, o.die ?? 0); return btn("after", o.k, `<b>${o.name}</b> ${o.price}<span>Makes it ${to.total}. ${verdict(to)}.</span>`, "choice", o.can ? "" : "disabled"); }).join("");
  const paid = R.UNIVERSAL.filter((u) => r.add[u.key]).map((u) => `<p><b>${u.name}.</b> ${ok ? u.text : "Paid for and gone."}</p>`).join("");
  const n = r.defend ? R.costOf(v) : v.theirs;
  const hit = !n || x.taken ? "" : `<p class="ask">${r.defend ? `${n} comes off you. What got you?` : `If the GM’s ${plural(n, "step")} hurt${n === 1 ? "s" : ""} you, what got you?`}</p>${R.POOL_KEYS.map((k) => btn("hit", `${k}:${n}`, `<b>${cap(R.POOLS[k].hits)}</b><span>${took(R.hurt(structuredClone(z), k, n)) || "Nothing left to lose"}</span>`, `choice g-${R.POOLS[k].group}`)).join("")}`;
  const spends = !ok ? "" : z.powers.flatMap((p) => R.powerOf(p.key).menu.filter((a) => a.steps && p.picks.includes(a.key))).map((a) => btn("spend", `${a.key}:${a.steps}`, `<b>${esc(z.names[a.key] || a.name)}</b> ${plural(a.steps, "step")}<span>${esc(a.text)}</span>`, "choice", v.steps - x.spent < a.steps ? "disabled" : "")).join("");
  const left = v.steps - x.spent;
  const means = ok ? (r.defend ? `<p>Nothing gets through.${left ? ` You’ve got ${plural(left, "step")} to spend on them.` : ""}</p>` : `<p>In a fight it’s <b>${R.damageOf(v, r.add.harder ? 1 : 0) - x.spent} damage</b>. Out of one, you get what you were after${left ? `, and ${plural(left, "step")} to make more of it` : ""}.</p>`) : x.taken ? `<p>You lost <b>${esc(x.taken)}</b>.</p>` : "";
  const got = !x.aura ? "" : `<p class="warn">${x.aura === "20" ? "A natural 20" : "That’s your number"}. ${x.held ? "You’re already holding an Aura, so use it now or give it away." : "You’ve got an Aura."}</p>`;
  const h = `<div class="roll done${x.fresh ? " is-new" : ""}${ok ? "" : " bad"}"><div class="land">${x.die == null ? "" : `<span class="die" data-die="${x.die + x.summons}">${x.die + x.summons}</span>`}<div><p class="verdict">${verdict(v)}</p>
    <p class="sum">${x.die == null ? `${R.SKILLS[r.skill].name} ${sign(x.bonus)} already gets to ${x.target}, so you don’t roll.` : `${x.die + x.summons} and ${sign(x.bonus + x.after * 3)} is ${v.total}. You needed ${x.target}.`}</p></div></div>
    <div class="then">${got}${means}${paid}${opts ? `<p class="ask">Before it’s settled</p>${opts}` : ""}${hit}${spends ? `<p class="ask">Spend your steps</p>${spends}` : ""}
    <label class="note">What happened? It’s kept on your page<input id="note" type="text" maxlength="200" autocomplete="off" value="${esc(x.entry.say)}"></label></div></div>`;
  x.fresh = false;
  return h;
}

// The bar's always the next thing to do.
function drawBar() {
  const r = S.r;
  const said = S.said ? `<p class="said"><span>${esc(S.said)}</span>${was ? btn("undo", "", "Undo") : ""}</p>` : "";
  let h;
  if (r?.res) h = `<div><b>${verdict(landed())}</b></div>${btn("done", "", "Done", "go")}`;
  else if (r) {
    const c = sums();
    const cost = c.base ? `${c.cost} ${R.POOLS[c.from].name}, hit or miss` : `${R.SKILLS[r.skill].name} ${sign(c.bonus)} against ${c.target}`;
    h = !r.ch ? `<div><b>What’s the challenge?</b></div>${btn("line", r.key, "Cancel", "soft")}`
      : c.short ? `<div><b>You can’t pay for that</b><small>Take something off it</small></div>${btn("line", r.key, "Cancel", "soft")}`
      : c.sure ? `<div><b>No roll needed</b><small>${cost}</small></div>${btn("go", "", "Do it", "go")}`
      : `<div><b class="need">${c.need > 20 ? "Past a 20" : c.need === 20 ? "A 20" : `${Math.max(c.need, 1)} or more`}</b><small>${cost}</small></div>${btn("go", "", "Roll", "go")}`;
  } else if (S.defend || S.bond) h = `<div><b>${S.defend ? "What do you stop it with?" : `Calling on ${esc(z.bonds.find((b) => b.id === S.bond).who)}`}</b><small>${S.defend ? "It doesn’t use your action. Tap a line" : "Tap the line for what you’re doing"}</small></div>${btn("cancel", "", "Cancel", "soft")}`;
  else h = `<div class="pools">${R.POOL_KEYS.map((k) => btn("peek", `pool:${k}`, `<b>${z.play.pools[k]}</b><small>${R.POOLS[k].name}</small>`, `g-${R.POOLS[k].group}`)).join("")}</div>${btn("defend", "", "Defend", "go")}`;
  bar.innerHTML = `${said}<div class="next">${h}</div>`;
}

// ------------------------------------------------------------ doing things

const keep = () => { was = structuredClone({ z, S: { ...S, said: "" } }); };
const tell = (t) => { S.said = t; };
const write = (t, n) => { const e = { t, n, say: "" }; S.log.push(e); return e; };
function record() {
  const { res: x, bond, ch, defend } = S.r;
  const v = landed();
  const b = z.bonds.find((o) => o.id === bond);
  x.entry.n = `${defend ? "Stopping a" : "Against a"} ${ch}. ${verdict(v)}.${b ? ` Called on ${b.who}.` : ""}${x.taken ? ` Lost ${x.taken}.` : ""}`;
}
function throwIt(die) {
  const r = S.r;
  const c = sums();
  if (!r.ch || c.short) return;
  keep();
  if (!r.defend) z.play.after = "";
  if (c.base) R.pay(z, c.pool, c.base, c.from);
  const b = z.bonds.find((o) => o.id === r.bond);
  if (b) b.used += 1;
  const aura = die == null ? "" : R.auraDie(z, die);
  r.res = { die, summons: 0, after: 0, seen: 0, spent: 0, bonus: c.bonus, target: c.target, aura, held: Boolean(z.play.aura), taken: "", fresh: true, entry: write(r.t, "") };
  if (aura) z.play.aura = 1;
  record();
  tell(c.base ? `${c.cost} ${R.POOLS[c.from].name} spent.` : "");
  loud.textContent = `${die ?? ""} ${verdict(landed())}`;
}
function spin() {
  const el = page.querySelector(".is-new .die");
  if (!el || calm()) return;
  let n = 0;
  const t = setInterval(() => { n += 1; el.textContent = n < 9 ? 1 + Math.floor(Math.random() * 20) : el.dataset.die; if (n >= 9) clearInterval(t); }, 45);
}
const close = () => { S.r = null; S.defend = false; S.bond = ""; };

const DO = {
  open(k) { S.open = S.open === k ? "" : k; },
  peek(k) { S.open = k; return `[data-v="${k}"]`; },
  line(k) {
    if (S.r?.key === k) return close();
    const [kind, s, i] = k.split(":");
    S.r = newRoll(k, s, kind === "line" ? z.perms[s][i] : R.SKILLS[s].name);
    S.open = "";
    return `.is-open`;
  },
  defend() { S.defend = true; S.open = ""; return ".group"; },
  call(id) { S.bond = id; S.open = ""; return ".group"; },
  cancel: close,
  mode(m) { S.r.defend = m === "defend"; },
  ch(n) { S.r.ch = Number(n); },
  push(n) { S.r.push = n === "on" ? Number(!S.r.push) : Math.max(0, S.r.push + Number(n)); },
  add(k) { if (S.r.add[k]) delete S.r.add[k]; else S.r.add[k] = "pool"; },
  way(v) { const [k, w] = v.split(":"); S.r.add[k] = w; },
  from(k) { S.r.from = k; },
  bond(id) { S.r.bond = S.r.bond === id ? "" : id; },
  friend() { S.r.friend = !S.r.friend; },
  more(n) { S.r.more = n === "on" ? Number(!S.r.more) : R.clamp(S.r.more + Number(n), -9, 20); },
  owndie() { S.r.own = true; },
  own(n) { throwIt(Number(n)); return ".is-open"; },
  go() { throwIt(sums().sure ? null : 1 + Math.floor(Math.random() * 20)); return ".is-open"; },
  after(k) { const o = afters().find((a) => a.k === k); if (!o?.can) return; keep(); o.go(); record(); tell(`${o.name} used.`); loud.textContent = verdict(landed()); },
  spend(v) { const [k, n] = v.split(":"); keep(); S.r.res.spent += Number(n); tell(`${R.POWERS.flatMap((p) => p.menu).find((a) => a.key === k).name} used.`); },
  hit(v) { const [k, n] = v.split(":"); keep(); S.r.res.taken = took(R.hurt(z, k, Number(n))) || "nothing"; record(); tell(`${S.r.res.taken} lost.`); },
  done() { close(); tell(""); },
  chase(key) { keep(); const n = R.recover(z, "chase"); write(z[key], `${key === "vice" ? "Gave in to it" : "Chased it"}, and got ${n} Resolve back.`); S.open = ""; tell(`${n} Resolve back.${key === "vice" ? " The GM adds a complication." : ""}`); },
  recover(key) { keep(); const n = R.recover(z, key); const { name, pool } = R.RECOVER[key]; write(name, `Got ${n} ${R.POOLS[pool].name} back.`); tell(`${n} ${R.POOLS[pool].name} back.${key === "stock" ? " Ask the GM your question. You act last next round." : ""}`); S.open = ""; },
  nudge(v) { const [k, n] = v.split(":"); keep(); if (n > 0) R.heal(z, k, 1); else R.hurt(z, k, 1); tell(`${R.POOLS[k].name} ${z.play.pools[k]}.`); },
  aura(name) { keep(); z.play.aura = 0; S.open = ""; write(name, "Spent an Aura."); if (name === "Rewind") R.rewind(z); tell(`${name}. Your Aura’s gone.`); },
  gain() { keep(); z.play.aura = 1; S.open = ""; tell("You’re holding an Aura."); },
  use(v) { const [k, w, n] = v.split(":"); keep(); if (w === "fury") R.spendFury(z, Number(n)); else R.pay(z, w, Number(n)); const a = R.POWERS.flatMap((p) => p.menu).find((m) => m.key === k); write(a.name, `Cost ${n} ${poolName(w)}.`); tell(`${n} ${poolName(w)} spent on ${a.name}.`); },
  answer(v) { const [k, i] = v.split(":"); if (S.answered[k] === Number(i)) delete S.answered[k]; else S.answered[k] = Number(i); },
  rest() { keep(); const got = R.rest(z, S.answered); write("Rested", `${took(got) || "Nothing"} back.`); S.answered = {}; S.open = ""; tell(`${took(got) || "Nothing"} back.`); },
  scene() { keep(); R.newScene(z); tell("New scene. Your once a scene moves are back."); },
  session() { keep(); R.newSession(z); R.newScene(z); S.log = []; tell("New session. You’ve got an Aura, and your bonds are ready to call on."); },
  undo() { if (was) { ({ z, S } = was); was = null; tell("Undone."); } },
};

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.disabled) return;
  const { a, v } = el.dataset;
  const same = `[data-a="${a}"][data-v="${v}"]`;
  const top = el.getBoundingClientRect().top;
  if (!["undo", "go", "own"].includes(a)) S.said = "";
  const to = DO[a](v);
  draw();
  spin();
  // Keep what they tapped under their thumb, then bring up what opened.
  const now = app.querySelector(same);
  if (!now) (page.querySelector(".is-open .say") ?? bar.querySelector(".next button")).focus({ preventScroll: true });
  if (now) { now.focus({ preventScroll: true }); if (page.contains(now)) move(now.getBoundingClientRect().top - top); }
  const goal = to && page.querySelector(to);
  if (goal) move(goal.getBoundingClientRect().top - 12, true);
});
const move = (by, slow) => { if (Math.abs(by) > 1) window.scrollTo({ top: window.scrollY + by, behavior: slow && !calm() ? "smooth" : "instant" }); };
app.addEventListener("input", (e) => { if (e.target.id === "note" && S.r?.res) S.r.res.entry.say = e.target.value.trim(); });
app.addEventListener("keydown", (e) => { if (e.target.id === "note" && e.key === "Enter") { DO.done(); draw(); } });

draw();
