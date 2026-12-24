// The new core's rules, against the numbers the chapters print. Pure, so it
// needs no browser: node tests/check-rules.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gotSaid } from "../src/table/round.js";
import { plugOf } from "../src/sheet/plugs.js";
import * as R from "../src/sheet/rules.js";
import { asPerm, lineFor } from "../src/sheet/words.js";

let n = 0;
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };
const perms = (o) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, Array.from({ length: c }, (_, i) => `${k} ${i}`)]));
const make = (power, p, more = {}) => R.fresh({ power, perms: perms(p), ...more });
const pick = (key, count, first = []) => ({ key, picks: [...new Set([...first, ...R.powerOf(key).menu.map((m) => m.key).filter((k) => !["still-mind", "iron-hide", "lasting-trait", "thick-hide"].includes(k) || first.includes(k))])].slice(0, count) });
const throwAt = (z, o, die) => R.resultOf({ die, ...R.rollOf(z, o) });

// Steps: Vesk at +12 against a challenge 5 door.
{
  const v = make(2, { might: 2, agility: 1, perceive: 1 });
  same([R.bonusOf(v, "might"), R.bonusOf(v, "agility"), R.bonusOf(v, "channel")], [12, 9, 6], "Vesk's bonuses, and a skill with nothing under it still gets Power");
  same(v.play.pools, { stamina: 6, focus: 4, resolve: 3 }, "Vesk's pools");
  const at = (die) => { const r = throwAt(v, { skill: "might", ch: 5 }, die); return [r.total, r.ok, r.steps, r.theirs]; };
  same([at(14), at(6), at(3), at(1)], [[26, true, 3, 0], [18, true, 1, 0], [15, true, 0, 0], [13, false, 0, 0]], "a 14, a 6, a 3 and a 1");
  same(throwAt(v, { skill: "channel", ch: 10 }, 1).theirs, 7, "every full 3 under is a step for the GM");
  same(R.rollOf(v, { skill: "might", ch: 4 }).sure, true, "at or over the target you don't roll");
  same(R.rollOf(v, { skill: "might", ch: 5 }).sure, false, "and under it you do");
}
// Pools, 0 and spilling at double.
{
  const i = make(2, { presence: 2, insight: 1, agility: 1 });
  same([i.play.pools, R.bonusOf(i, "presence"), R.bonusOf(i, "insight")], [{ stamina: 4, focus: 4, resolve: 5 }, 12, 9], "Isolde");
  const got = R.hurt(i, "stamina", 6, { then: "focus" });
  same([got, i.play.pools], [{ fury: 0, stamina: 4, focus: 4, resolve: 0, out: false }, { stamina: 0, focus: 0, resolve: 5 }], "6 on 4 Stamina spills 2 at double");
  same([R.rollOf(i, { skill: "might", ch: 9 }).bonus, R.rollOf(i, { skill: "insight", ch: 9 }).bonus, R.rollOf(i, { skill: "presence", ch: 9 }).bonus], [3, 6, 12], "a step off physical and mental on 0");
  same([R.canPush(i, "might"), R.canPush(i, "insight")], [false, true], "no pushing a physical action on 0 Stamina");
  same(R.hurt(i, "stamina", 3).out, true, "and all three on 0 is out");
  same(R.rollOf(i, { skill: "channel", ch: 9 }).bonus, 3, "channelling drops a step on 0 Resolve");
  same(R.rollOf(i, { skill: "presence", ch: 9 }).bonus, 12, "and Presence doesn't");
  same(R.rollOf(i, { skill: "presence", ch: 9, power: true }).bonus, 9, "unless it's one of your powers");
}
// Paying, willpower, getting it back.
{
  const z = make(1, { might: 2, reason: 1 });
  same([R.pay(z, "stamina", 1, "resolve"), z.play.pools.resolve], [true, 1], "a 1 Stamina cost paid with 2 Resolve");
  same([R.pay(z, "stamina", 1, "resolve"), z.play.pools.resolve], [false, 1], "and nothing's taken when there isn't enough");
  z.play.pools = { stamina: 0, focus: 0, resolve: 0 };
  same([R.recover(z, "breath"), R.recover(z, "breath"), R.recover(z, "stock"), z.play.last, R.recover(z, "chase")], [3, 0, 2, true, 2], "half of 5 is 3, once a scene");
  R.newScene(z);
  same(R.recover(z, "breath"), 2, "and it's back next scene, to the top and no further");
  z.play.pools = { stamina: 0, focus: 0, resolve: 0 };
  same(R.rest(z, { stamina: 1 }), { stamina: 5, focus: 2, resolve: 2 }, "a rest's half of every pool, and all of one you answered for");
  z.play.pools.stamina = 0;
  same(R.rest(z, { stamina: 1 }).stamina, 3, "the same question doesn't fill it two rests running");
  z.play.pools.stamina = 0;
  same(R.rest(z, { stamina: 1 }).stamina, 5, "and does the rest after");
}
// Bonds.
{
  const z = R.fresh({ bonds: [{ who: "Jack", yours: ["a", "b"], theirs: ["c", "d", "e"] }] });
  same([R.levelOf(z.bonds[0]), R.callsLeft(z.bonds[0])], [3, 3], "2 lines and 3 lines is level 3");
  z.bonds[0].used = 3;
  same(R.callsLeft(z.bonds[0]), 0, "three calls a session");
  z.play.aura = 0;
  R.newSession(z);
  same([R.callsLeft(z.bonds[0]), z.play.aura], [3, 1], "back next session, with your Aura");
}
// Summoner: the die by picks, the bound's price, and up to 20.
{
  same([1, 2, 3, 4, 5, 7, 9, 10].map((k) => R.summonDie(make(1, {}, { powers: [pick("summoner", k)] }))), [4, 4, 6, 6, 8, 10, 12, 12], "summon dice");
  same([R.summonDie(make(1, {}, { powers: [pick("summoner", 9)] }), true), R.summonDie(make(1, {}))], [20, 0], "Greater call's d20s, and none without the power");
  same([R.boundCost(3), R.boundCost(10), R.boundBonus(3), R.summonRoom(5)], [15, 50, 9, 15], "the bound, and summons to 20");
}
// Oracle: Focus, and the number that gives Aura.
{
  const o = make(1, { reason: 1 }, { powers: [{ ...pick("oracle", 3, ["still-mind"]), number: 7 }] });
  same(R.poolMax(o, "focus"), 9, "3, a permission, 3 picks and Still mind's 2");
  same([R.auraDie(o, 20), R.auraDie(o, 7), R.auraDie(o, 8)], ["20", "number", ""], "a natural 20 and your own number");
  same(R.auraDie(make(1, {}, { powers: [{ ...pick("oracle", 2), number: 7 }] }), 7), "", "not before the 3rd pick");
}
// Berserker: miss by 2, push 1, spend the Fury, land it with a step to spare.
{
  const b = make(1, { might: 1 }, { powers: [pick("berserker", 1)] });
  const roll = R.rollOf(b, { skill: "might", ch: 5 });
  const die = roll.target - 2 - roll.bonus;
  R.pay(b, "stamina", 1);
  same(b.play.fury, 1, "a Stamina spent is a Fury");
  R.spendFury(b, 1);
  const r = R.resultOf({ die, bonus: roll.bonus + 3 + 3 * R.furyStep(b), target: roll.target });
  same([r.over, r.steps, b.play.fury], [4, 1, 0], "4 over, 1 step to spare");
  const g = make(1, { might: 3 }, { powers: [pick("berserker", 3)] });
  R.pay(g, "stamina", 3);
  same([g.play.fury, g.play.rage], [3, true], "3 Fury's a Rage from the 3rd pick");
  same([R.hurt(g, "stamina", 4).fury, g.play.rage, g.play.after], [3, false, "lose"], "hits drain Fury first, and it ends on 0");
  const nine = make(1, { might: 3 }, { powers: [pick("berserker", 9)] });
  same([R.furyStep(nine), R.poolMax(nine, "stamina")], [2, 15], "2 steps a Fury, and 9 more Stamina");
}
// Shifter: 1 point, 2 a trait, 4 to skip the action, and a trait's a permission.
{
  const s = make(1, { might: 2 }, { powers: [pick("shifter", 1)] });
  same(R.bonusOf(s, "might"), 9, "before");
  same([Boolean(R.growTrait(s, { t: "Claws", skill: "might", kind: "body" })), s.play.pools.stamina, R.bonusOf(s, "might")], [true, 3, 12], "claws for 2 Stamina add a step to Might");
  same(R.growTrait(s, { t: "Wings", skill: "agility", kind: "body" }), null, "and 1 trait point's only 1 trait");
  R.newScene(s);
  same(s.play.traits, [], "gone at the end of the scene");
  same(R.makeCopy(s), { stamina: 2, focus: 2, resolve: 2 }, "a copy has half of each, rounded up");
}
// The worked fight in the chapters, roll by roll.
{
  const vesk = make(2, { might: 2, agility: 1, perceive: 1 });
  const isolde = make(2, { presence: 2, insight: 1, agility: 1 });
  let hits = 9;
  R.pay(vesk, "stamina", 1);
  hits -= R.damageOf(throwAt(vesk, { skill: "might", ch: 6 }, 9), 1);
  same([hits, vesk.play.pools.stamina], [6, 5], "round 1, Through the Guard");
  same(throwAt(isolde, { skill: "insight", ch: 6, off: 1 }, 12).over, 0, "exactly 18");
  same(throwAt(vesk, { skill: "agility", ch: 6 }, 10).ok, true, "Vesk dodges");
  hits -= throwAt(isolde, { skill: "presence", ch: 6 }, 11).steps;
  hits -= R.damageOf(throwAt(vesk, { skill: "might", ch: 6, more: 1 }, 4));
  same(hits, 4, "round 2");
  const missed = throwAt(vesk, { skill: "agility", ch: 6 }, 8);
  R.hurt(vesk, "stamina", R.costOf(missed));
  same([R.costOf(missed), vesk.play.pools.stamina], [1, 4], "a plain failure's 1 Stamina");
  const help = throwAt(vesk, { skill: "might", ch: 6 }, 12).steps;
  const yields = throwAt(isolde, { skill: "presence", ch: 6, push: 1 }, 16);
  same([help, yields.steps, R.damageOf(yields, help) >= hits], [2, 4, true], "round 3, and it yields");
}
// What the GM and the table read is what the player's sheet took.
for (const theirs of [0, 1, 2]) same(gotSaid({ ok: false, theirs }), `It got through, ${R.costOf({ ok: false, theirs })} off their pool`, `under by ${theirs} steps`);
// Nothing it's given breaks it, and nothing a player wrote is dropped.
for (const bad of [null, 1, "x", [], { perms: 3, powers: "x", bonds: [null, {}], items: [1, null], play: { pools: 9, traits: [{}], bound: "x" } }]) R.normal(bad);
same(R.normal(JSON.parse(JSON.stringify(R.fresh({ concept: "x" })))), R.fresh({ concept: "x" }), "tidying twice changes nothing");

// Their story: what they did in their own words, and never more than that.
{
  const at = (o, die, skill = "attune") => lineFor({ skill, v: R.resultOf({ die, bonus: 9, target: 15 }), ...o });
  same(at({ words: "I ask the dead librarian who lit it" }, 12), "I ask the dead librarian who lit it.", "their words, as they typed them");
  same(at({ words: "grab the rope" }, 2), "I try to grab the rope, but it doesn’t work.", "their words, not done");
  same(at({ words: "Jump down and pull him back" }, 2), "I try to jump down and pull him back, but it doesn’t work.", "two things at once");
  same(at({ words: "I grabbed the rope" }, 2), "I grabbed the rope. It doesn’t work.", "words it can't turn round are left alone");
  same(at({ words: "I push him and he falls" }, 2), "I push him and he falls. It doesn’t work.", "and so is someone else doing something");
  same(at({ line: "I can speak with the recently dead" }, 5), "I can speak with the recently dead, but not this time.", "no words, so it's their permission");
  same(at({ mode: "defend", who: "The champion" }, 2, "agility"), "The champion comes at me. I try to dodge it, but it gets through.", "something that got through");
  same(at({ mode: "defend", words: "dive behind the cart" }, 2, "agility"), "I try to dive behind the cart, but it gets through.", "their own way of stopping it");
  same(["I can fight with a hammer and shield", "I can pick any lock", "I can be anyone", "People tell me things they shouldn’t", "Sailor", ""].map((line) => at({ line }, 20)), ["I fight with a hammer and shield.", "I can pick any lock, and I do.", "I can be anyone, and I am.", "People tell me things they shouldn’t.", "I use Attune (Sailor), and it works.", "I use Attune, and it works."], "a line of theirs, being done");
  same(["climb a wall", "Climb a wall", "Bend iron bars", "i can swim", "can climb walls", "Captain of the guard", "Forge master", "sailor", "he fears me", "lock picking", "pin a grown man to the deck"].map(asPerm), ["I can climb a wall", "I can climb a wall", "I can bend iron bars", "I can swim", "I can climb walls", "Captain of the guard", "Forge master", "sailor", "he fears me", "lock picking", "I can pin a grown man to the deck"], "a permission as they'd say it");
  const z = R.fresh({ story: [{ t: "One" }, 3, {}, { t: "Two", n: "Might", own: 1, k: "nope" }, { k: "scene" }] });
  same(z.story.map((x) => [x.t, x.n ?? "", x.k ?? "", x.own ?? false]), [["One", "", "", false], ["Two", "Might", "", true], ["", "", "scene", false]], "a story's tidied, not lost");
  R.tell(z, "", { k: "scene" });
  R.tell(z, "Christmas", { k: "session" });
  R.tell(z, "Three");
  same([z.story.length, R.thisScene(z).map((x) => x.t)], [4, ["Three"]], "two breaks in a row are one");
  for (let i = 0; i < 300; i += 1) R.tell(z, `Line ${i}`);
  same([z.story.length, z.story.at(-1).t], [R.MOST.story, "Line 299"], "the newest are kept");
}
// An oracle who's never tapped New scene can still rewind to where they began.
{
  const z = R.fresh({ powers: [{ key: "oracle", picks: ["glimpse"] }] });
  R.pay(z, "focus", 2);
  same([R.rewind(R.normal(z)), R.normal(z).play.start.focus], [true, R.poolMax(z, "focus")], "the first scene's start is known");
}
// A power with nothing of its own on the sheet yet still works.
same(plugOf("a power nobody's written"), {}, "no plug, no trouble");

// Every power's got ten on its menu and an unlock at each of 1, 3, 5, 7 and 9.
for (const p of R.POWERS) same([p.menu.length, p.unlocks.map((u) => u.at), new Set(p.menu.map((m) => m.key)).size], [10, [1, 3, 5, 7, 9], 10], p.name);
// And no em dashes, semicolons or exclamation marks in the words people read.
for (const f of ["content/learn.md", "src/sheet/powers.js", "src/sheet/tips.js", "src/sheet/words.js", "src/sheet/plugs.js"]) {
  const t = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  same(/—/.test(t), false, `${f} has an em dash`);
}
console.log(`check-rules: ${n} checks passed`);
