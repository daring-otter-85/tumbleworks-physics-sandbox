// Tumbleworks boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, the renderer paints what is
// there. Screens: title, play, paused, done. ?seed=N fixes the RNG;
// ?shot=start|build|play|end stages a screenshot scene instead of
// running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, FIELD, STEP, STARS_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  bodyAt,
  createWorld,
  detonate,
  driveCart,
  eraseBody,
  fireCannon,
  linkRope,
  linkSpring,
  pinBody,
  resetWorld,
  slingshot,
  spawnPart,
  step,
} from './world.js';
import {
  ACTION_CLEAR,
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESET,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_DONE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { wakeBody } from './physics.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
window.__world = world;

let screen = SCREEN_TITLE;
let best = readBest();
let stars = readStars(world.mission);
let grab = null;
let linkFrom = null;
let sling = null;
let lastTime = performance.now();
let accumulator = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function readStars(mission) {
  try {
    return Number.parseInt(window.localStorage.getItem(STARS_KEY + mission) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  try {
    if (world.score > best) {
      best = world.score;
      window.localStorage.setItem(BEST_KEY, String(best));
    }
    if (world.complete && world.stars > stars) {
      stars = world.stars;
      window.localStorage.setItem(STARS_KEY + world.mission, String(stars));
    }
  } catch {
    // Storage may be unavailable; the game plays on regardless.
  }
}

function switchMission(mission) {
  resetWorld(world, mission);
  stars = readStars(mission);
  grab = null;
  linkFrom = null;
  sling = null;
  if (screen === SCREEN_DONE || screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
}

function startPlay() {
  audio.unlock();
  screen = SCREEN_PLAY;
}

function clearDynamic() {
  world.bodies = world.bodies.filter((b) => b.static || b === world.cart);
  world.constraints = [];
  grab = null;
  linkFrom = null;
}

// ---- Pointer actions ----------------------------------------------------
// A press in the world means something different per mission: the
// tower fires its cannon, the hoop slingshots a ball, everywhere else
// the selected tool acts.
function pressWorld(x, y) {
  if (world.mission === 'tower') {
    fireCannon(world, x, y);
    return;
  }
  if (world.mission === 'hoop') {
    const b = bodyAt(world, x, y);
    if (b && b.shape === 'circle') {
      sling = { body: b, x0: b.x, y0: b.y };
      return;
    }
  }
  actWithTool(x, y);
}

function actWithTool(x, y) {
  const tool = input.tool;
  if (tool === 'grab') {
    const b = bodyAt(world, x, y);
    if (b) {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      grab = { body: b, lx: dx * c - dy * s, ly: dx * s + dy * c };
      wakeBody(b);
    }
    return;
  }
  if (tool === 'spring' || tool === 'rope') {
    const b = bodyAt(world, x, y);
    if (!b) {
      linkFrom = null;
      return;
    }
    if (!linkFrom) {
      linkFrom = { body: b, x, y };
      return;
    }
    if (linkFrom.body === b) {
      linkFrom = null;
      return;
    }
    if (tool === 'spring') linkSpring(world, linkFrom.body, linkFrom.x, linkFrom.y, b, x, y);
    else linkRope(world, linkFrom.body, linkFrom.x, linkFrom.y, b, x, y);
    linkFrom = null;
    return;
  }
  if (tool === 'pin') {
    const b = bodyAt(world, x, y);
    if (b) pinBody(world, b);
    return;
  }
  if (tool === 'bomb') {
    detonate(world, x, y);
    return;
  }
  if (tool === 'eraser') {
    const b = bodyAt(world, x, y);
    if (b) eraseBody(world, b);
    return;
  }
  // Spawn tools drop a part at the click; planks use the aimed angle.
  const angle = tool === 'plank' ? input.plankAngle : 0;
  spawnPart(world, tool, x, y, angle);
}

// The grab spring: pull the grabbed point toward the cursor and damp
// the body's own motion, so a flung part flies where the hand went.
function applyGrab(dt) {
  if (!grab || grab.body.dead) {
    grab = null;
    return;
  }
  const b = grab.body;
  wakeBody(b);
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const px = b.x + grab.lx * c - grab.ly * s;
  const py = b.y + grab.lx * s + grab.ly * c;
  const dx = input.mouse.x - px;
  const dy = input.mouse.y - py;
  const k = Math.min(1, 12 * dt);
  b.vx += (dx * 25 - b.vx) * k;
  b.vy += (dy * 25 - b.vy) * k;
  b.angVel *= 0.9;
}

// While a slingshot drag is held, the ball stays parked where it was
// grabbed; releasing fires it along the pull vector.
function applySling() {
  if (!sling) return;
  const b = sling.body;
  b.x = sling.x0;
  b.y = sling.y0;
  b.vx = 0;
  b.vy = 0;
  b.angVel = 0;
}

function releaseSling(x, y) {
  if (!sling) return;
  slingshot(world, sling.body, sling.x0, sling.y0, x, y);
  sling = null;
}

// ---- Frame --------------------------------------------------------------
function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_FRAME);
  lastTime = now;

  if (input.pendingMission) switchMission(input.pendingMission);
  if (input.pendingDriveToggle && world.mission === 'bridge') {
    driveCart(world, !world.driving);
  }
  if (input.gravityDelta !== 0) {
    world.gravity = Math.max(0, Math.min(3000, world.gravity + input.gravityDelta));
  }
  if (input.windDelta !== 0) {
    world.wind = Math.max(-500, Math.min(500, world.wind + input.windDelta));
  }
  const action = input.pendingAction;
  if (action === ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  } else if (action === ACTION_CLEAR) {
    clearDynamic();
  } else if (action === ACTION_RESET) {
    switchMission(world.mission);
    screen = SCREEN_PLAY;
  } else if (action === ACTION_MUTE) {
    audio.enabled = !audio.enabled;
  } else if (action === ACTION_CONFIRM) {
    if (screen === SCREEN_TITLE) startPlay();
    else if (screen === SCREEN_DONE) {
      switchMission(world.mission);
      startPlay();
    }
  }

  const mouse = input.mouse;
  if (screen === SCREEN_TITLE) {
    if (mouse.pressed) startPlay();
  } else if (screen === SCREEN_PLAY) {
    if (mouse.pressed) pressWorld(mouse.x, mouse.y);
    if (mouse.released) {
      if (sling) releaseSling(mouse.x, mouse.y);
      grab = null;
    }
    if (!mouse.down) grab = null;
    applyGrab(dt);
    applySling();
    accumulator += dt;
    while (accumulator >= STEP) {
      step(world, STEP);
      accumulator -= STEP;
    }
    if (world.complete) {
      screen = SCREEN_DONE;
      saveBest();
    }
  } else if (screen === SCREEN_PAUSED) {
    if (mouse.pressed) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_DONE) {
    if (mouse.pressed && mouse.y > FIELD.toolbarH) {
      switchMission(world.mission);
      startPlay();
    }
  }

  audio.drain(world.sounds);
  world.best = best;
  const ui = {
    screen,
    tool: input.tool,
    driving: world.driving,
    time: now / 1000,
    timeScale: 1,
    sling: sling ? { x0: sling.x0, y0: sling.y0, x1: mouse.x, y1: mouse.y } : null,
  };
  renderer.draw(world, ui);
  if (status) {
    status.textContent = `Tumbleworks. Score ${world.score}. ${world.mission} mission. ${screen}.`;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---- Screenshot mode ----------------------------------------------------
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  world.best = best;
  const ui = {
    screen,
    tool: input.tool,
    driving: world.driving,
    time: 0,
    timeScale: 1,
    sling: null,
  };
  renderer.draw(world, ui);
  renderer.draw(world, ui);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
