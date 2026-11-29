// Tumbleworks — every number the game agrees on, in one place.
// The field is 1280x800 logical pixels, a 64 px toolbar along the top
// and the ground at y = 752. Physics constants live in PHYSICS so the
// engine and the HUD never disagree about gravity or the speed cap.
export const FIELD = { width: 1280, height: 800, groundY: 752, toolbarH: 64 };

export const STEP = 1 / 60;
export const SUBSTEPS = 2;
export const SOLVER_ITERATIONS = 6;

export const PHYSICS = {
  gravity: 1400,
  airDrag: 0.12,
  angularDrag: 0.4,
  maxSpeed: 2600,
  maxAngVel: 20,
  sleepSpeed: 6,
  sleepTime: 0.6,
  maxBodies: 220,
  // Positional correction runs only on the last solver iteration:
  // correcting every pass teleports light bodies and pumps energy in.
  correctionPercent: 0.2,
  correctionSlop: 0.5,
  // Restitution only fires for a genuinely hard hit.
  restVelocity: 60,
};

// Density is mass per square pixel; restitution is bounciness;
// friction is how hard a surface grips.
export const MATERIALS = {
  wood: { density: 0.0016, restitution: 0.15, friction: 0.55 },
  steel: { density: 0.0042, restitution: 0.12, friction: 0.35 },
  rubber: { density: 0.0012, restitution: 0.82, friction: 0.8 },
  glass: { density: 0.001, restitution: 0.3, friction: 0.2 },
  ice: { density: 0.0014, restitution: 0.25, friction: 0.03 },
};

// Points the game hands out, so the HUD and the world agree.
export const SCORE = {
  impact: 2, // per hard knock, scaled by impact speed
  knockdown: 50, // per tower block knocked off its perch
  towerDown: 400,
  hoop: 150,
  bridgeCrossed: 500,
  bomb: 25,
};

// The cart is one big motor wheel; the chassis is drawn, not simulated.
export const CART = { wheelRadius: 30, motorSpeed: 14, driveAccel: 1 };

export const BEST_KEY = 'tumbleworks.best';
export const STARS_KEY = 'tumbleworks.stars.';

// Tools in toolbar order. Keys 1-0 then E pick them; each carries the
// label the toolbar draws and the one-line hint the bottom bar shows.
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around — fling them!' },
  { id: 'steel', key: '2', label: 'Steel ball', hint: 'Click to drop a heavy steel ball' },
  { id: 'bouncy', key: '3', label: 'Bouncy ball', hint: 'Click to drop a super-bouncy ball' },
  { id: 'box', key: '4', label: 'Wood box', hint: 'Click to drop a wooden crate' },
  { id: 'plank', key: '5', label: 'Plank', hint: 'Click to drop a plank · Shift+←→ to tilt it' },
  { id: 'wheel', key: '6', label: 'Wheel', hint: 'Click to drop a motor wheel — it rolls!' },
  { id: 'spring', key: '7', label: 'Spring', hint: 'Click two parts to spring them together' },
  { id: 'rope', key: '8', label: 'Rope', hint: 'Click two parts to rope them together' },
  { id: 'pin', key: '9', label: 'Pin', hint: 'Click a part to pin it in place (click again to free it)' },
  { id: 'bomb', key: '0', label: 'Bomb', hint: 'Click anywhere to blow it up!' },
  { id: 'eraser', key: 'E', label: 'Eraser', hint: 'Click a part to remove it' },
];

export const MISSIONS = [
  { id: 'free', label: 'Free Play', note: 'Smash the castle. Build anything.' },
  { id: 'bridge', label: 'Bridge the Gap', note: 'Span the gap with planks — pin the ends to the banks — then drive across!' },
  { id: 'tower', label: 'Topple the Tower', note: 'Fire the cannon — knock the tower flat. 3 balls!' },
  { id: 'hoop', label: 'Hoop Shot', note: 'Drag a ball back and let go to shoot. Score 3 hoops!' },
];

export const PALETTE = {
  skyTop: '#7ec8f7',
  skyBottom: '#cfeefb',
  hillFar: '#a8d89a',
  hillNear: '#7cc46a',
  ground: '#8a5a33',
  groundTop: '#5da244',
  toolbar: '#232a33',
  toolbarEdge: '#39434f',
  accent: '#ffb020',
  accentDark: '#e08e00',
  good: '#4ecb5d',
  danger: '#ff5a4e',
  ink: '#1c2733',
  paper: '#ffffff',
};

export const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';
