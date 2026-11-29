// Tumbleworks physics — a small hand-written rigid-body engine.
// No library: circles and boxes, an impulse solver with accumulated
// impulses, and distance/spring/rope/pin constraints. Every contact
// normal points from body a to body b; getting that backwards makes
// balls fall straight through boxes, so the convention is enforced
// in exactly one place per collision pair below.
import { FIELD, MATERIALS, PHYSICS, SOLVER_ITERATIONS, SUBSTEPS } from './config.js';

let nextBodyId = 1;

export function bodyArea(body) {
  return body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
}

// A body is plain data: position, velocity, spin, size, material and a
// few flags. Mass comes from area times material density; a static
// body has infinite mass (invMass 0) and never moves.
export function makeBody(opts) {
  const mat = MATERIALS[opts.material || 'wood'];
  const body = {
    id: nextBodyId,
    shape: opts.shape || 'box',
    x: opts.x || 0,
    y: opts.y || 0,
    angle: opts.angle || 0,
    vx: 0,
    vy: 0,
    angVel: 0,
    r: opts.r || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    material: opts.material || 'wood',
    restitution: opts.restitution ?? mat.restitution,
    friction: opts.friction ?? mat.friction,
    static: !!opts.static,
    sleeping: false,
    sleepTimer: 0,
    wheel: !!opts.wheel,
    motor: 0,
    motorSpeed: opts.motorSpeed || 14,
    grounded: false,
    label: opts.label || '',
    dead: false,
    mass: 0,
    invMass: 0,
    inertia: 0,
    invInertia: 0,
  };
  nextBodyId += 1;
  const mass = bodyArea(body) * mat.density;
  body.mass = mass;
  body.invMass = body.static || mass <= 0 ? 0 : 1 / mass;
  const inertia = body.shape === 'circle'
    ? 0.5 * mass * body.r * body.r
    : (mass * (body.w * body.w + body.h * body.h)) / 12;
  body.inertia = inertia;
  body.invInertia = body.static || inertia <= 0 ? 0 : 1 / inertia;
  return body;
}

// The four corners of a box in world space, clockwise from top-left.
export function boxCorners(body) {
  const hw = body.w / 2;
  const hh = body.h / 2;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
}

function rotate(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

// Velocity of a point on a body: linear velocity plus the spin term.
export function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angVel * ry,
    y: body.vy + body.angVel * rx,
  };
}

// Apply a linear impulse at a point; spin follows from the lever arm.
function applyImpulse(body, jx, jy, px, py) {
  if (!body || body.static || body.invMass === 0) return;
  if (body.sleeping) wakeBody(body);
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * jy - ry * jx);
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function wrapAngle(angle) {
  while (angle > Math.PI * 2) angle -= Math.PI * 2;
  while (angle < -Math.PI * 2) angle += Math.PI * 2;
  return angle;
}

// ---- Contact generation -------------------------------------------------
// A contact carries the two bodies, a unit normal from a to b, the
// contact point, penetration depth, and the accumulated impulses the
// solver builds up over its iterations. vn0 is the closing speed when
// the contact was found, which decides restitution and impact events.

function makeContact(a, b, nx, ny, px, py, pen) {
  const len = Math.hypot(nx, ny) || 1;
  return {
    a,
    b,
    nx: nx / len,
    ny: ny / len,
    px,
    py,
    pen,
    rest: Math.max(a.restitution, b ? b.restitution : 0.2),
    fric: Math.sqrt(a.friction * (b ? b.friction : 0.6)),
    jn: 0,
    jt: 0,
    vn0: 0,
    reported: false,
  };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const pen = a.r + b.r - dist;
  if (pen <= 0) return [];
  if (dist < 0.001) return [makeContact(a, b, 1, 0, a.x + a.r, a.y, pen)];
  const nx = dx / dist;
  const ny = dy / dist;
  return [makeContact(a, b, nx, ny, a.x + nx * (a.r - pen / 2), a.y + ny * (a.r - pen / 2), pen)];
}

function collideCircleBox(circle, box) {
  // Closest point on the box to the circle's centre, in the box frame.
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const local = rotate(dx, dy, -box.angle);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const qx = clamp(local.x, -hw, hw);
  const qy = clamp(local.y, -hh, hh);
  const outside = qx !== local.x || qy !== local.y;
  if (outside) {
    const closest = rotate(qx, qy, box.angle);
    const cx = box.x + closest.x;
    const cy = box.y + closest.y;
    const nx = cx - circle.x;
    const ny = cy - circle.y;
    const dist = Math.hypot(nx, ny);
    const pen = circle.r - dist;
    if (pen <= 0 || dist < 0.001) return [];
    // Normal from the circle's centre toward the box: a -> b.
    return [makeContact(circle, box, nx / dist, ny / dist, cx, cy, pen)];
  }
  // Centre inside the box: escape along the shallowest axis, and the
  // normal is the OPPOSITE of the escape direction (a -> b again).
  const penX = hw - Math.abs(local.x);
  const penY = hh - Math.abs(local.y);
  const pen = circle.r + Math.min(penX, penY);
  let nx = 0;
  let ny = 0;
  if (penX < penY) nx = local.x >= 0 ? -1 : 1;
  else ny = local.y >= 0 ? -1 : 1;
  const world = rotate(nx, ny, box.angle);
  const px = circle.x + world.x * circle.r * 0.5;
  const py = circle.y + world.y * circle.r * 0.5;
  return [makeContact(circle, box, world.x, world.y, px, py, pen)];
}

function projectOnto(corners, nx, ny) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * nx + p.y * ny;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  // SAT on the four face normals; the shallowest overlap wins.
  const axes = [];
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(angle), y: Math.sin(angle) });
  }
  let bestOverlap = Infinity;
  let bestAxis = axes[0];
  for (const axis of axes) {
    const pa = projectOnto(ca, axis.x, axis.y);
    const pb = projectOnto(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return [];
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Normal must point from a to b.
  const toB = { x: b.x - a.x, y: b.y - a.y };
  if (toB.x * bestAxis.x + toB.y * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  const { nx, ny } = bestAxis;
  // The two deepest corners become the contacts.
  const scored = [];
  const pa = projectOnto(ca, nx, ny);
  const pb = projectOnto(cb, nx, ny);
  for (const p of cb) {
    const depth = pa.max - (p.x * nx + p.y * ny);
    if (depth > 0) scored.push({ p, depth });
  }
  for (const p of ca) {
    const depth = (p.x * nx + p.y * ny) - pb.min;
    if (depth > 0) scored.push({ p, depth });
  }
  scored.sort((m, n) => n.depth - m.depth);
  return scored.slice(0, 2).map(({ p, depth }) =>
    makeContact(a, b, nx, ny, p.x, p.y, Math.min(depth, bestOverlap)));
}

function collidePair(a, b) {
  if (a.static && b.static) return [];
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return collideCircleBox(a, b);
  if (a.shape === 'box' && b.shape === 'circle') {
    // collideCircleBox expects (circle, box) and returns a normal from
    // the circle to the box; swap the pair so a stays a and b stays b.
    return collideCircleBox(b, a).map((c) => ({
      ...c, a, b, nx: -c.nx, ny: -c.ny,
    }));
  }
  return collideBoxBox(a, b);
}

// The walls and the ground are implicit bounds, not bodies. A ground
// gap (chasm) lets bodies fall through between gap.x0 and gap.x1.
function boundsContacts(body, chasm) {
  const out = [];
  const top = FIELD.toolbarH;
  // Bounds normals point from the body (a) toward the wall (b) — the
  // ground's normal points DOWN at the floor, not up at the body.
  if (body.shape === 'circle') {
    if (body.x - body.r < 0) out.push(makeContact(body, null, -1, 0, 0, body.y, body.r - body.x));
    if (body.x + body.r > FIELD.width) out.push(makeContact(body, null, 1, 0, FIELD.width, body.y, body.x + body.r - FIELD.width));
    if (body.y - body.r < top) out.push(makeContact(body, null, 0, -1, body.x, top, body.r - (body.y - top)));
    const overGap = chasm && body.x > chasm.x0 && body.x < chasm.x1;
    if (!overGap && body.y + body.r > FIELD.groundY) {
      out.push(makeContact(body, null, 0, 1, body.x, FIELD.groundY, body.y + body.r - FIELD.groundY));
    }
  } else {
    const corners = boxCorners(body);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of corners) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    if (minX < 0) out.push(makeContact(body, null, -1, 0, 0, body.y, -minX));
    if (maxX > FIELD.width) out.push(makeContact(body, null, 1, 0, FIELD.width, body.y, maxX - FIELD.width));
    if (minY < top) out.push(makeContact(body, null, 0, -1, body.x, top, top - minY));
    const overGap = chasm && body.x > chasm.x0 && body.x < chasm.x1;
    if (!overGap && maxY > FIELD.groundY) {
      out.push(makeContact(body, null, 0, 1, body.x, FIELD.groundY, maxY - FIELD.groundY));
    }
  }
  return out;
}

// ---- Solver -------------------------------------------------------------
// One sequential-impulse pass over a contact: normal impulse with a
// restitution target, then friction capped by the normal impulse.
function solveContact(contact, correctPositions) {
  const { a, b } = contact;
  const va = pointVelocity(a, contact.px, contact.py);
  const vb = b ? pointVelocity(b, contact.px, contact.py) : { x: 0, y: 0 };
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * contact.nx + rvy * contact.ny;
  const ra = { x: contact.px - a.x, y: contact.py - a.y };
  const rb = b ? { x: contact.px - b.x, y: contact.py - b.y } : { x: 0, y: 0 };
  const rnA = ra.x * contact.ny - ra.y * contact.nx;
  const rnB = b ? rb.x * contact.ny - rb.y * contact.nx : 0;
  const invMassSum = a.invMass + (b ? b.invMass : 0)
    + a.invInertia * rnA * rnA + (b ? b.invInertia * rnB * rnB : 0);
  if (invMassSum <= 0) return;
  const effMass = 1 / invMassSum;
  // Restitution only for a hard hit, measured at first contact.
  const target = contact.vn0 < -PHYSICS.restVelocity ? -contact.rest * contact.vn0 : 0;
  let lambda = (target - vn) * effMass;
  const newJn = Math.max(0, contact.jn + lambda);
  lambda = newJn - contact.jn;
  contact.jn = newJn;
  applyImpulse(a, -lambda * contact.nx, -lambda * contact.ny, contact.px, contact.py);
  if (b) applyImpulse(b, lambda * contact.nx, lambda * contact.ny, contact.px, contact.py);

  // Friction, capped by how hard the bodies press together.
  const va2 = pointVelocity(a, contact.px, contact.py);
  const vb2 = b ? pointVelocity(b, contact.px, contact.py) : { x: 0, y: 0 };
  const tx = -contact.ny;
  const ty = contact.nx;
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  let jt = -vt * effMass;
  const maxFriction = contact.fric * contact.jn;
  jt = clamp(jt, -maxFriction, maxFriction);
  const deltaJt = jt - contact.jt;
  contact.jt = jt;
  applyImpulse(a, -deltaJt * tx, -deltaJt * ty, contact.px, contact.py);
  if (b) applyImpulse(b, deltaJt * tx, deltaJt * ty, contact.px, contact.py);

  // Positional correction ONLY on the last iteration, gentle: shoving
  // bodies apart every pass is what teleports light parts.
  if (correctPositions) {
    const slop = PHYSICS.correctionSlop;
    const depth = Math.max(contact.pen - slop, 0);
    if (depth > 0) {
      const totalInv = a.invMass + (b ? b.invMass : 0);
      if (totalInv > 0) {
        const push = (PHYSICS.correctionPercent * depth) / totalInv;
        a.x -= contact.nx * push * a.invMass;
        a.y -= contact.ny * push * a.invMass;
        if (b) {
          b.x += contact.nx * push * b.invMass;
          b.y += contact.ny * push * b.invMass;
        }
      }
    }
  }
}

// ---- Constraints --------------------------------------------------------
// A constraint joins two anchor points (local to each body). Springs
// pull toward a rest length, ropes only stop stretching, pins hold two
// anchors together gently, axles hold a rigid distance.
function anchorWorld(body, ax, ay) {
  const p = rotate(ax, ay, body.angle);
  return { x: body.x + p.x, y: body.y + p.y };
}

function solveConstraint(c) {
  const a = c.a;
  const b = c.b;
  const pa = anchorWorld(a, c.ax, c.ay);
  const pb = b ? anchorWorld(b, c.bx, c.by) : { x: c.bx, y: c.by };
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return;
  dx /= dist;
  dy /= dist;
  const totalInv = a.invMass + (b ? b.invMass : 0);
  if (totalInv <= 0) return;
  if (c.type === 'rope') {
    if (dist <= c.rest) return;
    const push = (dist - c.rest) / totalInv;
    a.x += dx * push * a.invMass;
    a.y += dy * push * a.invMass;
    if (b) {
      b.x -= dx * push * b.invMass;
      b.y -= dy * push * b.invMass;
    }
    return;
  }
  if (c.type === 'pin') {
    // Gentle: 0.25 per pass. A hard 0.8 buries wheels in the floor.
    const push = (dist * 0.25) / totalInv;
    a.x += dx * push * a.invMass;
    a.y += dy * push * a.invMass;
    if (b) {
      b.x -= dx * push * b.invMass;
      b.y -= dy * push * b.invMass;
    }
    return;
  }
  // Spring and axle: move toward the rest length, then damp the
  // relative velocity along the line.
  const stiffness = c.type === 'axle' ? 1.0 : (c.stiffness ?? 0.35);
  const push = ((dist - c.rest) * stiffness) / totalInv;
  a.x += dx * push * a.invMass;
  a.y += dy * push * a.invMass;
  if (b) {
    b.x -= dx * push * b.invMass;
    b.y -= dy * push * b.invMass;
  }
  if (c.type === 'spring') {
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = b ? pointVelocity(b, pb.x, pb.y) : { x: 0, y: 0 };
    const rel = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
    const damp = rel * (c.damping ?? 0.6) * 0.5;
    applyImpulse(a, damp * dx, damp * dy, pa.x, pa.y);
    if (b) applyImpulse(b, -damp * dx, -damp * dy, pb.x, pb.y);
  }
}

// ---- Step ---------------------------------------------------------------
// Advances every body by dt in SUBSTEPS substeps. env carries gravity,
// wind, an optional chasm, and an onImpact callback for sound, dust
// and score. Bodies that fall far below the world are flagged dead.
export function stepPhysics(bodies, constraints, dt, env) {
  const subDt = dt / SUBSTEPS;
  const gravity = env.gravity ?? PHYSICS.gravity;
  const wind = env.wind ?? 0;
  const chasm = env.chasm ?? null;
  for (let sub = 0; sub < SUBSTEPS; sub += 1) {
    for (const body of bodies) {
      if (body.dead || body.static) continue;
      if (body.sleeping) continue;
      // Wheel motors are a velocity servo, not a torque push: a plain
      // push stalls the moment friction bites. The servo sets the spin;
      // the drivetrain below pushes the wheel toward its rolling speed,
      // which is what lets a motor wheel climb a plank edge instead of
      // spinning in place against it. It only drives while grounded.
      if (body.wheel && body.motor !== 0) {
        const target = body.motor * body.motorSpeed;
        body.angVel += (target - body.angVel) * Math.min(1, 10 * subDt);
        if (body.grounded) {
          const rollingSpeed = body.motor * body.motorSpeed * body.r;
          const push = Math.max(-900 * subDt, Math.min(900 * subDt, rollingSpeed - body.vx));
          body.vx += push;
        }
      }
      body.vy += gravity * subDt;
      body.vx += wind * subDt;
      const drag = 1 - PHYSICS.airDrag * subDt;
      body.vx *= drag;
      body.vy *= drag;
      body.angVel *= 1 - PHYSICS.angularDrag * subDt;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > PHYSICS.maxSpeed) {
        body.vx = (body.vx / speed) * PHYSICS.maxSpeed;
        body.vy = (body.vy / speed) * PHYSICS.maxSpeed;
      }
      body.angVel = clamp(body.angVel, -PHYSICS.maxAngVel, PHYSICS.maxAngVel);
      body.x += body.vx * subDt;
      body.y += body.vy * subDt;
      body.angle = wrapAngle(body.angle + body.angVel * subDt);
      if (body.y > 1200 || !Number.isFinite(body.x) || !Number.isFinite(body.y)) {
        body.dead = true;
      }
    }

    const contacts = [];
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.dead) continue;
        if (a.static && b.static) continue;
        if (a.sleeping && b.sleeping) continue;
        // Cheap broad phase: bounding circles must overlap.
        const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
        const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
        for (const c of collidePair(a, b)) contacts.push(c);
      }
      for (const c of boundsContacts(a, chasm)) contacts.push(c);
    }

    // Closing speeds are measured before solving, so restitution and
    // impact reports see the hit as it really was. A wheel is grounded
    // when a contact point sits below its centre: the drivetrain only
    // drives a wheel that has something to push against.
    for (const body of bodies) {
      if (body.wheel) body.grounded = false;
    }
    for (const c of contacts) {
      for (const body of [c.a, c.b]) {
        if (body && body.wheel && c.py > body.y + body.r * 0.2) body.grounded = true;
      }
    }
    for (const c of contacts) {
      const va = pointVelocity(c.a, c.px, c.py);
      const vb = c.b ? pointVelocity(c.b, c.px, c.py) : { x: 0, y: 0 };
      c.vn0 = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
      if (env.onImpact && c.vn0 < -150 && !c.reported) {
        c.reported = true;
        env.onImpact(c.a, c.b, c.px, c.py, -c.vn0);
      }
      if (c.a.sleeping && c.vn0 < -30) wakeBody(c.a);
      if (c.b && c.b.sleeping && c.vn0 < -30) wakeBody(c.b);
    }

    for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
      const last = iter === SOLVER_ITERATIONS - 1;
      for (const c of contacts) solveContact(c, last);
      for (const con of constraints) solveConstraint(con);
    }

    // Sleep: a body barely moving for a while stops being simulated
    // until something hits it again.
    for (const body of bodies) {
      if (body.dead || body.static || body.sleeping) continue;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed < PHYSICS.sleepSpeed && Math.abs(body.angVel) < 0.2) {
        body.sleepTimer += subDt;
        if (body.sleepTimer > PHYSICS.sleepTime) {
          body.sleeping = true;
          body.vx = 0;
          body.vy = 0;
          body.angVel = 0;
        }
      } else {
        body.sleepTimer = 0;
      }
    }
  }
}
