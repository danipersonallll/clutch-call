import {
  GAME_SECONDS, CARD_EVERY_SECONDS, createRng, dailySeed,
  draftCards, killScore, accuracyBonus, rankForScore, insertScore, escapeHtml, sanitizeBoard,
} from "./logic.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const BOARD_KEY = "clutch-call-board-v1";

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", () => {
  resize();
  if (S.player) {
    S.player.x = Math.max(S.player.r, Math.min(W - S.player.r, S.player.x));
    S.player.y = Math.max(S.player.r, Math.min(H - S.player.r, S.player.y));
  }
});
resize();

// ---------- sound ----------
let AC = null, muted = localStorage.getItem("clutch-call-muted") === "1";
function audio() {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
  } catch { AC = null; }
  return AC;
}
function tone(freq, dur, type = "square", vol = 0.05, slide = 0) {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  } catch {}
}
const sfx = {
  shoot: () => tone(880, 0.06, "square", 0.018, -520),
  kill: () => tone(520, 0.12, "triangle", 0.06, 380),
  rammed: () => tone(160, 0.25, "sawtooth", 0.09, -90),
  pickup: () => { tone(990, 0.09, "sine", 0.06); setTimeout(() => tone(1320, 0.12, "sine", 0.06), 60); },
  draft: () => { tone(660, 0.1, "triangle", 0.06); setTimeout(() => tone(880, 0.14, "triangle", 0.06), 90); },
  pick: () => tone(1180, 0.16, "triangle", 0.07, 240),
  over: () => { tone(440, 0.22, "triangle", 0.07); setTimeout(() => tone(330, 0.3, "triangle", 0.07), 200); },
};

// ---------- state ----------
const S = {
  mode: "menu", // menu | playing | draft | paused | over
  rng: createRng(dailySeed()),
  timeLeft: GAME_SECONDS,
  nextDraftAt: GAME_SECONDS - CARD_EVERY_SECONDS,
  score: 0, combo: 0, comboTimer: 0, shots: 0, hits: 0, kills: 0,
  owned: [], draftPicks: [], shake: 0, flash: 0, elapsed: 0, hp: 3, maxHp: 3,
  player: null, bullets: [], enemies: [], particles: [], pickups: [],
  spawnTimer: 0, saved: false, floaters: [], countT: 0, attract: false, duel: null, hitstop: 0, lastWholeSec: 90, comboMark: 0,
};
const keys = {};
const mouse = { x: W / 2, y: H / 3, down: false };
const touchMove = { id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
const touchAim = { id: null, x: 0, y: 0 };

function newPlayer() {
  return {
    x: W / 2, y: H / 2, r: 16, angle: -Math.PI / 2,
    speed: 300, fireRate: 6, fireCd: 0, spread: 0, pierce: false,
    magnet: false, scoreMult: 1, invuln: 0,
  };
}

function resetRun() {
  S.rng = createRng(dailySeed());
  S.timeLeft = GAME_SECONDS;
  S.nextDraftAt = GAME_SECONDS - CARD_EVERY_SECONDS;
  S.score = 0; S.combo = 0; S.comboTimer = 0;
  S.shots = 0; S.hits = 0; S.kills = 0;
  S.owned = []; S.bullets = []; S.enemies = []; S.particles = []; S.pickups = [];
  S.spawnTimer = 0; S.elapsed = 0; S.saved = false; S.hp = S.maxHp; S.floaters = []; S.lastWholeSec = GAME_SECONDS; S.comboMark = 0;
  S.player = newPlayer();
  renderTray();
}

// ---------- leaderboard ----------
function loadBoard() {
  try { return sanitizeBoard(JSON.parse(localStorage.getItem(BOARD_KEY))); }
  catch { return []; }
}
function renderBoard(el) {
  const board = loadBoard();
  el.innerHTML = board.length
    ? board.map((e, i) => `<li><span>${i + 1}. ${escapeHtml(e.name)}</span><strong>${e.score.toLocaleString()}</strong></li>`).join("")
    : `<li class="empty">No runs yet — be the first call.</li>`;
}

// ---------- flow ----------
function show(id) {
  for (const s of ["screen-menu", "screen-draft", "screen-pause", "screen-over", "screen-board"]) $(s).hidden = s !== id;
  const inGame = id === null;
  $("hud").hidden = !inGame && S.mode !== "draft" && S.mode !== "paused";
  $("card-tray").hidden = $("hud").hidden;
}
function startRun() {
  audio();
  S.attract = false;
  $("attract-label").hidden = true;
  resetRun();
  for (let i = 0; i < 4; i++) spawnEnemy();
  S.mode = "countdown";
  S.countT = 3.2;
  show(null);
  $("countdown").hidden = false;
  $("countdown").textContent = "3";
  tone(440, 0.15, "triangle", 0.07);
}
function startAttract() {
  resetRun();
  S.attract = true;
  S.timeLeft = 9999; S.nextDraftAt = -1; S.hp = S.maxHp;
  for (let i = 0; i < 6; i++) spawnEnemy();
  S.mode = "playing";
  show(null);
  $("hud").hidden = true;
  $("card-tray").hidden = true;
  $("attract-label").hidden = false;
}
function exitAttract() {
  S.attract = false;
  $("attract-label").hidden = true;
  S.mode = "menu"; S.enemies = []; S.bullets = []; S.particles = []; S.pickups = []; S.floaters = [];
  renderBoard($("menu-board"));
  show("screen-menu");
  idleSince = performance.now();
}
function openDraft() {
  S.mode = "draft";
  S.draftPicks = draftCards(S.rng, S.owned);
  $("draft-cards").innerHTML = S.draftPicks.map((c, i) => `
    <button class="card" data-i="${i}">
      <span class="icon">${c.icon}</span>
      <span class="name">${c.name}</span>
      <span class="desc">${c.desc}</span>
      <span class="key">PRESS ${i + 1}</span>
    </button>`).join("");
  for (const btn of document.querySelectorAll("#draft-cards .card")) {
    btn.addEventListener("click", () => pickCard(Number(btn.dataset.i)));
  }
  show("screen-draft");
  sfx.draft();
}
function pauseRun() {
  if (S.mode !== "playing") return;
  S.mode = "paused";
  mouse.down = false;
  show("screen-pause");
}
function resumeRun() {
  if (S.mode !== "paused") return;
  S.mode = "playing";
  show(null);
}
function pickCard(i) {
  const card = S.draftPicks[i];
  if (!card || S.mode !== "draft") return;
  const p = S.player;
  if (card.id === "rapid") p.fireRate *= 1.35;
  if (card.id === "spread") p.spread += 1;
  if (card.id === "pierce") p.pierce = true;
  if (card.id === "magnet") p.magnet = true;
  if (card.id === "overclock") { p.speed *= 1.25; p.scoreMult *= 1.1; }
  if (card.id === "secondwind") { S.timeLeft += 8; S.hp = Math.min(S.maxHp, S.hp + 1); }
  if (card.id === "nova") {
    let gained = 0;
    for (const e of S.enemies) {
      gained += killScore(e.tier, S.combo);
      burst(e.x, e.y, TIERS[e.tier].color, 16);
      S.kills += 1;
    }
    S.enemies = [];
    S.score += Math.round(gained * p.scoreMult);
    S.shake = 14; S.flash = 0.3;
    announce("NOVA!");
    S.hitstop = Math.max(S.hitstop, 0.09);
    tone(140, 0.5, "sawtooth", 0.12, -80);
  }
  if (card.id !== "secondwind" && card.id !== "nova") S.owned.push(card.id);
  renderTray();
  sfx.pick();
  S.mode = "playing";
  show(null);
}
function renderTray() {
  $("card-tray").innerHTML = S.owned.map((id) => `<span class="chip">${id.toUpperCase()}</span>`).join("");
}
function endRun(reason = "time") {
  S.mode = "over";
  const bonus = accuracyBonus(S.shots, S.hits);
  S.score += bonus;
  const acc = S.shots ? Math.round((S.hits / S.shots) * 100) : 0;
  if (S.duel && S.duel.turn === 1) {
    S.duel.p1 = S.score;
    $("over-eyebrow").textContent = `PLAYER 1 — ${S.score.toLocaleString()} · PLAYER 2, YOUR TURN`;
    $("btn-again").textContent = "⚔ PLAYER 2 START";
  } else if (S.duel && S.duel.turn === 2) {
    const p1 = S.duel.p1, p2 = S.score;
    $("over-eyebrow").textContent = p1 === p2 ? `DRAW ${p1.toLocaleString()} — ${p2.toLocaleString()}` :
      `${p1 > p2 ? "PLAYER 1" : "PLAYER 2"} WINS ${Math.max(p1, p2).toLocaleString()} — ${Math.min(p1, p2).toLocaleString()}`;
    $("btn-again").textContent = "↻ PLAY AGAIN";
    S.duel = null;
  } else {
    $("over-eyebrow").textContent = reason === "hp" ? "KNOCKED OUT — FINAL CALL" : "TIME — FINAL CALL";
    $("btn-again").textContent = "↻ PLAY AGAIN";
  }
  $("over-rank").textContent = rankForScore(S.score);
  $("over-score").textContent = S.score.toLocaleString();
  $("stat-kills").textContent = S.kills;
  $("stat-acc").textContent = acc + "%";
  $("stat-survived").textContent = Math.min(GAME_SECONDS, Math.round(S.elapsed)) + "s";
  $("stat-hp").textContent = `${S.hp}/${S.maxHp}`;
  $("over-seed").textContent = `DAILY SEED ${dailySeed().toUpperCase()} · CLUTCH CALL`;
  $("save-form").hidden = false;
  renderBoard($("over-board"));
  show("screen-over");
  sfx.over();
  $("player-name").focus();
}

// ---------- spawning ----------
const TIERS = {
  grunt:  { r: 16, hp: 1, speed: 95,  color: "#ff4d6d", shape: "circle" },
  runner: { r: 12, hp: 1, speed: 175, color: "#ffc53d", shape: "tri" },
  tank:   { r: 28, hp: 6, speed: 52,  color: "#b26bff", shape: "hex" },
  core:   { r: 18, hp: 3, speed: 80,  color: "#29c7ff", shape: "diamond" },
  dasher: { r: 15, hp: 2, speed: 70,  color: "#ff7a1a", shape: "chevron" },
};
function spawnEnemy() {
  const t = S.elapsed;
  const roll = S.rng();
  let tier = "grunt";
  if (t > 25 && roll > 0.9) tier = "dasher";
  else if (t > 20 && roll > 0.92) tier = "core";
  else if (t > 12 && roll > 0.8) tier = "tank";
  else if (t > 6 && roll > 0.58) tier = "runner";
  const edge = Math.floor(S.rng() * 4);
  const m = 40;
  const pos = [
    { x: S.rng() * W, y: -m }, { x: W + m, y: S.rng() * H },
    { x: S.rng() * W, y: H + m }, { x: -m, y: S.rng() * H },
  ][edge];
  const base = TIERS[tier];
  const ramp = 1 + t / 140;
  S.enemies.push({
    ...pos, tier, r: base.r, hp: base.hp, maxHp: base.hp,
    speed: base.speed * ramp * (0.85 + S.rng() * 0.3),
    wobble: S.rng() * Math.PI * 2, hitFlash: 0, phase: "stalk", phaseT: 0.9 + S.rng() * 0.5, dashA: 0,
  });
}
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = S.rng() * Math.PI * 2, v = 60 + S.rng() * 240;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, color, r: 2 + S.rng() * 3 });
  }
}

// ---------- update ----------
function announce(text) {
  const el = $("announce");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(announce._t);
  announce._t = setTimeout(() => { el.hidden = true; }, 1400);
}
function update(dt) {
  if (S.mode === "countdown") {
    S.countT -= dt;
    const n = Math.ceil(S.countT - 0.2);
    if (n >= 1 && $("countdown").textContent !== String(n)) {
      $("countdown").textContent = String(n);
      tone(440, 0.15, "triangle", 0.07);
    }
    if (S.countT <= 0.2) {
      $("countdown").hidden = true;
      S.mode = "playing";
      announce("CLUTCH!");
      tone(880, 0.25, "triangle", 0.09);
    }
    return;
  }
  if (S.mode !== "playing") return;
  if (S.attract) {
    const p0 = S.player;
    const t = performance.now() / 1000;
    keys.w = p0.y > H / 2 + Math.sin(t * 0.9) * H * 0.28;
    keys.s = !keys.w;
    keys.a = p0.x > W / 2 + Math.cos(t * 0.7) * W * 0.3;
    keys.d = !keys.a;
    let best = null, bd = 1e9;
    for (const e of S.enemies) { const d = Math.hypot(e.x - p0.x, e.y - p0.y); if (d < bd) { bd = d; best = e; } }
    if (best) { mouse.x = best.x; mouse.y = best.y; mouse.down = true; }
    S.hp = S.maxHp;
  }
  const p = S.player;
  S.elapsed += dt;
  S.timeLeft -= dt;
  const whole = Math.ceil(S.timeLeft);
  if (!S.attract && whole !== S.lastWholeSec) {
    S.lastWholeSec = whole;
    if (whole <= 10 && whole > 0) tone(990, 0.09, "square", 0.045);
  }
  if (S.timeLeft <= S.nextDraftAt && S.nextDraftAt > 0) {
    S.nextDraftAt -= CARD_EVERY_SECONDS;
    openDraft();
    return;
  }
  if (S.timeLeft <= 0) { S.timeLeft = 0; endRun(); return; }

  // movement
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (touchMove.id !== null) { mx = touchMove.dx; my = touchMove.dy; }
  const mag = Math.hypot(mx, my) || 1;
  p.x = Math.max(p.r, Math.min(W - p.r, p.x + (mx / mag) * p.speed * dt * (mx || my ? 1 : 0)));
  p.y = Math.max(p.r, Math.min(H - p.r, p.y + (my / mag) * p.speed * dt * (mx || my ? 1 : 0)));
  p.invuln = Math.max(0, p.invuln - dt);
  if ((mx || my) && S.rng() > 0.35) {
    const tx = mx / mag, ty = my / mag;
    S.particles.push({ x: p.x - tx * 16, y: p.y - ty * 16, vx: -tx * 40, vy: -ty * 40, life: 0.32, color: "#29c7ff" });
  }

  // aim + fire
  const aiming = touchAim.id !== null;
  const ax = aiming ? touchAim.x : mouse.x;
  const ay = aiming ? touchAim.y : mouse.y;
  p.angle = Math.atan2(ay - p.y, ax - p.x);
  p.fireCd -= dt;
  if ((mouse.down || aiming || keys[" "]) && p.fireCd <= 0) {
    p.fireCd = 1 / p.fireRate;
    const angles = [0];
    for (let i = 1; i <= p.spread; i++) angles.push(i * 0.13, -i * 0.13);
    for (const off of angles) {
      S.bullets.push({
        x: p.x + Math.cos(p.angle + off) * 20, y: p.y + Math.sin(p.angle + off) * 20,
        vx: Math.cos(p.angle + off) * 720, vy: Math.sin(p.angle + off) * 720,
        life: 0.9, pierce: p.pierce, hitSet: new Set(),
      });
    }
    S.shots += angles.length;
    sfx.shoot();
  }

  // combo decay
  S.comboTimer -= dt;
  if (S.comboTimer <= 0) { S.combo = 0; S.comboMark = 0; }

  // spawn curve: faster as the clock runs down
  S.spawnTimer -= dt;
  const interval = Math.max(0.3, 0.82 - S.elapsed * 0.006);
  if (S.spawnTimer <= 0 && S.enemies.length < 46) {
    S.spawnTimer = interval;
    spawnEnemy();
    if (S.elapsed > 35 && S.rng() > 0.5) spawnEnemy();
  }

  // enemies chase player
  for (const e of S.enemies) {
    e.wobble += dt * 3;
    if (e.tier === "dasher") {
      e.phaseT -= dt;
      if (e.phase === "stalk") {
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        e.x += Math.cos(a) * e.speed * dt;
        e.y += Math.sin(a) * e.speed * dt;
        if (e.phaseT <= 0) { e.phase = "telegraph"; e.phaseT = 0.55; e.dashA = a; }
      } else if (e.phase === "telegraph") {
        e.dashA = Math.atan2(p.y - e.y, p.x - e.x);
        if (e.phaseT <= 0) { e.phase = "dash"; e.phaseT = 0.45; tone(300, 0.18, "sawtooth", 0.05, 500); }
      } else if (e.phase === "dash") {
        e.x += Math.cos(e.dashA) * 540 * dt;
        e.y += Math.sin(e.dashA) * 540 * dt;
        if (e.phaseT <= 0) { e.phase = "stalk"; e.phaseT = 1.1; }
      }
    } else {
      const a = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(e.wobble) * 0.22;
      e.x += Math.cos(a) * e.speed * dt;
      e.y += Math.sin(a) * e.speed * dt;
    }
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    if (p.invuln <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r) {
      // rammed: lose 1 HP, combo breaks, brief shield, enemy pops
      S.combo = 0; p.invuln = 1.2; S.shake = 9; S.flash = 0.25;
      S.hp -= 1;
      sfx.rammed();
      burst(e.x, e.y, "#ffffff", 18);
      e.hp = 0; e.rammed = true;
      if (S.hp <= 0) { S.hp = 0; endRun("hp"); return; }
    }
  }

  // bullets
  for (const b of S.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    for (const e of S.enemies) {
      if (e.hp <= 0 || b.hitSet.has(e)) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 4) {
        b.hitSet.add(e);
        e.hp -= 1; e.hitFlash = 1; S.hits += 1;
        burst(b.x, b.y, TIERS[e.tier].color, 5);
        if (!b.pierce) { b.life = 0; break; }
      }
    }
  }
  S.bullets = S.bullets.filter((b) => b.life > 0 && b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30);

  // deaths
  for (const e of S.enemies) {
    if (e.hp <= 0 && !e.rammed) {
      S.kills += 1; S.combo += 1; S.comboTimer = 2.5;
      sfx.kill();
      if (e.tier === "tank" || e.tier === "core" || e.tier === "dasher") S.hitstop = Math.max(S.hitstop, 0.045);
      const gained = Math.round(killScore(e.tier, S.combo) * p.scoreMult);
      S.score += gained;
      S.floaters.push({ x: e.x, y: e.y - 14, text: "+" + gained, life: 0.8 });
      const mark = S.combo >= 20 ? 20 : S.combo >= 12 ? 12 : S.combo >= 7 ? 7 : S.combo >= 4 ? 4 : 0;
      if (mark > S.comboMark) {
        S.comboMark = mark;
        announce(mark >= 20 ? "CLUTCH GOD MODE!" : mark >= 12 ? "RAMPAGE!" : mark >= 7 ? "ON FIRE!" : "COMBO ×" + mark);
      }
      burst(e.x, e.y, TIERS[e.tier].color, e.tier === "tank" ? 30 : 14);
      if (e.tier === "core" || S.rng() > 0.86) {
        S.pickups.push({ x: e.x, y: e.y, r: 9, life: 6, vx: 0, vy: 0 });
      }
    }
  }
  S.enemies = S.enemies.filter((e) => e.hp > 0);

  // pickups
  for (const pk of S.pickups) {
    pk.life -= dt;
    const d = Math.hypot(p.x - pk.x, p.y - pk.y);
    if (p.magnet && d < 220) { pk.x += ((p.x - pk.x) / d) * 340 * dt; pk.y += ((p.y - pk.y) / d) * 340 * dt; }
    if (d < p.r + pk.r + 4) {
      pk.life = 0; S.comboTimer = 2.5;
      if (S.hp < S.maxHp && S.rng() > 0.55) S.hp += 1; else S.score += 250;
      sfx.pickup();
      burst(pk.x, pk.y, "#2ee66b", 10);
    }
  }
  S.pickups = S.pickups.filter((pk) => pk.life > 0);

  for (const f of S.floaters) { f.y -= 46 * dt; f.life -= dt; }
  S.floaters = S.floaters.filter((f) => f.life > 0);
  for (const pt of S.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  S.particles = S.particles.filter((pt) => pt.life > 0);
  S.shake = Math.max(0, S.shake - dt * 26);
  S.flash = Math.max(0, S.flash - dt);

  // HUD
  $("hud-score").textContent = S.score.toLocaleString();
  const tEl = $("hud-time");
  tEl.textContent = Math.ceil(S.timeLeft);
  tEl.classList.toggle("low", S.timeLeft <= 10);
  $("hud-hp").textContent = "♥".repeat(S.hp) + "♡".repeat(S.maxHp - S.hp);
  $("hud-hp").style.color = S.hp === 1 ? "#ff4d6d" : "";
  $("hud-combo").textContent = "×" + (1 + Math.min(S.combo, 20) * 0.1).toFixed(1);
}

// ---------- draw ----------
function drawShape(e) {
  const c = e.hitFlash > 0 ? "#ffffff" : TIERS[e.tier].color;
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  const { x, y, r } = e;
  ctx.beginPath();
  if (TIERS[e.tier].shape === "circle") ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (TIERS[e.tier].shape === "tri") {
    const a = Math.atan2(S.player.y - y, S.player.x - x);
    for (let i = 0; i < 3; i++) {
      const ang = a + (i * Math.PI * 2) / 3;
      const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (TIERS[e.tier].shape === "hex") {
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + S.elapsed * 0.6;
      const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (TIERS[e.tier].shape === "chevron") {
    const a = e.phase === "dash" || e.phase === "telegraph" ? e.dashA : Math.atan2(S.player.y - y, S.player.x - x);
    const flash = e.phase === "telegraph" && Math.floor(performance.now() / 90) % 2 === 0;
    if (e.phase === "telegraph") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,122,26,.5)"; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(e.dashA) * 260, y + Math.sin(e.dashA) * 260); ctx.stroke();
      ctx.restore();
      ctx.beginPath();
    }
    ctx.fillStyle = flash ? "#ffffff" : c;
    for (const [ox, oy] of [[1.3, 0], [-0.5, 0.95], [-0.1, 0], [-0.5, -0.95]]) {
      const px = x + (ox * Math.cos(a) - oy * Math.sin(a)) * r;
      const py = y + (ox * Math.sin(a) + oy * Math.cos(a)) * r;
      ox === 1.3 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath();
  }
  ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
  if (e.maxHp > 1) {
    ctx.fillStyle = "rgba(255,255,255,.25)";
    ctx.fillRect(x - r, y - r - 10, r * 2, 4);
    ctx.fillStyle = c;
    ctx.fillRect(x - r, y - r - 10, (r * 2 * e.hp) / e.maxHp, 4);
  }
}

function draw() {
  ctx.fillStyle = "#06182e";
  ctx.fillRect(0, 0, W, H);
  // arena grid
  ctx.strokeStyle = "rgba(41,199,255,.09)";
  ctx.lineWidth = 1;
  const grid = 56;
  for (let x = grid; x < W; x += grid) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = grid; y < H; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // center ring
  ctx.strokeStyle = "rgba(41,199,255,.22)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.21, 0, Math.PI * 2); ctx.stroke();

  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);

  for (const pk of S.pickups) {
    // emerald cross — never confused with the yellow Runner
    const pr = pk.r + Math.sin(S.elapsed * 8) * 2;
    ctx.fillStyle = "#2ee66b";
    ctx.beginPath();
    ctx.moveTo(pk.x - pr * 0.38, pk.y - pr); ctx.lineTo(pk.x + pr * 0.38, pk.y - pr);
    ctx.lineTo(pk.x + pr * 0.38, pk.y - pr * 0.38); ctx.lineTo(pk.x + pr, pk.y - pr * 0.38);
    ctx.lineTo(pk.x + pr, pk.y + pr * 0.38); ctx.lineTo(pk.x + pr * 0.38, pk.y + pr * 0.38);
    ctx.lineTo(pk.x + pr * 0.38, pk.y + pr); ctx.lineTo(pk.x - pr * 0.38, pk.y + pr);
    ctx.lineTo(pk.x - pr * 0.38, pk.y + pr * 0.38); ctx.lineTo(pk.x - pr, pk.y + pr * 0.38);
    ctx.lineTo(pk.x - pr, pk.y - pr * 0.38); ctx.lineTo(pk.x - pr * 0.38, pk.y - pr * 0.38);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(46,230,107,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pk.x, pk.y, pr + 6, 0, Math.PI * 2); ctx.stroke();
  }
  for (const e of S.enemies) drawShape(e);

  ctx.fillStyle = "#bfe9ff";
  for (const b of S.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }

  for (const pt of S.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (S.player && S.mode !== "menu") {
    const p = S.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (p.invuln > 0 && Math.floor(S.elapsed * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#29c7ff";
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(-14, 13); ctx.lineTo(-7, 0); ctx.lineTo(-14, -13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(4, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.invuln > 0) {
      ctx.strokeStyle = "rgba(41,199,255,.6)";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();

  ctx.font = "900 17px " + getComputedStyle(document.body).fontFamily;
  ctx.textAlign = "center";
  for (const f of S.floaters) {
    ctx.globalAlpha = Math.max(0, f.life * 1.6);
    ctx.fillStyle = "#ffc53d";
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (S.mode === "playing" && S.hp === 1 && !S.attract) {
    const pulse = 0.16 + Math.sin(performance.now() / 160) * 0.08;
    const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
    grad.addColorStop(0, "rgba(255,77,109,0)");
    grad.addColorStop(1, `rgba(255,77,109,${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
  if (S.flash > 0) {
    ctx.fillStyle = `rgba(255,77,109,${S.flash * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }
  // touch stick
  if (touchMove.id !== null) {
    ctx.strokeStyle = "rgba(41,199,255,.7)";
    ctx.beginPath(); ctx.arc(touchMove.sx, touchMove.sy, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(41,199,255,.8)";
    ctx.beginPath(); ctx.arc(touchMove.sx + touchMove.dx * 34, touchMove.sy + touchMove.dy * 34, 18, 0, Math.PI * 2); ctx.fill();
  }
}

let last = performance.now();
let idleSince = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (S.mode === "menu" && performance.now() - idleSince > 8000) startAttract();
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- input ----------
window.addEventListener("keydown", (e) => {
  if (e.target && e.target.tagName === "INPUT") return;
  idleSince = performance.now();
  if (S.attract) { exitAttract(); return; }
  if (e.key === " " && S.mode === "playing") e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  if (S.mode === "draft" && ["1", "2", "3"].includes(e.key)) pickCard(Number(e.key) - 1);
  if (S.mode === "menu" && (e.key === "Enter" || e.key === " ")) startRun();
  if (e.key.toLowerCase() === "m") {
    muted = !muted;
    localStorage.setItem("clutch-call-muted", muted ? "1" : "0");
    $("btn-mute").textContent = muted ? "🔇" : "🔊";
  }
  if ((e.key === "Escape" || e.key.toLowerCase() === "p") && (S.mode === "playing" || S.mode === "paused")) {
    S.mode === "playing" ? pauseRun() : resumeRun();
  }
});
window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
window.addEventListener("blur", () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  mouse.down = false;
});
canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener("mousedown", (e) => { idleSince = performance.now(); if (S.attract) { exitAttract(); return; } mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener("mouseup", () => { mouse.down = false; });

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  idleSince = performance.now();
  if (S.attract) { exitAttract(); return; }
  for (const t of e.changedTouches) {
    if (t.clientX < W / 2 && touchMove.id === null) {
      touchMove.id = t.identifier; touchMove.sx = t.clientX; touchMove.sy = t.clientY;
      touchMove.dx = 0; touchMove.dy = 0;
    } else if (touchAim.id === null) {
      touchAim.id = t.identifier; touchAim.x = t.clientX; touchAim.y = t.clientY;
    }
  }
}, { passive: false });
canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === touchMove.id) {
      const dx = (t.clientX - touchMove.sx) / 46, dy = (t.clientY - touchMove.sy) / 46;
      const m = Math.hypot(dx, dy);
      touchMove.dx = m > 1 ? dx / m : dx;
      touchMove.dy = m > 1 ? dy / m : dy;
    }
    if (t.identifier === touchAim.id) { touchAim.x = t.clientX; touchAim.y = t.clientY; }
  }
}, { passive: false });
const endTouch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchMove.id) { touchMove.id = null; touchMove.dx = 0; touchMove.dy = 0; }
    if (t.identifier === touchAim.id) touchAim.id = null;
  }
};
canvas.addEventListener("touchend", endTouch);
canvas.addEventListener("touchcancel", endTouch);

// ---------- buttons ----------
$("btn-start").addEventListener("click", () => { S.duel = null; startRun(); });
$("btn-duel").addEventListener("click", () => { S.duel = { turn: 1, p1: null }; startRun(); });
$("btn-pause").addEventListener("click", pauseRun);
$("btn-mute").textContent = muted ? "🔇" : "🔊";
$("btn-mute").addEventListener("click", () => {
  muted = !muted;
  localStorage.setItem("clutch-call-muted", muted ? "1" : "0");
  $("btn-mute").textContent = muted ? "🔇" : "🔊";
});
$("btn-resume").addEventListener("click", resumeRun);
$("btn-restart").addEventListener("click", startRun);
$("btn-pause-menu").addEventListener("click", () => {
  S.mode = "menu"; S.enemies = []; S.bullets = []; S.particles = []; S.pickups = [];
  renderBoard($("menu-board"));
  show("screen-menu");
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseRun(); });
$("btn-again").addEventListener("click", () => {
  if (S.duel && S.duel.turn === 1 && S.duel.p1 !== null) S.duel.turn = 2;
  startRun();
});
$("btn-download").addEventListener("click", downloadScoreCard);
$("btn-menu").addEventListener("click", () => {
  idleSince = performance.now();
  S.mode = "menu"; S.enemies = []; S.bullets = []; S.particles = []; S.pickups = [];
  renderBoard($("menu-board"));
  show("screen-menu");
});
$("save-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (S.saved) return;
  const name = ($("player-name").value.trim() || "ACE").toUpperCase().slice(0, 10);
  const board = insertScore(loadBoard(), { name, score: S.score, seed: dailySeed(), date: new Date().toISOString() });
  localStorage.setItem(BOARD_KEY, JSON.stringify(board));
  S.saved = true;
  $("save-form").hidden = true;
  renderBoard($("over-board"));
});

function downloadScoreCard() {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1080;
  const x = c.getContext("2d");
  const bg = x.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, "#0e3568"); bg.addColorStop(0.55, "#081f3d"); bg.addColorStop(1, "#06182e");
  x.fillStyle = bg; x.fillRect(0, 0, 1080, 1080);
  x.strokeStyle = "#ffc53d"; x.lineWidth = 10;
  x.strokeRect(36, 36, 1008, 1008);
  x.textAlign = "center";
  x.fillStyle = "#29c7ff"; x.font = "900 44px system-ui, sans-serif";
  x.fillText("CLUTCH CALL", 540, 170);
  x.fillStyle = "#ffc53d"; x.font = "italic 900 120px system-ui, sans-serif";
  x.fillText(rankForScore(S.score), 540, 330);
  x.fillStyle = "#ffffff"; x.font = "900 210px system-ui, sans-serif";
  x.fillText(S.score.toLocaleString(), 540, 560);
  x.font = "700 46px system-ui, sans-serif"; x.fillStyle = "#bcd6f5";
  const acc = S.shots ? Math.round((S.hits / S.shots) * 100) : 0;
  x.fillText(`${S.kills} eliminations · ${acc}% accuracy`, 540, 680);
  x.fillText(`survived ${Math.min(GAME_SECONDS, Math.round(S.elapsed))}s · HP left ${S.hp}/${S.maxHp}`, 540, 750);
  x.fillStyle = "#29c7ff"; x.font = "800 38px system-ui, sans-serif";
  x.fillText(`DAILY SEED ${dailySeed().toUpperCase()}`, 540, 880);
  x.fillStyle = "#8fb8dd"; x.font = "600 34px system-ui, sans-serif";
  x.fillText("danipersonallll.github.io/clutch-call", 540, 950);
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = `clutch-call-${S.score}.png`;
  a.click();
}

// ---------- booth display (?board=1) ----------
const IS_BOARD = new URLSearchParams(location.search).has("board");
const bc = "BroadcastChannel" in window ? new BroadcastChannel("clutch-call") : null;
if (bc && !IS_BOARD) {
  setInterval(() => {
    bc.postMessage({ mode: S.mode, score: S.score, hp: S.hp, time: Math.max(0, Math.ceil(S.timeLeft)), attract: S.attract });
  }, 400);
}
function renderBoothBoard(now) {
  const board = loadBoard();
  $("board-list").innerHTML = board.length
    ? board.map((e, i) => `<li><span>${i + 1}. ${escapeHtml(e.name)}</span><strong>${e.score.toLocaleString()}</strong></li>`).join("")
    : "<li><span>No runs yet — be the first call.</span></li>";
  $("board-seed").textContent = `DAILY SEED ${dailySeed().toUpperCase()} · SCAN THE QR AT THE BOOTH TO PLAY`;
  if (now) {
    $("board-now").textContent = now.mode === "playing" && !now.attract
      ? `NOW PLAYING — ${now.score.toLocaleString()} pts · HP ${now.hp}/3 · ${now.time}s left`
      : "Waiting for the next player…";
  }
}

// ---------- boot ----------
$("seed-label").textContent = `DAILY SEED ${dailySeed().toUpperCase()} · SAME ARENA FOR EVERYONE TODAY`;
renderBoard($("menu-board"));
S.player = newPlayer();
// QA/demo deep links: ?autostart=1 jumps into a run, ?draft=1 opens the card draft.
const params = new URLSearchParams(location.search);
if (params.has("autostart") || params.has("draft") || params.has("qa") || params.has("pause")) {
  startRun();
  if (params.has("draft")) openDraft();
  if (params.has("pause")) { for (let i = 0; i < 60 * 6; i++) update(1 / 60); pauseRun(); }
  if (params.has("qa")) {
    // Deterministic smoke run for screenshots: 14s of simulated play.
    mouse.down = true; mouse.x = W * 0.82; mouse.y = H * 0.3;
    keys.d = true;
    for (let i = 0; i < 60 * 14; i++) update(1 / 60);
    keys.d = false;
  }
}
if (IS_BOARD) {
  S.mode = "board";
  show("screen-board");
  $("hud").hidden = true;
  $("card-tray").hidden = true;
  renderBoothBoard(null);
  if (bc) bc.onmessage = (e) => renderBoothBoard(e.data);
  window.addEventListener("storage", () => renderBoothBoard(null));
  setInterval(() => renderBoothBoard(null), 5000);
}
window.__clutch = S;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
