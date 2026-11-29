// Deterministic screenshot scenes: ?shot=start|build|play|end (with
// &seed=N) stages a scene instead of running the game loop, paints it
// twice and lets main.js set window.__shotReady. Every shot is a real
// play of the game's own physics — nothing is posed by hand.
import { FIELD, STEP } from './config.js';
import { driveCart, fireCannon, pinBody, resetWorld, spawnPart, step } from './world.js';

function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) step(world, STEP);
}

// Four pinned planks across the chasm, end planks tilted as ramps.
function layBridge(world) {
  for (let i = 0; i < 4; i += 1) {
    const x = 706 + i * 118;
    const angle = i === 0 ? -0.14 : i === 3 ? 0.14 : 0;
    const plank = spawnPart(world, 'plank', x, FIELD.groundY - 8, angle);
    if (plank) pinBody(world, plank);
  }
}

export function stageShot(name, world) {
  if (name === 'start') {
    resetWorld(world, 'free');
    run(world, 1.5);
    // Three steel balls dropped on the castle: caught mid-collapse,
    // towers tipping and glass flying, rather than a settled aftermath.
    spawnPart(world, 'steel', 820, 280, 0);
    spawnPart(world, 'steel', 880, 230, 0);
    spawnPart(world, 'steel', 940, 280, 0);
    run(world, 1.3);
    return { screen: 'title', best: world.score };
  }
  if (name === 'build') {
    resetWorld(world, 'bridge');
    layBridge(world);
    run(world, 4);
    driveCart(world, true);
    run(world, 1.2);
    return { screen: 'play', best: world.score };
  }
  if (name === 'play') {
    resetWorld(world, 'tower');
    fireCannon(world, 1010, 480);
    // 0.85 s: the ball has just struck and the tower is tipping over.
    run(world, 0.85);
    return { screen: 'play', best: world.score };
  }
  if (name === 'end') {
    resetWorld(world, 'bridge');
    layBridge(world);
    run(world, 2);
    driveCart(world, true);
    // Drive until the cart makes it across, at most 30 s.
    let waited = 0;
    while (!world.complete && waited < 30) {
      step(world, STEP);
      waited += STEP;
    }
    return { screen: 'done', best: world.score };
  }
  return { screen: 'title', best: 0 };
}
