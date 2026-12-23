// Is there a copy of every character and world from before the new rules? It
// asks the live database, and stops the deploy if anything's missing.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// What was there when the copy was made (nothing saved it since) and isn't in
// it, and any copy that can't be read.
const WHEN = `(SELECT CAST(strftime('%s', applied_at) AS INTEGER) * 1000 FROM d1_migrations WHERE name LIKE '0006%')`;
export const MISSED = `SELECT
  (SELECT COUNT(*) FROM character c WHERE c.data IS NOT NULL AND c.updatedAt < ${WHEN}
    AND NOT EXISTS (SELECT 1 FROM character_before_2026_12_24 b WHERE b.userId = c.userId AND b.id = c.id)) AS characters,
  (SELECT COUNT(*) FROM character_before_2026_12_24 WHERE data IS NULL OR json_valid(data) = 0) AS broken,
  (SELECT COUNT(*) FROM world w WHERE w.updatedAt < ${WHEN}
    AND NOT EXISTS (SELECT 1 FROM world_before_2026_12_24 b WHERE b.campaignId = w.campaignId)) AS worlds`;
const COPIED = `, (SELECT COUNT(*) FROM character_before_2026_12_24) AS copied`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "DB", process.argv.includes("--local") ? "--local" : "--remote", "--json", "--command", (MISSED + COPIED).replace(/\s+/g, " ")], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  const got = JSON.parse(out.slice(out.search(/\[\s*\{/)))[0].results[0];
  console.log("Missing from the copy:", got);
  if (![got.characters, got.broken, got.worlds].every((x) => x === 0)) throw new Error("The copy from before the new rules is missing something.");
  // Goes up with the site, so the last check can be read without the build log.
  // No counts in it, since anyone can open it.
  writeFileSync("dist/copy-check.json", `${JSON.stringify({ checked: new Date().toISOString(), everyoneCopied: true, copyIsEmpty: got.copied === 0 })}\n`);
  console.log("Every character and world from before the new rules has a copy.");
}
