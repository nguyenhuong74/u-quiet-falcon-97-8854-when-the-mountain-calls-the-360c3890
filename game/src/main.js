// Boot and the one loop for When the Mountain Calls.
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld, stepTurn, setStance } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_HELP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_HELP } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(seed, createRandom(seed));
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  function startGame() {
    const fresh = createWorld(seed, createRandom(seed));
    Object.keys(state).forEach((k) => { state[k] = fresh[k]; });
    screen = SCREEN_PLAY;
    announce(`Playing. Quest: ${state.quest.name}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(state.won
      ? `You made it home in ${state.turns} turns.`
      : `The mountain keeps you. ${state.deathCause}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const stance = input.takeStance();
    if (stance) setStance(state, stance);
    if (actions & ACTION_HELP && (screen === SCREEN_PLAY || screen === SCREEN_HELP)) {
      screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      const move = input.takeMove();
      if (move) {
        stepTurn(state, move[0], move[1]);
        if (state.over) endGame();
      }
    }
    renderer.draw(state, screen, 0);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Enter to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
