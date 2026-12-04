// Keyboard and mouse: held keys, one-shot actions, clicks as world points,
// and the wheel as a zoom control. The game loop reads it once a frame.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HELP = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;
export const ACTION_SCAN = 32;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const actions = { bits: 0 };
  let click = null;
  let wheel = 0;
  let interactPressed = false;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'Enter' || k === ' ') actions.bits |= ACTION_CONFIRM;
    if (k === 'p' || k === 'Escape') actions.bits |= ACTION_PAUSE;
    if (k === 'h') actions.bits |= ACTION_HELP;
    if (k === 'r') actions.bits |= ACTION_RESTART;
    if (k === 'm') actions.bits |= ACTION_MUTE;
    if (k === ' ') actions.bits |= ACTION_SCAN;
    if (k === 'e') interactPressed = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) click = { x: e.clientX, y: e.clientY };
    if (e.button === 2) click = { x: e.clientX, y: e.clientY, right: true };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheel += Math.sign(e.deltaY);
  }, { passive: false });

  return {
    /** Held movement state for this frame: thrust, turn (-1..1), brake, interact held. */
    movement() {
      const thrust = keys.has('w') || keys.has('ArrowUp');
      const turn = (keys.has('d') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('a') || keys.has('ArrowLeft') ? 1 : 0);
      const brake = keys.has('s') || keys.has('ArrowDown');
      const interact = keys.has('e');
      return { thrust, turn, brake, interact };
    },
    /** One-shot actions since the last read; reading clears them. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    /** A click since the last read, as a world point (or null); reading clears it. */
    takeClick() {
      const c = click;
      click = null;
      if (!c) return null;
      const world = toWorld(c.x, c.y);
      return { ...world, right: !!c.right };
    },
    /** Whether E was pressed since the last read (edge, for docking); reading clears it. */
    takeInteractPressed() {
      const v = interactPressed;
      interactPressed = false;
      return v;
    },
    /** Wheel steps since the last read; reading clears them. */
    takeWheel() {
      const w = wheel;
      wheel = 0;
      return w;
    },
  };
}
