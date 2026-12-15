// Minimal HUD: mode buttons (1–5), camera-path buttons, and a lil-gui panel for look / environment / quality.
import GUI from 'lil-gui';
import { settings, U } from '../core/look';
import { MODE_NAMES, ModeId } from '../core/modes';
import { refreshLook } from '../materials/holo';
import { PATHS } from '../cameraPaths/paths';

export interface HudApi {
  setMode(m: ModeId): void; setEnv(e: 'hangar' | 'studio' | 'sky'): void; setQuality(q: string): void; setTime(h: number): void; setExplode(v: number): void;
  setHeat(v: boolean): void; playPath(n: string): void; stopPath(): void; setFov(v: number): void; loadGLB(f: File): void; exposure(v: number): void;
}

export function buildHud(api: HudApi) {
  const modes = document.getElementById('modes')!; const btns: HTMLButtonElement[] = [];
  ([1, 2, 3, 4, 5] as ModeId[]).forEach((m) => {
    const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = `<b>${m}</b>${MODE_NAMES[m]}`; b.onclick = () => api.setMode(m); modes.appendChild(b); btns.push(b);
  });
  const paths = document.getElementById('paths')!;
  for (const n of [...Object.keys(PATHS), 'stop']) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = n === 'stop' ? '■ stop' : `▶ ${n}`; b.onclick = () => (n === 'stop' ? api.stopPath() : api.playPath(n)); paths.appendChild(b); }

  const gui = new GUI({ title: 'A320 · Look & Scene' });
  const colors = { core: '#00E5FF', glow: '#1E90FF', deep: '#003B73' };
  const look = gui.addFolder('Holo look');
  look.add(settings, 'wireDensity', 0, 1, 0.01).name('wire density').onChange(refreshLook);
  look.add(settings, 'lineWidth', 0.8, 6, 0.1).name('line width (px)').onChange(refreshLook);
  look.add(settings, 'glow', 0.2, 3, 0.05).name('glow intensity').onChange(refreshLook);
  look.add(settings, 'bloom', 0, 3, 0.05).name('bloom');
  look.add(U.uFill, 'value', 0, 0.15, 0.005).name('fill opacity');
  look.add(U.uScan, 'value', 0, 1, 0.01).name('scan-lines');
  look.add(settings, 'flicker');
  look.addColor(colors, 'core').onChange((v: string) => { U.uCore.value.set(v); refreshLook(); });
  look.addColor(colors, 'glow').onChange((v: string) => { U.uGlowC.value.set(v); refreshLook(); });
  look.addColor(colors, 'deep').onChange((v: string) => { U.uDeep.value.set(v); refreshLook(); });
  const scene = gui.addFolder('Scene');
  scene.add(settings, 'env', ['hangar', 'studio', 'sky']).name('environment').onChange((v: any) => api.setEnv(v));
  scene.add(settings, 'timeOfDay', 0, 24, 0.05).name('time of day (h)').onChange((v: number) => api.setTime(v));
  scene.add(settings, 'explode', 0, 1, 0.01).name('explode view').onChange((v: number) => api.setExplode(v));
  scene.add(settings, 'heat').name('engine heat core').onChange((v: boolean) => api.setHeat(v)).listen();
  const cam = { fov: 45, exposure: 1.0 };
  scene.add(cam, 'fov', 25, 90, 1).onChange((v: number) => api.setFov(v));
  scene.add(cam, 'exposure', 0.4, 2.5, 0.05).onChange((v: number) => api.exposure(v));
  gui.add(settings, 'quality', ['Ultra', 'High', 'Medium']).onChange((v: string) => api.setQuality(v));
  const files = { load: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.glb,.gltf'; i.onchange = () => i.files?.[0] && api.loadGLB(i.files[0]); i.click(); } };
  gui.add(files, 'load').name('Load my GLB…');
  gui.close(); gui.open(); look.close();

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key >= '1' && e.key <= '5') api.setMode(Number(e.key) as ModeId); else if (e.key === 'Escape') api.stopPath(); else if (e.key.toLowerCase() === 'h') api.setHeat(!settings.heat);
    else if (e.key.toLowerCase() === 'g') gui.show(gui._hidden);
  });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f && /\.(glb|gltf)$/i.test(f.name)) api.loadGLB(f); });
  return { highlight: (m: ModeId) => btns.forEach((b, i) => b.classList.toggle('on', i + 1 === m)), gui };
}
