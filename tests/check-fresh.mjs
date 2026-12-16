// The fresh direction's rules (src/fresh/rules.js), with no browser:
// node tests/check-fresh.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../src/fresh/rules.js";
import * as B from "../src/fresh/bring.js";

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

ok("the fifteen archetypes, and one that isn't comes off", () => {
  assert.deepEqual(R.ARCHETYPES.map((a) => a.key), ["summoner", "blade", "seer", "gambler", "warden", "shade", "shifter", "broker", "mender", "tinker", "marshal", "whisper", "hunter", "bard", "scholar"]);
  for (const a of R.ARCHETYPES) assert.ok(a.line && a.how.length >= 2, a.key);
  assert.equal(R.normal({ id: "a", arch: "warrior" }).arch, "");
  assert.deepEqual(R.MOMENTUM_SPENDS.map((s) => s.cost), [1, 2, 3]);
});

ok("a Gambler's hands, low and high, up to five 6s", () => {
  const h = (d) => R.handOf(d);
  assert.equal(h([1, 2, 3, 4, 6]).key, "none");
  assert.deepEqual([h([6, 6, 1, 2, 3]).key, h([6, 6, 1, 2, 3]).high], ["pair", true]);
  assert.deepEqual([h([2, 2, 1, 5, 6]).key, h([2, 2, 1, 5, 6]).high], ["pair", false]);
  assert.deepEqual([h([5, 5, 2, 2, 1]).key, h([5, 5, 2, 2, 1]).high], ["two", true]);
  assert.equal(h([3, 3, 3, 1, 6]).gives, "A shift of 2.");
  assert.equal(h([4, 4, 4, 1, 6]).gives, "A shift of 3.");
  assert.deepEqual([h([1, 2, 3, 4, 5]).key, h([1, 2, 3, 4, 5]).high, h([6, 5, 4, 3, 2]).high], ["straight", false, true]);
  assert.deepEqual([h([4, 4, 4, 2, 2]).key, h([4, 4, 4, 2, 2]).high, h([2, 2, 2, 6, 6]).high], ["full", true, false]);
  assert.equal(h([2, 2, 2, 2, 5]).key, "four");
  assert.deepEqual([h([3, 3, 3, 3, 3]).key, h([3, 3, 3, 3, 3]).sixes, h([6, 6, 6, 6, 6]).sixes], ["five", false, true]);
  assert.match(h([6, 6, 6, 6, 6]).gives, /nobody can answer/);
});

ok("a Warden's Wall is the three Body skills added up, and a new scene fills it", () => {
  const c = R.normal({ id: "a", arch: "warden", perms: { Fight: ["Soldier"], Move: ["Rider"], Endure: ["Labourer", "Mountaineer"] }, play: { wall: 2 } });
  assert.equal(R.wallMax(c), 7);
  assert.equal(c.play.wall, 2);
  assert.equal(R.newScene(c).play.wall, 7);
  assert.equal(R.normal({ ...c, play: { wall: 40 } }).play.wall, 7);
});

ok("a Shifter's form adds its permissions to a skill, never to a pool, and only while it's on", () => {
  const forms = [{ name: "Wolf", perms: [{ t: "Tracker", s: "Notice" }, { t: "Pack hunter", s: "Fight" }, { t: "No skill", s: "Magic" }, { t: "a", s: "Move" }, { t: "b", s: "Move" }, { t: "c", s: "Move" }] }];
  const c = R.normal({ id: "a", arch: "shifter", forms, play: { form: 0, formN: 2 } });
  assert.equal(c.forms[0].perms.length, R.FORM_PERMS);
  assert.deepEqual([R.levelOf(c, "Notice"), R.levelOf(c, "Fight"), R.levelOf(c, "Move")], [2, 2, 1]);
  assert.equal(R.poolMax(c, "body"), 3);
  const one = R.normal({ ...c, play: { ...c.play, formN: 1 } });
  assert.deepEqual([R.levelOf(one, "Notice"), R.levelOf(one, "Fight")], [2, 1]);
  assert.equal(R.normal({ ...c, play: { ...c.play, formN: 0 } }).play.form, -1);
  assert.equal(R.levelOf(R.normal({ ...c, arch: "blade" }), "Notice"), 1);
  assert.equal(R.newScene(c).play.form, -1);
  assert.ok(R.checks(R.normal({ id: "a", arch: "shifter" })).some((t) => t.includes("form")));
});

ok("a Broker holds five secrets, and a Shade's hiding ends with the scene", () => {
  const c = R.normal({ id: "a", arch: "broker", play: { secrets: Array.from({ length: 8 }, (_, i) => ({ who: `N${i}`, what: "x" })), debts: ["Orla", "orla", "Dace"], hidden: true } });
  assert.equal(c.play.secrets.length, R.MAX_SECRETS);
  assert.deepEqual(c.play.debts, ["Orla", "Dace"]);
  const next = R.newScene(c);
  assert.equal(next.play.hidden, false);
  assert.equal(next.play.secrets.length, 5);
});

ok("Mo's 8 Dec sheet: a player, secrets and hidden wants, and actions a round", () => {
  const c = R.normal({ id: "a", player: "  Ana ", wants: ["The captain owes money", "the captain owes money", ""], play: { acts: 9, extra: 1 } });
  assert.equal(c.player, "Ana");
  assert.deepEqual(c.wants, ["The captain owes money"]);
  assert.equal(c.play.extra, 1);
  assert.equal(c.play.acts, R.ACTIONS + 1);
  const r = R.newRound(R.normal({ ...c, arch: "warden", play: { ...c.play, wall: 0 } }));
  assert.equal(r.play.acts, 0);
  assert.equal(r.play.extra, 0);
  assert.equal(r.play.wall, R.wallMax(r));
  assert.equal(R.newScene(c).play.acts, 0);
});

ok("a saved sheet comes back, this page's own or one off the claude.ai sheet", () => {
  const c = R.normal({ id: "a", name: "Wren", arch: "blade", perms: { Fight: ["Duellist"] }, items: ["Sword"], wants: ["Hates the Steward"], play: { momentum: 2, conds: ["afraid"] } });
  const back = R.unpack(R.packed(c), "b");
  assert.equal(back.id, "b");
  assert.equal(back.name, "Wren");
  assert.equal(back.play.momentum, 2);
  assert.deepEqual(back.play.conds, ["afraid"]);
  assert.deepEqual(back.wants, ["Hates the Steward"]);
  const old = { game: "ZiDara", kind: "character", version: 1, character: { id: "x", name: "Allarina", player: "Mo", arch: "Seer", perms: { Know: ["Historian", "Lawyer"], Sway: ["Priest"] }, spent: { Stamina: 1, Focus: 2, Confidence: 0 }, cond: { Injured: true, Exposed: false }, acts: 2, extra: 0, mom: 0, seer: 1, items: ["Prayer beads"], secrets: ["The abbot lies"], notes: "Hi" } };
  const a = R.unpack(JSON.stringify(old), "c");
  assert.equal(a.arch, "seer");
  assert.equal(a.player, "Mo");
  assert.equal(R.levelOf(a, "Know"), 3);
  assert.equal(a.play.pools.body, 2);
  assert.equal(a.play.pools.mind, R.poolMax(a, "mind") - 2);
  assert.deepEqual(a.play.conds, ["injured"]);
  assert.equal(a.play.tokens, 2);
  assert.equal(a.play.acts, 2);
  assert.deepEqual(a.wants, ["The abbot lies"]);
  assert.equal(a.play.notes, "Hi");
  assert.equal(R.unpack("not json", "d"), null);
  assert.equal(R.unpack('{"name":"no perms"}', "d"), null);
});

ok("a saved sheet that's odd or broken never throws", () => {
  for (const t of ['{"perms":{},"play":{"conds":{}}}', '{"perms":{},"play":{"conds":5}}', '{"perms":{},"play":{"form":"map"}}', '{"perms":{},"play":{"form":"__proto__"}}', '{"perms":{"Will":["Stubborn"]},"cond":5,"spent":"x"}', "[]", "null", "{"]) {
    const c = R.unpack(t, "x");
    if (c) assert.equal(c.id, "x");
  }
  assert.match(R.unpack('{"perms":{"Will":["Stubborn"]}}', "x").play.notes, /Will: Stubborn/);
});
ok("the Tinker's Rig: Heat climbs to 3, the shift is the Heat, and it blows on a d6 at or under it", () => {
  assert.deepEqual(R.rigUse(0, 5), { heat: 1, shift: 1, blew: false });
  assert.deepEqual(R.rigUse(1, 2), { heat: 2, shift: 3, blew: true });
  assert.deepEqual(R.rigUse(3, 6), { heat: 3, shift: 3, blew: false });
  assert.deepEqual(R.rigUse(2, null), { heat: 3, shift: 3, blew: false }); // paid Focus, no roll
  const t = R.normal({ id: "a", name: "Bram", arch: "tinker" });
  assert.ok(R.checks(t).includes("Name your Rig."));
  assert.ok(!R.checks(R.normal({ ...t, rig: { name: "Spring-gun", does: "Throws a hook" } })).includes("Name your Rig."));
});

ok("a new round grows rumours, readies traps and clears the call", () => {
  const c = R.normal({ id: "a", play: { call: "The gate guard", callN: 2, rumours: [{ who: "Steward", what: "owes money", size: 1 }, { who: "Captain", size: 3 }], traps: [{ t: "When the door opens", ready: false }] } });
  const r = R.newRound(c).play;
  assert.equal(r.call, "");
  assert.equal(r.callN, 0);
  assert.deepEqual(r.rumours.map((x) => x.size), [2, 3]);
  assert.equal(r.traps[0].ready, true);
});

ok("a new scene refills the Well to 1, cools the Rig, clears traps, and keeps verses and studies", () => {
  const c = R.normal({ id: "a", play: { well: 5, heat: 3, wrecked: true, traps: [{ t: "x", ready: true }], verses: 2, hero: "Dorrie", studies: [{ what: "The warden", pages: 2 }], rumours: [{ who: "Isolde", size: 2 }] } });
  const s = R.newScene(c).play;
  assert.equal(s.well, R.WELL_START);
  assert.equal(s.heat, 0);
  assert.equal(s.wrecked, false);
  assert.deepEqual(s.traps, []);
  assert.equal(s.verses, 2);
  assert.equal(s.hero, "Dorrie");
  assert.deepEqual(s.studies, [{ what: "The warden", pages: 2 }]);
  assert.equal(s.rumours[0].size, 3);
});

ok("the new tracks never go past what they hold", () => {
  const p = R.normal({ id: "a", play: { well: 40, heat: 9, verses: 9, rumours: Array.from({ length: 6 }, () => ({ who: "x", size: 9 })), traps: Array.from({ length: 5 }, () => ({ t: "x" })), studies: Array.from({ length: 5 }, () => ({ what: "x", pages: 9 })) } }).play;
  assert.equal(p.well, R.WELL_MAX);
  assert.equal(p.heat, R.HEAT_MAX);
  assert.equal(p.verses, R.VERSES);
  assert.equal(p.rumours.length, R.MAX_RUMOURS);
  assert.ok(p.rumours.every((x) => x.size === R.RUMOUR_MAX));
  assert.equal(p.traps.length, R.MAX_TRAPS);
  assert.equal(p.studies.length, R.MAX_STUDIES);
  assert.ok(p.studies.every((x) => x.pages === R.PAGES));
});

// Bringing a character over from the current rules (src/fresh/bring.js).
const OLD = {
  name: "Kaela", title: "a duellist with debts",
  titles: [
    { text: "Duellist of the Low Quarter", permissions: [{ text: "Never lose a duel to a noble", root: "Body" }, { text: "Climb any wall in the old city", root: "Body" }, { text: "Talk a guard round", root: "Soul" }, { text: "Read the room before a fight starts and know exactly who to hit first", root: "Mind" }] },
    { text: "Runaway heir", permissions: [{ text: "Command servants", root: "Soul" }, { text: "Lie to family", root: "Soul" }, { text: "Know the noble houses", root: "Mind" }, { text: "Shrug off a beating", root: "Body" }, { text: "Spot a forged seal", root: "Mind" }, { text: "talk a guard round", root: "Soul" }] },
  ],
  items: [{ name: "Rapier" }, { name: "Grappling hook" }], keepsake: "Mother's ring",
  threads: [{ person: "Oru", threads: [{ text: "Saved my life", kind: "bond" }, { text: "Took my ship", kind: "hostile" }] }],
  trouble: ["Owes the Ninefold"], aspiration: { text: "Win back the house" },
};
const OLD_CH = { id: "x1", name: "Kaela", state: { notes: "Hates boats.", scars: { Body: ["Burnt hand"], Mind: [], Soul: [] } } };
const ARCHS = [{ name: "Warrior", times: 1, abilities: [{ name: "Second Skin" }] }, { name: "Face", times: 1, abilities: [] }];
const brought = () => B.planOf(JSON.parse(JSON.stringify(B.bringOf(OLD_CH, OLD, ARCHS))));

ok("bringing over: every permission lands under a skill in its own Root, once", () => {
  const p = brought();
  assert.equal(p.perms.length, 9);
  for (const x of p.perms) assert.equal(R.groupOf(x.skill).name, x.root, x.text);
  const s = (t) => p.perms.find((x) => x.text.startsWith(t)).skill;
  assert.equal(s("Never lose a duel"), "Fight");
  assert.equal(s("Climb any wall"), "Move");
  assert.equal(s("Lie to family"), "Guile");
  assert.equal(s("Command servants"), "Command");
  assert.equal(s("Spot a forged seal"), "Notice");
});

ok("bringing over: nothing's above 3 while there's room, and a long permission's cut at a word", () => {
  const p = brought();
  for (const [k, v] of Object.entries(B.countsOf(p))) assert.ok(v <= 2, k);
  const long = p.perms.find((x) => x.full.startsWith("Read the room"));
  assert.ok(long.text.length <= R.MAX_TEXT && long.text.endsWith("…") && !/\s…$/.test(long.text));
  const many = B.planOf({ kind: "bring", perms: Array.from({ length: 14 }, (_, i) => ({ text: `Strong thing ${i}`, root: "Body" })) });
  assert.ok(many.perms.every((x) => x.skill));
  const k = B.countsOf(many);
  for (const s of ["Fight", "Move", "Endure"]) assert.equal(k[s], R.MAX_LEVEL - R.BASE);
  assert.ok(Object.values(k).every((v) => v <= R.MAX_LEVEL - R.BASE));
});

ok("bringing over: the archetype carries across, and what has no place goes in the notes", () => {
  const p = brought();
  assert.equal(p.arch, "blade");
  assert.deepEqual(p.archFrom, { old: "Warrior", how: "new" });
  assert.equal(B.planOf({ kind: "bring", arch: ["Teleporter"] }).arch, "");
  const c = B.madeOf(p, "f1");
  assert.equal(c.name, "Kaela");
  assert.equal(c.concept, "a duellist with debts");
  assert.equal(c.arch, "blade");
  assert.equal(R.permCount(c), 9);
  assert.deepEqual(c.items, ["Rapier", "Grappling hook", "Mother's ring"]);
  for (const t of ["Hates boats.", "Duellist of the Low Quarter", "Warrior: Second Skin", "Win back the house", "Oru: Took my ship (hostile)", "Owes the Ninefold", "Burnt hand", "know exactly who to hit first"]) assert.ok(c.play.notes.includes(t), t);
  assert.ok(c.play.notes.endsWith("Hates boats."));
});

ok("bringing over: nothing's lost quietly, even when it's long", () => {
  const a = "Walk into any noble house in the city and be taken for one of the family";
  const p = B.planOf({ kind: "bring", notes: "x".repeat(3000), items: ["A sword with a name far too long to fit on one line of the new sheet"], perms: [{ text: a + " A", root: "Soul" }, { text: a + " B", root: "Soul" }, ...Array.from({ length: 13 }, (_, i) => ({ text: `Strong thing ${i}`, root: "Body" }))] });
  assert.equal(p.perms.filter((x) => x.full.startsWith("Walk")).length, 2);
  const notes = B.notesOf(p);
  assert.ok(notes.length <= B.NOTES_MAX && B.notesLong(p));
  for (const t of [a + " A", a + " B", "far too long to fit"]) assert.ok(notes.includes(t), t);
  assert.ok(B.madeOf(p, "f3").items[0].length <= R.MAX_TEXT);
});

ok("bringing over: anything that isn't a brought character is turned away", () => {
  for (const x of [null, "", 3, {}, { kind: "character" }, []]) assert.equal(B.planOf(x), null);
  const c = B.madeOf(B.planOf({ kind: "bring", name: "<b>x</b>", perms: [{ text: "  ", root: "Body" }, { text: "Run", root: "Nope" }] }), "f2");
  assert.equal(R.permCount(c), 1);
  assert.equal(c.name, "<b>x</b>");
});
ok("the characters page's Bring to the new sheet button has a handler of its own", () => {
  // Two handlers under one name in ACT means the later one wins and the
  // button does nothing, which is how "bring" went quiet the first time.
  const src = readFileSync(new URL("../src/companion/app.js", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("const ACT = {"));
  const keys = [];
  for (const l of body.split("\n")) {
    const m = l.match(/^  (?:async )?([A-Za-z_$][\w$]*)(?:\(|: )/);
    if (m) keys.push(m[1]);
    if (/^};/.test(l)) break;
  }
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
  assert.ok(keys.includes("bringover") && src.includes('data-act="bringover"'));
});
console.log(`\n${n} checks passed.`);
