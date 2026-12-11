// The mountain: seeded generation of nine connected regions, and the
// turn-by-turn rules — movement, hazards, combat, gear, the quest and
// the changed pass on the way home. No canvas code lives here.
import {
  MAP_W, MAP_H, REGIONS, REGION_W, REGION_H, TILE, REGION_NAMES,
  QUESTS, GEAR, ENEMIES, STANCES, PLAYER_MAX_HP, PLAYER_MAX_STAMINA,
} from './config.js';

const QUEST_KEYS = ['RELIC', 'CURSE', 'BEAST'];

/** Region index (1..9) of a map cell. Regions run left to right, top to bottom. */
export function regionOf(x, y) {
  const col = Math.min(REGIONS - 1, Math.floor(x / REGION_W));
  const row = Math.min(REGIONS - 1, Math.floor(y / REGION_H));
  return row * REGIONS + col + 1;
}

/** The centre cell of a region, jittered a little. */
function regionCentre(rng, region) {
  const col = (region - 1) % REGIONS;
  const row = Math.floor((region - 1) / REGIONS);
  return {
    x: col * REGION_W + rng.int(6, REGION_W - 6),
    y: row * REGION_H + rng.int(3, REGION_H - 3),
  };
}

function carveRoom(grid, cx, cy, w, h) {
  for (let y = cy - h; y <= cy + h; y += 1) {
    for (let x = cx - w; x <= cx + w; x += 1) {
      if (x > 0 && y > 0 && x < MAP_W - 1 && y < MAP_H - 1) grid[y][x] = TILE.TRAIL;
    }
  }
}

function carveCorridor(grid, ax, ay, bx, by, corridorTiles) {
  let x = ax;
  let y = ay;
  const mark = () => { grid[y][x] = TILE.TRAIL; corridorTiles.add(`${x},${y}`); };
  while (x !== bx) {
    mark();
    x += Math.sign(bx - x);
  }
  while (y !== by) {
    mark();
    y += Math.sign(by - y);
  }
  mark();
}

function scatter(grid, rng, glyph, count, avoid) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard += 1;
    const x = rng.int(1, MAP_W - 1);
    const y = rng.int(1, MAP_H - 1);
    if (grid[y][x] !== TILE.TRAIL) continue;
    if (avoid && avoid(x, y)) continue;
    grid[y][x] = glyph;
    placed += 1;
  }
  return placed;
}

/**
 * Build a fresh world for a seed. The seed picks exactly one quest,
 * one clue, and where every piece of gear and danger sits.
 */
export function createWorld(seed, rng) {
  const questKey = QUEST_KEYS[seed % QUEST_KEYS.length];
  const quest = QUESTS[questKey];
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(TILE.ROCK));

  const centres = [];
  for (let r = 1; r <= 9; r += 1) centres.push(regionCentre(rng, r));
  for (let r = 0; r < 9; r += 1) {
    carveRoom(grid, centres[r].x, centres[r].y, rng.int(6, 9), rng.int(3, 5));
  }
  // Connect every region to its right and lower neighbour: one pass, no islands.
  // Corridor tiles are remembered: nothing that seals a trail (pine, cliff,
  // rockfall boulder) may ever land on one, or a region could be cut off.
  const corridorTiles = new Set();
  for (let r = 0; r < 9; r += 1) {
    const col = r % REGIONS;
    const row = Math.floor(r / REGIONS);
    if (col < REGIONS - 1) carveCorridor(grid, centres[r].x, centres[r].y, centres[r + 1].x, centres[r + 1].y, corridorTiles);
    if (row < REGIONS - 1) carveCorridor(grid, centres[r].x, centres[r].y, centres[r + REGIONS].x, centres[r + REGIONS].y, corridorTiles);
  }

  const hut = centres[0];
  grid[hut.y][hut.x] = TILE.HUT;
  const start = { x: hut.x, y: hut.y + 1 };

  // Hazards and cover, kept off the hut, the start tile and the corridors
  // (a pine or cliff on a one-wide pass would seal a region for good).
  const nearStart = (x, y) => Math.abs(x - start.x) + Math.abs(y - start.y) < 4;
  const offPass = (x, y) => nearStart(x, y) || corridorTiles.has(`${x},${y}`);
  scatter(grid, rng, TILE.SNOW, 46, nearStart);
  scatter(grid, rng, TILE.ICE, 26, nearStart);
  scatter(grid, rng, TILE.CLIFF, 22, offPass);
  scatter(grid, rng, TILE.PINE, 30, offPass);
  scatter(grid, rng, TILE.SCREE, 40, nearStart);

  const state = {
    seed,
    rng, // the same seeded stream drives generation and every combat roll: one seed, one mountain, one fate
    questKey,
    quest,
    grid,
    centres,
    hut: { x: hut.x, y: hut.y },
    player: {
      x: start.x, y: start.y,
      hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
      stamina: PLAYER_MAX_STAMINA, maxStamina: PLAYER_MAX_STAMINA,
      stance: 'AGGRESSIVE',
      gear: new Set(), weapon: 0,
    },
    enemies: [],
    items: new Map(), // "x,y" -> { kind, ... } kind: gear key | 'HERB' | 'RATION' | 'CLUE' | 'RELIC' | 'SHRINE'
    turns: 0,
    visited: new Set([1]),
    questDone: false,
    passChanged: false,
    corridorTiles,
    over: false,
    won: false,
    deathCause: '',
    log: [],
    clueRead: false,
    targetRegion: questKey === 'CURSE' ? 7 : 9,
    blizzard: false,
  };

  const keyOf = (x, y) => `${x},${y}`;
  const putItem = (x, y, item) => state.items.set(keyOf(x, y), { x, y, ...item });
  const freeFloor = (region) => {
    const c = centres[region - 1];
    for (let tries = 0; tries < 200; tries += 1) {
      const x = c.x + rng.int(-5, 6);
      const y = c.y + rng.int(-3, 4);
      if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
      if (grid[y][x] === TILE.TRAIL && !state.items.has(keyOf(x, y))) return { x, y };
    }
    return c;
  };

  // The true clue, always near the start: it names the quest's region.
  const clueSpot = freeFloor(2);
  putItem(clueSpot.x, clueSpot.y, { kind: 'CLUE' });
  // Gear gates the dangers ahead: crampons before the ice, rope before
  // the cliffs, lantern before the dark, pickaxe before the boulders.
  const gearSpots = [
    ['CRAMPONS', 3], ['ROPE', 5], ['LANTERN', 6], ['PICKAXE', 4], ['SWORD', 4],
  ];
  for (const [gearKey, region] of gearSpots) {
    const spot = freeFloor(region);
    putItem(spot.x, spot.y, { kind: 'GEAR', gear: gearKey });
  }
  // Food and medicine along the way.
  for (let i = 0; i < 7; i += 1) {
    const spot = freeFloor(rng.int(2, 10));
    putItem(spot.x, spot.y, { kind: 'HERB' });
  }
  for (let i = 0; i < 6; i += 1) {
    const spot = freeFloor(rng.int(2, 10));
    putItem(spot.x, spot.y, { kind: 'RATION' });
  }
  // The quest's target, in its region.
  const targetSpot = freeFloor(state.targetRegion);
  if (questKey === 'BEAST') {
    spawnEnemy(state, 'BEAST', targetSpot.x, targetSpot.y);
  } else if (questKey === 'CURSE') {
    putItem(targetSpot.x, targetSpot.y, { kind: 'SHRINE' });
  } else {
    putItem(targetSpot.x, targetSpot.y, { kind: 'RELIC' });
  }
  // Ordinary encounters in every region past the first.
  const packs = [
    ['GOAT', 2, 3], ['GOAT', 4, 2], ['WOLF', 3, 2], ['WOLF', 6, 2],
    ['BANDIT', 5, 2], ['WRAITH', 7, 2], ['WRAITH', 8, 2], ['GOAT', 8, 2],
    ['WOLF', 9, 2], ['BANDIT', 6, 1],
  ];
  for (const [kind, region, count] of packs) {
    for (let i = 0; i < count; i += 1) {
      const spot = freeFloor(region);
      spawnEnemy(state, kind, spot.x, spot.y);
    }
  }
  return state;
}

function spawnEnemy(state, kind, x, y) {
  const def = ENEMIES[kind];
  const enemy = {
    kind, x, y, ch: def.ch, name: def.name,
    hp: def.hp, maxHp: def.hp, atk: def.atk, sight: def.sight,
    telegraph: 0,
  };
  state.enemies.push(enemy);
  return enemy;
}

// ---- turn rules ---------------------------------------------------------

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return TILE.ROCK;
  return state.grid[y][x];
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
}

function log(state, message) {
  state.log.push(message);
  if (state.log.length > 5) state.log.shift();
}

/** "a ", "an " or "" (names that already start with "the"). */
function deathArticle(name) {
  if (/^the /i.test(name)) return '';
  return /^[aeiou]/i.test(name) ? 'an ' : 'a ';
}

function hasGear(state, gear) {
  return state.player.gear.has(gear);
}

function sightRadius(state) {
  if (state.blizzard) return 4;
  let r = 8;
  if (hasGear(state, 'LANTERN')) r = 11;
  if (regionOf(state.player.x, state.player.y) === 7 && !hasGear(state, 'LANTERN')) r = 4;
  return r;
}

function canEnter(state, x, y) {
  const tile = tileAt(state, x, y);
  if (tile === TILE.ROCK || tile === TILE.PINE) return { ok: false, why: 'solid rock' };
  if (tile === TILE.BOULDER) {
    if (hasGear(state, 'PICKAXE')) return { ok: true, smash: true };
    return { ok: false, why: 'a boulder blocks the way (you need a pickaxe)' };
  }
  if (tile === TILE.CLIFF) {
    if (hasGear(state, 'ROPE')) return { ok: true };
    return { ok: false, why: 'a cliff face — you need a rope to climb it' };
  }
  return { ok: true };
}

/** Mark the quest done and let relief steady the adventurer a little. */
function questComplete(state) {
  state.questDone = true;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4);
  log(state, 'Relief floods back. (+4 HP)');
}

function playerAttack(state, enemy) {
  const stance = STANCES[state.player.stance];
  const dmg = Math.max(1, 2 + state.player.weapon + stance.atk + Math.floor(state.rng.next() * 3));
  enemy.hp -= dmg;
  log(state, `You strike the ${enemy.name} for ${dmg}.`);
  if (enemy.hp <= 0) {
    log(state, `The ${enemy.name} falls.`);
    if (enemy.kind === 'BEAST') {
      questComplete(state);
      log(state, 'The White Beast is driven out! Now get home to Base Camp.');
      changePass(state);
    }
    if (enemy.kind === 'BANDIT' && state.rng.next() < 0.6) {
      state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 3);
      log(state, 'You take the bandit’s rations. (+3 stamina)');
    }
  }
}

function pickUp(state) {
  const p = state.player;
  const item = state.items.get(`${p.x},${p.y}`);
  if (!item) return;
  if (item.kind === 'GEAR') {
    const def = GEAR[item.gear];
    p.gear.add(item.gear);
    if (item.gear === 'SWORD') p.weapon = 2;
    state.items.delete(`${p.x},${p.y}`);
    log(state, `Picked up: ${def.name}. ${def.blurb}`);
    return;
  }
  if (item.kind === 'HERB') {
    p.hp = Math.min(p.maxHp, p.hp + 6);
    state.items.delete(`${p.x},${p.y}`);
    log(state, 'Mountain herbs: +6 HP.');
    return;
  }
  if (item.kind === 'RATION') {
    p.stamina = Math.min(p.maxStamina, p.stamina + 4);
    state.items.delete(`${p.x},${p.y}`);
    log(state, 'Trail rations: +4 stamina.');
    return;
  }
  if (item.kind === 'CLUE') {
    state.clueRead = true;
    state.items.delete(`${p.x},${p.y}`);
    log(state, `CLUE: "${clueText(state)}"`);
    return;
  }
  if (item.kind === 'RELIC') {
    state.items.delete(`${p.x},${p.y}`);
    questComplete(state);
    log(state, 'You lift the Sunstone Relic! It is warm as a coal. Now get home.');
    changePass(state);
    return;
  }
  if (item.kind === 'SHRINE') {
    if (!hasGear(state, 'LANTERN')) {
      log(state, 'The shrine’s frost bites your hands. You need light to break the curse.');
      return;
    }
    state.items.delete(`${p.x},${p.y}`);
    questComplete(state);
    log(state, 'Lantern light floods the shrine — the Frost Curse breaks! Now get home.');
    changePass(state);
  }
}

export function clueText(state) {
  if (state.questKey === 'RELIC') return 'The Sunstone Relic sleeps in Region 9, the Summit, past the icefall.';
  if (state.questKey === 'CURSE') return 'The Cursed Shrine stands in Region 7, the Dark Hollow. Bring light.';
  return 'The White Beast nests in Region 9, the Summit. Bring a sharp edge.';
}

/**
 * The pass changes behind you once the quest is done: rockfall drops
 * boulders on the old trail, a blizzard closes in, the mountain wakes
 * new hunters — and a fresh gap opens in the east wall.
 */
function changePass(state) {
  if (state.passChanged) return;
  state.passChanged = true;
  state.blizzard = true;
  let dropped = 0;
  for (let tries = 0; tries < 400 && dropped < 14; tries += 1) {
    const x = Math.floor(state.rng.next() * (MAP_W - 2)) + 1;
    const y = Math.floor(state.rng.next() * (MAP_H - 2)) + 1;
    const tile = state.grid[y][x];
    if (tile !== TILE.TRAIL && tile !== TILE.SCREE) continue;
    if (state.corridorTiles.has(`${x},${y}`)) continue; // never seal the way home
    if (Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 3) continue;
    if (state.items.has(`${x},${y}`)) continue;
    state.grid[y][x] = TILE.BOULDER;
    dropped += 1;
  }
  // A new gap: a shortcut corridor from the middle of the pass homeward.
  const a = state.centres[4];
  const b = state.centres[1];
  let x = a.x;
  let y = a.y;
  while (x !== b.x) { state.grid[y][x] = TILE.TRAIL; x += Math.sign(b.x - x); }
  while (y !== b.y) { state.grid[y][x] = TILE.TRAIL; y += Math.sign(b.y - y); }
  // The mountain wakes: fresh hunters near the adventurer.
  const kinds = ['WOLF', 'WRAITH', 'BANDIT'];
  for (let i = 0; i < 3; i += 1) {
    const nx = Math.max(1, Math.min(MAP_W - 2, state.player.x + (i - 1) * 4));
    const ny = Math.max(1, Math.min(MAP_H - 2, state.player.y + 3));
    if (tileAt(state, nx, ny) === TILE.TRAIL && !enemyAt(state, nx, ny)) {
      spawnEnemy(state, kinds[i], nx, ny);
    }
  }
  log(state, 'THE PASS CHANGES: rockfall! A blizzard rolls in, hunters wake, a new gap opens east.');
}

function enemyTurn(state, enemy) {
  if (enemy.hp <= 0 || state.over) return;
  const p = state.player;
  const dist = Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y);
  if (dist === 1) {
    // A wraith telegraphs its killing blow: it gathers frost first.
    if (enemy.kind === 'WRAITH' && enemy.telegraph === 0) {
      enemy.telegraph = 1;
      log(state, 'The ice wraith gathers frost — its next blow will be terrible! Step back or strike now.');
      return;
    }
    let dmg = enemy.atk + (enemy.telegraph ? 3 : 0);
    enemy.telegraph = 0;
    const stance = STANCES[p.stance];
    dmg = Math.max(0, dmg + stance.def);
    if (dmg > 0) {
      p.hp -= dmg;
      log(state, `The ${enemy.name} hits you for ${dmg}.`);
    } else {
      log(state, `The ${enemy.name} strikes — your guard turns it aside.`);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      state.won = false;
      state.deathCause = `slain by ${deathArticle(enemy.name)}${enemy.name} in Region ${regionOf(p.x, p.y)}`;
    }
    return;
  }
  const awake = dist <= enemy.sight;
  if (!awake) {
    // Goats wander; everything else waits.
    if (enemy.kind === 'GOAT' && state.rng.next() < 0.5) {
      const dx = Math.floor(state.rng.next() * 3) - 1;
      const dy = Math.floor(state.rng.next() * 3) - 1;
      tryEnemyStep(state, enemy, dx, dy);
    }
    return;
  }
  // Step toward the player, one tile, preferring the longer axis.
  const dx = p.x === enemy.x ? 0 : Math.sign(p.x - enemy.x);
  const dy = p.y === enemy.y ? 0 : Math.sign(p.y - enemy.y);
  if (Math.abs(p.x - enemy.x) >= Math.abs(p.y - enemy.y)) {
    if (!tryEnemyStep(state, enemy, dx, 0)) tryEnemyStep(state, enemy, 0, dy);
  } else if (!tryEnemyStep(state, enemy, 0, dy)) {
    tryEnemyStep(state, enemy, dx, 0);
  }
}

/** An enemy step: ice is treacherous for them too — luring a foe onto it is a tactic. */
function tryEnemyStep(state, enemy, dx, dy) {
  if (dx === 0 && dy === 0) return false;
  const nx = enemy.x + dx;
  const ny = enemy.y + dy;
  const tile = tileAt(state, nx, ny);
  if (tile === TILE.ROCK || tile === TILE.PINE || tile === TILE.BOULDER || tile === TILE.CLIFF) return false;
  if (enemyAt(state, nx, ny)) return false;
  if (nx === state.player.x && ny === state.player.y) return false;
  if (tile === TILE.ICE && state.rng.next() < 0.5) {
    enemy.hp -= 2;
    log(state, `The ${enemy.name} slips on the ice and cracks against the rock! (-2)`);
    if (enemy.hp <= 0) log(state, `The ${enemy.name} falls.`);
    return true;
  }
  enemy.x = nx;
  enemy.y = ny;
  return true;
}

/**
 * One player turn: dx/dy move, or (0,0) to wait. Returns nothing; the
 * state carries the outcome in `over`, `won` and the log.
 */
export function stepTurn(state, dx, dy) {
  if (state.over) return;
  const p = state.player;
  const stance = STANCES[p.stance];
  const steps = dx === 0 && dy === 0 ? 1 : stance.steps;
  for (let s = 0; s < steps && !state.over; s += 1) {
    if (dx === 0 && dy === 0) {
      p.stamina = Math.min(p.maxStamina, p.stamina + 2);
      log(state, 'You catch your breath. (+2 stamina)');
      break;
    }
    const nx = p.x + dx;
    const ny = p.y + dy;
    const foe = enemyAt(state, nx, ny);
    if (foe) {
      playerAttack(state, foe);
      break;
    }
    const enter = canEnter(state, nx, ny);
    if (!enter.ok) {
      log(state, `Blocked: ${enter.why}.`);
      break;
    }
    if (enter.smash) {
      state.grid[ny][nx] = TILE.TRAIL;
      log(state, 'You smash the boulder aside with your pickaxe.');
    }
    const tile = tileAt(state, nx, ny);
    if (tile === TILE.ICE && !hasGear(state, 'CRAMPONS') && state.rng.next() < 0.5) {
      p.hp -= 1;
      log(state, 'You slip on the ice! (-1 HP) Crampons would steady you.');
      if (p.hp <= 0) {
        p.hp = 0;
        state.over = true;
        state.won = false;
        state.deathCause = 'slipped on the ice and never got up';
      }
      break;
    }
    if (tile === TILE.SNOW) {
      p.stamina -= 2;
      if (p.stamina < 0) {
        p.stamina = 0;
        p.hp -= 1;
        log(state, 'Deep snow wears you out. (-1 HP) Rest to recover stamina.');
      }
    }
    p.x = nx;
    p.y = ny;
    state.visited.add(regionOf(nx, ny));
    pickUp(state);
    if (state.questDone && nx === state.hut.x && ny === state.hut.y) {
      state.over = true;
      state.won = true;
      log(state, 'You made it home to Base Camp.');
      break;
    }
  }
  state.turns += 1;
  if (!state.over) {
    for (const enemy of state.enemies) enemyTurn(state, enemy);
    state.enemies = state.enemies.filter((e) => e.hp > 0);
  }
}

export function setStance(state, stanceKey) {
  if (!STANCES[stanceKey]) return;
  state.player.stance = stanceKey;
  const s = STANCES[stanceKey];
  log(state, `Stance: ${s.name}. ${s.blurb}`);
}

export function viewRadius(state) {
  return sightRadius(state);
}
