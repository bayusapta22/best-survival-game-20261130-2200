// Emberwild — game loop and state machine.
// Title → playing → (paused) → dawn → playing … or game over → restart.
// The loop is a plain requestAnimationFrame with a clamped delta; a staged
// ?shot= scene freezes the simulation so its screenshot is exact.

'use strict';

// A fresh game state. The seed comes from the URL (?seed=) or defaults to 1.
function newState(seed) {
  const world = buildWorld(seed);
  return {
    mode: 'title',
    day: 1,
    clock: 0.16,      // morning of day one
    time: 0,          // total seconds played
    player: newPlayer(),
    inv: { wood: 0, stone: 0, berries: 2, fiber: 0, torch: 0, campfire: 0 },
    selected: 0,
    world: world,
    wolves: [],
    craftOpen: false,
    toast: '',
    toastUntil: 0,
    banner: null,
    dawnUntil: 0,
    stats: { gathered: 0, built: 0, wolvesDriven: 0, daysSurvived: 0 },
    shot: '',         // staged scene name, or '' in normal play
  };
}

// One simulation step: clock, player, wolves, mode transitions.
function update(state, dt) {
  state.time += dt;
  if (state.mode === 'dawn' && state.time >= state.dawnUntil) {
    state.mode = 'playing';
    state.banner = null;
  }
  if (state.mode !== 'playing') return;
  const crossing = advanceClock(state, dt);
  if (crossing === 'dawn') return; // the dawn banner takes over
  updatePlayer(state, dt);
  if (state.mode !== 'playing') return;
  updateWolves(state, dt);
}

// Handle edge-triggered keys for the current mode.
// One frame can hold several presses at once (fast typists, automation), so
// the playing branch never returns early after closing the craft menu: the
// frame's remaining keys are still handled below instead of being wiped.
function handleKeys(state) {
  if (state.mode === 'title') {
    if (pressed('Enter') || pressed('Space')) startPlaying(state);
    return;
  }
  if (state.mode === 'gameover') {
    if (pressed('KeyR') || pressed('Enter')) restart(state);
    return;
  }
  if (state.mode === 'dawn') {
    if (pressed('Enter') || pressed('Space')) {
      state.mode = 'playing';
      state.banner = null;
    }
    return;
  }
  if (state.mode === 'paused') {
    if (pressed('KeyP') || pressed('Escape')) state.mode = 'playing';
    return;
  }
  // Playing.
  if (state.craftOpen) {
    if (pressed('KeyC') || pressed('KeyB') || pressed('Escape')) state.craftOpen = false;
    if (state.craftOpen) {
      for (const r of RECIPES) {
        if (pressed('Digit' + r.key)) {
          const res = craftRecipe(state, r.id);
          state.toast = res === 'built-wall' ? 'Wall raised.' : res === 'crafted' ? r.name + ' crafted.' : res === 'too-poor' ? 'Not enough materials.' : res === 'no-room' ? 'No room there.' : r.name + ' ready.';
          state.toastUntil = state.time + 1.6;
        }
      }
      return;
    }
    // The menu just closed on this frame: fall through to the keys below.
  } else if (pressed('KeyC') || pressed('KeyB')) {
    state.craftOpen = true;
    return;
  }
  if (pressed('KeyP') || pressed('Escape')) {
    state.mode = 'paused';
    state.craftOpen = false;
    return;
  }
  // Hotbar selection (1–6). Inside the craft menu the digits pick recipes,
  // so this loop only runs once the menu is closed.
  for (let i = 0; i < HOTBAR.length; i++) {
    if (pressed('Digit' + (i + 1))) state.selected = i;
  }
  if (pressed('KeyE')) tryGather(state);
  if (pressed('Space')) attackWolves(state);
  if (pressed('KeyQ')) {
    if (!eatBerry(state)) {
      state.toast = state.inv.berries <= 0 ? 'No berries — pick a bush.' : 'Already full.';
      state.toastUntil = state.time + 1.4;
    }
  }
  if (pressed('KeyF')) {
    const res = cookMeal(state);
    state.toast = res === 'cooked' ? 'Cooked a hearty meal. +38 food.' : res === 'no-fire' ? 'Cook at a lit campfire.' : 'No berries to cook.';
    state.toastUntil = state.time + 1.6;
  }
  if (pressed('KeyM')) Sfx.setMuted(true);
}

// Handle a mouse click: place the selected kit, or gather what was clicked.
function handleClick(state, click) {
  if (state.mode === 'title') { startPlaying(state); return; }
  if (state.mode !== 'playing' || state.craftOpen) return;
  const cam = cameraFor(state);
  const wx = click.x + cam.x;
  const wy = click.y + cam.y;
  const selected = HOTBAR[state.selected];
  if (selected === 'torch' || selected === 'campfire') {
    const res = placeKit(state, selected, wx, wy);
    state.toast = res === 'placed' ? (selected === 'campfire' ? 'Campfire lit.' : 'Torch placed.') : res === 'none-held' ? 'Craft one first (C).' : res === 'too-far' ? 'Too far to reach.' : 'No room there.';
    state.toastUntil = state.time + 1.6;
    return;
  }
  // Otherwise the click gathers the nearest node to the click point.
  const near = nodesNear(state.world, wx, wy, 60);
  if (near.length > 0) {
    state.player.facing = Math.atan2(near[0].node.y - state.player.y, near[0].node.x - state.player.x);
    state.player.x = clamp(near[0].node.x - Math.cos(state.player.facing) * 44, 20, WORLD_PX_W - 20);
    state.player.y = clamp(near[0].node.y - Math.sin(state.player.facing) * 44, 20, WORLD_PX_H - 20);
    tryGather(state);
  }
}

function startPlaying(state) {
  state.mode = 'playing';
  Sfx.unlock();
}

function restart(state) {
  const seed = state.world.seed;
  const fresh = newState(seed);
  for (const k in fresh) state[k] = fresh[k];
  state.mode = 'playing';
}

// Boot the game into the canvas. Returns the state for tests and screenshots.
function boot() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  initInput(canvas);
  let seed = 1;
  try {
    const q = new URLSearchParams(window.location.search);
    const s = parseInt(q.get('seed') || '1', 10);
    if (Number.isFinite(s)) seed = s;
  } catch (e) { /* default seed stands */ }
  const state = newState(seed);
  state.shot = shotFromUrl();
  if (state.shot) applyShot(state, state.shot);
  // Exposed for play-tests and screenshots: read-only inspection of live state.
  window.EMBERWILD = state;

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    handleKeys(state);
    const click = takeClick();
    if (click) handleClick(state, click);
    if (!state.shot) update(state, dt);
    render(ctx, state);
    clearPressed();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return state;
}

document.addEventListener('DOMContentLoaded', boot);
