// Screenshot scenes for ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world, steered by a small autopilot
// that walks the map with breadth-first search, so every frame is what
// a short game really looks like and the same seed always gives the
// same frame. No scene cheats: the autopilot only presses the same
// keys a player could.
import { MAP_W, MAP_H, TILE } from './config.js';
import { stepTurn, setStance } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Walkable for the autopilot's pathfinder, given the gear it holds. */
function passable(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const tile = state.grid[y][x];
  if (tile === TILE.ROCK || tile === TILE.PINE) return false;
  if (tile === TILE.BOULDER && !state.player.gear.has('PICKAXE')) return false;
  if (tile === TILE.CLIFF && !state.player.gear.has('ROPE')) return false;
  return true;
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
}

/** Breadth-first search from the player; returns the first step toward `goal`, or null. */
function bfsStep(state, goal, avoidHerbs) {
  const start = { x: state.player.x, y: state.player.y };
  if (start.x === goal.x && start.y === goal.y) return null;
  const prev = new Map();
  const queue = [start];
  prev.set(`${start.x},${start.y}`, null);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (prev.has(key) || !passable(state, nx, ny)) continue;
      if (enemyAt(state, nx, ny) && !(nx === goal.x && ny === goal.y)) continue;
      const item = state.items.get(key);
      if (avoidHerbs && item && item.kind === 'HERB') continue;
      prev.set(key, cur);
      if (nx === goal.x && ny === goal.y) {
        // Walk back to the step after the start.
        let node = { x: nx, y: ny };
        while (prev.get(`${node.x},${node.y}`) && !(prev.get(`${node.x},${node.y}`).x === start.x && prev.get(`${node.x},${node.y}`).y === start.y)) {
          node = prev.get(`${node.x},${node.y}`);
        }
        return [node.x - start.x, node.y - start.y];
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function nearestItem(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const item of state.items.values()) {
    if (!kinds.includes(item.kind)) continue;
    const d = Math.abs(item.x - state.player.x) + Math.abs(item.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = item; }
  }
  return best;
}

/** The map item holding one named piece of gear, or null. */
function gearItem(state, gearKey) {
  for (const item of state.items.values()) {
    if (item.kind === 'GEAR' && item.gear === gearKey) return item;
  }
  return null;
}

function strongestEnemy(state) {
  let best = null;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    if (!best || e.atk > best.atk) best = e;
  }
  return best;
}

function adjacentEnemy(state) {
  const found = adjacentEnemies(state);
  return found.length ? found[0] : null;
}

/** Every foe standing beside the player, as [dx, dy, foe]. */
function adjacentEnemies(state) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const foe = enemyAt(state, state.player.x + dx, state.player.y + dy);
    if (foe) out.push([dx, dy, foe]);
  }
  return out;
}

function questTarget(state) {
  if (state.questKey === 'BEAST') {
    const beast = state.enemies.find((e) => e.kind === 'BEAST' && e.hp > 0);
    return beast ? { x: beast.x, y: beast.y } : null;
  }
  for (const item of state.items.values()) {
    if ((state.questKey === 'RELIC' && item.kind === 'RELIC') || (state.questKey === 'CURSE' && item.kind === 'SHRINE')) {
      return { x: item.x, y: item.y };
    }
  }
  return null;
}

/** One autopilot turn. `mode` is 'climb' (seek the quest) or 'hunt' (seek a fight). */
function autopilotTurn(state, mode) {
  if (state.over) return;
  const adjacent = adjacentEnemy(state);
  if (adjacent) {
    // Surrounded and hurt: slip away swift-footed instead of trading blows.
    const crowd = adjacentEnemies(state);
    if (crowd.length >= 2 && state.player.hp < state.player.maxHp) {
      setStance(state, 'SWIFT');
      let bestStep = null;
      let bestScore = Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = state.player.x + dx;
        const ny = state.player.y + dy;
        if (!passable(state, nx, ny) || enemyAt(state, nx, ny)) continue;
        let foes = 0;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (enemyAt(state, nx + ax, ny + ay)) foes += 1;
        }
        if (foes < bestScore) { bestScore = foes; bestStep = [dx, dy]; }
      }
      if (bestStep) {
        stepTurn(state, bestStep[0], bestStep[1]);
        return;
      }
    }
    // A wraith gathering frost is about to hit hard, and a hurt climber
    // guards: both call for the Guarded stance, then strike.
    if ((adjacent[2].kind === 'WRAITH' && adjacent[2].telegraph === 1) || state.player.hp <= 8) setStance(state, 'GUARDED');
    else if (state.player.stance !== 'AGGRESSIVE') setStance(state, 'AGGRESSIVE');
    stepTurn(state, adjacent[0], adjacent[1]);
    return;
  }
  // Out of breath and safe for a moment: catch it before pressing on.
  // (A reckless hunter never rests — that is how a hunt ends.)
  if (mode === 'climb' && state.player.stamina <= 2) {
    stepTurn(state, 0, 0);
    return;
  }
  let goal = null;
  if (mode === 'hunt') {
    // Crampons first: a reckless climb should still end in a fight, not a slip.
    const crampons = !state.player.gear.has('CRAMPONS') ? gearItem(state, 'CRAMPONS') : null;
    // Hunt the most dangerous foe alive: the end of a reckless climb.
    const foe = strongestEnemy(state);
    goal = crampons || (foe ? { x: foe.x, y: foe.y } : null);
  } else if (state.questDone) {
    goal = { x: state.hut.x, y: state.hut.y };
  } else {
    const clue = nearestItem(state, ['CLUE']);
    const gear = nearestItem(state, ['GEAR']);
    const target = questTarget(state);
    // Hurt? Detour for medicine before pressing on.
    const herb = state.player.hp <= 10 ? nearestItem(state, ['HERB']) : null;
    // Crampons before the ice: the first gear a climber wants.
    const crampons = !state.player.gear.has('CRAMPONS') ? gearItem(state, 'CRAMPONS') : null;
    // A curse needs light: fetch the lantern before the shrine.
    let lantern = null;
    if (state.questKey === 'CURSE' && !state.player.gear.has('LANTERN')) {
      lantern = gearItem(state, 'LANTERN');
    }
    goal = herb || crampons || lantern || clue || gear || target;
  }
  if (!goal) {
    // Nothing left to chase: wander onto the snow until the mountain wins.
    const snow = nearestSnow(state);
    if (snow) {
      const step = bfsStep(state, snow, mode === 'hunt');
      if (step) { stepTurn(state, step[0], step[1]); return; }
    }
    stepTurn(state, 0, 0);
    return;
  }
  const step = bfsStep(state, goal, mode === 'hunt');
  if (step) { stepTurn(state, step[0], step[1]); return; }
  // No path found (a foe may be standing in the only gap): step toward
  // the goal along the longer axis if that tile can be entered.
  const dx = goal.x === state.player.x ? 0 : Math.sign(goal.x - state.player.x);
  const dy = goal.y === state.player.y ? 0 : Math.sign(goal.y - state.player.y);
  const tries = Math.abs(goal.x - state.player.x) >= Math.abs(goal.y - state.player.y)
    ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
  for (const [sx, sy] of tries) {
    if (sx === 0 && sy === 0) continue;
    if (passable(state, state.player.x + sx, state.player.y + sy)) {
      stepTurn(state, sx, sy);
      return;
    }
  }
  stepTurn(state, 0, 0);
}

function nearestSnow(state) {
  let best = null;
  let bestDist = Infinity;
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if (state.grid[y][x] !== TILE.SNOW) continue;
      const d = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
      if (d < bestDist && d > 0) { bestDist = d; best = { x, y }; }
    }
  }
  return best;
}

/**
 * Drive the climb autopilot until the run ends (or `maxTurns` passes).
 * Used by the return scene's staging and by local win-ability checks.
 */
export function autoplay(state, maxTurns) {
  setStance(state, 'AGGRESSIVE');
  for (let i = 0; i < maxTurns && !state.over; i += 1) autopilotTurn(state, 'climb');
  return state;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * start: the title over a fresh mountain. play: mid-climb, an ordinary
 * encounter in progress. return: quest done, the changed pass, heading
 * home. end: the run's end, win or death, with its outcome.
 */
export function stageShot(name, state) {
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  setStance(state, 'AGGRESSIVE');
  if (name === 'play') {
    for (let i = 0; i < 70 && !state.over; i += 1) {
      autopilotTurn(state, 'climb');
      // Stop mid-encounter: a foe beside the adventurer, a real choice on screen.
      if (i >= 20 && adjacentEnemy(state)) break;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'return') {
    let doneAt = -1;
    for (let i = 0; i < 900 && !state.over; i += 1) {
      autopilotTurn(state, 'climb');
      if (state.questDone && doneAt === -1) doneAt = i;
      if (doneAt !== -1 && i - doneAt >= 12) break;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // end: a reckless climb — hunt every foe, never rest, never heal on
  // purpose — until the mountain keeps the adventurer.
  setStance(state, 'AGGRESSIVE');
  for (let i = 0; i < 2000 && !state.over; i += 1) {
    autopilotTurn(state, 'hunt');
  }
  return { screen: SCREEN_OVER };
}
