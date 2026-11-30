// Emberwild — the survivor.
// Movement with collision, hunger and health, and the original canvas sprite:
// a hooded wanderer in a rust-red cloak with a satchel, drawn as simple shapes.

'use strict';

// A fresh player standing at the map's centre clearing.
function newPlayer() {
  return {
    x: WORLD_PX_W / 2,
    y: WORLD_PX_H / 2,
    hp: MAX_HEALTH,
    hunger: MAX_HUNGER,
    facing: 0,        // radians the character looks towards
    moving: false,
    walkPhase: 0,     // animates the stride
    swing: 0,         // seconds left of the attack/gather swing
    swingKind: '',    // 'gather' | 'attack'
    hurtFlash: 0,     // seconds left of the red flash after a bite
    gatherCooldown: 0,
    attackCooldown: 0,
  };
}

// Step the player one frame: move, collide, drain hunger, heal or starve.
function updatePlayer(state, dt) {
  const p = state.player;
  const mv = moveVector();
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.facing = Math.atan2(mv.y, mv.x);
    p.walkPhase += dt * 9;
    const nx = p.x + mv.x * PLAYER_SPEED * dt;
    const ny = p.y + mv.y * PLAYER_SPEED * dt;
    if (walkableAt(state.world, nx, p.y) && !blockedByBuild(state.world, nx, p.y)) p.x = nx;
    if (walkableAt(state.world, p.x, ny) && !blockedByBuild(state.world, p.x, ny)) p.y = ny;
  }
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.gatherCooldown > 0) p.gatherCooldown -= dt;
  if (p.attackCooldown > 0) p.attackCooldown -= dt;

  // Hunger drains faster in the dark; a campfire nearby halves the drain.
  const night = isNight(state.clock);
  let drain = night ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY;
  if (nearCampfire(state, p.x, p.y, CAMPFIRE_LIGHT + 30)) drain *= 0.5;
  p.hunger = clamp(p.hunger - drain * dt, 0, MAX_HUNGER);

  if (p.hunger <= 0) {
    p.hp = clamp(p.hp - STARVE_DPS * dt, 0, MAX_HEALTH);
  } else if (p.hunger > REGEN_HUNGER_ABOVE && p.hp > 0) {
    p.hp = clamp(p.hp + REGEN_DPS * dt, 0, MAX_HEALTH);
  }
  if (p.hp <= 0 && state.mode === 'playing') {
    state.mode = 'gameover';
    state.stats.daysSurvived = state.day - 1;
    Sfx.gameover();
  }
}

// True when a wall build blocks a pixel position.
function blockedByBuild(world, px, py) {
  for (const b of world.builds) {
    if (b.kind !== 'wall') continue;
    if (Math.abs(px - b.x) < 22 && Math.abs(py - b.y) < 22) return true;
  }
  return false;
}

// Eat one raw berry from the pack.
function eatBerry(state) {
  const p = state.player;
  if (state.inv.berries <= 0) return false;
  if (p.hunger >= MAX_HUNGER) return false;
  state.inv.berries -= 1;
  p.hunger = clamp(p.hunger + BERRY_HUNGER, 0, MAX_HUNGER);
  Sfx.eat();
  return true;
}

// Cook one berry into a hearty meal at a nearby lit campfire.
function cookMeal(state) {
  const p = state.player;
  if (state.inv.berries <= 0) return 'no-berries';
  if (!nearCampfire(state, p.x, p.y, COOK_RANGE)) return 'no-fire';
  state.inv.berries -= 1;
  p.hunger = clamp(p.hunger + MEAL_HUNGER, 0, MAX_HUNGER);
  Sfx.cook();
  return 'cooked';
}

// Draw the survivor at world position (x, y), facing `facing`.
function drawPlayer(ctx, p, camX, camY) {
  const sx = p.x - camX;
  const sy = p.y - camY;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak: a rust-red rounded body.
  ctx.fillStyle = p.hurtFlash > 0 ? '#e05656' : '#b4442e';
  ctx.beginPath();
  ctx.moveTo(-9, 10);
  ctx.quadraticCurveTo(-12, -4, -6, -8);
  ctx.quadraticCurveTo(0, -12, 6, -8);
  ctx.quadraticCurveTo(12, -4, 9, 10);
  ctx.quadraticCurveTo(0, 14, -9, 10);
  ctx.fill();

  // Hood and face.
  ctx.fillStyle = '#8f3520';
  ctx.beginPath();
  ctx.arc(0, -9, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(Math.cos(p.facing) * 2, -9 + Math.sin(p.facing) * 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Satchel strap.
  ctx.strokeStyle = '#5d2f1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -4);
  ctx.lineTo(7, 6);
  ctx.stroke();

  // Swinging arm with a hatchet while gathering or attacking.
  if (p.swing > 0) {
    const a = p.facing + (p.swing > 0.12 ? -0.9 : 0.7);
    const hx = Math.cos(a) * 16;
    const hy = Math.sin(a) * 16 - 4;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
