# When the Mountain Calls — The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/nguyenhuong74/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/nguyenhuong74/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike in the browser: one adventurer (`@`) climbs a
seeded mountain pass of nine connected regions, one keyboard turn at a
time. Each seed sets exactly one quest — recover the Sunstone Relic, break
the Frost Curse, or drive out the White Beast — and hides one true clue on
the lower trail naming where the quest waits.

## How it plays

- **Move:** arrows / WASD / `hjkl`. Bump a foe to attack. `Space` waits.
- **Stances:** `1` Aggressive (+2 attack, take +1), `2` Guarded (−1 attack,
  take 2 less), `3` Swift (move twice a turn, −1 attack).
- **Gear gates danger:** crampons for the ice (`=`), a rope for cliffs
  (`^`), a storm lantern for the dark hollow (and to break the curse), a
  pickaxe for boulders (`O`), a sword for sharper strikes. Herbs (`!`)
  heal, rations (`%`) restore stamina; deep snow (`~`) wears you out.
- **Real tactical choices in ordinary encounters:** a wraith telegraphs
  its killing blow (gathering frost) — step back, guard, or strike now.
  Foes slip on ice too, so luring a wolf onto a frozen patch is a plan.
- **The pass changes behind you:** finish the quest and rockfall drops
  boulders on the old trail, a blizzard closes in, fresh hunters wake —
  and a new gap opens in the east wall. You still have to climb home to
  Base Camp (`H`) to win. Death ends the run, and the run reports its
  outcome: cause, turns, regions visited.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` fixes the mountain; `?shot=start|play|return|end&seed=N`
stages a screenshot scene (see `shots.json`).

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

No network, no build step: `game/index.html` opens in desktop Chrome
and plays offline. All art is ASCII glyphs drawn in code — no external
assets, no itch.io pack used, so there is nothing to credit.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and loop
- `game/src/world.js` — seeded generation + turn rules (combat, quest,
  the changed pass)
- `game/src/render.js` — canvas ASCII renderer (map + quest panel)
- `game/src/input.js` — keyboard input · `game/src/random.js` — seeded RNG
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=`)
- `game/src/config.js` — map size, tiles, gear, enemies, quests

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
