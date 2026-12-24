// What each of the powers on trial does on a roll. What it's keeping is own.js,
// and tracks.js draws that on the Powers tab. plugs.js says what every power
// can have here; as well as those, one of these has:
//
//   before(z, r)     what it can put on a roll before it's thrown, as
//                    { key, name, say, ways, auto } with each way
//                    { v, label, cost, gift, off }. cost is what it takes off
//                    each pool, gift is the steps it adds once it's landed, and
//                    auto is one that's on till they say it isn't
//   thrown(z, x, on, h) the moment it's thrown. on("key") is the way they picked
//   settle(z, x, v)  every time where it landed is worked out again
//   show(z, x, h)    anything of its own to draw under how it went
//   taps             what its buttons on a landed roll do (r-own). False when
//                    it couldn't be done
//
// x is the roll's result, and it's kept as it is for Undo, so only plain things
// go on it. x.adds is damage from a power, { say, n }, which only counts if the
// blow lands. x.list is a list of its own that takes a weapon's place. x.notes
// are lines said under how it went.
import * as O from "./own.js";
import * as R from "./rules.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const best = (z, skills) => skills.reduce((a, b) => (R.levelNow(z, b) > R.levelNow(z, a) ? b : a));
const BODY = ["might", "agility", "endure"];
const MIND = ["reason", "perceive", "insight"];
const N = O.nums;
const at = (z, p, n) => R.unlocked(z, p, n);
const has = (z, p, k) => R.hasPick(z, p, k);
const listOf = (p, more = {}) => ({ key: `own-${p}`, ...R.powerOf(p).list, ...more });
// Swings a blow at somebody, or tries something that isn't one.
const won = (h) => h.v.ok && !h.defend;

// Steps that aren't off their own die, so they can't buy a point back and a
// doubled hit doesn't double them.
const lend = (x, n) => { x.after += n; x.hot += n; x.lent += n; };
// A burn makes the die a 20 with 3 more steps, and in a blow those are damage.
export function burnt(x) {
  const n = N("scarred").steps;
  Object.assign(x, { die: 20, summons: 0, burnt: true });
  lend(x, n);
  if (x.fights && !x.defend) { x.spent += n; x.adds.push({ say: "The burn", n }); }
  x.paid.push("a piece of your soul");
}

// Every pair of what's stirred, each one by itself, and three from the 9th pick.
function clashes(z) {
  const s = z.own.elementalist.stirred;
  const two = s.flatMap((a, i) => s.slice(i + 1).map((b) => [a, b]));
  const three = at(z, "elementalist", 9) ? two.flatMap(([a, b]) => s.slice(s.indexOf(b) + 1).map((c) => [a, b, c])) : [];
  return [...three, ...two, ...s.map((a) => [a])];
}
const pairsIn = (all) => (all.length === 1 ? [[all[0], all[0]]] : all.flatMap((a, i) => all.slice(i + 1).map((b) => [a, b])));

export const BLOWS = {
  blade: {
    strip: (z) => (z.own.blade.chain.length ? plural(z.own.blade.chain.length, "link") : ""),
    start: (z) => ({ skill: best(z, BODY), opt: { "blade-finish": "1" } }),
    before(z, r) {
      const o = z.own.blade;
      const left = o.techs.filter((t) => !o.chain.some((c) => c.t === t.t));
      const on = r.opt["blade-tech"];
      const out = [];
      if (BODY.includes(r.skill) && left.length && !r.opt["blade-finish"]) {
        out.push({ key: "tech", name: "Use a technique", say: "If it works, it’s a link.", ways: left.map((t) => ({ v: t.id, label: t.t })) });
        if (left.some((t) => t.id === on) && left.length > 1) out.push({ key: "tech2", name: "And another one", say: "Two in one roll, for 1 Stamina.", ways: left.filter((t) => t.id !== on).map((t) => ({ v: t.id, label: t.t, cost: { stamina: 1 } })) });
      }
      if (r.mode === "act" && o.chain.length && !on) out.push({ key: "finish", name: "Call it your finisher", say: "It ends the chain, hit or miss. Each link does 1 damage if it lands, and its move happens again.", ways: [{ v: "1", label: plural(o.chain.length, "link"), gift: o.chain.length }] });
      return out;
    },
    thrown(z, x, on) {
      const o = z.own.blade;
      const used = [on("tech"), on("tech2")].map((w) => o.techs.find((t) => t.id === w?.v)?.t).filter(Boolean);
      if (used.length) x.techs = used;
      if (on("finish")) finish(z, x);
    },
    settle(z, x, v) {
      if (!x.techs) return;
      const o = z.own.blade;
      // A roll that's turned round (dice swapped, or rolled again) takes its
      // links with it.
      if (x.linked) { o.chain = o.chain.filter((c) => !x.linked.includes(c.id)); x.notes = x.notes.filter((t) => t !== x.linkSay); x.linked = null; }
      if (!v.ok) return;
      const links = x.techs.map((t) => ({ id: R.newId(), t }));
      x.linked = links.map((c) => c.id);
      o.chain.push(...links);
      x.linkSay = `${x.techs.join(" and ")} worked, so ${x.techs.length > 1 ? "they’re links" : "it’s a link"}. That’s ${o.chain.length} in your chain.`;
      x.notes.push(x.linkSay);
    },
    after(z, x, { btn, v, defend }) {
      const n = z.own.blade.chain.length;
      return defend && v.ok && x.fights && n && !x.last && has(z, "blade", "last-word") ? [{ name: "Last word", say: "Put your finisher into it, and the attacker takes all of it.", gain: n, buttons: btn("2 Stamina", "r-own", { p: "blade", do: "last" }, "", !R.canPay(z, "stamina", 2)) }] : [];
    },
    taps: {
      last(z, x) { if (!R.pay(z, "stamina", 2)) return false; x.gone.stamina += 2; x.last = true; lend(x, z.own.blade.chain.length); finish(z, x); },
    },
  },
  bulwark: {
    strip: (z) => (z.own.bulwark.blows.length ? `carrying ${O.weightNow(z)} of ${O.carryMost(z)}` : ""),
    after(z, x, h) {
      const { btn, v, defend, skill } = h;
      const o = z.own.bulwark;
      if (defend) {
        const word = skill === "presence" && has(z, "bulwark", "catch-a-word");
        if (x.caught || !(skill === "endure" || word) || (!v.ok && !at(z, "bulwark", 9))) return [];
        const pool = word ? "resolve" : "stamina";
        const w = O.weighs(x.ch);
        const over = O.weightNow(z) + w - O.carryMost(z);
        return [{ name: word ? "Catch a word" : "Catch it", say: `It weighs ${w}.${over > 0 ? " That’s more than you can carry, so your heaviest gets loose." : ""}`, buttons: `${btn(`1 ${R.POOLS[pool].name}`, "r-own", { p: "bulwark", do: "catch", k: pool }, "", !R.canPay(z, pool, 1))}${at(z, "bulwark", 7) && x.fights ? btn("Free, once a round", "r-own", { p: "bulwark", do: "catch", k: "" }) : ""}` }];
      }
      if (!won(h)) return [];
      return o.blows.map((b) => ({ name: `Let go of ${h.esc(b.t)}`, say: `${plural(b.w, "more damage", "more damage")}, and it lands how it came.`, buttons: btn(x.let ? "1 Stamina" : "Let go", "r-own", { p: "bulwark", do: "let", i: b.id }, "", Boolean(x.let) && !R.canPay(z, "stamina", 1)) }));
    },
    taps: {
      catch(z, x, el, h) {
        const k = el.dataset.k;
        if (k && !R.pay(z, k, 1)) return false;
        if (k) x.gone[k] += 1;
        x.caught = true;
        z.own.bulwark.blows.push({ id: R.newId(), t: h.who || (h.skill === "presence" ? "Something they said" : "A blow"), w: O.weighs(x.ch), kept: false });
        x.paid.push("Catch");
        const over = O.weightNow(z) > O.carryMost(z);
        x.notes.push(`You’re carrying it. That’s ${O.weightNow(z)} of ${O.carryMost(z)}${over ? ", which is too much, so look under Powers" : ""}.`);
      },
      let(z, x, el) {
        const o = z.own.bulwark;
        const b = o.blows.find((q) => q.id === el.dataset.i);
        if (!b || (x.let && !R.pay(z, "stamina", 1))) return false;
        if (x.let) x.gone.stamina += 1;
        x.let = true;
        o.blows = o.blows.filter((q) => q !== b);
        x.adds.push({ say: b.t, n: b.w });
        x.paid.push(`the blow you caught (${b.t})`);
      },
    },
  },
  gatherer: {
    strip: (z) => (z.own.gatherer.pile.length ? `${plural(z.own.gatherer.pile.length, "die", "dice")} in your pile` : ""),
    after(z, x, { btn, defend, skill }) {
      const n = z.own.gatherer.pile.length;
      if (!n || z.own.gatherer.burst || x.shook) return [];
      if (defend) return has(z, "gatherer", "brace") ? [{ name: "Brace", say: `You’ve got ${plural(n, "die", "dice")}, and each one’s 1 step.`, buttons: `${btn("1 die", "r-own", { p: "gatherer", do: "brace", n: 1 })}${n > 1 ? btn(`All ${n}`, "r-own", { p: "gatherer", do: "brace", n }) : ""}` }] : [];
      return [
        { name: "Let go of your pile", say: `All ${n} of them. Each one’s a step, and 1 damage if it’s a blow and it lands.`, gain: n, buttons: btn("Let go", "r-own", { p: "gatherer", do: "let" }) },
        ...(skill === "presence" && has(z, "gatherer", "shake-the-room") && !z.play.once["shake-the-room"] ? [{ name: "Shake the room", say: "You keep the dice.", gain: n, buttons: btn("Use it", "r-own", { p: "gatherer", do: "shake" }) }] : []),
      ];
    },
    taps: {
      brace(z, x, el) { const n = Number(el.dataset.n); if (!O.takeOwn(z, "gatherer", "pile", n)) return false; lend(x, n); x.paid.push(`${plural(n, "die", "dice")} from your pile`); },
      let(z, x) { const g = z.own.gatherer; const n = g.pile.length; if (!n) return false; g.pile = []; lend(x, n); x.adds.push({ say: "Your pile", n }); x.paid.push(`your pile of ${n}`); },
      shake(z, x) { if (z.play.once["shake-the-room"]) return false; z.play.once["shake-the-room"] = true; x.shook = true; lend(x, z.own.gatherer.pile.length); x.paid.push("Shake the room"); },
    },
  },
  packmate: {
    strip: (z) => { const o = z.own.packmate; return o.linked || o.hurt ? `${o.name || "Your beast"} ${O.beastHits(z)}/${O.beastMost(z)}` : ""; },
    before: (z, r) => (z.own.packmate.linked && O.beastHits(z) && (r.mode === "act" || at(z, "packmate", 5)) ? [{ key: "pair", auto: true, name: "A job each", say: "Roll 2 d20s, then pick who gets which.", ways: [{ v: "1", label: `You and ${z.own.packmate.name || "your beast"}` }] }] : []),
    thrown(z, x, on, h) {
      if (!on("pair") || x.die == null) return;
      x.pair = h.two || h.d20();
      x.step = at(z, "packmate", 9) && Math.abs(x.die - x.pair) <= 2;
    },
    show(z, x, { v, btn, esc, resultFor, defend }) {
      if (!x.pair) return "";
      const name = esc(z.own.packmate.name || "Your beast");
      const b = resultFor(x.pair);
      const does = x.step ? "you’re in step, so both jobs work" : b.ok ? `it works${b.steps ? `, with ${plural(b.steps, "step")}` : ""}` : b.theirs ? `it misses, and your GM gets ${plural(b.theirs, "step")} on it` : "it just misses";
      const how = defend || !b.ok ? "" : x.fights ? ` If it’s hurting them, that’s 1 damage and its steps go on teeth and claws. If it’s doing something else to them, each step takes 1 damage off their next blow.` : "";
      return `<div class="sh-do"><h3>${name} got a ${x.pair}</h3><p class="sh-hint">${cap(does)}.${how} ${x.step ? "You can both do damage, even to the same foe" : `Only one of you can do damage${at(z, "packmate", 7) ? ", unless it’s to different foes" : ""}`}.</p>${x.bought.length || x.taken ? "" : `<div class="sh-row">${btn(`Swap them, so you get the ${x.pair}`, "r-own", { p: "packmate", do: "swap" })}</div>`}</div>`;
    },
    taps: {
      swap(z, x) { if (x.bought.length || x.taken) return false; [x.die, x.pair] = [x.pair, x.die]; },
    },
  },
  scarred: {
    strip: (z) => { const n = O.openNow(z).length; return n ? `${plural(n, "scar")} open` : ""; },
    thrown(z, x) { const n = O.cutsBoth(z); if (n && x.fights && !x.defend) x.adds.push({ say: "Your open scars", n }); },
    after(z, x, { btn }) {
      if (x.burnt || x.die == null || !z.own.scarred.scars.length) return [];
      const ways = O.burns(z);
      if (!ways.length && at(z, "scarred", 9) && z.play.once.burn) return [{ name: "Burn right through", say: "If it’s still the round you burnt in, that burn covers this roll too.", buttons: btn("It covers it", "r-own", { p: "scarred", do: "through" }) }];
      return ways.length ? [{ name: "Burn a piece of your soul", say: `The die becomes a 20 and you get ${N("scarred").steps} more steps, which do 1 damage each if it’s a blow.`, buttons: btn("Burn", "burn-open") }] : [];
    },
    taps: { through(z, x) { if (x.burnt || !z.play.once.burn) return false; burnt(x); } },
  },
  shade: {
    strip: (z) => { const o = z.own.shade; return o.gone ? `gone, ${plural(o.moments, "moment")}` : o.moments ? plural(o.moments, "moment") : ""; },
    before: (z, r) => (r.mode === "act" && r.fights && z.own.shade.moments ? [{ key: "set", name: "You’ve set it up", say: `${N("shade").setup} more damage if it lands.`, ways: [{ v: "1", label: "1 moment" }] }] : []),
    thrown(z, x, on) { if (on("set") && O.takeOwn(z, "shade", "moments", 1)) { x.adds.push({ say: "Setting it up", n: N("shade").setup }); x.paid.push("a moment to set it up"); } },
  },
  quickmind: {
    strip: (z) => plural(z.own.quickmind.beats, "beat"),
    before: (z) => (z.own.quickmind.beats ? [{ key: "beat", name: "A beat to help it", say: "One a roll.", ways: [{ v: "1", label: "1 beat", gift: 1 }] }] : []),
    thrown(z, x, on) { if (on("beat") && O.takeOwn(z, "quickmind", "beats", 1)) x.paid.push("a beat"); },
  },
  deceiver: {
    strip: (z) => { const n = z.own.deceiver.lies.filter((l) => !l.stays).length; return n ? `${plural(n, "lie")} standing` : ""; },
    start: () => ({ skill: "presence", opt: { "deceiver-lie": "1" } }),
    before(z, r) {
      if (r.mode === "defend" && !has(z, "deceiver", "look-behind-you")) return [];
      const lie = [["1", "They’d have to check", 1], ["2", "Their own eyes say no", 2], ["3", "It’s about them", 3]];
      if (at(z, "deceiver", 5) && z.own.deceiver.lies.length) lie.push(["c", "They believe one already", 1]);
      return [
        { key: "lie", name: r.mode === "defend" ? "Look behind you" : "Tell a lie", say: r.mode === "defend" ? "If it works, the blow goes wherever your lie sends it." : "If it works, they act on it, and your steps stay on the lie.", ways: lie.map(([v, t, n]) => ({ v, label: `${t}, ${n} Focus`, cost: { focus: n } })) },
        ...(r.opt["deceiver-lie"] ? [{ key: "wary", name: "They’re calm, unhurt and wary", say: "", ways: [{ v: "1", label: "1 more Focus", cost: { focus: 1 } }] }] : []),
      ];
    },
    thrown(z, x, on) {
      const lie = on("lie");
      if (!lie) return;
      x.lie = { id: R.newId(), focus: lie.cost.focus + (on("wary") ? 1 : 0) };
      x.list = listOf("deceiver");
      x.paid.push("a lie");
    },
    settle(z, x, v, r) {
      if (!x.lie) return;
      const o = z.own.deceiver;
      const was = o.lies.find((l) => l.id === x.lie.id);
      if (!v.ok) o.lies = o.lies.filter((l) => l !== was);
      else if (was) was.steps = Math.max(0, v.steps - x.spent);
      else o.lies.push({ id: x.lie.id, t: R.text(r.words, 200) || "A lie", who: R.text(r.tele?.who, 80), steps: v.steps, focus: x.lie.focus, stays: false });
    },
    show: (z, x, { v }) => { const l = x.lie && v.ok && z.own.deceiver.lies.find((q) => q.id === x.lie.id); return l ? `<p class="sh-hint">The lie’s standing, with ${plural(l.steps, "step")} on it. Your GM can say “hang on” once a round, and explaining it away takes 1.</p>` : ""; },
  },
  seeker: {
    strip: (z) => (z.own.seeker.files.length ? plural(z.own.seeker.files.length, "file") : ""),
    start: (z) => ({ skill: best(z, MIND), opt: { "seeker-study": "1" } }),
    before(z, r) {
      const files = z.own.seeker.files.filter((f) => f.needs).slice(0, 6);
      return [
        ...(r.mode === "act" && MIND.includes(r.skill) ? [{ key: "study", name: "Study it", say: "If it works, finish a sentence about it, and 1 more for every 2 steps.", ways: [{ v: "1", label: "Study it" }] }] : []),
        ...(r.mode === "act" && files.length ? [{ key: "needs", name: "Go for what it needs", say: "Once a round.", ways: files.map((f) => ({ v: f.id, label: f.who || "It", gift: N("seeker").needs })) }] : []),
      ];
    },
    thrown(z, x, on) { if (on("study")) { x.study = true; x.list = { key: "own-seeker", name: "Studying it", base: 0, buys: at(z, "seeker", 3) ? [] : [["Another sentence", 2, 0, 3, "about the same thing."]] }; } },
    settle(z, x, v) { if (x.study && v.ok && !x.said) { x.said = true; x.notes.push("Finish a sentence about it. Your files are under Powers."); } },
    after: (z, x, h) => (x.study && h.v.ok && !x.there && has(z, "seeker", "hit-it-there") ? [{ name: "Hit it there", say: "1 damage, and 1 more for each step you put into it, up to 3.", buttons: h.btn("1 Focus", "r-own", { p: "seeker", do: "there" }, "", !R.canPay(z, "focus", 1)) }] : []),
    taps: {
      there(z, x) { if (!R.pay(z, "focus", 1)) return false; x.gone.focus += 1; x.there = true; x.list = { ...x.list, name: "Hitting it there", base: 1, buys: [["There as well", 1, 1, 3, "1 more damage."], ...x.list.buys] }; x.paid.push("Hit it there"); },
    },
  },
  broker: {
    strip: (z) => { const n = z.own.broker.debts.length; return n ? `${plural(n, "debt")} owed to you` : ""; },
    start: () => ({ skill: "presence", opt: { "broker-offer": "1" } }),
    before(z, r) {
      if (r.mode === "defend" && !at(z, "broker", 5)) return [];
      return [{ key: "offer", name: "Make an offer", say: `A hurt, which is ${N("broker").hurt} more damage, or a deed. A big deed needs 2 steps.`, ways: [{ v: "1", label: "1 Resolve", cost: { resolve: 1 } }, ...(at(z, "broker", 7) && z.own.broker.debts.length ? [{ v: "debt", label: "Free, calling in a debt" }] : [])] }];
    },
    thrown(z, x, on) { const w = on("offer"); if (w) { x.offer = w.v; x.paid.push("an offer"); } },
    after(z, x, { btn, v, esc }) {
      if (!v.ok || !x.offer) return [];
      const b = (label, what, more = {}) => btn(label, "r-own", { p: "broker", do: what, ...more });
      const debts = z.own.broker.debts.map((q) => ({ name: `Call in what ${esc(q.who || "they")} owe${q.who ? "s" : ""}`, say: "They take the hurt and do the deed, and you’re square.", buttons: b("Both", "both", { i: q.id }) }));
      return x.offer === "debt" ? debts : [{ name: "Which do they take?", say: `Your GM picks whichever they’d hate less.${v.steps < 2 ? " You’ve got under 2 steps, so the deed’s a small one." : ""}`, buttons: `${b(`The hurt, ${N("broker").hurt} more`, "hurt")}${b("The deed", "deed")}` }, ...debts];
    },
    taps: {
      hurt(z, x) { x.offer = ""; x.adds.push({ say: "The hurt", n: N("broker").hurt }); },
      deed(z, x, el, h) { x.offer = ""; z.own.broker.debts.push({ id: R.newId(), who: h.who || "Somebody you made an offer", what: "They did as you said" }); x.notes.push("They do it, so they owe you. It’s with your debts under Powers."); },
      both(z, x, el) { const o = z.own.broker; const q = o.debts.find((y) => y.id === el.dataset.i); if (!q) return false; o.debts = o.debts.filter((y) => y !== q); x.offer = ""; x.adds.push({ say: "The hurt", n: N("broker").hurt }); x.notes.push(`They do the deed too, and you’re square.`); },
    },
  },
  speaker: {
    strip: (z) => { const n = O.awakeNow(z); return n ? `${n} awake` : ""; },
    start: (z) => ({ skill: best(z, ["attune", "presence"]) }),
    before: (z, r) => (r.mode === "act" && ["attune", "presence"].includes(r.skill) && O.awakeNow(z) ? [{ key: "ask", auto: true, name: "Ask your listeners", say: "They’re your weapon, and each one goes off once.", ways: [{ v: "1", label: `${O.awakeNow(z)} awake` }] }] : []),
    thrown(z, x, on) {
      const n = O.awakeNow(z);
      if (!n || !(on("ask") || (x.defend && at(z, "speaker", 3)))) return;
      // Beating an attack does its usual 1, and then every step sets one off.
      const more = x.defend ? n : n - 1;
      const [name, steps, , , say] = R.powerOf("speaker").list.buys[0];
      const two = at(z, "speaker", 9);
      const buys = two ? [["Two more go off", steps, 2, Math.floor(more / 2), "1 damage each, to anyone here you beat."], ...(more % 2 ? [[name, steps, 1, 1, say]] : [])] : [[name, steps, 1, more, say]];
      x.list = listOf("speaker", { buys: buys.filter((b) => b[3] > 0) });
      x.asked = true;
    },
    after(z, x, h) {
      if (!x.asked || !h.v.ok || !x.fights) return [];
      const mine = z.own.speaker.awake;
      const b = (l, what) => h.btn(h.esc(l.t), "r-own", { p: "speaker", do: what, i: l.id });
      const last = mine.filter((l) => !l.whole);
      const old = mine.filter((l) => l.grudge);
      return [
        ...(has(z, "speaker", "one-last-go") && !x.lastgo && last.length ? [{ name: "One last go", say: "One that’s going off does 2, then it’s broken or gone. Which?", buttons: last.map((l) => b(l, "last")).join("") }] : []),
        ...(old.length && !x.grudge ? [{ name: "The one with a grudge", say: "If it goes off on who it hates, it does 1 more.", buttons: old.map((l) => b(l, "grudge")).join("") }] : []),
      ];
    },
    taps: {
      last(z, x, el) { const o = z.own.speaker; const l = o.awake.find((q) => q.id === el.dataset.i); if (!l || x.lastgo) return false; x.lastgo = true; o.awake = o.awake.filter((q) => q !== l); x.adds.push({ say: l.t, n: 1 }); x.paid.push(`one last go from ${l.t}`); },
      grudge(z, x) { if (x.grudge) return false; x.grudge = true; x.adds.push({ say: "An old grudge", n: 1 }); },
    },
  },
  elementalist: {
    strip: (z) => { const s = z.own.elementalist.stirred; return s.length ? `${cap(s.join(", "))} stirred` : ""; },
    start: () => ({ skill: "channel" }),
    before(z, r) {
      const back = r.mode === "defend";
      if (r.skill !== "channel" || !z.own.elementalist.stirred.length || (back && !has(z, "elementalist", "clash-back"))) return [];
      return [{ key: "clash", name: back ? "Clash back" : "Clash", say: back ? "It only hits whoever attacked you." : "It hits every foe close to one spot, out to long range.", ways: clashes(z).map((c) => ({ v: c.join("+"), label: c.length === 1 ? `Just ${c[0]}` : cap(c.join(" + ")), ...(back ? { cost: { resolve: 1 } } : {}) })) }];
    },
    thrown(z, x, on) {
      const w = on("clash");
      if (!w) return;
      const o = z.own.elementalist;
      const all = w.v.split("+");
      const pairs = pairsIn(all);
      const says = pairs.map(([a, b]) => O.clashOf(a, b));
      o.stirred = o.stirred.filter((e) => !all.includes(e));
      // A Wildfire keeps its 1 damage, and an element clashed with itself is
      // nothing but damage.
      const base = pairs.some(([a, b]) => a === b || [a, b].sort().join() === "fire,wind") ? 1 : 0;
      x.list = listOf("elementalist", { base });
      x.clash = { all, says: all.length === 1 ? [] : says, was: o.left };
      x.paid.push(`a clash of ${all.join(" and ")}`);
    },
    settle(z, x, v) { if (x.clash?.says.length) z.own.elementalist.left = v.ok ? R.text(x.clash.says.join(" "), 400) : x.clash.was; },
    show: (z, x, { v, esc }) => (x.clash?.says.length && v.ok ? `<p>${x.clash.says.map(esc).join(" ")} <small>It lasts till the end of next round.</small></p>` : ""),
    after(z, x, { btn, v }) {
      if (!x.clash) return [];
      return [
        ...(at(z, "elementalist", 5) && !x.kept ? [{ name: "Keep one", say: "One of them stays stirred.", buttons: x.clash.all.map((e) => btn(cap(e), "r-own", { p: "elementalist", do: "keep", k: e })).join("") }] : []),
        ...(at(z, "elementalist", 7) && v.ok && x.clash.says.length && !x.stays ? [{ name: "It stays", say: "What it left lasts the scene. One at a time.", buttons: btn("1 Resolve", "r-own", { p: "elementalist", do: "stays" }, "", !R.canPay(z, "resolve", 1)) }] : []),
      ];
    },
    taps: {
      keep(z, x, el) { const o = z.own.elementalist; if (x.kept || !x.clash.all.includes(el.dataset.k)) return false; x.kept = true; o.stirred = [...o.stirred, el.dataset.k]; },
      stays(z, x) { if (!R.pay(z, "resolve", 1)) return false; x.gone.resolve += 1; x.stays = true; x.paid.push("1 more Resolve so it stays"); },
    },
  },
  scribe: {
    strip: (z) => (z.own.scribe.lines.length ? `${plural(z.own.scribe.lines.length, "line")} waiting` : ""),
    start: () => ({ skill: "channel" }),
  },
  brewer: {
    strip: (z) => (z.own.brewer.hand.length ? `${plural(z.own.brewer.hand.length, "die", "dice")} in your handful` : ""),
  },
  mender: {
    strip: (z) => (z.own.mender.circle.length ? `${z.own.mender.circle.length + 1} in the circle` : ""),
    before(z) {
      const o = z.own.mender;
      if (o.middle !== "me") return [];
      const most = N("mender").lend;
      const each = Array.from({ length: most }, (_, i) => i + 1);
      const alone = !o.circle.some((m) => !m.foe);
      const ways = alone ? each.flatMap((n) => R.POOL_KEYS.map((k) => ({ v: `${n}-${k}`, label: `${n} ${R.POOLS[k].name}`, gift: n, cost: { [k]: n } }))) : each.map((n) => ({ v: String(n), label: plural(n, "point"), gift: n }));
      return [{ key: "lend", name: "You’re in the middle", say: alone ? "On your own, you give yourself the points." : "Each point comes off whoever gives it, from any of their pools.", ways }];
    },
    thrown(z, x, on) { if (on("lend")) x.paid.push("the circle’s strength"); },
  },
  singer: {
    strip: (z) => { const o = z.own.singer; return o.song.length ? `${o.song[o.at]?.t ?? ""} playing` : ""; },
  },
  stiller: {
    strip: (z) => { const n = z.own.stiller.foes.reduce((a, f) => a + f.on.length, 0); return n ? `${plural(n, "lock")} on` : ""; },
    start: (z) => ({ skill: best(z, BODY) }),
    before: (z, r) => (!z.own.stiller.off && ["channel", "attune"].includes(r.skill) ? [{ key: "gear", name: "You’re carrying the stilling gear", say: "You can’t roll Channel or Attune till you put it down, under Powers.", ways: [] }] : []),
    after(z, x, h) {
      const { btn, v, defend, times } = h;
      if (!v.ok || !x.fights) return [];
      const left = (defend ? times("buy-stiller-lock-back") : 1 + times("buy-stiller-second-lock")) - (x.locks ?? 0);
      if (left <= 0) return [];
      const f = z.own.stiller.foes.find((q) => q.id === x.foeId) ?? z.own.stiller.foes.at(-1);
      return [{ name: `Put a lock on ${f ? h.esc(f.t) : "them"}`, say: "1 Stamina. If what they were about to do needed what you’ve shut, they lose it.", buttons: O.LOCKS.filter(([k]) => !f?.on.includes(k)).map(([k, n]) => btn(`${n}, ${k}`, "r-own", { p: "stiller", do: "lock", k }, "", !R.canPay(z, "stamina", 1))).join("") }];
    },
    taps: {
      lock(z, x, el, h) {
        const o = z.own.stiller;
        const k = el.dataset.k;
        if (!R.pay(z, "stamina", 1)) return false;
        x.gone.stamina += 1;
        let f = o.foes.find((q) => q.id === x.foeId) ?? o.foes.at(-1);
        if (!f) { f = { id: R.newId(), t: h.who || "Whoever you hit", hits: 9, on: [] }; o.foes.push(f); x.notes.push("Ask your GM how many hits it’s got left, and put that under Powers."); }
        x.foeId = f.id;
        x.locks = (x.locks ?? 0) + 1;
        f.on = [...f.on, k];
        const name = Object.fromEntries(O.LOCKS)[k];
        x.paid.push(name);
        if (O.isCaught(z, f)) x.notes.push(`${f.t}’s caught: beaten, alive and held.`);
      },
    },
  },
};

// A finisher: every link's damage goes in, and the chain ends unless it's one
// that gets to stay.
function finish(z, x) {
  const o = z.own.blade;
  x.adds.push({ say: "Your links", n: o.chain.length });
  x.paid.push(`a finisher with ${o.chain.map((c) => c.t).join(", ")}`);
  if (at(z, "blade", 9) && !z.play.once["still-there"]) {
    z.play.once["still-there"] = true;
    x.notes.push("Your chain’s still there after it, this once.");
  } else o.chain = [];
}
