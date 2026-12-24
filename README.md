# Zi'Dara

Mo's tabletop roleplaying game, and the source for its website at zidara.world.

This repo is the **master copy of the rules**. The rules pages, the Learn deck and the character sheet are all built from what's here, so they can't disagree.

| Folder | What's in it |
| --- | --- |
| `content/rules/` | The rules, one Markdown file per chapter, in book order. |
| `src/sheet/powers.js`, `src/sheet/weapons.js`, `src/sheet/gear.js` | Every power's unlocks and menu, everyone's menu, what steps buy with each weapon, and what gear does. The rules pages and the sheet both read them. |
| `content/changes.md` | The change log, newest first. `changes-before.md` is the old rules' own. |
| `content/learn.md` | The Learn deck. |
| `notes/to-confirm.md` | Calls Claude made where the rules were open, waiting for Mo's yes or no. |
| `src/`, `scripts/` | The website. |
| `migrations/` | The database, in order. |
| `tests/` | The checks. |
| `CLAUDE.md` | How Claude works on all of it. |

- `npm install`, then `npm run dev` to work on it.
- `npm run build` makes the whole site in `dist/`.
- `npm test` runs every check on the built site.
- Cloudflare builds and deploys it from `main` (Workers Builds: `npm run build`, then `npm run deploy`, which runs any new migration first). The Worker's called `zi`.

The rules from before 24 Dec 2026, and the site as it was, are the branch `archive/old-rules-2026-12-24`.
