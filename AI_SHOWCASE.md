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

### 2026-12-15 (night) — JetBrains licenses live, Junie installed, license block hit
- Redeemed both hackathon participant codes: **All Products Pack** and
  **JetBrains AI Ultimate** active on the JetBrains Account until 15 Feb 2027,
  no payment method added.
- Installed **Junie CLI v26.12.1** on Windows, cloned this repo, signed in with
  the JetBrains Account, trusted the project so `.junie/guidelines.md` loads.
  `/account` confirms: License JetBrains AI Ultimate, balance 35 credits.
- First real Junie task (review repo + run tests + implement pause) failed
  immediately: "Your license has been blocked. Contact support for assistance."
  Same error after restart and across models (GPT-6.1 Terra, Claude Haiku 5.5).
  No pending AI terms acceptance on the account page; both subscriptions show
  active with no blocked/suspended notice.
- Filed a JetBrains support request the same night with the exact error and
  account state. WebStorm install is next, so IDE work continues while the
  Junie block is resolved.
