// The canvas renderer for When the Mountain Calls: the ASCII map on
// the left, the quest panel on the right, and the title / pause /
// help / end screens. Everything is drawn with one monospace font;
// the map must read at a glance, even shrunk to a contact sheet.
import { MAP_W, MAP_H, TILE, REGION_NAMES, GEAR, STANCES } from './config.js';
import { regionOf, tileAt, viewRadius, clueText } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';

const CELL_W = 16;
const CELL_H = 20;
const MAP_PX_W = MAP_W * CELL_W; // 960
const MAP_PX_H = MAP_H * CELL_H; // 600
const TOP_BAR = 44;
const BOTTOM_BAR = 36;
const HUD_W = 320;
const CANVAS_W = MAP_PX_W + HUD_W; // 1280
const CANVAS_H = TOP_BAR + MAP_PX_H + BOTTOM_BAR; // 680

const TILE_STYLE = {
  [TILE.ROCK]: { ch: '#', fg: '#54657a', bg: '#131c28' },
  [TILE.TRAIL]: { ch: '.', fg: '#9aa7b5', bg: '#1a2432' },
  [TILE.SCREE]: { ch: ',', fg: '#8a7f6a', bg: '#1a2432' },
  [TILE.SNOW]: { ch: '~', fg: '#cfe4f5', bg: '#22303f' },
  [TILE.ICE]: { ch: '=', fg: '#7fd4e8', bg: '#16283a' },
  [TILE.CLIFF]: { ch: '^', fg: '#b59a6a', bg: '#1c2430' },
  [TILE.PINE]: { ch: 'T', fg: '#3f7d4a', bg: '#14201a' },
  [TILE.BOULDER]: { ch: 'O', fg: '#8d99a8', bg: '#1a2432' },
  [TILE.HUT]: { ch: 'H', fg: '#ffd23f', bg: '#2a2113' },
};

const ITEM_STYLE = {
  GEAR: { ch: '/', fg: '#ffd23f' },
  HERB: { ch: '!', fg: '#7dff8a' },
  RATION: { ch: '%', fg: '#ffb35a' },
  CLUE: { ch: '?', fg: '#ffffff' },
  RELIC: { ch: '*', fg: '#fff06a' },
  SHRINE: { ch: '&', fg: '#c792ff' },
};

export function createRenderer(canvas) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  function cell(x, y, ch, fg, bg) {
    const px = x * CELL_W;
    const py = TOP_BAR + y * CELL_H;
    ctx.fillStyle = bg;
    ctx.fillRect(px, py, CELL_W, CELL_H);
    ctx.fillStyle = fg;
    ctx.fillText(ch, px + CELL_W / 2, py + CELL_H / 2 + 1);
  }

  function drawMap(state) {
    const p = state.player;
    const radius = viewRadius(state);
    ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const tile = tileAt(state, x, y);
        const style = TILE_STYLE[tile] || TILE_STYLE[TILE.TRAIL];
        const item = state.items.get(`${x},${y}`);
        const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
        const seen = dist <= radius;
        if (item) {
          const is = ITEM_STYLE[item.kind];
          cell(x, y, is.ch, seen ? is.fg : '#4a5568', seen ? style.bg : '#111927');
        } else {
          cell(x, y, style.ch, seen ? style.fg : '#3d4a5e', seen ? style.bg : '#111927');
        }
      }
    }
    // Enemies, then the adventurer on top.
    for (const e of state.enemies) {
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dist > radius) continue;
      const def = { GOAT: '#d8b36a', WOLF: '#b8c4cc', BANDIT: '#e08a5a', WRAITH: '#9be8ff', BEAST: '#ff6b6b' }[e.kind];
      const tile = tileAt(state, e.x, e.y);
      const bg = (TILE_STYLE[tile] || TILE_STYLE[TILE.TRAIL]).bg;
      cell(e.x, e.y, e.ch, e.telegraph ? '#ff2e63' : def, bg);
    }
    cell(p.x, p.y, '@', '#ffd23f', '#3a2f10');
  }

  function bar(x, y, w, frac, fg, bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, Math.max(0, Math.round(w * frac)), 12);
  }

  function drawHud(state, screen) {
    const x0 = MAP_PX_W + 12;
    const w = HUD_W - 24;
    let y = TOP_BAR + 8;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const line = (text, fg, size) => {
      ctx.font = `${size || 13}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillStyle = fg || '#c9d1d9';
      ctx.fillText(text, x0, y);
      y += (size || 13) + 5;
    };
    const wrap = (text, fg, size) => {
      ctx.font = `${size || 13}px ui-monospace, Menlo, Consolas, monospace`;
      const words = text.split(' ');
      let cur = '';
      for (const word of words) {
        if (ctx.measureText(`${cur} ${word}`.trim()).width > w && cur) {
          line(cur, fg, size);
          cur = word;
        } else {
          cur = `${cur} ${word}`.trim();
        }
      }
      if (cur) line(cur, fg, size);
    };

    line('WHEN THE MOUNTAIN CALLS', '#ffd23f', 14);
    line(`Seed ${state.seed}  ·  Turn ${state.turns}`, '#8a97a5', 12);
    const region = regionOf(state.player.x, state.player.y);
    line(`Region ${region}/9 — ${REGION_NAMES[region - 1]}`, '#e8f0f8', 13);
    y += 4;
    ctx.fillStyle = '#2c3644';
    ctx.fillRect(x0, y, w, 1);
    y += 8;
    line('QUEST', '#ffd23f', 12);
    wrap(state.quest.name, '#ffffff', 13);
    wrap(state.questDone ? 'DONE — return to Base Camp (H)!' : state.quest.goal, '#c9d1d9', 12);
    y += 2;
    line('CLUE', '#ffd23f', 12);
    wrap(state.clueRead ? clueText(state) : 'Not found yet — a “?” scroll lies on the lower trail.', '#c9d1d9', 12);
    y += 2;
    line('GEAR', '#ffd23f', 12);
    const gearNames = Object.keys(GEAR).filter((g) => state.player.gear.has(g)).map((g) => GEAR[g].name);
    wrap(gearNames.length ? gearNames.join(' · ') : 'None yet — gear gates the dangers ahead.', '#c9d1d9', 12);
    y += 2;
    const p = state.player;
    line(`HP ${p.hp}/${p.maxHp}`, '#ffffff', 13);
    bar(x0, y, w, p.hp / p.maxHp, p.hp <= 5 ? '#ff6b6b' : '#7dff8a', '#2c3644');
    y += 18;
    line(`Stamina ${p.stamina}/${p.maxStamina}`, '#ffffff', 13);
    bar(x0, y, w, p.stamina / p.maxStamina, '#7fb8ff', '#2c3644');
    y += 18;
    const stance = STANCES[p.stance];
    line(`Stance: ${stance.name}  [1/2/3]`, '#e8f0f8', 12);
    wrap(stance.blurb, '#8a97a5', 11);
    if (state.blizzard) {
      y += 2;
      line('!! BLIZZARD — the pass has changed !!', '#ff6b6b', 12);
    }
    y += 6;
    ctx.fillStyle = '#2c3644';
    ctx.fillRect(x0, y, w, 1);
    y += 8;
    line('LOG', '#ffd23f', 12);
    for (const msg of state.log.slice(-4)) wrap(`> ${msg}`, '#c9d1d9', 11);
    if (screen === SCREEN_OVER) {
      y += 6;
      line(state.won ? '*** YOU MADE IT HOME ***' : '*** THE MOUNTAIN KEEPS YOU ***', state.won ? '#7dff8a' : '#ff6b6b', 14);
      wrap(state.won
        ? `Quest complete in ${state.turns} turns. Regions visited: ${state.visited.size}/9.`
        : `You died: ${state.deathCause}. ${state.turns} turns, ${state.visited.size}/9 regions.`,
      '#ffffff', 12);
      wrap('Press Enter to climb again — a new seed, a new mountain.', '#8a97a5', 11);
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, 0, CANVAS_W, TOP_BAR);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#e8f0f8';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 12, TOP_BAR / 2 + 1);
    ctx.textAlign = 'right';
    ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#8a97a5';
    const region = regionOf(state.player.x, state.player.y);
    ctx.fillText(`Seed ${state.seed} · Region ${region}/9 · ${state.quest.name}`, CANVAS_W - 12, TOP_BAR / 2 + 1);
    ctx.fillStyle = '#2c3644';
    ctx.fillRect(0, TOP_BAR - 1, CANVAS_W, 1);
  }

  function drawBottomBar() {
    const y = TOP_BAR + MAP_PX_H;
    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, y, CANVAS_W, BOTTOM_BAR);
    ctx.fillStyle = '#2c3644';
    ctx.fillRect(0, y, CANVAS_W, 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#8a97a5';
    ctx.fillText('Move: arrows / WASD / hjkl · Wait: Space · Stance: 1 Aggressive  2 Guarded  3 Swift · P pause · ? help', 12, y + BOTTOM_BAR / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillText('Art: all glyphs drawn in code — no external assets.', CANVAS_W - 12, y + BOTTOM_BAR / 2 + 1);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 12, 19, 0.82)';
    ctx.fillRect(0, TOP_BAR, MAP_PX_W, MAP_PX_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = TOP_BAR + 90;
    ctx.font = 'bold 34px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = accent || '#ffd23f';
    ctx.fillText(title, MAP_PX_W / 2, y);
    y += 56;
    ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
    for (const text of lines) {
      ctx.fillStyle = '#c9d1d9';
      ctx.fillText(text, MAP_PX_W / 2, y);
      y += 26;
    }
  }

  function draw(state, screen, best) {
    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawTopBar(state);
    drawMap(state);
    drawHud(state, screen);
    drawBottomBar();
    if (screen === SCREEN_TITLE) {
      overlay('WHEN THE MOUNTAIN CALLS', [
        'An original ASCII roguelike. Nine regions, one adventurer (@),',
        `one quest: ${state.quest.name}.`,
        '',
        state.quest.goal,
        '',
        'Find gear to pass the dangers: crampons for ice, rope for cliffs,',
        'a lantern for the dark, a pickaxe for boulders. Fight, guard, or',
        'run — and lure foes onto the ice. Finish the quest, then climb',
        'home: the pass will not be the same on the way back.',
        '',
        'Press Enter to begin the climb.',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The mountain waits.', '', 'Press P or Enter to keep climbing.']);
    } else if (screen === SCREEN_HELP) {
      overlay('HOW TO CLIMB', [
        'Arrows / WASD / hjkl — move (bump a foe to attack)',
        'Space — wait and catch your breath (+2 stamina)',
        '1 Aggressive (+2 attack, take +1) · 2 Guarded (-1 attack, take 2 less)',
        '3 Swift (move twice a turn, -1 attack)',
        '',
        'Ice (=) slips without crampons · Snow (~) costs 2 stamina',
        'Cliffs (^) need a rope · Boulders (O) need a pickaxe',
        'A wraith gathering frost is about to hit hard — step back!',
        '',
        'Finish the quest, then return to the hut (H) at Base Camp.',
        'Press ? or Esc to close this help.',
      ]);
    } else if (screen === SCREEN_OVER) {
      overlay(state.won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU', [
        state.won
          ? `${state.quest.name} — complete in ${state.turns} turns.`
          : `You died: ${state.deathCause}.`,
        `Seed ${state.seed} · ${state.turns} turns · ${state.visited.size}/9 regions visited`,
        state.won ? 'The relic is safe. The mountain calls again.' : 'The mountain calls again — press Enter to climb anew.',
      ], state.won ? '#7dff8a' : '#ff6b6b');
    }
  }

  return { draw, width: CANVAS_W, height: CANVAS_H };
}
