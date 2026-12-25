// What each of the powers on trial is keeping, drawn at the top of its part of
// the Powers tab, and every tap on it. What's kept is in own.js and the rules'
// words and numbers are in powers/. What a power does on a roll is blows.js.
//
// DRAW has one for each power. DO has what its buttons do, by the name on the
// button (data-do), and each one gets the sheet, the button and a few helpers.
// What it gives back is what the sheet says about it: nothing at all when it
// couldn't be done, or { say, hit } when it takes something off them as well.
import * as O from "./own.js";
import * as R from "./rules.js";
import { md } from "./md.js";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const PLACE_GIFT = { eyes: "see anything living", mouth: "swallow flame, smoke, poison or sound", hands: "reach through anything that isn’t alive", chest: "choose which pool each hit comes off", back: "two extra arms", legs: "you weigh nothing" };
const LOCK_NAME = Object.fromEntries(O.LOCKS);
const HIDES = ["always", "cant", "needs", "hiding"];
const SAYS = { always: "It always…", cant: "It can’t…", needs: "It needs…", hiding: "It’s hiding…" };
// What a line in the lists they write comes with, so an empty one still draws.
const row = (o) => ({ id: R.newId(), ...o });
// The dose and the shape, off the Brewer's own page.
const BREWS = { "pair small": "Numb", "pair big": "Venom", "run small": "Quick smoke", "run big": "Choke", "three small": "Strange blood", "three big": "Rush" };
const SHAPE = { pair: "a pair", run: "a run", three: "a set of the same" };

export function makeTracks({ d, act, btn, step, fold, esc, tipOf }) {
  // What's half done and isn't on the sheet: dice picked out of a handful, a
  // song being put in order. It's a character's own, so another one starts again.
  let s = {};
  const mine = () => { const id = d.id(); if (s.id !== id) s = { id, pot: [], many: 0, dose: "", song: [], pay: {} }; return s; };

  const b = (p, what, label, more = {}, cls = "", off = false) => btn(label, "own", { p, do: what, ...more }, cls, off);
  const chip = (p, what, label, on, more = {}, off = false) => `<button type="button" ${act("own", { p, do: what, ...more })} aria-pressed="${on}"${off ? " disabled" : ""}>${label}</button>`;
  const chips = (say, all) => `<div class="sh-chips" role="group" aria-label="${esc(say)}">${all.join("")}</div>`;
  const big = (n, most, label, right = "") => `<div class="sh-track"><div><span class="big">${n}${most == null ? "" : `<small>/${most}</small>`}</span> ${label}</div>${right}</div>`;
  const row1 = (...x) => { const all = x.filter(Boolean).join(""); return all ? `<div class="sh-row">${all}</div>` : ""; };
  const hint = (t) => `<p class="sh-hint">${t}</p>`;
  const warn = (t, more = "") => `<div class="sh-warn"><p>${t}</p>${more}</div>`;
  const list = (rows, none = "") => (rows.length ? `<ul class="sh-list">${rows.join("")}</ul>` : none ? hint(none) : "");
  const li = (name, small, right = "") => `<li><div>${name}${small ? `<small>${small}</small>` : ""}</div>${right ? `<div class="sh-row">${right}</div>` : ""}</li>`;
  const add = (p, what, eg, label, { more = "", button = "Add", extra = "" } = {}) => `<form class="sh-add" data-form="own" data-p="${p}" data-do="${what}"><input name="t" maxlength="200" autocomplete="off" required aria-label="${esc(label)}" placeholder="${esc(eg)}">${more}${extra || `<button class="button">${button}</button>`}</form>`;
  const field = (k, label, value, { i = "", max = 200, eg = "", small = "" } = {}) => `<label class="sh-f">${label}${small ? ` <small>${small}</small>` : ""}<input data-in="mine" data-k="${k}" data-i="${i}" maxlength="${max}" autocomplete="off" value="${esc(value)}"${eg ? ` placeholder="${esc(eg)}"` : ""}></label>`;
  const has = (z, p, k) => R.hasPick(z, p, k);
  const at = (z, p, n) => R.unlocked(z, p, n);
  const can = (z, pool, n) => R.canPay(z, pool, n);
  const used = (z, k) => Boolean(z.play.once[k]);
  // A move an unlock gives them once a scene or once a session.
  const once = (z, p, k, label, when = "scene", off = false) => b(p, "once", used(z, k) ? `${label} (done this ${when})` : label, { k }, "", used(z, k) || off);

  const DRAW = {
    blade(z) {
      const o = z.own.blade;
      const most = O.techMost(z);
      const inIt = (t) => o.chain.some((c) => c.t === t.t);
      return `${big(o.chain.length, null, `${o.chain.length === 1 ? "link" : "links"} in your chain`, b("blade", "finish", "Call a finisher", {}, "primary", !o.chain.length))}
        ${o.techs.length ? hint("Use a technique on a roll and it links by itself if it works. Tap one here to add it or take it out by hand.") : ""}
        ${list(o.techs.map((t) => li(`<b>${esc(t.t)}</b>`, esc(t.how), `${chip("blade", "link", inIt(t) ? "In the chain" : "Link it", inIt(t), { i: t.id }).replace("<button", '<button class="button"')}${b("blade", "tech-off", "Drop it", { i: t.id }, "is-quiet")}`)), `Write ${R.picksIn(z, "blade") > 1 ? "your" : "4"} techniques to start with.`)}
        ${o.techs.length < most ? `${hint(`You’ve got room for ${plural(most - o.techs.length, "more technique")}.`)}<form class="sh-form2" data-form="own" data-p="blade" data-do="tech"><label class="sh-f">Its name<input name="t" maxlength="60" autocomplete="off" required placeholder="Low Door"></label><label class="sh-f">How it moves you, them or what they’re holding<input name="how" maxlength="200" autocomplete="off" placeholder="I slide in behind them"></label><div class="sh-row"><button class="button">Add it</button></div></form>` : o.techs.length > most ? warn(`That’s ${plural(o.techs.length - most, "technique")} more than you’ve got room for.`) : ""}
        ${has(z, "blade", "whatevers-here") ? add("blade", "grab", "A soup pot", "Something you’ve grabbed", { button: "Grab it, and link it" }) : ""}
        ${o.chain.some((c) => !o.techs.some((t) => t.t === c.t)) ? hint(`Also in the chain: ${o.chain.filter((c) => !o.techs.some((t) => t.t === c.t)).map((c) => esc(c.t)).join(", ")}.`) : ""}
        ${row1(o.chain.length ? b("blade", "break", "It’s broken") : "")}
        ${has(z, "blade", "take-a-student") ? field("blade.student", "Your student", o.student, { max: 120, eg: "Who, and which technique" }) : ""}`;
    },
    bulwark(z) {
      const o = z.own.bulwark;
      const now = O.weightNow(z);
      const most = O.carryMost(z);
      const top = [...o.blows].sort((x, y) => y.w - x.w)[0];
      const act1 = (x) => `${has(z, "bulwark", "straight-back") ? b("bulwark", "back", "Straight back, 1 Stamina", { i: x.id }, "", !can(z, "stamina", 1)) : ""}${has(z, "bulwark", "hand-it-on") ? b("bulwark", "hand", "Hand it on, 1 Stamina", { i: x.id }, "", !can(z, "stamina", 1)) : ""}${has(z, "bulwark", "save-it-for-later") ? chip("bulwark", "keep", x.kept ? "Keeping it" : "Keep it", x.kept, { i: x.id }).replace("<button", '<button class="button"') : ""}${b("bulwark", "off", "It’s gone", { i: x.id })}`;
      return `${big(now, most, "weight carried")}
        ${now > most && top ? warn(`<b>That’s too much to carry.</b> ${esc(top.t)} gets loose and lands on you.`, row1(b("bulwark", "loose", `Take ${top.w}`, {}, "primary"))) : ""}
        ${list(o.blows.map((x) => `<li class="sh-abil"><h3>${esc(x.t)}</h3><div class="sh-line"><div>Weight</div>${step(x.w, "own", { p: "bulwark", do: "weigh", i: x.id }, { hi: 20, name: `What ${x.t} weighs` })}</div><div class="sh-row">${act1(x)}</div></li>`), "You’re not carrying any blows. Stop one with Endure, and catching it’s on the roll.")}
        <form class="sh-add" data-form="own" data-p="bulwark" data-do="caught"><input name="t" maxlength="120" autocomplete="off" required aria-label="A blow you’ve caught" placeholder="A club to the ribs"><input name="n" type="number" inputmode="numeric" min="1" max="20" class="is-num" required aria-label="The challenge it came from" placeholder="Challenge"><button class="button">Caught it</button></form>`;
    },
    gatherer(z) {
      const o = z.own.gatherer;
      const st = mine();
      const N = O.nums("gatherer");
      const safe = O.steady(z);
      return `${big(o.pile.length, null, `${o.pile.length === 1 ? "die" : "dice"} in your pile`, b("gatherer", "gather", `Gather ${N.gather}`, { n: 0 }, "primary", o.burst))}
        ${o.pile.length ? `<p class="sh-pile" aria-label="Your pile: ${o.pile.map((x) => x || "not rolled").join(", ")}">${o.pile.map((x, i) => `<i class="${i < safe ? "is-steady" : ""}${x === 6 ? " is-six" : ""}">${x || "·"}</i>`).join("")}</p>${hint(`${safe === 1 ? "The gold one’s steady, so its" : `The ${safe} gold ones are steady, so their`} 1s don’t count.`)}` : ""}
        ${o.burst ? warn("<b>Three 1s, so it bursts.</b> Everyone in close range takes 2, friends and you included.", row1(b("gatherer", "burst", "Let it burst", {}, "primary"), has(z, "gatherer", "clamp-down") ? b("gatherer", "clamp", "Clamp down, 2 Resolve", {}, "", !can(z, "resolve", 2)) : "", at(z, "gatherer", 9) ? b("gatherer", "ride", used(z, "ride-it") ? "Ride it (done this scene)" : "Ride it", {}, "", used(z, "ride-it")) : "")) : row1(
          b("gatherer", "gather", `Gather ${N.gather + N.push}, 1 Stamina`, { n: 1 }, "", !can(z, "stamina", 1)),
          o.pile.length ? b("gatherer", "hold", "Hold it, and roll it") : "",
          o.pile.length && at(z, "gatherer", 5) ? b("gatherer", "hold", `Hold it and do something else, ${N.moving} more dice`, { n: N.moving }) : "",
          o.pile.length && at(z, "gatherer", 9) ? b("gatherer", "ride", used(z, "ride-it") ? "Ride it (done this scene)" : "Burst it on purpose", {}, "", used(z, "ride-it")) : "")}
        ${at(z, "gatherer", 3) && !o.burst ? `<div class="sh-line"><div><span>Friends lending a die<small>Each pays 1 from any pool when you gather</small></span></div>${step(st.many, "own", { p: "gatherer", do: "many" }, { hi: 12, name: "Friends lending a die" })}</div>` : ""}
        ${o.pile.length ? `<div class="sh-line"><div>Move it by hand</div>${step(o.pile.length, "own", { p: "gatherer", do: "dice" }, { hi: 60, name: "Dice in your pile" })}</div>` : ""}
        ${o.pile.length && !o.burst ? `${hint("Letting go’s on the roll, once your d20’s landed.")}<details class="sh-more" data-open="pile-own"${d.isOpen("pile-own") ? " open" : ""}><summary>Roll your own dice</summary>${add("gatherer", "real", "2 3 3 6 1", `What your dice came up, with your steady ${safe === 1 ? "one" : "ones"} first`, { button: "That’s the roll" })}${hint(`Type your steady ${safe === 1 ? "one" : `${safe}`} first.`)}</details>` : ""}
        ${has(z, "gatherer", "pack-it-away") ? row1(o.packed ? b("gatherer", "unpack", `Break it open, ${N.packed} dice`) : b("gatherer", "pack", `Pack ${N.packed} dice away, in downtime`)) : ""}`;
    },
    packmate(z) {
      const o = z.own.packmate;
      const hits = O.beastHits(z);
      const name = o.name || "Your beast";
      return `${big(hits, O.beastMost(z), `hits on ${esc(o.name || "your beast")}`, step(hits, "own", { p: "packmate", do: "hits" }, { hi: O.beastMost(z), name: `${name}’s hits` }))}
        ${hits ? "" : warn(`<b>${esc(name)}’s down.</b>`, row1(b("packmate", "up", used(z, "beast-up") ? "You’ve got it up once this scene" : "Get it up, your action and 2 Stamina", {}, "", used(z, "beast-up") || !can(z, "stamina", 2))))}
        ${row1(o.linked ? b("packmate", "unlink", "You’re linked. Let go") : b("packmate", "linked", "Link up, 1 Resolve", {}, "primary", !can(z, "resolve", 1)))}
        ${o.linked ? hint("Every roll’s 2 d20s now. You pick who gets which once they’ve landed.") : ""}
        ${field("packmate.name", "Its name", o.name, { max: 60, eg: "Moss, a wolf" })}${field("packmate.temper", "Its temper, in a line", o.temper, { eg: "Never lets a thing run" })}
        ${has(z, "packmate", "clever-paws") ? `<h3 class="sh-row">Clever paws</h3>${o.paws.length ? list(o.paws.map((x) => li(esc(x.t), "", b("packmate", "paw-off", "Change it", { i: x.id })))) : ""}${o.paws.length < 3 ? add("packmate", "paw", "Untie a knot", "Something no animal should be able to do") : ""}` : ""}`;
    },
    scarred(z) {
      const o = z.own.scarred;
      const free = R.picksIn(z, "scarred") - R.POOL_KEYS.reduce((n, k) => n + o.raised[k], 0);
      const now = O.scarsNow(z);
      const cover = O.coverNow(z);
      const open = O.openNow(z);
      if (!o.scars.length) return `<h3>Where’s your scar?</h3>${hint("You start with one. It’s for good, so pick the gift you want.")}${list(O.PLACES.map((p) => li(`<b>${cap(p)}</b>`, cap(PLACE_GIFT[p]), b("scarred", "scar", "Here", { k: p }))))}`;
      const clear = O.PLACES.filter((p) => !o.scars.includes(p));
      return `${big(open.length, null, `${open.length === 1 ? "scar" : "scars"} open`, open.length ? b("scarred", "shut", "Shut them all") : "")}
        ${open.length ? hint(`Every hit on you does ${O.hurtMore(z)} more, and the sheet adds it for you.${O.cutsBoth(z) ? ` Yours do ${O.cutsBoth(z)} more too.` : ""}`) : ""}
        ${o.black ? warn("<b>You’re all black.</b> You’ve got every gift till the end of next round.", row1(b("scarred", "black-off", "It’s over"))) : ""}
        ${list(now.map((p) => li(`<b>${cap(p)}</b>`, `${cap(PLACE_GIFT[p])}${p === cover ? ". Covered, so it’s always on" : p === o.to && p !== o.from && o.from ? `. It’s slid there from your ${o.from}` : ""}`, p === cover || o.black ? "" : chip("scarred", "open", open.includes(p) ? "Open" : "Open it", open.includes(p), { k: p }).replace("<button", '<button class="button"'))))}
        ${free > 0 ? `<div class="sh-warn"><p>${free === 1 ? "Your pick raises a pool" : `Your picks raise pools ${free} times`} by 1. Which?</p><div class="sh-row">${R.POOL_KEYS.map((k) => b("scarred", "raise", R.POOLS[k].name, { k })).join("")}</div></div>` : ""}
        ${hint(`${used(z, "burn") ? "You’ve burnt a piece of your soul this scene." : "Burning a piece of your soul’s on the roll, once it’s landed."} ${clear.length ? `You’ve got ${plural(clear.length, "clear place")} left.` : "There’s nowhere clear left."}`)}
        ${has(z, "scarred", "wandering-scar") && clear.length && !o.from ? `<h3 class="sh-row">Slide a scar, 1 from any pool</h3><div class="sh-add"><select name="from" id="sh-slide-from" aria-label="Which scar">${o.scars.map((p) => `<option value="${p}">${cap(p)}</option>`).join("")}</select><select name="to" id="sh-slide-to" aria-label="Where to">${clear.map((p) => `<option value="${p}">to your ${p}</option>`).join("")}</select></div><div class="sh-row">${R.POOL_KEYS.map((k) => b("scarred", "slide", `1 ${R.POOLS[k].name}`, { k }, "", !can(z, k, 1))).join("")}</div>` : ""}
        ${at(z, "scarred", 7) ? `<h3 class="sh-row">The one you cover</h3>${chips("The scar you cover", o.scars.map((p) => chip("scarred", "cover", cap(p), o.cover === p, { k: p })))}` : ""}
        ${has(z, "scarred", "deep-pocket") ? field("scarred.pocket", "In your deep pocket", o.pocket, { max: 120, eg: "The duke’s ledger" }) : ""}
        ${fold("scars-fix", "Put it right by hand", "", `${hint("If a scar or a burn went on by mistake, or a rewind took one back.")}${chips("Your scars", O.PLACES.map((p) => chip("scarred", "scar", cap(p), o.scars.includes(p), { k: p })))}${R.POOL_KEYS.map((k) => `<div class="sh-line"><div>${R.POOLS[k].name} burnt</div>${step(o.burnt[k], "own", { p: "scarred", do: "burnt", k }, { hi: 20, name: `${R.POOLS[k].name} burnt` })}</div><div class="sh-line"><div>${R.POOLS[k].name} raised</div>${step(o.raised[k], "own", { p: "scarred", do: "raise", k }, { hi: o.raised[k] + Math.max(0, free), name: `${R.POOLS[k].name} raised` })}</div>`).join("")}`, false)}`;
    },
    shade(z) {
      const o = z.own.shade;
      const spare = O.spares(z);
      const most = O.nums("shade").most;
      return `${big(o.moments, null, `${o.moments === 1 ? "moment" : "moments"} ${o.gone ? "while you’re gone" : "held"}`, o.gone ? b("shade", "out", "Step out", {}, "primary") : "")}
        ${o.gone ? hint("Nobody can aim at you, and you can’t act or use a power till you step out.") : ""}
        ${o.gone ? "" : `<h3>Vanish at the end of your turn</h3>${row1(...Array.from({ length: most }, (_, i) => b("shade", "vanish", `${i + 1} Focus`, { n: i + 1 }, "", !can(z, "focus", i + 1))))}`}
        ${o.moments || o.gone ? row1(b("shade", "moment", o.gone && !at(z, "shade", 7) ? "Step out to spend one" : "Spend a moment", {}, "", !o.moments || (o.gone && !at(z, "shade", 7))), b("shade", "spare", spare ? `Add a spare one, ${spare} left` : "No spare ones left this session", {}, "", !spare)) : spare ? hint(`You’ve got ${plural(spare, "spare moment")} left this session, for when you step out.`) : ""}
        ${o.moments ? hint("Setting up your next blow’s on the roll, for 1 moment.") : ""}
        ${o.gone ? row1(b("shade", "found", "They found me")) : ""}
        ${at(z, "shade", 9) ? row1(once(z, "shade", "here-all-along", "I’ve been here all along", "session")) : ""}`;
    },
    quickmind(z) {
      const o = z.own.quickmind;
      const N = O.nums("quickmind");
      const blow = at(z, "quickmind", 5) ? N.blowLater : N.blow;
      const left = N.buy - o.bought;
      return `${big(o.beats, null, `${o.beats === 1 ? "beat" : "beats"} left this round`, b("quickmind", "round", "New round", {}, "primary"))}
        ${row1(b("quickmind", "beat", "Spend a beat", { n: 1 }, "", !o.beats), b("quickmind", "beat", `A blow, or anything you’d roll for, ${blow} beats`, { n: blow }, "", o.beats < blow), b("quickmind", "buy", left > 0 ? "Buy one more, 1 Focus" : "You’ve bought all you can", {}, "", left <= 0 || !can(z, "focus", 1)))}
        ${hint("When a beat helps a roll of yours, put it on the roll. For a friend’s, spend it here and they’re 1 step up.")}
        ${at(z, "quickmind", 9) ? row1(once(z, "quickmind", "whole-crew", "The whole crew moves at your speed")) : ""}
        <h3 class="sh-row">Drills</h3>${list(o.drills.map((x) => li(esc(x.t), "1 beat, once a round", `${b("quickmind", "beat", "Do it", { n: 1 }, "", !o.beats)}${b("quickmind", "drill-off", "Take it off", { i: x.id }, "is-quiet")}`)))}
        ${o.drills.length < R.picksIn(z, "quickmind") ? add("quickmind", "drill", "Pick a lock", "Something you’ve practised till it’s instant") : ""}`;
    },
    deceiver(z) {
      const o = z.own.deceiver;
      const hurts = at(z, "deceiver", 3);
      const going = o.lies.filter((l) => !l.stays);
      const each = (l) => `<li class="sh-abil">${field("deceiver.lies.t", "The lie", l.t, { i: l.id })}${field("deceiver.lies.who", "Who believes it", l.who, { i: l.id, max: 80 })}
        ${l.stays ? hint("It’s stayed, so your Focus holds 1 less while it does.") : `<div class="sh-line"><div>Steps left on it</div>${step(l.steps, "own", { p: "deceiver", do: "steps", i: l.id }, { hi: 40, name: "Steps left on this lie" })}</div>`}
        <div class="sh-row">${l.stays ? "" : l.steps ? b("deceiver", "explain", "I explained it, 1 step", { i: l.id }) : b("deceiver", "explain", "I explained it, 1 Focus", { i: l.id }, "", !can(z, "focus", 1))}${at(z, "deceiver", 9) && !l.stays ? b("deceiver", "stays", "It stays for good", { i: l.id }) : ""}${b("deceiver", "broke", l.stays ? "Let it go" : hurts && l.focus ? `It broke, ${l.focus} damage` : "It broke", { i: l.id })}</div></li>`;
      return `${big(going.length, O.nums("deceiver").lies, `${going.length === 1 ? "lie" : "lies"} standing`, b("deceiver", "tell", "Tell a lie", {}, "primary"))}
        ${going.length > O.nums("deceiver").lies ? warn("That’s more than you can keep going. Drop one.") : ""}
        ${o.fine ? hint("You’ve told yourself you’re fine, so an empty pool isn’t holding you back this scene.") : ""}
        ${list(o.lies.map(each), "Tell one from here, and what you roll stays on it.")}
        ${at(z, "deceiver", 5) && going.length > 1 ? hint("They’re a house of cards. When one breaks, take them all down.") : ""}
        <h3 class="sh-row">False names</h3>${list(o.names.map((x) => li(esc(x.t), "", b("deceiver", "blame", "Blame it on them", { i: x.id }))))}
        ${o.names.length < R.picksIn(z, "deceiver") ? add("deceiver", "name", "Old Tam", "A false name") : ""}`;
    },
    seeker(z) {
      const o = z.own.seeker;
      const most = O.fileMost(z);
      const free = at(z, "seeker", 7);
      const keys = HIDES.filter((k) => k !== "hiding" || at(z, "seeker", 5));
      const all = (f) => f.always && f.cant && f.needs;
      const one = (f) => fold(`file-${f.id}`, esc(f.who || "Somebody"), all(f) ? "all three" : `${["always", "cant", "needs"].filter((k) => f[k]).length} of 3`, `${field("seeker.files.who", "Who or what it is", f.who, { i: f.id, max: 80 })}${keys.map((k) => field(`seeker.files.${k}`, SAYS[k], f[k], { i: f.id, small: k === "hiding" ? "the GM finishes this one" : "", eg: { always: "goes for whoever’s holding the fire", cant: "stop once it’s running", needs: "its one good knee", hiding: "" }[k] })).join("")}
        <div class="sh-row">${all(f) ? b("seeker", "write", used(z, "write-it") ? "You’ve written one this scene" : `Write what it does next${free ? "" : ", 2 Focus"}`, { i: f.id }, "", used(z, "write-it") || (!free && !can(z, "focus", 2))) : ""}${b("seeker", "file-off", "Throw the file out", { i: f.id }, "is-quiet")}</div>`, false);
      return `${big(o.files.length, most, `${o.files.length === 1 ? "file" : "files"}`, b("seeker", "study", "Study something", {}, "primary"))}
        ${o.files.length > most ? warn(`You’ve got room for ${most}. Throw one out.`) : ""}
        ${o.files.map(one).join("")}
        ${add("seeker", "file", "The raider in the burnt coat", "Who or what the new file’s on", { button: "Start a file" })}
        ${hint("If somebody goes for what it needs, that’s 2 more steps, and it’s on the roll.")}
        ${has(z, "seeker", "made-for-it") ? field("seeker.made", "Made for it", o.made, { eg: "A net for the thing in the well" }) : ""}`;
    },
    broker(z) {
      const o = z.own.broker;
      const most = O.debtMost(z);
      return `${big(o.debts.length, most, o.debts.length === 1 ? "debt" : "debts", b("broker", "deal", "Make an offer", {}, "primary"))}
        ${o.debts.length > most ? warn(`You can hold ${most}. Call one in, or let one go.`) : ""}
        ${list(o.debts.map((x) => `<li class="sh-abil">${field("broker.debts.who", "Who owes you", x.who, { i: x.id, max: 80 })}${field("broker.debts.what", "What for", x.what, { i: x.id })}<div class="sh-row">${b("broker", "square", "You’re square", { i: x.id })}${has(z, "broker", "sell-the-debt") ? b("broker", "sell", "Sell it", { i: x.id }) : ""}</div></li>`))}
        ${o.debts.length < most ? `<form class="sh-form2" data-form="own" data-p="broker" data-do="owe"><label class="sh-f">Who owes you?<input name="t" maxlength="80" autocomplete="off" required placeholder="The harbourmaster"></label><label class="sh-f">What for?<input name="what" maxlength="200" autocomplete="off" placeholder="I kept their name out of it"></label><div class="sh-row"><button class="button">Write it down</button></div></form>` : ""}
        ${hint("Each pick fills one, so say who already owes you.")}`;
    },
    speaker(z) {
      const o = z.own.speaker;
      const now = O.awakeNow(z);
      const most = O.awakeMost(z);
      const each = at(z, "speaker", 7) ? 2 : 1;
      const mate = O.mateOf(z);
      return `${big(now, most, "awake", b("speaker", "ask", "Ask them", {}, "primary", !now))}
        ${now > most ? warn("That’s more than you can keep awake at once.") : ""}
        ${list([...(mate ? [li(`<b>${esc(mate)}</b>`, "Always awake")] : []), ...o.awake.map((l) => li(`<b>${esc(l.t)}</b>`, [l.whole ? "A whole place, so it counts for 3" : "", l.spirit ? "Nobody can hurt it" : "", l.grudge ? "It’s got an old grudge" : ""].filter(Boolean).join(". "), b("speaker", "gone", l.whole ? "Let it sleep" : "It’s gone", { i: l.id })))], "Nobody’s awake. What’s around you?")}
        <form class="sh-form2" data-form="own" data-p="speaker" data-do="wake"><label class="sh-f">Wake something <small>${each > 1 ? "a comma between them, and every point wakes 2" : "a comma between them, if it’s more than one"}</small><input name="t" maxlength="200" autocomplete="off" required placeholder="The floor, the back wall, the dog"></label><div class="sh-row"><button class="button" name="k" value="thing">Wake it, ${each > 1 ? "1 Focus for 2" : "1 Focus each"}</button><button class="button" name="k" value="spirit">A spirit or the dead, 1 Resolve</button>${at(z, "speaker", 5) ? '<button class="button" name="k" value="whole">A whole place, 3 Focus</button>' : ""}</div></form>
        ${has(z, "speaker", "its-coming-with-me") ? field("speaker.mate", "The one that travels with you", o.mate, { max: 80, eg: "A kettle with opinions" }) : ""}
        ${has(z, "speaker", "it-knows-the-job") ? `${field("speaker.tool", "The tool that knows the job", o.tool, { max: 80, eg: "A surgeon’s knife", small: "for the scene" })}<label class="sh-f">The skill it fits <small>1 higher for the scene, and its pool too</small><select data-in="mine" data-k="speaker.fits" data-i=""><option value="">None right now</option>${R.SKILL_KEYS.map((k) => `<option value="${k}"${o.fits === k ? " selected" : ""}>${R.SKILLS[k].name}</option>`).join("")}</select></label>` : ""}`;
    },
    elementalist(z) {
      const o = z.own.elementalist;
      const most = O.elementMost(z);
      const spare = most - o.known.length;
      const free = O.freeStirs(z);
      const all = O.nums("elementalist").elements;
      return `${big(o.stirred.length, null, "stirred", b("elementalist", "clash", "Clash them", {}, "primary", !o.stirred.length))}
        ${o.known.length ? `<h3>Stir one${free ? `, ${free} free` : ", 1 Resolve each"}</h3>${chips("Stir one", o.known.map((e) => chip("elementalist", "stir", cap(e), o.stirred.includes(e), { k: e }, !o.stirred.includes(e) && !free && !can(z, "resolve", 1))))}${hint("Tap one that’s stirred to let it go still.")}` : ""}
        ${o.left ? warn(`<b>Still there:</b> ${esc(o.left)}`, row1(b("elementalist", "left-off", "It’s gone"))) : ""}
        ${spare > 0 ? `<h3 class="sh-row">Pick ${plural(spare, "element")} you know</h3>${chips("Elements you know", all.filter((e) => !o.known.includes(e)).map((e) => chip("elementalist", "know", cap(e), false, { k: e })))}` : ""}
        ${o.known.length && most < all.length ? fold("elements", "Change what you know", "", chips("Elements you know", o.known.map((e) => chip("elementalist", "know", `Forget ${e}`, true, { k: e }))), false) : ""}`;
    },
    scribe(z) {
      const o = z.own.scribe;
      const x = (k, label) => (has(z, "scribe", k) ? `<label class="sh-tick"><input type="checkbox" name="${k}" value="1"><span>${label}, 1 more</span></label>` : "");
      const held = o.lines.reduce((n, l) => n + l.n, 0);
      return `${big(o.lines.length, null, `${o.lines.length === 1 ? "line" : "lines"} waiting`, o.lines.length ? b("scribe", "roll", "Roll for one") : "")}
        ${held ? hint(`They’re holding ${held} of your Resolve maximum till they go off.`) : ""}
        ${list(o.lines.map((l) => `<li class="sh-abil"><p><b>${l.on ? `On ${esc(l.on)}: when` : "When"}</b> ${esc(l.when || "whoever’s holding it says")}, <b>then</b> ${esc(l.then)}. <small>${l.n} Resolve${l.big ? ", written big" : ""}</small></p><div class="sh-row">${b("scribe", "went", "It went off", { i: l.id })}${at(z, "scribe", 3) ? b("scribe", "again", `It went off, and pay ${l.n} so it stays`, { i: l.id }, "", !can(z, "resolve", l.n)) : ""}${b("scribe", "rub", "Rub it out", { i: l.id }, "is-quiet")}</div></li>`))}
        <form class="sh-form2" data-form="own" data-p="scribe" data-do="line"><h3>Write a line</h3><label class="sh-f">On<input name="on" maxlength="80" autocomplete="off" placeholder="Bram’s shield"></label><label class="sh-f">When<input name="when" maxlength="200" autocomplete="off" placeholder="the brute hits this"></label><label class="sh-f">Then<input name="then" maxlength="200" autocomplete="off" required placeholder="the brute goes flying"></label>${x("blank-line", "Leave the when empty")}${x("split-line", "Split it over two things")}${x("write-it-big", "Write it big")}<div class="sh-row"><button class="button" name="n" value="1">1, one hand</button><button class="button" name="n" value="2">2, one strong body</button><button class="button" name="n" value="3">3, ten people</button></div></form>
        ${at(z, "scribe", 9) ? row1(b("scribe", "law", used(z, "the-law") ? "The law (done this scene)" : "Press the law on this place, 3 Resolve", {}, "", used(z, "the-law") || !can(z, "resolve", 3))) : ""}`;
    },
    brewer(z) {
      const o = z.own.brewer;
      const st = mine();
      const most = O.handMost(z);
      st.pot = st.pot.filter((i) => i < o.hand.length);
      const set = O.setOf(st.pot.map((i) => o.hand[i]));
      const pick5 = at(z, "brewer", 5);
      const dose = set && (pick5 && st.dose ? st.dose : set.dose);
      const what = set ? BREWS[`${set.kind} ${dose}`] : "";
      const turn = st.pot.length === 1;
      const say = !st.pot.length ? "Tap the dice you want to cook: a pair, a run of three or three the same." : turn ? "One die. Turn it to any number, or tap more to make a set." : set ? `That’s ${SHAPE[set.kind]}, ${dose}: <b>${what}</b>${what === "Venom" ? `, for ${plural(set.face, "round")}` : ""}.${set.more ? ` The extra ${set.more === 1 ? "die reaches" : "dice reach"} ${set.kind === "run" ? plural(set.more, "more band") : plural(set.more, "more person", "more people")}.` : ""}` : "Those don’t make anything.";
      return `${big(o.hand.length, most, o.hand.length === 1 ? "die in your handful" : "dice in your handful", o.hand.length || o.rolled ? "" : b("brewer", "roll", `Roll your ${most}`, {}, "primary"))}
        ${o.hand.length ? `<div class="sh-pile" role="group" aria-label="Your handful">${o.hand.map((x, i) => `<button type="button" ${act("own", { p: "brewer", do: "pick", n: i })} aria-pressed="${st.pot.includes(i)}">${x}</button>`).join("")}</div>${hint(say)}` : o.rolled ? hint("You’ve cooked it all.") : hint("Roll it at the start of the scene.")}
        ${set && pick5 ? `<div class="sh-seg" role="group" aria-label="The dose">${["small", "big"].map((k) => chip("brewer", "dose", `${cap(k)}, ${BREWS[`${set.kind} ${k}`]}`, dose === k, { k })).join("")}</div>` : ""}
        ${row1(set ? b("brewer", "cook", `Cook it${what ? `, ${what}` : ""}`, {}, "primary") : "", set && at(z, "brewer", 3) && !o.bottle ? b("brewer", "bottle", "Put it in the bottle") : "")}
        ${turn ? `<h3>Turn it to${o.perfect ? "" : ", 1 Stamina"}</h3>${row1(...[1, 2, 3, 4, 5, 6].filter((x) => x !== o.hand[st.pot[0]]).map((x) => b("brewer", "turn", x, { n: x }, "", !o.perfect && !can(z, "stamina", 1))))}` : ""}
        ${o.perfect ? warn("<b>It’s all perfect.</b> Turn any die for nothing, and cook every set you’ve got.", row1(b("brewer", "perfect-off", "That’s the lot"))) : ""}
        ${o.rolled || o.hand.length ? row1(b("brewer", "back", "2 dice back in, 1 Focus", {}, "", o.hand.length >= most || !can(z, "focus", 1)), at(z, "brewer", 9) ? once(z, "brewer", "whole-marsh", "The whole marsh, a run from 1 to 6", "scene", ![1, 2, 3, 4, 5, 6].every((x) => o.hand.includes(x))) : "") : ""}
        ${has(z, "brewer", "harvest") ? `<h3 class="sh-row">Harvest, on any number</h3>${row1(...[1, 2, 3, 4, 5, 6].map((x) => b("brewer", "harvest", x, { n: x }, "", o.hand.length >= 30)))}` : ""}
        ${at(z, "brewer", 3) ? field("brewer.bottle", "In the bottle", o.bottle, { eg: "Venom, 5 rounds" }) : ""}`;
    },
    mender(z) {
      const o = z.own.mender;
      const people = [{ id: "me", who: "You" }, ...o.circle.filter((m) => !m.foe)];
      const shut = !z.play.pools.resolve;
      return `${big(o.circle.length + 1, null, "in the circle, with you", b("mender", "round", "New round", {}, "", !o.middle && !o.circle.some((m) => m.took && m.foe)))}
        ${shut && o.circle.length ? warn("<b>Your Resolve’s on 0, so the circle snaps.</b> Everyone in it loses 1.", row1(b("mender", "snap", "It snaps", {}, "primary"))) : ""}
        <h3>Who’s in the middle this round?</h3>${chips("Who’s in the middle", people.map((m) => chip("mender", "middle", esc(m.who), o.middle === m.id, { k: m.id }, o.last === m.id && people.length > 1)))}
        ${o.last && people.length > 1 ? hint(`${esc(people.find((m) => m.id === o.last)?.who ?? "Someone")} was there last round.`) : ""}
        ${list(o.circle.map((m) => li(`<b>${esc(m.who)}</b>`, m.foe ? (m.took ? "A foe, and it’s taken its 1 this round" : "A foe. It takes 1 of the damage, once a round") : m.big ? `It takes ${O.nums("mender").big - m.took} more before it cracks` : "", `${m.foe ? chip("mender", "took", m.took ? "Took 1" : "It takes 1", Boolean(m.took), { i: m.id }).replace("<button", '<button class="button"') : m.big ? b("mender", "took", "It takes 1", { i: m.id }) : ""}${b("mender", "unlink", "Let go", { i: m.id }, "is-quiet")}`)))}
        <form class="sh-form2" data-form="own" data-p="mender" data-do="link"><label class="sh-f">Link someone<input name="t" maxlength="80" autocomplete="off" required placeholder="Bram"></label><div class="sh-row"><button class="button" name="k" value="friend">A friend, 1 Resolve</button><button class="button" name="k" value="foe">A foe you’ve hit, 1 Resolve</button>${at(z, "mender", 7) && !used(z, "big-thing") ? '<button class="button" name="k" value="big">Something big, free</button>' : ""}</div></form>
        <h3 class="sh-row">Names you’ve written down</h3>${list(o.names.map((x) => li(esc(x.t), "Free to link", `${o.circle.some((m) => m.who === x.t) ? "" : b("mender", "link-name", "Link them", { i: x.id })}${b("mender", "name-off", "Take it off", { i: x.id }, "is-quiet")}`)))}
        ${o.names.length < R.picksIn(z, "mender") ? add("mender", "name", "Isolde", "A name") : ""}`;
    },
    singer(z) {
      const o = z.own.singer;
      const st = mine();
      const N = O.nums("singer");
      const most = O.verseMost(z);
      const spare = most - o.known.length;
      const on = o.song[o.at];
      const say = (t) => o.known.find((v) => v.t === t)?.does ?? "";
      const last = o.song.length === N.song && o.at === N.song - 1;
      const playing = o.song.length === N.song;
      const fresh = O.VERSES.filter((v) => !o.known.some((k) => k.t === v.t));
      const dead = used(z, "cut-it-dead");
      return `${playing ? `<div class="sh-track sh-song"><div><span class="big">${esc(on.t)}</span><small>${esc(say(on.t))}</small>${o.also ? `<small><b>${esc(o.also)}</b> ${esc(say(o.also))}</small>` : ""}</div>${b("singer", "turn", "It turns", {}, "primary")}</div>
        <ol class="sh-verses">${o.song.map((v, i) => `<li${i === o.at ? ' aria-current="step"' : ""}>${esc(v.t)}</li>`).join("")}</ol>
        ${last && !o.broke && !o.also && o.known.length > 1 ? `<h3>A clean run. What else plays?</h3>${chips("What else plays", o.known.filter((v) => !o.song.some((x) => x.t === v.t) || o.known.length <= N.song).map((v) => chip("singer", "also", esc(v.t), false, { k: v.t })))}` : ""}
        <h3 class="sh-row">Change it as it turns, 1 Resolve</h3>${row1(b("singer", "change", "Hold this one", { k: "hold" }, "", !can(z, "resolve", 1)), b("singer", "change", "Skip one", { k: "skip" }, "", !can(z, "resolve", 1)))}${chips("Swap one in", o.known.filter((v) => !o.song.some((x) => x.t === v.t)).map((v) => chip("singer", "change", `Swap in ${esc(v.t)}`, false, { k: v.t }, !can(z, "resolve", 1))))}
        ${at(z, "singer", 9) && last && !o.broke ? row1(once(z, "singer", "all-together", "Every friend takes an extra action")) : ""}
        ${row1(b("singer", "stop", "Stop singing"))}`
        : `<h3>Your song${st.song.length ? `: ${st.song.map(esc).join(", ")}` : ""}</h3>${dead ? hint("You cut it dead, so you can’t sing again this scene.") : o.known.length ? `${hint(`Tap ${N.song} verses in the order they’ll play.`)}${chips("Verses you know", o.known.map((v) => chip("singer", "queue", esc(v.t), st.song.includes(v.t), { k: v.t })))}${row1(b("singer", "start", `Start singing, ${N.price} Resolve`, {}, "primary", st.song.length !== N.song || !can(z, "resolve", N.price)))}` : ""}`}
        ${spare > 0 ? `<h3 class="sh-row">Pick ${plural(spare, "verse")} to know</h3>${fresh.length ? list(fresh.map((v) => li(`<b>${esc(v.t)}</b>`, esc(cap(v.does)), b("singer", "learn", "Learn it", { k: v.t })))) : `${hint("You know all of them, so write your own with your GM.")}<form class="sh-form2" data-form="own" data-p="singer" data-do="verse"><label class="sh-f">What’s it called?<input name="t" maxlength="60" autocomplete="off" required></label><label class="sh-f">What does it do to everyone who hears it?<input name="does" maxlength="300" autocomplete="off" required></label><div class="sh-row"><button class="button">Learn it</button></div></form>`}` : ""}
        ${o.known.length ? fold("verses", "Every verse you know", o.known.length, list(o.known.map((v) => li(`<b>${esc(v.t)}</b>`, esc(cap(v.does)), b("singer", "forget", "Forget it", { k: v.t }, "is-quiet", o.song.some((x) => x.t === v.t))))), false) : ""}`;
    },
    stiller(z) {
      const o = z.own.stiller;
      const one = (f) => { const caught = O.isCaught(z, f); return `<li class="sh-abil">${field("stiller.foes.t", "Who it is", f.t, { i: f.id, max: 80 })}${caught ? "<p><b>Caught.</b> It’s beaten, alive and held.</p>" : ""}<div class="sh-line"><div>Hits left</div>${step(f.hits, "own", { p: "stiller", do: "hits", i: f.id }, { hi: 999, name: `${f.t}’s hits left` })}</div>${chips("Locks on it", O.LOCKS.map(([k, name]) => chip("stiller", "lock", `${name}<small>${k}</small>`, f.on.includes(k), { i: f.id, k })))}<div class="sh-row">${b("stiller", "foe-off", "Done with it", { i: f.id }, "is-quiet")}</div></li>`; };
      return `${big(o.foes.reduce((n, f) => n + f.on.length, 0), null, "locks on", b("stiller", "hit", "Go for a hit", {}, "primary"))}
        ${hint(`Put a lock on from the roll, once you’ve hit. Tap one here when it’s torn off.${O.lockWorth(z) > 1 ? ` Each counts as ${O.lockWorth(z)} towards catching it.` : ""}`)}
        ${list(o.foes.map(one))}
        <form class="sh-add" data-form="own" data-p="stiller" data-do="foe"><input name="t" maxlength="80" autocomplete="off" required aria-label="Who you’re after" placeholder="The champion"><input name="n" type="number" inputmode="numeric" min="0" max="999" class="is-num" aria-label="Hits it’s got left" placeholder="Hits"><button class="button">Watch it</button></form>
        ${warn(o.off ? "You’ve put the gear down, so powers work on you again and you can spend Resolve." : "While you’re carrying the gear you can’t spend Resolve or roll Channel or Attune, and no power gets into you.", row1(b("stiller", "gear", o.off ? "Pick it up, your action" : "Drop it, free")))}
        ${at(z, "stiller", 9) ? row1(once(z, "stiller", "lock-anything", "Lock something that isn’t a creature")) : ""}`;
    },
  };

  // ------------------------------------------------------------ the taps

  const find = (l, el) => l.find((x) => x.id === el.dataset.i);
  const drop = (o, k, el) => { const x = find(o[k], el); o[k] = o[k].filter((q) => q !== x); return x; };
  const by = (el) => Number(el.dataset.by) || 0;
  const D6 = () => 1 + Math.floor(d.random() * 6);
  const flip = (l, k) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]);
  const NO = null;
  // What a roll of the pile did, in words.
  function rolled(z, faces) {
    const g = O.rollPile(z, faces);
    const stay = z.own.gatherer.pile.length;
    return `${g.sixes ? `${g.sixes} damage to a foe in close range. ` : ""}${g.burst ? "Three 1s, so it bursts." : g.ones ? `${plural(g.ones, "die leaks", "dice leak")} out, and ${stay === 1 ? "1 stays" : `${stay || "none"} stay`}.` : stay === 1 ? "It stays." : `All ${stay} stay.`}`;
  }
  const tell = (z, t, n = "") => R.tell(z, t, n ? { n } : {});
  const wakeAt = (z, n) => Math.ceil(n / (R.unlocked(z, "speaker", 7) ? 2 : 1));

  const DO = {
    blade: {
      link(z, el) { const o = z.own.blade; const t = find(o.techs, el); if (!t) return ""; if (o.chain.some((c) => c.t === t.t)) o.chain = o.chain.filter((c) => c.t !== t.t); else o.chain.push(row({ t: t.t })); return NO; },
      tech(z, el, f) { const o = z.own.blade; if (o.techs.length >= O.techMost(z)) return ""; o.techs.push(row({ t: R.text(f.get("t"), 60), how: R.text(f.get("how"), 200) })); return NO; },
      "tech-off"(z, el) { const t = drop(z.own.blade, "techs", el); return t ? `${t.t}, off your sheet.` : ""; },
      grab(z, el, f) { const t = R.text(f.get("t"), 60); if (z.own.blade.chain.some((c) => c.t === t)) return "Each thing works once a chain."; z.own.blade.chain.push(row({ t })); return `${t}’s a link.`; },
      break(z) { z.own.blade.chain = []; return "Your chain’s gone."; },
    },
    bulwark: {
      weigh(z, el) { const x = find(z.own.bulwark.blows, el); if (x) x.w = R.clamp(x.w + by(el), 0, 20); return NO; },
      caught(z, el, f) { const w = O.weighs(R.clamp(f.get("n"), 1, 20)); z.own.bulwark.blows.push(row({ t: R.text(f.get("t"), 120), w })); return `Caught, and it weighs ${w}. Pay 1 Stamina if you haven’t yet.`; },
      keep(z, el) { const o = z.own.bulwark; const x = find(o.blows, el); const was = x?.kept; for (const q of o.blows) q.kept = false; if (x) x.kept = !was; return NO; },
      off(z, el) { const x = drop(z.own.bulwark, "blows", el); return x ? `${x.t}, gone.` : ""; },
      loose(z) { const o = z.own.bulwark; const top = [...o.blows].sort((x, y) => y.w - x.w)[0]; if (!top) return ""; o.blows = o.blows.filter((x) => x !== top); return { hit: top.w }; },
      back(z, el) { const x = find(z.own.bulwark.blows, el); if (!x || !R.pay(z, "stamina", 1)) return ""; drop(z.own.bulwark, "blows", el); tell(z, "I send it straight back.", `${x.t}, ${x.w} damage`); return `Straight back. They take ${x.w}.`; },
      hand(z, el) { const x = find(z.own.bulwark.blows, el); if (!x || !R.pay(z, "stamina", 1)) return ""; drop(z.own.bulwark, "blows", el); tell(z, "I hand a blow to a friend.", `${x.t}, weight ${x.w}`); return `It’s theirs now. It does ${x.w} with any hit they land this scene.`; },
    },
    gatherer: {
      many(z, el) { mine().many = R.clamp(mine().many + by(el), 0, 12); return NO; },
      gather(z, el) {
        const N = O.nums("gatherer");
        const more = Number(el.dataset.n) ? N.push : 0;
        if (more && !R.pay(z, "stamina", 1)) return "";
        const st = mine();
        const n = z.own.gatherer.pile.length + N.gather + more + (R.unlocked(z, "gatherer", 3) ? st.many : 0);
        st.many = 0;
        tell(z, "I gather.", `${n} dice`);
        z.own.gatherer.pile = Array(Math.min(60, n)).fill(0);
        return rolled(z, z.own.gatherer.pile.map(D6));
      },
      hold(z, el) { const g = z.own.gatherer; const n = Math.min(60, g.pile.length + (Number(el.dataset.n) || 0)); g.pile = Array(n).fill(0); return rolled(z, g.pile.map(D6)); },
      real(z, el, f) { const faces = String(f.get("t")).match(/[1-6]/g)?.map(Number) ?? []; if (!faces.length) return "Type what each die came up."; z.own.gatherer.pile = faces.slice(0, 60); return rolled(z, z.own.gatherer.pile); },
      dice(z, el) { const g = z.own.gatherer; if (by(el) > 0) g.pile.push(0); else g.pile.pop(); g.burst = false; return NO; },
      burst(z) { Object.assign(z.own.gatherer, { pile: [], burst: false }); return { say: "It bursts.", hit: 2 }; },
      clamp(z) { const g = z.own.gatherer; if (!R.pay(z, "resolve", 2)) return ""; const safe = O.steady(z); g.burst = false; g.pile = g.pile.filter((x, i) => x !== 1 || i < safe); tell(z, "I hold the burst in."); return `Held in, and ${plural(g.pile.length, "die stays", "dice stay")}.`; },
      ride(z) { const g = z.own.gatherer; if (z.play.once["ride-it"]) return ""; z.play.once["ride-it"] = true; g.burst = false; g.pile = g.pile.filter((x) => x !== 1); R.hurt(z, "stamina", 2); tell(z, "I ride the burst.", "Lost 2"); return `You take the 2, and you’ve got an extra action to let go of ${plural(g.pile.length, "die", "dice")}.`; },
      pack(z) { z.own.gatherer.packed = true; return "Packed away, for whenever you break it."; },
      unpack(z) { const g = z.own.gatherer; if (!g.packed) return ""; g.packed = false; g.pile.push(...Array(O.nums("gatherer").packed).fill(0)); return `${g.pile.length} dice in your pile.`; },
    },
    packmate: {
      hits(z, el) { const o = z.own.packmate; o.hurt = R.clamp(o.hurt - by(el), 0, O.beastMost(z)); return O.beastHits(z) || by(el) > 0 ? NO : `${o.name || "Your beast"}’s down.`; },
      linked(z) { if (!R.pay(z, "resolve", 1)) return ""; z.own.packmate.linked = true; tell(z, `${z.own.packmate.name || "My beast"} and I link up.`); return "Linked, for the scene."; },
      unlink(z) { z.own.packmate.linked = false; return NO; },
      up(z) { const o = z.own.packmate; if (z.play.once["beast-up"] || !R.pay(z, "stamina", 2)) return ""; z.play.once["beast-up"] = true; o.hurt = O.beastMost(z) - O.nums("packmate").up; tell(z, `I get ${o.name || "it"} back up.`); return `Up, on ${O.nums("packmate").up} hits.`; },
      paw(z, el, f) { const o = z.own.packmate; if (o.paws.length >= 3) return ""; o.paws.push(row({ t: R.text(f.get("t"), 120) })); return NO; },
      "paw-off"(z, el) { drop(z.own.packmate, "paws", el); return NO; },
    },
    scarred: {
      scar(z, el) { const o = z.own.scarred; o.scars = O.PLACES.filter((p) => flip(o.scars, el.dataset.k).includes(p)); return NO; },
      open(z, el) { const o = z.own.scarred; o.open = flip(o.open, el.dataset.k); return NO; },
      shut(z) { Object.assign(z.own.scarred, { open: [], black: false }); return "They’re all shut."; },
      "black-off"(z) { z.own.scarred.black = false; return NO; },
      cover(z, el) { const o = z.own.scarred; o.cover = o.cover === el.dataset.k ? "" : el.dataset.k; return NO; },
      raise(z, el) { const o = z.own.scarred; const k = el.dataset.k; o.raised[k] = Math.max(0, o.raised[k] + (el.dataset.by ? by(el) : 1)); if (!el.dataset.by) z.play.pools[k] += 1; return NO; },
      burnt(z, el) { const o = z.own.scarred; o.burnt[el.dataset.k] = R.clamp(o.burnt[el.dataset.k] + by(el), 0, 20); return NO; },
      slide(z, el) {
        const v = (id) => document.getElementById(id)?.value ?? "";
        const o = z.own.scarred;
        const [from, to] = [v("sh-slide-from"), v("sh-slide-to")];
        if (!o.scars.includes(from) || o.scars.includes(to) || !O.PLACES.includes(to) || !R.pay(z, el.dataset.k, 1)) return "";
        Object.assign(o, { from, to, open: o.open.filter((p) => p !== from) });
        tell(z, "My scar goes where I want it.", "Wandering scar");
        return `It’s on your ${to} for the scene.`;
      },
    },
    shade: {
      vanish(z, el) { const n = Number(el.dataset.n); if (!R.pay(z, "focus", n)) return ""; Object.assign(z.own.shade, { gone: true, moments: n }); tell(z, "I’m gone.", `${n} Focus`); return `Gone, with ${plural(n, "moment")}.`; },
      moment(z) { const o = z.own.shade; if (!o.moments) return ""; o.moments -= 1; if (!o.moments && o.gone && R.unlocked(z, "shade", 7)) { o.gone = false; return "That’s the last one, so you step out."; } return "Say what you’ve already done."; },
      spare(z) { const o = z.own.shade; if (!O.spares(z)) return ""; o.used += 1; o.moments += 1; return NO; },
      out(z) { z.own.shade.gone = false; tell(z, "I step back in."); return z.own.shade.moments ? `You’re back, with ${plural(z.own.shade.moments, "moment")} to spend.` : "You’re back."; },
      found(z) { Object.assign(z.own.shade, { gone: false, moments: 0 }); return "Back in sight, with no moments."; },
    },
    quickmind: {
      round(z) { Object.assign(z.own.quickmind, { beats: O.nums("quickmind").beats, bought: 0 }); return NO; },
      beat(z, el) { return O.takeOwn(z, "quickmind", "beats", Number(el.dataset.n)) ? NO : ""; },
      buy(z) { const o = z.own.quickmind; if (o.bought >= O.nums("quickmind").buy || !R.pay(z, "focus", 1)) return ""; o.bought += 1; o.beats += 1; return NO; },
      drill(z, el, f) { z.own.quickmind.drills.push(row({ t: R.text(f.get("t"), 120) })); return NO; },
      "drill-off"(z, el) { drop(z.own.quickmind, "drills", el); return NO; },
    },
    deceiver: {
      steps(z, el) { const l = find(z.own.deceiver.lies, el); if (l) l.steps = R.clamp(l.steps + by(el), 0, 40); return NO; },
      explain(z, el) { const l = find(z.own.deceiver.lies, el); if (!l) return ""; if (l.steps) { l.steps -= 1; return `It holds, with ${plural(l.steps, "step")} left.`; } return R.pay(z, "focus", 1) ? "It holds, for 1 Focus." : ""; },
      stays(z, el) { const l = find(z.own.deceiver.lies, el); if (l) l.stays = true; return "That’s how it happened now."; },
      broke(z, el) {
        const o = z.own.deceiver;
        const l = drop(o, "lies", el);
        if (!l || l.stays) return "It’s gone.";
        const n = R.unlocked(z, "deceiver", 3) ? l.focus : 0;
        return `It broke, and they won’t believe you again this scene.${n ? ` The truth does ${n} damage.` : ""}`;
      },
      name(z, el, f) { z.own.deceiver.names.push(row({ t: R.text(f.get("t"), 80) })); return NO; },
      blame(z, el) { const x = drop(z.own.deceiver, "names", el); return x ? `It was ${x.t}. That name’s gone, and they’ll still believe you.` : ""; },
    },
    seeker: {
      file(z, el, f) { const x = row({ who: R.text(f.get("t"), 80), always: "", cant: "", needs: "", hiding: "" }); z.own.seeker.files.push(x); d.open_(`file-${x.id}`); return NO; },
      "file-off"(z, el) { const x = drop(z.own.seeker, "files", el); return x ? "It’s out of your files." : ""; },
      write(z, el) { const x = find(z.own.seeker.files, el); if (!x || z.play.once["write-it"] || (!R.unlocked(z, "seeker", 7) && !R.pay(z, "focus", 2))) return ""; z.play.once["write-it"] = true; tell(z, `I say what ${x.who || "it"} does next.`); return `Say what it does, and it does it. If that hurts it, it takes ${O.nums("seeker").hurt}.`; },
    },
    broker: {
      owe(z, el, f) { z.own.broker.debts.push(row({ who: R.text(f.get("t"), 80), what: R.text(f.get("what"), 200) })); return NO; },
      square(z, el) { const x = drop(z.own.broker, "debts", el); return x ? `You and ${x.who || "they"} are square.` : ""; },
      sell(z, el) { const x = drop(z.own.broker, "debts", el); if (!x) return ""; tell(z, `I sell what ${x.who || "somebody"} owes me.`); return "Sold. Say what you got for it."; },
    },
    speaker: {
      wake(z, el, f) {
        const o = z.own.speaker;
        const k = f.get("k") || "thing";
        const names = k === "whole" ? [R.text(f.get("t"), 80)] : String(f.get("t")).split(",").map((t) => R.text(t, 80)).filter(Boolean);
        const room = O.awakeMost(z) - O.awakeNow(z);
        if (!names.length) return "";
        if ((k === "whole" ? 3 : names.length) > room) return `You’ve got room for ${room > 0 ? plural(room, "more", "more") : "no more"}.`;
        const cost = k === "whole" ? 3 : wakeAt(z, names.length);
        const pool = k === "spirit" ? "resolve" : "focus";
        if (!R.pay(z, pool, cost)) return `That’s ${cost} ${R.POOLS[pool].name}, and you haven’t got it.`;
        for (const t of names) o.awake.push(row({ t, spirit: k === "spirit", whole: k === "whole", grudge: false }));
        tell(z, `I wake ${names.map((n) => n.replace(/^(The|A|An|My|Our|That|This|Some)(?= )/, (w) => w.toLowerCase())).join(", ").replace(/, ([^,]+)$/, " and $1")}.`, `${cost} ${R.POOLS[pool].name}`);
        return `Awake, for ${cost} ${R.POOLS[pool].name}.`;
      },
      gone(z, el) { const x = drop(z.own.speaker, "awake", el); return x ? `${x.t}, gone quiet.` : ""; },
    },
    elementalist: {
      know(z, el) { const o = z.own.elementalist; const k = el.dataset.k; o.known = flip(o.known, k); o.stirred = o.stirred.filter((e) => o.known.includes(e)); return NO; },
      stir(z, el) {
        const o = z.own.elementalist;
        const k = el.dataset.k;
        if (o.stirred.includes(k)) { o.stirred = o.stirred.filter((e) => e !== k); return NO; }
        const free = O.freeStirs(z) > 0;
        if (free) o.free += 1;
        else if (!R.pay(z, "resolve", 1)) return "";
        o.stirred.push(k);
        tell(z, `I take hold of the ${k}.`, free ? "Free" : "1 Resolve");
        return `${cap(k)}’s stirred, for the scene.`;
      },
      "left-off"(z) { z.own.elementalist.left = ""; return NO; },
    },
    scribe: {
      line(z, el, f) {
        const size = R.clamp(f.get("n"), 1, 3);
        const more = ["blank-line", "split-line", "write-it-big"].filter((k) => f.get(k));
        const n = size + more.length;
        const when = R.text(f.get("when"), 200);
        if (!when && !f.get("blank-line")) return "Say when it goes off.";
        if (!R.pay(z, "resolve", n)) return `That’s ${n} Resolve, and you haven’t got it.`;
        z.own.scribe.lines.push(row({ on: R.text(f.get("on"), 80), when: f.get("blank-line") ? "" : when, then: R.text(f.get("then"), 200), n, big: Boolean(f.get("write-it-big")) }));
        tell(z, "I write a line.", `${n} Resolve`);
        return `Written, for ${n} Resolve.`;
      },
      went(z, el) { const x = drop(z.own.scribe, "lines", el); if (!x) return ""; tell(z, `My line goes off: ${x.then}.`); return `It’s gone off, and your maximum’s ${x.n} higher again.`; },
      again(z, el) { const x = find(z.own.scribe.lines, el); if (!x || !R.pay(z, "resolve", x.n)) return ""; tell(z, `My line goes off: ${x.then}.`, `${x.n} Resolve to keep it`); return "It’s gone off, and it’s still there."; },
      rub(z, el) { const x = drop(z.own.scribe, "lines", el); return x ? `Rubbed out, and your maximum’s ${x.n} higher again.` : ""; },
      law(z) { if (z.play.once["the-law"] || !R.pay(z, "resolve", 3)) return ""; z.play.once["the-law"] = true; tell(z, "I press the law on this whole place."); return "Roll Channel once, and keep that roll till the scene ends."; },
    },
    brewer: {
      roll(z) { const o = z.own.brewer; o.hand = Array.from({ length: O.handMost(z) }, D6).sort(); o.rolled = true; mine().pot = []; return NO; },
      pick(z, el) { const st = mine(); const i = Number(el.dataset.n); st.pot = flip(st.pot, i); st.dose = ""; return NO; },
      dose(z, el) { mine().dose = el.dataset.k; return NO; },
      turn(z, el) { const o = z.own.brewer; const [i] = mine().pot; if (i == null || (!o.perfect && !R.pay(z, "stamina", 1))) return ""; o.hand[i] = Number(el.dataset.n); return NO; },
      cook(z, el, f, keep = false) {
        const o = z.own.brewer;
        const st = mine();
        const set = O.setOf(st.pot.map((i) => o.hand[i]));
        if (!set) return "";
        const dose = R.unlocked(z, "brewer", 5) && st.dose ? st.dose : set.dose;
        const name = BREWS[`${set.kind} ${dose}`];
        const say = `${name}${name === "Venom" ? `, ${plural(set.face, "round")}` : ""}`;
        o.hand = o.hand.filter((x, i) => !st.pot.includes(i));
        Object.assign(st, { pot: [], dose: "" });
        if (keep) o.bottle = say;
        tell(z, keep ? "I stopper it for later." : `I cook up ${name}.`, say);
        return keep ? `${name}’s in the bottle.` : `${say}.${name === "Rush" ? " Whoever drinks it loses 2 Stamina after." : ""}`;
      },
      bottle(z, el, f) { return DO.brewer.cook(z, el, f, true); },
      back(z) { const o = z.own.brewer; const room = O.handMost(z) - o.hand.length; if (room <= 0 || !R.pay(z, "focus", 1)) return ""; const got = Array.from({ length: Math.min(O.nums("brewer").back, room) }, D6); o.hand.push(...got); return `${got.join(" and ")} back in.`; },
      harvest(z, el) { z.own.brewer.hand.push(Number(el.dataset.n)); return NO; },
      "perfect-off"(z) { z.own.brewer.perfect = false; return NO; },
    },
    mender: {
      middle(z, el) { const o = z.own.mender; o.middle = o.middle === el.dataset.k ? "" : el.dataset.k; return NO; },
      round(z) { const o = z.own.mender; o.last = o.middle; o.middle = ""; for (const m of o.circle) if (m.foe) m.took = 0; return NO; },
      took(z, el) { const o = z.own.mender; const m = find(o.circle, el); if (!m) return ""; if (m.foe) { m.took = m.took ? 0 : 1; return NO; } m.took += 1; if (m.took >= O.nums("mender").big) { drop(o, "circle", el); return `${m.who} cracks.`; } return NO; },
      link(z, el, f) {
        const o = z.own.mender;
        const k = f.get("k") || "friend";
        const who = R.text(f.get("t"), 80);
        const free = k === "big" || (k === "friend" && o.names.some((x) => x.t.toLowerCase() === who.toLowerCase()));
        if (k === "big") z.play.once["big-thing"] = true;
        if (!free && !R.pay(z, "resolve", 1)) return "You haven’t got the Resolve.";
        o.circle.push(row({ who, foe: k === "foe", big: k === "big", took: 0 }));
        tell(z, `${who}’s in the circle.`, free ? "Free" : "1 Resolve");
        return `${who}’s in${free ? ", for free" : ""}.`;
      },
      "link-name"(z, el) { const x = find(z.own.mender.names, el); if (!x) return ""; z.own.mender.circle.push(row({ who: x.t, foe: false, big: false, took: 0 })); return `${x.t}’s in, for free.`; },
      unlink(z, el) { const o = z.own.mender; const m = drop(o, "circle", el); if (m && o.middle === m.id) o.middle = ""; return m ? `${m.who}’s out of the circle.` : ""; },
      snap(z) { const o = z.own.mender; Object.assign(o, { circle: [], middle: "", last: "" }); return { say: "It snaps.", hit: 1 }; },
      name(z, el, f) { z.own.mender.names.push(row({ t: R.text(f.get("t"), 80) })); return NO; },
      "name-off"(z, el) { drop(z.own.mender, "names", el); return NO; },
    },
    singer: {
      queue(z, el) { const st = mine(); st.song = flip(st.song, el.dataset.k).slice(0, O.nums("singer").song); return NO; },
      learn(z, el) { const v = O.VERSES.find((x) => x.t === el.dataset.k); const o = z.own.singer; if (!v || o.known.some((k) => k.t === v.t)) return ""; o.known.push(row({ ...v })); return NO; },
      verse(z, el, f) { z.own.singer.known.push(row({ t: R.text(f.get("t"), 60), does: R.text(f.get("does"), 300) })); return NO; },
      forget(z, el) { const o = z.own.singer; o.known = o.known.filter((v) => v.t !== el.dataset.k); return NO; },
      start(z) { const N = O.nums("singer"); const st = mine(); if (st.song.length !== N.song || !R.pay(z, "resolve", N.price)) return ""; Object.assign(z.own.singer, { song: st.song.map((t) => row({ t })), at: 0, broke: false, also: "" }); st.song = []; tell(z, "I start singing.", z.own.singer.song.map((v) => v.t).join(", ")); return `Playing now: ${z.own.singer.song[0].t}.`; },
      turn(z) { const o = z.own.singer; const n = o.song.length; if (!n) return ""; o.at = (o.at + 1) % n; o.also = ""; if (!o.at) o.broke = false; return `Playing now: ${o.song[o.at].t}.`; },
      // Holding one, skipping one or swapping one in, all as it turns.
      change(z, el) {
        const o = z.own.singer;
        const k = el.dataset.k;
        const n = o.song.length;
        if (!n || !R.pay(z, "resolve", O.nums("singer").change)) return "";
        o.broke = true;
        o.also = "";
        if (k !== "hold") o.at = (o.at + (k === "skip" ? 2 : 1)) % n;
        if (!["hold", "skip"].includes(k)) o.song[o.at] = row({ t: k });
        return `Playing now: ${o.song[o.at].t}.`;
      },
      also(z, el) { z.own.singer.also = el.dataset.k; return `${el.dataset.k} plays along with it.`; },
      stop(z) { Object.assign(z.own.singer, { song: [], at: 0, broke: false, also: "" }); return "You’ve stopped."; },
    },
    stiller: {
      hits(z, el) { const x = find(z.own.stiller.foes, el); if (x) x.hits = R.clamp(x.hits + by(el), 0, 999); return NO; },
      lock(z, el) { const x = find(z.own.stiller.foes, el); if (!x) return ""; const on = !x.on.includes(el.dataset.k); if (on && !R.pay(z, "stamina", 1)) return "That’s 1 Stamina, and you haven’t got it."; x.on = flip(x.on, el.dataset.k); return on ? (O.isCaught(z, x) ? `Caught. ${x.t} is beaten, alive and held.` : `${LOCK_NAME[el.dataset.k]} on, for 1 Stamina.`) : `${LOCK_NAME[el.dataset.k]} off.`; },
      foe(z, el, f) { z.own.stiller.foes.push(row({ t: R.text(f.get("t"), 80), hits: R.clamp(f.get("n") || 9, 0, 999), on: [] })); return f.get("n") ? NO : "Ask your GM how many hits it’s got left, and put that in."; },
      "foe-off"(z, el) { drop(z.own.stiller, "foes", el); return NO; },
      gear(z) { const o = z.own.stiller; o.off = !o.off; return NO; },
    },
  };
  // A move an unlock gives them.
  const ONCE = {
    "here-all-along": (z) => { Object.assign(z.own.shade, { gone: false, moments: 3 }); tell(z, "I’ve been here all along."); return "You’ve been here all along, with 3 moments."; },
    "whole-crew": (z) => { tell(z, "The whole crew moves at my speed."); return "Everyone gets 3 beats this round."; },
    "all-together": () => "Every friend who can hear takes an extra action.",
    "lock-anything": () => "Roll for it at the usual cost, and it holds for the scene.",
    "whole-marsh": (z) => { const o = z.own.brewer; for (let x = 1; x <= 6; x++) o.hand.splice(o.hand.indexOf(x), 1); mine().pot = []; tell(z, "The whole marsh comes up around us."); return "Make one Reason roll, and it’s everywhere you can see."; },
  };
  // What an Aura does to what they're keeping. The rest only say so.
  const AURA = {
    gatherer(z) { z.own.gatherer.pile.push(...Array(O.nums("gatherer").aura).fill(0)); return `${O.nums("gatherer").aura} more dice in your pile. Add another ${O.nums("gatherer").aura} by hand if there’s a whole crowd behind you.`; },
    shade(z) { Object.assign(z.own.shade, { gone: true, moments: O.nums("shade").aura }); return "All it’s got is your coat. You’re gone, with 3 moments."; },
    quickmind(z) { z.own.quickmind.beats += O.nums("quickmind").aura; return `${O.nums("quickmind").aura} more beats, and nobody else moves.`; },
    scarred(z) { z.own.scarred.black = true; return "Every scar’s open, and every gift’s yours till the end of next round."; },
    brewer(z) { const o = z.own.brewer; o.hand.push(...Array.from({ length: Math.max(0, O.handMost(z) - o.hand.length) }, D6)); Object.assign(o, { rolled: true, perfect: true }); return "Your handful’s full. Turn any die you like and cook the lot."; },
    singer() { return "Every verse you know plays at once, for this round."; },
    broker(z) { const n = z.own.broker.debts.length; z.own.broker.debts = []; return n ? `All ${n} of them do one big deed right now.` : "Nobody owes you anything."; },
  };
  // What one of their abilities does to it, once it's been paid for. n is how
  // many they said, for one that costs by the each.
  const USED = {
    "cut-it-dead": (z) => { Object.assign(z.own.singer, { song: [], at: 0, broke: false, also: "" }); },
    "an-old-grudge": (z) => { z.own.speaker.awake.push(row({ t: "Something with a grudge", spirit: false, whole: false, grudge: true })); return "It’s awake. It does 2 when it goes off on them."; },
    "im-fine": (z) => { z.own.deceiver.fine = true; return "An empty pool won’t hold you back this scene."; },
    "drain-the-room": (z) => { const o = z.own.elementalist; o.stirred = [...o.stirred, ...o.known.filter((e) => !o.stirred.includes(e)).slice(0, 2)]; return "Two are stirred for free. Swap them under Stir one if you’d sooner have others."; },
    "let-it-snap": (z) => { Object.assign(z.own.mender, { circle: [], middle: "", last: "" }); R.hurt(z, "stamina", 1); return "It snaps, and everyone in it loses 1. Your hit does 2 more."; },
    "in-two-places": () => "Your next 2 beats each count in both.",
  };

  // ------------------------------------------------------------ out to the sheet

  function run(p, what, el, f = null) {
    const was = JSON.stringify(d.sheet());
    let out = null;
    // Something typed that can't go in is tried on a copy first, so what they
    // typed stays where it is while they put it right.
    if (f) {
      const z = JSON.parse(was);
      const no = DO[p][what](z, el, f);
      if (typeof no === "string" && JSON.stringify(z) === was) return void (no && d.toast(no));
    }
    d.change(`that with the ${R.powerOf(p).name.toLowerCase()}`, (z) => {
      if (!z.own[p]) return "";
      out = what === "once" ? (z.play.once[el.dataset.k] ? "" : (z.play.once[el.dataset.k] = true, ONCE[el.dataset.k](z))) : DO[p][what](z, el, f);
      return typeof out === "string" ? out : out?.say ?? null;
    }, { say: "own" });
    // Something that couldn't be done is said, and nothing changed.
    if (typeof out === "string" && out && JSON.stringify(d.sheet()) === was) d.toast(out);
    return out;
  }
  return {
    draw: (z, p) => (DRAW[p.key] ? `${DRAW[p.key](z)}` : ""),
    how: (rule) => (rule.core ? fold(`how-${rule.key}`, "How it works", esc(rule.coreName), `<div class="sh-core">${md(rule.core)}<h4>For example</h4>${md(rule.example)}<h4>Outside a fight</h4>${md(rule.outside)}</div>`, false) : ""),
    run, AURA, USED,
    // Words of theirs that save as they're typed: power.field, or a line in a
    // list as power.list.field with its id.
    set(z, v, { k, i }) {
      const [p, a, f] = k.split(".");
      const o = z.own[p];
      if (!o) return;
      if (!f) { o[a] = v; return; }
      const x = o[a].find((q) => q.id === i);
      // One with nothing left on it would go, so its last words stay till
      // there's something else there.
      if (x && (R.text(v) || Object.entries(x).some(([key, t]) => key !== "id" && key !== f && typeof t === "string" && t))) x[f] = R.text(v, 300);
    },
  };
}
