# Comparison with the four sample looks

Screenshots in `docs/` are software-rendered (960x540, Medium quality), so they are lower quality than a real GPU would give.

| Target | Result | Status |
|---|---|---|
| Line thickness | Barycentric fwidth edges plus Line2 feature edges, about 1.5 to 2 px | Close; tune `look.ts` |
| Glow colour | Cyan #00E5FF core, #1E90FF glow, #003B73 deep, soft-clipped bloom | Close |
| Red heat core | Noise-animated red/orange core plus sprites in X-ray mode | Present, weaker than sample |
| Hazard stripes | Floor stripes in hangar mode | Present, partly hidden by wire view |
| Dashboard | Animated "A320 PRODUCTION FLOW & STAGES" with icons, bars, graph, table | Present |
| Cabin tunnel | Ribs, stringers, window outlines, bins, seats, dust | Present |
| Sunset flight | Silver/navy livery, yellow fin chevron, sunset sky, clouds, DOF, motion blur | Present; contrail renders as dots and needs work |

## Fixes applied during testing
- NaN in nacelle line geometry fixed.
- Window panes flipped to face outward.
- Bloom blow-out in holo modes fixed by soft-clipping the bloom buffer and lowering its strength. A mild uniform haze remains in modes 2 and 3.
- Hangar orange glow and film grain reduced.

## Not done
WebGPU/TSL path, SSR, real-GPU performance measurement.
