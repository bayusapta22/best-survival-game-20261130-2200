// Emberwild — tuning and shared constants.
// A top-down 2D survival game: gather by day, keep the fire lit, survive the wolves
// until dawn. Every value the other modules need lives here so the game can be
// balanced from one place.

'use strict';

// World geometry.
const TILE = 32;            // pixels per tile
const WORLD_W = 64;         // tiles across
const WORLD_H = 64;         // tiles down
const WORLD_PX_W = WORLD_W * TILE;
const WORLD_PX_H = WORLD_H * TILE;

// Canvas (the viewport the game draws into).
const VIEW_W = 960;
const VIEW_H = 540;

// Day / night. One full day lasts DAY_LEN seconds of play.
const DAY_LEN = 150;        // seconds per full day/night cycle
const DUSK_AT = 0.52;       // clock fraction where dusk begins
const NIGHT_AT = 0.60;      // clock fraction where full night begins
const DAWN_AT = 0.94;       // clock fraction where dawn begins

// Player.
const PLAYER_SPEED = 150;   // px per second
const PLAYER_RADIUS = 13;
const MAX_HEALTH = 100;
const MAX_HUNGER = 100;
const HUNGER_DRAIN_DAY = 100 / 240;   // hunger points per second, day
const HUNGER_DRAIN_NIGHT = 100 / 150; // hunger points per second, night
const STARVE_DPS = 2.5;     // health lost per second while hunger is 0
const REGEN_DPS = 1.0;      // health regained per second while well fed
const REGEN_HUNGER_ABOVE = 55;

// Gathering.
const GATHER_RANGE = 52;    // px from the player to a resource
const GATHER_COOLDOWN = 0.32; // seconds between gathers
const TREE_HP = 3;          // chops to fell a tree
const ROCK_HP = 3;          // strikes to break a rock
const BUSH_HP = 2;          // picks to strip a bush
const TREE_YIELD_WOOD = 3;
const ROCK_YIELD_STONE = 3;
const BUSH_YIELD_BERRIES = 2;
const BUSH_YIELD_FIBER = 1;

// Eating and cooking.
const BERRY_HUNGER = 18;    // hunger restored by one raw berry
const MEAL_HUNGER = 38;     // hunger restored by one cooked meal
const COOK_RANGE = 120;     // px from a lit campfire to cook

// Building.
const CAMPFIRE_COST = { wood: 3, stone: 2 };
const TORCH_COST = { wood: 1, fiber: 1 };
const WALL_COST = { wood: 2 };
const CAMPFIRE_LIGHT = 150; // px radius of campfire light at night
const TORCH_LIGHT = 90;     // px radius of a placed torch
const PLAYER_LIGHT = 110;   // px radius of light around the player at night
const PLACE_RANGE = 110;    // px from the player where builds may go
const WOLF_KEEPOUT = 132;   // wolves will not step inside this radius of a fire

// Wolves.
const WOLF_SPEED = 58;      // px per second while hunting
const WOLF_FLEE_SPEED = 95; // px per second while driven off
const WOLF_BITE = 8;        // health lost per bite
const WOLF_BITE_COOLDOWN = 1.2;
const WOLF_HP = 2;          // player attacks to kill one
const ATTACK_RANGE = 50;    // px reach of the player's swing
const ATTACK_ARC = 1.9;     // radians of the swing arc

// Hotbar slots, in order. The HUD draws these six.
const HOTBAR = ['wood', 'stone', 'berries', 'fiber', 'torch', 'campfire'];
const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  fiber: 'Fiber',
  torch: 'Torch',
  campfire: 'Campfire kit',
};

// Small deterministic RNG so a seed always grows the same world.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Clamp a number into [lo, hi].
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Distance between two points.
function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
