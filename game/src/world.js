// Emberwild — world generation.
// One seeded pass grows the whole map: grass with tonal variation, a pond, and
// scattered trees, rocks and berry bushes. The same seed always grows the same
// world, so a screenshot scene can be staged exactly.

'use strict';

// Kinds of ground a tile can be.
const GROUND_GRASS = 0;
const GROUND_POND = 1;
const GROUND_SAND = 2; // shore ring around the pond

// Build a fresh world from a seed. Nodes are the gatherable things on the map;
// builds are the things the player places (campfires, walls, torches).
function buildWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const shade = new Float32Array(WORLD_W * WORLD_H);
  for (let i = 0; i < tiles.length; i++) {
    tiles[i] = GROUND_GRASS;
    shade[i] = rng();
  }

  // The pond: a blobby ellipse in the north-west quarter, ringed with sand.
  const pondCx = WORLD_W * 0.26;
  const pondCy = WORLD_H * 0.24;
  const pondRx = WORLD_W * 0.13;
  const pondRy = WORLD_H * 0.11;
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const nx = (x - pondCx) / pondRx;
      const ny = (y - pondCy) / pondRy;
      const d = nx * nx + ny * ny;
      if (d < 0.85) tiles[y * WORLD_W + x] = GROUND_POND;
      else if (d < 1.15) tiles[y * WORLD_W + x] = GROUND_SAND;
    }
  }

  const world = {
    seed: seed,
    tiles: tiles,
    shade: shade,
    trees: [],
    rocks: [],
    bushes: [],
    builds: [], // { kind: 'campfire' | 'wall' | 'torch', x, y, lit }
  };

  // Scatter nodes, keeping the spawn clearing in the middle free.
  const spawnX = WORLD_PX_W / 2;
  const spawnY = WORLD_PX_H / 2;
  function farFromSpawn(x, y, r) {
    return dist(x, y, spawnX, spawnY) > r;
  }
  function scatter(count, kind, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard++;
      const x = 40 + rng() * (WORLD_PX_W - 80);
      const y = 40 + rng() * (WORLD_PX_H - 80);
      if (!farFromSpawn(x, y, 130)) continue;
      if (groundAt(world, x, y) !== GROUND_GRASS) continue;
      let ok = true;
      for (const p of placed) {
        if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; }
      }
      if (!ok) continue;
      const node = { x: x, y: y, hp: kind === 'tree' ? TREE_HP : kind === 'rock' ? ROCK_HP : BUSH_HP, maxHp: kind === 'tree' ? TREE_HP : kind === 'rock' ? ROCK_HP : BUSH_HP, kind: kind, wobble: rng() * Math.PI * 2 };
      placed.push(node);
    }
    return placed;
  }
  world.trees = scatter(46, 'tree', 46);
  world.rocks = scatter(26, 'rock', 52);
  world.bushes = scatter(24, 'bush', 48);
  return world;
}

// Ground kind at a pixel position.
function groundAt(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return GROUND_GRASS;
  return world.tiles[ty * WORLD_W + tx];
}

// True when a pixel position can be walked on (pond water blocks movement).
function walkableAt(world, px, py) {
  if (px < 16 || py < 16 || px > WORLD_PX_W - 16 || py > WORLD_PX_H - 16) return false;
  return groundAt(world, px, py) !== GROUND_POND;
}

// True when a build may be placed at a pixel position.
function buildableAt(world, px, py) {
  if (groundAt(world, px, py) !== GROUND_GRASS) return false;
  for (const t of world.trees) if (dist(px, py, t.x, t.y) < 34) return false;
  for (const r of world.rocks) if (dist(px, py, r.x, r.y) < 34) return false;
  for (const b of world.bushes) if (dist(px, py, b.x, b.y) < 30) return false;
  for (const bd of world.builds) if (dist(px, py, bd.x, bd.y) < 40) return false;
  return true;
}

// All gatherable nodes in one list, nearest first from a point.
function nodesNear(world, x, y, range) {
  const all = [];
  for (const t of world.trees) all.push(t);
  for (const r of world.rocks) all.push(r);
  for (const b of world.bushes) all.push(b);
  const near = [];
  for (const n of all) {
    const d = dist(x, y, n.x, n.y);
    if (d <= range) near.push({ node: n, d: d });
  }
  near.sort(function (a, b) { return a.d - b.d; });
  return near;
}

// A few fresh nodes sprout each dawn so the map never runs dry.
function sproutDawnNodes(world, rng) {
  const kinds = ['tree', 'tree', 'bush', 'bush', 'rock'];
  for (const kind of kinds) {
    for (let tries = 0; tries < 20; tries++) {
      const x = 40 + rng() * (WORLD_PX_W - 80);
      const y = 40 + rng() * (WORLD_PX_H - 80);
      if (groundAt(world, x, y) !== GROUND_GRASS) continue;
      const hp = kind === 'tree' ? TREE_HP : kind === 'rock' ? ROCK_HP : BUSH_HP;
      const node = { x: x, y: y, hp: hp, maxHp: hp, kind: kind, wobble: rng() * Math.PI * 2 };
      if (kind === 'tree') world.trees.push(node);
      else if (kind === 'rock') world.rocks.push(node);
      else world.bushes.push(node);
      break;
    }
  }
}
