// Tumbleworks world — the game's state and rules, with no drawing and
// no browser in it. step() advances one fixed step; the renderer and
// the input layer only read what is here. Missions are preset scenes
// with a win check; free play is just a scene with no win check.
import { CART, FIELD, PHYSICS, SCORE } from './config.js';
import { makeBody, stepPhysics, wakeBody } from './physics.js';

const GROUND = FIELD.groundY;

function addBody(world, body) {
  world.bodies.push(body);
  world.partsPlaced += 1;
  return body;
}

function crate(world, x, y, angle = 0, material = 'wood') {
  const size = material === 'glass' ? 44 : 52;
  return addBody(world, makeBody({
    shape: 'box', x, y, w: size, h: size, angle, material,
  }));
}

function plank(world, x, y, angle = 0) {
  return addBody(world, makeBody({
    shape: 'box', x, y, w: 124, h: 16, angle, material: 'wood',
  }));
}

function ball(world, x, y, kind) {
  if (kind === 'bouncy') {
    return addBody(world, makeBody({
      shape: 'circle', x, y, r: 22, material: 'rubber', label: 'bouncy',
    }));
  }
  return addBody(world, makeBody({
    shape: 'circle', x, y, r: 26, material: 'steel', label: 'steel',
  }));
}

function wheel(world, x, y) {
  return addBody(world, makeBody({
    shape: 'circle', x, y, r: 24, material: 'rubber',
    wheel: true, motorSpeed: 14, label: 'wheel',
  }));
}

export function createWorld(random) {
  const world = {
    random,
    bodies: [],
    constraints: [],
    mission: 'free',
    score: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    partsPlaced: 0,
    elapsed: 0,
    gravity: PHYSICS.gravity,
    wind: 0,
    timeScale: 1,
    chasm: null,
    cart: null,
    driving: false,
    cannon: null,
    ballsLeft: 0,
    ballsTotal: 0,
    hoops: 0,
    hoopsNeeded: 3,
    backboard: null,
    rim: null,
    particles: [],
    popups: [],
    sounds: [],
    message: '',
    messageTimer: 0,
    shake: 0,
    complete: false,
    stars: 0,
    completeMessage: '',
    towerStandingStart: 0,
  };
  resetWorld(world, 'free');
  return world;
}

export function resetWorld(world, mission) {
  world.bodies = [];
  world.constraints = [];
  world.mission = mission;
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.bestCombo = 0;
  world.partsPlaced = 0;
  world.elapsed = 0;
  world.gravity = PHYSICS.gravity;
  world.wind = 0;
  world.chasm = null;
  world.cart = null;
  world.driving = false;
  world.cannon = null;
  world.ballsLeft = 0;
  world.ballsTotal = 0;
  world.hoops = 0;
  world.particles = [];
  world.popups = [];
  world.sounds = [];
  world.message = '';
  world.messageTimer = 0;
  world.shake = 0;
  world.complete = false;
  world.stars = 0;
  world.completeMessage = '';
  if (mission === 'bridge') setupBridge(world);
  else if (mission === 'tower') setupTower(world);
  else if (mission === 'hoop') setupHoop(world);
  else setupFree(world);
}

// Free play: a castle to smash, a ramp, three balls and a wheel.
function setupFree(world) {
  // Two three-high crate towers with a plank roof.
  for (const tx of [830, 930]) {
    for (let row = 0; row < 3; row += 1) {
      crate(world, tx, GROUND - 26 - row * 52);
    }
  }
  plank(world, 880, GROUND - 156 - 8);
  crate(world, 880, GROUND - 156 - 16 - 26);
  const glass1 = crate(world, 838, GROUND - 156 - 16 - 22, 0, 'glass');
  const glass2 = crate(world, 922, GROUND - 156 - 16 - 22, 0, 'glass');
  void glass1;
  void glass2;
  // A tilted ramp on the left, and toys to throw at the castle.
  plank(world, 210, GROUND - 40, 0.45);
  ball(world, 120, GROUND - 26, 'steel');
  ball(world, 180, GROUND - 22, 'bouncy');
  ball(world, 250, GROUND - 26, 'steel');
  wheel(world, 340, GROUND - 24);
  world.message = 'Smash the castle!';
  world.messageTimer = 3;
}

// Bridge: a chasm in the ground, spare planks, crates on the far bank,
// and a motor cart that has to cross on a bridge the player builds.
function setupBridge(world) {
  world.chasm = { x0: 700, x1: 980 };
  // Spare planks stacked flat on the left, clear of the cart.
  for (let i = 0; i < 4; i += 1) {
    plank(world, 330 + (i % 2) * 8, GROUND - 8 - i * 18, (i % 2 ? 0.03 : -0.03));
  }
  // Three crates waiting on the right bank.
  crate(world, 1060, GROUND - 26);
  crate(world, 1130, GROUND - 26);
  crate(world, 1095, GROUND - 78);
  buildCart(world, 600, GROUND - CART.wheelRadius);
  world.message = 'Build a bridge, then drive across!';
  world.messageTimer = 3;
}

// Tower: a platform with an 11-part tower, and a cannon with 3 balls.
function setupTower(world) {
  const platform = addBody(world, makeBody({
    shape: 'box', x: 1010, y: GROUND - 14, w: 300, h: 28,
    material: 'steel', static: true, label: 'platform',
  }));
  void platform;
  const top = GROUND - 28; // platform top
  // Row 0: two crates.
  crate(world, 960, top - 26);
  crate(world, 1060, top - 26);
  // Row 1: a plank with a crate on it.
  plank(world, 1010, top - 52 - 8);
  crate(world, 1010, top - 52 - 16 - 26);
  // Row 2: two crates.
  crate(world, 960, top - 120 - 26);
  crate(world, 1060, top - 120 - 26);
  // Row 3: a plank with a crate on it.
  plank(world, 1010, top - 172 - 8);
  crate(world, 1010, top - 172 - 16 - 26);
  // Row 4: a plank carrying two glass boxes.
  plank(world, 1010, top - 240 - 8);
  crate(world, 970, top - 240 - 16 - 22, 0, 'glass');
  crate(world, 1050, top - 240 - 16 - 22, 0, 'glass');
  world.cannon = { x: 120, y: GROUND - 30 };
  world.ballsLeft = 3;
  world.ballsTotal = 3;
  world.towerStandingStart = 11;
  world.message = 'Fire the cannon — knock the tower flat!';
  world.messageTimer = 3;
}

// Hoop: a backboard and rim on the right, a launch pad on the left,
// three rubber balls on the pad and two more in reserve.
function setupHoop(world) {
  world.backboard = addBody(world, makeBody({
    shape: 'box', x: 1085, y: 540, w: 20, h: 160,
    material: 'steel', static: true, label: 'backboard',
  }));
  world.rim = { x: 1042, y: 600 };
  addBody(world, makeBody({
    shape: 'box', x: 1028, y: 600, w: 10, h: 10,
    material: 'steel', static: true, label: 'rimpost',
  }));
  // Launch pad: a low static block to rest balls on.
  addBody(world, makeBody({
    shape: 'box', x: 180, y: GROUND - 10, w: 220, h: 20,
    material: 'wood', static: true, label: 'pad',
  }));
  for (let i = 0; i < 3; i += 1) {
    const b = ball(world, 120 + i * 60, GROUND - 42, 'bouncy');
    b.launched = false;
    b.scored = false;
  }
  world.ballsLeft = 2;
  world.ballsTotal = 5;
  world.message = 'Drag a ball back and let go to shoot!';
  world.messageTimer = 3;
}

// ---- Spawning -----------------------------------------------------------
// Spawn tools drop one part at the click. The cap keeps the solver
// fast no matter how enthusiastically the player clicks.
export function spawnPart(world, kind, x, y, angle = 0) {
  if (world.bodies.length >= PHYSICS.maxBodies) return null;
  let body = null;
  if (kind === 'steel') body = ball(world, x, y, 'steel');
  else if (kind === 'bouncy') body = ball(world, x, y, 'bouncy');
  else if (kind === 'box') body = crate(world, x, y, angle);
  else if (kind === 'plank') body = plank(world, x, y, angle);
  else if (kind === 'wheel') body = wheel(world, x, y);
  else if (kind === 'glass') body = crate(world, x, y, angle, 'glass');
  if (body) {
    body.angle = angle;
    wakeBody(body);
  }
  return body;
}

// The topmost body under a point, for grabbing and erasing.
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.static || b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
    } else {
      const dx = x - b.x;
      const dy = y - b.y;
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}

// ---- Links, pins and bombs ----------------------------------------------
// Springs and ropes join two bodies at the clicked anchor points.
export function linkSpring(world, a, ax, ay, b, bx, by) {
  const pa = { x: ax - a.x, y: ay - a.y };
  const pb = { x: bx - b.x, y: by - b.y };
  const rest = Math.hypot(bx - ax, by - ay);
  world.constraints.push({
    type: 'spring', a, b, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y,
    rest, stiffness: 0.35, damping: 0.6,
  });
  world.sounds.push({ name: 'click' });
}

export function linkRope(world, a, ax, ay, b, bx, by) {
  const pa = { x: ax - a.x, y: ay - a.y };
  const pb = { x: bx - b.x, y: by - b.y };
  const rest = Math.hypot(bx - ax, by - ay) + 6;
  world.constraints.push({
    type: 'rope', a, b, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y, rest,
  });
  world.sounds.push({ name: 'click' });
}

// Pin freezes a part in place; pinning it again sets it free.
export function pinBody(world, body) {
  body.static = !body.static;
  body.invMass = body.static ? 0 : 1 / body.mass;
  body.invInertia = body.static ? 0 : 1 / body.inertia;
  body.vx = 0;
  body.vy = 0;
  body.angVel = 0;
  body.sleeping = false;
  world.sounds.push({ name: 'click' });
  return body.static;
}

export function eraseBody(world, body) {
  body.dead = true;
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
  world.sounds.push({ name: 'pop' });
}

export function detonate(world, x, y) {
  const radius = 260;
  burst(world, x, y, 26, '#ff7a3c');
  burst(world, x, y, 14, '#ffd23c');
  world.shake = Math.min(world.shake + 14, 22);
  world.sounds.push({ name: 'boom' });
  for (const b of world.bodies) {
    if (b.static || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius || dist < 1) continue;
    const strength = 1100 * (1 - dist / radius) + 250;
    wakeBody(b);
    b.vx += (dx / dist) * strength;
    b.vy += (dy / dist) * strength - 180;
    b.angVel += (world.random.next() - 0.5) * 8;
  }
  addScore(world, SCORE.bomb);
}

export function burst(world, x, y, count, color) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random.next() * Math.PI * 2;
    const speed = 60 + world.random.next() * 320;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: 0.5 + world.random.next() * 0.5,
      maxLife: 1,
      color,
      size: 2 + world.random.next() * 4,
    });
  }
}

export function addScore(world, points) {
  const now = world.elapsed;
  if (now - world.comboTimer < 1.2) world.combo += 1;
  else world.combo = 1;
  world.comboTimer = now;
  if (world.combo > world.bestCombo) world.bestCombo = world.combo;
  const gained = Math.round(points * (1 + Math.min(world.combo - 1, 8) * 0.2));
  world.score += gained;
  return gained;
}

export function showMessage(world, text, seconds = 3) {
  world.message = text;
  world.messageTimer = seconds;
}

export function popup(world, x, y, text, color = '#ffffff') {
  world.popups.push({ x, y, text, life: 1.4, color });
}

// ---- Cart, cannon, slingshot --------------------------------------------
// The cart is ONE big motor wheel; the chassis is drawn riding on it.
// A two-wheel cart on axle pins fights its own ground contact and
// buries its wheels — this one just rolls.
export function buildCart(world, x, y) {
  const wheelBody = addBody(world, makeBody({
    shape: 'circle', x, y, r: CART.wheelRadius, material: 'rubber',
    restitution: 0.15, friction: 0.85, wheel: true,
    motorSpeed: CART.motorSpeed, label: 'cart',
  }));
  world.cart = wheelBody;
  return wheelBody;
}

export function driveCart(world, on) {
  if (!world.cart) return;
  world.driving = on;
  world.cart.motor = on ? 1 : 0;
  wakeBody(world.cart);
}

export function fireCannon(world, tx, ty) {
  if (!world.cannon || world.ballsLeft <= 0 || world.complete) return null;
  world.ballsLeft -= 1;
  const dx = tx - world.cannon.x;
  const dy = ty - world.cannon.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(Math.max(dist * 1.4, 700), 1500);
  const b = ball(world, world.cannon.x, world.cannon.y - 20, 'steel');
  b.vx = (dx / dist) * speed;
  b.vy = (dy / dist) * speed - 60;
  b.launched = true;
  world.shake = Math.min(world.shake + 6, 18);
  world.sounds.push({ name: 'boom' });
  burst(world, world.cannon.x, world.cannon.y - 20, 10, '#c8ccd4');
  return b;
}

// Pull a ball back and let go: velocity is the pull vector times 9,
// capped, with a little extra lift.
export function slingshot(world, b, fromX, fromY, toX, toY) {
  let vx = (fromX - toX) * 9;
  let vy = (fromY - toY) * 9 - 120;
  const speed = Math.hypot(vx, vy);
  if (speed > 1500) {
    vx = (vx / speed) * 1500;
    vy = (vy / speed) * 1500;
  }
  wakeBody(b);
  b.vx = vx;
  b.vy = vy;
  b.launched = true;
  b.settleTimer = 0;
  world.sounds.push({ name: 'pop' });
}

// ---- Step ---------------------------------------------------------------
// One fixed step: run the physics, age the effects, drop dead bodies,
// then check the mission's win condition.
export function step(world, dt) {
  world.elapsed += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (world.combo > 0 && world.elapsed - world.comboTimer > 1.2) world.combo = 0;

  stepPhysics(world.bodies, world.constraints, dt, {
    gravity: world.gravity,
    wind: world.wind,
    chasm: world.chasm,
    onImpact: (a, b, px, py, speed) => {
      burst(world, px, py, speed > 500 ? 6 : 3, '#d8c9a8');
      if (speed > 300) {
        const gained = addScore(world, Math.min(10, Math.floor(speed / 150)));
        void gained;
      }
      world.sounds.push({ name: 'thud', strength: Math.min(1, speed / 900) });
    },
  });

  // Prune bodies that fell out of the world, with their constraints.
  if (world.bodies.some((b) => b.dead)) {
    const dead = new Set(world.bodies.filter((b) => b.dead));
    world.bodies = world.bodies.filter((b) => !b.dead);
    world.constraints = world.constraints.filter((c) => !dead.has(c.a) && !(c.b && dead.has(c.b)));
  }

  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const p of world.popups) {
    p.life -= dt;
    p.y -= 34 * dt;
  }
  world.popups = world.popups.filter((p) => p.life > 0);

  if (!world.complete) {
    if (world.mission === 'bridge') checkBridge(world);
    else if (world.mission === 'tower') checkTower(world);
    else if (world.mission === 'hoop') checkHoop(world, dt);
  }
}

function finishMission(world, stars, message, bonus) {
  world.complete = true;
  world.stars = stars;
  world.completeMessage = message;
  world.score += bonus;
  world.sounds.push({ name: 'fanfare' });
  showMessage(world, message, 5);
  // No popup here: the done screen already shows the message in large
  // type, and a popup at the same spot would print over the stars.
}

function checkBridge(world) {
  const cart = world.cart;
  if (!cart || cart.dead) return;
  // Won when the cart is past the far bank and near the ground.
  if (cart.x > 1000 && cart.y > GROUND - 90 && cart.y < GROUND + 40) {
    const stars = world.elapsed < 60 ? 3 : world.elapsed < 120 ? 2 : 1;
    finishMission(world, stars, 'Bridge crossed! The cart is safely over.', SCORE.bridgeCrossed);
    popup(world, cart.x, cart.y - 60, 'BRIDGE CROSSED! +500', '#4ecb5d');
  }
}

function towerStanding(world) {
  let standing = 0;
  for (const b of world.bodies) {
    if (b.dead || b.static) continue;
    if (b.label === 'cart') continue;
    if (b.x >= 860 && b.x <= 1160 && b.y < 640) standing += 1;
  }
  return standing;
}

function checkTower(world) {
  if (world.elapsed < 0.5) return;
  const standing = towerStanding(world);
  if (standing <= 3) {
    const knocked = world.towerStandingStart - standing;
    const stars = world.ballsLeft >= 2 ? 3 : world.ballsLeft >= 1 ? 2 : 1;
    finishMission(
      world,
      stars,
      `Tower toppled! ${knocked} blocks knocked down.`,
      SCORE.towerDown,
    );
    popup(world, 1010, 420, 'TOWER DOWN! +400', '#ffb020');
  }
}

function checkHoop(world, dt) {
  for (const b of world.bodies) {
    if (b.dead || b.shape !== 'circle' || !b.launched || b.scored) continue;
    // Falling through the rim: moving down, inside the mouth.
    if (b.vy > 0 && Math.abs(b.x - world.rim.x) < 42 && Math.abs(b.y - world.rim.y) < 32) {
      b.scored = true;
      world.hoops += 1;
      const gained = addScore(world, SCORE.hoop);
      popup(world, world.rim.x, world.rim.y - 40, `HOOP! +${gained}`, '#4ecb5d');
      burst(world, world.rim.x, world.rim.y, 18, '#4ecb5d');
      world.sounds.push({ name: 'fanfare' });
      if (world.hoops >= world.hoopsNeeded) {
        finishMission(world, 3, `Three hoops! Nothing but net.`, 0);
      } else {
        showMessage(world, `Hoop ${world.hoops} of 3 — nice shot!`, 2.5);
      }
    }
    // A launched ball that settled or fell away is done; hand the
    // player the next ball from the reserve, if any is left.
    if (b.launched && !b.scored) {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 8) b.settleTimer = (b.settleTimer || 0) + dt;
      else b.settleTimer = 0;
      if (b.y > 900) b.dead = true;
      if (b.settleTimer > 1.5) {
        b.launched = false;
        b.settleTimer = 0;
        if (world.ballsLeft > 0) {
          world.ballsLeft -= 1;
          const slot = (world.ballsTotal - world.ballsLeft) % 3;
          const fresh = ball(world, 120 + slot * 60, GROUND - 42, 'bouncy');
          fresh.launched = false;
          fresh.scored = false;
        } else if (world.hoops < world.hoopsNeeded) {
          showMessage(world, 'Out of balls — press R to try again!', 4);
        }
      }
    }
  }
}
