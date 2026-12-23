// Moving every shape of saved character onto the new sheet, checked against
// what its old sheet said (tests/fixtures/old-characters.json, made with the
// old rules' own code on 24 Dec 2026). node tests/check-move.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../src/sheet/move.js";
import * as R from "../src/sheet/rules.js";

const F = JSON.parse(readFileSync(new URL("./fixtures/old-characters.json", import.meta.url), "utf8"));
let n = 0;
const ok = (v, say) => { assert.ok(v, say); n += 1; };
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };
const flat = (t) => String(t ?? "").replace(/\s+/g, " ").trim().toLowerCase();

for (const { ch, expect: e } of F.characters) {
  const before = JSON.stringify(ch);
  const z = M.moved(ch);
  same(JSON.stringify(ch), before, `${ch.id}: the character it came from isn't touched`);
  same(M.moved(JSON.parse(before)), z, `${ch.id}: the same every time`);
  same(R.normal(JSON.parse(JSON.stringify(z))), z, `${ch.id}: saved and read back, it's the same`);
  same([z.power, z.play.aura], [1, 1], `${ch.id}: Power 1 with an Aura`);
  for (const k of R.POOL_KEYS) same(z.play.pools[k], R.poolMax(z, k), `${ch.id}: ${k} full`);
  const all = flat(JSON.stringify(z).replace(/\\n/g, " ").replace(/\\"/g, '"'));
  const has = (t, what) => ok(!flat(t) || all.includes(flat(t)), `${ch.id}: lost its ${what}: ${t}`);
  if (typeof ch.state?.notes === "string") same(z.notes, ch.state.notes, `${ch.id}: notes, word for word`);
  if (!e) continue;
  same(z.concept, e.titles[0] ?? "", `${ch.id}: the first Title's the concept`);
  e.titles.forEach((t) => has(t, "Title"));
  const mine = R.SKILL_KEYS.flatMap((s) => z.perms[s].map((t) => [flat(t), R.groupOf(s).name]));
  const want = [...new Map(e.perms.map((p) => [flat(p.text), p.root])).entries()];
  same(mine.map((x) => x[0]).sort(), want.map((x) => x[0]).sort(), `${ch.id}: every permission, once`);
  for (const [t, root] of want) if (root) same(mine.find((x) => x[0] === t)[1], root, `${ch.id}: “${t}” stays under ${root}`);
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
