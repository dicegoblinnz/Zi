-- A copy of every character and world as they stood before the pools counted
-- every skill level (the afternoon of 25 Dec 2026), the same way as 0007.
-- Applied by `npm run deploy` before the Worker goes out from main, so it's
-- taken before the new site can change anything.
-- It only adds, so the Worker that's still running for those few seconds keeps
-- everything it uses, and nothing on the site reads it. To put one character
-- back the way it was:
--
--   UPDATE character SET data = (SELECT json_set(data, '$.restored', unixepoch()) FROM character_before_2026_12_25_pools b
--     WHERE b.userId = character.userId AND b.id = character.id),
--     version = version + 1, updatedAt = (unixepoch() * 1000)
--   WHERE userId = '<theirs>' AND id = '<the character>'
--     AND EXISTS (SELECT 1 FROM character_before_2026_12_25_pools b
--       WHERE b.userId = character.userId AND b.id = character.id)
--
-- (restored tells their phones to take it over the sheet they've got: sync.js)
-- and a world:
--
--   UPDATE world SET data = (SELECT data FROM world_before_2026_12_25_pools b
--     WHERE b.campaignId = world.campaignId),
--     version = version + 1, updatedAt = (unixepoch() * 1000)
--   WHERE campaignId = '<the campaign>'
--     AND EXISTS (SELECT 1 FROM world_before_2026_12_25_pools b
--       WHERE b.campaignId = world.campaignId)
--
-- Deleting an account takes its copies with it, and so does ending a campaign.
-- The party sheets have no copy, since nothing changes them now.
-- A later migration can drop these once nobody's needed one for a while. Take
-- scripts/check-backup.mjs out of the deploy in package.json at the same time.
CREATE TABLE IF NOT EXISTS "character_before_2026_12_25_pools" ("userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE, "id" text NOT NULL, "data" text, "version" integer NOT NULL, "updatedAt" integer NOT NULL, PRIMARY KEY ("userId", "id"));
INSERT OR IGNORE INTO "character_before_2026_12_25_pools" ("userId", "id", "data", "version", "updatedAt") SELECT "userId", "id", "data", "version", "updatedAt" FROM "character" WHERE "data" IS NOT NULL;
CREATE TABLE IF NOT EXISTS "world_before_2026_12_25_pools" ("campaignId" text NOT NULL PRIMARY KEY REFERENCES "campaign" ("id") ON DELETE CASCADE, "data" text NOT NULL, "version" integer NOT NULL, "updatedAt" integer NOT NULL);
INSERT OR IGNORE INTO "world_before_2026_12_25_pools" ("campaignId", "data", "version", "updatedAt") SELECT "campaignId", "data", "version", "updatedAt" FROM "world";
