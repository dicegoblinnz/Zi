// The party sheet from before the new rules (24 Dec 2026), to read and not to
// change. The new rules have no party sheet, but what each crew wrote on
// theirs (its name, its Goal, what it owns, who it relies on) is still in the
// party table, and this hands it back as words. index.js has already checked
// that whoever's asking is this campaign's GM or one of its players.
//
//   GET /api/campaigns/<id>/party    { party: { name, goal, lists } } or { party: null }

const line = (v, max = 240) => String(v ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const HEADS = { reps: "Reputations", res: "Resources", assets: "Assets", projects: "Projects", holdings: "What the crew holds", people: "People you rely on", changed: "What’s changed" };
const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
const partyRow = (env, id) => env.DB.prepare("SELECT data, version FROM party WHERE campaignId = ?1").bind(id).first();

export async function showParty(env, camp, { json }) {
  const raw = parse((await partyRow(env, camp.id))?.data);
  if (!raw || typeof raw !== "object") return json({ party: null });
  const lists = Object.entries(HEADS).map(([key, head]) => ({
    head,
    lines: (Array.isArray(raw[key]) ? raw[key] : []).slice(0, 80).map((x) => {
      const more = line(x?.does || x?.then);
      const t = line(x?.text);
      return t && more ? `${t}: ${more}` : t;
    }).filter(Boolean),
  })).filter((x) => x.lines.length);
  const name = line(raw.name);
  const goal = line(raw.goal?.text);
  return json({ party: name || goal || lists.length ? { name, goal, lists } : null });
}

// Someone's left the campaign (or been taken out, or deleted their account), so
// their old threads with the rest of the crew come off its party sheet.
export async function dropFromParty(env, campaignId, userId) {
  for (let tries = 0; tries < 4; tries++) {
    const row = await partyRow(env, campaignId);
    const raw = row ? parse(row.data) : null;
    if (!raw?.bonds) return;
    const gone = Object.keys(raw.bonds).filter((id) => [raw.bonds[id]?.a, raw.bonds[id]?.b].some((end) => String(end ?? "").startsWith(`${userId}:`)));
    if (!gone.length) return;
    for (const id of gone) delete raw.bonds[id];
    const res = await env.DB.prepare("UPDATE party SET data = ?2, version = version + 1, updatedAt = ?3 WHERE campaignId = ?1 AND version = ?4").bind(campaignId, JSON.stringify(raw), Date.now(), row.version).run();
    if (res.meta.changes) return;
  }
}
