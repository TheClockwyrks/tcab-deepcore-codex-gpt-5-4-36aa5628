export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;
export const HUD_HEIGHT = 56;
export const VIEW_HEIGHT = STAGE_HEIGHT - HUD_HEIGHT;
export const TILE_SIZE = 80;
export const WORLD_COLUMNS = 32;
export const PLAYABLE_COLUMNS = { min: 1, max: 30 };
export const TICK_RATE = 60;
export const TICK_SECONDS = 1 / TICK_RATE;
export const TICK_MS = 1000 / TICK_RATE;
export const MINER_WIDTH = 54;
export const MINER_HEIGHT = 72;
export const MINER_SUIT_MASS = 200;
export const WORLD_SCALES = {
  quick: 0.5,
  standard: 1,
  marathon: 2,
} as const;
export const THRUST_SIZE_MULTIPLIER = {
  quick: 2,
  standard: 1,
  marathon: 0.67,
} as const;
export const COLORS = {
  void: "#05070a",
  sky: "#1b2536",
  surface: "#2c2620",
  topsoil: "#3a2c1f",
  rockbed: "#3a3d44",
  deepstone: "#20242c",
  coreshell: "#3a1512",
  coreGlow: "#ff6a2a",
  bedrock: "#0c0f14",
  stone: "#4c5360",
  tunnel: "#0a0d12",
  tunnelEdge: "#171b22",
  grid: "#ffffff14",
  ferron: "#b8794a",
  cuprite: "#4fb0a0",
  argenite: "#cdd6e0",
  voltite: "#5a8cff",
  pyronium: "#ff8a3a",
  adamite: "#8affda",
  resonite: "#4ad0ff",
  cryenite: "#b98cff",
  coreSample: "#ff4a2a",
  gas: "#9ad24a",
  lava: "#ff5220",
  fuel: "#ffcf4a",
  hull: "#46d6e6",
  cargo: "#c48a52",
  credits: "#ffd23a",
  miner: "#ffcf9a",
  flame: "#ffa63a",
  alert: "#ff5a52",
  panel: "#141a20",
  text: "#e8eef5",
  secondary: "#93a2b2",
  tertiary: "#5d6b7a",
} as const;

export type WorldSize = keyof typeof WORLD_SCALES;
export type Mode = "standard" | "hardcore";
export type Screen =
  | "title"
  | "mode-select"
  | "size-select"
  | "how-to-play"
  | "in-mine"
  | "paused"
  | "victory"
  | "game-over";
export type Panel =
  | "fuel-depot"
  | "ore-market"
  | "upgrade-shop"
  | "supply-depot"
  | "launch-pad"
  | "inventory";
export type Band = "topsoil" | "rockbed" | "deepstone" | "coreshell";
export type TileKind =
  | "rock"
  | "ore"
  | "material"
  | "gas"
  | "lava"
  | "stone"
  | "bedrock"
  | "tunnel"
  | "core";
export type OreName =
  | "Ferron"
  | "Marlite"
  | "Cuprite"
  | "Argenite"
  | "Cobaltine"
  | "Voltite"
  | "Halcite"
  | "Pyronium"
  | "Cindrite"
  | "Adamite"
  | "Verdite"
  | "Roselite"
  | "Aurite";
export type MaterialName = "resonite" | "cryenite";
export type MinerState =
  | "idle"
  | "walk"
  | "drill-down"
  | "drill-side"
  | "jetpack"
  | "fall"
  | "hurt"
  | "fuel-out";
export type BuildingId =
  | "fuel-depot"
  | "ore-market"
  | "save-pad"
  | "upgrade-shop"
  | "supply-depot"
  | "launch-pad";
export type ItemId =
  | "dynamite"
  | "plastic-explosives"
  | "quantum-teleporter"
  | "matter-transmitter"
  | "nanobots"
  | "emergency-fuel";
export type UpgradeTrack =
  | "fuel"
  | "drill"
  | "cargo"
  | "hull"
  | "jetpack"
  | "radiator"
  | "scanner";

export const bandBaseHealth: Record<Band, number> = {
  topsoil: 4,
  rockbed: 8,
  deepstone: 12,
  coreshell: 16,
};

export const bandFill: Record<Band, string> = {
  topsoil: COLORS.topsoil,
  rockbed: COLORS.rockbed,
  deepstone: COLORS.deepstone,
  coreshell: COLORS.coreshell,
};

export const bandGem: Partial<Record<Band, OreName>> = {
  rockbed: "Verdite",
  deepstone: "Roselite",
  coreshell: "Aurite",
};

export const oreDefs: Record<
  OreName,
  {
    value: number;
    weight: number;
    peak: number;
    minDepth: number;
    color: string;
    kind: "ore" | "gem";
  }
> = {
  Ferron: { value: 28, weight: 10, peak: 20, minDepth: 0, color: "#b8794a", kind: "ore" },
  Marlite: { value: 46, weight: 14, peak: 200, minDepth: 0, color: "#bea06a", kind: "ore" },
  Cuprite: { value: 65, weight: 18, peak: 475, minDepth: 0, color: "#4fb0a0", kind: "ore" },
  Argenite: { value: 150, weight: 24, peak: 900, minDepth: 550, color: "#cdd6e0", kind: "ore" },
  Cobaltine: { value: 240, weight: 31, peak: 1225, minDepth: 750, color: "#6676aa", kind: "ore" },
  Voltite: { value: 380, weight: 39, peak: 1525, minDepth: 1050, color: "#5a8cff", kind: "ore" },
  Halcite: { value: 560, weight: 48, peak: 1800, minDepth: 1300, color: "#c0ff52", kind: "ore" },
  Pyronium: { value: 820, weight: 58, peak: 2175, minDepth: 1650, color: "#ff8a3a", kind: "ore" },
  Cindrite: { value: 1250, weight: 70, peak: 2350, minDepth: 1900, color: "#ff643d", kind: "ore" },
  Adamite: { value: 1900, weight: 84, peak: 2425, minDepth: 2100, color: "#8affda", kind: "ore" },
  Verdite: { value: 450, weight: 48, peak: 900, minDepth: 630, color: "#57d96d", kind: "gem" },
  Roselite: { value: 1140, weight: 78, peak: 1525, minDepth: 1255, color: "#ff6d8f", kind: "gem" },
  Aurite: { value: 2460, weight: 116, peak: 2175, minDepth: 1880, color: "#ffd85f", kind: "gem" },
};

export const oreOrder = Object.keys(oreDefs) as OreName[];

export const rocketComponents = [
  { id: "hull-frame", label: "Hull Frame", credits: 4000, material: null },
  { id: "fuel-cells", label: "Fuel Cells", credits: 7500, material: null },
  { id: "guidance", label: "Guidance Unit", credits: 3000, material: "resonite" as const },
  { id: "thruster", label: "Thruster Assembly", credits: 6000, material: "cryenite" as const },
  { id: "ignition", label: "Ignition Core", credits: 5000, material: "coreSample" as const },
] as const;

export const upgradeTables = {
  fuel: [100, 175, 275, 400, 550],
  drill: [1, 1.5, 2.5, 3.5, 5],
  cargo: [15, 25, 40, 70, 120],
  hull: [100, 150, 220, 320, 450],
  jetpackLift: [350, 1100, 2850, 7400, 12700],
  jetpackClimb: [950, 1010, 1080, 1150, 1230],
  jetpackAccel: [1200, 1270, 1350, 1440, 1540],
  radiator: [0, 0.25, 0.45, 0.65, 0.8],
  scanner: [0, 10, 32],
  upgradePrices: [0, 300, 750, 1900, 4100],
} as const;

export const itemDefs: Record<
  ItemId,
  { label: string; price: number; slot: number; description: string }
> = {
  dynamite: { label: "Dynamite", price: 300, slot: 1, description: "Blast a 3x3 block." },
  "plastic-explosives": { label: "Plastic Explosives", price: 1000, slot: 2, description: "Blast a 5x5 block." },
  "quantum-teleporter": { label: "Quantum Teleporter", price: 1500, slot: 3, description: "Risky warp to the surface." },
  "matter-transmitter": { label: "Matter Transmitter", price: 8000, slot: 4, description: "Safe warp to the surface." },
  nanobots: { label: "Regenerative Nanobots", price: 4000, slot: 5, description: "Repair 20 hull underground." },
  "emergency-fuel": { label: "Emergency Fuel", price: 2000, slot: 6, description: "Restore 30 fuel underground." },
};

export const buildingOrder: BuildingId[] = [
  "fuel-depot",
  "ore-market",
  "save-pad",
  "upgrade-shop",
  "supply-depot",
  "launch-pad",
];

export const buildingTitles: Record<BuildingId, string> = {
  "fuel-depot": "Fuel Depot",
  "ore-market": "Ore Market",
  "save-pad": "Save Pad",
  "upgrade-shop": "Upgrade Shop",
  "supply-depot": "Supply Depot",
  "launch-pad": "Launch Pad",
};

export const deathCauses = ["fuel-out", "hull-destroyed", "core-detonation"] as const;
