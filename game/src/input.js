// Emberwild — keyboard and mouse input.
// One small state object per device, filled by listeners on the canvas's window.
// The game reads these each frame; nothing here knows about game rules.

'use strict';

// Keys currently held, by KeyboardEvent.code (e.g. 'KeyW', 'ArrowUp', 'Space').
const keysDown = {};

// Keys pressed since the last frame was consumed (edge-triggered actions).
const keysPressed = {};

// Mouse position in canvas pixels, and whether a click is waiting to be consumed.
const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, clicked: false, clickX: 0, clickY: 0 };

// Attach the listeners. Call once, after the canvas exists.
function initInput(canvas) {
  window.addEventListener('keydown', function (ev) {
    if (ev.repeat) return;
    keysDown[ev.code] = true;
    keysPressed[ev.code] = true;
    // Keep the page from scrolling while the game is played.
    if (ev.code === 'Space' || ev.code.indexOf('Arrow') === 0) ev.preventDefault();
  });
  window.addEventListener('keyup', function (ev) {
    keysDown[ev.code] = false;
  });
  canvas.addEventListener('mousemove', function (ev) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ev.clientX - rect.left;
    mouse.y = ev.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', function (ev) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ev.clientX - rect.left;
    mouse.y = ev.clientY - rect.top;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  });
  window.addEventListener('blur', function () {
    for (const k in keysDown) keysDown[k] = false;
  });
}

// True while a movement key is held.
function moveVector() {
  let x = 0;
  let y = 0;
  if (keysDown['KeyA'] || keysDown['ArrowLeft']) x -= 1;
  if (keysDown['KeyD'] || keysDown['ArrowRight']) x += 1;
  if (keysDown['KeyW'] || keysDown['ArrowUp']) y -= 1;
  if (keysDown['KeyS'] || keysDown['ArrowDown']) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.sqrt(2);
    x *= inv;
    y *= inv;
  }
  return { x: x, y: y };
}

// Consume one edge-triggered key press; true only on the frame it was pressed.
function pressed(code) {
  if (keysPressed[code]) {
    keysPressed[code] = false;
    return true;
  }
  return false;
}

// Forget all edge-triggered presses (run at the end of each frame).
function clearPressed() {
  for (const k in keysPressed) keysPressed[k] = false;
}

// Consume a pending mouse click; returns its canvas position or null.
function takeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}
