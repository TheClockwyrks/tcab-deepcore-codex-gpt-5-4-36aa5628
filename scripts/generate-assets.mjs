import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = "/work";
const assetsDir = path.join(root, "assets");
const tmpDir = path.join(root, ".generated");

fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const colors = {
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
  ferron: "#b8794a",
  marlite: "#bea06a",
  cuprite: "#4fb0a0",
  argenite: "#cdd6e0",
  cobaltine: "#6676aa",
  voltite: "#5a8cff",
  halcite: "#c6f74d",
  pyronium: "#ff8a3a",
  cindrite: "#ff643d",
  adamite: "#8affda",
  resonite: "#4ad0ff",
  cryenite: "#b98cff",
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
};

function run(bin, args) {
  execFileSync(bin, args, { stdio: "ignore" });
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function drawAsset(outPath, width, height, builder) {
  ensureDir(outPath);
  const base = path.join(tmpDir, path.basename(outPath, ".png"));
  const config = `${base}.json`;
  const actions = `${base}.actions.json`;
  fs.writeFileSync(
    config,
    JSON.stringify({
      width,
      height,
      background: "transparent",
      actions,
      preview: `${base}.preview.png`,
      layers: `${base}.layers.json`,
    }),
  );
  run("draw", ["init", "--config", config]);
  const ctx = {
    rect(x, y, w, h, color) {
      run("draw", ["fill-rect", "--config", config, "--x", `${x}`, "--y", `${y}`, "--width", `${w}`, "--height", `${h}`, "--color", color]);
    },
    line(x0, y0, x1, y1, color) {
      run("draw", ["line", "--config", config, "--x0", `${x0}`, "--y0", `${y0}`, "--x1", `${x1}`, "--y1", `${y1}`, "--color", color]);
    },
    circle(cx, cy, r, color) {
      run("draw", ["fill-circle", "--config", config, "--cx", `${cx}`, "--cy", `${cy}`, "--r", `${r}`, "--color", color]);
    },
    strokeRect(x, y, w, h, color) {
      run("draw", ["stroke-rect", "--config", config, "--x", `${x}`, "--y", `${y}`, "--width", `${w}`, "--height", `${h}`, "--color", color]);
    },
  };
  builder(ctx);
  run("draw", ["render", "--config", config, "--actions", actions, "--out", outPath, "--width", `${width}`, "--height", `${height}`]);
}

function drawSheetAsset(outDir, width, height, frames, builder) {
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.join(tmpDir, path.basename(outDir));
  const config = `${base}.sheet.json`;
  const actions = `${base}.sheet.actions.json`;
  fs.writeFileSync(
    config,
    JSON.stringify({
      width,
      height,
      background: "transparent",
      frames: Array.from({ length: frames }, (_, i) => i),
      actions,
      preview: `${base}.preview`,
      layers: `${base}.layers.json`,
    }),
  );
  run("draw-sheet", ["init", "--config", config]);
  const ctx = {
    rect(frame, x, y, w, h, color) {
      run("draw-sheet", ["fill-rect", "--config", config, "--frame", `${frame}`, "--x", `${x}`, "--y", `${y}`, "--width", `${w}`, "--height", `${h}`, "--color", color]);
    },
    line(frame, x0, y0, x1, y1, color) {
      run("draw-sheet", ["line", "--config", config, "--frame", `${frame}`, "--x0", `${x0}`, "--y0", `${y0}`, "--x1", `${x1}`, "--y1", `${y1}`, "--color", color]);
    },
    circle(frame, cx, cy, r, color) {
      run("draw-sheet", ["fill-circle", "--config", config, "--frame", `${frame}`, "--cx", `${cx}`, "--cy", `${cy}`, "--r", `${r}`, "--color", color]);
    },
  };
  builder(ctx);
  for (let frame = 0; frame < frames; frame += 1) {
    run("draw-sheet", ["render", "--config", config, "--actions", actions, "--frame", `${frame}`, "--out", path.join(outDir, `${frame}.png`), "--width", `${width}`, "--height", `${height}`]);
  }
}

function grainTile(outPath, baseColor, accent, seed, glow = false) {
  drawAsset(outPath, 80, 80, (ctx) => {
    ctx.rect(0, 0, 80, 80, baseColor);
    const rand = rng(seed);
    for (let i = 0; i < 180; i += 1) {
      const x = Math.floor(rand() * 80);
      const y = Math.floor(rand() * 80);
      const color = rand() > 0.5 ? `${accent}66` : `${baseColor}aa`;
      ctx.rect(x, y, 1, 1, color);
    }
    for (let i = 0; i < 18; i += 1) {
      const x0 = Math.floor(rand() * 80);
      const y0 = Math.floor(rand() * 80);
      const x1 = Math.max(0, Math.min(79, x0 + Math.floor(rand() * 11) - 5));
      const y1 = Math.max(0, Math.min(79, y0 + Math.floor(rand() * 11) - 5));
      ctx.line(x0, y0, x1, y1, `${accent}88`);
    }
    if (glow) {
      for (let i = 0; i < 8; i += 1) {
        ctx.circle(12 + i * 8, 72 - i * 7, 7, "#ff6a2a12");
      }
    }
  });
}

function oreOverlay(outPath, color, seed, crystal = false) {
  drawAsset(outPath, 80, 80, (ctx) => {
    const rand = rng(seed);
    for (let i = 0; i < 9; i += 1) {
      const x = 6 + Math.floor(rand() * 58);
      const y = 6 + Math.floor(rand() * 58);
      const w = 12 + Math.floor(rand() * 18);
      const h = crystal ? 5 + Math.floor(rand() * 10) : 8 + Math.floor(rand() * 14);
      ctx.rect(x, y, w, h, `${color}cc`);
      ctx.line(x, y + Math.floor(h / 2), x + w, y + Math.floor(h / 2), `${color}ff`);
      if (crystal) {
        ctx.line(x + Math.floor(w / 2), y, x + Math.floor(w / 2), y + h, "#ffffff99");
      }
    }
  });
}

function gemOverlay(outPath, color) {
  drawAsset(outPath, 80, 80, (ctx) => {
    ctx.circle(40, 40, 18, `${color}88`);
    ctx.rect(31, 24, 18, 10, color);
    ctx.line(31, 24, 23, 39, "#ffffffcc");
    ctx.line(49, 24, 57, 39, "#ffffffcc");
    ctx.line(23, 39, 31, 56, `${color}dd`);
    ctx.line(57, 39, 49, 56, `${color}dd`);
    ctx.line(31, 56, 49, 56, `${color}dd`);
    ctx.line(40, 24, 40, 56, "#ffffff66");
  });
}

function crystalNode(outPath, color) {
  drawAsset(outPath, 80, 80, (ctx) => {
    ctx.circle(40, 40, 24, `${color}22`);
    ctx.rect(22, 36, 12, 24, `${color}cc`);
    ctx.rect(36, 24, 12, 36, color);
    ctx.rect(50, 32, 10, 24, `${color}bb`);
    ctx.line(28, 36, 34, 24, "#ffffffaa");
    ctx.line(42, 24, 48, 12, "#ffffffaa");
    ctx.line(55, 32, 60, 22, "#ffffff88");
  });
}

function buildingSprite(outPath, main, accent, details) {
  drawAsset(outPath, 180, 140, (ctx) => {
    ctx.rect(0, 116, 180, 24, colors.surface);
    ctx.rect(14, 38, 152, 78, main);
    ctx.rect(20, 30, 140, 10, accent);
    ctx.strokeRect(14, 38, 152, 78, "#000000aa");
    for (const detail of details) {
      ctx.rect(...detail);
    }
  });
}

function minerFrame(ctx, frame, pose) {
  const leg = pose.leg ?? 0;
  const arm = Math.round(pose.arm ?? 0);
  const jet = pose.jet ?? false;
  const slump = pose.slump ?? 0;
  const drillDown = pose.drillDown ?? false;
  const drillSide = pose.drillSide ?? false;
  const hurt = pose.hurt ?? false;
  const bodyY = 18 + slump;
  ctx.rect(frame, 32, bodyY + 10, 16, 24, "#6f7b8f");
  ctx.rect(frame, 30, bodyY + 8, 20, 8, colors.miner);
  ctx.rect(frame, 28, bodyY + 2, 22, 12, "#ad845d");
  ctx.rect(frame, 38, bodyY + 5, 8, 4, "#ffffffcc");
  ctx.rect(frame, 26, bodyY + 12, 6, 18, "#555e70");
  ctx.rect(frame, 48, bodyY + 12, 6, 18, "#555e70");
  ctx.rect(frame, 28 + arm, bodyY + 20, 28, 4, "#7f8ba4");
  ctx.rect(frame, 52, bodyY + 18, 16, 7, hurt ? colors.alert : "#75839b");
  if (drillDown) {
    ctx.rect(frame, 39, bodyY + 34, 6, 20, "#75839b");
    ctx.line(frame, 42, bodyY + 54, 36, bodyY + 62, colors.fuel);
    ctx.line(frame, 42, bodyY + 54, 48, bodyY + 62, colors.fuel);
  }
  if (drillSide) {
    ctx.rect(frame, 56, bodyY + 18, 12, 7, "#75839b");
    ctx.line(frame, 68, bodyY + 21, 76, bodyY + 16, colors.fuel);
    ctx.line(frame, 68, bodyY + 21, 76, bodyY + 26, colors.fuel);
  }
  ctx.rect(frame, 32, bodyY + 34, 6, 16, "#353d49");
  ctx.rect(frame, 42, bodyY + 34, 6, 16, "#353d49");
  ctx.rect(frame, 28, bodyY + 50 + leg, 8, 12, "#211d1b");
  ctx.rect(frame, 44, bodyY + 50 - leg, 8, 12, "#211d1b");
  if (jet) {
    ctx.rect(frame, 29, bodyY + 61, 6, 8, colors.flame);
    ctx.rect(frame, 45, bodyY + 61, 6, 8, colors.flame);
    ctx.rect(frame, 30, bodyY + 68, 4, 6, "#ffd27a");
    ctx.rect(frame, 46, bodyY + 68, 4, 6, "#ffd27a");
  }
}

function writeWav(outPath, durationSeconds, renderSample) {
  ensureDir(outPath);
  const sampleRate = 44100;
  const frames = Math.floor(durationSeconds * sampleRate);
  const data = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i += 1) {
    const t = i / sampleRate;
    const sample = Math.max(-1, Math.min(1, renderSample(t, i / frames)));
    data.writeInt16LE(Math.floor(sample * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(outPath, Buffer.concat([header, data]));
}

function particleSystem(loop, emitters, outPath) {
  ensureDir(outPath);
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        dimensions: 2,
        field: { width: 100, height: 100 },
        durationMs: loop ? 1200 : 1600,
        fps: 30,
        loop,
        forces: { drag: 0.8, gravity: -40 },
        emitters,
      },
      null,
      2,
    ),
  );
}

grainTile(path.join(assetsDir, "tiles/topsoil-0.png"), colors.topsoil, "#5d4734", 1);
grainTile(path.join(assetsDir, "tiles/topsoil-1.png"), colors.topsoil, "#6c4d2f", 2);
grainTile(path.join(assetsDir, "tiles/topsoil-2.png"), colors.topsoil, "#7b5632", 3);
grainTile(path.join(assetsDir, "tiles/rockbed-0.png"), colors.rockbed, "#58616f", 4);
grainTile(path.join(assetsDir, "tiles/rockbed-1.png"), colors.rockbed, "#647080", 5);
grainTile(path.join(assetsDir, "tiles/rockbed-2.png"), colors.rockbed, "#545d69", 6);
grainTile(path.join(assetsDir, "tiles/deepstone-0.png"), colors.deepstone, "#37404d", 7);
grainTile(path.join(assetsDir, "tiles/deepstone-1.png"), colors.deepstone, "#2d3542", 8);
grainTile(path.join(assetsDir, "tiles/deepstone-2.png"), colors.deepstone, "#3b4551", 9);
grainTile(path.join(assetsDir, "tiles/coreshell-0.png"), colors.coreshell, "#65352a", 10, true);
grainTile(path.join(assetsDir, "tiles/coreshell-1.png"), colors.coreshell, "#7b3c2f", 11, true);
grainTile(path.join(assetsDir, "tiles/coreshell-2.png"), colors.coreshell, "#57271f", 12, true);
grainTile(path.join(assetsDir, "tiles/bedrock.png"), colors.bedrock, "#1a1f28", 13);
grainTile(path.join(assetsDir, "tiles/stone-0.png"), colors.stone, "#7a8291", 14);
grainTile(path.join(assetsDir, "tiles/stone-1.png"), colors.stone, "#8993a4", 15);
drawAsset(path.join(assetsDir, "tiles/tunnel-fill.png"), 80, 80, (ctx) => {
  ctx.rect(0, 0, 80, 80, colors.tunnel);
  for (let i = 0; i < 40; i += 1) {
    ctx.circle((i * 17) % 80, (i * 29) % 80, 1 + (i % 3), "#11172299");
  }
});

drawSheetAsset(path.join(assetsDir, "tiles/cracks"), 80, 80, 4, (ctx) => {
  const strokes = [
    [[20, 18, 42, 38], [42, 38, 58, 62]],
    [[14, 12, 42, 42], [42, 42, 70, 68], [36, 34, 26, 60]],
    [[8, 12, 40, 44], [40, 44, 72, 72], [44, 36, 58, 18], [24, 50, 10, 72]],
    [[8, 8, 42, 42], [42, 42, 76, 76], [44, 40, 72, 14], [20, 48, 8, 72], [18, 18, 62, 30]],
  ];
  strokes.forEach((frameStrokes, frame) => {
    for (const [x0, y0, x1, y1] of frameStrokes) {
      ctx.line(frame, x0, y0, x1, y1, "#dce6f2aa");
      ctx.line(frame, x0 + 1, y0, x1 + 1, y1, "#00000055");
    }
  });
});

drawSheetAsset(path.join(assetsDir, "tiles/lava"), 80, 80, 4, (ctx) => {
  for (let frame = 0; frame < 4; frame += 1) {
    ctx.rect(frame, 0, 0, 80, 80, "#d64218");
    for (let i = 0; i < 6; i += 1) {
      ctx.circle(frame, 12 + ((i * 13 + frame * 6) % 60), 16 + ((i * 11 + frame * 9) % 50), 8 + ((i + frame) % 6), i % 2 ? "#ff9a3a99" : "#ffdb6b55");
    }
  }
});

const oreColors = {
  Ferron: colors.ferron,
  Marlite: colors.marlite,
  Cuprite: colors.cuprite,
  Argenite: colors.argenite,
  Cobaltine: colors.cobaltine,
  Voltite: colors.voltite,
  Halcite: colors.halcite,
  Pyronium: colors.pyronium,
  Cindrite: colors.cindrite,
  Adamite: colors.adamite,
};
Object.entries(oreColors).forEach(([name, color], index) => {
  oreOverlay(path.join(assetsDir, `ore/${name}.png`), color, 100 + index, name.includes("ite"));
});
gemOverlay(path.join(assetsDir, "ore/Verdite.png"), "#57d96d");
gemOverlay(path.join(assetsDir, "ore/Roselite.png"), "#ff6d8f");
gemOverlay(path.join(assetsDir, "ore/Aurite.png"), "#ffd85f");
crystalNode(path.join(assetsDir, "materials/resonite.png"), colors.resonite);
crystalNode(path.join(assetsDir, "materials/cryenite.png"), colors.cryenite);
crystalNode(path.join(assetsDir, "materials/core.png"), colors.coreGlow);
drawAsset(path.join(assetsDir, "materials/core-sample.png"), 40, 40, (ctx) => {
  ctx.circle(20, 20, 14, "#ff5428");
  ctx.circle(20, 20, 9, "#ffd2a0");
  ctx.line(8, 20, 32, 20, "#ffffffaa");
  ctx.line(20, 8, 20, 32, "#ffffff55");
});

buildingSprite(path.join(assetsDir, "surface/fuel-depot.png"), "#3f4d52", colors.fuel, [
  [36, 58, 28, 32, colors.fuel],
  [72, 54, 56, 14, "#2b3338"],
  [72, 74, 56, 16, "#2b3338"],
]);
buildingSprite(path.join(assetsDir, "surface/ore-market.png"), "#39424e", colors.credits, [
  [32, 56, 42, 34, "#545e6d"],
  [84, 52, 58, 40, "#242b32"],
  [96, 40, 14, 14, colors.credits],
]);
buildingSprite(path.join(assetsDir, "surface/save-pad.png"), "#2a3340", colors.hull, [
  [58, 68, 64, 24, "#4a5c76"],
  [82, 22, 16, 46, colors.hull],
  [76, 14, 28, 10, "#d3fbff"],
]);
buildingSprite(path.join(assetsDir, "surface/upgrade-shop.png"), "#4c3b2f", "#d3905e", [
  [32, 52, 48, 40, "#2b1c17"],
  [96, 58, 36, 28, "#2b1c17"],
  [88, 42, 20, 12, "#e6b47d"],
]);
buildingSprite(path.join(assetsDir, "surface/supply-depot.png"), "#2d4448", "#59b8a8", [
  [34, 48, 40, 44, "#203236"],
  [84, 44, 60, 18, "#36585d"],
  [96, 68, 22, 22, "#89d8cc"],
]);
buildingSprite(path.join(assetsDir, "surface/launch-pad.png"), "#323842", "#9ca9bd", [
  [18, 88, 144, 12, "#6e7787"],
  [70, 26, 40, 62, "#555d69"],
  [82, 8, 16, 18, "#e4edf5"],
]);
drawAsset(path.join(assetsDir, "surface/cave-mouth.png"), 140, 100, (ctx) => {
  ctx.rect(0, 62, 140, 38, colors.surface);
  ctx.circle(70, 62, 36, "#10151c");
  ctx.circle(70, 68, 30, "#05070a");
  ctx.line(24, 56, 116, 56, "#43392d");
});

drawSheetAsset(path.join(assetsDir, "rocket/stages"), 220, 220, 6, (ctx) => {
  for (let frame = 0; frame < 6; frame += 1) {
    ctx.rect(frame, 24, 180, 172, 16, "#59616d");
    if (frame > 0) ctx.rect(frame, 96, 84, 28, 96, "#d7dde8");
    if (frame > 1) {
      ctx.rect(frame, 84, 106, 12, 54, "#8eb6ff");
      ctx.rect(frame, 124, 106, 12, 54, "#8eb6ff");
    }
    if (frame > 2) ctx.rect(frame, 82, 66, 56, 24, "#6d7f95");
    if (frame > 3) {
      ctx.line(frame, 96, 180, 76, 206, "#7a8899");
      ctx.line(frame, 124, 180, 144, 206, "#7a8899");
    }
    if (frame > 4) ctx.circle(frame, 110, 118, 8, "#ff6a2a");
  }
});

const iconDefs = [
  ["fuel", colors.fuel],
  ["hull", colors.hull],
  ["cargo", colors.cargo],
  ["credits", colors.credits],
  ["depth", colors.secondary],
  ["resonite", colors.resonite],
  ["cryenite", colors.cryenite],
];
for (const [name, color] of iconDefs) {
  drawAsset(path.join(assetsDir, `icons/${name}.png`), 20, 20, (ctx) => {
    ctx.circle(10, 10, 8, `${color}`);
    ctx.circle(10, 10, 4, "#00000044");
  });
}

drawSheetAsset(path.join(assetsDir, "miner/idle"), 80, 80, 4, (ctx) => {
  [0, 1, 0, 1].forEach((slump, frame) => minerFrame(ctx, frame, { slump }));
});
drawSheetAsset(path.join(assetsDir, "miner/walk"), 80, 80, 6, (ctx) => {
  [-3, -1, 2, 3, 1, -2].forEach((leg, frame) => minerFrame(ctx, frame, { leg, arm: leg / 2 }));
});
drawSheetAsset(path.join(assetsDir, "miner/drill-down"), 80, 80, 4, (ctx) => {
  [0, 1, 0, 2].forEach((slump, frame) => minerFrame(ctx, frame, { drillDown: true, slump }));
});
drawSheetAsset(path.join(assetsDir, "miner/drill-side"), 80, 80, 4, (ctx) => {
  [0, 1, 0, 1].forEach((slump, frame) => minerFrame(ctx, frame, { drillSide: true, arm: 2, slump }));
});
drawSheetAsset(path.join(assetsDir, "miner/jetpack"), 80, 80, 4, (ctx) => {
  [0, 1, 0, 1].forEach((leg, frame) => minerFrame(ctx, frame, { jet: true, leg }));
});
drawSheetAsset(path.join(assetsDir, "miner/fall"), 80, 80, 3, (ctx) => {
  [0, 1, 0].forEach((slump, frame) => minerFrame(ctx, frame, { slump: -4 + slump, leg: 3 }));
});
drawSheetAsset(path.join(assetsDir, "miner/hurt"), 80, 80, 3, (ctx) => {
  [0, 3, 1].forEach((slump, frame) => minerFrame(ctx, frame, { hurt: true, arm: 4, slump }));
});
drawSheetAsset(path.join(assetsDir, "miner/fuel-out"), 80, 80, 3, (ctx) => {
  [8, 10, 9].forEach((slump, frame) => minerFrame(ctx, frame, { slump }));
});

particleSystem(
  true,
  [
    {
      name: "wisp",
      shape: "disc",
      position: [50, 10, 0],
      extent: { radius: 4, size: [0, 0, 0] },
      emission: { mode: "rate", rate: 12 },
      lifetimeMs: 800,
      speed: 18,
      speedSpread: 6,
      direction: [0, 1, 0],
      coneAngle: 35,
      particle: {
        sizeCurve: { interp: "ease-out", from: 0.6, to: 1.4 },
        opacityCurve: { interp: "ease-out", from: 0.55, to: 0 },
        colorGradient: [{ color: "#9ad24a", at: 0 }, { color: "#d5ff9c", at: 1 }],
      },
    },
  ],
  path.join(assetsDir, "fx/gas-seep.system.json"),
);

particleSystem(
  true,
  [
    {
      name: "chips",
      shape: "point",
      position: [50, 50, 0],
      extent: { radius: 0, size: [0, 0, 0] },
      emission: { mode: "rate", rate: 30 },
      lifetimeMs: 380,
      speed: 26,
      speedSpread: 14,
      direction: [1, 0.3, 0],
      coneAngle: 80,
      particle: {
        sizeCurve: { interp: "ease-out", from: 0.8, to: 0.2 },
        opacityCurve: { interp: "linear", from: 0.85, to: 0 },
        colorGradient: [{ color: "#d7c0a6", at: 0 }, { color: "#7e694f", at: 1 }],
      },
    },
  ],
  path.join(assetsDir, "fx/drill-debris.system.json"),
);

particleSystem(
  true,
  [
    {
      name: "flame",
      shape: "edge",
      position: [50, 60, 0],
      extent: { radius: 0, size: [18, 0, 0] },
      emission: { mode: "rate", rate: 24 },
      lifetimeMs: 420,
      speed: 40,
      speedSpread: 8,
      direction: [0, -1, 0],
      coneAngle: 30,
      particle: {
        sizeCurve: { interp: "ease-out", from: 1.1, to: 0.2 },
        opacityCurve: { interp: "linear", from: 0.95, to: 0 },
        colorGradient: [{ color: "#ffd27a", at: 0 }, { color: "#ff8a3a", at: 0.4 }, { color: "#4b2414", at: 1 }],
      },
    },
  ],
  path.join(assetsDir, "fx/jetpack.system.json"),
);

particleSystem(
  false,
  [
    {
      name: "burst",
      shape: "point",
      position: [50, 50, 0],
      extent: { radius: 0, size: [0, 0, 0] },
      emission: { mode: "burst", count: 40, atMs: 0 },
      lifetimeMs: 900,
      speed: 52,
      speedSpread: 20,
      direction: [0, 1, 0],
      coneAngle: 360,
      particle: {
        sizeCurve: { interp: "ease-out", from: 1.6, to: 0.1 },
        opacityCurve: { interp: "ease-out", from: 0.95, to: 0 },
        colorGradient: [{ color: "#ffffff", at: 0 }, { color: "#b2ff6c", at: 0.2 }, { color: "#1f4d17", at: 1 }],
      },
    },
  ],
  path.join(assetsDir, "fx/gas-explosion.system.json"),
);

particleSystem(
  true,
  [
    {
      name: "embers",
      shape: "point",
      position: [50, 50, 0],
      extent: { radius: 0, size: [0, 0, 0] },
      emission: { mode: "rate", rate: 18 },
      lifetimeMs: 500,
      speed: 18,
      speedSpread: 8,
      direction: [0, 1, 0],
      coneAngle: 80,
      particle: {
        sizeCurve: { interp: "linear", from: 0.8, to: 0.2 },
        opacityCurve: { interp: "linear", from: 0.85, to: 0 },
        colorGradient: [{ color: "#ffe4a0", at: 0 }, { color: "#ff5e20", at: 0.4 }, { color: "#42190f", at: 1 }],
      },
    },
  ],
  path.join(assetsDir, "fx/lava-embers.system.json"),
);

particleSystem(false, [{ name: "flash", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 12, atMs: 0 }, lifetimeMs: 450, speed: 24, speedSpread: 16, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 0.8, to: 0.1 }, opacityCurve: { interp: "ease-out", from: 0.9, to: 0 }, colorGradient: [{ color: "#d8e6ff", at: 0 }, { color: "#6f8db4", at: 1 }] } }], path.join(assetsDir, "fx/impact-dust.system.json"));
particleSystem(false, [{ name: "glint", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 14, atMs: 0 }, lifetimeMs: 420, speed: 20, speedSpread: 10, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 1, to: 0 }, opacityCurve: { interp: "ease-out", from: 0.95, to: 0 }, colorGradient: [{ color: "#ffffff", at: 0 }, { color: "#ffd27a", at: 1 }] } }], path.join(assetsDir, "fx/ore-sparkle.system.json"));
particleSystem(false, [{ name: "mat", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 20, atMs: 0 }, lifetimeMs: 640, speed: 26, speedSpread: 12, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 1.2, to: 0 }, opacityCurve: { interp: "ease-out", from: 1, to: 0 }, colorGradient: [{ color: "#ffffff", at: 0 }, { color: "#4ad0ff", at: 0.5 }, { color: "#b98cff", at: 1 }] } }], path.join(assetsDir, "fx/material-shimmer.system.json"));
particleSystem(false, [{ name: "pulse", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 24, atMs: 0 }, lifetimeMs: 700, speed: 14, speedSpread: 8, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 1.6, to: 0 }, opacityCurve: { interp: "ease-out", from: 0.9, to: 0 }, colorGradient: [{ color: "#ffd27a", at: 0 }, { color: "#ff4a2a", at: 1 }] } }], path.join(assetsDir, "fx/core-extract.system.json"));
particleSystem(false, [{ name: "boom", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 58, atMs: 0 }, lifetimeMs: 1200, speed: 64, speedSpread: 28, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 2.2, to: 0 }, opacityCurve: { interp: "ease-out", from: 1, to: 0 }, colorGradient: [{ color: "#ffffff", at: 0 }, { color: "#ff6a2a", at: 0.2 }, { color: "#63120f", at: 1 }] } }], path.join(assetsDir, "fx/core-detonation.system.json"));
particleSystem(true, [{ name: "launch", shape: "edge", position: [50, 12, 0], extent: { radius: 0, size: [26, 0, 0] }, emission: { mode: "rate", rate: 34 }, lifetimeMs: 800, speed: 54, speedSpread: 18, direction: [0, -1, 0], coneAngle: 22, particle: { sizeCurve: { interp: "ease-out", from: 1.9, to: 0.2 }, opacityCurve: { interp: "linear", from: 0.95, to: 0 }, colorGradient: [{ color: "#fff5c5", at: 0 }, { color: "#ff8a3a", at: 0.4 }, { color: "#594340", at: 1 }] } }], path.join(assetsDir, "fx/launch.system.json"));
particleSystem(false, [{ name: "death", shape: "point", position: [50, 50, 0], extent: { radius: 0, size: [0, 0, 0] }, emission: { mode: "burst", count: 18, atMs: 0 }, lifetimeMs: 700, speed: 30, speedSpread: 18, direction: [0, 1, 0], coneAngle: 360, particle: { sizeCurve: { interp: "ease-out", from: 1.2, to: 0 }, opacityCurve: { interp: "linear", from: 0.9, to: 0 }, colorGradient: [{ color: "#dfe8f2", at: 0 }, { color: "#6f7b8f", at: 1 }] } }], path.join(assetsDir, "fx/death.system.json"));

writeWav(path.join(assetsDir, "audio/drill.wav"), 0.45, (t) => {
  const noise = Math.sin(t * 900 * Math.PI * 2) * 0.15 + Math.sin(t * 1500 * Math.PI * 2) * 0.12;
  return noise * (0.8 - t * 0.6);
});
writeWav(path.join(assetsDir, "audio/jetpack.wav"), 0.55, (t) => (Math.sin(t * 180 * Math.PI * 2) + Math.sin(t * 340 * Math.PI * 2) * 0.4) * 0.24);
writeWav(path.join(assetsDir, "audio/pickup.wav"), 0.18, (t) => Math.sin((420 + t * 1200) * t * Math.PI * 2) * (1 - t) * 0.35);
writeWav(path.join(assetsDir, "audio/material.wav"), 0.38, (t) => (Math.sin(t * 660 * Math.PI * 2) + Math.sin(t * 990 * Math.PI * 2) * 0.6) * (1 - t) * 0.28);
writeWav(path.join(assetsDir, "audio/explosion.wav"), 0.9, (t) => ((Math.sin(t * 70 * Math.PI * 2) * 0.3) + (Math.sin(t * 140 * Math.PI * 2) * 0.2) + (Math.random() * 2 - 1) * 0.25) * (1 - t));
writeWav(path.join(assetsDir, "audio/lava.wav"), 0.4, (t) => (Math.sin(t * 260 * Math.PI * 2) * 0.1 + (Math.random() * 2 - 1) * 0.2) * (1 - t * 0.5));
writeWav(path.join(assetsDir, "audio/impact.wav"), 0.22, (t) => Math.sin(t * 90 * Math.PI * 2) * (1 - t) * 0.45);
writeWav(path.join(assetsDir, "audio/confirm.wav"), 0.26, (t) => (Math.sin(t * 520 * Math.PI * 2) + Math.sin(t * 780 * Math.PI * 2) * 0.3) * (1 - t) * 0.24);
writeWav(path.join(assetsDir, "audio/launch.wav"), 1.8, (t) => (Math.sin(t * 80 * Math.PI * 2) * 0.18 + Math.sin(t * 160 * Math.PI * 2) * 0.1 + (Math.random() * 2 - 1) * 0.18) * (1 - t * 0.3));
writeWav(path.join(assetsDir, "audio/death.wav"), 0.7, (t) => (Math.sin((320 - t * 220) * t * Math.PI * 2) + Math.sin((140 - t * 100) * t * Math.PI * 2) * 0.5) * (1 - t) * 0.28);
writeWav(path.join(assetsDir, "audio/low-fuel.wav"), 0.2, (t) => Math.sin(t * 840 * Math.PI * 2) * (1 - t) * 0.2);
writeWav(path.join(assetsDir, "audio/core-alarm.wav"), 0.32, (t) => (Math.sin(t * 520 * Math.PI * 2) + Math.sin(t * 880 * Math.PI * 2) * 0.25) * (1 - t) * 0.3);
writeWav(path.join(assetsDir, "audio/music.wav"), 9.6, (t) => {
  const beat = 72 / 60;
  const phase = t * beat;
  const bass = Math.sin(t * 65 * Math.PI * 2) * 0.12;
  const pad = Math.sin(t * 130 * Math.PI * 2) * 0.05 + Math.sin(t * 195 * Math.PI * 2) * 0.03;
  const pulse = Math.sin((Math.floor(phase * 2) % 2 ? 220 : 165) * t * Math.PI * 2) * 0.04;
  return bass + pad + pulse;
});
fs.writeFileSync(path.join(assetsDir, "audio/music.mid"), Buffer.from("4d546864000000060001000100604d54726b0000000400ff2f00", "hex"));

console.log("Assets generated.");
