// Category registry: every renderable object belongs to exactly one render category
// ("real", "holo", "coreWire", "coreHeat", "coreSolid", "cables", "cabin", ...). The mode
// manager toggles whole categories and drives clipping-plane wipes between them.
import * as THREE from 'three';

export const BLOOM_LAYER = 1;
export const cats = new Map<string, THREE.Object3D[]>();
export const pickables: THREE.Object3D[] = [];
export const partGroups = new Map<string, THREE.Group>();

/** Register an object under a category. `bloom` also enables the selective-bloom layer. */
export function reg<T extends THREE.Object3D>(cat: string, obj: T, bloom = false): T {
  obj.userData.cat = cat;
  if (bloom) obj.layers.enable(BLOOM_LAYER);
  if (!cats.has(cat)) cats.set(cat, []);
  cats.get(cat)!.push(obj);
  return obj;
}

/** Collect every material used by objects in a category. */
export function materialsOf(cat: string): THREE.Material[] {
  const out = new Set<THREE.Material>();
  for (const o of cats.get(cat) ?? []) {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[];
    if (Array.isArray(m)) m.forEach((x) => out.add(x)); else if (m) out.add(m);
  }
  return [...out];
}

export function clearRegistry() { cats.clear(); pickables.length = 0; partGroups.clear(); }
