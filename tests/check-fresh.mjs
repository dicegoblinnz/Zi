// The fresh direction's rules (src/fresh/rules.js), with no browser:
// node tests/check-fresh.mjs
import assert from "node:assert/strict";
import * as R from "../src/fresh/rules.js";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("ok", name); };

ok("nine skills, three to a group, each group with its pool", () => {
  assert.equal(R.SKILLS.length, 9);
  assert.deepEqual(R.GROUPS.map((g) => g.pool), ["Stamina", "Focus", "Confidence"]);
  for (const s of R.SKILLS) assert.ok(R.IDEAS[s].length >= 3, s);
});

ok("a blank character: every skill 1, every pool 3 and full", () => {
  const c = R.fresh("a");
  for (const s of R.SKILLS) assert.equal(R.levelOf(c, s), 1);
  for (const g of R.GROUPS) { assert.equal(R.poolMax(c, g.key), 3); assert.equal(c.play.pools[g.key], 3); }
});

ok("a permission adds 1 to its skill and its pool, and nowhere else", () => {
  const c = R.normal({ id: "a", perms: { Guile: ["Thief", "Liar"], Fight: ["Duellist"] } });
  assert.equal(R.levelOf(c, "Guile"), 3);
  assert.equal(R.levelOf(c, "Sway"), 1);
  assert.equal(R.poolMax(c, "soul"), 5);
  assert.equal(R.poolMax(c, "body"), 4);
  assert.equal(R.poolMax(c, "mind"), 3);
  assert.equal(R.permCount(c), 3);
});

ok("the same permission twice counts once, and a skill stops at 5", () => {
  const c = R.normal({ id: "a", perms: { Know: ["Physician", " physician ", "A", "B", "C", "D"] } });
  assert.deepEqual(c.perms.Know, ["Physician", "A", "B", "C"]);
  assert.equal(R.levelOf(c, "Know"), R.MAX_LEVEL);
});

ok("the checks warn about what's missing and what's past a new character", () => {
  const blank = R.checks(R.fresh("a"));
  assert.ok(blank.some((t) => t.includes("name")) && blank.some((t) => t.includes("archetype")) && blank.some((t) => t.startsWith("8 more")));
  const whole = R.normal({ id: "a", name: "Vesk", arch: "blade", perms: { Fight: ["a", "b"], Move: ["a", "b"], Guile: ["a", "b"], Notice: ["a", "b"] } });
  assert.deepEqual(R.checks(whole), []);
  const over = R.normal({ ...whole, perms: { ...whole.perms, Fight: ["a", "b", "c"] } });
  assert.ok(R.checks(over).some((t) => t.startsWith("Fight is 4")));
});

ok("the tie die: a d4, up a size a fit, d20 at most", () => {
  assert.equal(R.tieDie(0), 4);
  assert.equal(R.tieDie(2), 8); // one permission and an item
  assert.equal(R.tieDie(4), 12); // a dagger and three permissions
  assert.equal(R.tieDie(8), 20);
  assert.equal(R.tieDie(30), 20);
});

ok("you pay the difference: a dragon's 10 on your 3 is 7, and on three together at 9 it's 1", () => {
  assert.equal(R.costOf(10, 3), 7);
  assert.equal(R.costOf(10, 9), 1);
  assert.equal(R.costOf(3, 3), 0);
  assert.equal(R.costOf(2, 5), 0);
});

ok("three conditions carried, the fourth takes you out", () => {
  const c = R.normal({ id: "a", play: { conds: ["injured", "afraid", "dazed"] } });
  assert.equal(R.isOut(c), false);
  assert.equal(R.isOut(R.normal({ ...c, play: { conds: ["injured", "afraid", "dazed", "exposed", "made-up"] } })), true);
});

ok("a pool never goes past what it holds, and a new scene fills it and keeps conditions", () => {
  const c = R.normal({ id: "a", perms: { Fight: ["Duellist"] }, play: { pools: { body: 99, mind: 1, soul: -4 }, conds: ["shaken"], momentum: 4, tokens: 1 } });
  assert.deepEqual(c.play.pools, { body: 4, mind: 1, soul: 0 });
  const next = R.newScene(c);
  assert.deepEqual(next.play.pools, { body: 4, mind: 3, soul: 3 });
  assert.deepEqual(next.play.conds, ["shaken"]);
  assert.equal(next.play.momentum, 0);
  assert.equal(next.play.tokens, R.SEER_TOKENS);
});

ok("a permission added or taken off moves its pool with it, and what's spent stays spent", () => {
  const blank = R.fresh("a");
  const more = R.withPerms(blank, { ...blank.perms, Fight: ["Duellist", "Soldier"] });
  assert.equal(more.play.pools.body, 5);
  const spent = R.normal({ ...more, play: { ...more.play, pools: { ...more.play.pools, body: 2 } } });
  assert.equal(R.withPerms(spent, { ...spent.perms, Move: ["Rider"] }).play.pools.body, 3);
  assert.equal(R.withPerms(spent, { ...spent.perms, Fight: [] }).play.pools.body, 0);
  assert.equal(R.withPerms(more, { ...more.perms, Fight: [] }).play.pools.body, 3);
});

ok("summoning: a d6 a point, added up", () => {
  const dice = [3, 6, 1];
  const got = R.summon(3, () => dice.shift());
  assert.deepEqual(got, { dice: [3, 6, 1], total: 10 });
  assert.equal(R.summon(0, () => 6).total, 0);
});

ok("the three archetypes, and one that isn't comes off", () => {
  assert.deepEqual(R.ARCHETYPES.map((a) => a.key), ["summoner", "blade", "seer"]);
  assert.equal(R.normal({ id: "a", arch: "warrior" }).arch, "");
  assert.deepEqual(R.MOMENTUM_SPENDS.map((s) => s.cost), [1, 2, 3]);
});

console.log(`\n${n} checks passed.`);
