// GLOWCAP HOLLOW — input: WASD + mouse, E gather, Q craft, Space
// dodge-roll, F eat, L dim lantern, B spore bomb, P pause, M mute.
// Held keys are state; presses are edges the world consumes once.
import { RECIPES } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_CRAFT = 8;

const RECIPE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    gather: false, install: false, attack: false, dodge: false,
    eat: false, craft: null, bomb: false, toggleLantern: false,
    mouseX: 640, mouseY: 360, clicked: false, actions: 0,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (key === 'w' || key === 'arrowup') input.up = true;
    else if (key === 's' || key === 'arrowdown') input.down = true;
    else if (key === 'a' || key === 'arrowleft') input.left = true;
    else if (key === 'd' || key === 'arrowright') input.right = true;
    else if (key === 'e') {
      if (!input.gather) input.install = true;
      input.gather = true;
    } else if (key === ' ') {
      input.dodge = true;
      input.actions |= ACTION_CONFIRM;
    } else if (key === 'enter') input.actions |= ACTION_CONFIRM;
    else if (key === 'f') input.eat = true;
    else if (key === 'b') input.bomb = true;
    else if (key === 'l') input.toggleLantern = true;
    else if (key === 'q') input.actions |= ACTION_CRAFT;
    else if (key === 'p' || key === 'escape') input.actions |= ACTION_PAUSE;
    else if (key === 'm') input.actions |= ACTION_MUTE;
    else {
      const index = RECIPE_KEYS.indexOf(key);
      if (index >= 0 && index < RECIPES.length) input.craft = RECIPES[index].id;
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') input.up = false;
    else if (key === 's' || key === 'arrowdown') input.down = false;
    else if (key === 'a' || key === 'arrowleft') input.left = false;
    else if (key === 'd' || key === 'arrowright') input.right = false;
    else if (key === 'e') input.gather = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = toLogical(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const pos = toLogical(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    input.clicked = true;
    input.actions |= ACTION_CONFIRM;
  });

  return {
    input,
    takeActions() {
      const actions = input.actions;
      input.actions = 0;
      return actions;
    },
  };
}
