# Instructions for AI coding agents

Read `HANDOVER.md` first: it holds the owner's standing rules, the state of every piece of work,
and how the game and website are built and deployed. The READMEs explain the code.

The rules that break things most often if skipped:

- After changing `apps/web-prototype/src`, `packages/` or a mesh pack, run
  `python3 apps/web-prototype/build.py` and `python3 apps/website/build.py` and commit
  `apps/web-prototype/dist/` and `apps/website/index.html`. CI fails if either is stale.
- Every new player-facing string needs all 10 languages (en, zh, hi, es, fr, ar, bn, pt, ru, ur):
  `packages/content/i18n/<area>.json`, `packages/content/i18n/text/<lang>.json`,
  `apps/website/i18n/<lang>.json`. CI fails on any gap.
- Styles go in the shared style guide (`packages/style`) or `src/game.css`, `src/menu.css`,
  `apps/website/src/site.css`. Never in page templates or fixed `style=""` attributes.
- Before a merge or release that touches the game's screens, run
  `node apps/web-prototype/tools/layout-sweep.js --sizes=core,between --gate` in both looks
  (`--scheme=light` too); it must print `GATE: clean`. The "Layout gate" GitHub check runs the
  same sweep on every pull request that changes the built page; never merge while it is red.
- Changing a voiced line means re-recording its clip (Kokoro, `tools/voice`), or CI fails.
- Premium, never casino. 3D illustrative icons, never flat glyphs or emoji. No diamond ornaments.
- Chess pieces must be true 3D matching their reference (no puffed "balloon" pieces). No set
  change merges before the owner has seen a picture | model | in-game sheet.
- Never commit API keys. Spend nothing on paid services without the owner's word.
- Online games stay timed at 10 minutes a side at most, with preset reactions only (no chat).
- Check desktop, iPad and a 390 px phone for overlap, clipped text and sideways scroll.
