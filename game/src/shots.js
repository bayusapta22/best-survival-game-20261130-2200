// Emberwild — staged screenshot scenes.
// ?shot=start | day | night | dawn&seed=1 puts the game into a fixed, readable
// scene for the entry's screenshots. Every placement is literal, never random,
// so the same URL always renders the same frame.

'use strict';

// Read the ?shot= name from the page URL, or '' when absent.
function shotFromUrl() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('shot') || '';
  } catch (e) {
    return '';
  }
}

// Stage a scene on a fresh state. Returns true when a shot was staged.
function applyShot(state, name) {
  const world = state.world;
  const p = state.player;
  if (name === 'start') {
    // Title screen over the day world.
    state.mode = 'title';
    state.clock = 0.18;
    state.day = 1;
    p.x = WORLD_PX_W / 2;
    p.y = WORLD_PX_H / 2;
    state.inv = { wood: 2, stone: 1, berries: 3, fiber: 1, torch: 0, campfire: 0 };
    return true;
  }
  if (name === 'day') {
    // Mid-day gathering: the survivor mid-chop beside a tree, pack half full.
    state.mode = 'playing';
    state.clock = 0.30;
    state.day = 1;
    const tree = world.trees[0];
    p.x = tree.x + 44;
    p.y = tree.y + 8;
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.swing = 0.24;
    p.swingKind = 'gather';
    state.inv = { wood: 4, stone: 2, berries: 3, fiber: 2, torch: 1, campfire: 0 };
    state.selected = 0;
    return true;
  }
  if (name === 'night') {
    // Night: a lit campfire, the survivor inside its light, wolf eyes at the edge.
    state.mode = 'playing';
    state.clock = 0.74;
    state.day = 1;
    p.x = WORLD_PX_W / 2;
    p.y = WORLD_PX_H / 2;
    p.hp = 78;
    p.hunger = 54;
    state.inv = { wood: 5, stone: 3, berries: 2, fiber: 1, torch: 1, campfire: 0 };
    state.selected = 4;
    world.builds.push({ kind: 'campfire', x: p.x - 70, y: p.y - 20, lit: true });
    world.builds.push({ kind: 'torch', x: p.x + 60, y: p.y + 40, lit: true });
    // Wolves staged just outside the campfire's keep-out ring, eyes glowing.
    state.wolves = [
      newWolf(p.x - 230, p.y - 40),
      newWolf(p.x + 150, p.y - 100),
      newWolf(p.x + 40, p.y - 190),
    ];
    for (const w of state.wolves) w.state = 'circle';
    return true;
  }
  if (name === 'dawn') {
    // The dawn-survived banner over a warming world.
    state.mode = 'dawn';
    state.clock = 0.97;
    state.day = 2;
    state.stats.daysSurvived = 1;
    p.x = WORLD_PX_W / 2;
    p.y = WORLD_PX_H / 2;
    state.inv = { wood: 6, stone: 4, berries: 1, fiber: 2, torch: 0, campfire: 0 };
    world.builds.push({ kind: 'campfire', x: p.x - 70, y: p.y - 20, lit: true });
    state.banner = { title: 'Dawn of Day 2', sub: 'You survived the night.' };
    return true;
  }
  return false;
}
