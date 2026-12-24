// Turn the rules master (content/) into the data the website is built from.
//
// Every chapter's Markdown becomes HTML here, with the book's own rules:
//   ## Heading {#id}            a heading with a fixed id
//   :::example … :::            boxes (example, rule, note, trial, quote)
//   [text](#id)                 a link to any id in the book, rewritten to
//                                the page that holds it
//   {{menu summoner}}           a power's menu, off src/sheet/powers.js, which
//                                the character sheet reads too ({{unlocks …}},
//                                {{powers}}, {{limits}}, {{universal}} and
//                                {{aura}} as well), and {{weapon sword}} is
//                                a weapon's list, off src/sheet/weapons.js.
//                                {{gear light}} is a group of gear, off gear.js
// It writes src/generated/book.json. For reading on a phone it also cuts each
// chapter into short sections, builds the Learn deck (content/learn.md) and
// writes public/openings.json, the opening of every section a link points at,
// for the pop-ups.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkSmartypants from "remark-smartypants";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { visit, SKIP } from "unist-util-visit";
import { CARD_WORDS, newestChange, reachOf, readCards, staleCards } from "./learn.mjs";
import { AURA_USES, POWERS, UNIVERSAL, powerOf } from "../src/sheet/powers.js";
import { GEAR } from "../src/sheet/gear.js";
import { weaponOf } from "../src/sheet/weapons.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RULES = join(ROOT, "content", "rules");

const BOXES = {
  example: "Example",
  rule: "Rule",
  note: "Note",
  quote: null,
  sheet: "",
  trial: "On trial",
};
const PLAIN_BLOCKS = new Set([]);

function readDoc(path) {
  const text = readFileSync(path, "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  return m ? { meta: parseYaml(m[1]) ?? {}, body: text.slice(m[0].length) } : { meta: {}, body: text };
}

// Which page holds each id, so links can cross pages.
function collectIds(docs) {
  const where = new Map();
  for (const doc of docs) {
    where.set(doc.meta.id, { page: doc.path, own: true });
    for (const m of doc.body.matchAll(/\{#([A-Za-z0-9_-]+)\}/g)) where.set(m[1], { page: doc.path, own: false });
  }
  return where;
}

function headingIds() {
  return (tree) => {
    visit(tree, "heading", (node) => {
      const last = node.children[node.children.length - 1];
      if (!last || last.type !== "text") return;
      const m = last.value.match(/\s*\{#([A-Za-z0-9_-]+)\}\s*$/);
      if (!m) return;
      last.value = last.value.slice(0, m.index);
      node.data = { ...(node.data || {}), hProperties: { ...(node.data?.hProperties || {}), id: m[1] } };
    });
  };
}

function boxes() {
  return (tree, file) => {
    // Inline and leaf directives only happen by accident (a stray colon):
    // put the original text back.
    visit(tree, (node, index, parent) => {
      if ((node.type === "textDirective" || node.type === "leafDirective") && parent) {
        const src = String(file.value).slice(node.position.start.offset, node.position.end.offset);
        parent.children.splice(index, 1, { type: "text", value: src });
        return [SKIP, index + 1];
      }
    });
    visit(tree, "containerDirective", (node) => {
      const id = node.attributes?.id;
      const known = node.name in BOXES;
      const className = known ? ["box", `box-${node.name}`] : [node.name];
      if (!known && !PLAIN_BLOCKS.has(node.name)) file.message(`Unknown box :::${node.name}`, node);
      node.data = { hName: "div", hProperties: id ? { id, className } : { className } };
      const first = node.children[0];
      const label = first?.data?.directiveLabel ? first.children : null;
      if (label) node.children.shift();
      const kind = BOXES[node.name];
      if (known && kind !== null && (label || kind)) {
        const head = [];
        if (kind) head.push({ type: "emphasis", data: { hName: "span", hProperties: { className: ["box-kind"] } }, children: [{ type: "text", value: kind }] });
        if (label) head.push({ type: "strong", data: { hName: "span", hProperties: { className: ["box-name"] } }, children: label });
        node.children.unshift({ type: "paragraph", data: { hProperties: { className: ["box-label"] } }, children: head });
      }
    });
  };
}

function links(where, pageFor, thisPage) {
  return (tree, file) => {
    visit(tree, "link", (node) => {
      if (!node.url.startsWith("#")) return;
      const id = node.url.slice(1);
      const target = where.get(id);
      if (!target) {
        file.message(`Broken link #${id}`, node);
        return;
      }
      if (target.page === thisPage) return;
      node.url = target.own ? pageFor.get(target.page) : `${pageFor.get(target.page)}#${id}`;
    });
    visit(tree, "image", (node) => {
      if (node.url.startsWith("../figures/")) node.url = `/figures/${node.url.split("/").pop()}`;
    });
  };
}

function wrapTables() {
  return (tree) => {
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "table" || !parent || parent.properties?.className?.includes("table-wrap")) return;
      parent.children[index] = { type: "element", tagName: "div", properties: { className: ["table-wrap"] }, children: [node] };
      return SKIP;
    });
  };
}

// A chapter comes back cut into sections, with the openings of the sections
// in it that links point at (look) when it's one of the chapters, and what
// its contents page shows (hub).
function render(doc, where, pageFor, look = null) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .use(boxes)
    .use(headingIds)
    .use(links, where, pageFor, doc.path)
    .use(remarkSmartypants)
    .use(remarkRehype)
    .use(wrapTables)
    .use(rehypeStringify, { allowDangerousHtml: true });
  const file = processor.processSync({ value: doc.body, path: doc.path });
  for (const msg of file.messages) console.warn(`  ${doc.file}: ${msg.message}`);
  const headings = [];
  const tree = processor.runSync(processor.parse({ value: doc.body, path: doc.path }), { value: doc.body, path: doc.path });
  visit(tree, "element", (node) => {
    if (node.tagName === "h2" && node.properties?.id) headings.push({ id: node.properties.id, text: textOf(node) });
  });
  if (!look) return { html: String(file), headings, warnings: file.messages.length };
  const toHtml = (nodes) => processor.stringify({ type: "root", children: nodes });
  const openings = openingsOf(tree, look, toHtml);
  const minutes = Math.max(1, Math.round(textOf(tree).split(/\s+/).filter(Boolean).length / 230));
  const sections = sectioned(tree);
  const hub = hubOf(tree, toHtml);
  return { html: processor.stringify(tree), headings, sections, openings, hub: { ...hub, minutes }, warnings: file.messages.length };
}

// Look-up pages: every h2 and h3 at the top of a chapter starts a <section>
// that runs to the next one, with the heading in a row beside its bookmark
// (src/reading/lookup.js). It hands back the list the strip's contents show.
const cls = (node) => node?.properties?.className ?? [];
const el = (tagName, properties = {}, children = []) => ({ type: "element", tagName, properties, children });
const ribbon = () => el("svg", { className: ["rs-ribbon"], viewBox: "0 0 24 24", width: 22, height: 22, ariaHidden: "true", focusable: "false" }, [
  el("path", { d: "M7 3.5h10a1 1 0 0 1 1 1V21l-6-4.25L6 21V4.5a1 1 0 0 1 1-1z" }),
]);
function sectioned(tree) {
  const out = [];
  const list = [];
  const lead = [];
  let h2 = null;
  let h3 = null;
  for (const node of tree.children) {
    const level = node.type === "element" && node.properties?.id ? { h2: 2, h3: 3 }[node.tagName] : undefined;
    if (!level) {
      if (h3) h3.children.push(node);
      else if (h2) h2.children.push(node);
      else if (!out.length) lead.push(node);
      else out.push(node);
      continue;
    }
    const id = node.properties.id;
    const text = textOf(node).trim();
    list.push({ id, text, level });
    const mark = el("button", { type: "button", className: ["rs-mark"], dataMark: id, ariaPressed: "false", ariaLabel: `Bookmark ${text}` }, [ribbon()]);
    const section = el("section", { className: ["rs", `rs-${level}`], dataS: id }, [el("div", { className: ["rs-head"] }, [node, mark])]);
    if (level === 2) {
      h2 = section;
      h3 = null;
      out.push(section);
    } else {
      h3 = section;
      (h2 ? h2.children : out).push(section);
    }
  }
  // What comes before the first heading is the chapter's opening, its own
  // page in the reader (src/reading/lookup.js). A chapter with no headings
  // (the glossary, the index) is left as it is.
  const opens = lead.some((n) => n.type === "element");
  tree.children = out.length && opens ? [el("section", { className: ["rs", "rs-open"], id: "opening", dataS: "opening", ariaLabel: "Opening" }, lead), ...out] : [...lead, ...out];
  return list;
}

// A chapter's contents page: its opening's first paragraph, and a row for
// every section with its first sentence and its subsections. The opening's a
// row of its own when there's more to it than the contents page shows.
const clip = (s, n = 150) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s);
const firstSentence = (s = "") => s.match(/^.+?[.?](?=\s|$)/)?.[0] ?? s;
function hubOf(tree, toHtml) {
  const rows = [];
  let opening = null;
  const headOf = (sec) => textOf(sec.children[0]?.children?.[0] ?? { children: [] }).trim();
  const firstLine = (sec) => {
    for (const n of sec.children) {
      if (n.type !== "element" || cls(n).includes("rs-head")) continue;
      if (n.tagName === "p") {
        const t = textOf(n).replace(/\s+/g, " ").trim();
        if (t) return clip(firstSentence(t));
        continue;
      }
      break;
    }
    return "";
  };
  for (const sec of tree.children) {
    if (sec.type !== "element" || sec.tagName !== "section") continue;
    if (cls(sec).includes("rs-open")) {
      opening = sec;
      continue;
    }
    rows.push({ id: sec.properties.dataS, title: headOf(sec), level: cls(sec).includes("rs-3") ? 3 : 2, first: firstLine(sec), subs: sec.children.filter((n) => n.tagName === "section").map(headOf) });
  }
  let lead = "";
  let more = false;
  if (opening) {
    const blocks = opening.children.filter((n) => n.type === "element");
    if (blocks[0]?.tagName === "p") lead = toHtml([blocks.shift()]).trim();
    more = blocks.length > 0;
    // All of it's on the contents page, so the reader leaves it out.
    if (!more) opening.properties.dataSkip = "true";
  }
  return { lead, opening: more, rows };
}

// Pop-ups: the opening of every section a link in the book points at, up to
// its first example, table or subheading, six paragraphs at most, the way the
// companion's rules on tap work. A rule or note box is part of the rule, so
// it's kept without its box, and a quote's skipped. Each one's keyed by the
// address a link to it has, with its own links made whole and its ids taken
// off, since it's shown on other pages.
const isHeading = (n) => /^h[1-6]$/.test(n.tagName);
const isBox = (n) => n.tagName === "div" && cls(n).includes("box");
function openingBlocks(nodes) {
  const out = [];
  for (const n of nodes) {
    if (n.type !== "element" || cls(n).includes("box-label") || cls(n).includes("box-quote")) continue;
    if (isBox(n) && (cls(n).includes("box-rule") || cls(n).includes("box-note"))) {
      out.push(...n.children.filter((c) => c.type === "element" && !cls(c).includes("box-label")));
      continue;
    }
    if (isHeading(n) || n.tagName === "div" || n.tagName === "table" || n.tagName === "hr" || n.tagName === "figure") break;
    if (n.tagName === "p" && n.children.some((c) => c.tagName === "img")) break;
    out.push(n);
  }
  return out.slice(0, 6);
}
function openingsOf(tree, { targets, page, title, chapterId }, toHtml) {
  const found = new Map();
  visit(tree, "element", (node, index, parent) => {
    const id = node.properties?.id;
    if (id && targets.has(id) && parent) found.set(id, { node, index, parent });
  });
  const own = (nodes) => {
    const copy = structuredClone(nodes);
    for (const n of copy) visit(n, "element", (node) => {
      delete node.properties.id;
      const href = node.properties.href;
      if (typeof href === "string" && href.startsWith("#")) node.properties.href = `${page}${href}`;
    });
    return toHtml(copy).trim();
  };
  const out = {};
  if (targets.has(chapterId)) {
    const blocks = openingBlocks(tree.children);
    if (blocks.length) out[page] = { t: title, c: title, h: own(blocks) };
  }
  for (const [id, { node, index, parent }] of found) {
    let blocks = [];
    let name = "";
    if (isHeading(node)) {
      // A section that goes straight into a subheading opens
      // with what that says instead.
      const after = parent.children.slice(index + 1).filter((n) => n.type === "element" && !cls(n).includes("box-quote"));
      blocks = openingBlocks(after);
      const first = after[0];
      if (!blocks.length && first && isHeading(first)) blocks = openingBlocks(after.slice(1));
      else if (!blocks.length && first && isBox(first) && !cls(first).includes("box-example")) blocks = openingBlocks(first.children);
      name = textOf(node);
    } else if (isBox(node)) {
      blocks = openingBlocks(node.children);
      const label = node.children.find((c) => cls(c).includes("box-label"));
      const strong = node.children.find((c) => c.tagName === "p" && !cls(c).includes("box-label"))?.children.find((c) => c.tagName === "strong");
      name = (label && textOf(label.children.find((c) => cls(c).includes("box-name")) ?? { children: [] })) || (strong ? textOf(strong) : "");
    }
    name = name.trim().replace(/\.$/, "");
    if (blocks.length && name) out[`${page}#${id}`] = { t: name, c: title, h: own(blocks) };
  }
  return out;
}

// Titles and part blurbs come from front matter, so curl their apostrophes here.
const curly = (s) => (typeof s === "string" ? s.replace(/'/g, "\u2019") : s);

// Plain words off the Markdown: links and italics taken out, apostrophes curled.
const plain = (s = "") => curly(s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*/g, "").trim());
function textOf(node) {
  if (node.type === "text") return node.value;
  return (node.children || []).map(textOf).join("");
}

// The powers' own words, from src/sheet/powers.js, drawn as lists. A power on
// trial has its whole page drawn from its file ({{page shade}}), headings and
// all, so changing one is changing src/sheet/powers/shade.js and nothing else.
const settled = POWERS.filter((p) => !p.trial);
const RUNS = [["stamina", "Mostly Stamina"], ["focus", "Mostly Focus"], ["resolve", "Mostly Resolve"], ["", "All three pools"]];
// A rule it leans on, linked the first time it's named.
const LEAN = [["(Hitting an area)", "([Hitting an area](#s-area))"], ["(see Hitting an area)", "(see [Hitting an area](#s-area))"], ["as Hitting an area", "as [Hitting an area](#s-area)"], ["Teeth and claws list", "[Teeth and claws list](#w-claws)"]];
const lean = (s) => LEAN.reduce((t, [a, b]) => t.replace(a, b), s);
const menuLine = (a) => `- **${a.name}** (${a.cost}): ${a.text}`;
function powerPage(p) {
  const id = (k) => `{#s-${p.key}-${k}}`;
  const aura = p.aura[0];
  return lean([
    p.line,
    p.abnu,
    `- **Runs on:** ${p.runs}.\n- **You keep track of:** ${p.tracks[0].toLowerCase()}${p.tracks.slice(1)}.\n- **A good one to start with:** ${p.start}`,
    ":::trial\nEverything on this page. The rules it shares with the other new ones are in [Rules the New Powers Share](#shared-powers).\n:::",
    `## ${p.coreName} ${id("core")}`, p.core,
    `:::example\n${p.example}\n:::`,
    `## Outside a fight ${id("outside")}`, p.outside,
    `## Your Aura: ${aura.name[0].toLowerCase()}${aura.name.slice(1)} ${id("aura")}`, aura.text,
    `**Or [break the limit](#s-limit):** ${p.limit}`,
    `## Picks and unlocks ${id("unlocks")}`, p.perPick, DRAW.unlocks(p.key),
    `## The menu ${id("menu")}`, p.menuIntro,
    p.menu.filter((a) => !a.out).map(menuLine).join("\n"),
    "Mostly for outside a fight:",
    p.menu.filter((a) => a.out).map(menuLine).join("\n"),
  ].filter(Boolean).join("\n\n"));
}
const ORD = { 1: "1st", 3: "3rd", 5: "5th", 7: "7th", 9: "9th" };
const DRAW = {
  menu: (key) => powerOf(key)?.menu.filter((a) => !a.gone).map((a) => `- **${a.name}** (${a.cost}): ${a.text}`).join("\n"),
  unlocks: (key) => powerOf(key)?.unlocks.map((u) => `- **${ORD[u.at]} pick, ${u.name}:** ${u.text}`).join("\n"),
  page: (key) => { const p = powerOf(key); return p?.trial && powerPage(p); },
  powers: () => settled.map((p) => `- **[${p.name}](#${p.key}):** ${p.line}`).join("\n"),
  universal: () => UNIVERSAL.map((a) => `- **${a.name}** (${a.cost}): ${a.text}`).join("\n"),
  trials: () => RUNS.map(([k, t]) => `**${t}**\n\n${POWERS.filter((p) => p.trial && (p.pool ?? "") === k).map((p) => `- **[${p.name}](#${p.key}):** ${p.line}`).join("\n")}`).join("\n\n"),
  limits: () => settled.map((p) => `- **[${p.name}](#${p.key}):** ${p.limit}`).join("\n"),
  weapon: (key) => { const w = weaponOf(key); return w && `### ${w.name} {#w-${key}}\n\n${w.where}\n\n${w.buys.map(([name, steps, , most, say]) => `- **${name}** (${steps} step${steps === 1 ? "" : "s"}${most > 1 ? `, up to ${most} times` : ""}): ${say[0].toUpperCase()}${say.slice(1)}`).join("\n")}`; },
  gear: (group) => GEAR.filter((g) => g.in === group).map((g) => {
    const list = (l) => l.map(([name, steps, ...say]) => `- **${name}** (${steps} step${steps === 1 ? "" : "s"}): ${say.at(-1)[0].toUpperCase()}${say.at(-1).slice(1)}`).join("\n");
    return [`### ${g.name} {#g-${g.key}}`, `${[g.once && "One use.", g.hard && "Hard to find."].filter(Boolean).map((s) => `*${s}* `).join("")}${g.does}`, g.buys.length && list(g.buys), g.stops && `When you stop a blow:\n\n${list(g.stops)}`].filter(Boolean).join("\n\n");
  }).join("\n\n"),
  aura: () => AURA_USES.map((a) => `- **${a.name}:** ${a.text}`).join("\n"),
};
let warnings = 0;
const warn = (msg) => {
  console.warn(`  ${msg}`);
  warnings += 1;
};
function drawIn(doc) {
  doc.body = doc.body.replace(/^\{\{(\w+)(?: ([\w-]+))?\}\}$/gm, (all, what, key) => {
    const out = DRAW[what]?.(key);
    if (!out) warn(`${doc.file}: nothing to draw for ${all}`);
    return out ?? "";
  });
  return doc;
}

const parts = parseYaml(readFileSync(join(RULES, "_parts.yaml"), "utf8"));
const docs = readdirSync(RULES).filter((f) => f.endsWith(".md")).sort()
  .map((file) => drawIn({ file, path: `rules/${file}`, ...readDoc(join(RULES, file)) }))
  .sort((a, b) => a.meta.order - b.meta.order);
const changes = { file: "changes.md", path: "changes.md", ...readDoc(join(ROOT, "content", "changes.md")) };
const learnFile = join(ROOT, "content", "learn.md");
const learnDoc = existsSync(learnFile) ? { file: "learn.md", path: "learn.md", ...readDoc(learnFile) } : null;
const where = collectIds([...docs, changes]);
const pageFor = new Map([...docs.map((d) => [d.path, `/rules/${d.meta.slug}/`]), [changes.path, "/changes/"]]);
const linkTo = (id) => {
  const target = where.get(id);
  return !target ? "/rules/" : target.own ? pageFor.get(target.page) : `${pageFor.get(target.page)}#${id}`;
};

// The sections the character sheet's ? tips link to, so a rule's own page is a
// tap away. A tip that names one the book hasn't got stops the build.
const tipIds = [...new Set([...readFileSync(join(ROOT, "src", "sheet", "tips.js"), "utf8").matchAll(/\bto: "([\w-]+)"/g)].map((m) => m[1]))];
for (const id of tipIds) if (!where.has(id)) warn(`tips.js links to #${id}, and no chapter has it`);

// Which sections need an opening for the pop-ups: every one something links to.
const linkTargets = new Set([...[...docs, changes, learnDoc].filter(Boolean).flatMap((d) => [...d.body.matchAll(/\]\(#([A-Za-z0-9_-]+)\)/g)].map((m) => m[1])), ...tipIds]);
const openings = {};
const chapters = docs.map((doc, i) => {
  const look = { targets: linkTargets, page: pageFor.get(doc.path), title: curly(doc.meta.title), chapterId: doc.meta.id };
  const out = render(doc, where, pageFor, look);
  warnings += out.warnings;
  Object.assign(openings, out.openings);
  const part = parts.find((p) => p.number === doc.meta.partNumber);
  return {
    slug: doc.meta.slug,
    id: doc.meta.id,
    title: curly(doc.meta.title),
    order: Number(doc.meta.order),
    partNumber: doc.meta.partNumber ?? null,
    partName: part?.name ?? null,
    updated: doc.meta.updated ? String(doc.meta.updated) : null,
    html: out.html,
    headings: out.headings,
    sections: out.sections,
    hub: out.hub,
    prev: i > 0 ? { slug: docs[i - 1].meta.slug, title: curly(docs[i - 1].meta.title) } : null,
    next: i < docs.length - 1 ? { slug: docs[i + 1].meta.slug, title: curly(docs[i + 1].meta.title) } : null,
  };
});
const changesOut = render(changes, where, pageFor);
warnings += changesOut.warnings;
// The record of the old rules, folded shut at the foot of What's changed. The
// pages it linked to are gone, so it has no links.
const before = { file: "changes-before.md", path: "changes-before.md", ...readDoc(join(ROOT, "content", "changes-before.md")) };
const beforeOut = render(before, where, pageFor);
warnings += beforeOut.warnings;

// The Learn deck (/learn/): the core rules as cards, read the same way the
// tests read them (scripts/learn.mjs). A card that can't be read, or that
// teaches a section the book hasn't got, stops the build. A card out of book
// order or outside 40 to 120 words, and a rules change that's touched what a
// card teaches since the deck was last checked, get a note instead, so a
// change to the rules never waits on the deck but never leaves a card behind.
const learnWarn = (msg) => {
  console.warn(`  learn: ${msg}`);
  warnings += 1;
};
const learnNote = (msg) => console.warn(`  learn (to check): ${msg}`);
let learn = null;
if (learnDoc) {
  const { cards, problems } = readCards(learnDoc.body);
  for (const p of problems) learnWarn(p);
  const learnMd = unified().use(remarkParse).use(remarkGfm).use(remarkDirective).use(boxes).use(links, where, pageFor, learnDoc.path).use(remarkSmartypants).use(remarkRehype).use(rehypeStringify);
  const chapterOf = new Map(docs.map((d, i) => [d.path, { doc: d, i, chapter: chapters[i] }]));
  let behind = [-1, -1];
  const out = [];
  for (const card of cards) {
    const target = where.get(card.teaches);
    const home = target && chapterOf.get(target.page);
    if (!home) {
      learnWarn(`the card “${card.title}” teaches #${card.teaches}, and no chapter has that id`);
      continue;
    }
    const { doc, i, chapter } = home;
    const at = target.own ? [i, -1] : [i, doc.body.indexOf(`{#${card.teaches}}`)];
    if (at[0] < behind[0] || (at[0] === behind[0] && at[1] < behind[1])) learnNote(`“${card.title}” teaches a section that comes before the card ahead of it, and the cards go in book order`);
    behind = at;
    if (card.words < CARD_WORDS[0] || card.words > CARD_WORDS[1]) learnNote(`“${card.title}” is ${card.words} words, and a card's ${CARD_WORDS[0]} to ${CARD_WORDS[1]}`);
    const file = learnMd.processSync(card.text);
    for (const msg of file.messages) learnWarn(`“${card.title}”: ${msg.message}`);
    const head = doc.body.match(new RegExp(`^#{2,4} (.+?) \\{#${card.teaches}\\}`, "m"));
    out.push({
      id: card.id,
      title: curly(card.title),
      teaches: card.teaches,
      html: String(file).trim(),
      words: card.words,
      example: Boolean(card.example),
      chapter: { slug: chapter.slug, title: chapter.title },
      section: { title: head ? plain(head[1]) : chapter.title, url: target.own ? pageFor.get(doc.path) : `${pageFor.get(doc.path)}#${card.teaches}` },
    });
  }
  const change = newestChange(changes.body);
  const stale = staleCards(cards, change, learnDoc.meta.checked ? String(learnDoc.meta.checked) : "", (id) => reachOf(docs, id));
  if (stale.length) {
    learnNote(`the ${change.title.replace(/:.*$/, "")} change touches what ${stale.length === 1 ? "this card teaches" : `these ${stale.length} cards teach`}: ${stale.map((c) => `“${c.title}” (#${c.teaches})`).join(", ")}. Check ${stale.length === 1 ? "it" : "them"} against the chapters, then set checked: ${change.iso} at the top of content/learn.md.`);
  }
  learn = { title: curly(learnDoc.meta.title), checked: learnDoc.meta.checked ? String(learnDoc.meta.checked) : null, cards: out };
  console.log(`learn: ${out.length} cards`);
}

// The pop-ups' openings, one file the service worker keeps for offline.
const none = [...linkTargets].filter((id) => where.has(id) && !Object.keys(openings).some((k) => k.endsWith(`#${id}`) || k === linkTo(id))).length;
writeFileSync(join(ROOT, "public", "openings.json"), JSON.stringify({ v: 1, s: openings }));
console.log(`openings.json: ${Object.keys(openings).length} sections for the pop-ups (${none} linked sections start with a table, an example or a heading, so their links open the page)`);
const outDir = join(ROOT, "src", "generated");
mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "book.json"),
  JSON.stringify({
    updated: changes.meta.updated ? String(changes.meta.updated) : null,
    parts,
    chapters,
    changes: { title: curly(changes.meta.title), html: changesOut.html, headings: changesOut.headings, before: { title: curly(before.meta.title), html: beforeOut.html } },
    links: Object.fromEntries(tipIds.map((id) => [id, linkTo(id)])),
    learn,
  }),
);
// The whole worlds that came off the site: whose each is and its notices, for
// the campaigns that still have a copy, and their ids for the Worker.
const wholes = parseYaml(readFileSync(join(ROOT, "content", "worlds", "retired.yaml"), "utf8")).map((w) => ({
  id: w.id, title: curly(w.title), own: w.own === true, whose: w.whose ? curly(w.whose) : "", notices: (w.notices ?? []).map(String),
}));
writeFileSync(join(outDir, "wholes.json"), JSON.stringify(wholes));
console.log(`book.json: ${chapters.length} chapters and the change log, ${warnings} warnings`);
if (warnings) process.exitCode = 1;
