# AI-Powered Workflow Story — CLUTCH CALL

> Bonus prize entry (Best AI-Powered Workflow Story), Cloud9 x JetBrains hackathon.
> This log is written as the build happens, not reconstructed afterwards.

## Tools

- **JetBrains WebStorm** — primary IDE for the vanilla JS/canvas codebase.
- **Junie (JetBrains AI coding agent)** — repo guidelines in `.junie/guidelines.md`,
  used for code review, test generation, and targeted refactors.
- **JetBrains AI Ultimate** — subscription activated from the hackathon participant codes.

## Build log

### 2026-12-15 — Day 0: concept lock + core loop
- Locked the concept: 90-second booth arena, tactical card draft every 15 seconds,
  daily seed so every booth player faces the same arena, offline PWA, local leaderboard.
- Wrote pure game logic first (`src/logic.js`: FNV-1a seed hash, Mulberry32 RNG,
  card draft, combo scoring, accuracy bonus, rank ladder) with a `node:test` suite —
  8/8 passing before the first frame was drawn.
- Built the canvas engine (`src/game.js`): twin-stick desktop + touch controls,
  four enemy tiers, particles, screen shake, draft overlay, game-over/leaderboard flow.
- Booth decision: getting rammed breaks combo instead of ending the run, so every
  fan in line finishes their full 90 seconds.

<!-- Add dated entries + screenshots for each Junie/WebStorm session below. -->
