# CLUTCH CALL

**90 seconds. One arena. Draft your build mid-fight and call the clutch.**

A booth mini game built for the Cloud9 x JetBrains hackathon (Category 3: Event Mini Game).
Fans in line pick it up in seconds, finish a full run in 90 seconds, and chase the
daily-seed leaderboard — every player that day faces the exact same arena.

## How to play

| Action | Desktop | Touch |
|---|---|---|
| Move | WASD / arrow keys | Left thumb stick |
| Aim + fire | Hold mouse or Space | Hold right side |
| Draft a card | Click or press 1/2/3 | Tap a card |
| Pause | Esc or P | ❚❚ button |

- Every 15 seconds the fight pauses for a **tactical draft**: pick 1 of 3 cards
  (Rapid Trigger, Triple Tap, Piercing Rounds, Core Magnet, Overclock, Second Wind).
- Four target tiers: Grunt, Runner, Tank, and the golden Core.
- Getting rammed never ends the run — it breaks your combo and grants a brief shield.
  Booth players always finish their 90 seconds.
- Score = eliminations × combo multiplier + pickups + an accuracy bonus at the end.
- Rank ladder: Warm-Up → Rookie → Rising Star → Sharpshooter → Ace → Clutch God.

## Booth-ready by design

- **Complete loop in 90s**: menu → run → drafts → final score → leaderboard → reset.
- **Daily seed**: deterministic spawns and drafts, identical for every player that day.
- **Offline PWA**: installable, service-worker cached, no booth Wi-Fi required.
- **Zero build step**: vanilla HTML/CSS/JS canvas, runs on any booth laptop or tablet.
- **Local leaderboard**: top 10 tags persist on the device between players.

## Run it

```bash
npm run serve        # http://localhost:8080
npm test             # pure-logic unit tests (node:test)
```

Or open the deployed link and press **START RUN**.

## Built with JetBrains

Developed with JetBrains tooling (WebStorm + Junie AI coding agent).
The full workflow story, prompts, and screenshots live in [AI_SHOWCASE.md](AI_SHOWCASE.md).

## Project layout

```
index.html            screens + HUD
styles.css            esports arena UI
src/logic.js          pure, unit-tested game logic (seed, draft, scoring)
src/game.js           canvas engine, input, rendering
tests/logic.test.mjs  node:test suite
sw.js                 offline cache
.junie/guidelines.md  Junie agent guidelines for this repo
```

## License

MIT — see [LICENSE](LICENSE). Original names, artwork, and presentation throughout.
