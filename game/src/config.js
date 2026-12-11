// Shared constants for When the Mountain Calls: map size, tile glyphs,
// gear, enemies and the three quests. Nothing here knows about the
// canvas; render.js turns these values into colours and letters.
export const MAP_W = 60;
export const MAP_H = 30;
export const REGIONS = 3; // 3x3 grid of regions = 9 regions
export const REGION_W = Math.floor(MAP_W / REGIONS);
export const REGION_H = Math.floor(MAP_H / REGIONS);

export const TILE = {
  ROCK: '#',
  TRAIL: '.',
  SCREE: ',',
  SNOW: '~',
  ICE: '=',
  CLIFF: '^',
  PINE: 'T',
  BOULDER: 'O',
  HUT: 'H',
};

export const REGION_NAMES = [
  'Base Camp', 'Pinewood Trail', 'Icefall Steps',
  'Goat Pastures', 'The Crevasse', 'Windy Ridge',
  'Dark Hollow', 'The Whiteout', 'The Summit',
];

export const QUESTS = {
  RELIC: {
    key: 'RELIC',
    name: 'Recover the Relic',
    goal: 'Find the Sunstone Relic on the Summit and carry it home.',
    targetTile: '*',
    targetName: 'Sunstone Relic',
  },
  CURSE: {
    key: 'CURSE',
    name: 'Break the Frost Curse',
    goal: 'Break the curse at the shrine in the Dark Hollow. You need light.',
    targetTile: '&',
    targetName: 'Cursed Shrine',
  },
  BEAST: {
    key: 'BEAST',
    name: 'Drive Out the Beast',
    goal: 'Drive the White Beast from the Summit, then get home alive.',
    targetTile: 'B',
    targetName: 'The White Beast',
  },
};

export const GEAR = {
  CRAMPONS: { key: 'CRAMPONS', name: 'Crampons', glyph: '/', blurb: 'Grip the ice: no more slipping on frozen ground.' },
  ROPE: { key: 'ROPE', name: 'Climbing Rope', glyph: '/', blurb: 'Climb cliff faces that would turn anyone else back.' },
  LANTERN: { key: 'LANTERN', name: 'Storm Lantern', glyph: '/', blurb: 'See far in the dark and the whiteout; light breaks the curse.' },
  PICKAXE: { key: 'PICKAXE', name: 'Pickaxe', glyph: '/', blurb: 'Smash boulders blocking the trail.' },
  SWORD: { key: 'SWORD', name: 'Summit Sword', glyph: '/', blurb: '+2 damage on every strike.' },
};

// kind -> { ch, name, hp, atk, sight, colour }
export const ENEMIES = {
  GOAT: { ch: 'g', name: 'mountain goat', hp: 4, atk: 1, sight: 5, colour: '#d8b36a' },
  WOLF: { ch: 'w', name: 'grey wolf', hp: 6, atk: 2, sight: 8, colour: '#b8c4cc' },
  BANDIT: { ch: 'b', name: 'trail bandit', hp: 5, atk: 2, sight: 7, colour: '#e08a5a' },
  WRAITH: { ch: 'W', name: 'ice wraith', hp: 10, atk: 2, sight: 7, colour: '#9be8ff' },
  BEAST: { ch: 'B', name: 'the White Beast', hp: 24, atk: 4, sight: 7, colour: '#ff6b6b' },
};

export const STANCES = {
  AGGRESSIVE: { key: 'AGGRESSIVE', name: 'Aggressive', atk: 2, def: 1, steps: 1, blurb: '+2 attack, take +1 damage.' },
  GUARDED: { key: 'GUARDED', name: 'Guarded', atk: -1, def: -2, steps: 1, blurb: '-1 attack, take 2 less damage.' },
  SWIFT: { key: 'SWIFT', name: 'Swift', atk: -1, def: 0, steps: 2, blurb: 'Move twice a turn, -1 attack.' },
};

export const PLAYER_MAX_HP = 24;
export const PLAYER_MAX_STAMINA = 10;
