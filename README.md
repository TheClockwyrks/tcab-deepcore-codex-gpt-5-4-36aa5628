# Deepcore

Deepcore is a browser-based subterranean dig-and-build game. You play a stranded miner on Vhera Deep, drill for ore, haul it back to the surface, upgrade your gear, recover exotic materials, assemble an escape rocket, and survive the timed Core Sample run from the bottom of the mine.

## Install

```bash
npm ci
```

## Development

```bash
npm run dev
```

## Production Build

```bash
npm run build
```

The static site is emitted to `dist/`.

## Asset Generation

The committed sprites, animation frames, particle systems, and audio live under `assets/`. They were generated once during authoring with:

```bash
node scripts/generate-assets.mjs
```

The production build does not invoke the generator.

## Controls

- `A` / `Left`: move or drill left
- `D` / `Right`: move or drill right
- `S` / `Down`: drill down
- `W` / `Up` / `Space`: jetpack thrust
- `E` / `Enter`: activate the nearby surface building
- `I`: open inventory
- `1`-`6`: use field supplies
- `J`: jettison the live Core Sample
- `Esc`: pause or close a panel
- `M`: mute audio
- `` ` ``: toggle the debug overlay

## Surface Loop

- Sell ore at the Ore Market for Credits.
- Buy fuel and repairs at the Fuel Depot.
- Upgrade fuel, drill, cargo, hull, jetpack, radiator, and scanner at the Upgrade Shop.
- Buy single-use supplies at the Supply Depot.
- Save at the Save Pad.
- Fabricate rocket parts at the Launch Pad.

## Debug API

The build exposes `window.__deepcore` with deterministic stepping, state snapshots, tile reads, terrain setup, inventory/economy helpers, panel control, and keyboard injection for automation and proof capture.
