// Procedural livery textures taken from the supplied photos: silver/white upper fuselage, navy belly with a
// triangular mesh pattern, navy fin carrying a yellow chevron "A", cheat-line text, doors and panel lines.
// (If you ship baked textures, see scripts/bake-textures.mjs; these canvases are the runtime fallback.)
import * as THREE from 'three';
import { DIM, HH, L, zToS } from './dims';

export const PALETTE = { navy: '#1a2b8c', navyDeep: '#0e1a5c', silver: '#d3d9e0', white: '#f6f8fb', yellow: '#e8c41a', blue: '#1f6fc2', mesh: '#7fa6ff' };

/** Map (z, y, side) on the fuselage to canvas pixels. side +1 => +X side. */
function toCanvas(z: number, y: number, side: number, W: number, H: number) {
  const a = Math.acos(Math.max(-1, Math.min(1, y / HH)));
  const u = side > 0 ? a / (Math.PI * 2) : 1 - a / (Math.PI * 2);
  return { x: u * W, y: (1 - zToS(z)) * H };
}

export function makeFuselageLivery(W: number, H: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  // --- Airbus house livery (from the supplied A320 photos): gloss white upper body, light-grey belly,
  //     blue rear fuselage that sweeps up from the belly to the fin root.
  const grad = g.createLinearGradient(0, 0, W, 0);       // u = angle from the crown: 0 top .. 0.5 belly .. 1 top
  for (let i = 0; i <= 12; i++) { const t = i / 12; const k = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); grad.addColorStop(t, k > 0.5 ? PALETTE.white : PALETTE.silver); }
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // blue boundary angle (degrees from the crown) as a function of s (0 = tail, 1 = nose); 360 means "no blue"
  const bound = (s: number) => {
    if (s > 0.70) return 361;
    if (s > 0.60) return 180 - (0.70 - s) / 0.10 * 0.0 + 0;                // belly strip only, behind the wing root
    return 0;
  };
  // sweep curve: angle from crown at which blue starts. Measured on photos: starts at belly under the rear door,
  // rises along a smooth curve to ~35 deg below the crown at the fin root, then stays blue to the tail cone.
  const sweep = (s: number) => { const t = Math.min(1, Math.max(0, (0.30 - s) / 0.16)); const e = t * t * (3 - 2 * t); return 150 - e * 115; };
  const blueAt = (s: number) => (s > 0.30 ? 361 : sweep(s));
  void bound;
  const path = (side: number) => {
    const rows = 160; g.beginPath();
    for (let i = 0; i <= rows; i++) { const s = 1 - i / rows; const ang = blueAt(s); const u = Math.min(ang, 180) / 360; g.lineTo((side > 0 ? u : 1 - u) * W, i / rows * H); }
    for (let i = rows; i >= 0; i--) { const s = 1 - i / rows; const u = 0.5; g.lineTo((side > 0 ? u : 1 - u) * W, i / rows * H); }
    g.closePath();
  };
  g.fillStyle = PALETTE.navy; path(1); g.fill(); path(-1); g.fill();
  // belly: soft light-grey underside, fades towards the blue
  const bg = g.createLinearGradient(W * 0.32, 0, W * 0.68, 0);
  bg.addColorStop(0, 'rgba(120,128,140,0)'); bg.addColorStop(0.5, 'rgba(120,128,140,0.55)'); bg.addColorStop(1, 'rgba(120,128,140,0)');
  g.fillStyle = bg; g.fillRect(W * 0.32, 0, W * 0.36, H * (1 - 0.30));
  // thin lighter-blue rim along the blue edge (the photos show a slightly lighter blue band)
  g.strokeStyle = 'rgba(120,150,255,0.35)'; g.lineWidth = Math.max(2, W / 600);
  for (const side of [1, -1]) { g.beginPath(); for (let i = 0; i <= 160; i++) { const s = 1 - i / 160; if (s > 0.30) continue; const u = sweep(s) / 360; const x = (side > 0 ? u : 1 - u) * W; g.lineTo(x, i / 160 * H); } g.stroke(); }
  // --- panel lines: circumferential joints every ~2.4 m + doors / exits (dark thin lines)
  g.strokeStyle = 'rgba(40,50,70,0.28)'; g.lineWidth = Math.max(1, W / 1400);
  for (let z = -L / 2 + 3; z < L / 2 - 3; z += 2.4) { const y = (1 - zToS(z)) * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (const side of [1, -1]) {
    g.strokeStyle = 'rgba(25,30,45,0.75)'; g.lineWidth = Math.max(2, W / 700);
    const rect = (z: number, w: number, h: number, yTop: number) => {
      const p0 = toCanvas(z + w / 2, yTop, side, W, H), p1 = toCanvas(z - w / 2, yTop - h, side, W, H);
      g.strokeRect(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y));
    };
    for (const d of DIM.doors) rect(d.z, d.w, d.h, 0.65);
    for (const e of DIM.exits) rect(e.z, e.w, e.h, 0.55);
  }
  // --- text (nose is at the top of the canvas); reads nose -> tail on both sides like the photos
  const text = (str: string, z: number, y: number, side: number, size: number, color: string, weight = '700', align: CanvasTextAlign = 'left') => {
    const p = toCanvas(z, y, side, W, H);
    g.save(); g.translate(p.x, p.y);
    g.rotate(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    if (side > 0) g.scale(1, -1); else g.scale(1, -1);
    g.fillStyle = color; g.font = `${weight} ${size}px Arial, Helvetica, sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(str, 0, 0); g.restore();
  };
  for (const side of [1, -1]) {
    // "AIRBUS" light blue + "A320" dark blue, below the window line aft of the forward door
    text('AIRBUS', 13.0, -0.05, side, W / 24, '#4f86d8', '800');
    text('A320', 7.2, -0.05, side, W / 24, '#1f3a9a', '800');
    text('AIRBUS', 12.9, 0.62, side, W / 220, '#555d6b', '600'); // tiny nose-side wordmark
    text('E-LEARN', -9.0, -0.7, side, W / 110, '#c9d6ee', '600');
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.ClampToEdgeWrapping;
  return t;
}

/** Fin texture: Airbus-blue fin with white curved wave stripes and "A320" near the root, on both faces. */
export function makeFinLivery(S = 1024): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = S * 2; c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = PALETTE.navy; g.fillRect(0, 0, c.width, c.height);
  // "fin space": p = chord fraction (0 = leading edge, 1 = trailing edge), q = height fraction (0 = root, 1 = tip)
  const toXY = (p: number, q: number, side: number) => ({ x: (side === 0 ? 0.5 * (1 - p) : 0.5 + 0.5 * p) * c.width, y: (1 - q) * S });
  for (const side of [0, 1]) {
    g.save();
    g.beginPath(); g.rect(side === 0 ? 0 : S, 0, S, S); g.clip();
    // white wave bands: concentric arcs around a point near the leading edge, mid-height (photo: swoosh of stripes)
    const o = toXY(0.15, 0.62, side);
    const dir = side === 0 ? -1 : 1;                         // sweep towards the leading edge side
    void dir;
    for (let i = 0; i < 6; i++) {
      const r = S * (0.20 + i * 0.105);
      g.strokeStyle = i % 2 ? 'rgba(235,242,255,0.95)' : 'rgba(110,150,235,0.9)';
      g.lineWidth = S * 0.048;
      g.beginPath(); g.arc(o.x, o.y, r, -Math.PI * 0.95, Math.PI * 0.12); g.stroke();
    }
    g.restore();
    // "A320" in white near the root, small
    const t0 = toXY(0.50, 0.12, side);
    g.save(); g.translate(t0.x, t0.y); g.fillStyle = '#f2f6ff'; g.font = `800 ${S * 0.1}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (side === 1) g.scale(1, 1);
    g.fillText('A320', 0, 0); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
