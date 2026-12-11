// Keyboard (and click-to-start) input for When the Mountain Calls.
// Arrow keys, WASD and vi keys move; Space waits; 1/2/3 pick a stance;
// Enter confirms; P pauses; ? shows help. Actions are queued and
// drained once per game turn so a held key never skips a turn.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HELP = 4;

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function createInput(canvas) {
  let move = [0, 0];
  let queued = false;
  let actions = 0;
  let stanceKey = null;

  function onKey(event) {
    const key = event.key;
    if (MOVE_KEYS[key]) {
      move = MOVE_KEYS[key];
      queued = true;
      event.preventDefault();
      return;
    }
    if (key === ' ' || key === '.') {
      move = [0, 0];
      queued = true;
      event.preventDefault();
      return;
    }
    if (key === 'Enter') { actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if (key === 'p' || key === 'P' || key === 'Escape') { actions |= ACTION_PAUSE; return; }
    if (key === '?') { actions |= ACTION_HELP; return; }
    if (key === '1') { stanceKey = 'AGGRESSIVE'; return; }
    if (key === '2') { stanceKey = 'GUARDED'; return; }
    if (key === '3') { stanceKey = 'SWIFT'; return; }
  }

  function onClick() {
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('click', onClick);

  return {
    /** The next queued move, or null when no key is waiting. */
    takeMove() {
      if (!queued) return null;
      queued = false;
      return move;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeStance() {
      const s = stanceKey;
      stanceKey = null;
      return s;
    },
  };
}
