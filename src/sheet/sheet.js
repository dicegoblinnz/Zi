// The character's sheet, a tab for each thing you'd go looking for: Play (what
// drives them, once a scene, and what's just happened), Skills, Powers, People,
// Gear and Story, and You, which their picture opens. A phone shows one at a
// time. A computer has them all on the screen, as panels (panels.js). Doing
// something's roll.js, a line in the story's words.js, what a step buys is
// weapons.js, pictures are pics.js and where a power plugs in is plugs.js.
// Everything it knows about the rules is in rules.js, and every change goes
// through d.change(), which saves it and gives it an Undo.
import * as R from "./rules.js";
import { TIPS } from "./tips.js";
import { tip } from "../companion/tip.js";
import { burnFrom, burns, hurtMore, knocked, nums, takeOwn, holding, PLACES } from "./own.js";
import { inline } from "./md.js";
import { plugOf, plugsIn } from "./plugs.js";
import { makeTracks } from "./tracks.js";
import { D20, makeRoll } from "./roll.js";
import { makePic, openPic, picOf, spareOf, startAt } from "./pics.js";
import { BLANKS, GEAR_GROUPS, TAKEABLE, armourOn, armoursOn, blankItem, canCarry, carried, fillsBlank, gearNamed, gearOf, goneFor, isBlank, shieldAt } from "./gear.js";
import { WEAPONS, kindOf as weaponKind, weaponOf } from "./weapons.js";
import { asPerm, bare, end, said } from "./words.js";

export const TABS = [["sheet", "Play"], ["can", "Skills"], ["power", "Powers"], ["people", "People"], ["gear", "Gear"], ["story", "Story"], ["me", "You"], ["roll", ""]];
// What they were called in links from before.
export const WAS = { bonds: "people", build: "me", "so-far": "story" };
// The panels a computer shows beside Play, in the order they start in.
export const PANELS = ["can", "power", "story", "people", "gear", "me"];
const KIND = { body: ["Body", "Stamina"], mind: ["Mind", "Focus"], soul: ["Elemental", "Resolve"] };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function makeSheet(d) {
  const { esc, links, icon } = d;
  const ui = { sure: "", step: 0, did: null, skill: "", power: "", book: "", look: "" };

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
  const tracks = makeTracks(X);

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
  const kindOf = (z) => z.powers.map((p) => R.powerOf(p.key).name).join(" and ");
  // A picture, or the first letter of their name till there's one.
  const face = (ch, key, name) => { const pic = picOf(ch, key); return pic ? `<img src="${pic}" alt="">` : `<span class="sh-letter" aria-hidden="true">${esc(Array.from(String(name || "?").trim())[0]?.toUpperCase() ?? "?")}</span>`; };
  // The band at the top. small's the one while they're doing something.
  function top(ch, z, { tools = "", back = { href: "/characters/", label: "Characters", act: "nav" }, small = false, brief = false, look = false } = {}) {
    const bar = `<div class="sh-bar"><a class="cc-back" href="${esc(back.href)}" data-act="${back.act}"${back.do ? ` data-do="${back.do}"` : ""}${back.t ? ` data-t="${back.t}"` : ""}>${icon.back}${esc(back.label)}</a><div class="cc-tools">${tools}</div></div>`;
    if (small) return `<header class="sh-band is-small">${bar}<h1 class="sr-only">${esc(ch.name || "Your character")}</h1></header>`;
    const me = look ? (picOf(ch) ? `<div class="sh-face">${face(ch, "me", ch.name)}</div>` : "")
      : `<a class="sh-face" href="/characters/?c=${encodeURIComponent(ch.id)}&amp;t=me" ${act("tab", { t: "me" })} aria-label="Change who they are">${face(ch, "me", ch.name)}<small aria-hidden="true">Edit</small></a>`;
    return `<header class="sh-band${brief ? " is-brief" : ""}">${bar}<div class="sh-id"><div class="sh-who">${nameArt(ch, z)}${brief ? "" : `${z.concept ? `<p class="sh-concept${z.concept.length > 48 ? " is-long" : ""}">${esc(z.concept)}</p>` : ""}${look && z.about ? `<p class="sh-about">${esc(z.about)}</p>` : ""}${look && kindOf(z) ? `<p class="sh-kind">${esc(kindOf(z))}</p>` : ""}`}</div>${me}</div></header>`;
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
  const TAB_ICON = {
    sheet: '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 7.4 16.6 15H7.4z"/>',
    can: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    power: '<path d="M13 2.8 5.5 13.4H12l-1 7.8L18.5 10.6H12z"/>',
    people: '<circle cx="9" cy="8.4" r="3.3"/><path d="M3 19.6c.6-3.4 3-5.4 6-5.4s5.400 2 6 5.400"/><path d="M15.4 5.600a3 3 0 0 1 0 5.800M17.400 14.800c1.900.7 3.200 2.300 3.600 4.800"/>',
    gear: '<path d="M6 9.500a6 6 0 0 1 12 0V19a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 19z"/><path d="M9.500 4V2.800h5V4M9 13.500h6V17H9z"/>',
    story: '<path d="M12 6.200C10 4.600 7.200 4 3.500 4v14.500c3.700 0 6.500.6 8.500 2.200 2-1.600 4.800-2.200 8.500-2.200V4C16.800 4 14 4.600 12 6.200zM12 6.200v14.500"/>',
  };
  const BAR = TABS.filter(([k]) => TAB_ICON[k]);
  // --at is which one the line's under, and a swipe slides it along.
  const nav = (ch, tab) => `<nav class="sh-tabs" aria-label="${esc(ch.name || "Your character")}"${TAB_ICON[tab] ? ` style="--at:${BAR.findIndex(([k]) => k === tab)}"` : ""}>${BAR.map(([k, name]) => `<a href="/characters/?c=${encodeURIComponent(ch.id)}${k === "sheet" ? "" : `&amp;t=${k}`}" ${act("tab", { t: k })}${k === tab ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICON[k]}</svg><span>${name}</span></a>`).join("")}</nav>`;

  const BODY = { sheet: (ch, z) => page(ch, z), can: (ch, z) => skillsTab(ch, z), power: (ch, z) => powerPart(z), people: (ch, z) => peopleTab(ch, z), gear: (ch, z) => gearTab(z), story: (ch, z) => storyTab(ch, z), me: (ch, z) => meTab(ch, z), roll: (ch, z) => roll.view(ch, z) };
  const goBar = (z) => `<div class="sh-go"><div class="sh-both">${roll.going(z) ? btn("Back to that roll", "r-back", {}, "primary") : btn("I do something", "do-it", {}, "primary")}${btn("Something’s coming at me", "defend", {}, "is-coming")}${plainDie()}</div></div>`;
  // A d20 and nothing else, on every screen: in the bar at the bottom, and up
  // the top while they're in the middle of a roll.
  const plainDie = (cls = "button is-coming sh-plain") => `<button type="button" class="${cls}" ${act("d20")} aria-label="Just roll a d20">${D20}</button>`;

  // What's on one tab, without the bars around it.
  const body = (ch, z, tab) => `${d.live.pointer(ch, z)}${BODY[tab](ch, z)}`;
  function view(ch, z, tab) {
    if (d.wide()) return desk(ch, z, tab);
    const doing = tab === "roll";
    const b = doing ? { href: `/characters/?c=${encodeURIComponent(ch.id)}`, label: ch.name || "Back", act: "tab", t: "sheet" } : undefined;
    return `${top(ch, z, { tools: `${doing ? plainDie("cc-theme sh-plain") : ""}${d.tools(ch)}`, small: doing, brief: tab !== "sheet", ...(b ? { back: b } : {}) })}${doing ? "" : nav(ch, tab)}<div class="sh-view is-${tab}">${doing ? BODY.roll(ch, z) : body(ch, z, tab)}</div><div class="sh-dock">${tab === "me" ? "" : pools(z)}${doing ? roll.dock(z) : goBar(z)}</div>`;
  }
  // A computer: what they're doing on the left, and everything else beside it
  // in panels you can move about or switch off.
  function desk(ch, z, tab) {
    const doing = tab === "roll";
    const name = Object.fromEntries(TABS);
    const on = d.panels.order().filter(d.panels.isOn);
    return `${top(ch, z, { tools: `${doing ? plainDie("cc-theme sh-plain") : ""}${d.tools(ch)}` })}
      <div class="sh-switch" role="group" aria-label="Panels"><span>Showing</span>${d.panels.order().map((k) => `<button type="button" ${act("panel", { k })} aria-pressed="${d.panels.isOn(k)}">${name[k]}</button>`).join("")}${d.panels.moved() ? `<button type="button" class="sh-link" ${act("panels-reset")}>Put them back in order</button>` : ""}</div>
      <div class="sh-view sh-desk"><div class="sh-lead is-${doing ? "roll" : "sheet"}">${doing ? `<button type="button" class="cc-back sh-leave" ${act("tab", { t: "sheet" })}>${icon.back}Leave it</button>` : d.live.pointer(ch, z)}${BODY[doing ? "roll" : "sheet"](ch, z)}</div>
      <div class="sh-board">${on.map((k) => `<section class="sh-panel is-${k}" data-panel="${k}" id="sh-panel-${k}" aria-label="${name[k]}"><button type="button" class="sh-grip" data-grip="${k}" aria-label="Move ${name[k]}. Drag it, or use the arrow keys"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg></button><div class="sh-in">${BODY[k](ch, z)}</div></section>`).join("")}</div></div>
      <div class="sh-dock">${pools(z)}${doing ? roll.dock(z) : goBar(z)}</div>`;
  }

  // ------------------------------------------------------------ the sheet

  // The three ways to get something back, once a scene each. What they're
  // after and what they can't leave alone are always in view and one press
  // each, since they're meant to come up every scene. It's written down after.
  const backFor = (z, k) => { const { pool } = R.RECOVER[k]; const max = R.poolMax(z, pool); return z.play.once[k] ? 0 : Math.min(R.half(max), max - z.play.pools[pool]); };
  function drives(z, { look = false } = {}) {
    const slab = (once, key, label, verb) => {
      const { pool } = R.RECOVER[once];
      const t = z[key];
      const n = backFor(z, once);
      const s = z.play.once[once] ? "Done this scene" : n ? `${verb}: ${n} ${R.POOLS[pool].name} back` : `Your ${R.POOLS[pool].name}’s full`;
      const inner = `<span class="k">${label}</span><span class="t${t.length > 44 ? " is-long" : ""}">${t ? esc(t) : `Write ${key === "vice" ? "what you can’t leave alone" : "what you’re after"}`}</span>${look || !t ? "" : `<span class="s">${s}</span>`}`;
      const cls = `sh-drive is-${key}${look || !t ? "" : z.play.once[once] ? " is-spent" : n ? " is-ready" : ""}`;
      return look ? `<div class="${cls}">${inner}</div>` : `<button type="button" class="${cls}" ${!t ? act("tab", { t: "me", at: "drives-edit" }) : n ? act("recover", { k: once }) : act("drive", { k: key })}>${inner}</button>`;
    };
    if (look && !z.aspiration && !z.vice) return "";
    return `<div class="sh-drives">${slab("chase", "aspiration", "Aspiration", "Go after it")}${slab("vice", "vice", "Vice", "Lose something to it")}</div>`;
  }
  function scene(z) {
    const n = backFor(z, "breath");
    const did = ui.did && z.story.at(-1)?.id === ui.did.id;
    const ask = did ? `<form class="sh-did" data-form="did"><label class="sh-f">${ui.did.k === "vice" ? "What did you lose for it?" : ui.did.k === "chase" ? "What did you do?" : "What does that look like?"}<input name="t" maxlength="300" autocomplete="off" placeholder="${{ vice: "I hand over the ring to see one more card", chase: "I go down there on my own", breath: "I lean on the wall and spit blood" }[ui.did.k]}"></label><div class="sh-row"><button class="button">Write it in</button>${btn("Skip it", "did-off")}</div></form>` : "";
    return `<section class="sh-scene" aria-label="Once a scene">${drives(z)}
      <button type="button" class="sh-breath${z.play.once.breath ? " is-spent" : ""}" ${act("recover", { k: "breath" })}${n ? "" : " disabled"}><span><b>Catch your breath</b> for your action</span><small>${z.play.once.breath ? "Done this scene" : n ? `${n} Stamina back` : "Your Stamina’s full"}</small></button>${ask}</section>`;
  }

  // What they can do, in their own words. The number's there for the roll and
  // the words are what you look for.
  // Each skill's level, and everything under it that makes it that high. It's
  // what it is right now, with a pool on 0 taken off.
  function can(z, { look = false, heading = "h2" } = {}) {
    const h = heading === "h2" ? "h3" : "h4";
    const has = (s) => R.levelIn(z, s) > 0;
    const skill = (s) => {
      const n = R.levelNow(z, s);
      const name = `<b class="n">${n}</b><span class="sh-sk">${R.SKILLS[s].name}${n < R.levelIn(z, s) ? ` <small>${R.levelIn(z, s) - n} off for an empty pool</small>` : ""}</span>`;
      const line = (t, a, more = "") => `<li>${look ? `<div><span>${esc(t)}</span>${more}</div>` : `<button type="button" ${a}><span>${esc(t)}</span>${more}</button>`}</li>`;
      return `<li class="sh-lv is-${R.groupOf(s).key}">${look ? `<div class="sh-lvh">${name}</div>` : `<button type="button" class="sh-lvh" ${act("roll-skill", { s })} aria-label="${R.SKILLS[s].name}, level ${n}">${name}</button>`}<ul class="sh-can">${z.perms[s].map((t) => line(t, act("do-line", { s, t }))).join("")}${R.traitsOn(z, s).map((t) => line(t.t, act("do-line", { s, t: t.t }), "<i>a trait</i>")).join("")}${R.abilitiesOn(z, s).map(({ p, x }) => line(z.names[x.key] || x.name, act("tab", { t: "power", at: `ab-${p}-${x.key}`, show: `ab-${p}-${x.key}` }), `<i>${R.powerOf(p).name}</i>`)).join("")}</ul></li>`;
    };
    const none = R.SKILL_KEYS.filter((s) => !has(s));
    const groups = R.GROUPS.filter((g) => g.skills.some(has)).map((g) => `<section class="is-${g.key}"><${h} class="sh-gname">${g.name}</${h}><ul class="sh-lvs">${g.skills.filter(has).map(skill).join("")}</ul></section>`).join("");
    const rest = none.length ? `<p class="sh-ask">Nothing under these yet${look ? "" : ", and you can still try them"}</p><div class="sh-just">${none.map((s) => (look ? `<span class="is-${R.groupOf(s).key}">${R.SKILLS[s].name} <small>0</small></span>` : `<button type="button" class="is-${R.groupOf(s).key}" ${act("roll-skill", { s })}>${R.SKILLS[s].name} <small>0</small></button>`)).join("")}</div>` : "";
    return `<div class="sh-can3">${groups}</div>${rest}`;
  }
  // All nine at a glance. Someone who's played a year has fifty things under
  // them, so a tap on one shows what's under it and nothing else.
  const FEW = 9;
  const linesUnder = (z, s) => R.boughtOn(z, s) + R.traitsOn(z, s).length;
  const allLines = (z) => R.SKILL_KEYS.reduce((n, s) => n + linesUnder(z, s), 0);
  const grid = (z, sel, a, level = (s) => R.levelNow(z, s)) => `<div class="sh-nine" role="group" aria-label="Your nine skills">${R.GROUPS.map((g) => `<div class="is-${g.key}"><h3 class="sh-gname">${g.name}</h3>${g.skills.map((s) => `<button type="button" ${act(a, { s })} aria-pressed="${sel === s}" aria-label="${R.SKILLS[s].name}, level ${level(s)}"><b>${level(s)}</b><span>${R.SKILLS[s].name}</span></button>`).join("")}</div>`).join("")}</div>`;
  X.grid = grid;
  X.few = (z) => allLines(z) <= FEW;
  // What's under one skill, to use.
  function under(z, s) {
    const line = (t, a, more = "") => `<li><button type="button" ${a}><span>${esc(t)}</span>${more}</button></li>`;
    return `${z.perms[s].map((t) => line(t, act("do-line", { s, t }))).join("")}${R.traitsOn(z, s).map((t) => line(t.t, act("do-line", { s, t: t.t }), "<i>a trait</i>")).join("")}${R.abilitiesOn(z, s).map(({ p, x }) => line(z.names[x.key] || x.name, act("tab", { t: "power", at: `ab-${p}-${x.key}`, show: `ab-${p}-${x.key}` }), `<i>${R.powerOf(p).name}</i>`)).join("")}`;
  }
  // The skill they've tapped, or their best when there's too much to show at once.
  const picked = (z) => ui.skill || (allLines(z) > FEW ? R.SKILL_KEYS.reduce((a, b) => (R.levelIn(z, b) > R.levelIn(z, a) ? b : a)) : "");
  function skillsTab(ch, z) {
    const open = d.isOpen("perms-edit");
    const s = open ? ui.skill || picked(z) || "might" : picked(z);
    const off = (k) => R.levelIn(z, k) - R.levelNow(z, k);
    const one = (k) => `<div class="sh-one is-${R.groupOf(k).key}"><div class="sh-h"><h3>${R.SKILLS[k].name}${off(k) ? ` <small>${off(k)} lower. ${esc(R.rollOf(z, { skill: k }).parts.filter(([, n]) => n < 0).map(([t]) => t).join(", "))}</small>` : ""}</h3>${btn(`Use ${R.SKILLS[k].name}`, "roll-skill", { s: k })}</div><p class="sh-hint">${esc(R.SKILLS[k].for)}${R.isFull(z, k) ? ` ${fullSay(z)}` : ""}</p>${linesUnder(z, k) ? `<ul class="sh-can">${under(z, k)}</ul>` : '<p class="sh-hint">Nothing’s under it yet, and you can still try it.</p>'}${room(k) ? `<div class="sh-row">${btn("Add something here, 1 point", "flip", { k: "perms-edit" })}</div>` : ""}</div>`;
    const all = () => R.SKILL_KEYS.filter((k) => linesUnder(z, k)).map((k) => `<section class="sh-few is-${R.groupOf(k).key}"><h3>${R.SKILLS[k].name}</h3><ul class="sh-can">${under(z, k)}</ul></section>`).join("");
    const top = R.ceilingOf(z);
    const room = (k) => z.growth && !R.isFull(z, k);
    const points = `<div class="sh-points"><div class="sh-line"><div>Growth points ${tipOf("growth")}</div>${step(z.growth, "growth", {}, { hi: 999, name: "Growth points" })}</div>
      <div class="sh-line"><div><span>Mountains down ${tipOf("ceiling")}<small>${top < R.MAX_LEVEL ? `Skills stop at ${top} for now` : `Skills go all the way to ${top}`}</small></span></div>${step(z.falls, "falls", {}, { hi: R.CEILINGS.length - 1, name: "Mountains your crew’s brought down" })}</div></div>`;
    return `<section class="sh-part" id="sh-can"><div class="sh-h"><div><h2>What I can do</h2>${tipOf("skills", "p-can")}</div>${btn(open ? "Done" : "Change", "flip", { k: "perms-edit" }, open ? "primary" : "")}</div>${grid(z, s, "skill")}${open ? permsEdit(z, s) : s ? one(s) : `${z.growth ? `<div class="sh-row">${btn(`Spend a growth point`, "flip", { k: "perms-edit" })}</div>` : ""}${all()}<p class="sh-hint">Tap a line to use it, or a skill to see just what’s under it.</p>`}${points}</section>`;
  }

  // Who they've got history with. The ones they can lean on are on the left,
  // and the ones who've got something on them are on the right.
  function people(ch, z, { look = false } = {}) {
    if (!z.bonds.length) return "";
    return `<ul class="sh-people">${z.bonds.map((b) => {
      const theirs = b.theirs.length > b.yours.length;
      const list = theirs ? b.theirs : b.yours;
      const left = R.callsLeft(b);
      const n = b.yours.length + b.theirs.length - 1;
      const pic = `<span class="sh-pic">${face(ch, b.id, b.who)}</span>`;
      const inner = `${pic}<span class="w"><b>${esc(b.who || "Someone")}</b><small>${look ? (left ? `${plural(left, "call")} left` : "no calls left") : left ? `You can call on them ${left === 1 ? "once" : left === 2 ? "twice" : `${left} times`}` : R.levelOf(b) ? "Called on this session" : "No lines yet"}${look ? `, level ${R.levelOf(b)}` : ""}</small>${list.length ? `<span>${esc(theirs || n > 0 ? end(list.at(-1)) : list.at(-1))}${theirs ? " <i>They can use that against you.</i>" : ""}${n > 0 ? ` <i>And ${n} more.</i>` : ""}</span>` : ""}</span>`;
      return `<li class="${theirs ? "is-theirs" : "is-yours"}${left ? "" : " is-spent"}">${look ? `<div>${inner}</div>` : `<button type="button" ${act("person", { id: b.id })}>${inner}</button>`}</li>`;
    }).join("")}</ul>`;
  }

  const peopleTab = (ch, z) => part("bonds", "Who I’ve got history with", `${people(ch, z)}${z.bonds.length ? "" : '<p class="sh-hint">A line about something that happened between you and someone else, in the crew or out in the world.</p>'}<div class="sh-row">${btn("Someone new", "bond-new-open")}</div>`, "bonds");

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
    return list.length ? `<section class="sh-sofar" id="sh-so-far"><ol class="sh-story">${list.map(entry).join("")}</ol><button type="button" class="sh-link" ${act("tab", { t: "story", book: "story" })}>Read the whole story</button></section>` : '<div id="sh-so-far"></div>';
  }

  // What moving to the new rules left for this player to look at.
  const TODO = {
    levels: { b: "Skills are levels now", t: "Each one starts at 0 and goes up by 1 for everything written under it, to 10 at most. There’s no Power number, and foes roll too.", go: ["can", "Have a look"] },
    under: { b: "Your abilities sit under skills", t: "Each one raises its skill by 1. We’ve put yours where they seem to fit, so move any you’d sooner have somewhere else.", go: ["power", "Check them"] },
    points: { b: "Your old Power", t: "Each level past the first is worth 1 growth point. How many you get is under You, in From the old sheet, and you add them yourself under Skills.", go: ["me", "See it", "old", "old"] },
    skills: { b: "Where your permissions went", t: "We’ve put each one under the skill it seems to fit. Move any that landed wrong.", go: ["can", "Check them", "", "perms-edit"] },
    many: { b: "You’ve got more permissions than most", t: `New characters start with ${R.START_PERMS}. You’ve kept every one you had, so ask your GM if that’s fine.` },
    power: { b: "Pick a power", t: (x) => `The old archetypes are gone${x.say ? ` (you had ${esc(x.say)})` : ""}. Four of the powers are settled and 17 more are on trial, and you can go without one.`, go: ["power", "See them", "", "more-powers"] },
    picks: { b: "Pick your first ability", t: "Your power came with you, and it plays a new way. Its abilities are yours to pick.", go: ["power", "Pick it"] },
    vice: { b: "Write a vice", t: "What you can’t leave alone. Lose something for it and you get Focus back.", go: ["me", "Write it", "drives-edit"] },
    drives: { b: "Write an aspiration and a vice", t: "What you’re after, and what you can’t leave alone. One gets you Resolve back and the other gets you Focus.", go: ["me", "Write them", "drives-edit"] },
    bonds: { b: "Your threads are bonds now", t: "Good ones are in your column and hostile ones are in theirs.", go: ["people", "Have a look"] },
  };
  function movedCard(ch, z) {
    const todo = z.moved?.todo ?? [];
    if (!todo.length) return "";
    const li = todo.map((x) => {
      const w = TODO[x.k];
      return w ? `<li><div><b>${w.b}</b><span>${typeof w.t === "function" ? w.t(x) : w.t}</span></div><div class="sh-row">${w.go ? btn(w.go[1], "tab", { t: w.go[0], ...(w.go[2] ? { at: w.go[2] } : {}), ...(w.go[3] ? { show: w.go[3] } : {}) }) : ""}${btn("Done", "todo", { k: x.k })}</div></li>` : "";
    }).join("");
    return `<section class="sh-card sh-moved" aria-labelledby="sh-moved-h"><h2 id="sh-moved-h">${esc(ch.name || "This character")} is on the new rules</h2>
      <p>Everything you wrote came across. What the new rules have no place for is under <b>You</b>, in From the old sheet. <a href="/learn/">Learn the new rules</a> in ${d.cards} cards.</p>
      <details data-open="todo"${d.isOpen("todo") ? " open" : ""}><summary>${plural(todo.length, "thing")} to check</summary><ul class="sh-todo">${li}</ul></details><div class="sh-row"><button type="button" class="sh-link" ${act("todo", { k: "*" })}>${todo.length > 1 ? "I’ve checked them all" : "I’ve checked it"}</button></div></section>`;
  }
  const afterRage = (z) => `<div class="sh-warn"><p><b>Your Rage is over.</b> ${z.play.after === "lose" ? "You lose your next action" : "Your next action’s 1 lower"}, unless you get some Fury back before the round’s over.</p><div class="sh-row">${btn(z.play.after === "lose" ? "I’ve lost it" : "I’ve taken it", "after-off")}</div></div>`;
  function oldCard(z) {
    if (!z.old.length) return "";
    return fold("old", "From the old sheet", "", `<p class="sh-hint">The new rules have no place for this, so none of it does anything now. It’s here so you don’t lose it.</p><dl class="sh-old">${z.old.map((s) => `<dt>${esc(s.head)}</dt>${s.lines.map((l) => `<dd>${esc(R.oldLine(l))}</dd>`).join("")}`).join("")}</dl>`);
  }

  const part = (id, title, body, tipKey = "", more = "") => `<section class="sh-part" id="sh-${id}"><div class="sh-h"><div><h2>${title}</h2>${tipKey ? tipOf(tipKey, `p-${id}`) : ""}</div>${more}</div>${body}</section>`;

  // What a thing is, so it's plain which list its steps go on, and the first
  // line of what it does.
  const asWeapon = (x) => { const w = weaponOf(weaponKind(x)); const g = gearOf(x); const say = [w && !g ? w.name : "", x.broken ? "Broken" : "", g?.once ? "One use" : ""].filter(Boolean).join(", "); return say ? `<i>${esc(say)}</i>` : ""; };
  const inShort = (x) => { const g = gearOf(x); return x.note || (g ? g.does.match(/^.+?[.](?=\s|$)/)[0] : ""); };
  const gearBuys = (g) => (g.length ? `<ul class="sh-list">${g.map(([n, steps, ...say]) => `<li><div><b>${esc(n)}</b><small>${esc(cap(say.at(-1)))}</small></div><i class="sh-price">${plural(steps, "step")}</i></li>`).join("")}</ul>` : "");
  const gearTags = (g) => [g.once ? "One use" : "", g.hard ? "Hard to find" : "", g.whole ? "Takes one whole blow, and then it’s broken" : ""].filter(Boolean).join(". ");
  const carry = (z) => `${z.items.length ? `<ul class="sh-carry">${z.items.map((x, i) => `<li${isBlank(x) ? ' class="is-blank"' : x.broken ? ' class="is-broken"' : ""}><button type="button" ${act("item", { i })}>${isBlank(x) ? "<span>Blank</span><small>Say what it is when you need it.</small>" : `<span>${esc(x.t)}${asWeapon(x)}</span>${inShort(x) ? `<small>${esc(inShort(x))}</small>` : ""}`}</button></li>`).join("")}</ul>` : ""}${room(z)}<div class="sh-row">${btn("Pick some gear", "gear-pick")}${btn("Leave one blank", "gear-blank", {}, "", z.items.filter(isBlank).length >= BLANKS || carried(z).length >= canCarry(z))}</div><form class="sh-add" data-form="item"><input name="t" maxlength="120" autocomplete="off" aria-label="Something new to carry" placeholder="${z.items.length ? "Something else you carry" : "Something you carry"}"><button class="button">Add</button></form>`;
  // Six is what you can carry. Nobody's stopped, and nothing's taken off
  // someone who had more than that before there was a rule about it.
  const room = (z) => { const n = carried(z).length; const most = canCarry(z); return `<p class="sh-hint">${n > most ? `That’s ${n} things, and you can carry ${most}. Say which ones you’ve left behind.` : `${n} of the ${most} things you can carry.`} ${tipOf("carry")}</p>`; };
  const gearTab = (z) => part("gear", "What I carry", carry(z), "gear");
  function page(ch, z) {
    const p = z.play;
    const wrong = R.isOut(z) ? `<div class="sh-warn" role="status"><p><b>All three pools are on 0, so you’re out of the scene.</b> What that looks like depends on where you are.</p></div>` : R.POOL_KEYS.filter((k) => !p.pools[k]).map((k) => `<div class="sh-warn is-${R.POOLS[k].group}"><p><b>You’re out of ${R.POOLS[k].name}.</b> ${R.POOLS[k].zero}</p></div>`).join("");
    return `${movedCard(ch, z)}${scene(z)}${wrong}${p.after ? afterRage(z) : ""}
      <div class="sh-acts">${btn("Take a hit", "hit")}${btn("Rest", "rest")}${btn("New scene", "scene")}${btn("New session", "session")}</div>${soFar(z)}`;
  }
  // Who they are, and everything about this sheet that isn't for playing.
  function meTab(ch, z) {
    const pic = picOf(ch);
    return `<section class="sh-part" id="sh-me"><div class="sh-h"><div><h2>Who you are</h2>${tipOf("concept", "p-me")}</div></div>
      <div class="sh-mine"><div class="sh-portrait${pic ? "" : " is-none"}">${face(ch, "me", ch.name)}</div><div>${btn(pic ? "Change the picture" : "Add a picture", "pic", { k: "me" }, pic ? "" : "primary")}<p class="sh-hint">Your GM can see it, and nobody else can.</p></div></div>
      ${words("name", "Name", ch.name ?? "", "", 80)}${words("concept", "Concept", z.concept, "One line about who you are", 200)}${words("about", "Anything else", z.about, "Pronouns, looks, where you’re from")}</section>
      ${drivesCard(z)}
      ${fold("names", "Your own names for things", "What any step can buy", `<p class="sh-hint">Call them something that fits your concept.</p>${R.UNIVERSAL.map((x) => `<label class="sh-f">${x.name} <small>${esc(x.text)}</small><input data-in="own" data-k="${x.key}" maxlength="60" autocomplete="off" value="${esc(z.names[x.key] ?? "")}"></label>`).join("")}`)}
      <div id="sh-old">${oldCard(z)}</div>${d.camp(ch)}
      <section class="sh-card"><h2>This character</h2><div class="sh-row">${btn("Print the sheet", "print")}${btn("Make a copy", "copy-char")}${btn(ui.sure === "delete" ? `Tap again to delete ${esc(ch.name || "them")}` : "Delete them", "delete", {}, "danger")}</div>
        ${ch.build || ch.state ? '<p class="sh-hint">The sheet they had on the old rules is still saved underneath, untouched.</p>' : ""}</section>`;
  }

  // ------------------------------------------------------------ their power

  const costSay = (z, x) => (x.key === "deeper-sight" ? "2nd Focus" : x.cost);
  // How an ability's used off the sheet: the ones a roll's steps pay for are on
  // the roll, so here they only say so.
  function useRow(z, p, x) {
    const pre = { p: p.key, a: x.key };
    const rule = R.powerOf(p.key);
    if (x.on || x.key === "deeper-sight" || x.key === "linked-fates" || x.key === "omen" || x.key === "dream-weaver") return "";
    if (x.steps || x.payIn === "steps") return `<p class="sh-hint">Spend it from the steps on a roll.</p>`;
    if (x.aura) return `<div class="sh-row">${btn("Spend your Aura", "aura-use", { k: x.key }, "", !z.play.aura || !z.play.pools.resolve)}</div>`;
    if (["enlarge-and-shrink", "planted-eye", "many-faces", "graft", "mimic", "adapt"].includes(x.key)) return `<div class="sh-row">${btn("Grow it", "grow", { ...pre }, "", x.key === "adapt" && Boolean(z.play.once.adapt))}</div>`;
    if (x.key === "reabsorb") return `<p class="sh-hint">${z.play.once.reabsorb ? "Used this scene." : "It’s on each trait you hold."}</p>`;
    if (x.host) return `<div class="sh-row">${btn(`Use it, ${x.host} summons`, "ability-host", pre, "", z.play.summons < x.host)}</div>`;
    if (x.once && z.play.once[x.once]) return '<p class="sh-hint">Used this scene.</p>';
    if (rule.trial) {
      if (x.hint) return `<p class="sh-hint">${esc(x.hint)}</p>`;
      const gone = x.once && z.play.once[R.onceKey(x)];
      const none = x.take && holding(z, p.key, x.take.k) < x.take.n;
      return x.pay || x.per || x.take || x.once || x.free || x.gives ? `<div class="sh-row">${btn(gone ? `Used this ${x.once}` : "Use it", "ability", pre, "", Boolean(gone || none))}</div>` : "";
    }
    if (x.key === "execute") return `<p class="sh-hint">It’s waiting for you once a hit lands.</p><div class="sh-row">${btn("Go for a hit", "roll-with", pre)}</div>`;
    const plug = plugOf(p.key);
    if (plug.onRoll?.includes(x.key) || plug.onStop?.includes(x.key)) return `<div class="sh-row">${btn("Use it on a roll", "roll-with", pre)}${x.key === "ground-slam" ? "" : btn("Just do it", "ability", pre)}</div>`;
    if (x.pay || x.per) return `<div class="sh-row">${btn("Use it", "ability", pre)}</div>`;
    return "";
  }
  // Their abilities, a name and a price each till one's tapped.
  const abilities = (z, p, rule, look = false) => p.picks.length ? `<div class="sh-abils">${p.picks.map((k) => rule.menu.find((m) => m.key === k)).map((x) => { const key = `ab-${p.key}-${x.key}`; return `<details id="sh-${key}" data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary><b>${named(z, x)}</b><small>${esc(costSay(z, x))}${x.out ? ", out of a fight" : ""}</small></summary><p>${inline(x.text)}</p>${look ? "" : `${useRow(z, p, x)}${underPick(z, p.key, x)}`}</details>`; }).join("")}</div>` : '<p class="sh-hint">Nothing picked yet.</p>';
  const NTH = { 1: "1st", 3: "3rd", 5: "5th", 7: "7th", 9: "9th" };
  const unlockList = (z, p, rule) => `<ol class="sh-un">${rule.unlocks.map((u) => `<li data-at="${u.at}"${p.picks.length >= u.at ? "" : ' class="is-shut"'}><b>${esc(u.name)}</b>${p.picks.length >= u.at ? "" : ` <small>(with your ${NTH[u.at]} pick)</small>`}<br>${inline(u.text)}</li>`).join("")}</ol>`;

  // Each power's own tracker, where it's drawn in full. A new power's goes
  // here, and its line in the bar at the bottom in plugs.js.
  const TRACK = {
    summoner(z, pw) {
      const p = z.play;
      const out = p.bound.filter((b) => b.out);
      const die = R.summonDie(z);
      return `<div class="sh-track"><div><span class="big">${p.summons}</span> ${p.summons === 1 ? "summon" : "summons"} ${tipOf("host")}${z.names.host && p.summons ? `<small class="sh-host">${esc(z.names.host)}</small>` : ""}</div>${btn(`Call your host (d${die}s)`, "host", {}, "primary")}</div>
        <div class="sh-line"><div>Move it by hand</div>${step(p.summons, "summons", {}, { hi: 9999, name: "Summons" })}</div>
        ${fold("bound", "The bound", `${plural(p.bound.length, "pact")} of ${R.pactsOf(z)}${out.length ? `, ${out.length} out` : ""}`, `${p.bound.length ? `<ul class="sh-list">${p.bound.map((b) => boundRow(z, b)).join("")}</ul>` : '<p class="sh-hint">A foe that drops can be bound for free, if its challenge isn’t over your best skill.</p>'}<div class="sh-row">${btn("Bind a foe", "bind")}${tipOf("bound")}</div>`, false)}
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
        ${p.copy ? `<div class="sh-warn"><p><b>Your copy’s out.</b> It acts on its own with your skills.</p>${R.POOL_KEYS.map((k) => `<div class="sh-line"><div>${R.POOLS[k].name}</div>${step(p.copy[k], "copy", { k }, { name: `Your copy’s ${R.POOLS[k].name}` })}</div>`).join("")}<div class="sh-row">${btn("It’s gone", "copy-off")}</div></div>` : ""}`;
    },
  };
  const boundRow = (z, b) => `<li class="sh-abil"><h3>${esc(b.name)}</h3><span class="sh-cost">challenge ${b.ch}</span>${b.note ? `<p>${esc(b.note)}</p>` : ""}
    <div class="sh-line"><div>${b.hits} of ${b.max} hits</div>${step(b.hits, "bound-hits", { id: b.id }, { hi: b.max, name: `${b.name}’s hits` })}</div>
    <div class="sh-row">${b.out ? btn("Send it back", "bound-out", { id: b.id }) : b.stored ? btn("Call it out, free", "bound-out", { id: b.id }) : btn(`Call it up, ${R.boundCost(b.ch)} summons`, "bound-out", { id: b.id }, "", z.play.summons < R.boundCost(b.ch) || b.ch > R.bestLevel(z))}
    ${R.hasPick(z, "summoner", "recall") && b.out && !z.play.bound.some((x) => x.stored) ? btn(`Recall it, ${b.ch} Focus`, "bound-store", { id: b.id }, "", !R.canPay(z, "focus", b.ch)) : ""}${btn("Change", "bind", { id: b.id })}</div></li>`;

  // The ones there are to take, by name, with the settled ones first and the
  // ones on trial by the pool they mostly run on. All of them fit on a phone,
  // and a tap on one says what it does, right there.
  const RUNS = [["stamina", "Mostly Stamina"], ["focus", "Mostly Focus"], ["resolve", "Mostly Resolve"], ["", "All three pools"]];
  function choose(list) {
    const trial = list.filter((r) => r.trial);
    const card = (r) => `<div class="sh-look" id="sh-look"><h3>${r.name}${r.trial ? ' <small class="sh-trial">On trial</small>' : ""}</h3><p>${esc(r.line)}</p>${r.core ? tracks.how(r) : `<p><b>${esc(r.unlocks[0].name)}.</b> ${esc(r.unlocks[0].text)}</p>`}<p class="sh-hint">You pick from ${r.menu.filter((m) => !m.gone).map((m) => esc(m.name)).join(", ").replace(/, ([^,]+)$/, " and $1")}.</p><div class="sh-row">${btn(`Take the ${r.name.toLowerCase()}`, "power-add", { p: r.key }, "primary")}</div></div>`;
    const group = (title, of) => { const on = of.find((r) => r.key === ui.look); return of.length ? `<h3 class="sh-kindof">${title}</h3><div class="sh-chips">${of.map((r) => `<button type="button" ${act("power-look", { p: r.key })} aria-pressed="${r === on}"${r === on ? ' aria-describedby="sh-look"' : ""}>${r.name}</button>`).join("")}</div>${on ? card(on) : ""}` : ""; };
    return `<p class="sh-hint">Tap one to see what it does.</p>${group("Settled", list.filter((r) => !r.trial))}${trial.length ? `<p class="sh-hint sh-ontrial"><b>These ${trial.length} are on trial.</b> You can play them now, and their rules could still change.</p>${RUNS.map(([k, t]) => group(t, trial.filter((r) => (r.pool ?? "") === k))).join("")}` : ""}`;
  }

  // One power at a time when they've got more than one, since mixing's the point.
  function powerPart(z) {
    const p = z.powers.find((x) => x.key === ui.power) ?? z.powers[0];
    const rest = R.POWERS.filter((r) => !z.powers.some((x) => x.key === r.key));
    const pick = choose(rest);
    if (!p) return part("power", "Powers", `<p class="sh-hint">You can go without one. If you take one, it comes with its own way to play.</p>${fold("more-powers", "See the powers", "", pick, false)}`, "picks");
    const rule = R.powerOf(p.key);
    const next = R.nextUnlock(z, p.key);
    const tabs = z.powers.length > 1 ? `<div class="sh-seg sh-pws" role="group" aria-label="Your powers">${z.powers.map((x) => `<button type="button" ${act("power-tab", { p: x.key })} aria-pressed="${x === p}">${R.powerOf(x.key).name}<small>${x.picks.length || "new"}</small></button>`).join("")}</div>` : "";
    const auras = p.picks.length ? rule.aura.map((a) => { const key = `ab-${p.key}-aura`; return `<details data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary><b>${esc(a.name)}</b><small>your Aura</small></summary><p>${inline(a.text)}</p><div class="sh-row">${btn("Spend your Aura", "aura-use", { k: p.key }, "", !z.play.aura || !z.play.pools.resolve)}</div></details>`; }).join("") : "";
    return `${tabs}<section class="sh-part" id="sh-power"><div class="sh-h"><div><h2>${rule.name}${rule.trial ? ` <small class="sh-trial">On trial</small>` : ""}</h2>${tipOf("picks", `picks-${p.key}`)}</div>${btn(p.picks.length ? "Change your picks" : "Pick your first", "picks", { p: p.key }, p.picks.length ? "" : "primary")}</div>
        ${p.picks.length ? TRACK[p.key]?.(z, p) ?? tracks.draw(z, p) : `<p>${esc(rule.line)}</p><div class="sh-warn"><p>Pick your first ability and it unlocks <b>${esc(rule.unlocks[0].name.replace(/, on d4s$/, ""))}</b>.${rule.start ? ` A good one to start with: ${esc(rule.start)}` : ""}</p></div>`}
        ${tracks.how(rule)}
        ${abilities(z, p, rule).replace(/<\/div>$/, `${auras}</div>`)}
        ${fold(`un-${p.key}`, "Unlocks", next ? `next with your ${NTH[next.at]} pick` : "all of them", unlockList(z, p, rule), false)}</section>
        ${fold("more-powers", "Another power", "", `${rest.length ? pick : '<p class="sh-hint">You’ve got one of each.</p>'}<div class="sh-row"><button type="button" class="sh-link" ${act("power-drop", { p: p.key })}>${ui.sure === `drop-${p.key}` ? `Tap again to take the ${rule.name.toLowerCase()} off` : `Take the ${rule.name.toLowerCase()} off`}</button></div>`, false)}`;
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
    const book = `<div class="sh-seg is-book" role="group" aria-label="Story or notes">${[["", "Story"], ["notes", "Notes"]].map(([k, t]) => `<button type="button" ${act("book", { k })} aria-pressed="${ui.book === k}">${t}</button>`).join("")}</div>`;
    if (ui.book) return `${book}${part("notes", '<label for="sh-notes-in">Notes</label>', `<textarea id="sh-notes-in" data-in="notes" maxlength="${R.MOST.notes}" rows="12" placeholder="Names, clues, who owes who">${esc(z.notes)}</textarea>`)}`;
    return `${book}${part("told", "The story so far", `${n ? "" : `<p class="sh-hint">Nothing’s written yet. Every roll writes a line here in ${esc(ch.name || "your character")}’s own words, and you can change any of them.</p>`}
        <form class="sh-add" data-form="tell"><input name="t" maxlength="400" autocomplete="off" required aria-label="Add a line of your own" placeholder="Add a line of your own"><button class="button">Add</button></form>
        ${storyList(z)}${n ? `<div class="sh-row">${btn("Copy it all", "story-copy")}</div>` : ""}${z.story.length >= R.MOST.story ? `<p class="sh-hint">This keeps the last ${R.MOST.story} lines, so copy the old ones out if you want them.</p>` : ""}`)}`;
  }

  // ------------------------------------------------------------ changing them

  // Writing under one skill: what's there to change, somewhere to add to it,
  // and any ability of theirs that sits there.
  function permsEdit(z, s) {
    const full = R.isFull(z, s);
    const abil = R.abilitiesOn(z, s);
    return `<section class="sh-one is-${R.groupOf(s).key}" id="sh-perms-edit"><div class="sh-h"><h3>${R.SKILLS[s].name}</h3><small class="sh-hint">${R.boughtOn(z, s)} of ${Math.max(R.boughtOn(z, s), R.ceilingOf(z))}</small></div><p class="sh-hint">${esc(R.SKILLS[s].for)}</p>
      ${z.perms[s].length ? `<ul class="sh-can">${z.perms[s].map((t, i) => `<li><button type="button" ${act("perm", { s, i })}><span>${esc(t)}</span><i>Change</i></button></li>`).join("")}</ul>` : ""}
      ${full ? `<p class="sh-hint">${fullSay(z)} Put the next thing under another one.</p>` : `<form class="sh-add" data-form="perm" data-s="${s}"><input name="t" maxlength="200" autocomplete="off" aria-label="A new permission under ${R.SKILLS[s].name}" placeholder="I can…"><button class="button">Add</button></form>`}
      ${abil.map(({ p, x }) => underPick(z, p, x)).join("")}</section>`;
  }
  const fullSay = (z) => (R.ceilingOf(z) < R.MAX_LEVEL ? `It’s full. No skill goes over ${R.ceilingOf(z)} till your crew brings down ${["its first", "a second", "a third"][z.falls]} mountain.` : `It’s full. ${R.MAX_LEVEL}’s as high as a skill goes.`);
  // Which skill one of their abilities sits under.
  const underPick = (z, p, x) => `<label class="sh-f sh-under">${named(z, x)} is under<select data-in="under" data-p="${p}" data-k="${x.key}">${R.SKILL_KEYS.map((s) => { const here = R.powerIn(z, p).under[x.key] === s; return `<option value="${s}"${here ? " selected" : ""}${!here && R.isFull(z, s) ? " disabled" : ""}>${R.SKILLS[s].name} ${R.levelIn(z, s)}</option>`; }).join("")}</select></label>`;
  const words = (key, label, value, hint = "", max = 300, eg = "") => `<label class="sh-f">${label}${hint ? ` <small>${hint}</small>` : ""}${key === "name" ? `<input data-in="${key}" maxlength="${max}" autocomplete="off" value="${esc(value)}">` : `<textarea class="is-line" data-in="${key}" maxlength="${max}" rows="${value.length > 34 ? 2 : 1}"${eg ? ` placeholder="${esc(eg)}"` : ""}>${esc(value)}</textarea>`}</label>`;
  const aboutCard = (ch, z) => `<section class="sh-card"><div class="sh-h"><div><h2>Who you are</h2>${tipOf("concept")}</div></div>
      ${words("name", "Name", ch.name ?? "", "", 80)}${words("concept", "Concept", z.concept, "One line about who you are", 200)}${words("about", "Anything else", z.about, "Pronouns, looks, where you’re from")}
      <div class="sh-mine"><div class="sh-portrait${picOf(ch) ? "" : " is-none"}">${face(ch, "me", ch.name)}</div><div>${btn(picOf(ch) ? "Change the picture" : "Add a picture", "pic", { k: "me" })}</div></div></section>`;
  const drivesCard = (z) => `<section class="sh-part" id="sh-drives-edit"><div class="sh-h"><div><h2>What drives you</h2>${tipOf("drives", "drives-b")}</div></div><p class="sh-hint">They come up every scene, so write ones you could act on almost anywhere.</p>${words("aspiration", "Aspiration", z.aspiration, "What you’re after", 300, "Find out who sold my family out")}${words("vice", "Vice", z.vice, "What you can’t leave alone", 300, "I never walk away from a dare")}</section>`;
  const permsCard = (z) => { const s = ui.skill || "might"; return `<div class="sh-h"><div><h2>What you can do</h2>${tipOf("permissions")}</div><small class="sh-hint">${R.permCount(z)} of ${R.START_PERMS} written ${tipOf("start")}</small></div><p class="sh-hint">Things you can do because of who you are, one line each. Tap a skill and write under it. Each line makes it 1 higher.</p>${grid(z, s, "skill")}${permsEdit(z, s)}${R.permCount(z) ? `<div class="sh-card">${R.SKILL_KEYS.filter((k) => z.perms[k].length).map((k) => `<p class="sh-sofar1 is-${R.groupOf(k).key}"><b>${R.SKILLS[k].name} ${R.levelIn(z, k)}</b> ${z.perms[k].map((t) => esc(end(bare(t)))).join(" ")}</p>`).join("")}</div>` : ""}`; };

  // ------------------------------------------------------------ making one

  const STEPS = ["You", "Skills", "Power", "Drives", "Bond"];
  // Who they are so far, so it reads as somebody from the first word typed.
  const soFarLine = (ch, z) => `<div class="sh-who"><h1 class="sh-name is-plain" data-making="name" style="--long:${Math.max(6, Array.from(ch.name || "Someone new").length)}">${esc(ch.name || "Someone new")}</h1><p class="sh-concept" data-making="concept">${esc(z.concept || "Start with a line about who they are.")}</p></div>`;
  function makeView(ch, z) {
    const i = Math.min(ui.step, STEPS.length - 1);
    const bodies = [
      () => `${aboutCard(ch, z)}<p class="sh-hint">Nobody hands you a set of powers. Write the idea and build it yourself. It saves as you go.</p>`,
      () => permsCard(z),
      () => `${z.powers.length ? z.powers.map((p) => { const r = R.powerOf(p.key); return `<section class="sh-card"><div class="sh-h"><h2>${r.name}</h2>${btn(p.picks.length ? "Change your picks" : "Pick your first ability", "picks", { p: p.key }, p.picks.length ? "" : "primary")}</div><p>${esc(r.line)}</p>${p.picks.length ? `<ul class="sh-list">${R.unlocksIn(z, p.key).map((u) => `<li><div><b>${esc(u.name)}</b><small>${inline(u.text)}</small></div></li>`).join("")}</ul>` : ""}${abilities(z, p, r, true)}<div class="sh-row"><button type="button" class="sh-link" ${act("power-drop", { p: p.key })}>${ui.sure === `drop-${p.key}` ? "Tap again to take it off" : "Take it off"}</button></div></section>`; }).join("") : `<div class="sh-h"><div><h2>Pick a power</h2>${tipOf("picks")}</div></div><p>Each one plays its own way. Take one and you pick your first ability from it, and you can take it off again. Go without if none of them fits your concept.</p>${choose(R.POWERS)}`}`,
      () => drivesCard(z),
      () => `<div class="sh-h"><div><h2>Someone you’ve got history with</h2>${tipOf("bonds")}</div></div>${people(ch, z)}<section class="sh-card">${bondForm()}</section><div class="sh-h"><h2>What you carry</h2></div>${carry(z)}`,
    ];
    const done = [Boolean(ch.name && z.concept), R.permCount(z) >= R.START_PERMS, z.powers.some((p) => p.picks.length), Boolean(z.aspiration && z.vice), z.bonds.length > 0];
    return `<header class="sh-band"><div class="sh-bar"><a class="cc-back" href="/characters/" data-act="nav">${icon.back}Characters</a><div class="cc-tools">${d.tools(ch)}</div></div>${soFarLine(ch, z)}</header>
      <div class="sh-view is-making"><ol class="sh-mk" aria-label="Making a character">${STEPS.map((s, k) => `<li><button type="button" ${act("step", { k })}${k === i ? ' aria-current="step"' : ""} class="${done[k] ? "is-done" : ""}">${s}</button></li>`).join("")}</ol>
      ${bodies[i]()}
      ${i === STEPS.length - 1 && R.permCount(z) < R.START_PERMS ? `<p class="sh-hint">You’ve written ${R.permCount(z)} of ${R.START_PERMS} things you can do. Add the rest under Skills now, or later on the sheet.</p>` : ""}
      <div class="sh-row is-even">${i ? btn("Back", "step", { k: i - 1 }) : ""}${i < STEPS.length - 1 ? btn("Next", "step", { k: i + 1 }, "primary") : btn(ch.name ? `Play ${esc(ch.name)}` : "Finish", "made", {}, "primary")}</div></div>`;
  }
  const bondForm = () => `<form data-form="bond-new"><label class="sh-f">Who are they?<input name="who" maxlength="80" autocomplete="off" required></label><label class="sh-f">What happened between you?<input name="t" maxlength="300" autocomplete="off" required placeholder="Jack saved my life"></label>
        <fieldset class="sh-side"><legend>Who can use it?</legend><label><input type="radio" name="side" value="yours" checked><span><b>You</b>, when you call on them</span></label><label><input type="radio" name="side" value="theirs"><span><b>Them</b>, against you</span></label></fieldset>
        <div class="sh-row"><button class="button primary">Add the bond</button></div></form>`;

  // ------------------------------------------------------------ the dialogs

  const head = (title, more = "") => `<div class="dlg-head"><h2 id="dlg-title">${title}</h2>${more}<button type="button" class="sh-x" data-act="close" aria-label="Close">✕</button></div>`;
  const foot = (html) => `<div class="dlg-foot">${html}</div>`;
  // What they've got on that could take some of this hit, and what's left of it
  // once a trait or their armour's done its bit.
  const platesFor = (z, g) => (!z.play.once[goneFor(g.k)] && g.n > 0 ? armoursOn(z, g.k) : []);
  const plateFor = (z, g) => platesFor(z, g).find((x) => x.key === g.armour) ?? null;
  const shieldFor = (z, g) => (g.k === "stamina" && !z.play.once.shield && g.n > 0 ? z.items[shieldAt(z)] ?? null : null);
  // An open scar makes every hit worse, unless this is their share of one.
  const worse = (z, g) => (g.n && !g.share ? hurtMore(z) : 0);
  const hitLeft = (z, g) => g.shield && shieldFor(z, g) ? 0 : Math.max(0, g.n + worse(z, g) - (g.soak ?? 0) - (plateFor(z, g)?.armour ?? 0));
  // A circle splits a blow as it lands: everyone takes 1 before anyone takes 2,
  // and a foe in it takes 1, once a round.
  function shareOut(z, g) {
    const all = z.own?.mender?.circle ?? [];
    if (!all.length || !z.play.pools.resolve || !(g.whole ?? g.n)) return "";
    const n = (g.whole ?? g.n) + (g.share ? 0 : worse(z, g));
    const foe = all.some((m) => m.foe && !m.took) ? 1 : 0;
    const rest = Math.max(0, n - foe);
    const us = 1 + all.filter((m) => !m.foe).length;
    const shares = [...new Set([Math.floor(rest / us), Math.ceil(rest / us)])];
    return `<div class="sh-do"><h3>Share it round the circle</h3><p class="sh-hint">${n} between ${us === 1 ? "you" : `the ${us} of you`}${foe ? " and the foe you’ve linked, which takes 1" : ""}. You say who takes what, and everyone takes 1 before anyone takes 2.</p><div class="sh-row">${shares.map((x) => `<button type="button" class="button" ${act("hit-share", { n: x, all: n })} aria-pressed="${g.share === true && g.n === x}">I take ${x}</button>`).join("")}</div></div>`;
  }
  const DLG = {
    // Burning a piece of their soul, on a roll that's landed.
    burn(g, z) {
      const s = z.own?.scarred;
      const ways = s ? burns(z) : [];
      if (!ways.length) return head("Nothing left to burn");
      const way = ways.includes(g.way) ? g.way : ways[0];
      const pools = burnFrom(z, R.poolMax);
      const pool = pools.includes(g.pool) ? g.pool : pools[0];
      const places = way === "new" ? PLACES.filter((p) => !s.scars.includes(p)) : s.scars;
      const place = places.includes(g.place) ? g.place : places[0];
      const lines = z.bonds.flatMap((b) => b.yours.map((t, i) => ({ v: `${b.id}|${i}`, t: `${b.who}: ${t}` })));
      const line = lines.find((l) => l.v === g.line)?.v ?? lines[0]?.v;
      Object.assign(g, { way, pool, place, line });
      const NAME = { new: "A new scar", old: "An old scar again", bond: "Burn a bond" };
      const seg = (k, all, now, label) => `<div class="sh-chips" role="group" aria-label="${label}">${all.map(([v, t]) => `<button type="button" ${act("burn-set", { k, v })} aria-pressed="${v === now}">${esc(t)}</button>`).join("")}</div>`;
      return `${head("Burn a piece of your soul")}<div class="dlg-body"><p>The die becomes a 20, with ${nums("scarred").steps} more steps on it. If it’s a blow, those do 1 damage each.</p>
        ${ways.length > 1 ? seg("way", ways.map((w) => [w, NAME[w]]), way, "How") : ""}
        ${way === "new" ? (pool ? `<h3>Which pool’s maximum goes down by 1, for good?</h3>${seg("pool", pools.map((k) => [k, `${R.POOLS[k].name}, ${R.poolMax(z, k)}`]), pool, "Which pool")}` : "<p>None of your pools can go any lower.</p>") : ""}
        ${way === "bond" ? `<h3>Which line are you crossing out?</h3><p class="sh-hint">You’ll remember it and feel nothing, and they can tell.</p>${seg("line", lines.map((l) => [l.v, l.t]), line, "Which line")}` : ""}
        <h3>${way === "new" ? "Where’s the new scar? It opens straight away" : "Which scar opens?"}</h3>${seg("place", places.map((p) => [p, cap(p)]), place, "Where")}</div>
        ${foot(btn("Burn it", "burn-go", {}, "primary", way === "new" && !pool))}`;
    },
    pool(g, z) {
      const k = g.k;
      const p = R.POOLS[k];
      const max = R.poolMax(z, k);
      const more = Object.entries(R.RECOVER).find(([, r]) => r.pool === k);
      return `${head(p.name, tipOf(k, `dlg-${k}`))}<div class="dlg-body"><div class="sh-line"><div>What you’ve got, of ${max}</div>${step(z.play.pools[k], "pool-by", { k }, { hi: max, name: p.name })}</div>
        <p class="sh-hint">${R.poolParts(z, k).map(([a, n]) => `${a}: ${n < 0 ? `−${-n}` : n}`).join(" · ")}</p>
        <p>What hits it: ${esc(p.hits)}. On 0: ${esc(p.zero.charAt(0).toLowerCase() + p.zero.slice(1))} With all three on 0, you’re out of the scene.</p><p class="sh-hint">${esc(more[1].text)}</p>
        <div class="sh-row is-even">${btn("Take a hit", "hit", { k }, "primary")}${btn(z.play.once[more[0]] ? `${more[1].name} (done)` : more[1].name, "recover", { k: more[0], dlg: 1 }, "", !backFor(z, more[0]) || (more[0] === "vice" && !z.vice) || (more[0] === "chase" && !z.aspiration))}${btn("Rest", "rest")}</div></div>`;
    },
    // A hit, from a roll or not, with what this character can do about it.
    hit(g, z) {
      const k = g.k;
      const plates = platesFor(z, g);
      const shield = shieldFor(z, g);
      const n = hitLeft(z, g);
      const over = Math.max(0, n - z.play.pools[k] - (k === "stamina" && z.play.rage ? z.play.fury : 0));
      const spill = over ? `<div class="sh-warn"><p>Your ${R.POOLS[k].name} only has ${z.play.pools[k]}, so ${over} ${over === 1 ? "spills" : "spill"} over at double. That’s ${over * 2} off another pool.</p><div class="sh-seg" role="group" aria-label="Which pool it spills into">${R.POOL_KEYS.filter((x) => x !== k).map((x) => `<button type="button" ${act("hit-then", { k: x })} aria-pressed="${(g.then ?? spillTo(z, k)) === x}">${R.POOLS[x].name} ${z.play.pools[x]}</button>`).join("")}</div></div>` : "";
      const traits = z.play.traits.filter(() => R.picksIn(z, "shifter"));
      const shrug = k === "stamina" && R.hasPick(z, "berserker", "shrug-it-off") && n > 0;
      return `${head("Take a hit", tipOf("hit"))}<div class="dlg-body"><div class="sh-line"><div>How much</div>${step(g.n, "hit-n", {}, { hi: 60, name: "Damage" })}${btn("5 more", "hit-n", { by: 5 }, "", g.n > 55)}</div>
        <div class="sh-seg" role="group" aria-label="Which pool">${R.POOL_KEYS.map((x) => `<button type="button" ${act("hit-k", { k: x })} aria-pressed="${x === k}">${R.POOLS[x].name}</button>`).join("")}</div>
        ${worse(z, g) ? `<p class="sh-hint">Your open scars make it ${worse(z, g)} more.</p>` : ""}${shareOut(z, g)}
        <p class="sh-hint sh-row">${cap(R.POOLS[k].hits)}. The threat picks the pool, so ask your GM if you’re not sure.</p>
        ${k === "stamina" && z.play.rage ? '<p class="sh-hint">You’re in a Rage, so it comes off your Fury first.</p>' : ""}${spill}
        ${traits.length ? `<div class="sh-do"><h3>Lose a trait instead</h3><ul class="sh-list">${traits.map((t) => `<li><div>${esc(t.t)}<small>Ignores ${R.soakOf(z, t)}</small></div><button type="button" class="button" ${act("hit-soak", { id: t.id })} aria-pressed="${g.lose === t.id}">${g.lose === t.id ? "Losing it" : "Lose it"}</button></li>`).join("")}</ul></div>` : ""}
        ${plates.length || shield ? `<div class="sh-do"><h3>Let what you’ve got on take it ${tipOf("armour")}</h3><ul class="sh-list">${plates.map((p) => `<li><div>${p.name}<small>${esc(p.does.match(/Takes [^.]+/)[0])}.${k === "stamina" && !p.cold ? " It has to be something hitting you." : ""}</small></div><button type="button" class="button" ${act("hit-armour", { k: p.key })} aria-pressed="${g.armour === p.key}">${g.armour === p.key ? "Taking it" : "Use it"}</button></li>`).join("")}${shield ? `<li><div>${esc(shield.t)}<small>Takes all of it, and then it’s broken till someone mends it.</small></div><button type="button" class="button" ${act("hit-shield")} aria-pressed="${Boolean(g.shield)}">${g.shield ? "Taking it" : "Use it"}</button></li>` : ""}</ul></div>` : ""}
        ${shrug ? `<div class="sh-do"><h3>Shrug it off</h3><p class="sh-hint">If it came from failing a physical roll, pay ${n} and take nothing. Stamina you pay comes back as Fury, and Stamina you lose doesn’t.</p><div class="sh-row">${btn(`${n} Fury`, "hit-shrug", { w: "fury" }, "", z.play.fury < n)}${btn(`${n} Stamina`, "hit-shrug", { w: "stamina" }, "", z.play.pools.stamina < n)}</div></div>` : ""}</div>
        ${foot(btn(n ? `Take ${n}` : "Take nothing", "hit-go", {}, "primary"))}`;
    },
    // Just the die. It isn't a roll of theirs, so nothing's paid and nothing's
    // written down.
    d20(g) {
      return `${head("Just a d20")}<div class="dlg-body sh-plainly"><p class="sh-d20 is-big${g.spin ? " is-rolling" : ""}${g.n === 20 ? " is-nat" : ""}" role="status">${D20}<span>${g.n}</span></p><p class="sh-hint">${g.past.length ? `Before that: ${g.past.join(", ")}.` : "Nothing on your sheet changes."}</p></div>${foot(btn("Roll again", "d20", {}, "primary is-wide"))}`;
    },
    aura(g, z) {
      const has = Boolean(z.play.aura);
      const shut = !z.play.pools.resolve;
      const mine = z.powers.filter((p) => p.picks.length).flatMap((p) => { const r = R.powerOf(p.key); return [...r.aura.map((a) => ({ ...a, key: p.key })), ...r.menu.filter((m) => m.aura && p.picks.includes(m.key))]; });
      return `${head("Aura", tipOf("aura"))}<div class="dlg-body">${shut ? '<div class="sh-warn"><p>Your Resolve’s on 0, so you can’t use Aura.</p></div>' : ""}
        ${has ? `<ul class="sh-list">${[...R.AURA_USES, ...mine].map((a) => `<li><div><b>${esc(a.name)}</b><small>${esc(a.text)}</small></div>${btn("Spend it", "aura-use", { k: a.key }, "", shut)}</li>`).join("")}</ul>` : "<p>You haven’t got one right now. You get it at the start of every session, on a natural 20, or when the GM gives you one.</p>"}${z.powers.some((p) => p.picks.length) ? `<h3 class="sh-row">Break the limit, with your power</h3><ul class="sh-list">${z.powers.filter((p) => p.picks.length).map((p) => `<li><div><b>${R.powerOf(p.key).name}</b><small>${esc(R.powerOf(p.key).limit)}</small></div></li>`).join("")}</ul>` : ""}</div>
        ${foot(has ? btn("Give it to a friend", "aura-give") : btn("I’ve got one", "aura-get", {}, "primary"))}`;
    },
    rest(g, z) {
      const ask = (k) => `<fieldset class="sh-q is-${R.POOLS[k].group}"><legend>${R.POOLS[k].name} <small>${z.play.pools[k]} of ${R.poolMax(z, k)}${short(k) && short(k) <= R.half(R.poolMax(z, k)) ? ", and resting fills it" : ""}</small></legend>${R.QUESTIONS[k].map((q, i) => { const last = z.play.asked[k] === i; return `<button type="button" ${act("rest-q", { k, i })} aria-pressed="${g.a[k] === i}"${last ? " disabled" : ""}>${esc(q)}${last ? " <small>You answered this last time</small>" : ""}</button>`; }).join("")}${g.a[k] == null ? "" : `<label class="sh-f">What do you say?<textarea data-in="g-say" data-k="${k}" maxlength="300" rows="2">${esc(g.say[k] ?? "")}</textarea></label>`}</fieldset>`;
      // What they're short of comes first.
      const short = (k) => R.poolMax(z, k) - z.play.pools[k];
      const need = R.POOL_KEYS.filter(short).sort((a, b) => short(b) - short(a));
      const full = R.POOL_KEYS.filter((k) => !short(k));
      return `${head("Rest", tipOf("rest"))}<div class="dlg-body"><p>You get half of every pool back. Pick one question and answer it out loud, in character, and its pool fills. Write the answer down if you want to keep it.</p>${need.map(ask).join("")}${full.length ? fold("rest-full", need.length ? "Already full" : "They’re all full", full.map((k) => R.POOLS[k].name).join(", "), full.map(ask).join(""), false) : ""}</div>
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
        <label class="sh-f">Its challenge <small>your best skill, ${R.bestLevel(z)}, at most</small><input name="ch" type="number" inputmode="numeric" min="1" max="${Math.max(b?.ch ?? 1, R.bestLevel(z), 1)}" required value="${b?.ch ?? 1}"></label>
        <label class="sh-f">Its hits <small>2 for each level of its challenge, if you leave it empty</small><input name="max" type="number" inputmode="numeric" min="1" max="999" value="${b?.max ?? ""}"></label>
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
      return `${head(esc(t.t))}<div class="dlg-body"><p class="sh-hint">${KIND[t.kind][0]} trait on ${R.SKILLS[t.skill].name}. ${t.away ? "It’s on a friend, so it makes their skill 1 higher and not yours." : t.size ? "It says what you can do at that size, and it doesn’t raise a skill or a pool." : `${R.SKILLS[t.skill].name}’s 1 higher while you hold it, and so’s your ${R.POOLS[R.poolFor(t.skill)].name}.`}</p>
        ${R.hasPick(z, "shifter", "lasting-trait") ? `<div class="sh-row"><button type="button" class="button is-wide" ${act("trait-last", { id: t.id })} aria-pressed="${Boolean(t.lasting)}">${t.lasting ? "It stays between scenes" : "Keep it between scenes"}</button></div>` : ""}
        ${R.hasPick(z, "shifter", "reabsorb") ? `<div class="sh-row">${btn(z.play.once.reabsorb ? "Reabsorb (done this scene)" : `Reabsorb it, ${t.cost} ${KIND[t.kind][1]} back`, "trait-back", { id: t.id }, "is-wide", Boolean(z.play.once.reabsorb))}</div>` : ""}
        <div class="sh-row">${btn("Drop it", "trait-drop", { id: t.id }, "is-wide")}</div></div>`;
    },
    picks(g, z) {
      const p = R.powerIn(z, g.p);
      const rule = R.powerOf(g.p);
      const next = R.nextUnlock(z, g.p);
      return `${head(`${rule.name} picks`, tipOf("picks", "picks-d"))}<div class="dlg-body"><p class="sh-hint">${p?.picks.length ? `${plural(p.picks.length, "pick")} so far.` : "A new character gets one. The rest come with growth points."} ${esc(rule.perPick)}${p?.picks.length && next ? ` With your ${NTH[next.at]}: ${esc(next.name.charAt(0).toLowerCase() + next.name.slice(1))}.` : ""}</p>${p?.picks.length ? `<p><b>Unlocked:</b> ${R.unlocksIn(z, g.p).map((u) => esc(u.name)).join(", ")}.</p>` : ""}${rule.terms ? `<p class="sh-hint">${esc(rule.terms)}</p>` : ""}${!p?.picks.length && rule.start ? `<p class="sh-hint"><b>A good one to start with:</b> ${esc(rule.start)}</p>` : ""}${rule.menuIntro ? `<p class="sh-hint">${esc(rule.menuIntro)}</p>` : ""}<ul class="sh-list">${rule.menu.filter((x) => !x.gone || p?.picks.includes(x.key)).map((x) => { const on = p?.picks.includes(x.key); return `<li class="sh-abil"><h3>${esc(x.name)}</h3><span class="sh-cost">${esc(x.cost)}${x.out ? ", out of a fight" : ""}</span><p>${inline(x.text)}</p><button type="button" class="button" ${act("pick", { p: g.p, a: x.key })} aria-pressed="${on}">${on ? "Picked, tap to take it off" : `Pick it${R.isFull(z, x.skill) ? "" : `, ${R.SKILLS[x.skill].name} goes to ${Math.min(R.MAX_LEVEL, R.levelIn(z, x.skill) + 1)}`}`}</button>${on ? underPick(z, g.p, x) : ""}</li>`; }).join("")}</ul></div>${foot(btn("Done", "close", {}, "primary"))}`;
    },
    ability(g, z) {
      const rule = R.powerOf(g.p);
      const x = rule.menu.find((m) => m.key === g.a);
      if (rule.trial) {
        const { pool, n, take } = priceOf(x, g.n);
        const got = !take || holding(z, g.p, take.k) >= take.n;
        const ways = pool === "any" ? R.POOL_KEYS.map((k) => [k, `${n} ${R.POOLS[k].name}`, z.play.pools[k] >= n]) : pool ? R.POOL_KEYS.map((k) => [k, k === pool ? `${n} ${R.POOLS[k].name}` : `${n * 2} ${R.POOLS[k].name}`, R.canPay(z, pool, n, k)]).sort((a, b) => (b[0] === pool) - (a[0] === pool)) : x.gives ? R.POOL_KEYS.map((k) => [k, `${x.gives} ${R.POOLS[k].name} back`, true]) : [["", "Use it", true]];
        const KEPT = { pile: ["die from your pile", "dice from your pile"], moments: ["moment", "moments"], beats: ["beat", "beats"] };
        return `${head(named(z, x))}<div class="dlg-body"><p>${inline(x.text)}</p>${x.per ? `<div class="sh-line"><div>${x.ask}</div>${step(g.n, "ability-n", {}, { lo: 1, hi: 20, name: x.ask })}</div>` : ""}${take ? `<p class="${got ? "sh-hint" : "sh-warn"}">It takes ${plural(take.n, ...KEPT[take.k])}. You’ve got ${holding(z, g.p, take.k)}.</p>` : ""}${pool || x.gives ? `<h3 class="sh-row">${x.gives ? "Which pool?" : `Pay with ${pool === "any" ? "" : tipOf("will")}`}</h3>` : ""}<div class="sh-row is-even">${ways.map(([k, label, ok], i) => btn(label, "ability-go", { w: k }, i === 0 ? "primary" : "", !ok || !got)).join("")}</div></div>`;
      }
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
      return `<form class="sh-form" data-form="line">${head(`You and ${esc(b.who)}`, tipOf("flip", "flip-d"))}<div class="dlg-body"><label class="sh-f">The line<textarea name="t" maxlength="300" rows="3" required>${esc(t)}</textarea></label>
        <div class="sh-row">${btn(g.side === "yours" ? "Flip it to their side" : "Flip it to your side", "line-shift", {}, "is-wide")}</div>
        <div class="sh-row">${g.side === "theirs" ? btn("Awakening: you’ve redeemed it", "line-off", { why: "Awakening" }, "is-wide") : btn("Last ask: cash it in", "line-off", { why: "Last ask" }, "is-wide")}</div>
        <div class="sh-row">${btn("Take it off", "line-off", { why: "" }, "is-wide")}</div></div>${foot('<button class="button primary">Save the words</button>')}</form>`;
    },
    // Acting on what drives them when there's nothing to get back from it.
    drive(g, z) {
      const vice = g.k === "vice";
      return `<form class="sh-form" data-form="drive">${head(vice ? "Your vice" : "Your aspiration", tipOf("drives", "drives-d"))}<div class="dlg-body"><p class="sh-quote">${esc(z[g.k])}</p>
        <p>${z.play.once[vice ? "vice" : "chase"] ? "You’ve had this one back for the scene, so this only goes in your story." : `Your ${vice ? "Focus" : "Resolve"}’s full, so this only goes in your story and you can still do it later in the scene.`}</p>
        <label class="sh-f">${vice ? "What did you lose for it?" : "What did you do?"}<textarea name="t" maxlength="300" rows="3" placeholder="${vice ? "I hand over the ring to see one more card" : "I go down there on my own"}"></textarea></label></div>${foot('<button class="button primary">Write it down</button>')}</form>`;
    },
    // A picture of them, or of someone they've got a bond with.
    pic(g, z, ch) {
      const b = z.bonds.find((x) => x.id === g.k);
      if (g.k !== "me" && !b) return head("That bond’s gone");
      const has = picOf(ch, g.k);
      const who = b ? b.who || "them" : ch.name || "you";
      const spare = g.src ? spareOf(g.src, g.k) : "";
      const choose = (label, main) => `<label class="button${main ? " primary" : ""} sh-file">${label}<input type="file" accept="image/*" data-file="pic"></label>`;
      return `${head(b ? `A picture of ${esc(who)}` : "Your picture")}<div class="dlg-body sh-pickpic"><div class="sh-portrait${b ? " is-them" : ""}${g.pic || has ? "" : " is-none"}" data-preview>${g.pic ? `<img src="${g.pic}" alt="">` : face(ch, g.k, who)}</div>
        ${g.busy ? '<p class="sh-hint">Opening it…</p>' : g.why ? `<p class="sh-hint is-warn" role="alert">${esc(g.why)}</p>` : ""}
        ${spare && g.pic ? `<label class="sh-f">Slide to frame it<input type="range" min="0" max="100" step="1" value="${g.at}" data-in="g-frame"></label>` : ""}
        ${g.pic ? "" : `<p class="sh-hint">It’s made small and kept with this character. You and your GM can see it, and nobody else can.</p>`}</div>
        ${foot(g.pic ? `${btn("Use it", "pic-keep", {}, "primary")}${choose("Pick another")}` : `${choose(has ? "Pick another" : "Pick a picture", true)}${has ? btn(ui.sure === "pic" ? "Tap again to take it off" : "Take it off", "pic-off") : ""}`)}`;
    },
    // Someone they've got history with, and every line of it.
    person(g, z, ch) {
      const b = z.bonds.find((x) => x.id === g.id);
      if (!b) return head("That bond’s gone");
      const left = R.callsLeft(b);
      return `${head(esc(b.who || "Someone"), tipOf("level", "level-d"))}<div class="dlg-body"><button type="button" class="sh-theirpic${picOf(ch, b.id) ? "" : " is-none"}" ${act("pic", { k: b.id })}><span class="sh-portrait is-them">${face(ch, b.id, b.who)}</span><span>${picOf(ch, b.id) ? "Change the picture" : "Add a picture"}</span></button><p class="sh-hint">Level ${R.levelOf(b)}, ${left ? `and you can call on them ${left === 1 ? "once more" : `${left} more times`} this session` : "and you’ve called on them all you can this session"}. Tap a line to change it.</p>${bondLines(z, b)}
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
      return `<form class="sh-form" data-form="perm-edit">${head("A permission", tipOf("permissions", "perm-d"))}<div class="dlg-body"><label class="sh-f">Its words<textarea name="t" maxlength="200" rows="3" required>${esc(t)}</textarea></label><label class="sh-f">Which skill it’s under<select name="s">${R.GROUPS.map((q) => `<optgroup label="${q.name}">${q.skills.map((s) => `<option value="${s}"${s === g.s ? " selected" : ""}${s !== g.s && R.isFull(z, s) ? " disabled" : ""}>${R.SKILLS[s].name}</option>`).join("")}</optgroup>`).join("")}</select></label></div>${foot(`<button class="button primary">Save</button>${btn("Take it off", "perm-off")}`)}</form>`;
    },
    // Everything there is to carry, a group at a time. Filling a blank in, it's
    // only what could've been in your bag the whole time.
    gear(g, z) {
      const filling = z.items[g.i] && isBlank(z.items[g.i]);
      const row = (x) => { const got = !filling && z.items.some((q) => gearOf(q) === x); return `<li><div><b>${esc(x.name)}</b>${gearTags(x) ? ` <i>${gearTags(x)}</i>` : ""}<small>${esc(x.does)}</small>${x.stops ? "<small>When you stop a blow:</small>" : ""}${[...x.buys, ...(x.stops ?? [])].map(([n, steps, ...say]) => `<small><b>${esc(n)}</b>, ${plural(steps, "step")}: ${esc(say.at(-1))}</small>`).join("")}</div><button type="button" class="button" ${act("gear-take", { k: x.key })} aria-label="${got ? "Got it" : filling ? "That’s it" : "Take it"}: ${esc(x.name)}"${got ? ' aria-disabled="true"' : ""}>${got ? "Got it" : filling ? "That’s it" : "Take it"}</button></li>`; };
      return `${head(filling ? "What have you had all along?" : "Pick some gear", tipOf("gear", "gear-d"))}<div class="dlg-body sh-gear">${filling ? "" : room(z)}${GEAR_GROUPS.map((q) => [q, TAKEABLE.filter((x) => x.in === q.key && (!filling || fillsBlank(x)))]).filter(([, l]) => l.length).map(([q, l]) => fold(`gear-${q.key}`, q.name, l.length, `<ul class="sh-list">${l.map(row).join("")}</ul>`, false)).join("")}<p class="sh-hint">Everything on this list’s on trial. Weapons go in by name, on the sheet.</p></div>${foot(btn("Done", "close", {}, "primary"))}`;
    },
    item(g, z) {
      const x = z.items[g.i];
      if (!x) return head("That’s gone");
      if (isBlank(x)) return `<form class="sh-form" data-form="item-edit">${head("A blank", tipOf("carry", "carry-d"))}<div class="dlg-body"><p>You’ve had something on you all along. It’s got to be plain, and something that could’ve been in your bag.</p><div class="sh-row">${btn("Pick it off the list", "gear-pick", { i: g.i }, "primary")}</div><label class="sh-f">Or say what it is<input name="t" maxlength="120" required autocomplete="off" placeholder="A ball of string"></label></div>${foot(`<button class="button">That’s what it is</button>${btn("Get rid of it", "item-off")}`)}</form>`;
      const gear = gearOf(x);
      const w = weaponOf(weaponKind(x));
      const byName = gearOf({ t: x.t }) ?? weaponOf(weaponKind({ t: x.t }));
      const buys = w ? `<div class="sh-do is-first"><h3>What your steps buy ${gearOf(x)?.stops ? "when you hit with it" : "with it"}</h3><p class="sh-hint">${esc(w.where)} A hit’s 1 damage, and each of these works once a roll.</p><ul class="sh-list">${w.buys.map(([n, steps, , most, say]) => `<li><div><b>${esc(n)}</b><small>${esc(cap(say))}${most > 1 ? ` Up to ${most} times.` : ""}</small></div><i class="sh-price">${plural(steps, "step")}</i></li>`).join("")}</ul></div>` : "";
      return `<form class="sh-form" data-form="item-edit">${head(esc(x.t))}<div class="dlg-body">${gear ? `<div class="sh-do is-first"><h3>What it does ${tipOf("gear", "gear-i")}</h3>${gearTags(gear) ? `<p class="sh-hint">${gearTags(gear)}.</p>` : ""}<p>${esc(gear.does)}</p>${gear.armour && z.play.once[goneFor(gear.pool ?? "stamina")] ? `<p class="sh-hint">${gear.many ? "They’ve" : "It’s"} taken one this scene.</p>` : ""}${gear.buys.length ? `<h3>What your steps buy with it</h3>${gearBuys(gear.buys)}` : ""}${gear.stops ? `<h3>What your steps buy when you stop a blow</h3>${gearBuys(gear.stops)}` : ""}</div>` : ""}${gear && !gear.as ? "" : buys}<label class="sh-f">What it is<input name="t" maxlength="120" required autocomplete="off" value="${esc(x.t)}"></label><label class="sh-f">What it counts as <small>it decides what it does, and what your steps can buy</small><select name="w"><option value="">${byName ? `Going by its name, ${esc(byName.name.toLowerCase())}` : "Nothing special"}</option><option value="none"${x.w === "none" ? " selected" : ""}>Nothing special</option><optgroup label="Weapons">${WEAPONS.filter((w) => !gearNamed(w.key)).map((w) => `<option value="${w.key}"${x.w === w.key ? " selected" : ""}>${esc(w.name)}</option>`).join("")}</optgroup>${GEAR_GROUPS.map((q) => `<optgroup label="${esc(q.name)}">${TAKEABLE.filter((w) => w.in === q.key).map((w) => `<option value="${w.key}"${x.w === w.key ? " selected" : ""}>${esc(w.name)}</option>`).join("")}</optgroup>`).join("")}</select></label><label class="sh-f">Anything else about it <small>who gave it to you, or what’s different about yours</small><textarea name="note" maxlength="600" rows="4">${esc(x.note)}</textarea></label></div>${foot(`<button class="button primary">Save</button>${gear?.once && !x.broken ? btn("I’ve used it", "item-used") : btn(x.broken ? "It’s mended" : "It’s broken", "item-broken")}${btn("Get rid of it", "item-off")}`)}</form>`;
    },
  };
  // What one of the powers on trial costs: a pool, and anything it's keeping.
  const priceOf = (x, n) => {
    const [pool, each] = x.per && x.payIn ? [x.payIn, n] : Object.entries(x.pay ?? {})[0] ?? ["", 0];
    return { pool, n: each, take: x.take ? { k: x.take.k, n: x.take.n * (x.per && !x.payIn ? n : 1) } : null };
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
  const lost0 = (got) => got.fury + got.stamina + got.focus + got.resolve;
  function takeHit({ k, n, then = null, lose = null, armour = "", shield = false }) {
    change("taking a hit", (z) => {
      const gone = lose && z.play.traits.find((t) => t.id === lose);
      if (gone) R.dropTraits(z, (t) => t === gone);
      const plate = armour && !z.play.once[goneFor(k)] ? armourOn(z, k, armour) : null;
      if (plate) z.play.once[goneFor(k)] = true;
      const held = shield && !z.play.once.shield ? z.items[shieldAt(z)] : null;
      if (held) { held.broken = true; z.play.once.shield = true; }
      const got = R.hurt(z, k, n, { then: then ?? spillTo(z, k) });
      const went = knocked(z, lost0(got) ? n : 0);
      const lost = [lostSay(got), gone ? bare(gone.t) : ""].filter(Boolean).join(" and ");
      if (!roll.took(z, held ? "a shield" : lost) && (lost || plate || held)) R.tell(z, held ? "My shield takes all of it, and that’s the end of my shield." : plate ? `My ${plate.name.toLowerCase()} ${plate.many ? "take" : "takes"} the worst of it.` : "I take a hit.", { n: `Lost ${lost || "nothing"}` });
      if (got.out) R.tell(z, "That puts me out of the scene.");
      return `${held ? "Your shield’s broken. " : ""}${plate ? `Your ${plate.name.toLowerCase()} ${plate.many ? "have" : "has"} done ${plate.many ? "their" : "its"} bit for the scene. ` : ""}${lost ? `That’s ${lost} gone.` : "Nothing lost."}${got.out ? " All three are on 0, so you’re out of the scene." : ""}${went.length ? ` ${went.join(" ")}` : ""}`;
    });
  }

  // A list that's full says so, and what they typed isn't lost off the end.
  const full = (n, most) => n >= most && (d.toast("That’s as many as this sheet holds. Take one off first."), true);
  const ACT = {
    todo: (el) => change("ticking that off", (z) => done(z, el.dataset.k), { say: false }),
    pool: (el) => open({ kind: "pool", k: el.dataset.k }),
    "pool-by": (el) => change(`changing your ${R.POOLS[el.dataset.k].name}`, (z) => { z.play.pools[el.dataset.k] += by(el); }, { say: false }),
    // One press gives it back. What it looked like can be written in after.
    recover(el) {
      const { k } = el.dataset;
      const r = R.RECOVER[k];
      const z0 = d.sheet();
      if (!backFor(z0, k)) return;
      let id = "";
      change(r.name.toLowerCase(), (z) => {
        const n = R.recover(z, k);
        id = R.tell(z, { breath: "I catch my breath.", vice: "I lose something to it.", chase: "I go after what I want." }[k], { n: `${k === "breath" ? "" : `${k === "vice" ? "Vice" : "Aspiration"}: ${bare(z[k === "vice" ? "vice" : "aspiration"])}. `}${n} ${R.POOLS[r.pool].name} back` }).id;
        ui.did = { id, k };
        return `${n} ${R.POOLS[r.pool].name} back.`;
      });
      if (el.dataset.dlg) d.close();
    },
    "did-off": () => { ui.did = null; d.draw(); },
    skill: (el) => { gather("perm"); ui.skill = ui.skill === el.dataset.s && !d.isOpen("perms-edit") ? "" : el.dataset.s; d.draw(); },
    // Change and Done on the skills: the same place, for writing under them.
    flip: (el) => { gather("perm"); d.fold(el.dataset.k); d.draw(); },
    "power-look": (el) => { ui.look = ui.look === el.dataset.p ? "" : el.dataset.p; d.draw(); if (ui.look) document.getElementById("sh-look")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); },
    "power-tab": (el) => { ui.power = el.dataset.p; d.draw(); },
    panel: (el) => d.panels.flip(el.dataset.k),
    book: (el) => { ui.book = el.dataset.k; d.draw(); },
    "panels-reset": () => d.panels.reset(),
    pic: (el) => open({ kind: "pic", k: el.dataset.k, at: 50 }),
    "pic-keep"() { const g = G(); if (d.setPic(g.k, g.pic)) d.close(); },
    "pic-off"() { const g = G(); if (!twice("pic")) return; d.setPic(g.k, ""); d.close(); },
    growth: (el) => change("changing your growth points", (z) => { z.growth = Math.max(0, z.growth + by(el)); done(z, "points"); }, { say: false }),
    falls: (el) => change("the mountains your crew’s brought down", (z) => { const was = R.ceilingOf(z); z.falls = R.clamp(z.falls + by(el), 0, R.CEILINGS.length - 1); return by(el) > 0 && R.ceilingOf(z) > was ? `A mountain’s down. Your skills can go to ${R.ceilingOf(z)} now.` : null; }, { say: "own" }),
    "ability-host"(el) {
      const x = R.powerOf(el.dataset.p).menu.find((m) => m.key === el.dataset.a);
      change(`using ${x.name}`, (z) => { if (z.play.summons < x.host) return ""; z.play.summons -= x.host; tellUse(z, x); return `You’ve used ${z.names[x.key] || x.name}, for ${x.host} summons.`; });
    },
    "after-off": () => change("your Rage ending", (z) => { z.play.after = ""; }, { say: false }),
    scene: () => change("starting a new scene", (z) => { const went = z.play.summons; R.newScene(z); R.tell(z, "", { k: "scene" }); return `A new scene. Your once-a-scene moves are back${went ? `, and your ${plural(went, "summon")} ${went === 1 ? "has" : "have"} gone` : ""}.`; }),
    session: () => change("starting a new session", (z) => { R.newSession(z); R.tell(z, new Date().toLocaleDateString("en-NZ", { weekday: "long", day: "numeric", month: "long" }), { k: "session" }); return `A new session. You’ve got your Aura${z.bonds.length ? ", and every bond’s calls are back" : ""}.`; }),
    rest: () => open({ kind: "rest", a: {}, say: {} }),
    "rest-q"(el) {
      const { k } = el.dataset;
      const i = Number(el.dataset.i);
      // One question each at a rest.
      G().a = G().a[k] === i ? {} : { [k]: i };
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
      const armour = el.dataset.armour ?? "";
      if (el.dataset.shield) return takeHit({ k, n: 0, shield: true });
      const spare = z.play.pools[k] + (k === "stamina" && z.play.rage ? z.play.fury : 0);
      const choice = n > spare || (z.own?.mender?.circle.length && z.play.pools.resolve) || (z.play.traits.length && R.picksIn(z, "shifter")) || (k === "stamina" && R.hasPick(z, "berserker", "shrug-it-off"));
      // With armour on, n's what's left once it's taken its bit.
      if (choice) return open({ kind: "hit", n: Number(el.dataset.all) || n, k, armour });
      takeHit({ k, n, armour });
    },
    hit: (el) => open({ kind: "hit", n: Number(el.dataset.n) || 1, k: el.dataset.k || "stamina" }),
    "hit-n": (el) => { Object.assign(G(), { share: false, whole: null }); G().n = Math.max(0, G().n + by(el)); d.draw(); },
    "hit-k": (el) => { Object.assign(G(), { k: el.dataset.k, then: null, armour: "", shield: false }); d.draw(); },
    "hit-share": (el) => { Object.assign(G(), { whole: Number(el.dataset.all), n: Number(el.dataset.n), share: true, armour: "", shield: false }); d.draw(); },
    "burn-open": () => open({ kind: "burn" }),
    "burn-set": (el) => { G()[el.dataset.k] = el.dataset.v; d.draw(); },
    "burn-go"() {
      const g = G();
      roll.burn((z) => {
        const s = z.own.scarred;
        if (!burns(z).includes(g.way) || (g.way === "new" && R.poolMax(z, g.pool) <= nums("scarred").floor)) return false;
        z.play.once.burn = true;
        if (g.way === "new") { s.burnt[g.pool] += 1; s.scars = [...s.scars, g.place]; }
        if (g.way === "old") z.play.once["burn-again"] = true;
        if (g.way === "bond") { z.play.once["burn-a-bond"] = true; const [id, i] = g.line.split("|"); z.bonds.find((b) => b.id === id)?.yours.splice(Number(i), 1); }
        s.open = [...new Set([...s.open, g.place])];
        return true;
      });
      d.close();
    },
    // Everything on a power that's on trial: a button of its own, or a roll it
    // starts (tracks.js).
    own(el) {
      const { p, do: what } = el.dataset;
      if (["finish", "tell", "study", "deal", "ask", "clash", "hit"].includes(what) || (p === "scribe" && what === "roll")) return roll.withPower(p);
      landed(tracks.run(p, what, el));
    },
    "hit-then": (el) => { G().then = el.dataset.k; d.draw(); },
    "hit-armour": (el) => { Object.assign(G(), { armour: G().armour === el.dataset.k ? "" : el.dataset.k, shield: false }); d.draw(); },
    "hit-shield": () => { Object.assign(G(), { shield: !G().shield, armour: "", lose: null, soak: 0 }); d.draw(); },
    "hit-soak"(el) {
      const g = G();
      const t = d.sheet().play.traits.find((x) => x.id === el.dataset.id);
      Object.assign(g, g.lose === el.dataset.id || !t ? { lose: null, soak: 0 } : { lose: t.id, soak: R.soakOf(d.sheet(), t), shield: false });
      d.draw();
    },
    "hit-shrug"(el) {
      const g = G();
      const n = hitLeft(d.sheet(), g);
      const plate = Boolean(plateFor(d.sheet(), g));
      change("shrugging it off", (z) => { if (el.dataset.w === "fury" ? !R.spendFury(z, n) : !R.pay(z, "stamina", n)) return ""; if (plate) z.play.once[goneFor(g.k)] = true; if (g.lose) R.dropTraits(z, (t) => t.id === g.lose); const lost = `${n} ${el.dataset.w === "fury" ? "Fury" : "Stamina"}`; if (!roll.took(z, `${lost} to shrug it off`)) R.tell(z, "I take a hit and shrug it off.", { n: `Paid ${lost}` }); return `Shrugged off for ${lost}.`; });
      d.close();
    },
    "hit-go"() {
      const g = G();
      takeHit({ k: g.k, n: hitLeft(d.sheet(), g), then: g.then, lose: g.lose, armour: plateFor(d.sheet(), g)?.key ?? "", shield: Boolean(g.shield && shieldFor(d.sheet(), g)) });
      d.close();
    },

    aura: () => open({ kind: "aura" }),
    // One tap and it's rolled. Tapped again with the card up, it goes again.
    d20() {
      const n = 1 + Math.floor(d.random() * 20);
      const g = d.dlg()?.kind === "d20" ? d.dlg() : null;
      if (g) { Object.assign(g, { past: [g.n, ...g.past].slice(0, 5), n, spin: true }); d.redraw(); g.spin = false; }
      else { const fresh = { kind: "d20", n, past: [], spin: true }; open(fresh); fresh.spin = false; }
    },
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
        if (tracks.AURA[k] && z.own[k]) return tracks.AURA[k](z);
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
        return `${b.name}’s out${free ? "" : `, for ${R.boundCost(b.ch)} summons`}. It works like a skill of ${b.ch}.`;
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
      change("reabsorbing a trait", (z) => { const t = z.play.traits.find((x) => x.id === el.dataset.id); if (!t || z.play.once.reabsorb) return ""; z.play.once.reabsorb = true; R.dropTraits(z, (x) => x === t, { back: true }); return `Back in. ${t.cost} ${R.POOLS[R.traitPool[t.kind]].name}, the trait point and your action.`; });
      d.close();
    },
    "trait-drop"(el) {
      change("dropping a trait", (z) => { const t = z.play.traits.find((x) => x.id === el.dataset.id); R.dropTraits(z, (x) => x === t); return t ? `${t.t}, gone.` : ""; });
      d.close();
    },
    copy: (el) => change("your copy", (z) => { z.play.copy[el.dataset.k] = Math.max(0, z.play.copy[el.dataset.k] + by(el)); if (R.POOL_KEYS.every((k) => !z.play.copy[k])) { z.play.copy = null; return "All its pools are on 0, so your copy’s gone."; } return null; }, { say: "own" }),
    "copy-off": () => change("your copy going", (z) => { z.play.copy = null; }, { say: false }),

    "power-add"(el) {
      const r = R.powerOf(el.dataset.p);
      change(`taking the ${r.name.toLowerCase()}`, (z) => { if (z.powers.some((p) => p.key === r.key)) return ""; z.powers.push({ key: r.key, picks: [], under: {} }); done(z, "power"); ui.power = r.key; return ""; }, { say: false });
      // The list shuts, so the new power's at the top of the tab.
      ui.look = "";
      if (d.isOpen("more-powers")) { d.fold("more-powers"); d.draw(); }
      scrollTo(0, 0);
      open({ kind: "picks", p: r.key });
    },
    "power-drop"(el) {
      if (!twice(`drop-${el.dataset.p}`)) return;
      change("taking a power off", (z) => { if (el.dataset.p === "shifter") R.dropTraits(z, () => true); const was = maxes(z); z.powers = z.powers.filter((p) => p.key !== el.dataset.p); refit(z, was); return `The ${R.powerOf(el.dataset.p).name.toLowerCase()}’s off your sheet.`; });
    },
    picks: (el) => open({ kind: "picks", p: el.dataset.p }),
    pick(el) {
      change("changing your picks", (z) => {
        const p = R.powerIn(z, el.dataset.p);
        if (!p) return "";
        const was = maxes(z);
        const on = p.picks.includes(el.dataset.a);
        const x = R.powerOf(p.key).menu.find((m) => m.key === el.dataset.a);
        const s = R.isFull(z, x.skill) ? R.SKILL_KEYS.find((k) => !R.isFull(z, k)) : x.skill;
        if (!on && !s) return `Every skill’s full. ${fullSay(z).replace("It’s full. ", "")}`;
        const paid = on ? "" : spend(z);
        p.picks = on ? p.picks.filter((k) => k !== x.key) : [...p.picks, x.key];
        p.under = { ...p.under };
        if (on) delete p.under[x.key];
        else p.under[x.key] = s;
        refit(z, was);
        if (p.picks.length) done(z, "picks");
        const u = R.powerOf(p.key).unlocks.find((x) => x.at === p.picks.length);
        return on ? null : [u ? `Unlocked: ${u.name}.` : "", paid].filter(Boolean).join(" ") || null;
      }, { say: "own" });
    },
    ability: (el) => open({ kind: "ability", p: el.dataset.p, a: el.dataset.a, n: 1 }),
    "ability-n": (el) => { G().n = Math.max(1, G().n + by(el)); d.draw(); },
    "ability-go"(el) {
      const g = G();
      const x = R.powerOf(g.p).menu.find((m) => m.key === g.a);
      if (R.powerOf(g.p).trial) {
        const { pool, n, take } = priceOf(x, g.n);
        const { w } = el.dataset;
        change(`using ${x.name}`, (z) => {
          if (take && holding(z, g.p, take.k) < take.n) return "";
          if (pool && !(pool === "any" ? R.pay(z, w, n) : R.pay(z, pool, n, w))) return "";
          if (take) takeOwn(z, g.p, take.k, take.n);
          if (x.once) z.play.once[R.onceKey(x)] = true;
          if (x.gives) R.heal(z, w, x.gives);
          if (x.holds) z.own.scribe.lines.push({ on: "", when: x.holds[0], then: x.holds[1], n });
          tellUse(z, x);
          return tracks.USED[x.key]?.(z) || `You’ve used ${z.names[x.key] || x.name}.`;
        });
        return d.close();
      }
      const n = x.per ? g.n : Object.values(x.pay)[0];
      const pool = x.per ? x.payIn : Object.keys(x.pay)[0];
      change(`using ${x.name}`, (z) => {
        const w = el.dataset.w;
        if (w === "fury" ? !R.spendFury(z, n) : !R.pay(z, pool === "either" ? "stamina" : pool, n, w)) return "";
        if (x.once) z.play.once[x.once] = true;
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
      change("flipping a line", (z) => { const b = z.bonds.find((x) => x.id === g.id); const [t] = b?.[g.side].splice(g.i, 1) ?? []; if (!t) return ""; const to = g.side === "yours" ? "theirs" : "yours"; b[to].push(t); return `It’s ${to === "yours" ? "yours to call on" : "theirs to use"} now.`; });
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
    "item-broken"() { const { i } = G(); change("what’s broken", (z) => { const x = z.items[i]; if (!x) return ""; if (x.broken) delete x.broken; else x.broken = true; return x.broken ? "It’s no use till it’s mended." : "Good as new."; }); d.close(); },
    "item-used"() { const { i } = G(); change("using something up", (z) => { const [x] = z.items.splice(i, 1); return x ? `${x.t}, used up. You can get another at a rest, if someone’s selling.` : ""; }); d.close(); },
    "gear-pick": (el) => open({ kind: "gear", i: el.dataset.i == null ? -1 : Number(el.dataset.i) }),
    "gear-blank": () => change("leaving one blank", (z) => { z.items.push(blankItem()); }, { say: false }),
    "gear-take"(el) {
      const { i } = G();
      const g = gearNamed(el.dataset.k);
      const filling = i >= 0 && isBlank(d.sheet().items[i] ?? {});
      if (!g || (!filling && d.sheet().items.some((x) => gearOf(x) === g)) || (!filling && full(d.sheet().items.length, R.MOST.items))) return;
      change(filling ? "filling in a blank" : "carrying something new", (z) => { const x = { t: g.name, note: "", w: g.key }; if (filling) z.items[i] = x; else z.items.push(x); return filling ? "You’ve had it all along." : ""; }, filling ? {} : { say: false });
      if (filling) d.close();
    },
    "item-off"() { const { i } = G(); change("taking something off", (z) => { const [x] = z.items.splice(i, 1); return x ? `${x.t}, off your sheet.` : ""; }); d.close(); },
    perm: (el) => open({ kind: "perm", s: el.dataset.s, i: Number(el.dataset.i) }),
    "perm-off"() { const g = G(); change("taking a permission off", (z) => { const was = maxes(z); z.perms[g.s].splice(g.i, 1); refit(z, was); return "It’s off your sheet."; }); d.close(); },
    step(el) { ui.step = Number(el.dataset.k); ui.sure = ""; d.draw(); scrollTo(0, 0); },
  };
  // Words typed into the grow card live through a redraw of it.
  const keepWords = () => {
    const f = document.querySelector('[data-form="grow"]');
    if (f) Object.assign(G(), { t: f.elements.t.value, skill: f.elements.skill.value });
  };
  // Everything new costs 1 growth point. Someone with none written down can
  // still add it, since plenty of tables will keep count out loud.
  function spend(z) {
    if (!z.growth) return "";
    z.growth -= 1;
    return `1 growth point spent, ${z.growth} left.`;
  }
  const maxes = (z) => Object.fromEntries(R.POOL_KEYS.map((k) => [k, R.poolMax(z, k)]));
  // A pool that's got bigger is that much fuller, and one that's got smaller is
  // that much emptier. What's spent stays spent, so moving something off a
  // skill and back again gets nobody a free point.
  function refit(z, was) {
    for (const k of R.POOL_KEYS) {
      const max = R.poolMax(z, k);
      z.play.pools[k] = R.clamp(z.play.pools[k] + max - was[k], 0, max);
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
      const max = R.clamp(f.get("max") || 2 * f.get("ch"), 1, 999);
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
        if (g.a === "adapt") {
          if (z.play.once.adapt || R.pointsUsed(z) >= R.traitPoints(z) || !R.text(o.t)) return "";
          z.play.once.adapt = true;
          R.addTrait(z, { id: R.newId(), t: R.text(o.t, 120), skill: o.skill, kind: o.kind, pts: 1, cost: 0 });
          grew(z, `I grow ${lower(R.text(o.t, 120))} as it hits me.`, o.skill);
          ok = true;
          return "Grown, free. It resists what just hit you.";
        }
        if (g.a === "enlarge-and-shrink") {
          if (R.pointsUsed(z) >= R.traitPoints(z) || !R.text(o.t) || !R.pay(z, "stamina", g.size)) return "";
          R.addTrait(z, { id: R.newId(), t: R.text(o.t, 120), skill: o.skill, kind: "body", pts: 1, cost: g.size, size: true });
          grew(z, `I change size: ${lower(R.text(o.t, 120))}.`, o.skill);
          ok = true;
          return `${R.text(o.t, 120)}, for ${g.size} Stamina.`;
        }
        if (g.a === "mimic" && !R.canPay(z, "focus", 1)) return "";
        const t = R.growTrait(z, { ...o, how: g.how, away: g.a === "graft" });
        if (!t) return "";
        if (g.a === "mimic") R.pay(z, "focus", 1);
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
      const did = R.text(f.get("t"), 300);
      change("writing that down", (z) => { R.tell(z, said(did) ? end(said(did)) : k === "vice" ? "I lose something to it." : "I go after what I want.", { n: `${k === "vice" ? "Vice" : "Aspiration"}: ${bare(z[k])}` }); }, { say: false });
      d.close();
    },
    did(f) {
      const t = R.text(f.get("t"), 300);
      const id = ui.did?.id;
      ui.did = null;
      if (t) change("writing that in", (z) => { const x = z.story.find((q) => q.id === id); if (x) Object.assign(x, { t: end(said(t)) || x.t, own: true }); }, { say: false });
      else d.draw();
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
    own(f, el) { landed(tracks.run(el.dataset.p, el.dataset.do, el, f)); },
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
      if (t) change("changing something you carry", (z) => { const was = z.items[i]; if (was) z.items[i] = { t, note: R.text(f.get("note"), 600), ...(f.get("w") ? { w: String(f.get("w")) } : {}), ...(was.broken ? { broken: true } : {}) }; }, { say: false });
      d.close();
    },
    perm(f, el) {
      const t = asPerm(R.text(f.get("t"), 190));
      if (t && !full(d.sheet().perms[el.dataset.s].length, R.MOST.perms)) change("a new permission", (z) => { if (R.isFull(z, el.dataset.s)) return ""; const was = maxes(z); const paid = spend(z); z.perms[el.dataset.s].push(t); refit(z, was); return paid; }, { say: "own" });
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
    mine: (z, v, el) => { const was = maxes(z); tracks.set(z, v, el.dataset); refit(z, was); },
    concept: (z, v) => { z.concept = R.text(v); },
    about: (z, v) => { z.about = R.text(v, 300); },
    aspiration: (z, v) => { z.aspiration = R.text(v, 300); if (z.aspiration && z.vice) done(z, "drives"); },
    under: (z, v, el) => { const p = R.powerIn(z, el.dataset.p); if (!p?.picks.includes(el.dataset.k) || !R.SKILLS[v] || R.isFull(z, v)) return; const was = maxes(z); p.under[el.dataset.k] = v; done(z, "under"); refit(z, was); },
    vice: (z, v) => { z.vice = R.text(v, 300); if (z.vice) { done(z, "vice"); if (z.aspiration) done(z, "drives"); } },
    notes: (z, v) => { z.notes = String(v).slice(0, R.MOST.notes); },
    own: (z, v, el) => { const t = R.text(v, 60); if (t) z.names[el.dataset.k] = t; else delete z.names[el.dataset.k]; },
    host: (z, v) => { const t = R.text(v, 60); if (t) z.names.host = t; else delete z.names.host; },
    number: (z, v) => { const p = R.powerIn(z, "oracle"); if (p) p.number = R.clamp(v, 0, 19); },
    trueName: (z, v) => { const p = R.powerIn(z, "summoner"); if (p) p.trueName = R.text(v, 80); },
    signature: (z, v) => { const p = R.powerIn(z, "summoner"); if (p) p.signature = R.text(v, 300); },
    linked: (z, v, el) => { const l = [0, 1, 2].map((i) => z.play.linked[i] ?? ""); l[Number(el.dataset.i)] = R.text(v, 60); z.play.linked = l; },
  };

  // Something a power on trial does that takes something off them as well.
  const landed = (out) => { if (out?.hit) open({ kind: "hit", n: out.hit, k: "stamina" }); };
  // An ability in the story: what it looked like, with its name underneath.
  const tellUse = (z, x, by = "") => { const name = z.names[x.key] || x.name; R.tell(z, x.did ?? (by ? `I spend my Aura on ${name}.` : `I use ${name}.`), x.did ? { n: by ? `Aura, ${name}` : name } : {}); };
  // Everything typed into the boxes on this screen and not added yet.
  function gather(only = "") {
    const all = [...document.querySelectorAll(`#app form:is(${(only ? [only] : ["perm", "item", "bond-new", "tell"]).map((k) => `[data-form="${k}"]`).join()})`)].filter((f) => f.checkValidity() && String(f.elements.t.value).trim()).map((f) => [f, new FormData(f)]);
    for (const [f] of all) f.reset();
    for (const [f, got] of all) FORM[f.dataset.form](got, f);
  }
  // A picture they've picked, opened and cut to shape on this phone.
  async function setFile(file) {
    const g = G();
    if (g?.kind !== "pic" || !file) return;
    Object.assign(g, { busy: true, why: "" });
    d.redraw();
    const src = await openPic(file);
    if (G() !== g) return;
    g.busy = false;
    if (src.why) g.why = src.why;
    else { g.src = src; g.at = startAt(src, g.k); g.pic = makePic(src, g.k, g.at); }
    d.redraw();
  }
  // Sliding it about only changes the picture, so the slider keeps its finger.
  function frame(v, box) {
    const g = G();
    if (!g?.src) return;
    g.at = R.clamp(v, 0, 100);
    g.pic = makePic(g.src, g.k, g.at);
    const img = box.querySelector("[data-preview] img");
    if (img) img.src = g.pic;
  }
  Object.assign(ACT, roll.ACT);
  Object.assign(FORM, roll.FORM);
  return { view, body, makeView, dialog, ACT, FORM, FIELD, top, pools, drives, can, bondLines, storyList, oldCard, abilities, tipOf, roll, gather, reset() { ui.sure = ""; }, setFile, frame, sure: twice, restart() { Object.assign(ui, { step: 0, did: null, skill: "", power: "", book: "" }); }, step: () => ui.step, story() { ui.book = ""; } };
}
