// CLUTCH CALL — pure game logic (no DOM), unit-tested in tests/logic.test.mjs

export const GAME_SECONDS = 90;
export const CARD_EVERY_SECONDS = 15;

/** Deterministic string hash (FNV-1a) -> uint32 seed. */
export function hashSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Daily seed: same arena for every booth player on the same local date. */
export function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `clutch-${y}-${m}-${d}`;
}

/** Mulberry32 PRNG — small, fast, deterministic per seed. */
export function createRng(seedString) {
  let a = hashSeed(seedString);
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CARDS = [
  { id: "rapid", name: "RAPID TRIGGER", desc: "Fire rate +35%", icon: "»" },
  { id: "spread", name: "TRIPLE TAP", desc: "+2 side bullets", icon: "∴" },
  { id: "pierce", name: "PIERCING ROUNDS", desc: "Bullets pass through targets", icon: "→" },
  { id: "magnet", name: "CORE MAGNET", desc: "Pickups fly to you", icon: "◎" },
  { id: "overclock", name: "OVERCLOCK", desc: "Move speed +25%, score +10%", icon: "⚡" },
  { id: "secondwind", name: "SECOND WIND", desc: "+8 seconds and +1 HP", icon: "↺" },
  { id: "nova", name: "NOVA BOMB", desc: "Clear every enemy on screen now", icon: "✸" },
];

/** Pick 3 distinct cards for a draft, deterministic from the run RNG. */
export function draftCards(rng, owned = []) {
  const pool = CARDS.filter((c) => c.id === "secondwind" || c.id === "nova" || !owned.includes(c.id));
  const picks = [];
  const copy = [...pool];
  while (picks.length < 3 && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    picks.push(copy.splice(idx, 1)[0]);
  }
  return picks;
}

/** Score for a kill: base by target tier, combo multiplier, accuracy bonus at end. */
export function killScore(tier, combo) {
  const base = { grunt: 100, runner: 150, tank: 300, core: 500, dasher: 250 }[tier] ?? 100;
  const mult = 1 + Math.min(combo, 20) * 0.1;
  return Math.round(base * mult);
}

export function accuracyBonus(shots, hits) {
  if (shots === 0) return 0;
  const acc = hits / shots;
  if (acc >= 0.9) return 1500;
  if (acc >= 0.75) return 1000;
  if (acc >= 0.6) return 500;
  if (acc >= 0.45) return 250;
  return 0;
}

export function rankForScore(score) {
  if (score >= 25000) return "CLUTCH GOD";
  if (score >= 18000) return "ACE";
  if (score >= 12000) return "SHARPSHOOTER";
  if (score >= 7000) return "RISING STAR";
  if (score >= 3000) return "ROOKIE";
  return "WARM-UP";
}

/** Insert a score into a leaderboard list, keep top 10, return new list. */
export function insertScore(board, entry) {
  return [...board, entry].sort((a, b) => b.score - a.score).slice(0, 10);
}

/** Escape user text before it goes into leaderboard HTML. */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/** Keep only well-formed leaderboard entries (guards corrupt localStorage). */
export function sanitizeBoard(board) {
  if (!Array.isArray(board)) return [];
  return board
    .filter((e) => e && typeof e.name === "string" && Number.isFinite(e.score))
    .map((e) => ({ name: e.name.slice(0, 10), score: Math.max(0, Math.floor(e.score)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}
