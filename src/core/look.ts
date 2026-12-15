// Shared "look" uniforms + runtime settings (edited by the HUD, read by every material).
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uCore: { value: new THREE.Color('#00E5FF') },
  uGlowC: { value: new THREE.Color('#1E90FF') },
  uDeep: { value: new THREE.Color('#003B73') },
  uGlow: { value: 1.0 },
  uFill: { value: 0.045 },
  uScan: { value: 1.0 },
  uLineW: { value: 1.4 },
  uFade: { value: new THREE.Vector2(90, 320) },
};

export const settings = {
  wireDensity: 0.14,     // barycentric full-mesh edge strength on the skin (feature lines are always on)
  lineWidth: 2.0,        // thick-line width in px
  glow: 1.0,
  bloom: 1.0,
  heat: false,
  flicker: true,
  timeOfDay: 17.7,       // hours
  explode: 0,
  quality: 'High' as 'Ultra' | 'High' | 'Medium',
  env: 'hangar' as 'hangar' | 'studio' | 'sky',
};

export type QualityCfg = {
  pixelRatio: number; shadow: number; gtao: boolean; transmission: boolean; clouds: number;
  bloomScale: number; liveryW: number; liveryH: number; msaa: number; dof: boolean;
};
export const QUALITY: Record<string, QualityCfg> = {
  Ultra:  { pixelRatio: 2,   shadow: 4096, gtao: true,  transmission: true,  clouds: 420, bloomScale: 1,   liveryW: 2048, liveryH: 4096, msaa: 8, dof: true },
  High:   { pixelRatio: 1.5, shadow: 2048, gtao: true,  transmission: false, clouds: 260, bloomScale: 0.75, liveryW: 2048, liveryH: 4096, msaa: 4, dof: true },
  Medium: { pixelRatio: 1,   shadow: 1024, gtao: false, transmission: false, clouds: 140, bloomScale: 0.5, liveryW: 1024, liveryH: 2048, msaa: 2, dof: false },
};
