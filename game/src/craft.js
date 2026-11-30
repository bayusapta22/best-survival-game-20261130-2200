// Emberwild — crafting and building.
// Fire and light are the answer to the night: a torch for a small light, a
// campfire for a wide one that wolves will not enter, and a wooden wall that
// blocks them outright. The C key opens the craft menu; 1/2/3 pick a recipe.

'use strict';

// The three recipes, in menu order.
const RECIPES = [
  { key: '1', id: 'torch', name: 'Torch', cost: TORCH_COST, blurb: 'A small light to carry. +1 Torch.' },
  { key: '2', id: 'campfire', name: 'Campfire kit', cost: CAMPFIRE_COST, blurb: 'Light it where you stand. Wolves keep their distance.' },
  { key: '3', id: 'wall', name: 'Wooden Wall', cost: WALL_COST, blurb: 'Raised at once in front of you. Blocks wolves.' },
];

// True when the pack holds every item a cost asks for.
function canAfford(inv, cost) {
  for (const item in cost) {
    if ((inv[item] || 0) < cost[item]) return false;
  }
  return true;
}

// Pay a cost out of the pack.
function payCost(inv, cost) {
  for (const item in cost) inv[item] -= cost[item];
}

// Find a buildable spot at (wx, wy) or near it: the target first, then a ring
// of offsets, so a click beside a tree or a rock still finds open ground.
function findBuildSpot(world, wx, wy) {
  if (buildableAt(world, wx, wy)) return { x: wx, y: wy };
  const offsets = [24, 48];
  for (const r of offsets) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = wx + Math.cos(a) * r;
      const y = wy + Math.sin(a) * r;
      if (buildableAt(world, x, y)) return { x: x, y: y };
    }
  }
  return null;
}

// Craft one recipe. Torch and campfire go into the pack; a wall is raised at once.
function craftRecipe(state, recipeId) {
  const recipe = RECIPES.find(function (r) { return r.id === recipeId; });
  if (!recipe) return 'no-recipe';
  if (!canAfford(state.inv, recipe.cost)) return 'too-poor';
  if (recipeId === 'wall') {
    const p = state.player;
    const spot = findBuildSpot(state.world, p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40);
    if (!spot) return 'no-room';
    payCost(state.inv, recipe.cost);
    state.world.builds.push({ kind: 'wall', x: spot.x, y: spot.y, lit: false });
    state.stats.built += 1;
    Sfx.build();
    return 'built-wall';
  }
  payCost(state.inv, recipe.cost);
  state.inv[recipeId] += 1;
  state.stats.built += 1;
  Sfx.build();
  return 'crafted';
}

// Place a torch or campfire kit from the pack at a world position.
function placeKit(state, kind, wx, wy) {
  const p = state.player;
  if ((state.inv[kind] || 0) <= 0) return 'none-held';
  if (dist(p.x, p.y, wx, wy) > PLACE_RANGE) return 'too-far';
  const spot = findBuildSpot(state.world, wx, wy);
  if (!spot) return 'no-room';
  state.inv[kind] -= 1;
  state.world.builds.push({ kind: kind, x: spot.x, y: spot.y, lit: true });
  state.stats.built += 1;
  Sfx.build();
  return 'placed';
}

// True when a lit campfire stands within range of a point.
function nearCampfire(state, x, y, range) {
  for (const b of state.world.builds) {
    if (b.kind === 'campfire' && b.lit && dist(x, y, b.x, b.y) <= range) return true;
  }
  return false;
}

// Every light source the night renderer needs: player, fires and torches.
function lightSources(state) {
  const lights = [{ x: state.player.x, y: state.player.y, r: PLAYER_LIGHT }];
  for (const b of state.world.builds) {
    if (b.kind === 'campfire' && b.lit) lights.push({ x: b.x, y: b.y, r: CAMPFIRE_LIGHT });
    if (b.kind === 'torch' && b.lit) lights.push({ x: b.x, y: b.y, r: TORCH_LIGHT });
  }
  return lights;
}

// Draw one build: campfire, wall or torch.
function drawBuild(ctx, b, camX, camY, time) {
  const sx = b.x - camX;
  const sy = b.y - camY;
  ctx.save();
  ctx.translate(sx, sy);
  if (b.kind === 'wall') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-16, -12, 32, 24);
    ctx.fillStyle = '#8f6238';
    ctx.fillRect(-16, -12, 32, 5);
    ctx.fillRect(-16, -2, 32, 3);
    ctx.fillRect(-16, 7, 32, 3);
    ctx.strokeStyle = '#5d3d1e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-16, -12, 32, 24);
  } else if (b.kind === 'torch') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-2, -4, 4, 14);
    const fl = 4 + Math.sin(time * 9 + b.x) * 1.5;
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.ellipse(0, -8, 3.5, fl + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.ellipse(0, -7, 1.8, fl * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Campfire: stone ring, crossed logs, live flame.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 13, Math.sin(a) * 9, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, 5);
    ctx.lineTo(9, -5);
    ctx.moveTo(9, 5);
    ctx.lineTo(-9, -5);
    ctx.stroke();
    const fl = 9 + Math.sin(time * 8 + b.y) * 2.5;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(0, -fl - 4);
    ctx.quadraticCurveTo(7, -2, 4, 4);
    ctx.quadraticCurveTo(0, 8, -4, 4);
    ctx.quadraticCurveTo(-7, -2, 0, -fl - 4);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(0, -fl * 0.55);
    ctx.quadraticCurveTo(4, -1, 2, 3);
    ctx.quadraticCurveTo(0, 5, -2, 3);
    ctx.quadraticCurveTo(-4, -1, 0, -fl * 0.55);
    ctx.fill();
  }
  ctx.restore();
}
