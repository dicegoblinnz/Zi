-- The same copies as 0007, taken again. The first deploy with 0007 in it
-- stopped before the new site went out, so anything saved since then on the old
-- one goes in too. To put a character or a world back, see the top of 0007.
INSERT OR REPLACE INTO "character_before_2026_12_25" ("userId", "id", "data", "version", "updatedAt") SELECT "userId", "id", "data", "version", "updatedAt" FROM "character" WHERE "data" IS NOT NULL;
INSERT OR REPLACE INTO "world_before_2026_12_25" ("campaignId", "data", "version", "updatedAt") SELECT "campaignId", "data", "version", "updatedAt" FROM "world";
