# CLUTCH CALL — Junie guidelines

Booth mini game for the Cloud9 x JetBrains hackathon (Event Mini Game).
Vanilla HTML/CSS/JS canvas PWA, zero build step, offline-first.

## Rules for changes
- Keep the 90-second complete loop intact: menu -> run -> card drafts -> score -> leaderboard -> clean reset.
- Pure logic (seed RNG, card draft, scoring, ranks, leaderboard) stays in `src/logic.js`
  with no DOM access, and every change there needs a test in `tests/logic.test.mjs`.
- Run `npm test` after logic changes; all tests must pass.
- No external assets, fonts, CDNs, or network calls at runtime — the booth may be offline.
- Original names/art only; never copy Riot/VALORANT assets, names, or presentation.
- Touch controls (left stick move, right hold aim/fire) must keep working on phones.
- Performance: cap particles/enemies, avoid allocations in the frame loop where easy.
