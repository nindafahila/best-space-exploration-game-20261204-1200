// Deterministic staged scenes for screenshots: ?shot=1-start|2-survey|3-planet|4-complete
// (with &seed=N) builds the world into that exact state instead of running the loop,
// paints it twice and sets window.__shotReady. Every shot is a real render of the
// game's own code — the title screen, a survey in progress, the gas giant, the win screen.

import { addLog, planetPosition } from './world.js';

function stageStart(world) {
  world.time = 12;
  // Frame Halcyon low on the screen, clear of the title text.
  return { screen: 'title', camera: { x: world.ship.x, y: world.ship.y - 120, zoom: 0.85 } };
}

function stageSurvey(world) {
  world.time = 426;
  const ship = world.ship;
  const halcyon = world.planets.find((p) => p.id === 'halcyon');
  const veyra = world.planets.find((p) => p.id === 'veyra');
  const sable = world.planets.find((p) => p.id === 'sable');
  veyra.surveyed = true;
  sable.surveyed = true;
  world.discoveries = 2;
  world.creditsEarned = 260;
  ship.credits = 310;
  ship.fuel = 78;
  ship.hull = 92;
  ship.cargo = { 'Titanium Ore': 3, 'Rare Earths': 4 };
  ship.cargoUnits = 7;
  const hp = planetPosition(world, halcyon);
  ship.x = hp.x + halcyon.radius + 190;
  ship.y = hp.y - 120;
  ship.vx = -12;
  ship.vy = 8;
  ship.angle = Math.atan2(hp.y - ship.y, hp.x - ship.x);
  ship.surveyTarget = halcyon;
  ship.surveyProgress = 0.63;
  world.scan = { x: ship.x, y: ship.y, r: 620, age: 0.45 };
  world.elapsed = 426;
  addLog(world, 'Veyra surveyed: Titanium Ore +3u, +120 cr.', 'find');
  addLog(world, 'Sable surveyed: Rare Earths +4u, +140 cr.', 'find');
  addLog(world, 'Surveying Halcyon… hold E, fly slow.', 'info');
  addLog(world, 'Scan picked up a signal: Comet Keel.', 'info');
  return { screen: 'play', camera: { x: ship.x, y: ship.y, zoom: 0.85 } };
}

function stagePlanet(world) {
  world.time = 1180;
  const ship = world.ship;
  const brumal = world.planets.find((p) => p.id === 'brumal');
  for (const id of ['veyra', 'sable', 'halcyon']) world.planets.find((p) => p.id === id).surveyed = true;
  brumal.surveyed = true;
  world.stage = 1;
  world.discoveries = 4;
  world.creditsEarned = 610;
  ship.credits = 660;
  ship.fuel = 64;
  ship.hull = 88;
  ship.cargo = { 'Titanium Ore': 3, 'Rare Earths': 4, 'Water Ice': 5 };
  ship.cargoUnits = 12;
  const bp = planetPosition(world, brumal);
  ship.x = bp.x + brumal.radius + 260;
  ship.y = bp.y - 200;
  ship.vx = 20;
  ship.vy = -14;
  ship.angle = Math.atan2(bp.y - ship.y, bp.x - ship.x);
  ship.thrusting = true;
  world.scoopNoted = true;
  world.elapsed = 1180;
  world.selected = { name: 'Brumal', kind: 'planet', id: 'brumal' };
  addLog(world, 'Halcyon surveyed: Water Ice +5u, +150 cr.', 'find');
  addLog(world, 'Inner worlds done. Survey the outer worlds.', 'quest');
  addLog(world, 'Brumal surveyed: Helium-3 +6u, +200 cr.', 'find');
  addLog(world, 'Scooping Helium-3 from Brumal\'s upper clouds.', 'info');
  return { screen: 'play', camera: { x: (ship.x + bp.x) / 2, y: (ship.y + bp.y) / 2 + 110, zoom: 0.62 } };
}

function stageComplete(world) {
  world.time = 1847;
  for (const p of world.planets) p.surveyed = true;
  for (const a of world.anomalies) { a.found = true; a.revealed = true; }
  world.stage = 3;
  world.discoveries = 10;
  world.creditsEarned = 1240;
  world.elapsed = 1847;
  world.won = true;
  world.over = true;
  const ship = world.ship;
  ship.credits = 1310;
  ship.fuel = 41;
  ship.hull = 76;
  ship.cargo = { Xenocrystal: 5, 'Helium-3': 6 };
  ship.cargoUnits = 11;
  addLog(world, 'The Aurelia is real. Return to Port Meridian!', 'quest');
  addLog(world, 'Docked at Port Meridian: sold cargo +132 cr.', 'dock');
  addLog(world, 'Expedition complete. The Aurelia\'s story comes home.', 'find');
  return { screen: 'win', camera: { x: ship.x, y: ship.y, zoom: 0.85 } };
}

export function stageShot(name, world) {
  if (name === '1-start') return stageStart(world);
  if (name === '2-survey') return stageSurvey(world);
  if (name === '3-planet') return stagePlanet(world);
  if (name === '4-complete') return stageComplete(world);
  return stageStart(world);
}
