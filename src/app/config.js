export const SIM = {
  strands: 16,
  points: 48,
  segment: 0.1,
  gravity: -9.8,
  damping: 0.996,
  iterations: 8,
  step: 1 / 120,
};

export const BOWL = {
  radius: 3,
  center: 3,
  rim: 2.1,
  thickness: 0.16,
  table: -0.34,
};

export const NOODLES = [
  { name: "Ramen", color: "#f6d77a", radius: 0.055, roughness: 0.32 },
  { name: "Udon", color: "#f4ecd9", radius: 0.085, roughness: 0.42 },
  { name: "Soba", color: "#7c5b3d", radius: 0.045, roughness: 0.55 },
];
