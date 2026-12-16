import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRng, dailySeed, draftCards, killScore,
  accuracyBonus, rankForScore, insertScore, escapeHtml, sanitizeBoard, GAME_SECONDS,
} from "../src/logic.js";

test("daily seed is stable within a day and changes across days", () => {
  assert.equal(dailySeed(new Date(2026, 11, 15, 9, 0)), "clutch-2026-12-15");
  assert.equal(dailySeed(new Date(2026, 11, 15, 23, 59)), "clutch-2026-12-15");
  assert.notEqual(dailySeed(new Date(2026, 11, 16)), "clutch-2026-12-15");
});

test("rng is deterministic for the same seed", () => {
  const a = createRng("clutch-2026-12-15");
  const b = createRng("clutch-2026-12-15");
  const seqA = [a(), a(), a()];
  const seqB = [b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((v) => v >= 0 && v < 1));
});

test("card draft offers 3 distinct cards and skips owned uniques", () => {
  const rng = createRng("draft-test");
  const picks = draftCards(rng, ["rapid", "spread"]);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map((p) => p.id)).size, 3);
  assert.ok(!picks.some((p) => p.id === "rapid" || p.id === "spread"));
});

test("kill score scales with tier and combo, capped", () => {
  assert.equal(killScore("grunt", 0), 100);
  assert.equal(killScore("tank", 10), 600);
  assert.equal(killScore("core", 99), 1500); // combo cap 20 -> x3
});

test("accuracy bonus tiers", () => {
  assert.equal(accuracyBonus(0, 0), 0);
  assert.equal(accuracyBonus(100, 92), 1500);
  assert.equal(accuracyBonus(100, 50), 250);
  assert.equal(accuracyBonus(100, 10), 0);
});

test("rank ladder", () => {
  assert.equal(rankForScore(26000), "CLUTCH GOD");
  assert.equal(rankForScore(7500), "RISING STAR");
  assert.equal(rankForScore(100), "WARM-UP");
});

test("leaderboard keeps top 10 sorted", () => {
  let board = [];
  for (let i = 0; i < 12; i++) board = insertScore(board, { name: "P" + i, score: i * 100 });
  assert.equal(board.length, 10);
  assert.equal(board[0].score, 1100);
  assert.equal(board[9].score, 200);
});

test("booth session length is 90 seconds", () => {
  assert.equal(GAME_SECONDS, 90);
});

test("leaderboard names are escaped", () => {
  assert.equal(escapeHtml('<svg onload="x">'), "&lt;svg onload=&quot;x&quot;&gt;");
});

test("corrupt leaderboard data is sanitized", () => {
  assert.deepEqual(sanitizeBoard("nope"), []);
  assert.deepEqual(
    sanitizeBoard([{ name: "ACE", score: 500 }, { name: 3, score: 9 }, null, { name: "B", score: "x" }]),
    [{ name: "ACE", score: 500 }],
  );
});
