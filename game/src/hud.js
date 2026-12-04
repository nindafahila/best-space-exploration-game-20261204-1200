// The interface drawn over the world: resource bars, objectives, the discovery
// log, the minimap, target readouts and the title / help / pause / end screens.

import { FONT, PALETTE, SHIP } from './config.js';
import { cargoList, currentObjective, finalScore, formatTime, planetPosition, resolveRef, stationPosition } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 4);
  ctx.fill();
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = PALETTE.bright;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h - 4);
}

export function drawHud(ctx, world, viewW, viewH, screen) {
  const ship = world.ship;
  // --- top centre: resources ---
  const topW = 560;
  const topX = (viewW - topW) / 2;
  panel(ctx, topX, 10, topW, 54);
  bar(ctx, topX + 12, 20, 150, 16, ship.fuel / SHIP.fuelMax, PALETTE.fuel, 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, topX + 174, 20, 150, 16, ship.hull / SHIP.hullMax, PALETTE.hull, 'HULL', `${Math.round(ship.hull)}`);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.bright;
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${Math.round(ship.credits)} cr`, topX + 336, 32);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`CARGO ${ship.cargoUnits}/${SHIP.cargoMax}u`, topX + 336, 50);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText(`TIME ${formatTime(world.elapsed)}`, topX + topW - 12, 32);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`SCORE ${finalScore(world)}`, topX + topW - 12, 50);

  // --- top left: objective ---
  const obj = currentObjective(world);
  panel(ctx, 12, 10, 300, 64);
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION — OBJECTIVE', 24, 28);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(obj.text, 24, 48, 276);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Discoveries ${world.discoveries}/10`, 24, 64);

  // --- top right: minimap ---
  const mapSize = 168;
  const mapX = viewW - mapSize - 12;
  const mapY = 10;
  panel(ctx, mapX - 6, mapY - 6, mapSize + 12, mapSize + 12);
  const scale = mapSize / (6200 * 2);
  const cx = mapX + mapSize / 2;
  const cy = mapY + mapSize / 2;
  const dot = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + x * scale, cy + y * scale, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    const pp = planetPosition(world, p);
    dot(pp.x, pp.y, p.surveyed ? 2 : 3.5, p.surveyed ? PALETTE.good : p.accent);
  }
  for (const s of world.stations) {
    const sp = stationPosition(world, s);
    dot(sp.x, sp.y, 2.5, '#9db8e8');
  }
  for (const a of world.anomalies) {
    if (a.revealed) dot(a.x, a.y, 3, a.found ? PALETTE.good : '#ff9df5');
  }
  if (obj.target) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx + obj.target.x * scale, cy + obj.target.y * scale, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  dot(ship.x, ship.y, 3, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // --- bottom left: discovery log ---
  const logLines = world.log.slice(-5);
  const logH = 24 + logLines.length * 18;
  panel(ctx, 12, viewH - logH - 12, 430, logH);
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 24, viewH - logH + 6);
  ctx.font = `12px ${FONT}`;
  logLines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'warn' ? PALETTE.warn : entry.kind === 'find' || entry.kind === 'quest' ? PALETTE.good : PALETTE.muted;
    ctx.fillText(entry.text, 24, viewH - logH + 26 + i * 18, 406);
  });

  // --- bottom right: target + controls ---
  const hintY = viewH - 12;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  let hint = 'W/S thrust · A/D turn · SPACE scan · E survey/dock · Click: autopilot · Wheel: zoom · H help · P pause';
  if (world.selected) {
    const sel = resolveRef(world, world.selected);
    if (sel) {
      const d = Math.hypot(sel.x - ship.x, sel.y - ship.y);
      hint = `${world.selected.name} — ${Math.round(d)}u away · ${hint}`;
    }
  }
  ctx.fillText(hint, viewW - 12, hintY);

  // --- transient centre message ---
  if (world.message && world.time < world.message.until) {
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(world.message.text, viewW / 2, 96);
  }

  // --- flare warning banner ---
  if (world.flare.state === 'warn') {
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(world.flare.timer)}s — KEEP YOUR DISTANCE FROM THE SUN`, viewW / 2, 130);
  } else if (world.flare.state === 'active') {
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.bad;
    ctx.fillText('☀ SOLAR FLARE ACTIVE — HULL BURNING NEAR THE SUN', viewW / 2, 130);
  }

  // --- low fuel / hull warnings ---
  if (ship.fuel < 20 && screen === 'play') {
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = ship.fuel < 8 ? PALETTE.bad : PALETTE.warn;
    ctx.fillText(ship.fuel < 8 ? 'FUEL CRITICAL — FIND A STATION OR SCOOP AT BRUMAL' : 'LOW FUEL', viewW / 2, viewH - 60);
  }
  if (world.adriftTimer > 0 && screen === 'play') {
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.bad;
    ctx.fillText(`ADRIFT — RESCUE IN ${Math.ceil(10 - world.adriftTimer)}s`, viewW / 2, viewH - 84);
  }
}

function dim(ctx, viewW, viewH) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
}

function bigTitle(ctx, viewW, y, title, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(title, viewW / 2, y);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(sub, viewW / 2, y + 36);
}

export function drawTitle(ctx, world, viewW, viewH, best) {
  dim(ctx, viewW, viewH);
  bigTitle(ctx, viewW, 150, 'AURELIA DRIFT', 'A deep-space survey · SS Kestrel · the Aurelia system');
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  const lines = [
    'Seven planets. Three signals. One derelict colony ship, lost for forty years.',
    'Survey every world, find the Aurelia, and bring the expedition home.',
    '',
    'W / ↑ thrust    A D / ← → turn    S brake    SPACE scan pulse    E survey / dock',
    'Click anywhere to set an autopilot waypoint · Click a planet to track it · Wheel zooms',
    'Fuel burns with every thrust — refuel at stations, or scoop Helium-3 at Brumal.',
    'Asteroids hurt. Solar flares burn. The dark rewards the curious.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 240 + i * 26));
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', viewW / 2, 470);
  if (best > 0) {
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best expedition score: ${best}`, viewW / 2, 510);
  }
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('H for help · M to mute', viewW / 2, 550);
}

export function drawHelp(ctx, viewW, viewH) {
  dim(ctx, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText('HOW TO FLY THE EXPEDITION', viewW / 2, 110);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  const lines = [
    'THRUST  W or ↑ — burns fuel. TURN  A / D or ← / →. BRAKE  S.',
    'SCAN  SPACE — a pulse that reveals hidden signals (costs 2 fuel).',
    'SURVEY  hold E near a planet (within range, flying slow) for 2.5s.',
    'DOCK  press E near a station, flying slow — sells cargo, refuels, repairs.',
    'AUTOPILOT  click anywhere to fly there. Click a planet or station to track it.',
    'SCOOP  fly close to Brumal, the gas giant, to refill fuel for free.',
    'FLARES  when the warning sounds, stay away from the sun or your hull burns.',
    'OBJECTIVES  top left. Top right is the system map. Bottom left is your log.',
    'WIN  survey all seven planets, find the derelict Aurelia, dock at Port Meridian.',
    'LOSE  hull at 0, or adrift with no fuel for 10 seconds.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 170 + i * 32));
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText('Press H or Esc to return', viewW / 2, 540);
}

export function drawPaused(ctx, viewW, viewH) {
  dim(ctx, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.bright;
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText('PAUSED', viewW / 2, 320);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('P to resume · R to restart the expedition · H for help', viewW / 2, 360);
}

export function drawEnd(ctx, world, viewW, viewH, best, won) {
  dim(ctx, viewW, viewH);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 46px ${FONT}`;
    ctx.fillText('EXPEDITION COMPLETE', viewW / 2, 170);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    ctx.fillText('The Kestrel docks at Port Meridian. The Aurelia\'s story comes home.', viewW / 2, 210);
  } else {
    ctx.fillStyle = PALETTE.bad;
    ctx.font = `700 46px ${FONT}`;
    ctx.fillText('EXPEDITION LOST', viewW / 2, 170);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    ctx.fillText(world.loseReason, viewW / 2, 210);
  }
  const score = finalScore(world);
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(`SCORE  ${score}`, viewW / 2, 290);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  const cargo = cargoList(world.ship).map((c) => `${c.name} ×${c.units}`).join('  ·  ') || 'cargo empty';
  const lines = [
    `Time in space: ${formatTime(world.elapsed)}`,
    `Discoveries: ${world.discoveries} / 10`,
    `Credits earned: ${world.creditsEarned} cr`,
    `Cargo aboard: ${cargo}`,
    `Best score: ${Math.max(best, score)}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 340 + i * 30));
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText('Press R or click to fly again', viewW / 2, 540);
}

export { cargoList };
