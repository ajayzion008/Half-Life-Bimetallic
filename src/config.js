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

export const CONFIG = {
  maxDt: 0.05,
  player: {
    radius: 20,
    speed: 360,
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
