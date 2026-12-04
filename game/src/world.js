// The Aurelia system: its bodies, the ship's physics, surveying, docking, fuel,
// hull, solar flares, asteroids and the expedition's objectives. Pure simulation:
// no canvas, no DOM, so a Node harness can step it too.

import {
  ANOMALIES, ASTEROID, BELTS, PLANETS, SHIP, STATIONS, SUN, SYSTEM_RADIUS,
  UNIT_PRICE, FUEL_PRICE, REPAIR_PRICE,
} from './config.js';
import { hash2 } from './random.js';

export const EVENT_SURVEY = 1;
export const EVENT_DOCK = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_FLARE = 32;
export const EVENT_ANOMALY = 64;
export const EVENT_SCOOP = 128;
export const EVENT_SCAN = 256;

const INNER_PLANETS = ['veyra', 'sable', 'halcyon'];
const OUTER_PLANETS = ['brumal', 'ithaca', 'ostro', 'nadir'];

function bodyAt(orbit, angle, radius) {
  return { x: Math.cos(angle) * orbit, y: Math.sin(angle) * orbit, radius };
}

export function createWorld(random) {
  const planets = PLANETS.map((def) => ({
    ...def,
    angle: def.angle0,
    surveyed: false,
    // Seeded surface detail: crater dots and patches, stable per planet.
    marks: Array.from({ length: 14 }, (_, i) => ({
      a: hash2(def.orbit, i * 7 + 1) * Math.PI * 2,
      d: hash2(def.orbit, i * 7 + 2) * 0.62,
      r: 0.05 + hash2(def.orbit, i * 7 + 3) * 0.13,
    })),
  }));
  const stations = STATIONS.map((def) => ({ ...def, angle: def.angle0 }));
  const anomalies = ANOMALIES.map((def) => ({ ...def, found: false, revealed: false }));
  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const orbitR = belt.inner + random() * (belt.outer - belt.inner);
      const verts = Array.from({ length: 8 }, (_, k) => 0.7 + hash2(i, k) * 0.6);
      asteroids.push({
        orbitR, angle: random() * Math.PI * 2,
        speed: (0.004 + random() * 0.004) * (random() < 0.5 ? 1 : -1),
        r: 9 + random() * 22, rot: random() * Math.PI * 2,
        vr: (random() - 0.5) * 0.6, verts,
        x: 0, y: 0,
      });
    }
  }
  // Three parallax star layers, spread over a disc larger than the system.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * (SYSTEM_RADIUS + 1400);
      stars.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.5 + random() * (1.6 - layer * 0.4), layer, tw: random() * Math.PI * 2 });
    }
  }

  const world = {
    seed: 0,
    time: 0,
    planets, stations, anomalies, asteroids, stars,
    ship: null,
    flare: { state: 'calm', timer: SUN.flareCycle },
    scan: null,
    particles: [],
    log: [],
    stage: 0,
    discoveries: 0,
    creditsEarned: 0,
    elapsed: 0,
    over: false,
    won: false,
    loseReason: '',
    adriftTimer: 0,
    hitCooldown: 0,
    scoopNoted: false,
    message: null,
    waypoint: null,
    selected: null,
  };

  // The ship starts just off Port Meridian, above Halcyon, facing the inner system.
  const halcyon = planets.find((p) => p.id === 'halcyon');
  const hx = Math.cos(halcyon.angle0) * halcyon.orbit;
  const hy = Math.sin(halcyon.angle0) * halcyon.orbit;
  world.ship = {
    x: hx + 320, y: hy - 260, vx: 0, vy: 0, angle: Math.atan2(-hy, -hx),
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, credits: 50,
    cargo: {}, cargoUnits: 0,
    scanCooldown: 0, surveyTarget: null, surveyProgress: 0, dockCooldown: 0,
    thrusting: false,
  };
  addLog(world, 'Expedition launched from Port Meridian.', 'info');
  addLog(world, 'Survey the inner worlds: Veyra, Sable, Halcyon.', 'quest');
  return world;
}

/** Current world-space position of a planet (its orbit angle advances with time). */
export function planetPosition(world, planet) {
  const angle = planet.angle0 + planet.speed * world.time;
  return { x: Math.cos(angle) * planet.orbit, y: Math.sin(angle) * planet.orbit };
}

/** Current world-space position of a station (it circles its planet). */
export function stationPosition(world, station) {
  const planet = world.planets.find((p) => p.id === station.orbitBody);
  const pp = planetPosition(world, planet);
  const angle = station.angle0 + station.speed * world.time;
  return { x: pp.x + Math.cos(angle) * station.orbitOffset, y: pp.y + Math.sin(angle) * station.orbitOffset };
}

/** Resolve a navigation reference to a live world point: a fixed point, or a body
 *  that keeps moving (a planet, station or anomaly) — the waypoint tracks it. */
export function resolveRef(world, ref) {
  if (!ref) return null;
  if (ref.kind === 'point') return { x: ref.x, y: ref.y };
  if (ref.kind === 'planet') {
    const p = world.planets.find((x) => x.id === ref.id);
    return p ? planetPosition(world, p) : null;
  }
  if (ref.kind === 'station') {
    const s = world.stations.find((x) => x.id === ref.id);
    return s ? stationPosition(world, s) : null;
  }
  if (ref.kind === 'anomaly') {
    const a = world.anomalies.find((x) => x.id === ref.id);
    return a ? { x: a.x, y: a.y } : null;
  }
  return null;
}

export function addLog(world, text, kind = 'info') {
  world.log.push({ time: world.time, text, kind });
  if (world.log.length > 48) world.log.shift();
}

export function cargoList(ship) {
  return Object.entries(ship.cargo).map(([name, units]) => ({ name, units }));
}

function flashMessage(world, text, seconds = 3) {
  world.message = { text, until: world.time + seconds };
}

function completeSurvey(world, body, isAnomaly) {
  const ship = world.ship;
  ship.surveyTarget = null;
  ship.surveyProgress = 0;
  world.discoveries += 1;
  if (isAnomaly) {
    body.found = true;
    ship.credits += body.value;
    world.creditsEarned += body.value;
    addLog(world, `${body.name} found: ${body.kind}. +${body.value} cr survey data.`, 'find');
    if (body.main) {
      world.stage = 3;
      addLog(world, 'The Aurelia is real. Return to Port Meridian!', 'quest');
      flashMessage(world, 'DERELICT AURELIA FOUND — return home', 4);
      return EVENT_ANOMALY | EVENT_SURVEY;
    }
    return EVENT_ANOMALY | EVENT_SURVEY;
  }
  body.surveyed = true;
  ship.credits += body.value;
  world.creditsEarned += body.value;
  if (ship.cargoUnits + body.units <= SHIP.cargoMax) {
    ship.cargo[body.resource] = (ship.cargo[body.resource] ?? 0) + body.units;
    ship.cargoUnits += body.units;
    addLog(world, `${body.name} surveyed: ${body.resource} +${body.units}u, +${body.value} cr.`, 'find');
  } else {
    addLog(world, `${body.name} surveyed: +${body.value} cr (cargo full, ${body.resource} left behind).`, 'find');
  }
  const innerDone = INNER_PLANETS.every((id) => world.planets.find((p) => p.id === id).surveyed);
  const outerDone = OUTER_PLANETS.every((id) => world.planets.find((p) => p.id === id).surveyed);
  if (world.stage === 0 && innerDone) {
    world.stage = 1;
    addLog(world, 'Inner worlds done. Survey the outer worlds: Brumal, Ithaca, Ostro, Nadir.', 'quest');
    flashMessage(world, 'INNER SURVEY COMPLETE — head outward', 4);
  } else if (world.stage === 1 && outerDone) {
    world.stage = 2;
    addLog(world, 'Outer worlds done. A signal waits in the dark — scan with SPACE.', 'quest');
    flashMessage(world, 'OUTER SURVEY COMPLETE — find the signal', 4);
  }
  return EVENT_SURVEY;
}

function dockAt(world, station) {
  const ship = world.ship;
  ship.dockCooldown = 1.5;
  let events = EVENT_DOCK;
  const lines = [];
  const sold = cargoList(ship);
  if (sold.length > 0) {
    const gain = sold.reduce((sum, c) => sum + c.units * UNIT_PRICE, 0);
    ship.credits += gain;
    world.creditsEarned += gain;
    ship.cargo = {};
    ship.cargoUnits = 0;
    lines.push(`sold cargo +${gain} cr`);
  }
  const fuelNeed = SHIP.fuelMax - ship.fuel;
  const fuelCost = Math.ceil(fuelNeed * FUEL_PRICE);
  if (fuelNeed > 0.5 && ship.credits >= fuelCost) {
    ship.credits -= fuelCost;
    ship.fuel = SHIP.fuelMax;
    lines.push(`refuelled −${fuelCost} cr`);
  } else if (fuelNeed > 0.5) {
    const afford = Math.floor(ship.credits / FUEL_PRICE);
    if (afford > 0) {
      ship.fuel += afford;
      ship.credits -= Math.ceil(afford * FUEL_PRICE);
      lines.push(`partial refuel +${afford} fuel`);
    }
  }
  const hullNeed = SHIP.hullMax - ship.hull;
  const repairCost = Math.ceil(hullNeed * REPAIR_PRICE);
  if (hullNeed > 0.5 && ship.credits >= repairCost) {
    ship.credits -= repairCost;
    ship.hull = SHIP.hullMax;
    lines.push(`repaired −${repairCost} cr`);
  }
  addLog(world, `Docked at ${station.name}${lines.length ? ': ' + lines.join(', ') : ' — nothing to do'}.`, 'dock');
  if (station.home && world.stage === 3) {
    world.won = true;
    world.over = true;
    addLog(world, 'Expedition complete. The Aurelia\'s story comes home.', 'find');
    return events | EVENT_WIN;
  }
  return events;
}

/** Advance the world one fixed step. controls: { thrust, turn, brake, scan, interact,
 *  interactPressed, waypoint }. Returns an event bitmask for sounds and announcements. */
export function stepWorld(world, dt, controls) {
  if (world.over) return 0;
  let events = 0;
  const ship = world.ship;
  world.time += dt;
  world.elapsed += dt;

  // --- bodies move ---
  for (const rock of world.asteroids) {
    rock.angle += rock.speed * dt;
    rock.rot += rock.vr * dt;
    rock.x = Math.cos(rock.angle) * rock.orbitR;
    rock.y = Math.sin(rock.angle) * rock.orbitR;
  }

  // --- solar flare cycle ---
  const flare = world.flare;
  flare.timer -= dt;
  if (flare.state === 'calm' && flare.timer <= 0) {
    flare.state = 'warn';
    flare.timer = SUN.flareWarnSeconds;
    addLog(world, 'SOLAR FLARE WARNING — stay clear of the sun!', 'warn');
    flashMessage(world, 'SOLAR FLARE INCOMING', 4);
    events |= EVENT_FLARE;
  } else if (flare.state === 'warn' && flare.timer <= 0) {
    flare.state = 'active';
    flare.timer = SUN.flareSeconds;
  } else if (flare.state === 'active' && flare.timer <= 0) {
    flare.state = 'calm';
    flare.timer = SUN.flareCycle;
    addLog(world, 'Solar flare passed.', 'info');
  }
  if (flare.state === 'active') {
    const dSun = Math.hypot(ship.x, ship.y);
    if (dSun < SUN.flareRange) {
      ship.hull -= SUN.flareHullPerSecond * dt;
      if (Math.random() < dt * 2) addLog(world, 'Flare radiation is burning the hull!', 'warn');
    }
  }

  // --- autopilot waypoint (a live reference: it tracks a moving body) ---
  let thrust = controls.thrust;
  let turn = controls.turn;
  const waypoint = resolveRef(world, controls.waypoint);
  if (waypoint) {
    const dx = waypoint.x - ship.x;
    const dy = waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 50) {
      controls.waypoint = null;
      world.waypoint = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turn = Math.max(-1, Math.min(1, diff * 2.2));
      thrust = Math.abs(diff) < 0.6;
      if (dist < 160) thrust = Math.abs(diff) < 0.9 && dist > 60;
    }
  }

  // --- ship physics ---
  ship.angle += turn * SHIP.turnRate * dt;
  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
    if (Math.random() < dt * 30) {
      world.particles.push({
        x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18,
        vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
        life: 0.5, max: 0.5, size: 3, color: '#ffb454',
      });
    }
  }
  if (controls.brake) {
    const damp = Math.exp(-SHIP.brakeDamp * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The system's edge pushes back: space is big, but the expedition stays in it.
  const dCenter = Math.hypot(ship.x, ship.y);
  if (dCenter > SYSTEM_RADIUS) {
    ship.x *= SYSTEM_RADIUS / dCenter;
    ship.y *= SYSTEM_RADIUS / dCenter;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
  if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
  if (ship.dockCooldown > 0) ship.dockCooldown -= dt;
  if (world.hitCooldown > 0) world.hitCooldown -= dt;

  // --- scan pulse ---
  if (controls.scan && ship.scanCooldown <= 0 && ship.fuel >= SHIP.scanCost) {
    ship.fuel -= SHIP.scanCost;
    ship.scanCooldown = SHIP.scanCooldown;
    world.scan = { x: ship.x, y: ship.y, r: 0, age: 0 };
    events |= EVENT_SCAN;
    let revealed = 0;
    for (const a of world.anomalies) {
      if (!a.revealed && Math.hypot(a.x - ship.x, a.y - ship.y) < SHIP.scanRadius + 400) {
        a.revealed = true;
        revealed += 1;
        addLog(world, `Scan picked up a signal: ${a.name}.`, 'info');
      }
    }
    if (revealed === 0) addLog(world, 'Scan complete — no new signals in range.', 'info');
  }
  if (world.scan) {
    world.scan.age += dt;
    world.scan.r = Math.min(SHIP.scanRadius, world.scan.age * 1400);
    if (world.scan.age > 1.1) world.scan = null;
  }

  // --- helium scoop near Brumal ---
  const brumal = world.planets.find((p) => p.id === 'brumal');
  const bp = planetPosition(world, brumal);
  const dBrumal = Math.hypot(bp.x - ship.x, bp.y - ship.y);
  if (dBrumal < SHIP.scoopRange && ship.fuel < SHIP.fuelMax) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.scoopRate * dt);
    if (!world.scoopNoted) {
      world.scoopNoted = true;
      addLog(world, 'Scooping Helium-3 from Brumal\'s upper clouds.', 'info');
      events |= EVENT_SCOOP;
    }
  } else if (dBrumal >= SHIP.scoopRange + 80) {
    world.scoopNoted = false;
  }

  // --- survey: hold E near an unsurveyed planet or a revealed anomaly ---
  let target = null;
  let targetIsAnomaly = false;
  for (const p of world.planets) {
    if (p.surveyed) continue;
    const pp = planetPosition(world, p);
    if (Math.hypot(pp.x - ship.x, pp.y - ship.y) < SHIP.surveyRange + p.radius * 0.4) { target = p; break; }
  }
  if (!target) {
    for (const a of world.anomalies) {
      if (a.found || !a.revealed) continue;
      if (Math.hypot(a.x - ship.x, a.y - ship.y) < 300) { target = a; targetIsAnomaly = true; break; }
    }
  }
  // Anomalies also reveal themselves when flown close.
  for (const a of world.anomalies) {
    if (!a.revealed && Math.hypot(a.x - ship.x, a.y - ship.y) < 700) {
      a.revealed = true;
      addLog(world, `Something is out here: ${a.name} (${a.kind}). Hold E to investigate.`, 'info');
    }
  }
  if (target && controls.interact && speed < 140) {
    if (ship.surveyTarget !== target) { ship.surveyTarget = target; ship.surveyProgress = 0; }
    ship.surveyProgress += dt / (targetIsAnomaly ? 2 : SHIP.surveySeconds);
    if (Math.random() < dt * 12) {
      const tp = targetIsAnomaly ? { x: target.x, y: target.y } : planetPosition(world, target);
      world.particles.push({
        x: tp.x + (Math.random() - 0.5) * 60, y: tp.y + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20,
        life: 0.7, max: 0.7, size: 2.5, color: '#7fd4ff',
      });
    }
    if (ship.surveyProgress >= 1) events |= completeSurvey(world, target, targetIsAnomaly);
  } else {
    ship.surveyTarget = null;
    ship.surveyProgress = 0;
  }

  // --- docking: press E near a station, slow ---
  if (controls.interactPressed && ship.dockCooldown <= 0) {
    for (const s of world.stations) {
      const sp = stationPosition(world, s);
      if (Math.hypot(sp.x - ship.x, sp.y - ship.y) < SHIP.dockRange && speed < SHIP.dockMaxSpeed) {
        events |= dockAt(world, s);
        break;
      }
    }
  }

  // --- asteroid collisions ---
  if (world.hitCooldown <= 0) {
    for (const rock of world.asteroids) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP.radius) {
        ship.hull -= ASTEROID.hitDamage;
        world.hitCooldown = ASTEROID.hitCooldown;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 180;
        ship.vy = ny * 180;
        for (let i = 0; i < 10; i++) {
          world.particles.push({
            x: ship.x, y: ship.y,
            vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240,
            life: 0.6, max: 0.6, size: 2 + Math.random() * 2, color: '#ff8a5d',
          });
        }
        addLog(world, 'Hull hit by an asteroid! −10 hull.', 'warn');
        events |= EVENT_HIT;
        break;
      }
    }
  }

  // --- particles age ---
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);

  // --- lose conditions ---
  if (ship.hull <= 0) {
    ship.hull = 0;
    world.over = true;
    world.loseReason = 'The Kestrel broke apart. The expedition is lost.';
    addLog(world, 'Hull failure — the Kestrel is gone.', 'warn');
    return events | EVENT_LOSE;
  }
  if (ship.fuel <= 0 && speed < 8) {
    world.adriftTimer += dt;
    if (world.adriftTimer > 10) {
      world.over = true;
      world.loseReason = 'Out of fuel, adrift in the dark. The expedition is lost.';
      return events | EVENT_LOSE;
    }
  } else {
    world.adriftTimer = 0;
  }
  return events;
}

/** The expedition's current objective text and its target point for the compass. */
export function currentObjective(world) {
  if (world.stage === 0) {
    const left = INNER_PLANETS.filter((id) => !world.planets.find((p) => p.id === id).surveyed);
    const next = world.planets.find((p) => p.id === left[0]);
    return { text: `Survey the inner worlds (${3 - left.length}/3)`, target: next ? planetPosition(world, next) : null, label: next ? next.name : '' };
  }
  if (world.stage === 1) {
    const left = OUTER_PLANETS.filter((id) => !world.planets.find((p) => p.id === id).surveyed);
    const next = world.planets.find((p) => p.id === left[0]);
    return { text: `Survey the outer worlds (${4 - left.length}/4)`, target: next ? planetPosition(world, next) : null, label: next ? next.name : '' };
  }
  if (world.stage === 2) {
    const a = world.anomalies.find((x) => x.main);
    return { text: 'Find the derelict Aurelia — scan with SPACE', target: a.revealed ? { x: a.x, y: a.y } : null, label: a.revealed ? a.name : 'Unknown signal' };
  }
  const home = world.stations.find((s) => s.home);
  return { text: 'Return to Port Meridian', target: stationPosition(world, home), label: 'Port Meridian' };
}

export function finalScore(world) {
  const timeBonus = Math.max(0, Math.round((3600 - world.elapsed) * 0.5));
  return world.creditsEarned + world.discoveries * 150 + timeBonus;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
