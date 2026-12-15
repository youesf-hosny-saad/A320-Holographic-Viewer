# A320 Holographic Viewer

![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Three.js](https://img.shields.io/badge/three.js-WebGL2-black) ![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178c6)

Owner and developer: **Eng. Yousef Hosny Saad**

Three.js / WebGL2 / Vite + TypeScript.

![Photoreal mode](docs/mode_1_airbus_livery.png)

Procedural Airbus A320 with five render modes, built from the reference frames supplied.

## Setup
```
npm install        # postinstall copies Draco + Basis decoders to public/draco, public/basis
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run bake       # optional: palette + panel mask + ORM texture bake from /reference
```
Query flags: `?mode=1..5`, `?q=Ultra|High|Medium`, `?glb=<url>`.

## Controls
Keys 1-5 switch modes (1 Photoreal, 2 Holo wireframe, 3 X-ray / heat, 4 Cabin tunnel, 5 Cinematic flight). H toggles heat, Esc stops a fly-through, G toggles the control panel. Bottom bar: fly-through presets (engine, wing, cabin, orbit). Hover a part to highlight, click for label, leader line and info panel. HUD: explode slider, wire density, glow, colour, time-of-day, quality, environment (hangar / studio / sky).

## Assets
- `public/draco`, `public/basis`: decoders (auto-copied).
- `public/textures/`: output of `npm run bake` (`panel_mask.png`, `panel_orm.png`, `*.ktx2` when `toktx` is installed).
- `public/photo_manifest.json`: photo classification.
- Put reference photos in `/reference` for the bake script.

## Swap in your own GLB
Drag-drop a .glb on the page, use `?glb=/models/a320.glb`, or the "Load my GLB" HUD button. Draco, Meshopt and KTX2 are supported; the model is normalised to 37.57 m length. Mesh names containing engine, wing, fuselage, etc. map to the category registry (`src/core/registry.ts`).

## Tuning the look
`src/core/look.ts` holds shared uniforms (colours #00E5FF / #1E90FF / #003B73, glow, scanline, flicker, fade) and the quality presets. Shaders are in `src/materials/*.vert|frag`, each commented. Post chain: Render, GTAO, selective bloom, bokeh DOF, chromatic aberration, grain, vignette, OutputPass (`src/postprocessing`).

## Known limits
- WebGL2 only. The WebGPU/TSL path is not implemented; the viewer reports WebGPU availability and falls back.
- No SSR; GTAO + IBL reflections are used.
- Verified only with software-rendered screenshots; real-GPU frame rates are untested.
- KTX2 output needs the `toktx` CLI.

## License and credits
Copyright (c) 2026 Eng. Hosny Saad Rashad. Released under the [MIT License](LICENSE). Livery and aircraft markings are reproduced from reference photos supplied by the owner; Airbus and A320 are trademarks of their respective owners and this project is not affiliated with Airbus.

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md).
