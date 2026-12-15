// Texture bake / pack script.
//  1. Reads reference photos from ./reference (any png/jpg) and extracts a dominant-colour palette → public/textures/palette.json
//  2. Builds a panel-line mask (SVG → PNG) and packs ORM (R = AO, G = roughness, B = metalness) → public/textures/panel_orm.png
//  3. Optionally compresses to KTX2 (UASTC) when the `toktx` binary (KTX-Software) is installed.
// Usage: npm run bake [-- --ktx2]
import sharp from 'sharp';
import { mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const REF = 'reference', OUT = 'public/textures';
mkdirSync(OUT, { recursive: true });

// ---- 1. palette from photos (8-bin quantisation of a downscaled composite)
const photos = existsSync(REF) ? readdirSync(REF).filter((f) => /\.(png|jpe?g)$/i.test(f)) : [];
const hist = new Map();
for (const f of photos) {
  const { data } = await sharp(path.join(REF, f)).resize(64, 36).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    const k = [data[i], data[i + 1], data[i + 2]].map((v) => (v >> 5) << 5).join(',');
    hist.set(k, (hist.get(k) ?? 0) + 1);
  }
}
const palette = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  .map(([k]) => '#' + k.split(',').map((v) => (+v + 16).toString(16).padStart(2, '0')).join(''));
writeFileSync(`${OUT}/palette.json`, JSON.stringify({ photos: photos.length, palette }, null, 2));
console.log(`[bake] ${photos.length} photos → palette`, palette.slice(0, 6).join(' '));

// ---- 2. panel-line mask + ORM pack (2048 × 4096, same UV layout as the fuselage livery: u = around, v = length, nose at top)
const W = 2048, H = 4096;
let lines = '';
for (let y = 0; y < H; y += 262) lines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="black" stroke-width="3"/>`;      // ~2.4 m circumferential joints
for (let x = 0; x < W; x += 128) lines += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="black" stroke-width="2" opacity="0.5"/>`; // stringer seams
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="white"/>${lines}</svg>`;
const mask = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
const orm = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) { const m = mask[i] / 255; orm[i * 3] = 255 * (0.85 + 0.15 * m); orm[i * 3 + 1] = 255 * (0.26 + 0.2 * (1 - m)); orm[i * 3 + 2] = 255 * 0.55; }
await sharp(orm, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/panel_orm.png`);
console.log('[bake] wrote panel_orm.png');

// ---- 3. optional KTX2
if (process.argv.includes('--ktx2')) {
  try { execFileSync('toktx', ['--t2', '--encode', 'uastc', '--genmipmap', `${OUT}/panel_orm.ktx2`, `${OUT}/panel_orm.png`], { stdio: 'inherit' }); }
  catch { console.warn('[bake] toktx not found – install KTX-Software to produce .ktx2'); }
}
