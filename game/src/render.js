// Emberwild — rendering.
// One canvas, one camera that follows the survivor: the world, its nodes and
// builds, the wolves, the player, then the night's darkness with pools of
// firelight, then the HUD and the menu overlays.

'use strict';

// Camera: top-left world pixel of the viewport, clamped to the map.
function cameraFor(state) {
  const p = state.player;
  const x = clamp(p.x - VIEW_W / 2, 0, WORLD_PX_W - VIEW_W);
  const y = clamp(p.y - VIEW_H / 2, 0, WORLD_PX_H - VIEW_H);
  return { x: x, y: y };
}

// Draw the whole frame.
function render(ctx, state) {
  const cam = cameraFor(state);
  const d = darknessAt(state.clock);
  drawGround(ctx, state, cam);
  drawNodes(ctx, state, cam);
  drawBuilds(ctx, state, cam);
  drawWolves(ctx, state, cam, d);
  drawPlayer(ctx, state.player, cam.x, cam.y);
  drawSky(ctx, state, cam);
  drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'gameover') drawGameOver(ctx, state);
  if (state.mode === 'dawn') drawDawn(ctx, state);
  if (state.craftOpen) drawCraftMenu(ctx, state);
  if (state.toast && state.time < state.toastUntil) drawToast(ctx, state);
}

// Grass, sand and pond tiles, plus a soft vignette of tonal variation.
function drawGround(ctx, state, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const g = state.world.tiles[ty * WORLD_W + tx];
      const s = state.world.shade[ty * WORLD_W + tx];
      const px = tx * TILE - cam.x;
      const py = ty * TILE - cam.y;
      if (g === GROUND_POND) {
        ctx.fillStyle = s > 0.5 ? '#2f6fb4' : '#2a64a8';
      } else if (g === GROUND_SAND) {
        ctx.fillStyle = s > 0.5 ? '#d9c48a' : '#cfba7e';
      } else {
        ctx.fillStyle = s > 0.66 ? '#5d9440' : s > 0.33 ? '#548a3a' : '#4c7f36';
      }
      ctx.fillRect(px, py, TILE + 1, TILE + 1);
      if (g === GROUND_GRASS && s > 0.85) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(px + 6, py + 8, 3, 7);
        ctx.fillRect(px + 18, py + 14, 3, 7);
      }
      if (g === GROUND_POND && s > 0.7) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px + 16, py + 16, 7, 0.3, 2.4);
        ctx.stroke();
      }
    }
  }
}

function drawNodes(ctx, state, cam) {
  for (const t of state.world.trees) drawNode(ctx, t, cam.x, cam.y);
  for (const r of state.world.rocks) drawNode(ctx, r, cam.x, cam.y);
  for (const b of state.world.bushes) drawNode(ctx, b, cam.x, cam.y);
}

function drawBuilds(ctx, state, cam) {
  for (const b of state.world.builds) drawBuild(ctx, b, cam.x, cam.y, state.time);
}

function drawWolves(ctx, state, cam, d) {
  for (const w of state.wolves) drawWolf(ctx, w, cam.x, cam.y, d);
}

// Night darkness with a pool of light around every light source. The dark
// is painted on a scratch canvas and punched with light holes there, so the
// world beneath is never erased from the main canvas.
const skyCanvas = document.createElement('canvas');
skyCanvas.width = VIEW_W;
skyCanvas.height = VIEW_H;

function drawSky(ctx, state, cam) {
  const tint = skyTint(state.clock);
  const d = darknessAt(state.clock);
  if (d <= 0.01 && tint.a < 0.05) return;
  const sctx = skyCanvas.getContext('2d');
  sctx.clearRect(0, 0, VIEW_W, VIEW_H);
  sctx.globalCompositeOperation = 'source-over';
  sctx.fillStyle = 'rgba(' + tint.r + ',' + tint.g + ',' + tint.b + ',' + tint.a.toFixed(3) + ')';
  sctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (d > 0.05) {
    // Cut holes of light out of the darkness.
    const lights = lightSources(state);
    sctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const sx = l.x - cam.x;
      const sy = l.y - cam.y;
      const grad = sctx.createRadialGradient(sx, sy, 10, sx, sy, l.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(sx, sy, l.r, 0, Math.PI * 2);
      sctx.fill();
    }
  }
  ctx.drawImage(skyCanvas, 0, 0);
  if (d > 0.05) {
    // Warm firelight wash over the lit ground.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = lightSources(state);
    for (const l of lights) {
      if (l.r <= PLAYER_LIGHT) continue;
      const sx = l.x - cam.x;
      const sy = l.y - cam.y;
      const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, l.r);
      grad.addColorStop(0, 'rgba(255,170,60,0.20)');
      grad.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// --- HUD -------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.save();
  // Top-left: health and hunger.
  bar(ctx, 12, 12, 190, 16, p.hp / MAX_HEALTH, p.hp > 30 ? '#c0392b' : '#e74c3c', 'HP ' + Math.ceil(p.hp));
  bar(ctx, 12, 32, 190, 16, p.hunger / MAX_HUNGER, '#e67e22', 'Food ' + Math.ceil(p.hunger));
  // Top-right: day, phase and the sun/moon dial.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W - 212, 12, 200, 36);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('Day ' + state.day + ' — ' + phaseName(state.clock), VIEW_W - 24, 24);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(state.wolves.length > 0 ? 'Wolves near: ' + state.wolves.length : 'No wolves near', VIEW_W - 24, 40);
  const dialX = VIEW_W - 200;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(dialX, 42);
  ctx.lineTo(dialX + 56, 42);
  ctx.stroke();
  const dx = dialX + dialPosition(state.clock) * 56;
  ctx.fillStyle = isNight(state.clock) ? '#dfe6ff' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(dx, 42, 5, 0, Math.PI * 2);
  ctx.fill();
  // Bottom: hotbar.
  const slot = 44;
  const gap = 6;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = VIEW_H - slot - 10;
  for (let i = 0; i < HOTBAR.length; i++) {
    const item = HOTBAR[i];
    const selected = state.selected === i;
    ctx.fillStyle = selected ? 'rgba(255,220,120,0.9)' : 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 1, y - 1, slot + 2, slot + 2);
    ctx.fillStyle = '#1c1c22';
    ctx.fillRect(x, y, slot, slot);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_NAMES[item].slice(0, 1), x + slot / 2, y + 15);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(String(state.inv[item] || 0), x + slot / 2, y + 32);
    ctx.fillStyle = '#bbb';
    ctx.font = '9px sans-serif';
    ctx.fillText(String(i + 1), x + 6, y + 8);
    x += slot + gap;
  }
  // Hints, top centre, clear of the bars and the hotbar.
  const hint = 'WASD move · E gather · Space attack · Q eat berry · F cook at fire · C craft · P pause';
  ctx.font = '11px sans-serif';
  const hw = ctx.measureText(hint).width + 20;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect((VIEW_W - hw) / 2, 56, hw, 20);
  ctx.fillStyle = '#eee';
  ctx.textAlign = 'center';
  ctx.fillText(hint, VIEW_W / 2, 67);
  ctx.restore();
}

function drawToast(ctx, state) {
  ctx.save();
  ctx.font = 'bold 14px sans-serif';
  const w = ctx.measureText(state.toast).width + 24;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect((VIEW_W - w) / 2, 58, w, 26);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.toast, VIEW_W / 2, 72);
  ctx.restore();
}

// --- Overlays --------------------------------------------------------------

function dimScreen(ctx, alpha) {
  ctx.fillStyle = 'rgba(8,10,20,' + alpha + ')';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function centreText(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, y);
}

function drawTitle(ctx, state) {
  dimScreen(ctx, 0.55);
  centreText(ctx, 'EMBERWILD', 150, 'bold 64px Georgia, serif', '#ffb347');
  centreText(ctx, 'Gather by day. Keep the fire lit. Survive until dawn.', 200, '16px sans-serif', '#f5e9d0');
  centreText(ctx, 'Wolves hunt at night — fire and walls are your answer.', 226, '14px sans-serif', '#d8c9a8');
  centreText(ctx, 'Press ENTER or click to begin', 300, 'bold 18px sans-serif', '#ffffff');
  centreText(ctx, 'WASD move · E gather · Space attack · Q eat · F cook · C craft · 1–6 hotbar', 340, '13px sans-serif', '#cfcfcf');
  centreText(ctx, 'Survive the night. Greet the dawn.', 380, 'italic 14px Georgia, serif', '#ffd98a');
}

function drawPaused(ctx) {
  dimScreen(ctx, 0.5);
  centreText(ctx, 'Paused', 240, 'bold 44px Georgia, serif', '#ffffff');
  centreText(ctx, 'Press P to keep playing', 290, '15px sans-serif', '#ddd');
}

function drawGameOver(ctx, state) {
  dimScreen(ctx, 0.72);
  centreText(ctx, 'The wild claims another', 200, 'bold 44px Georgia, serif', '#e05656');
  centreText(ctx, 'You survived ' + state.stats.daysSurvived + ' night' + (state.stats.daysSurvived === 1 ? '' : 's') + ' · gathered ' + state.stats.gathered + ' · built ' + state.stats.built + ' · drove off ' + state.stats.wolvesDriven + ' wolves', 250, '15px sans-serif', '#f5e9d0');
  centreText(ctx, 'Press R to try again', 300, 'bold 18px sans-serif', '#ffffff');
}

function drawDawn(ctx, state) {
  dimScreen(ctx, 0.25);
  centreText(ctx, state.banner ? state.banner.title : 'Dawn', 190, 'bold 52px Georgia, serif', '#ffdf8a');
  centreText(ctx, state.banner ? state.banner.sub : '', 240, '17px sans-serif', '#fff6dd');
  centreText(ctx, 'Press ENTER to keep playing', 290, '14px sans-serif', '#eee');
}

function drawCraftMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(VIEW_W / 2 - 220, 120, 440, 46 + RECIPES.length * 52);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft — C to close', VIEW_W / 2, 142);
  let y = 168;
  for (const r of RECIPES) {
    const afford = canAfford(state.inv, r.cost);
    ctx.fillStyle = afford ? '#ffffff' : '#888888';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    const costText = Object.keys(r.cost).map(function (k) { return r.cost[k] + ' ' + ITEM_NAMES[k]; }).join(' + ');
    ctx.fillText('[' + r.key + '] ' + r.name + '  —  ' + costText, VIEW_W / 2 - 200, y);
    ctx.fillStyle = '#cfcfcf';
    ctx.font = '12px sans-serif';
    ctx.fillText(r.blurb, VIEW_W / 2 - 200, y + 18);
    y += 52;
  }
  ctx.restore();
}
