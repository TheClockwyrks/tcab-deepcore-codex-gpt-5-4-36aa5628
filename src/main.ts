// @ts-nocheck
import {
  HUD_HEIGHT,
  MINER_HEIGHT,
  MINER_WIDTH,
  PLAYABLE_COLUMNS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_SIZE,
  TICK_RATE,
  TICK_SECONDS,
  VIEW_HEIGHT,
  WORLD_COLUMNS,
  WORLD_SCALES,
  THRUST_SIZE_MULTIPLIER,
  COLORS,
  oreDefs,
  oreOrder,
  rocketComponents,
  upgradeTables,
  itemDefs,
  buildingOrder,
  buildingTitles,
  bandBaseHealth,
  bandFill,
} from "./spec";
import { ParticleCanvasPlayer } from "@test-cabinet/particle-runtime/canvas";

const assetUrls = import.meta.glob("../assets/**/*.{png,wav,json,mid}", {
  eager: true,
  import: "default",
  query: "?url",
});

const SAVE_KEY = "deepcore-save-v1";

function asset(path: string) {
  const key = `../assets/${path}`;
  return assetUrls[key] as string;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const mm = `${Math.floor(total / 60)}`.padStart(2, "0");
  const ss = `${total % 60}`.padStart(2, "0");
  return `${mm}:${ss}`;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class AudioManager {
  muted = false;
  sounds = new Map();
  loops = new Map();

  constructor() {
    const soundFiles = [
      "audio/drill.wav",
      "audio/jetpack.wav",
      "audio/pickup.wav",
      "audio/material.wav",
      "audio/explosion.wav",
      "audio/lava.wav",
      "audio/impact.wav",
      "audio/confirm.wav",
      "audio/launch.wav",
      "audio/death.wav",
      "audio/low-fuel.wav",
      "audio/core-alarm.wav",
      "audio/music.wav",
    ];
    for (const file of soundFiles) {
      const audio = new Audio(asset(file));
      audio.preload = "auto";
      this.sounds.set(file, audio);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    for (const sound of this.sounds.values()) sound.muted = muted;
    for (const sound of this.loops.values()) sound.muted = muted;
  }

  play(file, opts = {}) {
    if (this.muted) return;
    const base = this.sounds.get(file);
    if (!base) return;
    const a = base.cloneNode() as HTMLAudioElement;
    a.volume = opts.volume ?? 0.45;
    a.play().catch(() => {});
  }

  ensureLoop(key, file, volume = 0.35) {
    let loop = this.loops.get(key);
    if (!loop) {
      loop = new Audio(asset(file));
      loop.loop = true;
      loop.volume = volume;
      loop.muted = this.muted;
      this.loops.set(key, loop);
    }
    if (loop.paused && !this.muted) loop.play().catch(() => {});
  }

  stopLoop(key) {
    const loop = this.loops.get(key);
    if (!loop) return;
    loop.pause();
    loop.currentTime = 0;
  }
}

class AssetStore {
  images = new Map();
  frameSets = new Map();
  particles = new Map();

  async load() {
    const imageEntries = [
      ...Array.from({ length: 3 }, (_, i) => `tiles/topsoil-${i}.png`),
      ...Array.from({ length: 3 }, (_, i) => `tiles/rockbed-${i}.png`),
      ...Array.from({ length: 3 }, (_, i) => `tiles/deepstone-${i}.png`),
      ...Array.from({ length: 3 }, (_, i) => `tiles/coreshell-${i}.png`),
      ...Array.from({ length: 2 }, (_, i) => `tiles/stone-${i}.png`),
      "tiles/bedrock.png",
      "tiles/tunnel-fill.png",
      ...Array.from({ length: 4 }, (_, i) => `tiles/cracks/${i}.png`),
      ...Array.from({ length: 4 }, (_, i) => `tiles/lava/${i}.png`),
      ...oreOrder.map((name) => `ore/${name}.png`),
      "materials/resonite.png",
      "materials/cryenite.png",
      "materials/core.png",
      "materials/core-sample.png",
      ...buildingOrder.map((id) => `surface/${id}.png`),
      "surface/cave-mouth.png",
      ...Array.from({ length: 6 }, (_, i) => `rocket/stages/${i}.png`),
      "icons/fuel.png",
      "icons/hull.png",
      "icons/cargo.png",
      "icons/credits.png",
      "icons/depth.png",
      "icons/resonite.png",
      "icons/cryenite.png",
    ];
    const cycles = {
      idle: 4,
      walk: 6,
      "drill-down": 4,
      "drill-side": 4,
      jetpack: 4,
      fall: 3,
      hurt: 3,
      "fuel-out": 3,
    };
    for (const [name, count] of Object.entries(cycles)) {
      const frames = [];
      for (let i = 0; i < count; i += 1) {
        const img = await this.loadImage(asset(`miner/${name}/${i}.png`));
        frames.push(img);
      }
      this.frameSets.set(name, frames);
    }
    for (const entry of imageEntries) {
      const img = await this.loadImage(asset(entry));
      this.images.set(entry, img);
    }
    const particleFiles = [
      "fx/gas-seep.system.json",
      "fx/drill-debris.system.json",
      "fx/jetpack.system.json",
      "fx/ore-sparkle.system.json",
      "fx/material-shimmer.system.json",
      "fx/gas-explosion.system.json",
      "fx/lava-embers.system.json",
      "fx/impact-dust.system.json",
      "fx/core-extract.system.json",
      "fx/core-detonation.system.json",
      "fx/launch.system.json",
      "fx/death.system.json",
    ];
    for (const file of particleFiles) {
      this.particles.set(file, await fetch(asset(file)).then((res) => res.json()));
    }
  }

  loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }
}

class GameApp {
  root;
  stage;
  canvas;
  ctx;
  fxCanvas;
  fxCtx;
  overlay;
  hud;
  panel;
  menu;
  debug;
  noteEl;
  tipEl;
  assets = new AssetStore();
  audio = new AudioManager();
  particleBursts = [];
  fxPlayers = [];
  seed = 1;
  rng = mulberry32(1);
  autoStep = true;
  accumulator = 0;
  lastFrame = performance.now();
  animationId = 0;
  frameCounter = 0;
  screen = "title";
  panelId = null;
  mode = "standard";
  worldSize = "standard";
  muted = false;
  showDebug = false;
  saveData = null;
  summary = null;
  world = null;
  note = "";
  noteTimer = 0;
  hazardTip = null;
  hazardTipTimer = 0;
  menuIndex = 0;
  deathCause = null;
  keys = new Set();
  coreAlarmTimer = 0;
  lowFuelAlarmTimer = 0;
  inputs = {
    left: false,
    right: false,
    down: false,
    up: false,
  };

  constructor(root) {
    this.root = root;
    this.buildDom();
    this.installEvents();
  }

  async init() {
    await this.assets.load();
    this.loadSave();
    this.renderDom();
    this.resize();
    this.loop();
    (window as any).__deepcore = this.makeDebugApi();
  }

  buildDom() {
    this.stage = document.createElement("div");
    this.stage.style.position = "absolute";
    this.stage.style.left = "50%";
    this.stage.style.top = "50%";
    this.stage.style.width = `${STAGE_WIDTH}px`;
    this.stage.style.height = `${STAGE_HEIGHT}px`;
    this.stage.style.transformOrigin = "top left";
    this.stage.style.background = COLORS.void;
    this.stage.style.overflow = "hidden";
    this.stage.style.boxShadow = "0 0 40px rgba(0,0,0,0.6)";

    this.canvas = document.createElement("canvas");
    this.canvas.width = STAGE_WIDTH;
    this.canvas.height = STAGE_HEIGHT;
    this.canvas.style.position = "absolute";
    this.canvas.style.left = "0";
    this.canvas.style.top = "0";
    this.ctx = this.canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;

    this.fxCanvas = document.createElement("canvas");
    this.fxCanvas.width = STAGE_WIDTH;
    this.fxCanvas.height = STAGE_HEIGHT;
    this.fxCanvas.style.position = "absolute";
    this.fxCanvas.style.left = "0";
    this.fxCanvas.style.top = "0";
    this.fxCanvas.style.pointerEvents = "none";
    this.fxCtx = this.fxCanvas.getContext("2d");
    this.fxCtx.imageSmoothingEnabled = false;

    this.overlay = document.createElement("div");
    this.overlay.style.position = "absolute";
    this.overlay.style.inset = "0";
    this.overlay.style.pointerEvents = "none";

    this.hud = document.createElement("div");
    this.hud.style.position = "absolute";
    this.hud.style.left = "0";
    this.hud.style.top = "0";
    this.hud.style.width = "100%";
    this.hud.style.height = `${HUD_HEIGHT}px`;
    this.hud.style.pointerEvents = "none";

    this.panel = document.createElement("div");
    this.panel.style.position = "absolute";
    this.panel.style.inset = "80px 120px 80px 120px";
    this.panel.style.pointerEvents = "auto";

    this.menu = document.createElement("div");
    this.menu.style.position = "absolute";
    this.menu.style.inset = "0";
    this.menu.style.pointerEvents = "auto";

    this.noteEl = document.createElement("div");
    this.noteEl.style.position = "absolute";
    this.noteEl.style.left = "50%";
    this.noteEl.style.bottom = "16px";
    this.noteEl.style.transform = "translateX(-50%)";
    this.noteEl.style.pointerEvents = "none";

    this.tipEl = document.createElement("div");
    this.tipEl.style.position = "absolute";
    this.tipEl.style.left = "50%";
    this.tipEl.style.bottom = "84px";
    this.tipEl.style.transform = "translateX(-50%)";
    this.tipEl.style.pointerEvents = "auto";

    this.debug = document.createElement("pre");
    this.debug.style.position = "absolute";
    this.debug.style.right = "8px";
    this.debug.style.top = "64px";
    this.debug.style.margin = "0";
    this.debug.style.padding = "8px";
    this.debug.style.width = "360px";
    this.debug.style.maxHeight = "640px";
    this.debug.style.overflow = "auto";
    this.debug.style.background = "rgba(0,0,0,0.7)";
    this.debug.style.color = COLORS.text;
    this.debug.style.pointerEvents = "none";
    this.debug.style.fontSize = "12px";
    this.debug.style.lineHeight = "1.4";
    this.debug.style.display = "none";

    this.stage.append(this.canvas, this.fxCanvas, this.overlay);
    this.overlay.append(this.hud, this.panel, this.menu, this.noteEl, this.tipEl, this.debug);
    this.root.append(this.stage);
  }

  installEvents() {
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (event) => this.handleKeyDown(event.code, event));
    window.addEventListener("keyup", (event) => this.handleKeyUp(event.code));
    this.panel.addEventListener("click", (event) => this.handlePanelClick(event));
    this.menu.addEventListener("click", (event) => this.handleMenuClick(event));
    this.canvas.addEventListener("click", (event) => this.handleCanvasClick(event));
    this.tipEl.addEventListener("click", () => this.dismissTip());
  }

  resize() {
    const scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
    const x = (window.innerWidth - STAGE_WIDTH * scale) * 0.5;
    const y = (window.innerHeight - STAGE_HEIGHT * scale) * 0.5;
    this.stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  loop() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.autoStep) {
      this.accumulator += dt;
      while (this.accumulator >= TICK_SECONDS) {
        this.stepSimulation(1);
        this.accumulator -= TICK_SECONDS;
      }
    }
    this.render();
    this.animationId = requestAnimationFrame(() => this.loop());
  }

  reset(options = {}) {
    this.seed = options.seed ?? 1;
    this.rng = mulberry32(this.seed);
    this.autoStep = false;
    this.screen = "title";
    this.panelId = null;
    this.mode = "standard";
    this.worldSize = "standard";
    this.summary = null;
    this.world = null;
    this.deathCause = null;
    this.note = "";
    this.noteTimer = 0;
    this.menuIndex = 0;
    this.hazardTip = null;
    this.hazardTipTimer = 0;
    this.renderDom();
  }

  startExpedition(mode, size) {
    this.mode = mode;
    this.worldSize = size;
    const scale = WORLD_SCALES[size];
    const coreRow = Math.round(500 * scale);
    const rows = coreRow + 1;
    const rowBand = (row) => {
      const frac = row / coreRow;
      if (frac <= 0.25) return "topsoil";
      if (frac <= 0.5) return "rockbed";
      if (frac <= 0.75) return "deepstone";
      return "coreshell";
    };
    const tiles = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: WORLD_COLUMNS }, (_, col) => {
        if (col === 0 || col === WORLD_COLUMNS - 1) return { kind: "bedrock", band: rowBand(Math.max(row, 1)), damage: 0 };
        if (row === 0) return { kind: "tunnel", band: "topsoil", damage: 0 };
        if (row === coreRow) return { kind: "bedrock", band: "coreshell", damage: 0 };
        return { kind: "rock", band: rowBand(row), damage: 0 };
      }),
    );
    const placeCell = (predicate) => {
      for (;;) {
        const col = 1 + Math.floor(this.rng() * 30);
        const row = 4 + Math.floor(this.rng() * (coreRow - 6));
        if (predicate(row, col)) return { row, col };
      }
    };
    const caveCol = 15;
    tiles[1][caveCol] = { kind: "tunnel", band: "topsoil", damage: 0 };
    tiles[2][caveCol] = { kind: "tunnel", band: "topsoil", damage: 0 };
    tiles[3][caveCol] = { kind: "tunnel", band: "topsoil", damage: 0 };

    for (let row = 1; row < coreRow; row += 1) {
      const depthFrac = row / coreRow;
      const band = rowBand(row);
      for (let col = 1; col <= 30; col += 1) {
        if (tiles[row][col].kind !== "rock") continue;
        if (row <= 3) continue;
        const stoneChance = band === "topsoil" ? 0 : 0.016 + depthFrac * 0.06;
        const gasChance = band === "topsoil" ? 0 : 0.003 + depthFrac * 0.006;
        const lavaChance = band === "deepstone" || band === "coreshell" ? 0.008 + depthFrac * 0.026 : 0;
        if (this.rng() < stoneChance) {
          tiles[row][col] = { kind: "stone", band, damage: 0 };
          continue;
        }
        if (this.rng() < lavaChance) {
          tiles[row][col] = { kind: "lava", band, damage: 0 };
          continue;
        }
        if (this.rng() < gasChance) {
          tiles[row][col] = { kind: "gas", band, damage: 0 };
          continue;
        }
        if (this.rng() < 0.18) {
          const ore = this.rollOre(depthFrac, band);
          if (ore) tiles[row][col] = { kind: "ore", band, ore, damage: 0 };
        }
      }
    }
    const resonite = placeCell((row, col) => rowBand(row) === "rockbed" && tiles[row][col].kind === "rock");
    const cryenite = placeCell((row, col) => rowBand(row) === "deepstone" && tiles[row][col].kind === "rock");
    tiles[resonite.row][resonite.col] = { kind: "material", band: "rockbed", material: "resonite", damage: 0 };
    tiles[cryenite.row][cryenite.col] = { kind: "material", band: "deepstone", material: "cryenite", damage: 0 };

    const coreCol = 15;
    for (let col = coreCol - 2; col <= coreCol + 2; col += 1) {
      tiles[coreRow - 1][col] = { kind: "tunnel", band: "coreshell", damage: 0 };
      tiles[coreRow][col] = { kind: col === coreCol ? "core" : "tunnel", band: "coreshell", damage: 0 };
    }

    const buildings = this.makeBuildings();
    const surfaceY = TILE_SIZE - MINER_HEIGHT;
    this.world = {
      seed: this.seed,
      tiles,
      rows,
      coreRow,
      caveCol,
      buildings,
      simTicks: 0,
      elapsedSeconds: 0,
      credits: 0,
      creditsEarned: 0,
      deepestDepthMeters: 0,
      firstGasTipSeen: false,
      firstLavaTipSeen: false,
      groundCore: null,
      camera: { x: 0, y: 0, leadY: 0, dirTime: 0 },
      rocketInstalled: [],
      items: {
        dynamite: 0,
        "plastic-explosives": 0,
        "quantum-teleporter": 0,
        "matter-transmitter": 0,
        nanobots: 0,
        "emergency-fuel": 0,
      },
      tiers: { fuel: 1, drill: 1, cargo: 1, hull: 1, jetpack: 1, radiator: 1, scanner: 1 },
      satchel: { resonite: 0, cryenite: 0, coreSample: false },
      cargo: {},
      miner: {
        x: caveCol * TILE_SIZE + 13,
        y: surfaceY,
        vx: 0,
        vy: 0,
        facing: "east",
        state: "idle",
        grounded: true,
        fuel: upgradeTables.fuel[0],
        hull: upgradeTables.hull[0],
        maxFuel: upgradeTables.fuel[0],
        maxHull: upgradeTables.hull[0],
        hurtTimer: 0,
        drillTimer: 0,
        drilling: null,
        lastImpactVy: 0,
      },
    };
    this.autoStep = true;
    this.screen = "in-mine";
    this.panelId = null;
    this.summary = null;
    this.deathCause = null;
    this.note = "EXPEDITION STARTED";
    this.noteTimer = 2;
    this.audio.ensureLoop("music", "audio/music.wav", 0.28);
    this.renderDom();
  }

  makeBuildings() {
    const w = 180;
    const h = 140;
    const startX = 70;
    const gap = 18;
    return buildingOrder.map((id, index) => ({
      id,
      x: startX + index * (w + gap),
      y: TILE_SIZE - h,
      w,
      h,
    }));
  }

  rollOre(depthFrac, band) {
    const standardDepth = depthFrac * 2500;
    const weights = [];
    for (const name of oreOrder) {
      const def = oreDefs[name];
      if (standardDepth < def.minDepth) continue;
      const peak = def.peak;
      const delta = Math.abs(standardDepth - peak);
      const width = def.kind === "gem" ? 350 : 850;
      let weight = Math.max(0, 1 - delta / width);
      if (def.kind === "gem") weight *= 0.1;
      if (name === "Verdite" && band !== "rockbed") weight = 0;
      if (name === "Roselite" && band !== "deepstone") weight = 0;
      if (name === "Aurite" && band !== "coreshell") weight = 0;
      if (band === "topsoil" && def.kind === "gem") weight = 0;
      if (weight > 0) weights.push([name, weight]);
    }
    let total = 0;
    for (const [, weight] of weights) total += weight;
    if (!total) return null;
    let roll = this.rng() * total;
    for (const [name, weight] of weights) {
      roll -= weight;
      if (roll <= 0) return name;
    }
    return weights[weights.length - 1]?.[0] ?? null;
  }

  handleKeyDown(code, event) {
    if (code === "Backquote") {
      this.showDebug = !this.showDebug;
      this.debug.style.display = this.showDebug ? "block" : "none";
      return;
    }
    if (["ArrowLeft", "KeyA"].includes(code)) this.inputs.left = true;
    if (["ArrowRight", "KeyD"].includes(code)) this.inputs.right = true;
    if (["ArrowDown", "KeyS"].includes(code)) this.inputs.down = true;
    if (["ArrowUp", "KeyW", "Space"].includes(code)) this.inputs.up = true;
    this.keys.add(code);
    if (this.screen === "title" || this.screen === "mode-select" || this.screen === "size-select" || this.screen === "how-to-play" || this.screen === "victory" || this.screen === "game-over") {
      this.handleMenuKey(code);
      event.preventDefault();
      return;
    }
    if (code === "Escape") {
      if (this.hazardTip) {
        this.dismissTip();
        return;
      }
      if (this.panelId) {
        this.closePanel();
      } else if (this.screen === "paused") {
        this.screen = "in-mine";
      } else if (this.screen === "in-mine") {
        this.screen = "paused";
      }
      this.renderDom();
      return;
    }
    if (code === "KeyI") {
      this.panelId = this.panelId === "inventory" ? null : "inventory";
      this.renderDom();
    }
    if (code === "KeyM") {
      this.setMuted(!this.muted);
    }
    if (code === "KeyJ") this.jettison();
    if (code === "KeyE" || code === "Enter") this.activateNearbyBuilding();
    if (/^Digit[1-6]$/.test(code)) {
      const item = Object.keys(itemDefs).find((id) => itemDefs[id].slot === Number(code.slice(-1)));
      if (item) this.useItem(item);
    }
    if (code === "Space" && this.hazardTip) this.dismissTip();
  }

  handleKeyUp(code) {
    if (["ArrowLeft", "KeyA"].includes(code)) this.inputs.left = false;
    if (["ArrowRight", "KeyD"].includes(code)) this.inputs.right = false;
    if (["ArrowDown", "KeyS"].includes(code)) this.inputs.down = false;
    if (["ArrowUp", "KeyW", "Space"].includes(code)) this.inputs.up = false;
    this.keys.delete(code);
  }

  handleMenuKey(code) {
    const items = this.getMenuItems();
    if (code === "ArrowUp") this.menuIndex = (this.menuIndex + items.length - 1) % items.length;
    if (code === "ArrowDown") this.menuIndex = (this.menuIndex + 1) % items.length;
    if (code === "Enter" || code === "Space") items[this.menuIndex]?.action();
    if (code === "Escape" && (this.screen === "mode-select" || this.screen === "size-select" || this.screen === "how-to-play")) {
      if (this.screen === "mode-select") this.screen = "title";
      else if (this.screen === "size-select") this.screen = "mode-select";
      else this.screen = "title";
    }
    this.renderDom();
  }

  getMenuItems() {
    if (this.screen === "title") {
      const items = [];
      if (this.saveData) items.push({ label: "CONTINUE", action: () => this.resumeSave() });
      items.push({ label: "NEW EXPEDITION", action: () => { this.screen = "mode-select"; this.menuIndex = 0; } });
      items.push({ label: "HOW TO PLAY", action: () => { this.screen = "how-to-play"; this.menuIndex = 0; } });
      return items;
    }
    if (this.screen === "mode-select") {
      return [
        { label: "STANDARD", action: () => { this.mode = "standard"; this.screen = "size-select"; this.menuIndex = 0; } },
        { label: "HARDCORE", action: () => { this.mode = "hardcore"; this.screen = "size-select"; this.menuIndex = 0; } },
        { label: "BACK", action: () => { this.screen = "title"; this.menuIndex = 0; } },
      ];
    }
    if (this.screen === "size-select") {
      return [
        { label: "QUICK", action: () => this.startExpedition(this.mode, "quick") },
        { label: "STANDARD", action: () => this.startExpedition(this.mode, "standard") },
        { label: "MARATHON", action: () => this.startExpedition(this.mode, "marathon") },
        { label: "BACK", action: () => { this.screen = "mode-select"; this.menuIndex = 0; } },
      ];
    }
    if (this.screen === "victory") {
      return [
        { label: "PLAY AGAIN", action: () => this.startExpedition(this.mode, this.worldSize) },
        { label: "MENU", action: () => this.reset({ seed: this.seed }) },
      ];
    }
    if (this.screen === "game-over") {
      const items = [];
      if (this.mode === "standard" && this.saveData) items.push({ label: "CONTINUE FROM SAVE", action: () => this.resumeSave() });
      else items.push({ label: "PLAY AGAIN", action: () => this.startExpedition(this.mode, this.worldSize) });
      items.push({ label: "MENU", action: () => this.reset({ seed: this.seed }) });
      return items;
    }
    return [];
  }

  handleMenuClick(event) {
    const target = event.target as HTMLElement;
    const action = target.closest("[data-action]")?.getAttribute("data-action");
    if (!action) return;
    if (action === "BACK") {
      if (this.screen === "how-to-play") this.screen = "title";
      else if (this.screen === "size-select") this.screen = "mode-select";
      else if (this.screen === "mode-select") this.screen = "title";
      this.renderDom();
      return;
    }
    if (action === "RESUME") {
      this.screen = "in-mine";
      this.renderDom();
      return;
    }
    if (action === "RESTART") {
      this.startExpedition(this.mode, this.worldSize);
      return;
    }
    if (action === "QUIT TO MENU") {
      this.reset({ seed: this.seed });
      return;
    }
    const items = this.getMenuItems();
    const item = items.find((entry) => entry.label === action);
    item?.action();
    this.renderDom();
  }

  handlePanelClick(event) {
    const target = event.target as HTMLElement;
    const action = target.closest("[data-panel-action]")?.getAttribute("data-panel-action");
    if (!action) return;
    if (action === "close") return this.closePanel();
    if (action.startsWith("buy-upgrade:")) return this.buyUpgrade(action.split(":")[1]);
    if (action.startsWith("buy-item:")) return this.buyItem(action.split(":")[1]);
    if (action === "sell") return this.sell();
    if (action === "buy-fuel-10") return this.buyFuel(10);
    if (action === "buy-fuel-full") return this.buyFuel(9999);
    if (action === "buy-repair-20") return this.buyRepair(20);
    if (action === "buy-repair-full") return this.buyRepair(9999);
    if (action === "fabricate") return this.fabricate();
    if (action === "launch") return this.launch();
    if (action.startsWith("drop-ore:")) return this.dropOre(action.split(":")[1]);
    if (action.startsWith("use-item:")) return this.useItem(action.split(":")[1]);
    if (action === "jettison") return this.jettison();
    if (action === "save") return this.save();
  }

  handleCanvasClick(event) {
    if (!this.world || this.screen !== "in-mine") return;
    const rect = this.stage.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT;
    if (y <= HUD_HEIGHT) return;
    for (const building of this.world.buildings) {
      const sx = building.x - this.world.camera.x;
      const sy = building.y - this.world.camera.y + HUD_HEIGHT;
      if (x >= sx && x <= sx + building.w && y >= sy && y <= sy + building.h) {
        if (building.id === "save-pad") this.save();
        else this.openPanel(building.id);
        break;
      }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    this.audio.setMuted(muted);
    this.renderDom();
  }

  openPanel(panel) {
    if (this.screen !== "in-mine") return;
    this.panelId = panel;
    this.renderDom();
  }

  closePanel() {
    this.panelId = null;
    this.renderDom();
  }

  activateNearbyBuilding() {
    if (!this.world || this.screen !== "in-mine") return;
    const miner = this.world.miner;
    const centerX = miner.x + MINER_WIDTH * 0.5;
    for (const building of this.world.buildings) {
      const midX = building.x + building.w * 0.5;
      if (Math.abs(midX - centerX) < building.w * 0.5 + 30 && miner.y <= TILE_SIZE) {
        if (building.id === "save-pad") this.save();
        else this.openPanel(building.id);
        break;
      }
    }
  }

  stepSimulation(ticks) {
    if (!Number.isInteger(ticks) || ticks < 0) throw new Error("ticks must be a non-negative integer");
    if (!this.world || this.screen !== "in-mine") return;
    for (let i = 0; i < ticks; i += 1) this.stepOneTick();
  }

  stepOneTick() {
    const world = this.world;
    world.simTicks += 1;
    world.elapsedSeconds += TICK_SECONDS;
    if (this.noteTimer > 0) this.noteTimer -= TICK_SECONDS;
    else this.note = "";
    if (this.hazardTipTimer > 0) this.hazardTipTimer -= TICK_SECONDS;
    else if (this.hazardTip) this.hazardTip = null;
    const miner = world.miner;
    miner.maxFuel = upgradeTables.fuel[world.tiers.fuel - 1];
    miner.maxHull = upgradeTables.hull[world.tiers.hull - 1];
    miner.hurtTimer = Math.max(0, miner.hurtTimer - TICK_SECONDS);
    const inventoryOpen = this.panelId === "inventory";
    const frozen = this.panelId && this.panelId !== "inventory";
    if (!frozen) {
      if (world.satchel.coreSample || world.groundCore) {
        if (!world.coreTimer) world.coreTimer = 90;
        world.coreTimer -= TICK_SECONDS;
        if (world.coreTimer <= 0) {
          if (world.groundCore) {
            this.spawnBurst("fx/core-detonation.system.json", world.groundCore.col * TILE_SIZE + 40, world.groundCore.row * TILE_SIZE + 40);
            const dist = Math.hypot(miner.x / TILE_SIZE - world.groundCore.col, miner.y / TILE_SIZE - world.groundCore.row);
            world.groundCore = null;
            world.coreTimer = null;
            if (dist <= 3) this.kill("core-detonation");
            else this.notify("CORE SAMPLE DETONATED");
          } else {
            this.kill("core-detonation");
          }
          return;
        }
      } else {
        world.coreTimer = null;
      }
    }
    if (this.screen !== "in-mine" || frozen || inventoryOpen) {
      this.updateCamera();
      return;
    }
    const underground = miner.y + MINER_HEIGHT > TILE_SIZE;
    if (underground) miner.fuel = Math.max(0, miner.fuel - 0.4 * TICK_SECONDS);
    const move = (this.inputs.left ? -1 : 0) + (this.inputs.right ? 1 : 0);
    if (move !== 0) miner.facing = move < 0 ? "west" : "east";
    const loadKg = this.getLoadKg();
    const liftLimitKg = upgradeTables.jetpackLift[world.tiers.jetpack - 1];
    const loadFrac = clamp(loadKg / liftLimitKg, 0, 1.2);
    const overloaded = loadKg > liftLimitKg;
    const emptyClimb = upgradeTables.jetpackClimb[world.tiers.jetpack - 1];
    const emptyAccel = upgradeTables.jetpackAccel[world.tiers.jetpack - 1];
    const climbCap = emptyClimb * (1 - 0.42 * Math.min(loadFrac, 1));
    const climbAccel = emptyAccel * Math.max(0, 1 - loadFrac);
    const fallTerminal = 950 + 650 * Math.min(loadFrac, 1);

    if (!miner.drilling) {
      miner.vx = move * 250;
      if (!miner.grounded && move !== 0 && miner.fuel > 0) miner.fuel = Math.max(0, miner.fuel - 2 * TICK_SECONDS);
      if (this.inputs.up && miner.fuel > 0) {
        miner.vy -= climbAccel * TICK_SECONDS;
        miner.vy = Math.max(miner.vy, -climbCap);
        const burnFactor = clamp((-miner.vy - 250) / 650, 0, 1);
        const thrustBurn = lerp(5, 2, burnFactor) * THRUST_SIZE_MULTIPLIER[this.worldSize];
        miner.fuel = Math.max(0, miner.fuel - thrustBurn * TICK_SECONDS);
        this.audio.ensureLoop("jetpack", "audio/jetpack.wav", 0.22);
        this.spawnTrail("fx/jetpack.system.json", miner.x + MINER_WIDTH * 0.5, miner.y + MINER_HEIGHT + 10, "source-over");
      } else {
        this.audio.stopLoop("jetpack");
      }
      miner.vy += 1500 * TICK_SECONDS;
      miner.vy = Math.min(miner.vy, fallTerminal);
      if (miner.grounded && this.inputs.down) this.tryStartDrill("down");
      else if (miner.grounded && move !== 0) this.tryStartDrill(move < 0 ? "left" : "right");
    } else {
      miner.vx = 0;
      miner.vy = 0;
      this.audio.ensureLoop("drill", "audio/drill.wav", 0.18);
      this.spawnTrail("fx/drill-debris.system.json", miner.drilling.dir === "down" ? miner.x + MINER_WIDTH * 0.5 : miner.drilling.dir === "left" ? miner.x - 2 : miner.x + MINER_WIDTH + 2, miner.drilling.dir === "down" ? miner.y + MINER_HEIGHT + 2 : miner.y + 36, "source-over");
      miner.drillTimer += TICK_SECONDS;
      const target = this.tileAt(miner.drilling.col, miner.drilling.row);
      const damagePerHit = upgradeTables.drill[world.tiers.drill - 1];
      const maxHealth = target.maxHealth ?? bandBaseHealth[target.band];
      while (miner.drillTimer >= 0.125) {
        miner.drillTimer -= 0.125;
        if (miner.fuel > 0) miner.fuel = Math.max(0, miner.fuel - 0.25);
        target.health = (target.health ?? maxHealth) - damagePerHit;
        target.maxHealth = maxHealth;
        target.damage = clamp(1 - target.health / maxHealth, 0, 1);
      }
      const health = target.health ?? maxHealth;
      miner.drilling.progress = clamp(1 - health / maxHealth, 0, 1);
      if (miner.drilling.dir === "down") {
        const baseRow = Math.floor((miner.y + MINER_HEIGHT) / TILE_SIZE);
        miner.y = baseRow * TILE_SIZE - MINER_HEIGHT + TILE_SIZE * miner.drilling.progress;
      }
      if (health <= 0) this.finishDrill(target);
    }
    this.resolveMovement();
    this.applyHazards();
    if (miner.fuel <= 0 && underground) {
      miner.state = "fuel-out";
      this.kill("fuel-out");
      return;
    }
    if (miner.hull <= 0) {
      this.kill("hull-destroyed");
      return;
    }
    const depthMeters = Math.max(0, Math.floor(((miner.y + MINER_HEIGHT) / TILE_SIZE) * 5));
    world.deepestDepthMeters = Math.max(world.deepestDepthMeters, depthMeters);
    if (miner.grounded) miner.state = move !== 0 ? "walk" : "idle";
    if (!miner.grounded) miner.state = this.inputs.up && miner.fuel > 0 ? "jetpack" : "fall";
    if (miner.hurtTimer > 0) miner.state = "hurt";
    if (miner.drilling) miner.state = miner.drilling.dir === "down" ? "drill-down" : "drill-side";
    if (miner.fuel <= 0 && underground) miner.state = "fuel-out";
    this.updateCamera();
    if (miner.fuel < miner.maxFuel * 0.2) {
      this.lowFuelAlarmTimer -= TICK_SECONDS;
      if (this.lowFuelAlarmTimer <= 0) {
        this.audio.play("audio/low-fuel.wav", { volume: 0.25 });
        this.lowFuelAlarmTimer = 1.4;
      }
    } else {
      this.lowFuelAlarmTimer = 0;
    }
    if (world.coreTimer) {
      this.coreAlarmTimer -= TICK_SECONDS;
      const interval = world.coreTimer < 10 ? 0.4 : world.coreTimer < 30 ? 0.8 : 1.2;
      if (this.coreAlarmTimer <= 0) {
        this.audio.play("audio/core-alarm.wav", { volume: 0.32 });
        this.coreAlarmTimer = interval;
      }
    } else {
      this.coreAlarmTimer = 0;
    }
  }

  tileAt(col, row) {
    if (!this.world) return null;
    const r = clamp(row, 0, this.world.rows - 1);
    const c = clamp(col, 0, WORLD_COLUMNS - 1);
    const tile = this.world.tiles[r][c];
    const maxHealth = ["rock", "ore", "material", "gas", "lava"].includes(tile.kind) ? bandBaseHealth[tile.band] : null;
    return {
      ...tile,
      col: c,
      row: r,
      health: tile.health ?? maxHealth,
      maxHealth,
    };
  }

  setTile(col, row, spec) {
    if (!this.world) return;
    const tile = this.world.tiles[row][col];
    const band = tile.band;
    if (spec.kind === "rock") this.world.tiles[row][col] = { kind: "rock", band, damage: 0 };
    else if (spec.kind === "ore") this.world.tiles[row][col] = { kind: "ore", band, ore: spec.ore, damage: 0 };
    else if (spec.kind === "material") this.world.tiles[row][col] = { kind: "material", band, material: spec.material, damage: 0 };
    else if (spec.kind === "gas") this.world.tiles[row][col] = { kind: "gas", band, damage: 0 };
    else if (spec.kind === "lava") this.world.tiles[row][col] = { kind: "lava", band, damage: 0 };
    else if (spec.kind === "stone") this.world.tiles[row][col] = { kind: "stone", band, damage: 0 };
    else if (spec.kind === "tunnel") this.world.tiles[row][col] = { kind: "tunnel", band, damage: 0 };
    else if (spec.kind === "core") this.world.tiles[row][col] = { kind: "core", band: "coreshell", damage: 0 };
  }

  finishDrill(target) {
    const miner = this.world.miner;
    const tile = this.world.tiles[target.row][target.col];
    const dir = miner.drilling.dir;
    this.audio.play("audio/pickup.wav");
    if (tile.kind === "ore") {
      this.collectOre(tile.ore);
      this.spawnBurst("fx/ore-sparkle.system.json", target.col * TILE_SIZE + 40, target.row * TILE_SIZE + 40);
      this.world.tiles[target.row][target.col] = { kind: "tunnel", band: tile.band, damage: 0 };
    } else if (tile.kind === "material") {
      this.world.satchel[tile.material] += 1;
      this.spawnBurst("fx/material-shimmer.system.json", target.col * TILE_SIZE + 40, target.row * TILE_SIZE + 40);
      this.audio.play("audio/material.wav");
      this.world.tiles[target.row][target.col] = { kind: "tunnel", band: tile.band, damage: 0 };
      this.notify(`${tile.material.toUpperCase()} COLLECTED`);
    } else if (tile.kind === "gas") {
      this.world.tiles[target.row][target.col] = { kind: "tunnel", band: tile.band, damage: 0 };
      this.spawnBurst("fx/gas-explosion.system.json", target.col * TILE_SIZE + 40, target.row * TILE_SIZE + 40);
      const meters = target.row * 5;
      const damage = Math.max(60, 60 + 0.182 * (meters - 630));
      if (Math.abs(target.col - this.getMinerCol()) <= 1 && Math.abs(target.row - this.getMinerRow()) <= 1) {
        this.damageHull(damage, "gas");
        miner.vx += target.col < this.getMinerCol() ? 250 : -250;
      }
      this.audio.play("audio/explosion.wav");
    } else if (tile.kind === "lava") {
      const lump = tile.band === "coreshell" ? 100 : 60;
      this.damageHull(lump * (1 - upgradeTables.radiator[this.world.tiers.radiator - 1]), "lava");
      this.world.tiles[target.row][target.col] = { kind: "tunnel", band: tile.band, damage: 0 };
    } else if (tile.kind === "core") {
      this.spawnCoreSample();
      this.spawnBurst("fx/core-extract.system.json", target.col * TILE_SIZE + 40, target.row * TILE_SIZE + 40);
      this.notify("CORE SAMPLE EXTRACTED");
    } else {
      this.world.tiles[target.row][target.col] = { kind: "tunnel", band: tile.band, damage: 0 };
    }
    miner.drilling = null;
    miner.drillTimer = 0;
    this.audio.stopLoop("drill");
    if (dir === "down") miner.y = target.row * TILE_SIZE - MINER_HEIGHT;
  }

  tryStartDrill(dir) {
    const miner = this.world.miner;
    if (miner.drilling || !miner.grounded) return false;
    const col = this.getMinerCol();
    const row = this.getMinerRow();
    let targetCol = col;
    let targetRow = row;
    if (dir === "down") targetRow += 1;
    if (dir === "left") targetCol -= 1;
    if (dir === "right") targetCol += 1;
    const tile = this.tileAt(targetCol, targetRow);
    if (!tile || ["tunnel", "bedrock", "stone"].includes(tile.kind)) return false;
    miner.drilling = { col: targetCol, row: targetRow, dir, progress: 0 };
    miner.drillTimer = 0;
    return true;
  }

  resolveMovement() {
    const miner = this.world.miner;
    miner.lastImpactVy = miner.vy;
    const dx = miner.vx * TICK_SECONDS;
    const dy = miner.vy * TICK_SECONDS;
    miner.x = clamp(miner.x + dx, TILE_SIZE + 2, WORLD_COLUMNS * TILE_SIZE - TILE_SIZE - MINER_WIDTH - 2);
    if (dy !== 0) {
      const nextY = miner.y + dy;
      if (dy > 0) {
        const feetRow = Math.floor((nextY + MINER_HEIGHT) / TILE_SIZE);
        const leftCol = Math.floor((miner.x + 4) / TILE_SIZE);
        const rightCol = Math.floor((miner.x + MINER_WIDTH - 4) / TILE_SIZE);
        const surfaceHit = nextY + MINER_HEIGHT >= TILE_SIZE && miner.y + MINER_HEIGHT < TILE_SIZE;
        const solidBelow =
          (feetRow > 0 &&
            [leftCol, rightCol].some((col) => this.isSolidForCollision(this.tileAt(col, feetRow)))) ||
          surfaceHit;
        if (solidBelow) {
          const impactVy = miner.vy;
          miner.y = feetRow * TILE_SIZE - MINER_HEIGHT;
          miner.vy = 0;
          if (!miner.grounded) this.applyImpactDamage(impactVy);
          miner.grounded = true;
        } else {
          miner.y = nextY;
          miner.grounded = false;
        }
      } else {
        miner.y = nextY;
        miner.grounded = false;
      }
    }
    if (miner.y + MINER_HEIGHT < TILE_SIZE) miner.grounded = false;
  }

  applyImpactDamage(speed) {
    const safe = 680;
    if (speed <= safe) return;
    const damage = ((speed - safe) / 900) * 95;
    this.damageHull(damage, "impact");
    this.spawnBurst("fx/impact-dust.system.json", this.world.miner.x + MINER_WIDTH * 0.5, this.world.miner.y + MINER_HEIGHT + 8, "source-over");
    this.audio.play("audio/impact.wav");
  }

  applyHazards() {
    const miner = this.world.miner;
    const cells = this.overlappingCells(miner.x, miner.y, MINER_WIDTH, MINER_HEIGHT);
    for (const { col, row } of cells) {
      const tile = this.tileAt(col, row);
      if (tile.kind === "lava") {
        const drain = 32 * (1 - upgradeTables.radiator[this.world.tiers.radiator - 1]) * TICK_SECONDS;
        this.damageHull(drain, "lava");
        this.spawnBurst("fx/lava-embers.system.json", col * TILE_SIZE + 40, row * TILE_SIZE + 20, "source-over");
        this.audio.play("audio/lava.wav", { volume: 0.18 });
      }
    }
  }

  isSolidForCollision(tile) {
    if (!tile) return false;
    return !["tunnel"].includes(tile.kind);
  }

  overlappingCells(x, y, w, h) {
    const left = Math.floor(x / TILE_SIZE);
    const right = Math.floor((x + w - 1) / TILE_SIZE);
    const top = Math.floor(y / TILE_SIZE);
    const bottom = Math.floor((y + h - 1) / TILE_SIZE);
    const cells = [];
    for (let row = top; row <= bottom; row += 1) {
      for (let col = left; col <= right; col += 1) cells.push({ col, row });
    }
    return cells;
  }

  damageHull(amount, kind) {
    const miner = this.world.miner;
    miner.hull = Math.max(0, miner.hull - amount);
    miner.hurtTimer = 0.22;
    this.audio.play(kind === "gas" ? "audio/explosion.wav" : kind === "lava" ? "audio/lava.wav" : "audio/impact.wav", { volume: 0.22 });
    if (kind === "gas" && !this.world.firstGasTipSeen) {
      this.world.firstGasTipSeen = true;
      this.showTip("Gas pockets hide as ordinary stone. Watch for pale seep wisps and buy more hull before pushing deeper.");
    }
    if (kind === "lava" && !this.world.firstLavaTipSeen) {
      this.world.firstLavaTipSeen = true;
      this.showTip("Lava burns on contact and drilling through it costs a heavy hull chunk. Route around pools or buy radiator tiers first.");
    }
  }

  showTip(text) {
    this.hazardTip = text;
    this.hazardTipTimer = 8;
    this.renderDom();
  }

  dismissTip() {
    this.hazardTip = null;
    this.hazardTipTimer = 0;
    this.renderDom();
  }

  getMinerCol() {
    return Math.floor((this.world.miner.x + MINER_WIDTH * 0.5) / TILE_SIZE);
  }

  getMinerRow() {
    return Math.floor((this.world.miner.y + MINER_HEIGHT - 1) / TILE_SIZE);
  }

  collectOre(ore) {
    const slotsUsed = this.getSlotsUsed();
    const cap = upgradeTables.cargo[this.world.tiers.cargo - 1];
    if (slotsUsed >= cap) {
      this.notify("CARGO FULL");
      return;
    }
    this.world.cargo[ore] = (this.world.cargo[ore] ?? 0) + 1;
  }

  getSlotsUsed() {
    return Object.values(this.world.cargo).reduce((sum, count) => sum + count, 0);
  }

  getLoadKg() {
    let total = 0;
    for (const [ore, count] of Object.entries(this.world.cargo)) total += oreDefs[ore].weight * count;
    return total;
  }

  getScannerLock() {
    if (!this.world) return { locked: false, target: null, dirX: 0, dirY: 0, distanceTiles: null };
    const range = upgradeTables.scanner[this.world.tiers.scanner - 1] ?? 0;
    if (!range) return { locked: false, target: null, dirX: 0, dirY: 0, distanceTiles: null };
    const needed = [];
    if (!this.world.satchel.resonite) needed.push("resonite");
    if (!this.world.satchel.cryenite) needed.push("cryenite");
    const minerCol = this.getMinerCol();
    const minerRow = this.getMinerRow();
    let best = null;
    for (const material of needed) {
      const found = this.findTile("material", material);
      if (!found) continue;
      const dist = Math.hypot(found.col - minerCol, found.row - minerRow);
      if (dist <= range && (!best || dist < best.dist)) best = { material, col: found.col, row: found.row, dist };
    }
    if (!best) return { locked: false, target: null, dirX: 0, dirY: 0, distanceTiles: null };
    const dx = best.col - minerCol;
    const dy = best.row - minerRow;
    const len = Math.hypot(dx, dy) || 1;
    return { locked: true, target: best.material, dirX: dx / len, dirY: dy / len, distanceTiles: best.dist };
  }

  findTile(kind, material = null) {
    if (!this.world) return null;
    const minerCol = this.getMinerCol();
    const minerRow = this.getMinerRow();
    let best = null;
    for (let row = 0; row < this.world.rows; row += 1) {
      for (let col = 0; col < WORLD_COLUMNS; col += 1) {
        const tile = this.world.tiles[row][col];
        if (tile.kind !== kind) continue;
        if (material && tile.material !== material) continue;
        const dist = Math.hypot(col - minerCol, row - minerRow);
        if (!best || dist < best.dist) best = { col, row, dist };
      }
    }
    return best ? { col: best.col, row: best.row } : null;
  }

  updateCamera() {
    if (!this.world) return;
    const miner = this.world.miner;
    const cam = this.world.camera;
    const worldWidth = WORLD_COLUMNS * TILE_SIZE;
    const worldHeight = this.world.rows * TILE_SIZE;
    cam.x = clamp(miner.x + MINER_WIDTH * 0.5 - STAGE_WIDTH * 0.5, 0, worldWidth - STAGE_WIDTH);
    const vy = miner.vy;
    if (Math.abs(vy) > 10) cam.dirTime = clamp(cam.dirTime + TICK_SECONDS, 0, 2);
    else cam.dirTime = clamp(cam.dirTime - TICK_SECONDS * 2, 0, 2);
    const lead = (cam.dirTime / 2) * (VIEW_HEIGHT * 0.36) * Math.sign(vy);
    cam.leadY = lerp(cam.leadY, lead, 0.14);
    cam.y = clamp(miner.y + MINER_HEIGHT * 0.5 - VIEW_HEIGHT * 0.5 + cam.leadY, -240, worldHeight - VIEW_HEIGHT + 140);
  }

  spawnTrail(systemKey, x, y, composite = "lighter") {
    if (this.frameCounter % 6 !== 0) return;
    const system = this.assets.particles.get(systemKey);
    const off = document.createElement("canvas");
    off.width = 100;
    off.height = 100;
    const ctx = off.getContext("2d");
    const player = new ParticleCanvasPlayer(system, ctx, { clear: true, composite });
    this.particleBursts.push({ x: x - 50, y: y - 50, canvas: off, player, ttl: 0.25, once: false });
  }

  spawnBurst(systemKey, x, y, composite = "lighter") {
    const system = this.assets.particles.get(systemKey);
    const off = document.createElement("canvas");
    off.width = 100;
    off.height = 100;
    const ctx = off.getContext("2d");
    const player = new ParticleCanvasPlayer(system, ctx, { clear: true, composite });
    this.particleBursts.push({ x: x - 50, y: y - 50, canvas: off, player, ttl: 1.3, once: true });
  }

  notify(text) {
    this.note = text;
    this.noteTimer = 2.2;
    this.renderDom();
  }

  kill(cause) {
    if (!this.world) return;
    this.deathCause = cause;
    this.summary = {
      deepestDepthMeters: this.world.deepestDepthMeters,
      creditsEarned: this.world.creditsEarned,
      elapsedSeconds: this.world.elapsedSeconds,
      mode: this.mode,
      componentsInstalled: this.world.rocketInstalled.length,
      deathCause: cause,
    };
    this.audio.play("audio/death.wav");
    this.spawnBurst("fx/death.system.json", this.world.miner.x + MINER_WIDTH * 0.5, this.world.miner.y + MINER_HEIGHT * 0.5);
    if (this.mode === "hardcore") {
      localStorage.removeItem(SAVE_KEY);
      this.saveData = null;
    }
    this.screen = "game-over";
    this.panelId = null;
    if (this.world.satchel.coreSample || this.world.groundCore) {
      this.world.satchel.coreSample = false;
      this.world.groundCore = null;
      this.world.coreTimer = null;
    }
    this.renderDom();
  }

  save() {
    if (!this.world) return;
    if (this.world.coreTimer) {
      this.notify("SAVE BLOCKED: LIVE CORE SAMPLE");
      return;
    }
    const snapshot = {
      seed: this.seed,
      mode: this.mode,
      worldSize: this.worldSize,
      world: structuredClone(this.world),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    this.saveData = snapshot;
    this.notify("EXPEDITION SAVED");
    this.renderDom();
  }

  loadSave() {
    const raw = localStorage.getItem(SAVE_KEY);
    this.saveData = raw ? JSON.parse(raw) : null;
  }

  resumeSave() {
    if (!this.saveData) return;
    this.seed = this.saveData.seed;
    this.mode = this.saveData.mode;
    this.worldSize = this.saveData.worldSize;
    this.world = this.saveData.world;
    this.screen = "in-mine";
    this.panelId = null;
    this.autoStep = true;
    this.summary = null;
    this.updateCamera();
    this.notify("SAVE RESTORED");
    this.renderDom();
  }

  buyFuel(units) {
    if (!this.world) return;
    const miner = this.world.miner;
    const missing = miner.maxFuel - miner.fuel;
    const amount = Math.min(missing, units, this.world.credits);
    if (amount <= 0) return;
    miner.fuel += amount;
    this.world.credits -= amount;
    this.audio.play("audio/confirm.wav");
    this.renderDom();
  }

  buyRepair(points) {
    if (!this.world) return;
    const miner = this.world.miner;
    const missing = miner.maxHull - miner.hull;
    const amount = Math.min(missing, points, this.world.credits);
    if (amount <= 0) return;
    miner.hull += amount;
    this.world.credits -= amount;
    this.audio.play("audio/confirm.wav");
    this.renderDom();
  }

  sell() {
    if (!this.world) return;
    let total = 0;
    for (const [ore, count] of Object.entries(this.world.cargo)) total += oreDefs[ore].value * count;
    if (!total) return;
    this.world.cargo = {};
    this.world.credits += total;
    this.world.creditsEarned += total;
    this.audio.play("audio/confirm.wav");
    this.notify(`SOLD CARGO FOR ${total} CREDITS`);
    this.renderDom();
  }

  grantCredits(amount) {
    if (!this.world) return;
    this.world.credits += amount;
  }

  buyUpgrade(track) {
    if (!this.world) return;
    const tier = this.world.tiers[track];
    const maxTier = track === "scanner" ? 3 : 5;
    if (tier >= maxTier) return;
    const price = track === "scanner" ? upgradeTables.upgradePrices[tier] : upgradeTables.upgradePrices[tier];
    if (this.world.credits < price) return;
    this.world.credits -= price;
    this.world.tiers[track] += 1;
    if (track === "fuel") this.world.miner.fuel += upgradeTables.fuel[this.world.tiers.fuel - 1] - this.world.miner.maxFuel;
    if (track === "hull") this.world.miner.hull += upgradeTables.hull[this.world.tiers.hull - 1] - this.world.miner.maxHull;
    this.audio.play("audio/confirm.wav");
    this.renderDom();
  }

  buyItem(id) {
    if (!this.world) return;
    const def = itemDefs[id];
    if (this.world.credits < def.price) return;
    this.world.credits -= def.price;
    this.world.items[id] += 1;
    this.audio.play("audio/confirm.wav");
    this.renderDom();
  }

  useItem(id) {
    if (!this.world || !this.world.items[id]) return;
    const miner = this.world.miner;
    if (id === "nanobots") {
      if (miner.hull >= miner.maxHull) return this.notify("HULL ALREADY FULL");
      miner.hull = Math.min(miner.maxHull, miner.hull + 20);
    } else if (id === "emergency-fuel") {
      if (miner.fuel >= miner.maxFuel) return this.notify("FUEL ALREADY FULL");
      miner.fuel = Math.min(miner.maxFuel, miner.fuel + 30);
    } else if (id === "quantum-teleporter") {
      miner.y = (1 + this.rng() * 7) * TILE_SIZE - MINER_HEIGHT - 20;
      miner.vy = 150 + this.rng() * 550;
      miner.x = 15 * TILE_SIZE;
    } else if (id === "matter-transmitter") {
      miner.x = this.world.caveCol * TILE_SIZE + 13;
      miner.y = TILE_SIZE - MINER_HEIGHT;
      miner.vx = 0;
      miner.vy = 0;
    } else if (id === "dynamite" || id === "plastic-explosives") {
      const radius = id === "dynamite" ? 1 : 2;
      const col = this.getMinerCol();
      const row = this.getMinerRow();
      for (let r = row - radius; r <= row + radius; r += 1) {
        for (let c = col - radius; c <= col + radius; c += 1) {
          const tile = this.tileAt(c, r);
          if (!tile) continue;
          if (["bedrock", "material", "core"].includes(tile.kind)) continue;
          if (tile.kind === "gas") {
            this.world.tiles[r][c] = { kind: "tunnel", band: tile.band, damage: 0 };
            this.spawnBurst("fx/gas-explosion.system.json", c * TILE_SIZE + 40, r * TILE_SIZE + 40);
            this.damageHull(40, "gas");
          } else {
            this.world.tiles[r][c] = { kind: "tunnel", band: tile.band, damage: 0 };
          }
        }
      }
      this.audio.play("audio/explosion.wav");
    }
    this.world.items[id] -= 1;
    this.audio.play("audio/confirm.wav");
    this.renderDom();
  }

  dropOre(ore) {
    if (!this.world || !this.world.cargo[ore]) return;
    this.world.cargo[ore] -= 1;
    if (this.world.cargo[ore] <= 0) delete this.world.cargo[ore];
    this.notify(`DROPPED ${ore}`);
    this.renderDom();
  }

  spawnCoreSample() {
    if (!this.world) return;
    if (this.world.satchel.coreSample || this.world.groundCore) return;
    this.world.satchel.coreSample = true;
    this.world.coreTimer = 90;
  }

  jettison() {
    if (!this.world || !this.world.satchel.coreSample) return;
    this.world.satchel.coreSample = false;
    this.world.groundCore = { col: this.getMinerCol(), row: this.getMinerRow() };
    this.notify("CORE SAMPLE JETTISONED");
  }

  fabricate() {
    if (!this.world) return;
    const next = rocketComponents[this.world.rocketInstalled.length];
    if (!next) return;
    if (this.world.credits < next.credits) return;
    if (next.material === "resonite" && !this.world.satchel.resonite) return;
    if (next.material === "cryenite" && !this.world.satchel.cryenite) return;
    if (next.material === "coreSample" && !this.world.satchel.coreSample) return;
    this.world.credits -= next.credits;
    if (next.material === "resonite") this.world.satchel.resonite -= 1;
    if (next.material === "cryenite") this.world.satchel.cryenite -= 1;
    if (next.material === "coreSample") {
      this.world.satchel.coreSample = false;
      this.world.coreTimer = null;
    }
    this.world.rocketInstalled.push(next.id);
    this.audio.play("audio/confirm.wav");
    this.notify(`${next.label.toUpperCase()} INSTALLED`);
    this.renderDom();
  }

  launch() {
    if (!this.world || this.world.rocketInstalled.length < 5) return;
    this.spawnBurst("fx/launch.system.json", this.world.buildings.find((b) => b.id === "launch-pad").x + 90, TILE_SIZE - 20);
    this.audio.play("audio/launch.wav");
    this.summary = {
      deepestDepthMeters: this.world.deepestDepthMeters,
      creditsEarned: this.world.creditsEarned,
      elapsedSeconds: this.world.elapsedSeconds,
      mode: this.mode,
      componentsInstalled: this.world.rocketInstalled.length,
      deathCause: null,
    };
    localStorage.removeItem(SAVE_KEY);
    this.saveData = null;
    this.screen = "victory";
    this.panelId = null;
    this.renderDom();
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.fillStyle = COLORS.void;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    if (this.world) this.renderWorld();
    this.renderHudCanvas();
    this.renderParticles();
    this.renderDom();
    this.frameCounter += 1;
  }

  renderWorld() {
    const ctx = this.ctx;
    const world = this.world;
    const cam = world.camera;
    const skyGrad = ctx.createLinearGradient(0, HUD_HEIGHT, 0, 240);
    skyGrad.addColorStop(0, COLORS.sky);
    skyGrad.addColorStop(1, "#0d1420");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, HUD_HEIGHT, STAGE_WIDTH, VIEW_HEIGHT);

    const startRow = Math.max(0, Math.floor(cam.y / TILE_SIZE) - 1);
    const endRow = Math.min(world.rows - 1, Math.ceil((cam.y + VIEW_HEIGHT) / TILE_SIZE) + 1);
    for (let row = startRow; row <= endRow; row += 1) {
      for (let col = 0; col < WORLD_COLUMNS; col += 1) {
        const tile = world.tiles[row][col];
        const x = col * TILE_SIZE - cam.x;
        const y = row * TILE_SIZE - cam.y + HUD_HEIGHT;
        if (x < -TILE_SIZE || x > STAGE_WIDTH || y < HUD_HEIGHT - TILE_SIZE || y > STAGE_HEIGHT) continue;
        if (tile.kind === "tunnel") {
          if (row === 0) continue;
          this.drawShapedOpenCell(x, y, tile.band, false);
          continue;
        }
        if (tile.kind === "core") {
          this.drawShapedOpenCell(x, y, "coreshell", false);
          ctx.drawImage(this.assets.images.get("materials/core.png"), x, y, TILE_SIZE, TILE_SIZE);
          continue;
        }
        if (row === 0) continue;
        this.drawTileBase(tile, x, y);
      }
    }

    const cave = this.assets.images.get("surface/cave-mouth.png");
    ctx.drawImage(cave, world.caveCol * TILE_SIZE - 30 - cam.x, TILE_SIZE - 90 - cam.y + HUD_HEIGHT);

    for (const building of world.buildings) {
      const img = this.assets.images.get(`surface/${building.id}.png`);
      ctx.drawImage(img, building.x - cam.x, building.y - cam.y + HUD_HEIGHT, building.w, building.h);
    }

    const rocketStage = this.assets.images.get(`rocket/stages/${world.rocketInstalled.length}.png`);
    const pad = world.buildings.find((b) => b.id === "launch-pad");
    ctx.drawImage(rocketStage, pad.x - 20 - cam.x, pad.y - 80 - cam.y + HUD_HEIGHT, 220, 220);

    if (world.groundCore) {
      const img = this.assets.images.get("materials/core-sample.png");
      const x = world.groundCore.col * TILE_SIZE + 20 - cam.x;
      const y = world.groundCore.row * TILE_SIZE + 20 - cam.y + HUD_HEIGHT;
      ctx.drawImage(img, x, y, 40, 40);
      ctx.fillStyle = COLORS.alert;
      ctx.font = "16px monospace";
      ctx.fillText(`${Math.ceil(world.coreTimer ?? 0)}s`, x - 4, y - 6);
    }

    this.drawMiner();
    this.drawScanner();
  }

  drawTileBase(tile, x, y) {
    const variantIndex = (Math.abs(((x + y) / TILE_SIZE) | 0) + tile.band.length) % 3;
    const baseKey =
      tile.kind === "stone"
        ? `tiles/stone-${variantIndex % 2}.png`
        : tile.kind === "bedrock"
          ? "tiles/bedrock.png"
          : `tiles/${tile.band}-${variantIndex}.png`;
    const base = this.assets.images.get(baseKey);
    this.ctx.drawImage(base, x, y, TILE_SIZE, TILE_SIZE);
    if (tile.kind === "lava") {
      const lavaFrame = Math.floor(this.world.elapsedSeconds * 8) % 4;
      this.drawShapedOpenCell(x, y, tile.band, true, this.assets.images.get(`tiles/lava/${lavaFrame}.png`));
    }
    if (tile.kind === "ore") this.ctx.drawImage(this.assets.images.get(`ore/${tile.ore}.png`), x, y, TILE_SIZE, TILE_SIZE);
    if (tile.kind === "material") this.ctx.drawImage(this.assets.images.get(`materials/${tile.material}.png`), x, y, TILE_SIZE, TILE_SIZE);
    if (tile.damage) {
      const crack = this.assets.images.get(`tiles/cracks/${Math.min(3, Math.floor(tile.damage * 4))}.png`);
      this.ctx.drawImage(crack, x, y, TILE_SIZE, TILE_SIZE);
    }
    if (tile.kind === "gas" && this.frameCounter % 55 === (x + y) % 55) {
      this.spawnBurst("fx/gas-seep.system.json", x + 40, y + 55, "source-over");
    }
    this.ctx.strokeStyle = COLORS.grid;
    this.ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
  }

  drawShapedOpenCell(x, y, band, lava = false, fillOverride = null) {
    const ctx = this.ctx;
    ctx.fillStyle = bandFill[band];
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    const inner = fillOverride ?? this.assets.images.get("tiles/tunnel-fill.png");
    ctx.save();
    ctx.beginPath();
    const inset = 8;
    ctx.moveTo(x + inset, y);
    ctx.lineTo(x + TILE_SIZE - inset, y);
    ctx.quadraticCurveTo(x + TILE_SIZE, y, x + TILE_SIZE, y + inset);
    ctx.lineTo(x + TILE_SIZE, y + TILE_SIZE - inset);
    ctx.quadraticCurveTo(x + TILE_SIZE, y + TILE_SIZE, x + TILE_SIZE - inset, y + TILE_SIZE);
    ctx.lineTo(x + inset, y + TILE_SIZE);
    ctx.quadraticCurveTo(x, y + TILE_SIZE, x, y + TILE_SIZE - inset);
    ctx.lineTo(x, y + inset);
    ctx.quadraticCurveTo(x, y, x + inset, y);
    ctx.clip();
    ctx.drawImage(inner, x, y, TILE_SIZE, TILE_SIZE);
    ctx.restore();
    ctx.fillStyle = COLORS.tunnelEdge;
    ctx.fillRect(x, y, TILE_SIZE, 6);
    ctx.fillRect(x, y + TILE_SIZE - 6, TILE_SIZE, 6);
    ctx.fillRect(x, y, 6, TILE_SIZE);
    ctx.fillRect(x + TILE_SIZE - 6, y, 6, TILE_SIZE);
    if (lava) {
      ctx.fillStyle = `${bandFill[band]}aa`;
      ctx.fillRect(x, y, TILE_SIZE, 8);
      ctx.fillRect(x, y + TILE_SIZE - 8, TILE_SIZE, 8);
      ctx.fillRect(x, y, 8, TILE_SIZE);
      ctx.fillRect(x + TILE_SIZE - 8, y, 8, TILE_SIZE);
    }
  }

  drawMiner() {
    const ctx = this.ctx;
    const miner = this.world.miner;
    const frames = this.assets.frameSets.get(miner.state) ?? this.assets.frameSets.get("idle");
    const index = Math.floor(this.world.elapsedSeconds * (miner.state.startsWith("drill") ? 10 : 6)) % frames.length;
    const img = frames[index];
    const x = miner.x - this.world.camera.x;
    const y = miner.y - this.world.camera.y + HUD_HEIGHT;
    ctx.save();
    if (miner.facing === "west") {
      ctx.translate(x + 80, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, 80, 80);
    } else {
      ctx.drawImage(img, x, y, 80, 80);
    }
    ctx.restore();
  }

  drawScanner() {
    const lock = this.getScannerLock();
    if (!lock.locked) return;
    const ctx = this.ctx;
    const centerX = STAGE_WIDTH - 96;
    const centerY = HUD_HEIGHT + 42;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.strokeStyle = lock.target === "resonite" ? COLORS.resonite : COLORS.cryenite;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(lock.dirX * 26, lock.dirY * 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lock.dirX * 26, lock.dirY * 26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.text;
    ctx.font = "14px monospace";
    ctx.fillText(`${lock.target.toUpperCase()} ${lock.distanceTiles.toFixed(1)}t`, STAGE_WIDTH - 220, HUD_HEIGHT + 26);
  }

  renderParticles() {
    this.fxCtx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    for (let i = this.particleBursts.length - 1; i >= 0; i -= 1) {
      const burst = this.particleBursts[i];
      burst.player.update(TICK_SECONDS);
      burst.ttl -= TICK_SECONDS;
      const sx = burst.x - (this.world?.camera.x ?? 0);
      const sy = burst.y - (this.world?.camera.y ?? 0) + HUD_HEIGHT;
      this.fxCtx.drawImage(burst.canvas, sx, sy);
      if (burst.ttl <= 0) this.particleBursts.splice(i, 1);
    }
  }

  renderHudCanvas() {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, STAGE_WIDTH, HUD_HEIGHT);
    ctx.strokeStyle = "#32404d";
    ctx.strokeRect(0, 0, STAGE_WIDTH, HUD_HEIGHT);
  }

  renderDom() {
    const miner = this.world?.miner;
    const slotsUsed = this.world ? this.getSlotsUsed() : 0;
    const slotCap = this.world ? upgradeTables.cargo[this.world.tiers.cargo - 1] : 15;
    const loadKg = this.world ? this.getLoadKg() : 0;
    const liftLimit = this.world ? upgradeTables.jetpackLift[this.world.tiers.jetpack - 1] : 350;
    const depthMeters = this.world ? Math.max(0, Math.floor(((this.world.miner.y + MINER_HEIGHT) / TILE_SIZE) * 5)) : 0;
    this.hud.innerHTML = this.world
      ? `
      <div style="display:flex; gap:14px; align-items:center; height:56px; padding:8px 12px; color:${COLORS.text}; font:14px monospace;">
        ${this.renderBar("Fuel", miner.fuel, miner.maxFuel, COLORS.fuel, miner.fuel < miner.maxFuel * 0.2)}
        ${this.renderBar("Hull", miner.hull, miner.maxHull, COLORS.hull, miner.hull < miner.maxHull * 0.25)}
        ${this.renderBar("Cargo", slotsUsed, slotCap, COLORS.cargo, slotsUsed >= slotCap)}
        <div style="min-width:180px;">LOAD ${Math.round(loadKg)}kg ${loadKg > liftLimit ? `<span style="color:${COLORS.alert}">OVERLOAD</span>` : ""}</div>
        <div style="min-width:130px; color:${COLORS.credits}">CREDITS ${Math.floor(this.world.credits)}</div>
        <div style="min-width:120px;">DEPTH ${depthMeters}m</div>
        <div>MAT ${this.world.satchel.resonite ? "R" : "-"} ${this.world.satchel.cryenite ? "C" : "-"}</div>
        <div style="margin-left:auto;">I BAG · ESC · M ${this.muted ? "UNMUTE" : "MUTE"}</div>
      </div>
    `
      : "";
    this.noteEl.innerHTML = this.note
      ? `<div style="background:rgba(20,26,32,0.9); color:${COLORS.text}; border:1px solid #3a4756; padding:8px 12px;">${this.note}</div>`
      : "";
    this.tipEl.innerHTML = this.hazardTip
      ? `<div style="max-width:560px; background:rgba(20,26,32,0.92); color:${COLORS.text}; border:1px solid ${COLORS.alert}; padding:12px 14px;">${this.hazardTip}</div>`
      : "";
    this.panel.innerHTML = this.renderPanel();
    this.menu.innerHTML = this.renderScreen();
    this.debug.textContent = this.showDebug ? JSON.stringify(this.snapshot(), null, 2) : "";
  }

  renderBar(label, value, max, color, alert) {
    const pct = max ? clamp(value / max, 0, 1) : 0;
    return `
      <div style="min-width:150px;">
        <div>${label} ${Math.round(value)}/${Math.round(max)}</div>
        <div style="width:140px; height:10px; border:1px solid #3d4a58; background:#0b1015;">
          <div style="width:${pct * 100}%; height:100%; background:${alert ? COLORS.alert : color};"></div>
        </div>
      </div>
    `;
  }

  renderPanel() {
    if (!this.panelId || !this.world || this.screen !== "in-mine") return "";
    const wrap = (title, body) => `
      <div style="background:rgba(20,26,32,0.96); color:${COLORS.text}; border:1px solid #435366; padding:18px; pointer-events:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;"><strong>${title}</strong><button data-panel-action="close">CLOSE</button></div>
        ${body}
      </div>
    `;
    if (this.panelId === "fuel-depot") {
      return wrap("Fuel Depot", `
        <div style="display:flex; gap:16px;">
          <button data-panel-action="buy-fuel-10">BUY +10 FUEL</button>
          <button data-panel-action="buy-fuel-full">FILL TANK</button>
          <button data-panel-action="buy-repair-20">REPAIR +20 HULL</button>
          <button data-panel-action="buy-repair-full">FULL REPAIR</button>
        </div>
      `);
    }
    if (this.panelId === "ore-market") {
      const rows = Object.entries(this.world.cargo).map(([ore, count]) => `<div>${ore} x${count} = ${oreDefs[ore].value * count}</div>`).join("") || "<div>No cargo.</div>";
      return wrap("Ore Market", `${rows}<div style="margin-top:14px;"><button data-panel-action="sell">SELL ALL</button></div>`);
    }
    if (this.panelId === "upgrade-shop") {
      const rows = Object.keys(this.world.tiers).map((track) => {
        const tier = this.world.tiers[track];
        const maxTier = track === "scanner" ? 3 : 5;
        const price = tier >= maxTier ? null : upgradeTables.upgradePrices[tier];
        return `<div style="display:flex; justify-content:space-between; border-top:1px solid #26303b; padding:8px 0;">
          <div>${track.toUpperCase()} T${tier}${price ? ` → T${tier + 1}` : " MAX"}</div>
          <button data-panel-action="buy-upgrade:${track}" ${!price || price > this.world.credits ? "disabled" : ""}>${price ? `BUY ${price}` : "MAX"}</button>
        </div>`;
      }).join("");
      return wrap("Upgrade Shop", rows);
    }
    if (this.panelId === "supply-depot") {
      const rows = Object.entries(itemDefs).map(([id, def]) => `<div style="display:flex; justify-content:space-between; border-top:1px solid #26303b; padding:8px 0;">
        <div>${def.slot}. ${def.label} (${this.world.items[id]})<div style="color:${COLORS.secondary}; font-size:12px;">${def.description}</div></div>
        <button data-panel-action="buy-item:${id}" ${def.price > this.world.credits ? "disabled" : ""}>BUY ${def.price}</button>
      </div>`).join("");
      return wrap("Supply Depot", rows);
    }
    if (this.panelId === "launch-pad") {
      const next = rocketComponents[this.world.rocketInstalled.length];
      return wrap("Launch Pad", `
        <div>${rocketComponents.map((part, index) => `<div>${index < this.world.rocketInstalled.length ? "✓" : "·"} ${part.label}</div>`).join("")}</div>
        <div style="margin-top:14px;">
          ${next ? `<div>NEXT: ${next.label} · ${next.credits} credits${next.material ? ` · needs ${next.material}` : ""}</div><button data-panel-action="fabricate">FABRICATE</button>` : `<button data-panel-action="launch">LAUNCH</button>`}
        </div>
      `);
    }
    if (this.panelId === "inventory") {
      const ores = Object.entries(this.world.cargo).map(([ore, count]) => `<div style="display:flex; justify-content:space-between; border-top:1px solid #26303b; padding:6px 0;">
        <div>${ore} x${count} · ${oreDefs[ore].weight}kg each</div>
        <button data-panel-action="drop-ore:${ore}">DROP 1</button>
      </div>`).join("") || "<div>No ore in cargo.</div>";
      const items = Object.entries(itemDefs).map(([id, def]) => `<div style="display:flex; justify-content:space-between; border-top:1px solid #26303b; padding:6px 0;">
        <div>${def.label} (${this.world.items[id]})</div><button data-panel-action="use-item:${id}">USE</button>
      </div>`).join("");
      return wrap("Inventory", `
        <div>SLOTS ${this.getSlotsUsed()}/${upgradeTables.cargo[this.world.tiers.cargo - 1]} · LOAD ${Math.round(this.getLoadKg())}kg / ${upgradeTables.jetpackLift[this.world.tiers.jetpack - 1]}kg</div>
        ${this.getLoadKg() > upgradeTables.jetpackLift[this.world.tiers.jetpack - 1] ? `<div style="color:${COLORS.alert}">OVERLOAD</div>` : ""}
        <div style="margin-top:10px;">${ores}</div>
        <div style="margin-top:14px;">FIELD SUPPLIES</div>
        ${items}
        ${this.world.satchel.coreSample ? `<div style="margin-top:14px;"><button data-panel-action="jettison">JETTISON CORE SAMPLE</button></div>` : ""}
      `);
    }
    return "";
  }

  renderScreen() {
    if (this.screen === "in-mine") {
      const timer = this.world?.coreTimer
        ? `<div style="position:absolute; top:66px; left:50%; transform:translateX(-50%); padding:10px 14px; background:rgba(20,26,32,0.9); color:${COLORS.alert}; border:1px solid ${COLORS.alert};">CORE SAMPLE ${Math.ceil(this.world.coreTimer)}s · J TO JETTISON</div>`
        : "";
      return timer;
    }
    if (this.screen === "paused") {
      return this.modal("PAUSED", [
        ["RESUME", () => { this.screen = "in-mine"; this.renderDom(); }],
        ["RESTART", () => this.startExpedition(this.mode, this.worldSize)],
        ["QUIT TO MENU", () => this.reset({ seed: this.seed })],
      ]);
    }
    if (this.screen === "how-to-play") {
      return `
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:rgba(5,7,10,0.82); color:${COLORS.text};">
          <div style="width:820px; background:rgba(20,26,32,0.96); border:1px solid #405064; padding:24px;">
            <h2 style="margin-top:0;">HOW TO PLAY</h2>
            <p>Dig down, sell ore, buy upgrades, find Resonite and Cryenite, then extract the unstable Core Sample and install the final rocket part before the timer expires.</p>
            <p>Move with A/D or arrows, drill down with S/down, thrust up with W/up/space. You can drill down, left, and right, never up.</p>
            <p>Fuel only comes from the surface depot. Cargo slots and cargo weight are separate: a rich haul can overload the jetpack, so use the inventory to drop ore if you cannot lift off.</p>
            <p>Gas pockets hide as normal stone and explode when drilled. Lava burns on contact and drilling through it costs hull. The scanner points to uncollected materials once you buy it.</p>
            <p>Standard lets you restore from the last save. Hardcore deletes the save on death.</p>
            <button data-action="BACK" style="margin-top:12px;">BACK</button>
          </div>
        </div>
      `;
    }
    const items = this.getMenuItems();
    const summary = this.summary
      ? `<div style="color:${COLORS.secondary}; margin-bottom:18px;">DEEPEST ${this.summary.deepestDepthMeters}m · EARNED ${Math.floor(this.summary.creditsEarned)}cr · TIME ${formatTime(this.summary.elapsedSeconds)} · MODE ${this.summary.mode.toUpperCase()}${this.summary.deathCause ? ` · ${this.summary.deathCause}` : ""}</div>`
      : "";
    const title =
      this.screen === "title" ? "DEEPCORE" :
      this.screen === "mode-select" ? "SELECT MODE" :
      this.screen === "size-select" ? "SELECT WORLD SIZE" :
      this.screen === "victory" ? "VICTORY" :
      this.screen === "game-over" ? "GAME OVER" :
      "";
    const tagline =
      this.screen === "title"
        ? `<div style="color:${COLORS.secondary}; margin-bottom:18px;">Dig deep. Haul rich. Build the rocket. Escape Vhera Deep.</div>`
        : this.screen === "mode-select"
          ? `<div style="color:${COLORS.secondary}; margin-bottom:18px;">Standard restores from saves. Hardcore deletes the save on death.</div>`
          : this.screen === "size-select"
            ? `<div style="color:${COLORS.secondary}; margin-bottom:18px;">Quick 1250m · Standard 2500m · Marathon 5000m.</div>`
            : "";
    return `
      <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:rgba(5,7,10,0.76); color:${COLORS.text}; pointer-events:auto;">
        <div style="width:560px; background:linear-gradient(180deg, rgba(20,26,32,0.96), rgba(13,17,23,0.98)); border:1px solid #44566b; padding:30px;">
          <div style="font-size:48px; margin-bottom:8px;">${title}</div>
          ${tagline}
          ${summary}
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${items.map((item) => `<button data-action="${item.label}" style="padding:12px; text-align:left; background:${COLORS.panel}; color:${COLORS.text}; border:1px solid #394856;">${item.label}</button>`).join("")}
          </div>
        </div>
      </div>
    `;
  }

  modal(title, buttons) {
    return `
      <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:rgba(5,7,10,0.78); color:${COLORS.text}; pointer-events:auto;">
        <div style="width:420px; background:rgba(20,26,32,0.96); border:1px solid #44566b; padding:24px;">
          <div style="font-size:32px; margin-bottom:16px;">${title}</div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${buttons.map(([label]) => `<button data-action="${label}">${label}</button>`).join("")}
          </div>
        </div>
      </div>
    `;
  }

  snapshot() {
    const scanner = this.getScannerLock();
    if (!this.world) {
      return {
        version: 1,
        screen: this.screen,
        panel: this.panelId,
        mode: this.mode,
        worldSize: this.worldSize,
        autoStep: this.autoStep,
        muted: this.muted,
        simTime: 0,
        hasSave: Boolean(this.saveData),
      };
    }
    const miner = this.world.miner;
    return {
      version: 1,
      screen: this.screen,
      panel: this.panelId,
      mode: this.mode,
      worldSize: this.worldSize,
      autoStep: this.autoStep,
      muted: this.muted,
      simTime: this.world.elapsedSeconds,
      hasSave: Boolean(this.saveData),
      credits: this.world.credits,
      creditsEarned: this.world.creditsEarned,
      depthMeters: Math.max(0, Math.floor(((miner.y + MINER_HEIGHT) / TILE_SIZE) * 5)),
      deepestDepthMeters: this.world.deepestDepthMeters,
      coreTimer: this.world.coreTimer ?? null,
      coreGround: this.world.groundCore,
      camera: { x: this.world.camera.x, y: this.world.camera.y },
      miner: {
        x: miner.x,
        y: miner.y,
        vx: miner.vx,
        vy: miner.vy,
        col: this.getMinerCol(),
        row: this.getMinerRow(),
        facing: miner.facing,
        state: miner.state,
        grounded: miner.grounded,
        fuel: miner.fuel,
        maxFuel: miner.maxFuel,
        hull: miner.hull,
        maxHull: miner.maxHull,
        overloaded: this.getLoadKg() > upgradeTables.jetpackLift[this.world.tiers.jetpack - 1],
        drilling: miner.drilling,
      },
      cargo: {
        slotsUsed: this.getSlotsUsed(),
        slotCap: upgradeTables.cargo[this.world.tiers.cargo - 1],
        loadKg: this.getLoadKg(),
        liftLimitKg: upgradeTables.jetpackLift[this.world.tiers.jetpack - 1],
        ore: { ...this.world.cargo },
      },
      satchel: { ...this.world.satchel },
      tiers: { ...this.world.tiers },
      items: { ...this.world.items },
      rocket: {
        installed: [...this.world.rocketInstalled],
        nextComponent: rocketComponents[this.world.rocketInstalled.length]?.id ?? null,
      },
      scanner,
      summary: this.summary,
    };
  }

  buildings() {
    return this.world ? this.world.buildings.map((b) => ({ ...b })) : [];
  }

  makeDebugApi() {
    return {
      version: 1,
      reset: (options = {}) => this.reset(options),
      step: (ticks) => this.stepSimulation(ticks),
      snapshot: () => this.snapshot(),
      tileAt: (col, row) => this.tileAt(col, row),
      findTile: (kind) => this.findTile(kind),
      buildings: () => this.buildings(),
      startExpedition: (mode, size) => this.startExpedition(mode, size),
      teleport: (col, row) => {
        if (!this.world) return;
        this.world.miner.x = col * TILE_SIZE + (TILE_SIZE - MINER_WIDTH) * 0.5;
        this.world.miner.y = row * TILE_SIZE - MINER_HEIGHT;
        this.updateCamera();
      },
      setFuel: (value) => { if (this.world) this.world.miner.fuel = clamp(value, 0, this.world.miner.maxFuel); },
      setHull: (value) => { if (this.world) this.world.miner.hull = clamp(value, 0, this.world.miner.maxHull); },
      grantCredits: (amount) => this.grantCredits(amount),
      grantGear: (tiers) => {
        if (!this.world) return;
        if (typeof tiers === "number") {
          for (const key of Object.keys(this.world.tiers)) this.world.tiers[key] = key === "scanner" ? Math.min(3, tiers) : clamp(tiers, 1, 5);
        } else {
          Object.assign(this.world.tiers, tiers);
        }
      },
      addCargo: (ore, count) => { for (let i = 0; i < count; i += 1) this.collectOre(ore); },
      giveMaterial: (kind) => { if (this.world) this.world.satchel[kind] += 1; },
      dropOre: (ore) => this.dropOre(ore),
      spawnCoreSample: () => this.spawnCoreSample(),
      setTile: (col, row, spec) => this.setTile(col, row, spec),
      sell: () => this.sell(),
      buyUpgrade: (track) => this.buyUpgrade(track),
      buyFuel: (units) => this.buyFuel(units),
      buyRepair: (points) => this.buyRepair(points),
      buyItem: (id) => this.buyItem(id),
      useItem: (id) => this.useItem(id),
      fabricate: () => this.fabricate(),
      launch: () => this.launch(),
      openPanel: (panel) => this.openPanel(panel),
      openInventory: () => this.openPanel("inventory"),
      closePanel: () => this.closePanel(),
      save: () => this.save(),
      setMuted: (muted) => this.setMuted(muted),
      jettison: () => this.jettison(),
      setAutoStep: (enabled) => { this.autoStep = enabled; },
      keyDown: (code) => this.handleKeyDown(code, new KeyboardEvent("keydown", { code })),
      keyUp: (code) => this.handleKeyUp(code),
      press: (code) => { this.handleKeyDown(code, new KeyboardEvent("keydown", { code })); this.handleKeyUp(code); },
    };
  }
}

const app = new GameApp(document.getElementById("app"));
app.init();
