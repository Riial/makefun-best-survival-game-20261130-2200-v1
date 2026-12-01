// GLOWCAP HOLLOW — boot and the one loop. Input is read every frame,
// the world advances in fixed 1/60 s steps, and the renderer paints
// what is there. Screens: title, play, paused, over (win or lose).
//
// ?seed=N fixes the hollow. ?shot=night7|day3|craft|storm (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { craftRowAt, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
window.__glowcapWorld = world;
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

async function runShot(name) {
  await renderer.ready;
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.bestNights, world.score());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const { input, takeActions } = createInput(canvas);
  let screen = SCREEN_TITLE;
  let bestNights = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastPhase = world.state.phase;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.resume();
    announce('Playing. Gather by day, hold the light by night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const nights = world.state.over.win ? 7 : world.state.day - 1;
    if (nights > bestNights) {
      bestNights = nights;
      saveBest(bestNights);
    }
    announce(world.state.over.win ? 'You survived all 7 nights.' : `Game over. ${world.state.over.cause}`);
  }

  function handleActions() {
    const actions = takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_CRAFT && screen === SCREEN_PLAY) world.state.craftOpen = !world.state.craftOpen;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function translateClick() {
    if (!input.clicked) return;
    input.clicked = false;
    if (screen !== SCREEN_PLAY) return;
    audio.resume();
    if (world.state.craftOpen) {
      const id = craftRowAt(input.mouseX, input.mouseY);
      if (id) {
        input.craft = id;
        return;
      }
    }
    input.attack = true;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, input, true);
      return;
    }
    const events = world.step(STEP, input, false);
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_CRAFT) audio.craft();
    if (world.state.phase !== lastPhase) {
      if (world.state.phase === 'dawn') audio.dawn();
      if (world.state.phase === 'night') audio.growl();
      lastPhase = world.state.phase;
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    translateClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, bestNights, world.score());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('GLOWCAP HOLLOW. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
