// Puts the Abnu canon (notes/abnu/) into Mo's LegendKeeper project, one page
// to an entry, filed by kind, tagged, and with every [[link]] a real link.
// The repo is the master copy: this only ever writes repo -> LegendKeeper.
//
//   node legendkeeper-abnu.mjs            sync (needs LEGENDKEEPER_API_KEY)
//   node legendkeeper-abnu.mjs --dry      no network: print the tree it would make
//
// Safe to run again. Every resource has an id made from its file's path, so a
// second run finds the same pages. A page is rewritten only when its entry in
// the repo changed, and never when someone has edited it in LegendKeeper since
// the last sync: that page is left alone and named in the report.
// It never deletes anything in LegendKeeper.
//
// Writes notes/legendkeeper-sync.json (what it last wrote, so it can tell)
// and notes/legendkeeper-sync.md (what happened, for people).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = "notes/abnu";
const STATE = "notes/legendkeeper-sync.json";
const REPORT = "notes/legendkeeper-sync.md";
const DRY = process.argv.includes("--dry");
const LOOK = 3; // bump to rewrite every page after a change to how pages are laid out

// The sections of the project, in the order they sit in the tree.
const FOLDERS = [
  { dir: "cosmos", name: "Cosmos and magic", icon: "moon", says: "The world's shape: Abnu and the moons, the soul, magic, belief and the dead." },
  { dir: "history", name: "History", icon: "scroll", says: "Ages and events, in the order they happened." },
  { dir: "lands", name: "Lands", icon: "flag", says: "Countries, empires and regions, each with the people who live there." },
  { dir: "peoples", name: "Peoples", icon: "users", says: "The kinds of people and their cultures." },
  { dir: "factions", name: "Factions", icon: "shield", says: "Powers inside or across the lands." },
  { dir: "people", name: "People", icon: "user", says: "Named people." },
  { dir: "places", name: "Places", icon: "map", says: "Cities, sites and landmarks." },
  { dir: "", name: "Workshop", icon: "book", hidden: true, says: "Working notes: settled spellings, the open questions and the session log. Hidden from players." },
];
const LOOSE = { "names.md": "Names and spellings", "open.md": "Open questions", "log.md": "Session log" };
const FIRST = { "history/timeline.md": "The order of things" }; // sits first in its folder
const KIND_TAGS = { land: "Land", people: "People", person: "Person", faction: "Faction", place: "Place", event: "Event", cosmos: "Cosmos" };

const idOf = (key) => "r" + createHash("sha256").update("abnu-canon:" + key).digest("hex").slice(0, 23);
const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

// ---------- read the canon ----------

function readEntries() {
  const out = [];
  for (const f of FOLDERS) {
    if (!f.dir) continue;
    const dir = join(ROOT, f.dir);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) out.push(entryOf(`${f.dir}/${file}`, f));
  }
  const shop = FOLDERS.find((f) => !f.dir);
  for (const file of Object.keys(LOOSE)) if (existsSync(join(ROOT, file))) out.push(entryOf(file, shop));
  return out;
}

function entryOf(path, folder) {
  const src = readFileSync(join(ROOT, path), "utf8").replace(/\r/g, "");
  const lines = src.split("\n");
  const slug = path.split("/").pop().replace(/\.md$/, "");
  let name = slug;
  const meta = {};
  const body = [];
  for (const line of lines) {
    const t = line.match(/^# (.+)$/);
    if (t && name === slug && !body.length) { name = t[1].trim(); continue; }
    const m = line.match(/^\*\*(Kind|Status|Changed):\*\*\s*(.+)$/);
    if (m && !meta[m[1]]) { meta[m[1]] = m[2].trim(); continue; }
    body.push(line);
  }
  name = LOOSE[path] || FIRST[path] || name.replace(/^Abnu:\s*/, "");
  const tags = [];
  for (const k of (meta.Kind || "").toLowerCase().split(/\s+and\s+|\s*,\s*/)) if (KIND_TAGS[k]) tags.push(KIND_TAGS[k]);
  const st = (meta.Status || "").toLowerCase();
  if (st.startsWith("reference only")) tags.push("Reference only");
  else if (st.startsWith("canon")) tags.push("Canon");
  if (st.includes("first telling")) tags.push("First telling");
  if (st.includes("stub")) tags.push("Stub");
  if (st.includes("in progress") || st.includes("first lines")) tags.push("In progress");
  if (st.includes("working label")) tags.push("Working label");
  if (!folder.dir) tags.push("Workshop");
  if (FIRST[path]) tags.push("Timeline");
  // the file's own name finds it in search too ("the serpent" for Ushumgal, the serpent)
  const plain = slug.replace(/-/g, " ");
  const aliases = plain.toLowerCase() === name.toLowerCase() ? [] : [plain];
  return { key: path, slug, id: idOf(path), parent: idOf("folder:" + folder.name), folder, name, meta, body, tags, aliases, src };
}

// ---------- markdown -> blocks ----------

let B; // the SDK's block builders, loaded in main()
let bySlug = new Map();

// Inline: [[slug]] and [[slug|words]] become links to that page, **bold**, *italic*, `code`.
function runs(text) {
  const out = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|`([^`]+)`/g;
  let at = 0, m;
  const push = (x) => { if (Array.isArray(x)) out.push(...x); else if (x !== "") out.push(x); };
  while ((m = re.exec(text))) {
    push(text.slice(at, m.index));
    if (m[1]) {
      const to = bySlug.get(m[1].trim());
      if (to) push(B.mention({ resourceId: to.id, ...(m[2] ? { text: m[2].trim() } : {}) }));
      else push(m[2] || m[1]);
    } else if (m[3]) push(B.bold(...runs(m[3])));
    else if (m[4]) push(B.italic(...runs(m[4])));
    else push(B.mono(m[5]));
    at = m.index + m[0].length;
  }
  push(text.slice(at));
  return out.length ? out : [text];
}

// A plain "(Canon)" at the end of a fact is the default, so it comes off. Anything
// more telling, like "(Canon, 2 Dec)" or "(Proposed)", stays, in italics.
const fact = (text) => {
  const t = text.replace(/\s*\(Canon\)\s*$/, "");
  const m = t.match(/^(.*\S)\s+(\((?:Canon|Proposed|Parked|Open|Retired)[^()]*\))$/);
  return m ? [...runs(m[1]), " ", B.italic(m[2])] : runs(t);
};

function listOf(items, ordered) {
  const make = (it) => (it.kids.length ? B.li(fact(it.text), listOf(it.kids, false)) : fact(it.text));
  const made = items.map(make);
  return ordered ? B.ol(made) : B.ul(made[0], ...made.slice(1));
}

// Lines -> blocks, with the list nesting kept.
function blocksOf(lines) {
  const out = [];
  let i = 0;
  const isItem = (l) => /^(\s*)(-|\d+\.)\s+/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{2,4})\s+(.+)$/);
    if (h) { out.push(B.h(h[1].length, ...runs(h[2].trim()))); i++; continue; }
    if (/^```/.test(line)) {
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push(B.code(code.join("\n")));
      continue;
    }
    if (/^>\s?/.test(line)) {
      const q = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) q.push(lines[i].replace(/^>\s?/, ""));
      out.push(B.quote(B.p(...runs(q.join(" ")))));
      continue;
    }
    if (isItem(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const top = [];
      const stack = [];
      for (; i < lines.length && (isItem(lines[i]) || (/^\s+\S/.test(lines[i]) && stack.length)); i++) {
        const m = lines[i].match(/^(\s*)(?:-|\d+\.)\s+(.*)$/);
        if (!m) { stack[stack.length - 1].it.text += " " + lines[i].trim(); continue; }
        const it = { text: m[2], kids: [] };
        while (stack.length && stack[stack.length - 1].ind >= m[1].length) stack.pop();
        (stack.length ? stack[stack.length - 1].it.kids : top).push(it);
        stack.push({ ind: m[1].length, it });
      }
      out.push(listOf(top, ordered));
      continue;
    }
    const para = [];
    for (; i < lines.length && lines[i].trim() && !/^#{2,4}\s/.test(lines[i]) && !isItem(lines[i]) && !/^```|^>/.test(lines[i]); i++) para.push(lines[i].trim());
    out.push(B.p(...fact(para.join(" "))));
  }
  return out;
}

// What isn't settled is set apart in a box of its own, so canon reads clean.
const BOXES = {
  open: ["info", "Open questions", "Still to answer."],
  proposed: ["warning", "Proposed", "Not canon yet. Waiting on Mo's call."],
  parked: ["warning", "Parked", "Not canon. Set aside to come back to."],
  "to check with mo": ["warning", "To check with Mo", "Not settled."],
  retired: ["note", "Retired", "Was canon and has been replaced."],
};

function pageOf(e) {
  const blocks = [];
  if (e.meta.Kind || e.meta.Status || e.meta.Changed) {
    const rows = [];
    if (e.meta.Kind) rows.push(["Kind", e.meta.Kind[0].toUpperCase() + e.meta.Kind.slice(1)]);
    if (e.meta.Status) rows.push(["Status", e.meta.Status.split(/[.]\s/)[0].replace(/\.$/, "").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, s, w) => w || bySlug.get(s)?.name || s)]);
    if (e.meta.Changed) rows.push(["Last changed", e.meta.Changed]);
    rows.push(["Filed under", e.folder.name]);
    blocks.push(B.infobox([B.property(B.keyValue(rows), { title: "Canon", isTitleHidden: true })], { layout: "wrapRight", width: 35 }));
    if (e.meta.Status && /[.]\s/.test(e.meta.Status)) blocks.push(B.callout("note", [B.p(B.bold("Status: "), ...runs(e.meta.Status))]));
  }
  // split the body at its ## headings
  const parts = [{ head: null, lines: [] }];
  for (const line of e.body) {
    const m = line.match(/^##\s+(.+)$/);
    if (m) parts.push({ head: m[1].trim(), lines: [] });
    else parts[parts.length - 1].lines.push(line);
  }
  for (const part of parts) {
    const inner = blocksOf(part.lines);
    const box = part.head && BOXES[part.head.toLowerCase()];
    if (!part.head) blocks.push(...inner);
    else if (box) {
      blocks.push(B.h(2, box[1]));
      blocks.push(B.callout(box[0], [B.p(B.italic(box[2])), ...inner.map(flat)]));
    } else {
      blocks.push(B.h(2, ...runs(part.head)));
      blocks.push(...inner);
    }
  }
  return blocks;
}
// A box holds paragraphs and lists. A heading inside one becomes a bold line.
const flat = (b) => (b.kind === "heading" ? B.p(B.bold(...b.content)) : b);

function folderPage(f, kids, also) {
  const blocks = [B.p(f.says)];
  if (kids.length) blocks.push(B.collection({ items: kids.map((k) => k.id), isTitleHidden: true }));
  else blocks.push(B.p(B.italic("Nothing filed here yet.")));
  if (also.length) {
    blocks.push(B.h(2, "Told with their land"));
    blocks.push(B.p("These peoples are written up on their land's page, since so far each land has one people."));
    blocks.push(B.collection({ items: also.map((k) => k.id), isTitleHidden: true }));
  }
  return blocks;
}

function homePage(folders, entries) {
  const n = entries.filter((e) => e.folder.dir).length;
  return [
    B.p("Abnu is Mo's world and the flagship setting of Zi'Dara. This is its canon: only what Mo has said or approved."),
    B.callout("info", [
      B.p("These pages are copied from the canon store in the Zi repo (", B.mono("notes/abnu"), " on the branch ", B.mono("abnu-canon"), "), which is the master copy. ", `${n} entries so far.`),
      B.p("A page changed here is left alone by the next copy and flagged, so nothing typed here is lost, but it won't reach the repo on its own. Tell Claude and it goes into canon."),
    ]),
    B.h(2, "What's here"),
    B.collection({ items: folders.map((f) => f.id), isTitleHidden: true }),
    B.h(2, "How to read a page"),
    B.ul(
      [B.bold("Canon"), " is what Mo said or approved. It's the plain text of a page."],
      [B.bold("Proposed"), " and ", B.bold("Parked"), " sit in their own boxes. They aren't canon."],
      [B.bold("Open questions"), " are known gaps, in a box at the foot of each page and gathered in the Workshop."],
      "Tags say what kind of thing a page is (Land, People, Person, Faction, Event, Cosmos) and how far along it is (First telling, Stub, In progress, Reference only).",
    ),
  ];
}

// ---------- the plan ----------

function plan() {
  const entries = readEntries();
  bySlug = new Map(entries.map((e) => [e.slug, e]));
  const home = { key: "home", id: idOf("home"), name: "Abnu", icon: "globe", tags: ["Abnu"], parent: null };
  const folders = FOLDERS.map((f) => ({ ...f, key: "folder:" + f.name, id: idOf("folder:" + f.name), parent: home.id, tags: ["Section"] }))
    .filter((f) => entries.some((e) => e.folder.name === f.name));
  const items = [{ ...home, blocks: () => homePage(folders, entries) }];
  for (const f of folders) {
    const kids = entries.filter((e) => e.folder.name === f.name)
      .sort((a, b) => (FIRST[b.key] ? 1 : 0) - (FIRST[a.key] ? 1 : 0) || a.name.localeCompare(b.name));
    const also = f.dir === "peoples" ? entries.filter((e) => e.folder.dir !== "peoples" && e.tags.includes("People")).sort((a, b) => a.name.localeCompare(b.name)) : [];
    items.push({ ...f, blocks: () => folderPage(f, kids, also) });
    for (const e of kids) items.push({ ...e, icon: f.icon, hidden: f.hidden, blocks: () => pageOf(e) });
  }
  return items;
}

// ---------- main ----------

async function main() {
  B = await import("@legendkeeper/sdk/blocks");
  const items = plan();
  for (const it of items) {
    it.made = it.blocks();
    it.hash = sha(JSON.stringify([LOOK, it.name, it.tags, it.aliases || [], it.icon, !!it.hidden, it.made]));
  }

  if (DRY) {
    const depth = (it) => (it.parent ? 1 + depth(items.find((x) => x.id === it.parent)) : 0);
    for (const it of items) console.log(`${"  ".repeat(depth(it))}${it.name}  [${it.tags.join(", ")}]${it.hidden ? " (hidden)" : ""}  ${it.made.length} blocks`);
    const dangling = new Set();
    for (const e of readEntries()) for (const m of e.src.matchAll(/\[\[([^\]|]+)/g)) if (!bySlug.has(m[1].trim())) dangling.add(`${m[1]} (in ${e.key})`);
    console.log(`\n${items.length} resources. Links with no page yet: ${[...dangling].join(", ") || "none"}`);
    if (process.argv.includes("--json")) writeFileSync("/tmp/abnu-blocks.json", JSON.stringify(items.map((i) => ({ name: i.name, blocks: i.made })), null, 1));
    return;
  }

  const { LegendKeeper } = await import("@legendkeeper/sdk");
  const lk = new LegendKeeper({ apiKey: process.env.LEGENDKEEPER_API_KEY });
  const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { pages: {} };
  const log = { made: [], wrote: [], same: 0, theirs: [], failed: [], gone: [] };
  const pause = () => new Promise((r) => setTimeout(r, 650)); // stays under 120 writes a minute
  let project = {};
  let fatal = null;

  try {
    project = await lk.project();
    const have = new Map();
    for await (const r of await lk.resources.list({ limit: 100 })) have.set(r.id, r);

    // 1. make what's missing, parents first, in one call where it'll take it
    const missing = items.filter((it) => !have.has(it.id));
    const body = (it) => ({
      id: it.id, name: it.name, tags: it.tags, aliases: it.aliases || [], iconGlyph: it.icon,
      ...(it.parent ? { parentId: it.parent } : {}), ...(it.hidden ? { isHidden: true } : {}),
    });
    const fresh = new Set();
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      try {
        await lk.resources.createMany({ resources: chunk.map(body) });
        for (const it of chunk) { fresh.add(it.id); log.made.push(it.name); }
      } catch (err) {
        if (err?.status !== 409) throw err;
        // one of them was made before and deleted in LegendKeeper: go one at a time
        for (const it of chunk) {
          try { await lk.resources.create(body(it)); fresh.add(it.id); log.made.push(it.name); }
          catch (e) { if (e?.status === 409) log.gone.push(it.name); else log.failed.push(`${it.name}: ${said(e)}`); }
          await pause();
        }
      }
      await pause();
    }

    // 2. write each page that's new or changed, and never over someone's edit
    for (const it of items) {
      if (log.gone.includes(it.name)) continue;
      const was = state.pages[it.key];
      if (was && was.hash === it.hash && !fresh.has(it.id)) { log.same++; continue; }
      try {
        const res = await lk.resources.get({ resourceId: it.id });
        const doc = { resourceId: it.id, documentId: res.documents[0].id };
        const now = await lk.documents.getBlocks(doc);
        const edited = was ? was.version && was.version !== now.version : !fresh.has(it.id) && (now.text || "").trim() !== "";
        if (edited) { log.theirs.push(it.name); continue; }
        if (!fresh.has(it.id)) {
          await lk.resources.update({ resourceId: it.id }, { name: it.name, tags: it.tags, aliases: it.aliases || [], iconGlyph: it.icon, isHidden: !!it.hidden });
          await pause();
        }
        const done = await lk.documents.replaceBlocks(doc, { blocks: it.made, ifMatch: now.version });
        state.pages[it.key] = { id: it.id, hash: it.hash, version: done.version };
        log.wrote.push(it.name);
      } catch (e) {
        log.failed.push(`${it.name}: ${said(e)}`);
      }
      await pause();
    }
  } catch (e) {
    fatal = said(e);
  }

  const known = new Set(items.map((i) => i.key));
  const orphans = Object.keys(state.pages).filter((k) => !known.has(k));
  writeFileSync(STATE, JSON.stringify(state, null, 1) + "\n");
  const when = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const list = (xs) => xs.map((x) => `- ${x}`).join("\n");
  writeFileSync(REPORT, [
    "# Abnu in LegendKeeper",
    "",
    fatal ? `Tried ${when} and it stopped: ${fatal}` : `Copied ${when} into **${project.name || "?"}**.`,
    "",
    `${items.length} pages in the canon. ${log.made.length} made, ${log.wrote.length} written, ${log.same} already up to date.`,
    ...(log.theirs.length ? ["", "## Edited in LegendKeeper, so left alone", "These pages were changed in LegendKeeper since the last copy. The repo's version wasn't written over them.", list(log.theirs)] : []),
    ...(log.gone.length ? ["", "## Deleted in LegendKeeper, so not remade", list(log.gone)] : []),
    ...(orphans.length ? ["", "## Gone from the repo, still in LegendKeeper", list(orphans)] : []),
    ...(log.failed.length ? ["", "## Didn't go", list(log.failed)] : []),
    ...(log.wrote.length ? ["", "## Written this time", list(log.wrote)] : []),
    "",
  ].join("\n"));
  console.log(readFileSync(REPORT, "utf8"));
  if (fatal || log.failed.length) process.exit(1);
}

function said(e) {
  const where = (e?.errors || []).slice(0, 3).map((x) => `${x.path || ""} ${x.message || ""}`.trim()).join("; ");
  return [e?.status, e?.code, e?.message, where].filter(Boolean).join(" ").slice(0, 400);
}

main().catch((e) => { console.error(e); process.exit(1); });
