// Keyboard and mouse input for Sunnybrook Garden. This module only translates raw
// browser events into logical game coordinates and key names; main.js decides
// what a click or a key does.

export const KEY_LEFT = 'left';
export const KEY_RIGHT = 'right';
export const KEY_UP = 'up';
export const KEY_DOWN = 'down';
export const KEY_ACTION = 'action';
export const KEY_END_DAY = 'endday';
export const KEY_SHOP = 'shop';
export const KEY_SELL = 'sell';
export const KEY_REFILL = 'refill';
export const KEY_CYCLE_SEED = 'cycle';
export const KEY_TOOL_PLANT = 'tool-plant';
export const KEY_TOOL_WATER = 'tool-water';
export const KEY_TOOL_HARVEST = 'tool-harvest';
export const KEY_PAUSE = 'pause';
export const KEY_MUTE = 'mute';
export const KEY_HELP = 'help';
export const KEY_CLOSE = 'close';

const KEY_MAP = {
  ArrowLeft: KEY_LEFT, KeyA: KEY_LEFT,
  ArrowRight: KEY_RIGHT, KeyD: KEY_RIGHT,
  ArrowUp: KEY_UP, KeyW: KEY_UP,
  ArrowDown: KEY_DOWN, KeyS: KEY_DOWN,
  Space: KEY_ACTION, Enter: KEY_ACTION,
  KeyN: KEY_END_DAY,
  KeyB: KEY_SHOP,
  KeyX: KEY_SELL,
  KeyR: KEY_REFILL,
  KeyQ: KEY_CYCLE_SEED,
  Digit1: KEY_TOOL_PLANT,
  Digit2: KEY_TOOL_WATER,
  Digit3: KEY_TOOL_HARVEST,
  KeyP: KEY_PAUSE, Escape: KEY_PAUSE,
  KeyM: KEY_MUTE,
  KeyH: KEY_HELP, Slash: KEY_HELP,
};

export function createInput(canvas, toLogical, callbacks) {
  const input = {
    keys: new Set(),
    pointer: { x: 0, y: 0, inside: false },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    },
  };

  function onKeyDown(event) {
    const action = KEY_MAP[event.code];
    if (action) {
      event.preventDefault();
      if (!event.repeat) callbacks.onKey(action, event);
      input.keys.add(action);
    }
  }

  function onKeyUp(event) {
    const action = KEY_MAP[event.code];
    if (action) input.keys.delete(action);
  }

  function onPointerMove(event) {
    const p = toLogical(event.clientX, event.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.inside = true;
    callbacks.onPointerMove(p.x, p.y);
  }

  function onPointerDown(event) {
    const p = toLogical(event.clientX, event.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.inside = true;
    callbacks.onClick(p.x, p.y);
  }

  function onPointerLeave() {
    input.pointer.inside = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerleave', onPointerLeave);
  return input;
}
