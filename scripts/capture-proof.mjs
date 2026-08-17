import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const root = "/work";
const proofDir = path.join(root, "proof");
await fs.mkdir(proofDir, { recursive: true });

async function withPage(videoName, fn) {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: videoName ? { dir: proofDir, size: { width: 1280, height: 720 } } : undefined,
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await fn(page);
  let videoPath = null;
  if (videoName) videoPath = await page.video().path();
  await context.close();
  await browser.close();
  if (videoName && videoPath) await fs.rename(videoPath, path.join(proofDir, videoName));
}

async function pause(page, ms) {
  await page.waitForTimeout(ms);
}

await withPage(null, async (page) => {
  await page.screenshot({ path: path.join(proofDir, "title.png") });
});

await withPage(null, async (page) => {
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.reset({ seed: 12 });
    api.startExpedition("standard", "standard");
    api.grantCredits(20000);
    api.grantGear({ scanner: 3, drill: 3, cargo: 3, hull: 3, fuel: 3, jetpack: 3, radiator: 2 });
    api.setTile(14, 120, { kind: "ore", ore: "Argenite" });
    api.setTile(15, 120, { kind: "material", material: "resonite" });
    api.setTile(16, 120, { kind: "tunnel" });
    api.setTile(15, 119, { kind: "tunnel" });
    api.setTile(15, 121, { kind: "ore", ore: "Voltite" });
    api.teleport(15, 119);
    api.setAutoStep(false);
    api.keyDown("ArrowDown");
    api.step(20);
  });
  await pause(page, 150);
  await page.screenshot({ path: path.join(proofDir, "mine.png") });
});

await withPage(null, async (page) => {
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.reset({ seed: 25 });
    api.startExpedition("standard", "standard");
    api.grantCredits(30000);
    api.giveMaterial("resonite");
    api.fabricate();
    api.fabricate();
    api.openPanel("upgrade-shop");
  });
  await pause(page, 150);
  await page.screenshot({ path: path.join(proofDir, "surface.png") });
});

await withPage(null, async (page) => {
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.reset({ seed: 77 });
    api.startExpedition("hardcore", "standard");
    api.setTile(15, 10, { kind: "tunnel" });
    api.teleport(15, 10);
    api.setFuel(0);
    api.setAutoStep(false);
    api.step(1);
  });
  await pause(page, 150);
  await page.screenshot({ path: path.join(proofDir, "game-over.png") });
});

await withPage("loop.webm", async (page) => {
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.reset({ seed: 81 });
    api.startExpedition("standard", "standard");
    api.grantCredits(9000);
    api.grantGear({ scanner: 2, drill: 3, cargo: 2, hull: 2, fuel: 2, jetpack: 2 });
    api.setTile(15, 6, { kind: "ore", ore: "Cuprite" });
    api.setTile(16, 6, { kind: "ore", ore: "Cuprite" });
    api.setTile(15, 7, { kind: "tunnel" });
    api.setTile(16, 7, { kind: "tunnel" });
  });
  await page.keyboard.down("ArrowDown");
  await pause(page, 900);
  await page.keyboard.up("ArrowDown");
  await page.keyboard.down("ArrowRight");
  await pause(page, 900);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("Space");
  await pause(page, 1200);
  await page.keyboard.up("Space");
  await page.evaluate(() => window.__deepcore.openPanel("ore-market"));
  await pause(page, 250);
  await page.evaluate(() => window.__deepcore.sell());
  await pause(page, 250);
  await page.evaluate(() => window.__deepcore.openPanel("upgrade-shop"));
  await pause(page, 250);
  await page.evaluate(() => window.__deepcore.buyUpgrade("drill"));
  await pause(page, 700);
});

await withPage("core-run.webm", async (page) => {
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.reset({ seed: 101 });
    api.startExpedition("standard", "standard");
    api.grantCredits(40000);
    api.grantGear(5);
    api.giveMaterial("resonite");
    api.giveMaterial("cryenite");
    api.fabricate();
    api.fabricate();
    api.fabricate();
    api.fabricate();
    api.teleport(15, 499);
    api.setTile(15, 499, { kind: "tunnel" });
    api.setTile(15, 500, { kind: "core" });
  });
  await page.keyboard.down("ArrowDown");
  await pause(page, 900);
  await page.keyboard.up("ArrowDown");
  await page.evaluate(() => {
    const api = window.__deepcore;
    api.spawnCoreSample();
    api.teleport(15, 1);
    api.openPanel("launch-pad");
  });
  await pause(page, 400);
  await page.evaluate(() => window.__deepcore.fabricate());
  await pause(page, 500);
  await page.evaluate(() => window.__deepcore.launch());
  await pause(page, 1800);
});

console.log("Proof captured.");
