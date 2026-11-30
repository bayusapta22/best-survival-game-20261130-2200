// Emberwild — wolves, the night threat.
// Wolves slip in from the treeline at dusk and hunt the survivor. They will
// not step inside a campfire's light, and a swing of the hatchet drives them
// off. At dawn the survivors watch them melt back into the forest.

'use strict';

// A fresh wolf at a world position.
function newWolf(x, y) {
  return {
    x: x, y: y,
    hp: WOLF_HP,
    state: 'hunt',   // 'hunt' | 'flee' | 'circle'
    biteCooldown: 0,
    phase: Math.random() * Math.PI * 2,
    fleeX: 0, fleeY: 0,
  };
}

// How many wolves the night should hold on a given day.
function wolvesForNight(day) {
  return Math.min(2 + day, 6);
}

// Spawn the night's wolves just outside the camera's view of the player.
function spawnNightWolves(state) {
  const p = state.player;
  const want = wolvesForNight(state.day);
  const rng = mulberry32(state.world.seed + state.day * 7919);
  let guard = 0;
  while (state.wolves.length < want && guard < 40) {
    guard++;
    const a = rng() * Math.PI * 2;
    const r = 420 + rng() * 160;
    const x = clamp(p.x + Math.cos(a) * r, 30, WORLD_PX_W - 30);
    const y = clamp(p.y + Math.sin(a) * r, 30, WORLD_PX_H - 30);
    if (dist(x, y, p.x, p.y) < 380) continue;
    if (nearCampfire(state, x, y, WOLF_KEEPOUT)) continue;
    state.wolves.push(newWolf(x, y));
  }
  if (state.wolves.length > 0) Sfx.growl();
}

// Step every wolf one frame.
function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    const d = dist(w.x, w.y, p.x, p.y);
    if (w.state === 'flee') {
      const a = Math.atan2(w.fleeY, w.fleeX);
      w.x += Math.cos(a) * WOLF_FLEE_SPEED * dt;
      w.y += Math.sin(a) * WOLF_FLEE_SPEED * dt;
      if (d > 520 || w.x < 20 || w.y < 20 || w.x > WORLD_PX_W - 20 || w.y > WORLD_PX_H - 20) {
        w.state = 'gone';
      }
      continue;
    }
    // A wolf will not step inside a fire's keep-out ring: it circles instead.
    let inFire = false;
    for (const b of state.world.builds) {
      if (b.kind === 'campfire' && b.lit && dist(w.x, w.y, b.x, b.y) < WOLF_KEEPOUT) { inFire = true; break; }
    }
    if (inFire) {
      w.state = 'circle';
      const a = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.7;
      const r = WOLF_KEEPOUT + 12;
      w.x = p.x + Math.cos(a) * r;
      w.y = p.y + Math.sin(a) * r;
      continue;
    }
    w.state = 'hunt';
    if (d > 24) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      const step = WOLF_SPEED * dt;
      const nx = w.x + Math.cos(a) * step;
      const ny = w.y + Math.sin(a) * step;
      if (walkableAt(state.world, nx, w.y) && !blockedByBuild(state.world, nx, w.y)) w.x = nx;
      if (walkableAt(state.world, w.x, ny) && !blockedByBuild(state.world, w.x, ny)) w.y = ny;
    } else if (w.biteCooldown <= 0 && state.mode === 'playing') {
      w.biteCooldown = WOLF_BITE_COOLDOWN;
      p.hp = clamp(p.hp - WOLF_BITE, 0, MAX_HEALTH);
      p.hurtFlash = 0.4;
      Sfx.hurt();
      if (p.hp <= 0) {
        state.mode = 'gameover';
        state.stats.daysSurvived = state.day - 1;
        Sfx.gameover();
      }
    }
  }
  state.wolves = state.wolves.filter(function (w) { return w.state !== 'gone' && w.hp > 0; });
}

// The player's swing: drive off or kill wolves inside the arc.
function attackWolves(state) {
  const p = state.player;
  if (p.attackCooldown > 0) return 0;
  p.swing = 0.22;
  p.swingKind = 'attack';
  p.attackCooldown = 0.3;
  Sfx.swing();
  let hits = 0;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > ATTACK_RANGE + 14) continue;
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(a - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > ATTACK_ARC / 2 + 0.35) continue;
    w.hp -= 1;
    hits++;
    if (w.hp <= 0) {
      state.stats.wolvesDriven += 1;
    } else {
      w.state = 'flee';
      w.fleeX = w.x - p.x;
      w.fleeY = w.y - p.y;
      state.stats.wolvesDriven += 1;
    }
  }
  return hits;
}

// At dawn every remaining wolf flees the clearing.
function dawnWolvesFlee(state) {
  for (const w of state.wolves) {
    w.state = 'flee';
    w.fleeX = w.x - state.player.x;
    w.fleeY = w.y - state.player.y;
  }
}

// Draw one wolf: grey body, dark legs, and eyes that glow in the dark.
function drawWolf(ctx, w, camX, camY, darkness) {
  const sx = w.x - camX;
  const sy = w.y - camY;
  const run = w.state === 'flee' ? Math.sin(w.phase * 3 + performance.now() / 90) * 2 : 0;
  ctx.save();
  ctx.translate(sx, sy + run * 0.3);
  ctx.fillStyle = '#5a5a63';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -5);
  ctx.lineTo(18, -11);
  ctx.lineTo(19, -2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(15, -14);
  ctx.lineTo(18, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-13, -5);
  ctx.closePath();
  ctx.fill();
  // Eyes: faint by day, burning amber at night.
  const glow = 0.35 + darkness * 0.65;
  ctx.fillStyle = 'rgba(255,190,60,' + glow.toFixed(2) + ')';
  ctx.beginPath();
  ctx.arc(14, -7, 1.8, 0, Math.PI * 2);
  ctx.arc(17, -5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (darkness > 0.4) {
    ctx.fillStyle = 'rgba(255,190,60,0.25)';
    ctx.beginPath();
    ctx.arc(14, -7, 4, 0, Math.PI * 2);
    ctx.arc(17, -5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
