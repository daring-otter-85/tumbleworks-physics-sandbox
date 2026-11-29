// Tumbleworks input — mouse, keyboard and the toolbar, with no game
// logic in it. It tracks raw state and raises pending flags; main.js
// reads and clears them once a frame, so a click is never eaten twice
// and a held key never repeats an action meant for one press.
import { FIELD, MISSIONS, TOOLS } from './config.js';

export const ACTION_PAUSE = 'pause';
export const ACTION_CLEAR = 'clear';
export const ACTION_RESET = 'reset';
export const ACTION_MUTE = 'mute';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_DRIVE = 'drive';

// Toolbar geometry, shared with the renderer so clicks land where the
// buttons are drawn: tools from x=200, 52x48 with 4 px gaps; mission
// chips from x=820 at the top; the DRIVE button sits below them.
export const TOOLBAR = {
  toolsX: 200,
  toolsY: 8,
  toolW: 52,
  toolH: 48,
  toolGap: 4,
  chipsX: 820,
  chipsY: 6,
  chipsH: 24,
  chipGap: 6,
  drive: { x: 1052, y: 38, w: 96, h: 20 },
};

export function chipWidth(label) {
  return 20 + label.length * 6.5;
}

export function toolAt(x, y) {
  if (y < TOOLBAR.toolsY || y > TOOLBAR.toolsY + TOOLBAR.toolH) return null;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const bx = TOOLBAR.toolsX + i * (TOOLBAR.toolW + TOOLBAR.toolGap);
    if (x >= bx && x <= bx + TOOLBAR.toolW) return TOOLS[i].id;
  }
  return null;
}

export function missionAt(x, y) {
  if (y < TOOLBAR.chipsY || y > TOOLBAR.chipsY + TOOLBAR.chipsH) return null;
  let cx = TOOLBAR.chipsX;
  for (const mission of MISSIONS) {
    const w = chipWidth(mission.label);
    if (x >= cx && x <= cx + w) return mission.id;
    cx += w + TOOLBAR.chipGap;
  }
  return null;
}

function driveAt(x, y) {
  const d = TOOLBAR.drive;
  return x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h;
}

export function createInput(canvas) {
  const input = {
    tool: 'grab',
    plankAngle: 0,
    mouse: { x: 0, y: 0, down: false, pressed: false, released: false },
    keysDown: new Set(),
    justPressed: new Set(),
    pendingMission: null,
    pendingDriveToggle: false,
    pendingAction: null,
    gravityDelta: 0,
    windDelta: 0,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onMouseDown(event) {
    const pos = toLogical(event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    if (pos.y < FIELD.toolbarH) {
      const tool = toolAt(pos.x, pos.y);
      if (tool) {
        input.tool = tool;
        return;
      }
      const mission = missionAt(pos.x, pos.y);
      if (mission) {
        input.pendingMission = mission;
        return;
      }
      if (driveAt(pos.x, pos.y)) {
        input.pendingDriveToggle = true;
        return;
      }
      return;
    }
    input.mouse.down = true;
    input.mouse.pressed = true;
  }

  function onMouseMove(event) {
    const pos = toLogical(event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
  }

  function onMouseUp(event) {
    const pos = toLogical(event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = false;
    input.mouse.released = true;
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keysDown.add(code);
    input.justPressed.add(code);
    const toolIndex = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
      'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(code);
    if (toolIndex >= 0) input.tool = TOOLS[toolIndex].id;
    else if (code === 'KeyE') input.tool = 'eraser';
    else if (code === 'Space') input.pendingAction = ACTION_PAUSE;
    else if (code === 'KeyC') input.pendingAction = ACTION_CLEAR;
    else if (code === 'KeyR') input.pendingAction = ACTION_RESET;
    else if (code === 'KeyM') input.pendingAction = ACTION_MUTE;
    else if (code === 'KeyG') input.pendingDriveToggle = true;
    else if (code === 'Enter') input.pendingAction = ACTION_CONFIRM;
    else if (code === 'ArrowUp') input.gravityDelta -= 100;
    else if (code === 'ArrowDown') input.gravityDelta += 100;
    else if (code === 'ArrowLeft') {
      if (event.shiftKey) input.plankAngle = Math.max(-1.2, input.plankAngle - 0.12);
      else input.windDelta -= 50;
    } else if (code === 'ArrowRight') {
      if (event.shiftKey) input.plankAngle = Math.min(1.2, input.plankAngle + 0.12);
      else input.windDelta += 50;
    }
  }

  function onKeyUp(event) {
    input.keysDown.delete(event.code);
  }

  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // main.js calls this after reading the frame's input.
  input.endFrame = function endFrame() {
    input.mouse.pressed = false;
    input.mouse.released = false;
    input.justPressed.clear();
    input.pendingMission = null;
    input.pendingDriveToggle = false;
    input.pendingAction = null;
    input.gravityDelta = 0;
    input.windDelta = 0;
  };

  return input;
}
