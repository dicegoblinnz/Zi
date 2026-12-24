// Moving every shape of saved character onto the new sheet, checked against
// what its old sheet said (tests/fixtures/old-characters.json, made with the
// old rules' own code on 24 Dec 2026). node tests/check-move.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../src/sheet/move.js";
import { ROOT_SKILLS, firstPlace, place } from "../src/sheet/place.js";
import * as R from "../src/sheet/rules.js";

const F = JSON.parse(readFileSync(new URL("./fixtures/old-characters.json", import.meta.url), "utf8"));
let n = 0;
const ok = (v, say) => { assert.ok(v, say); n += 1; };
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };
const BY_SKILL = JSON.parse(readFileSync(new URL("../src/sheet/old-permissions.json", import.meta.url), "utf8"));
const flat = (t) => String(t ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const BOOK = new Map(Object.entries(BY_SKILL).flatMap(([s, ts]) => ts.map((t) => [flat(t).replace(/'/g, "’"), s])));
{
  same(Object.keys(BY_SKILL).sort(), [...R.SKILL_KEYS].sort(), "every skill's in the list");
  same(BOOK.size, Object.values(BY_SKILL).flat().length, "and nothing's in it twice");
  // It's what a permission says that places it, whichever Root it was on.
  const says = { Might: ["swing a hammer all day", "wrestle a bear", "smash through a door", "throw a man across a room"], Agility: ["pick any lock", "I can climb anything", "sneak past dogs", "pick a pocket", "swim in armour"], Endure: ["march for three days", "take a hit from a giant", "hold my breath for ten minutes", "drink anyone under the table and stay awake"],
    Reason: ["know every kind of poison", "repair a clock", "read ancient runes", "I can speak four languages", "speak elvish"], Perceive: ["spot a hidden blade", "hear a pin drop", "notice what's missing", "track a wolf", "find hidden doors"], Insight: ["tell when someone’s lying", "read people", "know what a merchant really wants"],
    Channel: ["throw lightning", "heal a wound", "lift a cart with my mind", "conjure a shield of ice", "cast a ward", "turn invisible"], Attune: ["sense magic", "talk to ghosts", "speak with animals", "feel a curse on a thing", "see the future"], Presence: ["persuade a guard", "get a room anywhere", "intimidate a crowd", "talk my way out of a fight", "haggle", "stand up to a king"] };
  for (const [s, ts] of Object.entries(says)) for (const t of ts) for (const root of ["Body", "Mind", "Soul", ""]) same([t, place(t, root)], [t, s.toLowerCase()], `“${t}” from ${root || "no Root"}`);
  for (const [root, open] of Object.entries(ROOT_SKILLS)) ok(open.includes(place("zzz", root)), "words that say nothing stay on their Root");
}

for (const { ch, expect: e } of F.characters) {
  const before = JSON.stringify(ch);
  const z = M.moved(ch);
  same(JSON.stringify(ch), before, `${ch.id}: the character it came from isn't touched`);
  same(M.moved(JSON.parse(before)), z, `${ch.id}: the same every time`);
  same(R.normal(JSON.parse(JSON.stringify(z))), z, `${ch.id}: saved and read back, it's the same`);
  same([z.core, z.growth, z.play.aura], [2, 0, 1], `${ch.id}: on the new core with an Aura`);
  for (const k of R.POOL_KEYS) same(z.play.pools[k], R.poolMax(z, k), `${ch.id}: ${k} full`);
  const all = flat(JSON.stringify(z).replace(/\\n/g, " ").replace(/\\"/g, '"'));
  const has = (t, what) => ok(!flat(t) || all.includes(flat(t)), `${ch.id}: lost its ${what}: ${t}`);
  if (typeof ch.state?.notes === "string") same(z.notes, ch.state.notes, `${ch.id}: notes, word for word`);
  if (!e) continue;
  same(z.concept, e.titles[0] ?? "", `${ch.id}: the first Title's the concept`);
  e.titles.forEach((t) => has(t, "Title"));
  const mine = R.SKILL_KEYS.flatMap((s) => z.perms[s].map((t) => [flat(t), s]));
  const want = [...new Map(e.perms.map((p) => [flat(p.text), p.root])).entries()];
  same(mine.map((x) => x[0]).sort(), want.map((x) => x[0]).sort(), `${ch.id}: every permission, once`);
  for (const [t] of want) if (BOOK.has(t)) same(mine.find((x) => x[0] === t)[1], BOOK.get(t), `${ch.id}: “${t}” is under ${BOOK.get(t)}`);
  e.archs.forEach((t) => has(t, "archetype"));
  e.items.forEach((t) => has(t, "item"));
  e.attuned.forEach((t) => has(t, "attuned thing"));
  e.awk.forEach((t) => has(t, "awakening"));
  has(e.keepsake, "keepsake");
  has(e.aspiration, "aspiration");
  same(z.aspiration, R.text(e.aspiration, 300), `${ch.id}: its aspiration`);
  e.trouble.forEach((t) => has(t, "trouble"));
  for (const t of e.threads) {
    const b = z.bonds.find((x) => flat(x.who) === flat(t.person));
    ok(b?.[t.kind === "hostile" ? "theirs" : "yours"].some((x) => flat(x) === flat(t.text)), `${ch.id}: the thread with ${t.person}, on the right side`);
  }
  for (const a of e.archs) if (M.SAME_POWER[a]) ok(z.powers.some((p) => p.key === M.SAME_POWER[a]), `${ch.id}: ${a} is the ${M.SAME_POWER[a]}`);
  for (const v of [ch.state?.scars, ch.state?.picked, ch.state?.res].flatMap((x) => (Array.isArray(x) ? x : Object.values(x ?? {}).flat()))) has(v?.name ?? v, "scar or thing");
}
const by = (id) => F.characters.find((x) => x.ch.id === id).ch;
{
  const t = M.moved(by("own-old"));
  same([t.concept, t.perms.might, t.powers.map((p) => p.key), t.notes], ["The best blade on the docks", ["fight with a sword"], ["oracle"], "Tam’s notes"], "Tamsin, from before Roots");
  const all = JSON.stringify(t);
  for (const w of ["a sword", "a fishing net", "a dry biscuit", "her brother’s knot", "The gull whistle", "call a gull from anywhere", "a split lip", "Tough like old rope", "Warrior"]) ok(all.includes(w), `Tamsin keeps ${w}`);
  const odd = M.moved(by("own-odd"));
  same([odd.concept, odd.old], ["7", [{ head: "Other Titles", lines: ["Only words"] }]], "a broken save still reads");
  same(M.moved(by("gone-crew")).notes, "still here", "one of a crew that's gone keeps their notes");
  for (const bad of [null, {}, { state: 3 }, { build: [], crew: 4 }, { crew: "constructor" }, { crew: "__proto__" }]) M.moved(bad ?? {});
}
// A sheet saved in the first few hours, when permissions were placed by a
// plainer guess: better places if nobody's touched them, and nothing if they have.
{
  let better = 0;
  for (const { ch } of F.characters.filter((x) => x.ch.build || x.ch.state)) {
    const want = M.moved(ch);
    const first = M.moved(ch, firstPlace);
    delete first.moved.placed;
    first.notes = "Something they wrote since";
    const saved = (z) => ({ ...ch, z: JSON.parse(JSON.stringify(z)) });
    const got = M.sheetFor(saved(first));
    if (!first.moved.todo.some((x) => x.k === "skills")) continue;
    same([got.perms, got.notes, got.play.pools], [want.perms, "Something they wrote since", want.play.pools], `${ch.id}: placed better, and full pools stay full`);
    if (JSON.stringify(first.perms) !== JSON.stringify(want.perms)) better += 1;
    same(M.sheetFor(saved(got)), got, `${ch.id}: and only once`);
    const from = R.SKILL_KEYS.find((s) => first.perms[s].length);
    const to = R.SKILL_KEYS.find((s) => s !== from);
    const mine = JSON.parse(JSON.stringify(first));
    mine.perms[to].push(mine.perms[from].pop());
    same(M.sheetFor(saved(mine)).perms, R.normal(mine).perms, `${ch.id}: one the player moved stays put`);
    const added = JSON.parse(JSON.stringify(first));
    added.perms[from].push("Something new");
    same(M.sheetFor(saved(added)).perms, added.perms, `${ch.id}: so does one they've added to`);
    const checked = JSON.parse(JSON.stringify(first));
    checked.moved.todo = checked.moved.todo.filter((x) => x.k !== "skills");
    same(M.sheetFor(saved(checked)).perms, checked.perms, `${ch.id}: and one they've ticked off as checked`);
    // Sorted back to how the first go had it, by hand, after the change.
    const back = { ...got, perms: first.perms };
    same(M.sheetFor(saved(back)).perms, first.perms, `${ch.id}: and it never happens twice`);
  }
  ok(better > 5, "and it makes a difference");
}
// What only some old saves have: things the old builder set aside, what was
// waiting to be put back after the Roots change, snapped threads and broken
// things. All of it comes across, and the last two don't count any more.
{
  const ch = { id: "own-x", crew: "own", name: "Odd", build: { titles: [{ text: "A diver", perms: [{ text: "swim any river", root: "Body" }] }], items: ["a harpoon", "a lamp"], carried: { utility: ["a brass key"], bag: ["three candles"] }, clothes: "a good coat",
    threads: [{ person: "Mara", text: "She taught me to dive", kind: "bond" }, { person: "Jory", text: "He left me down there", kind: "bond" }] },
  state: { threads: { "Jory|He left me down there": "snapped" }, crossed: { "item|a lamp": true }, catches: ["Hunted"], before: [{ n: 1, k: "perm", t: 0, text: "heal a wound" }, { n: 2, k: "title", text: "Keeper of the well", perm: "speak with ghosts" }, { n: 3, k: "trait", name: "Stubborn" }, { n: 4, k: "att", text: "It hums near water" }, { n: 5, k: "swap", t: 0, j: 0, text: "pick any lock" }] } };
  const z = M.moved(ch);
  const all = JSON.stringify(z);
  for (const w of ["a harpoon", "a lamp", "a brass key", "three candles", "a good coat", "He left me down there", "Hunted", "Keeper of the well", "Stubborn", "It hums near water"]) ok(all.includes(w), `kept: ${w}`);
  same([z.perms.channel, z.perms.attune, z.perms.agility], [["heal a wound"], ["speak with ghosts"], ["swim any river", "pick any lock"]], "what was waiting is on the sheet, and nothing's swapped out");
  same([z.bonds.map((b) => b.who), z.items.some((i) => i.t === "a lamp"), z.items.some((i) => i.t === "a brass key")], [["Mara"], false, true], "a snapped thread's not a bond and a broken lamp's not carried");
  // One already saved without them gets them once.
  const first = R.normal({ ...M.moved({ ...ch, build: { ...ch.build, carried: null, clothes: "" }, state: {} }), old: [] });
  delete first.moved.placed;
  const got = M.sheetFor({ ...ch, z: first });
  same(got.old.at(-1).head, "Also on the old sheet", "added to what's kept");
  for (const w of ["a brass key", "three candles", "a good coat", "heal a wound", "speak with ghosts", "Hunted", "Stubborn"]) ok(got.old.at(-1).lines.includes(w), `added: ${w}`);
  for (const w of ["a lamp", "He left me down there"]) ok(!got.old.at(-1).lines.some((l) => l.includes(w)), `it had this one, so it's not added again: ${w}`);
  same(M.sheetFor({ ...ch, z: got }), got, "once");
  // Two with the same name, and only one's broken.
  for (const k of ["item|a lamp", "item|a lamp|2"]) {
    const two = M.moved({ ...ch, build: { items: ["a lamp", "a rope", "a lamp"] }, state: { crossed: { [k]: true } } });
    same(two.items.map((i) => i.t).sort(), ["a lamp", "a rope"], `one lamp left: ${k}`);
  }
}
// It's worked out as it's read, so a phone still on the old page can go on
// changing it, and nothing's saved over it till the player changes something.
{
  const ch = structuredClone(by("own-r1"));
  const a = M.sheetFor(ch);
  a.play.pools.stamina = 0;
  same(M.sheetFor(ch).play.pools.stamina > 0, true, "a copy each time, so one screen's change isn't on the next");
  same("z" in ch, false, "and reading it saves nothing");
  ch.state.notes = "changed on the old page";
  same(M.sheetFor(ch).notes, "changed on the old page", "a change there comes across");
  ch.z = R.normal({ ...a, concept: "mine now" });
  same(M.sheetFor(ch).concept, "mine now", "till it's got a sheet of its own");
}
// December's sheets join the rest once each.
{
  const was = JSON.stringify(F.fresh);
  const got = M.takeFresh(F.fresh, new Set());
  same([got.length, got.map((x) => x.ch.name)], [2, ["Sable", "Odo"]], "both of them");
  const [s, o] = got.map((x) => x.ch.z);
  same([s.concept, s.powers.map((p) => p.key), s.perms.agility, s.perms.insight, s.notes], ["A smuggler who hears ghosts", ["summoner"], ["Sailor", "Rooftop runner"], ["Smuggler", "Liar"], "Met the drowned man."], "Sable");
  ok(JSON.stringify(s).includes("The harbourmaster is my father"), "her secret");
  for (const w of ["Clockwork arm: Lifts anything", "Bear: Huge claws", "Clockmaker", "Tinker"]) ok(JSON.stringify(o).includes(w), `Odo's ${w}`);
  same(M.takeFresh(F.fresh, new Set(got.map((x) => x.ch.id))).length, 0, "not twice");
  same(M.takeFresh(F.fresh, new Set(), ["f-1", "f-2"]).length, 0, "nor again once they've been deleted");
  same(JSON.stringify(F.fresh), was, "and their old list's left alone");
  same(M.takeFresh({ list: [{ id: "x" }, null, 3] }, new Set()).length, 0, "an empty one isn't brought");
}
console.log(`check-move: ${n} checks passed, over ${F.characters.length} saved characters and ${F.fresh.list.length} from December`);
