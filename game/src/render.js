// Everything the eye sees: the starfield, the sun, planets, stations, asteroids,
// the ship, particles, the scan pulse and the compass. All drawing is canvas 2D,
// all art is code — no image files. The camera follows the ship.

import { FONT, PALETTE, SHIP, SUN, SYSTEM_RADIUS } from './config.js';
import { currentObjective, planetPosition, stationPosition } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 1280;
  let viewH = 720;
  let camX = 0;
  let camY = 0;
  let zoom = 0.9;

  function resize(w, h) {
    viewW = w;
    viewH = h;
    canvas.width = w;
    canvas.height = h;
  }

  function setCamera(x, y, z) {
    camX = x;
    camY = y;
    zoom = z;
  }

  function toScreen(wx, wy) {
    return { x: (wx - camX) * zoom + viewW / 2, y: (wy - camY) * zoom + viewH / 2 };
  }

  function drawStars(world) {
    for (const star of world.stars) {
      const p = toScreen(star.x * (0.25 + star.layer * 0.2), star.y * (0.25 + star.layer * 0.2));
      if (p.x < -4 || p.x > viewW + 4 || p.y < -4 || p.y > viewH + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(world.time * 1.4 + star.tw);
      ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(p.x, p.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(world) {
    const p = toScreen(0, 0);
    const r = SUN.radius * zoom;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
    const flaring = world.flare.state !== 'calm';
    glow.addColorStop(0, flaring ? 'rgba(255, 120, 60, 0.55)' : 'rgba(255, 190, 90, 0.5)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
    const body = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#fff7d6');
    body.addColorStop(0.55, '#ffd166');
    body.addColorStop(1, '#ff7a2f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlanet(world, planet) {
    const pos = planetPosition(world, planet);
    const p = toScreen(pos.x, pos.y);
    const r = planet.radius * zoom;
    if (p.x < -r * 3 || p.x > viewW + r * 3 || p.y < -r * 3 || p.y > viewH + r * 3) return;
    // Atmosphere halo.
    const halo = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.9);
    halo.addColorStop(0, planet.accent + '44');
    halo.addColorStop(1, planet.accent + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(p.x - r * 2, p.y - r * 2, r * 4, r * 4);
    // Body with a day side: light comes from the sun, at the origin.
    const sunDir = Math.atan2(-pos.y, -pos.x);
    const lx = p.x + Math.cos(sunDir) * r * 0.35;
    const ly = p.y + Math.sin(sunDir) * r * 0.35;
    const body = ctx.createRadialGradient(lx, ly, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, planet.base);
    body.addColorStop(0.75, planet.base);
    body.addColorStop(1, '#0a0d1a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: land patches and craters, clipped to the disc.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    for (const m of planet.marks) {
      const mx = p.x + Math.cos(m.a) * m.d * r;
      const my = p.y + Math.sin(m.a) * m.d * r;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = planet.land;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Night side shading on the far side from the sun.
    const shade = ctx.createLinearGradient(
      p.x + Math.cos(sunDir) * r, p.y + Math.sin(sunDir) * r,
      p.x - Math.cos(sunDir) * r, p.y - Math.sin(sunDir) * r,
    );
    shade.addColorStop(0, 'rgba(4,6,15,0)');
    shade.addColorStop(1, 'rgba(4,6,15,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
    // Rings for the gas giant.
    if (planet.rings) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(232, 180, 120, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 180, 120, 0.25)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.95, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawBodyLabel(p, planet.name, planet.surveyed, planet.radius * zoom);
    if (planet.surveyed) drawSurveyTick(p, r);
  }

  function drawBodyLabel(p, name, done, r) {
    ctx.font = `600 ${Math.max(11, Math.round(13 * zoom + 2))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = done ? PALETTE.good : PALETTE.text;
    ctx.fillText(name, p.x, p.y + r + 20);
  }

  function drawSurveyTick(p, r) {
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawStation(world, station) {
    const pos = stationPosition(world, station);
    const p = toScreen(pos.x, pos.y);
    const r = station.radius * zoom;
    if (p.x < -r * 3 || p.x > viewW + r * 3 || p.y < -r * 3 || p.y > viewH + r * 3) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(world.time * 0.25);
    ctx.strokeStyle = '#9db8e8';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 1.5, 0);
    ctx.lineTo(r * 1.5, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(2, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, r * 0.3), 0, Math.PI * 2);
    ctx.fill();
    drawBodyLabel(p, station.name, false, station.radius * zoom);
    if (station.home) {
      ctx.font = `600 11px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.fillText('HOME', p.x, p.y + r + 36);
    }
  }

  function drawAsteroids(world) {
    ctx.fillStyle = '#7a6a58';
    ctx.strokeStyle = '#4a4036';
    ctx.lineWidth = 1;
    for (const rock of world.asteroids) {
      const p = toScreen(rock.x, rock.y);
      const r = rock.r * zoom;
      if (p.x < -r * 2 || p.x > viewW + r * 2 || p.y < -r * 2 || p.y > viewH + r * 2) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i++) {
        const a = rock.rot + (i / rock.verts.length) * Math.PI * 2;
        const rr = r * rock.verts[i];
        const vx = p.x + Math.cos(a) * rr;
        const vy = p.y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawAnomalies(world) {
    for (const a of world.anomalies) {
      if (!a.revealed) continue;
      const p = toScreen(a.x, a.y);
      const pulse = 1 + 0.18 * Math.sin(world.time * 3);
      const r = a.radius * zoom * pulse;
      ctx.strokeStyle = a.found ? PALETTE.good : '#ff9df5';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = a.found ? PALETTE.good : '#ff9df5';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(3, r * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `600 ${Math.max(11, Math.round(12 * zoom + 2))}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = a.found ? PALETTE.good : '#ff9df5';
      ctx.fillText(a.found ? `${a.name} ✓` : a.name, p.x, p.y + r + 30);
    }
  }

  function drawShip(world) {
    const ship = world.ship;
    const p = toScreen(ship.x, ship.y);
    const s = zoom;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    // Engine flame while thrusting.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-14 * s, 0, (-14 - flick) * s, 0);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -5 * s);
      ctx.lineTo((-14 - flick) * s, 0);
      ctx.lineTo(-12 * s, 5 * s);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a survey cutter with a swept nose, side pods and a lit cockpit.
    ctx.fillStyle = '#dfe9ff';
    ctx.strokeStyle = '#7d92b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18 * s, 0);
    ctx.lineTo(-6 * s, -10 * s);
    ctx.lineTo(-14 * s, -6 * s);
    ctx.lineTo(-10 * s, 0);
    ctx.lineTo(-14 * s, 6 * s);
    ctx.lineTo(-6 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2e6fb0';
    ctx.beginPath();
    ctx.moveTo(14 * s, 0);
    ctx.lineTo(2 * s, -5 * s);
    ctx.lineTo(2 * s, 5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(6 * s, 0, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Survey progress ring around the ship.
    if (ship.surveyTarget && ship.surveyProgress > 0) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.scan;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2);
      ctx.stroke();
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.scan;
      ctx.fillText(`SURVEYING ${Math.round(ship.surveyProgress * 100)}%`, p.x, p.y - 42);
    }
  }

  function drawParticles(world) {
    for (const pt of world.particles) {
      const p = toScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pt.size * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScan(world) {
    if (!world.scan) return;
    const p = toScreen(world.scan.x, world.scan.y);
    const r = world.scan.r * zoom;
    ctx.strokeStyle = `rgba(127, 212, 255, ${Math.max(0, 0.8 - world.scan.age)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 212, 255, ${Math.max(0, 0.35 - world.scan.age * 0.3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawWaypoint(world) {
    if (!world.waypoint) return;
    const p = toScreen(world.waypoint.x, world.waypoint.y);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y);
    ctx.lineTo(p.x + 18, p.y);
    ctx.moveTo(p.x, p.y - 18);
    ctx.lineTo(p.x, p.y + 18);
    ctx.stroke();
  }

  function drawCompass(world) {
    const obj = currentObjective(world);
    if (!obj.target || world.over) return;
    const ship = world.ship;
    const dx = obj.target.x - ship.x;
    const dy = obj.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const targetScreen = toScreen(obj.target.x, obj.target.y);
    if (targetScreen.x > 30 && targetScreen.x < viewW - 30 && targetScreen.y > 30 && targetScreen.y < viewH - 30) return;
    const angle = Math.atan2(dy, dx);
    const cx = viewW / 2 + Math.cos(angle) * Math.min(viewW, viewH) * 0.36;
    const cy = viewH / 2 + Math.sin(angle) * Math.min(viewW, viewH) * 0.36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`${obj.label} — ${Math.round(dist)}u`, cx, cy + 26);
  }

  function drawWorld(world, opts = {}) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, viewW, viewH);
    // Faint orbit guides for the inner planets.
    ctx.strokeStyle = 'rgba(120, 150, 220, 0.10)';
    ctx.lineWidth = 1;
    for (const planet of world.planets) {
      const p = toScreen(0, 0);
      ctx.beginPath();
      ctx.arc(p.x, p.y, planet.orbit * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawStars(world);
    drawSun(world);
    drawAsteroids(world);
    for (const planet of world.planets) drawPlanet(world, planet);
    for (const station of world.stations) drawStation(world, station);
    drawAnomalies(world);
    drawScan(world);
    drawParticles(world);
    drawWaypoint(world);
    drawShip(world);
    if (opts.compass !== false) drawCompass(world);
  }

  return { resize, setCamera, toScreen, drawWorld, get viewW() { return viewW; }, get viewH() { return viewH; } };
}
