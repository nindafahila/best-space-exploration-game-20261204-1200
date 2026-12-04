// AURELIA DRIFT — every tuning number, colour and world definition in one place.
// The game is a top-down 2D survey of one star system: fly the survey ship
// SS Kestrel, scan seven planets, chase three signal anomalies, mind fuel and
// hull, and bring the expedition home to Port Meridian.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Logical play area the renderer scales to the window; the world itself is far bigger. */
export const VIEW = { width: 1280, height: 720 };

/** The star system is a disc this far from the sun at its edge. */
export const SYSTEM_RADIUS = 6200;

export const SHIP = {
  radius: 14,
  thrustAccel: 165,
  turnRate: 3.6,
  maxSpeed: 430,
  brakeDamp: 2.4,
  fuelMax: 130,
  fuelBurn: 2.6,
  hullMax: 100,
  cargoMax: 24,
  scanCost: 2,
  scanCooldown: 1.5,
  scanRadius: 950,
  surveyRange: 330,
  surveySeconds: 2.5,
  dockRange: 150,
  dockMaxSpeed: 60,
  scoopRange: 560,
  scoopRate: 12,
};

export const SUN = { radius: 250, flareWarnSeconds: 8, flareSeconds: 12, flareCycle: 85, flareRange: 1750, flareHullPerSecond: 7 };

export const ASTEROID = { hitDamage: 10, hitCooldown: 0.8 };

/** Planets of the Aurelia system, in orbit order. angle0 is the starting angle (radians),
 *  speed the orbital angular speed (radians per second). value is the survey credit,
 *  cargo the resource units a survey loads. */
export const PLANETS = [
  { id: 'veyra', name: 'Veyra', kind: 'Scorched rock', orbit: 950, angle0: 0.6, speed: 0.016, radius: 74, base: '#8a6f5c', land: '#5d4638', accent: '#d98a4b', resource: 'Titanium Ore', units: 3, value: 120 },
  { id: 'sable', name: 'Sable', kind: 'Desert world', orbit: 1450, angle0: 2.4, speed: 0.011, radius: 88, base: '#c2a15a', land: '#a67c3d', accent: '#e8c87a', resource: 'Rare Earths', units: 4, value: 140 },
  { id: 'halcyon', name: 'Halcyon', kind: 'Ocean world', orbit: 2000, angle0: 4.4, speed: 0.0085, radius: 102, base: '#2e6fb0', land: '#3f9e6d', accent: '#7fd4ff', resource: 'Water Ice', units: 5, value: 150 },
  { id: 'brumal', name: 'Brumal', kind: 'Gas giant', orbit: 2650, angle0: 1.2, speed: 0.006, radius: 168, base: '#b98a5e', land: '#8a6242', accent: '#e8b478', resource: 'Helium-3', units: 6, value: 200, rings: true },
  { id: 'ithaca', name: 'Ithaca', kind: 'Ice world', orbit: 3350, angle0: 5.3, speed: 0.0048, radius: 82, base: '#bcd6e8', land: '#7fa8c9', accent: '#ffffff', resource: 'Xenocrystal', units: 5, value: 240 },
  { id: 'ostro', name: 'Ostro', kind: 'Volcanic world', orbit: 4150, angle0: 3.1, speed: 0.0038, radius: 92, base: '#4a2c22', land: '#c2452d', accent: '#ff7a3c', resource: 'Obsidian Glass', units: 4, value: 260 },
  { id: 'nadir', name: 'Nadir', kind: 'Dwarf world', orbit: 5050, angle0: 0.2, speed: 0.0028, radius: 58, base: '#6d6a80', land: '#4a4763', accent: '#a9a4c9', resource: 'Ancient Alloy', units: 3, value: 300 },
];

/** Stations. orbitBody names the planet they circle; orbitOffset is their distance from it. */
export const STATIONS = [
  { id: 'meridian', name: 'Port Meridian', orbitBody: 'halcyon', orbitOffset: 210, angle0: 1.0, speed: 0.05, radius: 46, home: true },
  { id: 'keros', name: 'Depot Keros', orbitBody: 'brumal', orbitOffset: 300, angle0: 3.6, speed: 0.05, radius: 40 },
  { id: 'veyra-outpost', name: 'Veyra Outpost', orbitBody: 'veyra', orbitOffset: 190, angle0: 5.0, speed: 0.05, radius: 34 },
  { id: 'nadir-outpost', name: 'Nadir Outpost', orbitBody: 'ostro', orbitOffset: 230, angle0: 2.2, speed: 0.05, radius: 34 },
];

/** Signal anomalies: the derelict is the expedition's third objective; the other two pay bonus credits. */
export const ANOMALIES = [
  { id: 'aurelia', name: 'Derelict Aurelia', kind: 'Lost colony ship', x: 5450, y: -1900, radius: 30, value: 500, main: true },
  { id: 'keel', name: 'Comet Keel', kind: 'Comet', x: -3900, y: 3100, radius: 22, value: 180 },
  { id: 'cache', name: 'Signal Cache', kind: 'Old probe', x: 2600, y: 4300, radius: 18, value: 150 },
];

/** Two asteroid belts: ring bands (inner, outer radius) and how many rocks each holds. */
export const BELTS = [
  { inner: 2280, outer: 2480, count: 64 },
  { inner: 4550, outer: 4880, count: 56 },
];

export const PALETTE = {
  space: '#04060f',
  star: '#ffffff',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#dfe9ff',
  bright: '#ffffff',
  muted: '#8fa3c8',
  accent: '#ffd166',
  good: '#5ee6a8',
  warn: '#ffb454',
  bad: '#ff5d5d',
  fuel: '#ffb454',
  hull: '#5ee6a8',
  scan: '#7fd4ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'aurelia-drift.best';

/** Unit prices when cargo is sold at a station dock. */
export const UNIT_PRICE = 12;

/** Refuel / repair rates at a dock (credits per unit). */
export const FUEL_PRICE = 1 / 3;
export const REPAIR_PRICE = 1 / 2;
