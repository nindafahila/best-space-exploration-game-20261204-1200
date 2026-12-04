// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, play, paused, help, game over and win.
//
// ?seed=N fixes the system. ?shot=1-start|2-survey|3-planet|4-complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_ANOMALY, EVENT_DOCK, EVENT_FLARE, EVENT_HIT, EVENT_LOSE, EVENT_SCAN,
  EVENT_SCOOP, EVENT_SURVEY, EVENT_WIN, createWorld, finalScore, planetPosition, stationPosition, stepWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { drawEnd, drawHelp, drawHud, drawPaused, drawTitle } from './hud.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
world.seed = seed;
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}

function runShot(name) {
  resize();
  const scene = stageShot(name, world);
  renderer.setCamera(scene.camera.x, scene.camera.y, scene.camera.zoom);
  let painted = 0;
  function paint() {
    renderer.drawWorld(world, { compass: scene.screen !== 'title' });
    if (scene.screen === 'title') drawTitle(ctxOf(), world, renderer.viewW, renderer.viewH, readBest());
    else if (scene.screen === 'play') drawHud(ctxOf(), world, renderer.viewW, renderer.viewH, 'play');
    else if (scene.screen === 'win') drawEnd(ctxOf(), world, renderer.viewW, renderer.viewH, readBest(), true);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function ctxOf() {
  return canvas.getContext('2d');
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => {
    const rect = canvas.getBoundingClientRect();
    const wx = (sx - rect.left - renderer.viewW / 2) / camera.zoom + camera.x;
    const wy = (sy - rect.top - renderer.viewH / 2) / camera.zoom + camera.y;
    return { x: wx, y: wy };
  });
  const camera = { x: world.ship.x, y: world.ship.y, zoom: 0.9, targetZoom: 0.9 };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createWorld(createRandom(seed));
    Object.assign(world, fresh);
    world.seed = seed;
    camera.x = world.ship.x;
    camera.y = world.ship.y;
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Playing. Survey the inner worlds.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const score = finalScore(world);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(won ? 'Expedition complete.' : `Expedition lost. ${world.loseReason}`);
  }

  function handleEvents(events) {
    if (events & EVENT_SURVEY) sound.chime();
    if (events & EVENT_ANOMALY) sound.chime();
    if (events & EVENT_DOCK) sound.dock();
    if (events & EVENT_HIT) { sound.hit(); announce('Asteroid hit. Hull damaged.'); }
    if (events & EVENT_FLARE) sound.alarm();
    if (events & EVENT_SCAN) sound.ping();
    if (events & EVENT_SCOOP) announce('Scooping Helium-3.');
    if (events & EVENT_WIN) { sound.win(); endGame(true); }
    if (events & EVENT_LOSE) { sound.alarm(); endGame(false); }
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_HELP && (screen === SCREEN_PLAY || screen === SCREEN_HELP)) {
      screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
      announce(screen === SCREEN_HELP ? 'Help.' : 'Playing.');
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    sound.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (click.right) {
      world.waypoint = null;
      world.selected = null;
      return;
    }
    // Clicking a body tracks it and flies to it; clicking empty space sets a waypoint.
    // The waypoint holds a live reference, so it follows the body as it orbits.
    let found = null;
    let foundDist = 70;
    for (const p of world.planets) {
      const pp = planetPosition(world, p);
      const d = Math.hypot(pp.x - click.x, pp.y - click.y);
      if (d < p.radius + foundDist) { found = { name: p.name, kind: 'planet', id: p.id }; foundDist = d; }
    }
    for (const s of world.stations) {
      const sp = stationPosition(world, s);
      const d = Math.hypot(sp.x - click.x, sp.y - click.y);
      if (d < s.radius + foundDist) { found = { name: s.name, kind: 'station', id: s.id }; foundDist = d; }
    }
    for (const a of world.anomalies) {
      if (!a.revealed) continue;
      const d = Math.hypot(a.x - click.x, a.y - click.y);
      if (d < 60 + foundDist) { found = { name: a.name, kind: 'anomaly', id: a.id }; foundDist = d; }
    }
    if (found) {
      world.selected = found;
      world.waypoint = { kind: found.kind, id: found.id };
      announce(`Autopilot to ${found.name}.`);
    } else {
      world.selected = null;
      world.waypoint = { kind: 'point', x: click.x, y: click.y };
    }
  }

  function step(actionBits) {
    const move = input.movement();
    const controls = {
      thrust: move.thrust,
      turn: move.turn,
      brake: move.brake,
      scan: !!(actionBits & ACTION_SCAN),
      interact: move.interact,
      interactPressed: input.takeInteractPressed(),
      waypoint: world.waypoint,
    };
    const events = stepWorld(world, STEP, controls);
    world.waypoint = controls.waypoint;
    sound.setThrust(world.ship.thrusting && screen === SCREEN_PLAY);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    handleClick();
    const wheel = input.takeWheel();
    if (wheel !== 0) camera.targetZoom = Math.max(0.55, Math.min(1.5, camera.targetZoom * (wheel > 0 ? 0.9 : 1.11)));
    camera.zoom += (camera.targetZoom - camera.zoom) * 0.12;
    if (screen === SCREEN_TITLE) {
      world.time += STEP;
      camera.x = world.ship.x + Math.sin(world.time * 0.05) * 60;
      camera.y = world.ship.y + Math.cos(world.time * 0.04) * 40;
    } else if (screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
      camera.x = world.ship.x;
      camera.y = world.ship.y;
    } else {
      accumulator = 0;
      sound.setThrust(false);
    }
    renderer.setCamera(camera.x, camera.y, camera.zoom);
    renderer.drawWorld(world);
    const ctx = ctxOf();
    if (screen === SCREEN_TITLE) drawTitle(ctx, world, renderer.viewW, renderer.viewH, best);
    else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_HELP) {
      drawHud(ctx, world, renderer.viewW, renderer.viewH, screen);
      if (screen === SCREEN_PAUSED) drawPaused(ctx, renderer.viewW, renderer.viewH);
      if (screen === SCREEN_HELP) drawHelp(ctx, renderer.viewW, renderer.viewH);
    } else if (screen === SCREEN_OVER) drawEnd(ctx, world, renderer.viewW, renderer.viewH, best, false);
    else if (screen === SCREEN_WIN) drawEnd(ctx, world, renderer.viewW, renderer.viewH, best, true);
  }

  // Leaving the tab pauses a running game rather than letting asteroids hit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  window.addEventListener('resize', resize);
  resize();
  announce('Aurelia Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
