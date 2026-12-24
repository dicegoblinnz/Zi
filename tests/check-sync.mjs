// Two phones on one account, with the real store and sync and a pretend
// account behind them: whichever saves last wins, and a new sheet's never
// lost to a copy that hasn't got one. node tests/check-sync.mjs
import assert from "node:assert/strict";

let n = 0;
const same = (a, b, say) => { assert.deepEqual(a, b, say); n += 1; };

const account = new Map();
const reply = (status, body) => ({ ok: status < 400, status, json: async () => structuredClone(body) });
globalThis.fetch = async (path, { method = "GET", body } = {}) => {
  const id = path.split("/")[3];
  if (method === "GET") return reply(200, { me: { id: "u1", name: "Tam", role: "member" }, characters: [...account].map(([k, r]) => ({ id: k, v: r.v, data: r.data })) });
  const { v, data } = JSON.parse(body);
  const have = account.get(id) ?? { v: 0, data: null };
  if (v !== have.v) return reply(409, have);
  account.set(id, { v: have.v + 1, data });
  return reply(200, { v: have.v + 1 });
};
const quiet = { addEventListener() {} };
globalThis.addEventListener = () => {};
globalThis.document = { ...quiet, visibilityState: "visible" };
let on = null;
globalThis.localStorage = { getItem: (k) => on.get(k) ?? null, setItem: (k, v) => on.set(k, String(v)), removeItem: (k) => on.delete(k) };
const { openStore } = await import("../src/companion/store.js");
const { makeSync } = await import("../src/companion/sync.js");

// A phone's its own storage. Only one's in hand at a time.
function phone(characters) {
  const box = new Map([["zi-account", JSON.stringify({ id: "u1", name: "Tam", role: "member" })], ["zi-characters", JSON.stringify({ v: 1, characters })]]);
  on = box;
  const store = openStore();
  const swapped = [];
  const sync = makeSync(store, { onSwap: (id) => swapped.push(id) });
  return { store, sync, swapped, ch: () => store.data.characters[0], async pull() { on = box; await sync.pull(); }, save() { on = box; store.save(); } };
}
const old = { id: "own-a", crew: "own", name: "Tam", acct: "u1", build: { titles: [] }, state: { notes: "old" }, saved: "2026-12-24T01:00:00Z" };
const start = () => { account.clear(); account.set("own-a", { v: 1, data: { ...old, acct: undefined } }); };

// Phone A's on the new sheet. Phone B changed the old one with no signal, later.
{
  start();
  const a = phone([structuredClone(old)]);
  const b = phone([structuredClone(old)]);
  await a.pull();
  await b.pull();
  Object.assign(a.ch(), { z: { concept: "a whole session" }, saved: "2026-12-24T10:00:00Z" });
  await a.pull();
  same(account.get("own-a").data.z, { concept: "a whole session" }, "A's sheet is in the account");
  Object.assign(b.ch(), { state: { notes: "B, offline" }, saved: "2026-12-24T11:00:00Z" });
  await b.pull();
  same([account.get("own-a").data.z, account.get("own-a").data.state.notes], [{ concept: "a whole session" }, "B, offline"], "B saved last, and A's new sheet's still there");
  await a.pull();
  same([a.ch().z, a.ch().state.notes, a.swapped.length > 0], [{ concept: "a whole session" }, "B, offline", true], "and on A");
}
// The same meeting where the account's copy lost it already, from a phone
// still running the old page.
{
  start();
  const a = phone([structuredClone(old)]);
  await a.pull();
  Object.assign(a.ch(), { z: { concept: "mine" }, saved: "2026-12-24T10:00:00Z" });
  await a.pull();
  account.set("own-a", { v: 9, data: { ...old, acct: undefined, saved: "2026-12-24T12:00:00Z" } });
  await a.pull();
  same([a.ch().z, account.get("own-a").data.z], [{ concept: "mine" }, { concept: "mine" }], "A puts it back");
}
// One put back from the copy on purpose replaces the phone's, once.
{
  start();
  const a = phone([structuredClone(old)]);
  await a.pull();
  Object.assign(a.ch(), { z: { concept: "gone wrong" }, saved: "2026-12-24T10:00:00Z" });
  await a.pull();
  account.set("own-a", { v: 9, data: { ...old, acct: undefined, restored: 5 } });
  await a.pull();
  same([a.ch().z, account.get("own-a").data.z], [undefined, undefined], "the phone takes it");
  Object.assign(a.ch(), { z: { concept: "again" }, saved: "2026-12-24T13:00:00Z" });
  await a.pull();
  account.set("own-a", { v: 12, data: { ...old, acct: undefined, restored: 5 } });
  await a.pull();
  same(a.ch().z, { concept: "again" }, "and the sheet it makes after that's kept like any other");
}
// Even from a phone with a change of its own that hasn't gone up, or one that
// had the page open the whole time and changes something after.
for (const open of [false, true]) {
  start();
  const a = phone([structuredClone(old)]);
  await a.pull();
  Object.assign(a.ch(), { z: { concept: "gone wrong" }, saved: "2026-12-24T10:00:00Z" });
  await a.pull();
  account.set("own-a", { v: 9, data: { ...old, acct: undefined, restored: 5 } });
  Object.assign(a.ch(), { z: { concept: "gone wrong, one more tap" }, saved: "2026-12-24T14:00:00Z" });
  if (open) await a.sync.keepNow(a.ch());
  else await a.pull();
  same([a.ch().z, account.get("own-a").data.z, account.get("own-a").data.restored], [undefined, undefined, 5], open ? "with the page open" : "with a change waiting");
}
// One that got too big for the account stays on the phone, once.
{
  start();
  const a = phone([structuredClone({ ...old, acct: undefined })]);
  await a.pull();
  same(a.store.data.characters.length, 1, "it isn't there twice");
}
// When both have one, the last to save wins, as ever.
{
  start();
  const a = phone([structuredClone(old)]);
  const b = phone([structuredClone(old)]);
  await a.pull();
  await b.pull();
  Object.assign(a.ch(), { z: { concept: "first" }, saved: "2026-12-24T10:00:00Z" });
  await a.pull();
  Object.assign(b.ch(), { z: { concept: "second" }, saved: "2026-12-24T11:00:00Z" });
  await b.pull();
  await a.pull();
  same([account.get("own-a").data.z.concept, a.ch().z.concept], ["second", "second"], "last one wins");
  Object.assign(b.ch(), { z: { concept: "third" }, saved: "2026-12-24T12:00:00Z" });
  await b.pull();
  Object.assign(a.ch(), { z: { concept: "older" }, saved: "2026-12-24T11:30:00Z" });
  await a.pull();
  same([account.get("own-a").data.z.concept, a.ch().z.concept], ["third", "third"], "whichever phone it's on");
}
console.log(`check-sync: ${n} checks passed`);
process.exit(0);
