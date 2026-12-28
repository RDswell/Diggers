// Every number that affects game feel lives here.
export const COLS = 11;
export const ROWS = 15; // row 0 is the open surface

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

  hornRange: 3,
  hornSpeed: 14,
  hornCooldown: 0.26,
  hornLock: 0.13, // the miner plants his feet this long per blast
  hitsToBurst: 4,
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
  fireSight: 4,
  fireWindup: 0.65,
  fireTime: 0.5,

  boulderWobble: 0.75,
  boulderGravity: 22,
  boulderMaxSpeed: 10,

  readyTime: 1.3,
  dyingTime: 1.4,
  clearTime: 1.7,
};

export const SCORE = {
  dig: 10,
  crush: [0, 1000, 2500, 4000, 6000, 8000, 10000],
};
