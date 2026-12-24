// The little bit of Markdown a power's core is written in, for the sheet: bold,
// italics, a list, a table and paragraphs. The rules pages read the same words
// with the site's own (scripts/build-content.mjs).
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>");
const cells = (row) => row.replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));

export function md(text) {
  const out = [];
  for (const block of text.trim().split(/\n{2,}/)) {
    const lines = block.split("\n");
    const li = lines.findIndex((l) => /^- /.test(l));
    if (lines[0].startsWith("|")) {
      const [head, , ...rows] = lines;
      out.push(`<table><thead><tr>${cells(head).map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    } else if (li >= 0) {
      if (li) out.push(`<p>${lines.slice(0, li).map(inline).join(" ")}</p>`);
      out.push(`<ul>${lines.slice(li).map((l) => `<li>${inline(l.replace(/^- /, ""))}</li>`).join("")}</ul>`);
    } else out.push(`<p>${lines.map(inline).join(" ")}</p>`);
  }
  return out.join("");
}
