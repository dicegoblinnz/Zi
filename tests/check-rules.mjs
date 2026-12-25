// The new core's rules, against the numbers the chapters print. Pure, so it
// needs no browser: node tests/check-rules.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gotSaid } from "../src/table/round.js";
import { plugOf } from "../src/sheet/plugs.js";
import * as R from "../src/sheet/rules.js";
import { WEAPONS, kindIn, kindOf, usingFor, weaponOf } from "../src/sheet/weapons.js";
import { BLANK, BLANKS, CARRY, GEAR, GEAR_GROUPS, TAKEABLE, armourOn, armoursOn, carried, fillsBlank, gearNamed, gearOf, shieldAt, stopsOn } from "../src/sheet/gear.js";
import * as O from "../src/sheet/own.js";
import { CREW } from "../src/sheet/crew.js";
import { asPerm, lineFor } from "../src/sheet/words.js";

let n = 0;
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };
const perms = (o) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, Array.from({ length: c }, (_, i) => `${k} ${i}`)]));
const make = (p, more = {}) => R.fresh({ perms: perms(p), ...more });
// The first so many of a power's abilities, all under a skill it isn't tested on.
const pick = (key, count, first = [], skill = "attune") => { const picks = [...new Set([...first, ...R.powerOf(key).menu.filter((m) => !m.gone).map((m) => m.key).filter((k) => !["still-mind", "iron-hide", "lasting-trait", "thick-hide"].includes(k) || first.includes(k))])].slice(0, count); return { key, picks, under: Object.fromEntries(picks.map((k) => [k, skill])) }; };
const throwAt = (z, o, die, foe = null) => R.resultOf({ die, foe, gap: R.rollOf(z, o).gap });

// Skills start at 0, go up 1 for each thing under them, and stop at 10.
{
  const b = make({ might: 4, agility: 1 }, { powers: [{ key: "summoner", picks: ["a-week-by-morning"], under: { "a-week-by-morning": "endure" } }] });
  same([R.levelIn(b, "might"), R.levelIn(b, "agility"), R.levelIn(b, "channel"), R.levelIn(b, "endure")], [4, 1, 0, 1], "a permission's 1, an ability's 1, and nothing's 0");
  same(b.play.pools, { stamina: 9, focus: 3, resolve: 3 }, "3 and every level in each group, whether it's from a permission or an ability");
  const at = (n, falls) => R.isFull(make({ might: n }, { falls }), "might");
  same([at(4, 0), at(5, 0), at(5, 1), at(7, 1), at(8, 2), at(9, 2), at(9, 3), at(10, 3)], [false, true, false, true, false, true, false, true], "5 to start with, then 7, 9 and 10 as the mountains come down");
  same(R.levelIn(make({ might: 8 }), "might"), 8, "and someone already past it keeps what they've got");
  const full = make({ might: 14 });
  same([R.levelIn(full, "might"), R.isFull(full, "might"), full.perms.might.length], [10, true, 14], "10's the top, and nobody loses a line they wrote");
  same(R.levelIn(R.normal({ v: 1, core: 2, perms: { might: ["a"] }, powers: [{ key: "berserker", picks: ["bodyguard"] }] }), R.powerOf("berserker").menu.find((m) => m.key === "bodyguard").skill), 1, "one with no skill picked goes where it fits");
}
// The pools: 3, every skill level in the group, and what a power adds. Mo's
// own sums, off Allariana: 7 oracle picks, 4 of them under Mind and 3 under Soul.
{
  const picks = ["still-mind", "expose", "glimpse", "deeper-sight", "twist-fate", "touch-of-the-past", "omen", "linked-fates", "dream-weaver", "echo-of-the-past"].filter((k) => k !== "still-mind").slice(0, 7);
  const under = Object.fromEntries(picks.map((k, i) => [k, ["reason", "perceive", "insight", "insight", "channel", "attune", "presence"][i]]));
  const all = make({ agility: 1, reason: 2, perceive: 2, insight: 2, channel: 3, attune: 2, presence: 2 }, { powers: [{ key: "oracle", picks, under }] });
  same(R.SKILL_KEYS.map((k) => R.levelIn(all, k)), [0, 1, 0, 3, 3, 4, 4, 3, 3], "her nine skills");
  const most = (z) => R.POOL_KEYS.map((k) => R.poolMax(z, k));
  same(most(all), [4, 20, 13], "Stamina 4, Focus 3 and 10 and 7, Resolve 3 and 10");
  for (const k of R.POOL_KEYS) same(R.poolParts(all, k).reduce((n, [, x]) => n + x, 0), R.poolMax(all, k), `and the ${k} card adds up to the same`);
  // One saved while the pools only counted permissions: what's spent stays spent.
  const { sum, ...before } = structuredClone(all);
  const saved = (stamina, focus, resolve, start) => R.normal({ ...before, play: { ...before.play, pools: { stamina, focus, resolve }, ...(start ? { start } : {}) } });
  const now = (z) => R.POOL_KEYS.map((k) => z.play.pools[k]);
  same(now(saved(4, 16, 8)), [4, 20, 11], "8 of 10 is 11 of 13, and what's full stays full");
  same(now(saved(0, 1, 0)), [0, 5, 3], "and the rest go up with their most");
  same(Object.values(saved(4, 16, 8, { stamina: 4, focus: 16, resolve: 10 }).play.start), [4, 20, 13], "so an oracle rewinds to the right place");
  same(now(R.normal(JSON.parse(JSON.stringify(saved(4, 16, 8))))), [4, 20, 11], "once, and never again");
  // An old page can't see past 16 Focus and 10 Resolve. It spends 2 and 1.
  const { sum: _s, ...late } = structuredClone({ ...before, notes: "Later", play: { ...before.play, pools: { stamina: 4, focus: 14, resolve: 9 } } });
  const back = R.normal(R.keepPools(all, late));
  same([now(back), back.notes], [[4, 18, 12], "Later"], "and that comes off what she really had");
  // Every power that adds to a pool, and abilities under Body skills.
  const bers = make({ might: 2, endure: 2 }, { powers: [{ key: "berserker", picks: ["bodyguard", "charge", "iron-hide"], under: { bodyguard: "endure", charge: "agility", "iron-hide": "endure" } }] });
  same([most(bers), R.poolParts(bers, "stamina").map(([, x]) => x)], [[3 + 7 + 3 + 2, 3, 3], [3, 7, 3, 2]], "a berserker's 7 Body levels, 3 picks and Iron hide");
  const still = make({ endure: 1 }, { powers: [{ key: "stiller", picks: ["leash", "ring-of-dust"], under: { leash: "might", "ring-of-dust": "endure" } }] });
  same(R.poolMax(still, "stamina"), 3 + 3 + 2, "a stiller's 3 Body levels and 2 picks");
  // A shifter's trait lifts its pool as well as its skill, for as long as it's there.
  const shift = () => make({ might: 1 }, { powers: [{ key: "shifter", picks: ["mimic", "adapt"], under: { mimic: "perceive", adapt: "insight" } }] });
  const claws = (z) => R.growTrait(z, { t: "Claws", skill: "might", kind: "body" });
  const at = (z) => [z.play.pools.stamina, R.poolMax(z, "stamina")];
  const a = shift();
  same([at(a), Boolean(claws(a)), at(a), R.levelIn(a, "might")], [[4, 4], true, [3, 5], 2], "claws cost 2 Stamina and put 1 on it");
  same(at(R.normal(JSON.parse(JSON.stringify(a)))), [3, 5], "and it's the same once it's saved");
  R.dropTraits(a, () => true, { back: true });
  same(at(a), [4, 4], "reabsorbing gives the 2 back and takes the 1");
  claws(a); R.heal(a, "stamina", 9);
  same(at(a), [5, 5], "it fills to the new top");
  R.dropTraits(a, () => true);
  same(at(a), [4, 4], "dropping it takes what's over");
  claws(a); R.dropTraits(a, () => true);
  same(at(a), [3, 4], "and nothing if there isn't any over");
  claws(a); claws(a);
  same([at(a), a.play.traits.length], [[0, 5], 2], "a second on the same skill doesn't lift it again");
  R.newScene(a);
  same(at(a), [0, 4], "and they're gone with the scene");
  const f = shift();
  R.growTrait(f, { t: "Gills", skill: "endure", kind: "body", away: true });
  same([at(f), R.levelIn(f, "endure")], [[2, 4], 0], "one grown on a friend is theirs");
  R.addTrait(f, { id: "big", t: "Six metres tall", skill: "might", kind: "body", pts: 1, cost: 2, size: true });
  same([at(f), R.levelIn(f, "might")], [[2, 4], 1], "and being bigger doesn't raise anything");
}
// The gap: 3 a level to whoever's ahead, and a plain d20 for the other.
{
  const b = make({ might: 4 });
  const at = (ch, die, foe) => { const r = throwAt(b, { skill: "might", ch }, die, foe); return [r.total, r.target, r.ok, r.steps, r.theirs]; };
  same(at(3, 13, 9), [16, 9, true, 2, 0], "1 up: 13 and 3 against a 9 is 7 over, so 2 steps");
  same(at(6, 10, 10), [10, 16, false, 0, 2], "2 down: their 10 and 6 against a 10");
  same(at(4, 10, 10), [10, 10, true, 0, 0], "level, and matching it's enough");
  same(at(1, 1, 11), [10, 11, false, 0, 0], "a miss by 1 or 2 is just a miss");
  same([R.rollOf(b, { skill: "might", ch: 1 }).sure, R.rollOf(b, { skill: "might", ch: 4, fights: false }).sure], [false, true], "anything that can fight back rolls, and a door you're good enough for just opens");
  const v = make({ agility: 4 });
  same([R.rollOf(v, { skill: "agility", ch: 6, fights: false }).need, throwAt(v, { skill: "agility", ch: 6, fights: false }, 6).ok, throwAt(v, { skill: "agility", ch: 6, fights: false }, 5).ok], [6, true, false], "a challenge 6 ledge needs a 6");
  same([R.rollOf(v, { skill: "might", ch: 6, fights: false }).far, R.rollOf(v, { skill: "might", ch: 7, fights: false }).far], [false, true], "18's there on a d20 and 21 isn't");
}
// Pools, 0 and spilling at double. A skill never goes under 0.
{
  const i = make({ presence: 2, insight: 1, agility: 1 });
  same(i.play.pools, { stamina: 4, focus: 4, resolve: 5 }, "Isolde");
  const got = R.hurt(i, "stamina", 6, { then: "focus" });
  same([got, i.play.pools], [{ fury: 0, stamina: 4, focus: 4, resolve: 0, out: false }, { stamina: 0, focus: 0, resolve: 5 }], "6 on 4 Stamina spills 2 at double");
  same([R.levelNow(i, "agility"), R.levelNow(i, "might"), R.levelNow(i, "insight"), R.levelNow(i, "presence")], [0, 0, 0, 2], "1 lower on 0, and 0's as low as it goes");
  same([R.canPush(i, "might"), R.canPush(i, "insight")], [false, true], "no pushing a physical action on 0 Stamina");
  same(R.rollOf(i, { skill: "insight", ch: 5, push: 2 }).level, 2, "and a push counts from there");
  same(R.hurt(i, "stamina", 3).out, true, "and all three on 0 is out");
  same(R.levelNow(make({ channel: 2 }, { play: { pools: { resolve: 0 } } }), "channel"), 1, "channelling's 1 lower on 0 Resolve");
  same([R.levelNow(i, "presence"), R.levelNow(i, "presence", { power: true })], [2, 1], "and Presence isn't, unless it's one of your powers");
}
// Paying, willpower, getting it back.
{
  const z = make({ might: 2, reason: 1 }, { vice: "x", aspiration: "y" });
  same([R.pay(z, "stamina", 1, "resolve"), z.play.pools.resolve], [true, 1], "a 1 Stamina cost paid with 2 Resolve");
  same([R.pay(z, "stamina", 1, "resolve"), z.play.pools.resolve], [false, 1], "and nothing's taken when there isn't enough");
  z.play.pools = { stamina: 0, focus: 0, resolve: 0 };
  same([R.recover(z, "breath"), R.recover(z, "breath"), R.recover(z, "vice"), R.recover(z, "chase")], [3, 0, 2, 2], "half your Stamina, half your Focus and half your Resolve, once a scene each");
  same([z.play.pools, z.growth], [{ stamina: 3, focus: 2, resolve: 2 }, 0], "and an aspiration gets you no growth");
  R.newScene(z);
  same([R.recover(z, "breath"), R.recover(z, "vice"), R.recover(z, "chase")], [2, 2, 1], "all three are back next scene, to the top and no further");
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
  same([1, 2, 3, 4, 5, 7, 9, 10].map((k) => R.summonDie(make({}, { powers: [pick("summoner", k)] }))), [4, 4, 6, 6, 8, 10, 12, 12], "summon dice");
  same([R.summonDie(make({}, { powers: [pick("summoner", 9)] }), true), R.summonDie(make({}))], [20, 0], "Greater call's d20s, and none without the power");
  same([R.boundCost(3), R.boundCost(10), R.summonRoom(5)], [15, 50, 15], "the bound, and summons to 20");
}
// Oracle: Focus, and the number that gives Aura.
{
  const o = make({ reason: 1 }, { powers: [{ ...pick("oracle", 3, ["still-mind"]), number: 7 }] });
  same(R.poolMax(o, "focus"), 9, "3, a permission, 3 picks and Still mind's 2");
  same([R.auraDie(o, 20), R.auraDie(o, 7), R.auraDie(o, 8)], ["20", "number", ""], "a natural 20 and your own number");
  same(R.auraDie(make({}, { powers: [{ ...pick("oracle", 2), number: 7 }] }), 7), "", "not before the 3rd pick");
}
// Berserker: Fury for every Stamina, a Rage on 3, and 2 steps each from the 9th.
{
  const b = make({ might: 1 }, { powers: [pick("berserker", 1)] });
  R.pay(b, "stamina", 1);
  same(b.play.fury, 1, "a Stamina spent is a Fury");
  R.spendFury(b, 1);
  same([R.rollOf(b, { skill: "might", ch: 5, push: 1 + R.furyStep(b) }).gap, b.play.fury], [-2, 0], "1 pushed and 1 Fury is 2 levels");
  const g = make({ might: 3 }, { powers: [pick("berserker", 3)] });
  R.pay(g, "stamina", 3);
  same([g.play.fury, g.play.rage], [3, true], "3 Fury's a Rage from the 3rd pick");
  same([R.hurt(g, "stamina", 4).fury, g.play.rage, g.play.after], [3, false, "lose"], "hits drain Fury first, and it ends on 0");
  R.gainFury(g, 1);
  same([g.play.rage, g.play.after], [true, ""], "and it's still going if some Fury's back before the round's over");
  const nine = make({ might: 3 }, { powers: [pick("berserker", 9)] });
  same([R.furyStep(nine), R.poolMax(nine, "stamina")], [2, 15], "2 steps a Fury, and 9 more Stamina");
}
// Shifter: 1 point, 2 a trait, 4 to skip the action, and a trait's a permission.
{
  const s = make({ might: 2 }, { powers: [pick("shifter", 1)] });
  same([Boolean(R.growTrait(s, { t: "Claws", skill: "might", kind: "body" })), s.play.pools.stamina, R.levelIn(s, "might")], [true, 4, 3], "claws for 2 Stamina make Might 1 higher, and Stamina with it");
  s.play.traits.push({ ...s.play.traits[0], id: "b" });
  same(R.levelIn(s, "might"), 3, "a second trait on a skill doesn't raise it again");
  s.play.traits.pop();
  same(R.levelIn({ ...s, perms: { ...s.perms, might: Array(12).fill("x") } }, "might"), 11, "and one can take a full skill 1 past 10");
  same(R.growTrait(s, { t: "Wings", skill: "agility", kind: "body" }), null, "and 1 trait point's only 1 trait");
  R.newScene(s);
  same(s.play.traits, [], "gone at the end of the scene");
  same(R.makeCopy(s), { stamina: 2, focus: 2, resolve: 2 }, "a copy has half of each, rounded up");
}
// Weapons: every one has a list of its own, and the sheet knows them by name.
{
  same([kindIn("A rusty dagger"), kindIn("Two-handed greatsword"), kindIn("A letter from home"), kindIn("An ember stone on a chain")], ["dagger", kindIn("greatsword"), "", ""], "known by its name, and most things aren't weapons");
  same(WEAPONS.filter((w) => !w.buys.length || w.buys.some((b) => b.length !== 5 || b[1] < 1 || b[3] < 1)).map((w) => w.key), [], "and nothing on a list is free or endless");
  const dmg = (key) => weaponOf(key).buys.filter((b) => b[2]).reduce((n, b) => n + b[2] * b[3], 0);
  same([dmg("dagger"), dmg("sword")], [1, 3], "a dagger's 1 more at most, and a sword's 3");
  same([kindOf({ t: "A sword", w: "none" }), Boolean(weaponOf("none"))], ["none", false], "and you can say it isn't one");
}
// A sheet from 24 Dec: nothing goes missing, and its Power's written down.
{
  const was = { v: 1, power: 3, perms: { might: ["I can lift a cart"], attune: ["I can hear the dead"] }, powers: [{ key: "berserker", picks: ["hurl", "bodyguard"] }], items: [{ t: "Axe", note: "Dad's" }], bonds: [{ id: "a", who: "Jack", yours: ["x"], theirs: [] }], vice: "Cards", play: { once: { stock: true }, pools: { stamina: 1 } } };
  const z = R.normal(was);
  same([z.perms.might, z.perms.attune, z.powers[0].picks, z.items[0].note, z.bonds[0].yours, z.vice, z.play.pools.stamina, z.play.once.vice], [["I can lift a cart"], ["I can hear the dead"], ["hurl", "bodyguard"], "Dad's", ["x"], "Cards", 3, true], "all of it’s still there, with 2 Body abilities on the Stamina they had");
  same([z.moved.todo.map((x) => x.k), z.old[0].head], [["levels", "under", "points"], "Power"], "and there's a note about what's changed");
  const says = (was, points) => `You were at Power ${was}. There’s no Power number any more. Each level past the first is worth 1 growth point, so that’s ${points}. Add ${points === "1 point" ? "it" : "them"} yourself under Skills.`;
  same(z.old[0].lines, [says(3, "2 points")], "and it's 1 growth point for each level past the first");
  same([2, 3, 20].map((n) => R.oldLine(`You were at Power ${n}. There’s no Power number any more, so ask your GM how many growth points that’s worth.`)), [says(2, "1 point"), says(3, "2 points"), says(20, "19 points")], "a note saved before that was settled says it too");
  same(R.oldLine("Dad’s axe"), "Dad’s axe", "and nothing else they've kept is touched");
  same(R.normal(JSON.parse(JSON.stringify(z))), z, "once");
}
// The old page, left open on a phone, saves over a sheet that's moved on.
{
  const mine = R.normal({ core: 2, v: 1, growth: 2, falls: 1, story: [{ t: "I hold the line." }], perms: { might: ["a"] }, items: [{ t: "Thing", w: "sword" }], powers: [{ key: "berserker", picks: ["charge", "free-hit"], under: { charge: "might" } }, { key: "oracle", picks: ["glimpse"] }] });
  const { core, growth, falls, story, ...rest } = mine;
  const late = { ...rest, power: 1, perms: { ...mine.perms, might: ["a", "b"] }, items: [{ t: "Thing", note: "new" }], powers: [{ key: "berserker", picks: ["charge", "iron-hide"] }] };
  const z = R.normal(R.keepCore(mine, late));
  same([z.perms.might, z.items, z.powers[0].picks.sort(), z.powers.length], [["a", "b"], [{ t: "Thing", note: "new", w: "sword" }], ["charge", "free-hit", "iron-hide"], 1], "what they changed on it, and what it couldn't see");
  same([z.core, z.growth, z.falls, z.story.map((x) => x.t), z.powers[0].under.charge, z.old], [2, 2, 1, ["I hold the line."], "might", []], "and the rest of the sheet's still there");
}
{
  // A phone that hadn't heard about what they bought.
  const mine = R.normal({ core: 2, v: 1, growth: 1, perms: { might: ["a", "b"] }, powers: [{ key: "summoner", picks: ["old-life", "swap"] }] });
  const z = R.normal(R.keepCore(mine, { v: 1, power: 1, perms: { might: ["a"] }, powers: [], notes: "x" }));
  same([z.growth, z.powers[0].picks, z.notes], [3, ["old-life"], "x"], "gives the points back for what's gone, and keeps what it couldn't have known about");
}
// What the GM and the table read is what the player's sheet took.
for (const theirs of [0, 1, 2]) same(gotSaid({ ok: false, theirs }), `It got through, ${R.costOf({ ok: false, theirs })} off their pool, before any armour`, `under by ${theirs} steps`);
// Nothing it's given breaks it, and nothing a player wrote is dropped.
for (const bad of [null, 1, "x", [], { perms: 3, powers: "x", bonds: [null, {}], items: [1, null], play: { pools: 9, traits: [{}], bound: "x" } }]) R.normal(bad);
same(R.normal(JSON.parse(JSON.stringify(R.fresh({ concept: "x" })))), R.fresh({ concept: "x" }), "tidying twice changes nothing");

// Their story: what they did in their own words, and never more than that.
{
  const at = (o, die, skill = "attune") => lineFor({ skill, v: R.resultOf({ die, foe: 8, gap: 0 }), ...o });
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
// Gear: every thing's in a group and known by its own name or what it's been
// called, and nothing on it adds damage or costs more than 2 steps.
{
  same([new Set(GEAR.map((g) => g.key)).size, GEAR.filter((g) => !GEAR_GROUPS.some((q) => q.key === g.in)), GEAR.filter((g) => (WEAPONS.some((w) => w.key === g.key) && g.as !== g.key) || g.key === "none")], [GEAR.length, [], []], "one key each, and none that's a weapon's, bar the shield");
  same(GEAR.filter((g) => ![g, undefined].includes(GEAR.find((q) => q.found.test(g.name)))).map((g) => g.key), [], "nothing answers to another thing's name");
  same(GEAR.flatMap((g) => g.stops ?? []).filter(([name, n, dmg, say]) => !name || ![1, 2].includes(n) || ![0, 1].includes(dmg) || Boolean(dmg) !== /2 back/.test(say) || !say.endsWith(".")), [], "what steps buy when a blow's stopped");
  const wearing = (...items) => ({ items: items.map((t) => ({ t })) });
  same([stopsOn(wearing("A knife")), stopsOn(wearing("Mail", "A shield", "A helmet")), stopsOn(wearing("Mail", "Worry beads"), "focus"), stopsOn(wearing("Mail"), "resolve")].map((l) => l.map((g) => g.key)), [["bare"], ["mail", "shield", "helmet"], ["beads"], []], "what's got a list when a blow's stopped");
  same([armourOn(wearing("Plate armour", "Robes of office"), "resolve").key, armourOn(wearing("Plate armour"), "focus"), shieldAt(wearing("A knife", "A buckler")), shieldAt(wearing("A knife"))], ["robes", null, 1, -1], "each pool's got its own, and where the shield is");
  same([armoursOn(wearing("Robes of office", "Keepsake"), "resolve"), armoursOn(wearing("Plate armour", "Leathers")), armoursOn(wearing("Plate armour", "Furs"), "stamina", { cold: true }), armoursOn(wearing("Plate armour"), "stamina", { cold: true })].map((l) => l.map((g) => g.key)), [["robes", "keepsake"], ["plate"], ["furs"], []], "you pick between robes and a keepsake, and only furs do the cold");
  same([gearOf({ t: "A fur-lined cloak" }).key, kindOf({ t: "Spiked shield" }), stopsOn(wearing("Mirror shield"), "resolve").map((g) => g.key)], ["cloak", "shield", ["mirror"]], "a fur cloak's a cloak, and a mirror shield works on a curse");
  {
    const q = R.fresh({ items: [{ t: "A shield", broken: true }] });
    q.play.once.shield = true;
    R.rewind(q);
    same(q.items[0].broken, undefined, "a rewound scene gives the shield back");
  }
  same(["A shield", "Tower shield", "My buckler", "A mirror shield"].map((t) => [gearOf({ t }).key, kindOf({ t })]), [["shield", "shield"], ["tower", "shield"], ["buckler", "shield"], ["mirror", "shield"]], "every shield's got the shield list to hit with");
  same([gearOf({ t: "Hers", w: "shield" }).key, kindOf({ t: "Hers", w: "shield" }), kindOf({ t: "Spiked armour" }), TAKEABLE.some((g) => g.bare)], ["shield", "shield", "", false], "one they'd already said was a shield still is");
  same(GEAR.flatMap((g) => g.buys).filter(([name, n, say]) => !name || ![1, 2].includes(n) || !say.endsWith(".") || /more damage/.test(say)), [], "what steps buy");
  const is = (t, w) => gearOf({ t, ...(w ? { w } : {}) })?.key ?? "";
  same([is("A set of picks"), is("Worn leathers"), is("Plate armour"), is("A torn map"), is("An old letter"), is("Court clothes"), is("A length of rope", "none"), is("Dock clothes", "clothes")], ["picks", "leathers", "plate", "map", "", "clothes", "", "clothes"], "known by its name, unless they say otherwise");
  same([kindOf({ t: "A crowbar" }), kindOf({ t: "Prise", w: "crowbar" }), kindOf({ t: "A rope", w: "rope" }), kindOf({ t: "A blank", w: BLANK })], ["hammer", "hammer", "", ""], "a crowbar's a hammer as well, and a rope isn't a weapon");
  const both = (t) => [kindOf({ t }), is(t)];
  same([both("Chain mail"), both("A chain shirt"), both("A lock pick"), both("A throwing net"), both("A horse bow"), both("A boat hook"), both("A pack horse"), both("A bundle of twigs"), both("A length of chain")], [["", "mail"], ["", "mail"], ["", "picks"], ["", "net"], ["bow", ""], ["spear", ""], ["", "mule"], ["", ""], ["whip", ""]], "one or the other, and never both");
  same(usingFor(R.fresh({ items: [{ t: "A knife", broken: true }, { t: "A sword" }] }), { skill: "might" }), "sword", "a broken weapon's not what they reach for");
  const z = R.fresh({ items: [{ t: "Plate armour" }, { t: "Leathers" }, { t: "A sword", broken: true, note: "Dad's" }, { t: "My mum's ring" }, { t: "A blank", w: BLANK }] });
  same([armourOn(z).key, carried(z).length, z.items[2]], ["plate", 4, { t: "A sword", note: "Dad's", broken: true }], "the better armour counts, a ring doesn't take up room, and a broken thing stays broken");
  z.items[0].broken = true;
  same(armourOn(z).key, "leathers", "and broken armour's no use");
  z.play.once.armour = true;
  z.play.once.gear = true;
  Object.assign(z.play.once, { shield: true, "armour-focus": true });
  same(R.normal(z).play.once, { armour: true, "armour-focus": true, shield: true, gear: true }, "they're all kept");
  R.newScene(z);
  same(z.play.once, {}, "and back with a new scene");
  same(["rope", "crowbar", "horse", "plate", "purse", "pebble"].map((k) => fillsBlank(gearNamed(k))), [true, true, false, false, false, false], "what a blank can turn out to be");
  same(CREW.map((c) => c.z()).filter((q) => carried(q).length > CARRY || q.items.filter((x) => x.w === BLANK).length > BLANKS), [], "the ready-made crew carry six at most");
}
// A power with nothing of its own on the sheet yet still works.
same(plugOf("a power nobody's written"), {}, "no plug, no trouble");

// The powers on trial: what each one keeps, and what it does to the rest.
{
  const with_ = (key, count, own = {}, more = {}) => R.normal({ core: 2, falls: 3, perms: perms({ might: 3, reason: 3, channel: 3 }), powers: [{ key, picks: R.powerOf(key).menu.map((m) => m.key).slice(0, count), under: {} }], own: { [key]: own }, ...more });
  const trial = R.POWERS.filter((p) => p.trial);
  same([R.POWERS.length, trial.length], [21, 17], "17 on trial, and the four from before");
  for (const p of trial) {
    same([p.core, p.coreName, p.abnu, p.example, p.outside, p.start, p.perPick, p.limit, p.runs, p.tracks, p.aura[0]?.text].every(Boolean), true, `${p.name} has everything its page needs`);
    same(p.menu.filter((m) => m.out).length >= 3, true, `${p.name} has 3 or more for outside a fight`);
    same(/[;!]/.test(JSON.stringify(p)), false, `${p.name} has no semicolons or exclamation marks`);
    const z = with_(p.key, 10);
    same(JSON.stringify(R.normal(JSON.parse(JSON.stringify(z)))), JSON.stringify(z), `a ${p.name} reads back the same`);
    same(R.normal({ ...z, own: { [p.key]: "nonsense" } }).own[p.key], z.own[p.key], `and whatever's saved for a ${p.name}, it opens`);
    const s = structuredClone(z);
    R.newScene(s); R.rest(s); R.newSession(s);
    same(R.normal(s).own[p.key], z.own[p.key], `a ${p.name} with nothing going has nothing to lose`);
  }
  same(R.normal({ core: 2 }).own, {}, "nobody else keeps anything");
  same(O.CLASHES && Object.keys(O.CLASHES).length, 10, "ten clashes");
  same(O.VERSES.length, 8, "eight verses");

  // Pools: a line holds its Resolve till it goes off, and a burn's for good.
  // The picks are all put under Might here, so they're Stamina and nothing else.
  const on_ = (key, count, own) => with_(key, count, own, { powers: [{ key, picks: R.powerOf(key).menu.map((m) => m.key).slice(0, count), under: Object.fromEntries(R.powerOf(key).menu.map((m) => [m.key, "might"])) }] });
  same(R.poolMax(on_("scribe", 2, { lines: [{ then: "x", n: 2 }] }), "resolve"), 3 + 3 + 2 - 2, "a line lowers the maximum");
  same(R.poolMax(on_("scarred", 2, { scars: ["eyes"], burnt: { focus: 1 }, raised: { stamina: 2 } }), "focus"), 3 + 3 - 1, "a burn does too");
  same(R.poolMax(on_("scarred", 2, { scars: ["eyes"], raised: { stamina: 2 } }), "stamina"), 3 + 3 + 2 + 2, "and a pick raises one, as well as its skill");
  same(R.poolMax(on_("stiller", 3), "stamina"), 3 + 3 + 3 + 3, "a Stiller pick is 1 Stamina, on top of its Body level");

  // How many of each they get, from the lines under each pick.
  same([O.techMost(with_("blade", 3)), O.carryMost(with_("bulwark", 3)), O.handMost(with_("brewer", 9)), O.awakeMost(with_("speaker", 9)), O.beastMost(with_("packmate", 1)), O.debtMost(with_("broker", 1)), O.fileMost(with_("seeker", 1)), O.verseMost(with_("singer", 1)), O.elementMost(with_("elementalist", 4))], [6, 6, 13, 11, 6, 2, 2, 4, 5], "what each pick's worth");

  // A hit, and what it knocks loose.
  const g = with_("gatherer", 1, { pile: [3, 4, 6, 2] });
  same([O.knocked(g, 3).length, g.own.gatherer.pile], [1, [3]], "each damage knocks a die out");
  const b = with_("blade", 1, { chain: [{ t: "a" }, { t: "b" }] });
  O.knocked(b, 3);
  same(b.own.blade.chain.length, 2, "3 doesn't break a chain");
  O.knocked(b, 4);
  same(b.own.blade.chain.length, 0, "and 4 does");
  const late = with_("blade", 5, { chain: [{ t: "a" }, { t: "b" }] });
  O.knocked(late, 4);
  same(late.own.blade.chain.length, 1, "from the 5th pick it's only the last link");
  const sh = with_("shade", 1, { gone: true, moments: 2 });
  O.knocked(sh, 1);
  same([sh.own.shade.gone, sh.own.shade.moments], [false, 0], "a hit finds a Shade");

  // The pile: 6s hurt, 1s leak unless they're steady, and three 1s burst it.
  const pile = with_("gatherer", 1);
  pile.own.gatherer.pile = [0, 0, 0, 0, 0];
  same([O.rollPile(pile, [3, 1, 4, 6, 6]), pile.own.gatherer.pile], [{ sixes: 2, ones: 1, burst: false }, [3, 4, 6, 6]], "the doc's own example");
  pile.own.gatherer.pile = [0, 0, 0, 0];
  same(O.rollPile(pile, [2, 1, 1, 1]).burst, true, "three 1s");
  pile.own.gatherer.pile = [0, 0, 0];
  same(O.rollPile(pile, [1, 1, 1]).burst, false, "one of them's steady");

  // What a handful makes.
  same([[5, 5], [2, 2], [3, 4, 5], [1, 2, 3], [6, 6, 6], [2, 4], [1, 2]].map((f) => { const s = O.setOf(f); return s && `${s.kind} ${s.dose}`; }), ["pair big", "pair small", "run big", "run small", "three big", null, null], "the shape and the dose");

  // Scars.
  const sc = with_("scarred", 3, { scars: ["eyes", "legs", "hands"], open: ["eyes", "legs", "hands"] });
  same([O.hurtMore(sc), O.cutsBoth(sc)], [3, 2], "every open scar's 1 more on them, and up to 2 on their hits");
  same(O.burns(sc), ["new"], "one burn a scene");
  sc.play.once.burn = true;
  same(O.burns(sc), [], "and then none");
  // Caught, with as many locks on as hits left.
  same([O.isCaught(with_("stiller", 3), { on: ["legs", "eyes"], hits: 3 }), O.isCaught(with_("stiller", 7), { on: ["legs", "eyes"], hits: 3 })], [false, true], "from the 7th pick each counts for 2");
  // A new scene and a rest.
  const m = with_("mender", 5, { circle: [{ who: "Bram" }, { who: "A champion", foe: true }] });
  R.newScene(m);
  same(m.own.mender.circle.map((x) => x.who), ["Bram"], "friends stay linked from the 5th pick");
  R.rest(m);
  same(m.own.mender.circle.length, 0, "till they rest");
  // Once a scene and once a session.
  const o = with_("stiller", 10);
  Object.assign(o.play.once, { "let-them-walk": true, "lock-anything": true });
  same(R.normal(o).play.once, { "let-them-walk": true, "lock-anything": true }, "both kept");
  R.newScene(o);
  same(o.play.once, { "let-them-walk": true }, "a scene brings one back");
  R.newSession(o);
  same(o.play.once, {}, "and a session the other");
  // The tool that knows the job.
  same(R.levelIn(with_("speaker", 1, { tool: "A knife", fits: "might" }), "might"), 4, "the skill it fits is 1 higher");
  {
    const s = with_("speaker", 1, { tool: "A knife", fits: "might" });
    const plain = with_("speaker", 1);
    same(R.poolMax(s, "stamina"), R.poolMax(plain, "stamina") + 1, "and so's its pool");
    s.play.pools.stamina = R.poolMax(s, "stamina");
    R.newScene(s);
    same([s.play.pools.stamina, R.poolMax(s, "stamina")], [R.poolMax(plain, "stamina"), R.poolMax(plain, "stamina")], "till the scene ends");
  }

  // One from before 25 Dec, saving over it twice, doesn't get points for picks
  // that were never lost.
  {
    const now_ = with_("blade", 3);
    const { own: _o, knows: _k, core: _c, ...older } = structuredClone(now_);
    const send = { ...older, powers: [] };
    const once_ = R.normal(R.keepPowers(now_, R.keepCore(now_, send)));
    const twice = R.normal(R.keepPowers(once_, R.keepCore(once_, send)));
    same([twice.growth, twice.powers[0].picks.length], [0, 3], "no points for nothing");
  }
  same(R.ONCE.session.includes("burn-a-bond"), true, "a bond burns once a session");

  // An old page that's never heard of a power saves over it, and loses nothing.
  const mine = with_("blade", 2, { techs: [{ t: "Low Door" }] }, { concept: "Now" });
  mine.powers.push({ key: "oracle", picks: ["glimpse"], under: { glimpse: "reason" }, number: 7 });
  const { own, knows, ...old } = structuredClone(mine);
  const back = R.normal(R.keepPowers(mine, { ...old, concept: "Later", powers: old.powers.filter((p) => p.key === "oracle") }));
  same([back.concept, back.powers.map((p) => p.key).sort(), back.own.blade.techs[0].t], ["Later", ["blade", "oracle"], "Low Door"], "what they changed and what it couldn't see");
}

// Every power's got ten on its menu and an unlock at each of 1, 3, 5, 7 and 9.
for (const p of R.POWERS) same([p.menu.filter((m) => !m.gone).length, p.unlocks.map((u) => u.at), p.menu.length - new Set(p.menu.map((m) => m.key)).size, p.menu.filter((m) => !R.SKILLS[m.skill]).length], [10, [1, 3, 5, 7, 9], 0, 0], p.name);
// And no em dashes, semicolons or exclamation marks in the words people read.
for (const f of ["content/learn.md", "src/sheet/powers.js", "src/sheet/tips.js", "src/sheet/words.js", "src/sheet/plugs.js", "src/sheet/weapons.js", "src/sheet/gear.js", "src/sheet/pics.js", "src/sheet/panels.js", "src/sheet/own.js", "src/sheet/tracks.js", "src/sheet/blows.js", ...R.POWERS.filter((p) => p.trial).map((p) => `src/sheet/powers/${p.key}.js`)]) {
  const t = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  same(/—/.test(t), false, `${f} has an em dash`);
}
console.log(`check-rules: ${n} checks passed`);
