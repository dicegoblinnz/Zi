// The copies of every character and world from before each time the rules
// changed (migrations/0006 and 0007): made from the real migrations, checked
// against what was there, and put back with the SQL at the top of each file.
// node tests/check-backup.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { sheetFor } from "../src/sheet/move.js";
import { COPIES, missed } from "../scripts/check-backup.mjs";

let n = 0;
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };
const dir = new URL("../migrations/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const read = (f) => readFileSync(new URL(f, dir), "utf8");
for (const [number, day] of COPIES) {
const MISSED = missed([number, day]);
const last = files.find((f) => f.startsWith(number));
const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON; CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
for (const f of files.filter((x) => x < last)) db.exec(read(f));

// Rows with only what each table insists on, plus what's given.
const row = (table, have) => {
  const need = db.prepare(`PRAGMA table_info("${table}")`).all().filter((c) => c.notnull && c.dflt_value == null && !(c.name in have));
  const all = { ...Object.fromEntries(need.map((c) => [c.name, /int|date/i.test(c.type) ? 1 : `${table}-${c.name}-${JSON.stringify(have)}`])), ...have };
  db.prepare(`INSERT INTO "${table}" (${Object.keys(all).map((k) => `"${k}"`).join(", ")}) VALUES (${Object.keys(all).map(() => "?").join(", ")})`).run(...Object.values(all));
};
const { characters } = JSON.parse(readFileSync(new URL("./fixtures/old-characters.json", import.meta.url), "utf8"));
for (const id of ["tam", "ana"]) row("user", { id });
characters.forEach(({ ch }, i) => row("character", { userId: i % 2 ? "ana" : "tam", id: ch.id, data: JSON.stringify(ch), version: i + 1, updatedAt: 1000 + i }));
row("character", { userId: "tam", id: "deleted", data: null, version: 4, updatedAt: 1 });
row("campaign", { id: "c1", gmId: "tam" });
row("world", { campaignId: "c1", data: '{"places":["Harbour"]}', version: 3, updatedAt: 1 });

db.exec(read(last));
db.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(last);
const get = (sql, ...a) => db.prepare(sql).all(...a).map((r) => ({ ...r }));
same(get(`SELECT userId, id, data, version FROM character_before_${day} ORDER BY 1, 2`), get("SELECT userId, id, data, version FROM character WHERE data IS NOT NULL ORDER BY 1, 2"), "every character, word for word");
same(get(`SELECT data FROM world_before_${day}`), get("SELECT data FROM world"), "every world");
same(get(MISSED), [{ made: 1, characters: 0, broken: 0, worlds: 0 }], "the check the deploy runs says nothing's missing");

// The SQL to put one back, off the top of the migration.
const words = read(files.find((f) => read(f).includes(`FROM character_before_${day} b`))).split("\n").filter((l) => l.startsWith("--   ")).map((l) => l.slice(5)).join("\n");
const [one, world] = words.split(/\n(?=UPDATE)/);
const put = (sql, ...a) => { let i = 0; return db.prepare(sql.replace(/'<[^>]+>'/g, () => { i += 1; return "?"; })).run(...a.slice(0, i)).changes; };
const { ch } = characters[0];
const played = { ...ch, z: { ...sheetFor(ch), concept: "played since" } };
db.prepare("UPDATE character SET data = ?, version = 40 WHERE id = ?").run(JSON.stringify(played), ch.id);
db.exec(`UPDATE world SET data = '{}'`);
same(put(one, "tam", ch.id), 1, "one row changed");
const [back] = get("SELECT data, version FROM character WHERE id = ?", ch.id);
const { restored, ...was } = JSON.parse(back.data);
same([was, restored > 0, back.version], [ch, true, 41], "it's back as it was, as a newer version so phones pick it up");
same(sheetFor(JSON.parse(back.data)).concept, sheetFor(ch).concept, "and it opens on the new sheet");
row("character", { userId: "tam", id: "newer", data: "{}", version: 1, updatedAt: Date.now() * 2 });
same([put(one, "tam", "newer"), put(one, "ana", ch.id), get("SELECT data FROM character WHERE id = 'newer'")[0].data], [0, 0, "{}"], "one that was never copied isn't touched");
same([put(world, "c1"), get("SELECT data FROM world")[0].data], [1, '{"places":["Harbour"]}'], "and a world");
same(get(MISSED), [{ made: 1, characters: 0, broken: 0, worlds: 0 }], "a character made since isn't missing");
db.exec(`DELETE FROM character_before_${day} WHERE id = (SELECT id FROM character_before_${day} LIMIT 1)`);
same(get(MISSED)[0].characters, 1, "and it can tell when one is");
db.exec("DELETE FROM campaign");
db.exec("DELETE FROM \"user\" WHERE id = 'tam'");
same([get(`SELECT * FROM world_before_${day}`).length, get(`SELECT * FROM character_before_${day} WHERE userId = 'tam'`).length], [0, 0], "ending a campaign or an account takes its copies too");
}
console.log(`check-backup: ${n} checks passed`);
