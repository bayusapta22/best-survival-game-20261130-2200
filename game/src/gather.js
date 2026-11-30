// Emberwild — gathering: chop trees, mine rocks, pick berry bushes.
// The E key (or a click near a node) works the nearest node in range. A node
// has hit points; when they run out it falls apart into the pack.

'use strict';

// Try to gather the nearest node in range. Returns what happened.
function tryGather(state) {
  const p = state.player;
  if (p.gatherCooldown > 0) return 'cooling';
  const near = nodesNear(state.world, p.x, p.y, GATHER_RANGE);
  if (near.length === 0) return 'nothing';
  const node = near[0].node;
  p.facing = Math.atan2(node.y - p.y, node.x - p.x);
  p.swing = 0.24;
  p.swingKind = 'gather';
  p.gatherCooldown = GATHER_COOLDOWN;
  node.hp -= 1;
  node.wobble = Math.random() * Math.PI * 2;
  Sfx.chop();
  if (node.hp > 0) return 'hit';
  // The node is spent: collect its yield and remove it from the world.
  const list = node.kind === 'tree' ? state.world.trees : node.kind === 'rock' ? state.world.rocks : state.world.bushes;
  const idx = list.indexOf(node);
  if (idx >= 0) list.splice(idx, 1);
  if (node.kind === 'tree') {
    state.inv.wood += TREE_YIELD_WOOD;
    state.stats.gathered += TREE_YIELD_WOOD;
  } else if (node.kind === 'rock') {
    state.inv.stone += ROCK_YIELD_STONE;
    state.stats.gathered += ROCK_YIELD_STONE;
  } else {
    state.inv.berries += BUSH_YIELD_BERRIES;
    state.inv.fiber += BUSH_YIELD_FIBER;
    state.stats.gathered += BUSH_YIELD_BERRIES + BUSH_YIELD_FIBER;
  }
  state.toast = node.kind === 'tree' ? '+' + TREE_YIELD_WOOD + ' Wood' : node.kind === 'rock' ? '+' + ROCK_YIELD_STONE + ' Stone' : '+' + BUSH_YIELD_BERRIES + ' Berries, +' + BUSH_YIELD_FIBER + ' Fiber';
  state.toastUntil = state.time + 1.6;
  Sfx.pickup();
  return 'felled';
}

// Draw one gatherable node: tree, rock or berry bush.
function drawNode(ctx, node, camX, camY) {
  const sx = node.x - camX;
  const sy = node.y - camY;
  const shake = node.hp < node.maxHp ? Math.sin(node.wobble) * 1.5 : 0;
  ctx.save();
  ctx.translate(sx + shake, sy);
  if (node.kind === 'tree') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-3, -2, 6, 14);
    ctx.fillStyle = node.hp < node.maxHp ? '#3f7a34' : '#2e6b2a';
    ctx.beginPath();
    ctx.arc(0, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a8a37';
    ctx.beginPath();
    ctx.arc(-5, -18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(6, -17, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-9, -8);
    ctx.lineTo(2, -13);
    ctx.lineTo(12, -4);
    ctx.lineTo(10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.lineTo(2, -13);
    ctx.lineTo(6, -4);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(-6, 2, 9, 0, Math.PI * 2);
    ctx.arc(6, 3, 8, 0, Math.PI * 2);
    ctx.arc(0, -5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d23c3c';
    ctx.beginPath();
    ctx.arc(-7, -2, 2.4, 0, Math.PI * 2);
    ctx.arc(4, -7, 2.4, 0, Math.PI * 2);
    ctx.arc(7, 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cracks show how close the node is to falling.
  if (node.hp < node.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const w = 16 * (1 - node.hp / node.maxHp);
    ctx.fillRect(-8, 12, w, 2);
  }
  ctx.restore();
}
