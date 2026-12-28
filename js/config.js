// Every number that affects game feel lives here.
export const COLS = 11;
export const ROWS = 15; // row 0 is the open surface

// Where the miner digs to before each level, and returns to after losing a life.
export const CENTRE = { x: 5, y: 7 };

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const TUNE = {
  lives: 3,
  extraLifeAt: 10000,

  // speeds are in cells per second
  walkSpeed: 4.5,
  digSpeed: 3.4,

  hoseRange: 3,
  hoseSpeed: 15,
  pumpEvery: 0.24, // holding the button pumps at this rate
  hoseReload: 0.2, // after a miss
  pumpsToBurst: 4,
  puffDecay: 0.8, // seconds for a stunned enemy to lose one hit

  wispSpeed: 2.2,
  cinderSpeed: 2.0,
  speedPerLevel: 0.12,
  maxEnemySpeed: 3.6,
  ghostSpeed: 1.5,
  maxGhostSpeed: 2.4,
  hurryAfter: 50, // seconds before enemies speed up
  hurryFactor: 1.25,

  fireRange: 3,
  fireWindup: 0.65,
  fireTime: 0.5,

  fleeAfter: 2.5, // seconds the last enemy waits before running for the surface
  fleeFactor: 1.2,

  bonusAfterBoulders: 2,
  bonusTime: 10,

  boulderWobble: 0.75,
  boulderGravity: 22,
  boulderMaxSpeed: 10,

  introSpeed: 1.5, // the walk to the centre plays this much faster
  readyTime: 1,
  dyingTime: 1.4,
  clearTime: 1.7,
};

export const SCORE = {
  dig: 10,
  crush: [0, 1000, 2500, 4000, 6000, 8000, 10000, 12000, 15000],
  bonus: [400, 600, 800, 1000, 1000, 2000, 2000, 3000, 3000, 4000, 4000, 5000],
};
