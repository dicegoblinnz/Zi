// Turns what the LegendKeeper CLI printed into notes/legendkeeper-inventory.md:
// the project, then its tree of resources with each one's tags and documents.
//   node scripts/legendkeeper-inventory.mjs projects.json resources.json
//   node scripts/legendkeeper-inventory.mjs --fail "why it didn't work"
import { readFileSync, writeFileSync } from "node:fs";

const OUT = "notes/legendkeeper-inventory.md";
const when = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
const [a, b] = process.argv.slice(2);

if (a === "--fail") {
  writeFileSync(OUT, `# LegendKeeper inventory\n\nTried ${when} and couldn't read the project.\n\n\`\`\`\n${b || "No reason given."}\n\`\`\`\n`);
  process.exit(0);
}

const projects = JSON.parse(readFileSync(a, "utf8"));
const project = (projects.data || projects)[0] || {};
const all = JSON.parse(readFileSync(b, "utf8"));
const kids = new Map();
for (const r of all) {
  const p = r.parentId || "";
  if (!kids.has(p)) kids.set(p, []);
  kids.get(p).push(r);
}
for (const list of kids.values()) list.sort((x, y) => String(x.rank ?? "").localeCompare(String(y.rank ?? "")));

const types = {};
const lines = [];
const walk = (parent, depth) => {
  for (const r of kids.get(parent) || []) {
    const docs = (r.documents || []).map((d) => {
      types[d.type] = (types[d.type] || 0) + 1;
      return d.name === "Main" ? d.type : `${d.name} (${d.type})`;
    });
    const bits = [docs.join(", "), (r.tags || []).length ? `tags: ${r.tags.join(", ")}` : "", r.isHidden ? "hidden" : ""].filter(Boolean);
    lines.push(`${"  ".repeat(depth)}- ${r.name}${bits.length ? ` · ${bits.join(" · ")}` : ""} \`${r.id}\``);
    walk(r.id, depth + 1);
  }
};
walk("", 0);
const seen = new Set(all.map((r) => r.id));
for (const [p] of kids) if (p && !seen.has(p)) walk(p, 0);

const count = Object.entries(types).map(([t, n]) => `${n} ${t}`).join(", ") || "none";
writeFileSync(OUT, [
  "# LegendKeeper inventory",
  "",
  `Read ${when}. Project: **${project.name || "?"}** \`${project.id || "?"}\`${project.isPublic ? " (public)" : ""}.`,
  "",
  `${all.length} resources. Documents: ${count}.`,
  "",
  ...lines,
  "",
].join("\n"));
console.log(`${all.length} resources written to ${OUT}`);
