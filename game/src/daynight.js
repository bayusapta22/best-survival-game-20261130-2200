// Emberwild — the day and night cycle.
// The clock runs 0 at dawn to 1 at the next dawn. Daylight is full through the
// morning and afternoon, fades at dusk, and the night is dark blue until the
// sky warms again at dawn.

'use strict';

// 0 = full daylight, 1 = full night.
function darknessAt(clock) {
  if (clock < DUSK_AT) return 0;
  if (clock < NIGHT_AT) return (clock - DUSK_AT) / (NIGHT_AT - DUSK_AT) * 0.9;
  if (clock < DAWN_AT) return 0.9;
  return 0.9 * (1 - (clock - DAWN_AT) / (1 - DAWN_AT));
}

// True while the night holds (wolves hunt, hunger drains faster).
function isNight(clock) {
  return clock >= DUSK_AT && clock < DAWN_AT;
}

// Phase name for the HUD clock.
function phaseName(clock) {
  if (clock < 0.08) return 'Dawn';
  if (clock < DUSK_AT) return 'Day';
  if (clock < NIGHT_AT) return 'Dusk';
  if (clock < DAWN_AT) return 'Night';
  return 'Dawn';
}

// Sky tint for the world: warm at dawn and dusk, blue by day, dark at night.
function skyTint(clock) {
  const d = darknessAt(clock);
  if (clock >= DAWN_AT || clock < 0.08) {
    // Dawn blush.
    return { r: 255, g: 196, b: 130, a: 0.22 };
  }
  if (clock >= DUSK_AT && clock < NIGHT_AT) {
    return { r: 255, g: 140, b: 70, a: 0.16 };
  }
  return { r: 8, g: 16, b: 54, a: d * 0.62 };
}

// Advance the clock by dt seconds. Returns 'dusk' | 'dawn' | '' on a crossing.
function advanceClock(state, dt) {
  const before = state.clock;
  state.clock += dt / DAY_LEN;
  if (state.clock >= 1) {
    state.clock -= 1;
    state.day += 1;
    state.stats.daysSurvived = state.day - 1;
    sproutDawnNodes(state.world, mulberry32(state.world.seed + state.day * 131));
    dawnWolvesFlee(state);
    state.mode = 'dawn';
    state.dawnUntil = state.time + 4;
    state.banner = { title: 'Dawn of Day ' + state.day, sub: 'You survived the night.' };
    Sfx.dawn();
    return 'dawn';
  }
  if (before < DUSK_AT && state.clock >= DUSK_AT) {
    spawnNightWolves(state);
    state.toast = 'Dusk falls — wolves are coming. Keep the fire lit.';
    state.toastUntil = state.time + 3;
    return 'dusk';
  }
  return '';
}

// Sun / moon position on the HUD dial: 0 = left horizon, 1 = right horizon.
function dialPosition(clock) {
  return clamp(clock, 0, 1);
}
