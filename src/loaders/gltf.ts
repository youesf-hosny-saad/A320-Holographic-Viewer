// GLB import with Draco + Meshopt + KTX2 support, and conversion into the viewer's real/holo/line triple.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { addSkin } from '../scene/skin';
import { DIM } from '../scene/dims';

export function makeLoader(renderer: THREE.WebGLRenderer): GLTFLoader {
  const base = import.meta.env.BASE_URL;
  const draco = new DRACOLoader().setDecoderPath(`${base}draco/`);
  const ktx2 = new KTX2Loader().setTranscoderPath(`${base}basis/`).detectSupport(renderer);
  return new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
}

/** Load a GLB (URL or File/Blob URL), normalise it to the real A320 length and build real+holo+edge representations. */
export async function loadAircraftGLB(renderer: THREE.WebGLRenderer, url: string): Promise<THREE.Group> {
  const gltf = await makeLoader(renderer).loadAsync(url);
  const src = gltf.scene; src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src); const size = box.getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  const k = DIM.length / longest; const centre = box.getCenter(new THREE.Vector3());
  const root = new THREE.Group(); root.name = 'GLB';
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
  // if the model's long axis is X, rotate so the nose points to +Z
  const rot = new THREE.Matrix4(); if (size.x === longest) rot.makeRotationY(-Math.PI / 2);
  src.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().copy(rot).multiply(fit).multiply(m.matrixWorld));
    if (!g.attributes.normal) g.computeVertexNormals();
    addSkin(root, g, { part: 'custom', real: m.material as THREE.Material, lines: 'edges', edgeAngle: 25, hideDiagonals: false });
  });
  return root;
}
