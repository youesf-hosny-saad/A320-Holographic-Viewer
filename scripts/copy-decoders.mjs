// Copies the Draco + Basis (KTX2) decoders from three.js into /public so GLB assets compressed with
// Draco / Meshopt / KTX2 can be loaded at runtime (see src/loaders/gltf.ts).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const base = 'node_modules/three/examples/jsm/libs';
if (!existsSync(base)) { console.log('[decoders] three not installed yet, skipping'); process.exit(0); }
mkdirSync('public/draco', { recursive: true });
mkdirSync('public/basis', { recursive: true });
cpSync(`${base}/draco/gltf`, 'public/draco', { recursive: true });
cpSync(`${base}/basis`, 'public/basis', { recursive: true });
console.log('[decoders] copied draco + basis transcoders to /public');
