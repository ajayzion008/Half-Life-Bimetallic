export const PHASES = {
  CU: {
    id: "CU",
    label: "Cu",
    color: "#ff8c2b",
    core: "#ffd0a1",
    glow: "rgba(255, 140, 43, 0.4)",
  },
  FE: {
    id: "FE",
    label: "Fe",
    color: "#4fc3f7",
    core: "#cceeff",
    glow: "rgba(79, 195, 247, 0.4)",
  },
};

export const LEVELS = [
  {
    id: 0,
    code: "SECTOR 01",
    name: "CALIBRATION LAB",
    desc: "Beginner-friendly cyclotron lab. No hazards.",
    decayMult: 0.25,
    speedMult: 0.7,
    spawnMult: 1.5,
    hazards: false,
  },
  {
    id: 1,
    code: "SECTOR 02",
    name: "INDUCTION",
    desc: "Standard bimetallic containment.",
    decayMult: 1.0,
    speedMult: 1.0,
    spawnMult: 1.0,
  },
  {
    id: 2,
    code: "SECTOR 03",
    name: "RESONANCE",
    desc: "Faster shards and rapid decay.",
    decayMult: 1.25,
    speedMult: 1.22,
    spawnMult: 0.82,
  },
  {
    id: 3,
    code: "SECTOR 04",
    name: "CRITICALITY",
    desc: "Maximum cyclotron load.",
    decayMult: 1.5,
    speedMult: 1.4,
    spawnMult: 0.68,
  },
];

export const CONFIG = {
  maxDt: 0.05,
  player: {
    radius: 20,
    speed: 360,
    dashSpeed: 880,
    dashDuration: 0.16,
    dashCooldown: 1.1,
    dashCost: 28,
    friction: 0.88,
    maxIntegrity: 100,
    maxHalfLife: 100,
    decayPerSecond: 6.5,
  },
  spawn: {
    baseInterval: 1.05,
    minInterval: 0.42,
    shardRadius: 12,
    minSpeed: 110,
    maxSpeed: 210,
  },
  storageKey: "half_life_bimetallic_best",
};
