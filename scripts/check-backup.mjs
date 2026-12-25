// Is there a copy of every character and world from before each time the rules
// changed? It asks the live database, and stops the deploy if anything's missing.
// A migration only runs once, so if a deploy fails after a copy's made and
// people have been playing since, add a new migration that copies again first.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// The migration that made each copy, and the day in its tables' names.
export const COPIES = [["0006", "2026_12_24"], ["0008", "2026_12_25"], ["0009", "2026_12_25_gear"], ["0010", "2026_12_25_powers"], ["0011", "2026_12_25_pools"]];
// What was there when the copy was made (nothing saved it since) and isn't in
// it, and any copy that can't be read.
export const missed = ([file, day]) => {
  const when = `(SELECT CAST(strftime('%s', applied_at) AS INTEGER) * 1000 FROM d1_migrations WHERE name LIKE '${file}%')`;
  return `SELECT
  (SELECT COUNT(*) FROM d1_migrations WHERE name LIKE '${file}%') AS made,
  (SELECT COUNT(*) FROM character c WHERE c.data IS NOT NULL AND c.updatedAt < ${when}
    AND NOT EXISTS (SELECT 1 FROM character_before_${day} b WHERE b.userId = c.userId AND b.id = c.id)) AS characters,
  (SELECT COUNT(*) FROM character_before_${day} WHERE data IS NULL OR json_valid(data) = 0) AS broken,
  (SELECT COUNT(*) FROM world w WHERE w.updatedAt < ${when}
    AND NOT EXISTS (SELECT 1 FROM world_before_${day} b WHERE b.campaignId = w.campaignId)) AS worlds`;
};
const copied = ([, day]) => `, (SELECT COUNT(*) FROM character_before_${day}) AS copied`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const empty = {};
  for (const copy of COPIES) {
    const ask = () => execFileSync("npx", ["wrangler", "d1", "execute", "DB", process.argv.includes("--local") ? "--local" : "--remote", "--json", "--command", (missed(copy) + copied(copy)).replace(/\s+/g, " ")], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
    // The database can be slow to answer, so it's asked again before giving up.
    let out;
    for (let go = 1; !out; go += 1) {
      try {
        out = ask();
      } catch (err) {
        if (go === 3) throw err;
      }
    }
    const got = JSON.parse(out.slice(out.search(/\[\s*\{/)))[0].results[0];
    console.log(`Missing from ${copy[0]}'s copy:`, got);
    if (got.made !== 1 || ![got.characters, got.broken, got.worlds].every((x) => x === 0)) throw new Error(`The copy ${copy[0]} made is missing something.`);
    empty[copy[1]] = got.copied === 0;
  }
  // Goes up with the site, so the last check can be read without the build log.
  // No counts in it, since anyone can open it.
  writeFileSync("dist/copy-check.json", `${JSON.stringify({ checked: new Date().toISOString(), everyoneCopied: true, copyIsEmpty: empty })}\n`);
  console.log("Every character and world has its copies.");
}
